import { isArenaPrelaunch } from "@/lib/arena-opening";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { KanabQuestMaintenance } from "@/components/contest/KanabQuestMaintenance";
import { isKqMaintenanceEnabled } from "@/lib/kq-maintenance";
import { ArenaGameEntry } from "@/components/contest/ArenaGameEntry";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isContestFeatureEnabledServer } from "@/lib/contest-feature";
import { isKqGameOpen } from "@/lib/kanab-quest-player-access";
import { isKqMaintenanceAdminIdentity, isKqPlayerRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { sanitizeNextPath } from "@/lib/safe-next-path";
import { getArenaBetaConnectionKey } from "@/lib/supabase/arena-beta-connection";
import { resolveArenaBetaResetVersion } from "@/lib/arena-beta-reset-server";
import { normalizeKqVillageLocation } from "@/lib/kanab-quest-world-mode";

export const metadata: Metadata = {
  title: "Kanab Quest",
  robots: { index: false, follow: false },
};

export default async function PlacardPlayerPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (isKqMaintenanceEnabled()) {
    const session = await getCurrentCustomerSessionByBackend("identity");
    if (!session || !isKqMaintenanceAdminIdentity(session)) return <KanabQuestMaintenance />;
    const connectionKey = await getArenaBetaConnectionKey(session.customerId);
    return <ArenaGameEntry key={session.customerId} userId={session.customerId} connectionKey={connectionKey}
      betaConnectionKey={isKqGameOpen() ? null : connectionKey} roomEquipmentAdmin />;
  }
  if (isArenaPrelaunch() && !await isKqPlayerRequestEnabled()) redirect("/arene?mode=jouer&ouverture=1");
  const gameOpen = isKqGameOpen();
  if (!gameOpen && !isContestFeatureEnabledServer()) notFound();
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(await searchParams)) {
      if (typeof value === "string") query.append(key, value);
      else if (Array.isArray(value)) for (const entry of value) query.append(key, entry);
    }
    const search = normalizeKqVillageLocation(query.size ? `?${query}` : "");
    const nextPath = sanitizeNextPath(`/arene/placard${search}`, "/arene/placard");
    redirect(`/compte/connexion?next=${encodeURIComponent(nextPath)}`);
  }
  if (!gameOpen && !await isKqPlayerRequestEnabled()) notFound();
  const [connectionKey, resetVersion] = await Promise.all([
    getArenaBetaConnectionKey(session.customerId),
    resolveArenaBetaResetVersion(session.customerId),
  ]);
  return <ArenaGameEntry key={session.customerId} userId={session.customerId} connectionKey={connectionKey}
    betaConnectionKey={gameOpen ? null : connectionKey} {...(resetVersion ? { resetVersion } : {})} />;
}
