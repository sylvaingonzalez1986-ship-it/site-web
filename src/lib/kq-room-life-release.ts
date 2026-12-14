import "server-only";
import { isKqMaintenanceEnabled } from "@/lib/kq-maintenance";

/** The sandbox switch can never open live traffic. The release switch applies
 * only during maintenance; route and account enrolment still enforce identity. */
export function isKqRoomLifeHostEnabled(): boolean {
  if (process.env.VERCEL_ENV === "production") {
    return process.env.KQ_ROOM_LIFE_ADMIN_ROLLOUT === "1" && isKqMaintenanceEnabled();
  }
  return process.env.KQ_ROOM_LIFE_SANDBOX === "1";
}

export async function isKqRoomLifeEnabledForUser(userId: string): Promise<boolean> {
  if (!isKqRoomLifeHostEnabled()) return false;
  if (process.env.VERCEL_ENV !== "production") return true;
  const { getCurrentCustomerSessionByBackend } = await import("@/lib/customer-backend");
  const { isKqMaintenanceAdminIdentity } = await import("@/lib/kanab-quest-player-request-access");
  const identity = await getCurrentCustomerSessionByBackend("identity");
  return identity?.customerId === userId && Boolean(isKqMaintenanceAdminIdentity(identity));
}
