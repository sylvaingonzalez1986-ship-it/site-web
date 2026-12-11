import type { KqMediumSnapshot } from "./kq-medium-recipes";
type Pots = NonNullable<KqMediumSnapshot["pots"]>;

// Retired from sale. Saved/reserved fabric pots remain assignable.
export function getKqPotSelection(pots: Pots) {
 const kept = new Set(Object.values(pots.zones).flatMap(zone=>[zone.nextModel,zone.runningModel]).filter((code): code is string=>!!code));
 return Object.entries(pots.models).flatMap(([code, model]) =>
  (pots.stock[code]?.total??0)>0 || kept.has(code) ? [{code,model}] : []
 ).sort((a,b)=>a.model.mlPerPot-b.model.mlPerPot||a.code.localeCompare(b.code));
}
