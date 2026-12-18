const dismissed = new Set<string>();
// A reset acknowledgement must outlive the old adventure storage purge.
export const betaNoticeStorageKey = (owner: string, notice: "welcome" | "reset" = "welcome") =>
  notice === "reset" ? `quarter-beta-reset-notice:v1:${owner}` : `kq:beta-notice:v1:${owner}`;
const memoryKey = (key: string, connection: string) => JSON.stringify([key, connection]);
export function hasDismissedBetaNotice(owner: string, connection: string, storage: Pick<Storage, "getItem">, notice: "welcome" | "reset" = "welcome") {
  const key = betaNoticeStorageKey(owner, notice);
  if (dismissed.has(memoryKey(key, connection))) return true;
  try {
    const seen = storage.getItem(key) === connection;
    if (seen) dismissed.add(memoryKey(key, connection));
    return seen;
  } catch { return false; }
}
export function dismissBetaNotice(owner: string, connection: string, storage: Pick<Storage, "setItem">, notice: "welcome" | "reset" = "welcome") {
  const key = betaNoticeStorageKey(owner, notice);
  dismissed.add(memoryKey(key, connection));
  try { storage.setItem(key, connection); } catch { /* The current visit remains usable if persistence is blocked. */ }
}
