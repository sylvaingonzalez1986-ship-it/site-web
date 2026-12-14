"use client";
import { KqGameLoading } from "./KqGameLoading";
import { useCallback, useEffect, useRef, useState } from "react";
import { applyKqRemoteCare, createKqScopedRequest, getKqRemoteActiveRun, getKqRemoteCareShop, type KqRemoteActiveRun, purchaseKqRemoteCareProduct, readKqResponse } from "@/lib/kanab-quest-api";
import { getKqCareSectorLabel, parseKqCareReserveSnapshot, type KqCareReserveSnapshot } from "@/lib/kanab-quest-care-reserve";
import type { KqCareSector } from "@/lib/kanab-quest-care-spatial";
import type { KqGameState } from "@/lib/kanab-quest-game";
import { KqLivingIncidentPanel, type KqObservationActions } from "./KqLivingIncidentPanel";
import { KqCareFieldGuide } from "./KqCareFieldGuide";
import { KqIncidentTreatment } from "./KqIncidentTreatment";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import styles from "./KqCultureCare.module.css";

export function KqZoneIncidentCare({ runId, zoneId, label, onChange, onOpenCulture, after, observationActions }: {
  runId: string; zoneId: string; label: string; onChange?: () => void; onOpenCulture?: () => void;
  observationActions?: (state: KqGameState, reload: () => Promise<void>) => KqObservationActions;
  after?: (state: KqGameState, reload: () => Promise<void>) => React.ReactNode;
}) {
  const api = useKqTutorialApi();
  const [run, setRun] = useState<KqRemoteActiveRun | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reserve, setReserve] = useState<KqCareReserveSnapshot | null>(null);
  const [reserveLoading, setReserveLoading] = useState(false);
  const [reserveError, setReserveError] = useState("");
  const [notice, setNotice] = useState("");
  const revision = useRef(0);
  const reload = useCallback(async () => {
    const generation = ++revision.current;
    setLoading(true); setLoadError("");
    try {
      const { activeRun } = await getKqRemoteActiveRun(createKqScopedRequest("player", api.request), { runId, zoneId });
      if (generation !== revision.current) return;
      if (!activeRun || activeRun.runId !== runId || activeRun.zoneId !== zoneId) throw new Error("Cette culture n’est plus disponible dans ce bac.");
      setRun(activeRun);
    } catch (error) {
      if (generation === revision.current) setLoadError(error instanceof Error ? error.message : "Le suivi est indisponible.");
    } finally { if (generation === revision.current) setLoading(false); }
  }, [api.request, runId, zoneId]);
  useEffect(() => { void reload(); return () => { revision.current += 1; }; }, [reload]);
  const loadReserve = async () => {
    setReserveLoading(true); setReserveError("");
    try {
      const result = await getKqRemoteCareShop(createKqScopedRequest("player", api.request), runId, "availability");
      const next = parseKqCareReserveSnapshot(result);
      if (!next) throw new Error("Réserve incomplète. Les stocks ne sont pas confirmés.");
      setReserve(next);
      return next;
    } catch (error) {
      setReserveError(error instanceof Error ? error.message : "Réserve indisponible.");
    } finally { setReserveLoading(false); }
  };
  const submit = async (productCode: string, target: KqCareSector, requestKey: string) => {
    if (!run?.state.incidentView?.observations.some(o => o.stage !== "controlled" && o.sector?.zoneId === zoneId
      && o.sector.x === target.x && o.sector.y === target.y) || target.zoneId !== zoneId) throw new Error("Cette observation n’est plus active sur ce bac.");
    const result = await applyKqRemoteCare(runId, { productCode, target, requestKey }, createKqScopedRequest("player", api.request));
    // A replay can contain a newer receipt than the current screen; reload also reconciles older receipts.
    setRun(current => current && { ...current, state: result.state, updatedAt: result.updatedAt });
    setNotice(result.replayed ? "Soin déjà enregistré. Aucune charge supplémentaire." : "Soin enregistré · 1 charge utilisée, aucun nouveau paiement.");
    if (result.replayed) void reload();
    void loadReserve();
    onChange?.();
  };
  const order = async (code: string, key: string, price: number) => {
    const result = await purchaseKqRemoteCareProduct({productCode:code, quantity:1, requestKey:key, expectedPriceCents:price},
      createKqScopedRequest("player", api.request));
    if (!Number.isSafeInteger(result.cashCents) || result.cashCents < 0 || result.totalPriceCents !== price
      || typeof result.replayed !== "boolean" || (!result.replayed && !result.inventory?.some(item =>
        item.productCode === code && item.deliveryAt && Number.isFinite(Date.parse(item.deliveryAt))))) {
      throw new Error("Commande à vérifier. Aucun délai n’est confirmé.");
    }
    const updated = await loadReserve();
    setNotice(result.replayed ? "Commande déjà enregistrée. Aucun nouveau débit."
      : "Commande enregistrée · livraison sous 48 h de jeu. Aucun soin lancé.");
    if (!updated) throw Error("Commande enregistrée. Actualise la réserve pour retrouver la livraison.");
    onChange?.();
  };
  if (loading && !run) return <KqGameLoading>Chargement du suivi du bac…</KqGameLoading>;
  if (loadError) return <div><p role="status">{loadError}</p><button type="button" className={styles.basicCare} onClick={() => void reload()}>Actualiser le suivi</button></div>;
  if (!run?.state.incidentView) return <div>
    <p>Ce bac ne dispose pas d’une enquête de culture sur ce plan.</p>
    {onOpenCulture && <button className={styles.qualityLink} type="button" onClick={onOpenCulture}>Ouvrir les soins de la culture</button>}
  </div>;
  const view = run.state.incidentView;
  const labelSector = (sector: KqCareSector) => getKqCareSectorLabel(run.state, sector);
  return <>
    {notice && <p role="status" data-incident-treatment-receipt>{notice}</p>}
    <KqLivingIncidentPanel view={view} canAct={!run.state.cultureDead && run.state.phase !== "complete" && run.state.stageIndex < 5}
      busy={loading} labelZone={label} labelSector={labelSector}
      renderObservationActions={observationActions?.(run.state, reload)}
      renderTreatment={observationActions ? undefined : (observation, target, blocked) => observation.sector?.zoneId === zoneId ? <KqIncidentTreatment
        key={observation.id} state={run.state} sector={observation.sector} target={target} reserve={reserve}
        loading={reserveLoading} reserveError={reserveError} disabled={blocked}
        onLoad={() => {void loadReserve(); void reload();}} onApply={submit} onOrder={order} /> : null}
      onAct={async (id, action) => {
        const { state } = await readKqResponse<{ state: KqGameState }>(await api.request(`/api/arena/placard/runs/${encodeURIComponent(runId)}/incidents`, {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, action }),
        }));
        setRun(current => current && { ...current, state });
        onChange?.();
        return state;
      }} />
    {!view.observations.length && <KqCareFieldGuide />}
    {!after && view.observations.some(observation => observation.awaitingEffect) && <button type="button" className={styles.qualityLink}
      disabled={loading} onClick={() => void reload()}>{loading ? "Actualisation…" : "Actualiser le bilan"}</button>}
    {after?.(run.state, reload)}
  </>;
}
