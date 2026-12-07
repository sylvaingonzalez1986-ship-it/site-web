import "server-only";
import { createSupabaseServiceClient } from "./admin";
import { hitRateLimit } from "../security-rate-limit";
import type { KqSocialHistoryEntry, KqSocialSnapshot } from "../kanab-quest-social-types";
import type { KqFilReaction } from "../kq-social-unified";
import { canRetryKqFilPost } from "../kq-fil-retry";
import { buildKqFilReactionInput } from "../kq-social-fil-context";
import { focusFor } from "../kq-social-beta/focus.mjs";
import { pilotReply, strongModel } from "../kq-social-beta/dialogue.mjs";
import { neighbors } from "../kq-social-beta/dist/neighbors.mjs";

type Row = { entry_id: string; person: string | null; display_name: string | null; body: string | null };
const asReaction = (row: Row): KqFilReaction | null => row.person && row.display_name && row.body
  ? { entryId: row.entry_id, person: row.person, name: row.display_name, text: row.body } : null;
export async function readKqFilReactions(userId: string, snapshot: KqSocialSnapshot): Promise<KqFilReaction[]> {
  const keys = snapshot.history.filter(e => e.filIntegrated).map(e => e.id);
  if (!keys.length) return [];
  const {data,error} = await createSupabaseServiceClient().from("kq_social_fil_reactions")
    .select("entry_id,person,display_name,body").eq("user_id",userId).in("entry_id",keys);
  if (error || !data) return [];
  return (data as Row[]).flatMap(row => {const reaction=asReaction(row);return reaction?[reaction]:[];});
}

type Outcome = "saved" | "already" | "unavailable" | "quiet" | "quota" | "cooldown" | "pending";
export async function generateKqFilReaction(userId: string, snapshot: KqSocialSnapshot, entry: KqSocialHistoryEntry, manualRetry = false): Promise<Outcome> {
  const key = process.env.KQ_SOCIAL_BETA_OPENAI_API_KEY?.trim();
  if (!key?.startsWith("sk-") || !entry.filIntegrated) return "unavailable";
  // A delayed initial job cannot overlap a retry on a recent post.
  if (manualRetry && !canRetryKqFilPost(entry, Date.now())) return "pending";
  const reactions = entry.action === "reply" ? await readKqFilReactions(userId, snapshot) : [];
  const input = buildKqFilReactionInput(snapshot, entry.id, reactions);
  if (!input || !Object.hasOwn(neighbors, input.character)) return "quiet";
  const db = createSupabaseServiceClient();

  if (manualRetry) {
    const existing = await db.from("kq_social_fil_reactions").select("body")
      .eq("user_id", userId).eq("entry_id", entry.id).maybeSingle();
    if (existing.error) return "unavailable";
    if (existing.data?.body) return "already";
    // Existing atomic database rate limiter: at most one retry per post in five
    // minutes, including across tabs or server instances. No published action is replayed.
    const lease = await hitRateLimit({ key: `kq-social-fil-retry:${userId}:${entry.id}`, windowSeconds: 300, maxHits: 1 });
    if (!lease.allowed) return "cooldown";
  }
  const ticket = await db.from("kq_social_fil_reactions")
    .upsert({ user_id: userId, entry_id: entry.id }, { onConflict: "user_id,entry_id", ignoreDuplicates: true })
    .select("entry_id").maybeSingle();
  if (ticket.error) return "unavailable";
  if (!manualRetry && !ticket.data) return "already";

  const reserveGeneration = () => hitRateLimit({ key: "kq-social-beta-daily", windowSeconds: 86400, maxHits: 16 });
  if (!(await reserveGeneration()).allowed) return "quota";

  // The maximum is still 16 generations in 24h. Each actual second editorial pass
  // uses one of those slots, under the same reservation for the original post.
  const deadline = AbortSignal.timeout(22_000);
  const transport = {
    reserve: async () => true, chosenModel: strongModel,
    send: (endpoint: string, body: unknown, options: { signal: AbortSignal }) => fetch("https://api.openai.com/v1" + endpoint, {
      method: "POST", headers: { authorization: "Bearer " + key, "content-type": "application/json" },
      signal: AbortSignal.any([deadline, options.signal]), redirect: "error", cache: "no-store", body: JSON.stringify(body),
    }),
  };
  let response = await pilotReply(input, transport);
  if (response.kind === "silent" && entry.action === "publish" && typeof input.post === "string" && !deadline.aborted) {
    const focus = focusFor(input.post);
    const angle = focus.metaOnly ? undefined : focus.topic?.angle ?? input.editorialAngle;
    // Retry an identifiable topic only; no retry on service errors, replies, or vague/internal posts.
    if (angle && (await reserveGeneration()).allowed && !deadline.aborted) {
      response = await pilotReply({ ...input, recoveryAngle: angle, allowQuestion: false }, transport);
      console.info("[kq-social-fil] second editorial pass", response.kind);
    }
  }
  if (response.kind !== "reply" || !("text" in response) || typeof response.text !== "string") {
    // Never log post text, provider response text, keys, or the player's identity.
    console.info("[kq-social-fil] generation", response.kind);
    return response.kind === "silent" ? "quiet" : "unavailable";
  }
  const person = input.character;
  const name = (neighbors as Record<string, { name: string }>)[person].name;
  const result = await db.from("kq_social_fil_reactions").update({ person, display_name: name, body: response.text })
    .eq("user_id", userId).eq("entry_id", entry.id).is("body", null).select("entry_id").maybeSingle();
  if (result.error) {
    console.warn("[kq-social-fil] save failed");
    return "unavailable";
  }
  return result.data ? "saved" : "already";
}
