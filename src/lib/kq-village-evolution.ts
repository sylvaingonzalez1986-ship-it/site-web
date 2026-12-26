import {confirmedKqWorldLifeChanges,nextKqWorldLifeBaseline,type KqWorldLifeSnapshot} from "./kq-world-life";

/** A village sign describes the current accepted reading, not population or a
 * facility that the player has not bought. Null means unavailable, not zero. */
export function villageEvolution(snapshot: KqWorldLifeSnapshot | null) {
  const valid=snapshot?.valid===true;
  return {
    dryingTarget: valid ? readyTarget(snapshot.drying) : null,
    storageTarget: valid ? readyTarget(snapshot.lots) : null,
    contacts:valid && snapshot.revision!==null ? snapshot.shops : null,
    clients:valid && snapshot.revision!==null ? snapshot.clients : null,
    drying:valid && snapshot.drying!==null ? snapshot.drying.length : null,
    dryingReady:valid && snapshot.drying!==null ? snapshot.drying.filter(lot=>lot.ready).length : null,
    storage:valid && snapshot.lots!==null ? snapshot.lots.length : null,
    storageReady:valid && snapshot.lots!==null ? snapshot.lots.filter(lot=>lot.ready).length : null,
  };
}
export type VillageEvolution=ReturnType<typeof villageEvolution>;

export function advanceVillageEvidence(previous:KqWorldLifeSnapshot|null,current:KqWorldLifeSnapshot|null,allowReaction:boolean) {
  if(!current?.valid)return {baseline:null,marketChanged:false,warehouseChanged:false};
  if(previous?.scope===current.scope && current.sequence<=previous.sequence)return {baseline:previous,marketChanged:false,warehouseChanged:false};
  const changes=allowReaction?confirmedKqWorldLifeChanges(previous,current):[];
  return {baseline:nextKqWorldLifeBaseline(previous,current),marketChanged:changes.some(row=>row.kind==="shop"||row.kind==="clients"),warehouseChanged:changes.some(row=>row.kind==="drying"||row.kind==="storage")};
}

export function villageEvolutionLabel(id:string,summary:VillageEvolution,lang:string) {
  const label=(n:number,singular:string,plural:string)=>`${n.toLocaleString(lang==="en"?"en-GB":"fr-FR")} ${n===1?singular:plural}`;
  if(id==="market")return [summary.contacts!==null?label(summary.contacts.length,lang==="en"?"contact":"contact",lang==="en"?"contacts":"contacts"):null,summary.clients!==null?label(summary.clients,lang==="en"?"customer":"client",lang==="en"?"customers":"clients"):null].filter(Boolean).join(" · ");
  if(id==="warehouse")return [summary.dryingReady!==null&&summary.dryingReady>0?label(summary.dryingReady,lang==="en"?"transfer":"transfert",lang==="en"?"transfers":"transferts"):null,summary.storageReady!==null&&summary.storageReady>0?label(summary.storageReady,lang==="en"?"mature lot":"lot affiné",lang==="en"?"mature lots":"lots affinés"):null].filter(Boolean).join(" · ");
  return "";
}

/** One short line fits a projected sign. The full breakdown stays in the
 * directory and on the building sheet. Never add unlike quantities together. */
export function villageSignDetail(id: string, value: VillageEvolution, status: string | null, lang: string, readyLots?: number) {
  const en = lang === "en";
  if (id === "market" && readyLots) return status;
  if (id === "warehouse") {
    const n = value.dryingReady;
    if (n) return en ? `${n} to transfer` : `${n} lot${n > 1 ? "s" : ""} à transférer`;
    if (value.storageReady) return villageEvolutionLabel(id, value, lang);
  }
  if (id === "market" && (value.contacts?.length || value.clients)) {
    if (value.contacts?.length) return villageEvolutionLabel(id, { ...value, clients: null }, lang);
    return villageEvolutionLabel(id, { ...value, contacts: null }, lang);
  }
  return status || villageEvolutionLabel(id, value, lang);
}

/** Only an unambiguous ready lot can be preselected on entering a room. */
function readyTarget(rows: KqWorldLifeSnapshot["lots"]) {
  const ready = rows?.filter(lot => lot.ready);
  return ready?.length === 1 ? ready[0] : null;
}

export function villageRoomHref(section: "drying" | "storage", lot: { id: string } | null) {
  return `/arene/placard?view=workshop&section=${section}` + (lot ? `&flower=${encodeURIComponent(lot.id)}` : "");
}
