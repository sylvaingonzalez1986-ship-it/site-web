import { createHash } from "node:crypto";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isAllowedAdminEmail } from "@/lib/admin-allowlist";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { isKqSameOriginRequest } from "@/lib/kanab-quest-request-origin";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { pilotReply, strongModel } from "@/lib/kq-social-beta/dialogue.mjs";
import { planReaction } from "@/lib/kq-social-beta/reaction-angle.mjs";
import { neighbors } from "@/lib/kq-social-beta/dist/neighbors.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const json = (body: object, status = 200) => Response.json(body, { status, headers });

async function allowedAccount() {
  if (!await isKqGameRequestEnabled() || process.env.KQ_SOCIAL_BETA_ENABLED === "false") return null;
  const session = await getCurrentCustomerSessionByBackend("identity");
  return session && isAllowedAdminEmail(session.customer.email) ? session : null;
}

function readKey() {
  const key = process.env.KQ_SOCIAL_BETA_OPENAI_API_KEY?.trim();
  return key?.startsWith("sk-") ? key : null;
}

export async function GET() {
  try {
    if (!await allowedAccount()) return json({ kind: "unavailable" }, 404);
    return json({ enabled: true, connected: !!readKey() });
  } catch {
    return json({ kind: "unavailable" }, 503);
  }
}

async function parse(request: Request) {
  const reader = request.body?.getReader();
  if (!reader || !request.headers.get("content-type")?.startsWith("application/json")) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > 3800) { await reader.cancel(); return null; }
    chunks.push(part.value);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown> | null;
    const valid = (x: unknown, maxBytes: number): x is string =>
      typeof x === "string" && x.trim().length > 0 && Buffer.byteLength(x) <= maxBytes;
    if (!value || !valid(value.post, 1000)) return null;
    if (value.reply === undefined) return { post: value.post.trim() };
    if (!valid(value.reply, 700) || !valid(value.previous, 1350) || !valid(value.person, 32) ||
        !Object.hasOwn(neighbors, value.person)) return null;
    return { post: value.post.trim(), exchange: { nora: value.previous, player: value.reply.trim() }, person: value.person };
  } catch { return null; }
}

export async function POST(request: Request) {
  if (!isKqSameOriginRequest(request)) return json({ kind: "unavailable" }, 403);
  try {
    const session = await allowedAccount();
    if (!session) return json({ kind: "unavailable" }, 404);
    const key = readKey();
    if (!key) return json({ kind: "offline" }, 503);
    const data = await parse(request);
    if (!data) return json({ kind: "invalid" }, 400);
    const digest = createHash("sha256").update(JSON.stringify(data)).digest("hex");
    const planned = planReaction({ post: data.post, digest, scene: undefined, choice: undefined });
    const person = data.person ?? planned.person?.id;
    if (!person) return json({ kind: "silent" });
    // These counters are durable across Vercel instances. Fail closed if Supabase is unavailable.
    const quotas = [
      { key: "kq-social-beta-minute:" + session.customerId, label: "minute", windowSeconds: 60, maxHits: 3, status: 429, kind: "paused" },
      { key: "kq-social-beta-daily", label: "daily", windowSeconds: 86400, maxHits: 16, status: 429, kind: "paused" },
      { key: "kq-social-beta:" + session.customerId + ":" + digest, label: "duplicate", windowSeconds: 86400, maxHits: 1, status: 409, kind: "duplicate" },
    ];
    for (const { key: quotaKey, label, windowSeconds, maxHits, status, kind } of quotas) {
      const rate = await hitRateLimit({ key: quotaKey, windowSeconds, maxHits });
      if (!rate.allowed) {
        logRateLimitRejection({ endpoint: "POST /api/arena/placard/social-beta", key: "kq-social-beta:" + label,
          ip: getRequestIp(request), windowSeconds, maxHits, retryAfterSeconds: rate.retryAfterSeconds });
        return Response.json({ kind }, { status, headers: { ...headers, "Retry-After": String(rate.retryAfterSeconds) } });
      }
    }
    const result = await pilotReply({
      key: digest, post: data.post, character: person, exchange: data.exchange, proactive: !data.exchange,
      facts: ["Fil fictif de L’Arène. Aucun résultat commercial confirmé."], allowQuestion: false, closing: true,
      tone: planned.person?.id === person ? planned.person?.tone : undefined,
      stance: data.exchange ? null : planned.stance, editorialAngle: undefined, prior: undefined, focusText: true,
    }, {
      reserve: async () => true, chosenModel: strongModel,
      send: (endpoint: string, body: unknown, options: { signal: AbortSignal }) =>
        fetch("https://api.openai.com/v1" + endpoint, {
          method: "POST", redirect: "error", cache: "no-store",
          signal: options.signal,
          headers: { authorization: "Bearer " + key, "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
    });
    if (result.kind !== "reply" || !("text" in result)) return json({ kind: result.kind });
    const name = (neighbors as Record<string, { name: string }>)[person].name;
    return json({ kind: "reply", person, name, text: result.text, model: "model" in result ? result.model : undefined });
  } catch {
    return json({ kind: "offline" }, 503);
  }
}
