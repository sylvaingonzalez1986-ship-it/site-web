import "server-only";

export function isKqRoomLifeHostEnabled(): boolean {
  return process.env.VERCEL_ENV === "production" || process.env.KQ_ROOM_LIFE_SANDBOX === "1";
}

export async function isKqRoomLifeEnabledForUser(userId: string): Promise<boolean> {
  if (!isKqRoomLifeHostEnabled()) return false;
  if (process.env.VERCEL_ENV !== "production") return true;
  const { getCurrentCustomerSessionByBackend } = await import("@/lib/customer-backend");
  const { isKqPlayerIdentityEnabled } = await import("@/lib/kanab-quest-player-request-access");
  const identity = await getCurrentCustomerSessionByBackend("identity");
  return identity?.customerId === userId && await isKqPlayerIdentityEnabled(identity);
}
