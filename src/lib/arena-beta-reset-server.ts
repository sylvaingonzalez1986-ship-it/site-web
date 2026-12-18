import "server-only";

// Non-public config: only the current authenticated player's matching version is serialized.
export function getArenaBetaResetVersion(ownerId: string): string | null {
  const version = process.env.KQ_BETA_RESET_NOTICE_VERSION?.trim();
  if (!version || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(version)) return null;
  const owners = process.env.KQ_BETA_RESET_NOTICE_OWNERS?.split(",").map(owner => owner.trim());
  return owners?.includes(ownerId) ? version : null;
}
