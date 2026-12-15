"use client";

import { KqGameLoading } from "./KqGameLoading";
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { X } from "lucide-react";
import { applyKqRemoteCare, createKqScopedRequest, getKqRemoteActiveRun, getKqRemoteCareShop, type KqRemoteActiveRun } from "@/lib/kanab-quest-api";
import { createClientRequestKey } from "@/lib/client-request-key";
import { KQ_BUDDIES } from "@/lib/kanab-quest-game";
import { getKqTerralbaEffect } from "@/lib/kq-terralba-effects";
import { canApplyKqCareProduct, getKqCareProduct } from "@/lib/kanab-quest-care";
import { getKqCareFocusSectors, getKqCareSectorLabel, getKqCareZoneStock, parseKqCareReserveSnapshot } from "@/lib/kanab-quest-care-reserve";
import { getKqCareSectors, sectorKey } from "@/lib/kanab-quest-care-spatial";
import { getKqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import type { KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import type { KqWarehouseCultureSummary } from "./KqWarehouseCulture";
import { KqCareProductThumbnail, type KqCareShelfArt } from "./KqCareShelf";
import type { KqCareSceneTarget } from "./KqGrowRoomWarehouseEditor";
import type { StockArticle } from "./KqWarehouseCareStock";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import styles from "./KqWarehouseCareOrders.module.css";

type Props = {
  product: StockArticle; target: KqCareSceneTarget; plan: KqWarehouseState; runs: readonly KqWarehouseCultureSummary[];
  artRef: RefObject<KqCareShelfArt | null>;
  disabled: boolean; onClose: () => void; onSuccess: (zoneId: string) => void; onRestock: (code: string) => void;
};

export function KqWarehouseHealthDose({product, artRef, target, plan, runs, disabled, onClose, onSuccess, onRestock}: Props) {
  const heading = useId();
  const api = useKqTutorialApi();
  const dialog = useRef<HTMLDialogElement>(null);
  const sending = useRef(false);
  const receipt = useRef<{key:string; sector:string} | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [record, setRecord] = useState<{run:KqRemoteActiveRun; stock:number} | null>(null);
  const [choice, setChoice] = useState("");
  const summary = runs.find(r => target.kind === "zone" && r.zoneId === target.id);
  const runId = summary?.leaderRunId ?? summary?.runId;
  const variety = KQ_BUDDIES.find(buddie => buddie.code === summary?.buddieCode)?.name;
  const definition = getKqCareProduct(product.id);
  const zone = plan.zones.find(z => z.id === target.id);
  const terralba = getKqTerralbaEffect(product.id);
  const unit = definition?.kind === "pbi" ? "lâcher" : "charge";

  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    if (!runId) return;
    let active = true;
    const request = createKqScopedRequest("player",api.request);
    Promise.all([getKqRemoteActiveRun(request,{runId}), getKqRemoteCareShop(request,runId,"availability")])
      .then(([snapshot, inventory]) => {
        const stock = parseKqCareReserveSnapshot(inventory);
        const run = snapshot.activeRun;
        if (!run || run.runId !== runId || !stock) throw new Error("Le lot ou sa réserve a changé. Actualise le suivi.");
        if (active) setRecord({run, stock:getKqCareZoneStock(stock,product.id,target.id)});
      }).catch(e => { if (active) setError(e instanceof Error ? e.message : "Diagnostic indisponible."); });
    return () => { active = false; };
  }, [api, product.id, target.id, runId, refresh]);

  const investigation = record?.run.state.care?.investigationVersion === 1;
  const sectors = record && definition ? (investigation ? getKqCareSectors(record.run.state) : getKqCareFocusSectors(record.run.state,definition,true))
    .filter(cell => cell.zoneId === target.id && canApplyKqCareProduct(record.run.state,product.id,cell).allowed) : [];
  const selected = sectors.find(cell => sectorKey(cell) === choice) ?? sectors[0];
  const permission = record && canApplyKqCareProduct(record.run.state,product.id);
  const refusal = !runId ? "Choisis une culture active." : !record ? null :
    !selected ? permission && !permission.allowed ? permission.reason : investigation ? "Aucune case disponible dans cette zone pour ce bilan." : "Aucun foyer compatible dans cette zone. Consulte les observations de Santé." :
    record.stock < 1 ? "Aucune charge utilisable pour ce lot." : null;
  async function apply() {
    if (!runId || !record || !selected || refusal || disabled || sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      const sector = sectorKey(selected);
      if (receipt.current?.sector !== sector) receipt.current = {key:createClientRequestKey(),sector};
      await applyKqRemoteCare(runId,{requestKey:receipt.current.key,expectedUpdatedAt:record.run.updatedAt,
        productCode:product.id,target:selected,...(!investigation ? {confirmedFocus:true as const} : {})},createKqScopedRequest("player",api.request));
      onSuccess(target.id);
    } catch (e) { setError(e instanceof Error ? e.message : "Impossible de vérifier le soin."); }
    finally { sending.current = false; setBusy(false); }
  }
  return <dialog ref={dialog} className={`${styles.palette} ${styles.doseDialog}`} data-care-dose-dialog aria-labelledby={heading}
    onCancel={event => {event.preventDefault(); if (!sending.current) onClose();}}>
    <header className={styles.paletteHeader}><h3 id={heading}>Préparer le soin</h3>
      <button type="button" aria-label="Fermer la préparation" className={styles.close} disabled={busy} onClick={onClose}><X size={18}/></button></header>
    <p data-care-dose-target><strong>{zone && getKqZoneIdentity(plan,zone.id)?.label} · {variety ?? zone?.name}</strong>
      {summary && <small>Lot démarré le {new Date(summary.startedAt).toLocaleDateString("fr-FR")}</small>}</p>
    <div className={styles.recipe}><KqCareProductThumbnail product={product} artRef={artRef} />
      <div><strong>{product.name}</strong><small>{product.method}</small></div></div>
    {record && selected && <label>Case à traiter <select disabled={busy} value={sectorKey(selected)} onChange={event => setChoice(event.target.value)}>
      {sectors.map(cell => <option key={sectorKey(cell)} value={sectorKey(cell)}>{getKqCareSectorLabel(record.run.state,cell)}</option>)}
    </select></label>}
    {refusal && <p role="status">{refusal}</p>}
    {definition?.kind === "pbi" && <small>Réserve d’auxiliaires vivants{product.liveUseBy &&
      ` · Prochaine limite le ${new Date(product.liveUseBy).toLocaleString("fr-FR", {dateStyle:"short",timeStyle:"short"})}`}</small>}
    {record && selected && record.stock > 0 && <><dl className={styles.doseCosts}>
      <div><dt>Application sur 1 m²</dt><dd>1 {unit}{terralba ? ` · ${terralba.chargeGrams} g de jeu` : product.id === "CARE-TERRALBA-LC1" ? " · 100 g de jeu" : ""}</dd></div>
      <div><dt>Stock après le soin</dt><dd>{record.stock-1} / {record.stock}</dd></div>
      <div><dt>Coût immédiat</dt><dd>0 €</dd></div></dl><p>{product.id === "CARE-TERRALBA-LC1" ? "Effet attendu sous deux jours de jeu dans le suivi vivant, seulement si le besoin est compatible." : terralba && record.run.state.incidentVersion === 1 ? `Effet suivi après ${terralba.delay} jour${terralba.delay === 1 ? "" : "s"} de jeu.` : "Le prochain bilan de culture suit les effets de ce soin."}</p></>}
    {terralba && <p>{terralba.description}</p>}
    {!record && !error && !refusal && <KqGameLoading>Lecture du diagnostic et du stock du lot…</KqGameLoading>}
    {error && <p role="alert">{error}</p>}
    <div className={styles.actions}>
      {selected && !refusal && <button type="button" data-primary data-care-dose-confirm disabled={disabled || busy} onClick={() => void apply()}>
        {busy ? "Enregistrement…" : definition?.kind === "pbi" ? "Engager le lâcher" : "Appliquer le soin"}</button>}
      {error && <button type="button" disabled={busy} onClick={() => {setError(""); setRecord(null); setRefresh(n=>n+1);}}>Relire le diagnostic</button>}
      {record?.stock === 0 && <button type="button" onClick={()=>onRestock(product.id)}>Réapprovisionner</button>}
      <button type="button" disabled={busy} onClick={onClose}>Annuler</button></div>
  </dialog>;
}
