import type { KqOfficialFlower, KqStorageSnapshot } from "./kanab-quest-api";

export type KqCampaignLotSnapshot = Pick<KqStorageSnapshot, "serverNow" | "dryingTransfers" | "lots">;

/** A room is inferred only from a confirmed record for this exact flower. */
export function getKqCampaignLotFollowUp(
  flower: Pick<KqOfficialFlower, "id" | "status" | "storage">,
  snapshot?: KqCampaignLotSnapshot,
) {
  const target = `&flower=${encodeURIComponent(flower.id)}`;
  if (flower.status !== "available") return {
    kind: "arena", status: null, action: "Voir cette Fleur", href: `/arene/placard?view=arena${target}`,
  } as const;

  const stored = snapshot ? snapshot.lots.find(lot => lot.flowerId === flower.id)?.projection : flower.storage;
  if (stored) return {
    kind: "storage", status: stored.stage === "ready" ? "Affinage terminé" : "Affinage en cours",
    action: "Voir le lot au Stockage", href: `/arene/placard?view=workshop&section=storage${target}`,
  } as const;

  const drying = snapshot?.dryingTransfers?.find(lot => lot.flowerId === flower.id);
  if (drying) {
    const readyAt = Date.parse(drying.readyAt), now = Date.parse(snapshot!.serverNow);
    const status = !Number.isFinite(readyAt) || !Number.isFinite(now)
      ? "Au Séchoir" : readyAt > now ? "Séchage en cours" : "Prêt à transférer";
    return {
      kind: "drying", status, action: "Voir le lot au Séchoir",
      href: `/arene/placard?view=workshop&section=drying${target}`,
    } as const;
  }
  return {
    kind: "unknown", status: "Emplacement à confirmer", action: "Vérifier le suivi du lot",
    href: `/arene/placard?view=harvests${target}`,
  } as const;
}
