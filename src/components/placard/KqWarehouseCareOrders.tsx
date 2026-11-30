"use client";

import { useEffect, useRef, useState } from "react";
import { Droplets, ListOrdered, MapPin, X } from "lucide-react";
import { createClientRequestKey } from "@/lib/client-request-key";
import { KQ_WAREHOUSE_CARE_SETPOINT, type KqWarehouseCareCommand, type KqWarehouseCareKind,
  type KqWarehouseCareMissionStatus, type KqWarehouseCareNeed, type KqWarehouseCareProgram, type KqWarehouseCareQuote } from "@/lib/kanab-quest-warehouse-care";
import { getKqWarehouseStationCoverage } from "@/lib/kanab-quest-warehouse-stations";
import type { KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import { useWarehouseCareOrders } from "./useWarehouseCareOrders";
import type { KqGrowRoomEvent } from "./KqGrowRoomModel";
import styles from "./KqWarehouseCareOrders.module.css";

const statuses: Record<KqWarehouseCareMissionStatus | "scheduled", string> = {
  queued:"En attente", travel:"En déplacement", working:"Intervention en cours", completed:"Terminée",
  blocked:"Bloquée", cancelled:"Annulée", scheduled:"Programmée en centrale",
};
const condition = {good:"Eau suffisante", watch:"À surveiller", care:"Besoin d’eau"};
const kindLabel = {water:"Arroser", nutrition:"Apporter la nutrition de base"};
function careReason(reason: string | null) {
  if (reason?.startsWith("Passage bloqué")) return "Passage bloqué. Libère une allée dans Aménager, enregistre le plan puis redonne l’ordre.";
  return reason;
}
const due = (need: KqWarehouseCareNeed) => need.status === "care" && !need.pending;
export type WarehouseCareTarget = {zoneId:string; kind:KqWarehouseCareKind; key:number; stationSettings?:boolean};
type Props = {
  plan:KqWarehouseState; scope:string; target:WarehouseCareTarget | null;
  onLocate:(id:string, scroll?:boolean, showActions?:boolean)=>void; onEvent:(event:KqGrowRoomEvent | null)=>void;
  onNeeds:(needs:KqWarehouseCareNeed[])=>void;
  onPrograms:(programs:KqWarehouseCareProgram[] | null)=>void;
  onProducts:(zoneId:string)=>void;
};

export function KqWarehouseCareOrders({plan, scope, target, onLocate, onEvent, onNeeds, onPrograms, onProducts}:Props) {
  const {state,busy,error,retry,request} = useWarehouseCareOrders(scope);
  const [open,setOpen] = useState(false);
  const [zoneIds,setZoneIds] = useState<string[]>([]);
  const [kind,setKind] = useState<KqWarehouseCareKind>("water");
  const [quote,setQuote] = useState<KqWarehouseCareQuote | null>(null);
  const [notice,setNotice] = useState("");
  const [lastTarget,setLastTarget] = useState<WarehouseCareTarget | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const settings = useRef<HTMLDetailsElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const locked = busy || !!retry;
  const needs = state?.needs;
  const mission = state?.missions.find(m => m.status === "working" || m.status === "travel");
  const missionId = mission?.id, missionZone = mission?.zoneId, missionKind = mission?.kind, missionStatus = mission?.status;
  useEffect(() => {
    onEvent(missionId && missionZone ? {id:missionId + missionStatus, zoneId:missionZone,
      gesture:missionStatus === "travel" ? "inspect" : missionKind === "water" ? "water" : "pour",
      carePhase:missionStatus === "travel" ? "travel" : "working"} : null);
    return () => onEvent(null);
  }, [missionId,missionZone,missionKind,missionStatus,onEvent]);
  useEffect(() => { if (needs) onNeeds(needs); }, [needs,onNeeds]);
  const programs = state?.programs;
  useEffect(() => { onPrograms(programs ?? null); }, [programs,onPrograms]);
  if (target !== lastTarget) {
    setLastTarget(target);
    if (target) {
      setOpen(true); setKind(target.kind); setZoneIds([target.zoneId]); setQuote(null); setNotice("");
    }
  }
  useEffect(() => {
    if (target?.stationSettings && settings.current) {
      settings.current.open = true;
      settings.current.querySelector<HTMLSelectElement>(`[data-care-setpoint="${CSS.escape(target.zoneId)}"]`)?.focus();
    } else if (target) title.current?.focus();
  }, [target]);
  const labels = new Map(plan.zones.map(z => [z.id,z.name]));
  const name = (zoneId:string) => labels.get(zoneId) || "Zone retirée du plan";
  const awaiting = needs?.filter(due) ?? [];
  const queued = state?.missions.filter(m => m.status === "queued") ?? [];
  const coverage = open ? getKqWarehouseStationCoverage(plan) : undefined;
  const describe = (need:KqWarehouseCareNeed) => need.pending ? condition[need.status] + " · " + statuses[need.pending] : condition[need.status];
  async function act(command:KqWarehouseCareCommand) {
    const result = await request(command);
    if (!result) { if (command.action !== "quote") setQuote(null); return; }
    setQuote(result.quote ?? null);
    if (command.action === "enqueue") {
      const first = quote?.targets.find(t => t.accepted);
      setOpen(false); opener.current?.focus({preventScroll:true});
      if (first) onLocate(first.zoneId, true, false);
    }
    if (command.action !== "quote") setNotice(command.action === "enqueue" ? "Ordre enregistré. Suis ton personnage dans la file." :
      command.action === "cancel" ? "Mission annulée. Les ressources réservées sont libérées." :
      command.action === "reorder" ? "Ordre de passage modifié." : "Consigne enregistrée pour les prochains passages.");
  }
  function showAll() {
    setOpen(true); setQuote(null); setKind("water"); setZoneIds(awaiting.map(n => n.zoneId));
    if (awaiting[0]) onLocate(awaiting[0].zoneId, false);
    requestAnimationFrame(() => title.current?.focus());
  }
  function close() { setOpen(false); opener.current?.focus(); }
  return <section aria-label="Besoins des cultures" data-warehouse-care-orders>
    <div className={styles.bar}>
      <p role="status" aria-atomic="true"><Droplets size={17} aria-hidden="true"/> <strong>{!state ? "Suivi de l’eau" : mission ?
        statuses[mission.status] + " · " + name(mission.zoneId) : awaiting.length ?
        `${awaiting.length} culture${awaiting.length > 1 ? "s ont" : " a"} besoin d’eau` :
        state.missions[0]?.status === "completed" ? "Soin terminé · " + name(state.missions[0].zoneId) :
        state.missions[0]?.status === "blocked" ? "Mission bloquée · " + state.missions[0].reason : needs?.some(n => n.pending) ? "Soins programmés" :
        needs?.some(n => n.status === "watch") ? "Eau à surveiller" : "Besoins des cultures"}</strong></p>
      <button type="button" ref={opener} aria-expanded={open} onClick={open ? close : showAll}>
        {open ? <X size={16}/> : <ListOrdered size={16}/>} {open ? "Fermer les soins" : awaiting.length ? "S’en occuper" : "Voir les soins"}</button>
    </div>
    {error && <p className={styles.notice} role="alert">{error} <button type="button" disabled={busy} onClick={() => retry ? void act(retry) : void request()}>
      {retry ? "Vérifier le même ordre" : "Actualiser"}</button></p>}
    {open && <div className={styles.sheet}>
      <h3 ref={title} tabIndex={-1}>Soins des cultures</h3>
      <p>Arrosoir de base et eau de l’entrepôt. Le personnage intervient sur le plan enregistré.</p>
      <fieldset disabled={locked}><legend>Cultures à traiter</legend>
        <button type="button" onClick={() => {setKind("water"); setZoneIds(awaiting.map(n => n.zoneId)); setQuote(null);}}>
          Sélectionner les cultures à arroser ({awaiting.length})</button>
        <ul>{needs?.map(need => <li key={need.runId}>
          <label><input type="checkbox" checked={zoneIds.includes(need.zoneId)} onChange={e => {
            setZoneIds(ids => e.target.checked ? [...ids,need.zoneId] : ids.filter(id => id !== need.zoneId)); setQuote(null);
          }}/><span><strong>{name(need.zoneId)}</strong><small>{describe(need)} · {need.waterPercent} % d’eau</small></span></label>
          <button type="button" aria-label={`Localiser ${name(need.zoneId)}`} onClick={() => onLocate(need.zoneId)}><MapPin size={18}/></button>
        </li>)}</ul>
        {!needs?.length && <p>{state ? "Aucune culture en phase de soins." : "Lecture des cultures…"}</p>}
        <label>Intervention <select value={kind} onChange={e => {setKind(e.target.value as KqWarehouseCareKind); setQuote(null);}}>
          <option value="water">Arroser</option><option value="nutrition">Apporter la nutrition de base</option></select></label>
        <button type="button" disabled={!zoneIds.length} onClick={() => void act({action:"quote",kind,zoneIds})}>Vérifier l’ordre</button>
      </fieldset>
      {kind === "nutrition" && zoneIds.length === 1 && <button type="button" onClick={() => onProducts(zoneIds[0])}>
        Autres intrants et soins ciblés</button>}
      {quote && <section aria-label="Devis du soin" data-care-order-quote><h4>{kindLabel[quote.kind]}</h4>
        <ul>{quote.targets.map(t => <li key={t.zoneId}><span>{name(t.zoneId)} · {t.accepted
          ? quote.kind === "water" ? `${t.waterLitres} L de jeu` : `${t.inputDoses} dose de base` : careReason(t.reason)}</span></li>)}</ul>
        <p>{quote.workHours.toLocaleString("fr-FR")} h de travail en jeu · environ {Math.ceil(quote.durationSeconds/60)} min réelles · {quote.inputDoses} dose(s) du stock</p>
        <p>{quote.kind === "water" ? "Le passage remonte la réserve d’eau de chaque zone traitée jusqu’à sa consigne." :
          "La nutrition de base est réservée pour les passages retenus et consommée au soin effectif."}</p>
        <button type="button" data-primary disabled={locked || !quote.targets.some(t => t.accepted)} onClick={() => void act({
          action:"enqueue",kind:quote.kind,zoneIds,expectedQuoteKey:quote.quoteKey,requestKey:createClientRequestKey()})}>Envoyer mon personnage</button>
      </section>}
      <p role="status">{notice}</p>
      {!!needs?.length && <details ref={settings}><summary>Consignes et arrosage en centrale</summary>
        <p>La réserve diminue selon le stade, jusqu’à 28 % pendant une longue absence. La consigne fixe le niveau visé par le prochain arrosage. Le besoin d’eau seul ne fait pas perdre la culture.</p>
        {needs.map(need => <div key={need.runId}><h4>{name(need.zoneId)}</h4>
          <label>Objectif d’eau <select data-care-setpoint={need.zoneId} value={need.targetPercent} disabled={locked} onChange={e => void act({
            action:"setpoint",zoneId:need.zoneId,targetPercent:Number(e.target.value),requestKey:createClientRequestKey()})}>
            {Array.from({length:KQ_WAREHOUSE_CARE_SETPOINT.max-KQ_WAREHOUSE_CARE_SETPOINT.min+1},(_,i) => i+KQ_WAREHOUSE_CARE_SETPOINT.min)
              .map(value => <option key={value} value={value}>{value} %</option>)}</select></label>
          {coverage?.placements.filter(s => s.code === "SIM-WATER-03" && (coverage.cells.some(c => c.placementId === s.id && c.zoneId === need.zoneId)
            || state?.programs.some(p => p.stationId === s.id && p.zoneId === need.zoneId))).map(s => {
            const p = state?.programs.find(p => p.stationId === s.id && p.zoneId === need.zoneId);
            return <div key={s.id}><p>Centrale · colonne {s.x+1}, ligne {s.y+1} · {p ? p.reason || "Arrosage programmé" : "Installée · aucun arrosage programmé"}</p>
              <button type="button" disabled={locked} onClick={() => void act({action:"station",stationId:s.id,zoneId:need.zoneId,enabled:!p,requestKey:createClientRequestKey()})}>
                {p ? "Arrêter le programme" : "Programmer l’arrosage"}</button></div>;
          })}
        </div>)}
      </details>}
      <h4>File du personnage</h4>
      {state?.missions.length ? <ol>{state.missions.map(m => {
        const index = queued.findIndex(q => q.id === m.id);
        return <li key={m.id} data-care-mission-status={m.status}><span><strong>{name(m.zoneId)} · {kindLabel[m.kind]}</strong>
          <small>{statuses[m.status]}{m.reason && " · " + careReason(m.reason)}</small></span>
          {m.status === "queued" && <div className={styles.actions}>
            {(["up","down"] as const).map((direction,i) => <button type="button" key={direction}
              disabled={locked || (i === 0 ? index === 0 : index === queued.length-1)}
              aria-label={`${i ? "Reculer" : "Avancer"} la mission de ${name(m.zoneId)}`}
              onClick={() => void act({action:"reorder",missionId:m.id,direction,requestKey:createClientRequestKey()})}>{i ? "↓" : "↑"}</button>)}
            <button type="button" disabled={locked} onClick={() => void act({action:"cancel",missionId:m.id,requestKey:createClientRequestKey()})}>Annuler</button></div>}
        </li>;
      })}</ol> : <p>Aucun ordre dans la file.</p>}
    </div>}
  </section>;
}
