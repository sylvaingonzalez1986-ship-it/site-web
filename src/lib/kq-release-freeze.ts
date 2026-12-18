/**
 * Temporary cutover fence, separate from the public maintenance screen.
 * GETs that resolve the simulation also write, so they are blocked too.
 * No owner/admin bypass. This only fences HTTP, not Supabase scheduled jobs
 * or order-triggered bonus reconciliation; those need separate release checks.
 */
const prefixes = ["/api/arena", "/api/admin/arena", "/api/admin/placard", "/arene/placard", "/dev/placard"];
const gameJobs = new Set(["/api/cron/lot-league", "/api/cron/placard-crypto", "/api/cron/placard-online"]);
const gameClaims = new Set(["/api/account/order-cash-rewards", "/api/contest/producer-rewards", "/api/contest/badges/claim"]);

export function kqReleaseFreezeBlocks(pathname: string, method: string): boolean {
  const path = pathname.replace(/\/+$/, "");
  if (prefixes.some(prefix => path === prefix || path.startsWith(prefix + "/"))) return true;
  if (gameJobs.has(path)) return true;
  return gameClaims.has(path) && !["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
}
