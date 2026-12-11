import "server-only";
import { isKqMaintenanceEnabled } from "@/lib/kq-maintenance";
import { isArenaPrelaunch } from "@/lib/arena-opening";

import { ADMIN_ALLOWED_EMAIL, isAllowedAdminEmail, normalizeEmail } from "@/lib/admin-allowlist";
import { isContestBetaAccessRestrictedServer, isContestFeatureEnabledServer } from "@/lib/contest-feature";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameOpen, isKqPlayerApiEnabled } from "@/lib/kanab-quest-player-access";
import { loadContestBetaTesterEnabled } from "@/lib/supabase/customer-backend";

type KqVerifiedIdentity = { customerId: string; customer: { email: string } };

/** The maintenance preview is for the shop owner only, not the general beta list. */
export function isKqMaintenanceAdminIdentity(session: KqVerifiedIdentity | null): boolean {
  const email = normalizeEmail(session?.customer.email);
  return Boolean(session?.customerId) && isContestFeatureEnabledServer()
    && email === ADMIN_ALLOWED_EMAIL && isAllowedAdminEmail(email);
}

export async function isKqMaintenanceAdminRequest(): Promise<boolean> {
  const session = await getCurrentCustomerSessionByBackend("identity");
  return isKqMaintenanceAdminIdentity(session);
}

/** The public scoreboards can be consulted from the lobby before a prize season opens. */
export async function isArenaRankingRequestEnabled(): Promise<boolean> {
  if (!isArenaPrelaunch() && isContestFeatureEnabledServer() && !isContestBetaAccessRestrictedServer()) return true;
  return isKqPlayerRequestEnabled();
}

/** Same access rules, using a verified identity without creating a customer profile. */
export async function isKqPlayerIdentityEnabled(session: KqVerifiedIdentity | null): Promise<boolean> {
  if (isKqMaintenanceEnabled()) return isKqMaintenanceAdminIdentity(session);
  if (!isArenaPrelaunch() && isKqGameOpen()) return true;
  if (!isContestFeatureEnabledServer() || !session) return false;
  return isAllowedAdminEmail(session.customer.email) || await loadContestBetaTesterEnabled(session.customerId);
}

/** Private production preview uses the existing, server-verified customer roles.
 * Public launch approvals remain independent. Never cache this across requests.
 * Player routes still require an identity and use its customerId for every action.
 */
export async function isKqPlayerRequestEnabled(): Promise<boolean> {
  if (isKqMaintenanceEnabled()) return isKqMaintenanceAdminRequest();
  if (!isArenaPrelaunch() && isKqPlayerApiEnabled()) return true;
  if (!isContestFeatureEnabledServer()) return false;

  const session = await getCurrentCustomerSessionByBackend();
  if (!session) return false;
  return isAllowedAdminEmail(session.customer.email)
    || session.customer.contestBetaEnabled === true;
}

/** Personal game routes authenticate each request before reading or mutating a player's data. */
export async function isKqGameRequestEnabled(): Promise<boolean> {
  if (isKqMaintenanceEnabled()) return isKqPlayerRequestEnabled();
  return isKqGameOpen() || await isKqPlayerRequestEnabled();
}
