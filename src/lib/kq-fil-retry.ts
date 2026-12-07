import type { KqSocialHistoryEntry } from "./kanab-quest-social-types";

export const KQ_FIL_RETRY_DELAY_MS = 45_000;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function parseKqFilRetry(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { action, postId } = value as Record<string, unknown>;
  return action === "retry-fil-reaction" && typeof postId === "string" && uuid.test(postId)
    && Object.keys(value).length === 2 ? postId.toLowerCase() : null;
}

export function canRetryKqFilPost(post: KqSocialHistoryEntry, now: number): boolean {
  const age = now - Date.parse(post.createdAt);
  return post.action === "publish" && !!post.platform && post.filIntegrated === true
    && Number.isFinite(age) && age >= KQ_FIL_RETRY_DELAY_MS;
}
