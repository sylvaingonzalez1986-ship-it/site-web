import type { KqPrintedArtKind } from "../KqPrintedArt";
import type { VillagePlaceId } from "./village-layout";
import type { VillageBuildingKind } from "./village-buildings";
import type { VillageEvolution } from "@/lib/kq-village-evolution";
import type { VillageSnapshot } from "./useVillageActivity";
import type { ArenaDaily } from "@/lib/kq-arena-daily";

export const PORT_ART: Record<VillagePlaceId, KqPrintedArtKind> = {
  warehouse: "warehouse", market: "commerce", bank: "accounts", office: "field-guide", shop: "harbour-sign",
  arena: "school", missions: "missions", collection: "arena", "hemp-farm": "village-farm",
};
const names: Record<VillagePlaceId, [string, string]> = {
  warehouse: ["Entrepôt", "Warehouse"], bank: ["Banque", "Bank"], office: ["Équipage", "Crew"],
  market: ["Commerce", "Trade"], missions: ["Missions", "Missions"], arena: ["Encyclopédie", "Library"],
  collection: ["Arène", "Arena"], shop: ["Capitainerie", "Harbour office"], "hemp-farm": ["Ferme chanvrière", "Hemp farm"],
};
export function portName(id: VillagePlaceId, lang: string) { return names[id][lang === "en" ? 1 : 0]; }

export function isPortVisit(id: VillageBuildingKind) {
  return id !== "arena";
}

// A daily itinerary comes from the same feeds as the signs. Never infer a
// transfer from the full warehouse, a sale from a cure or a match from a date.
export function portCalls(state: VillageSnapshot | null, feed: VillageEvolution, arena: ArenaDaily | undefined, en: boolean) {
  const calls: { id: "warehouse" | "market" | "collection" | "missions"; detail: string }[] = [];
  if (feed.dryingReady) {
    const n = feed.dryingReady;
    calls.push({id:"warehouse", detail: en ? `${n} to transfer` : `${n} lot${n > 1 ? "s" : ""} à transférer`});
  } else if (feed.storageReady) {
    const n = feed.storageReady;
    calls.push({id:"warehouse", detail: en ? `${n} mature` : `${n} lot${n > 1 ? "s affinés" : " affiné"}`});
  }
  if (state?.readyLotCount) {
    const n = state.readyLotCount;
    calls.push({id:"market", detail: en ? `${n} to sell` : `${n} lot${n > 1 ? "s" : ""} à vendre`});
  }
  if (arena?.kind === "open") calls.push({id:"collection", detail: en ? "Daily match open" : "Partie du jour ouverte"});
  if (calls.length === 0 && state) calls.push({id:"warehouse", detail: state.activeRun
    ? (en ? "Resume growing" : "Reprendre ma culture") : (en ? "Start growing" : "Commencer une culture")});
  if (calls.length === 0) calls.push({id:"missions", detail: en ? "Check my missions" : "Voir mes missions"});
  return calls;
}
