import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { isKqSameOriginRequest } from "@/lib/kanab-quest-request-origin";
import { parseKqDiscussionCommand } from "@/lib/kanab-quest-social-discussions";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { getKqSocialDiscussions, KqDiscussionError } from "@/lib/supabase/kanab-quest-social-discussions-backend";

const headers = { "Cache-Control": "private, no-store, max-age=0" };
const MAX_BODY = 512;

async function readCommand(request: Request) {
  if (Number(request.headers.get("content-length")) > MAX_BODY) throw new KqDiscussionError("Choix trop volumineux.", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new KqDiscussionError("Choix invalide.", 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel();
      throw new KqDiscussionError("Choix trop volumineux.", 413);
    }
    chunks.push(part.value);
  }
  try {
    const command = parseKqDiscussionCommand(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    if (command) return command;
  } catch { /* Treat malformed JSON and invalid commands alike. */ }
  throw new KqDiscussionError("Choix invalide.", 400);
}

async function handle(request: Request, write: boolean) {
  try {
    if (!await isKqGameRequestEnabled()) throw new KqDiscussionError("Introuvable.", 404);
    const session = await getCurrentCustomerSessionByBackend("identity");
    if (!session) throw new KqDiscussionError("Connecte-toi pour retrouver tes discussions.", 401);
    if (write && !isKqSameOriginRequest(request)) throw new KqDiscussionError("Origine non autorisée.", 403);
    if (write && request.headers.get("x-kq-discussion-owner")?.toLowerCase() !== session.customerId.toLowerCase()) {
      throw new KqDiscussionError("Le compte a changé. Recharge les discussions pour continuer.", 409);
    }
    const limit = { key: `kq_social_discussions:${session.customerId}`, windowSeconds: 60, maxHits: 60 };
    const rate = await hitRateLimit(limit);
    if (!rate.allowed) {
      logRateLimitRejection({
        ...limit,
        endpoint: `${request.method} /api/arena/placard/social/discussions`,
        ip: getRequestIp(request),
        retryAfterSeconds: rate.retryAfterSeconds,
      });
      return NextResponse.json({ error: "Patiente un instant avant de réessayer." }, {
        status: 429, headers: { ...headers, "Retry-After": String(rate.retryAfterSeconds) },
      });
    }
    const command = write ? await readCommand(request) : undefined;
    return NextResponse.json(await getKqSocialDiscussions(session.customerId, command), { headers });
  } catch (error) {
    if (error instanceof KqDiscussionError) return NextResponse.json({ error: error.message }, { status: error.status, headers });
    return NextResponse.json({ error: "Les discussions sont momentanément indisponibles." }, { status: 503, headers });
  }
}

export async function GET(request: Request) { return handle(request, false); }
export async function POST(request: Request) { return handle(request, true); }
