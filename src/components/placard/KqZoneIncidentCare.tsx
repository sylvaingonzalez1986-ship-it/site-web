"use client";
import { KqGameLoading } from "./KqGameLoading";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { applyKqRemoteCare, createKqScopedRequest, getKqRemoteActiveRun, getKqRemoteCareShop, type KqRemoteActiveRun, purchaseKqRemoteCareProduct, readKqResponse } from "@/lib/kanab-quest-api";
import { getKqCareSectorLabel, parseKqCareReserveSnapshot, type KqCareReserveSnapshot } from "@/lib/kanab-quest-care-reserve";
import { isKqRunSector, type KqCareSector } from "@/lib/kanab-quest-care-spatial";
import { canApplyKqCareProduct, getKqCareProduct } from "@/lib/kanab-quest-care";
import { getKqCultureFollowup, getKqCultureHealthGauge, getKqCultureVisibleClue } from "@/lib/kanab-quest-culture-followup";
import type { KqGameState } from "@/lib/kanab-quest-game";
import { KqLivingIncidentPanel, type KqCareObservationSelection, type KqObservationActions } from "./KqLivingIncidentPanel";
import { KqCareFieldGuide } from "./KqCareFieldGuide";
import { KqSimulationAlerts } from "./KqSimulationJournal";
import { KqIncidentTreatment } from "./KqIncidentTreatment";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import styles from "./KqCultureCare.module.css";
import healthStyles from "./KanabQuestDicePrototype.module.css";

export function KqZoneIncidentCare({ runId, zoneId, label, inBed = false, onChange, onOpenCulture, onOpenPbi, after, observationActions, overview, observationSelection, onCheckoutBusyChange }: {
  runId: string; zoneId: string; label: string; inBed?: boolean; onChange?: () => void; onOpenCulture?: () => void;
  observationActions?: (state: KqGameState, reload: () => Promise<void>) => KqObservationActions;
  overview?: { open: boolean; onToggle: () => void };
  observationSelection?: KqCareObservationSelection;
  onCheckoutBusyChange?: (busy: boolean) => void;
  onOpenPbi?: () => void;
  after?: (state: KqGameState, reload: () => Promise<void>) => React.ReactNode;
}) {
  const api = useKqTutorialApi();
  const overviewId = useId();
  const overviewDetails = useRef<HTMLDivElement>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const setPending = (pending: boolean) => { setCheckoutBusy(pending); onCheckoutBusyChange?.(pending); };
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
      if (Object.keys(reserve?.deliveries ?? {}).some(code =>
        !next.deliveries?.[code] && (next.inventory[code] ?? 0) > (reserve?.inventory[code] ?? 0))) {
        api.notify("kq:preparations-updated", { cashCents: next.cashCents });
      }
      setReserve(next);
      return next;
    } catch (error) {
      setReserveError(error instanceof Error ? error.message : "Réserve indisponible.");
    } finally { setReserveLoading(false); }
  };
  const submit = async (observationId: string | null, productCode: string, target: KqCareSector, requestKey: string, coverage?: number) => {
    if (!run || run.runId !== runId || run.zoneId !== zoneId || target.zoneId !== zoneId || !isKqRunSector(run.state, target)) throw new Error("Cette case n’est plus disponible dans ce bac.");
    if (observationId !== null && !run.state.incidentView?.observations.some(o => o.id === observationId && o.stage !== "controlled" && o.sector?.zoneId === zoneId
      && o.sector.x === target.x && o.sector.y === target.y)) throw new Error("Cette observation n’est plus active sur ce bac.");
    if (observationId === null && getKqCareProduct(productCode)?.kind !== "input") throw new Error("Utilise le suivi des auxiliaires pour effectuer un lâcher.");
    const permission = canApplyKqCareProduct(run.state, productCode, target);
    // The server checks receipts before eligibility. A repeated confirmed
    // request must remain recoverable even when the cells now show pending.
    if (!permission.allowed && !coverage) throw new Error(permission.reason);
    const result = await applyKqRemoteCare(runId, { productCode, target, requestKey, ...(coverage ? {expectedInputCoverage:coverage} : {}) }, createKqScopedRequest("player", api.request));
    if (coverage && result.inputCoverage !== coverage) throw new Error("Le soin de la zone n’est pas confirmé. Vérifie la même demande.");
    // A replay can contain a newer receipt than the current screen; reload also reconciles older receipts.
    setRun(current => current && { ...current, state: result.state, updatedAt: result.updatedAt });
    setNotice(result.replayed ? "Soin déjà enregistré. Aucune charge supplémentaire." : coverage ? `Toute la zone traitée · ${coverage} m² · ${coverage} charges utilisées, aucun nouveau paiement.` : "Soin enregistré · 1 charge utilisée, aucun nouveau paiement.");
    if (result.replayed) void reload();
    api.notify("kq:preparations-updated", { cashCents: result.cashCents });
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
    api.notify("kq:preparations-updated", { cashCents: result.cashCents });
    const updated = await loadReserve();
    setNotice(result.replayed ? "Commande déjà enregistrée. Aucun nouveau débit."
      : "Commande enregistrée · livraison sous 48 h de jeu. Aucun soin lancé.");
    if (!updated) throw Error("Commande enregistrée. Actualise la réserve pour retrouver la livraison.");
    onChange?.();
  };
  if (loading && !run) return <KqGameLoading>Chargement du suivi du bac…</KqGameLoading>;
  if (loadError) return <div><p role="status">{loadError}</p><button type="button" className={styles.basicCare} onClick={() => void reload()}>Actualiser le suivi</button></div>;
  const followup = (overview || inBed) && run ? getKqCultureFollowup(run.state) : null;
  const gauge = followup && getKqCultureHealthGauge(followup.vitality);
  const clue = followup?.action === "Examiner" && getKqCultureVisibleClue(run?.state.incidentView);
  // In the open bed, the magnifier already displays the first sign. Keep
  // the summary clue if it could refer to a different focus or a closed panel.
  const active = run?.state.incidentView?.observations.filter(o => o.stage !== "controlled") ?? [];
  const clueInView = inBed && !overview && active.length === 1 && (!observationSelection?.id || observationSelection.id === active[0].id);
  const summary = (overview || inBed) && <section className={healthStyles.cultureSheet + " " + healthStyles.zoneFollowup}
    data-zone-health-summary data-tone={followup?.tone} aria-labelledby={overviewId + "-heading"}>
    <div className={healthStyles.zoneFollowupSummary}>
      <div className={healthStyles.zoneFollowupHealth}>
        <h2 id={overviewId + "-heading"}>Santé de la culture</h2>
        {gauge ? <div className={healthStyles.zoneHealthGauge} data-tone={gauge.tone}>
          <span className={healthStyles.zoneHealthTrack} data-culture-health role="meter" aria-label="Santé de la culture"
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={gauge.value} aria-valuetext={gauge.label}>
            {Array.from({ length: 10 }, (_, index) => <span className={healthStyles.zoneHealthSegment} key={index} aria-hidden="true">
              <i style={{ inlineSize: `${Math.min(100, Math.max(0, (gauge.value - index * 10) * 10))}%` }} />
            </span>)}
          </span>
          <span aria-hidden="true">{gauge.label}</span>
        </div> : <p>Aucun relevé de vitalité disponible.</p>}
      </div>
      {overview && (run?.state.incidentView || onOpenCulture) && <button className={healthStyles.zoneFollowupToggle} type="button"
        data-zone-health-toggle data-sylvain-target="care" aria-expanded={overview.open} aria-controls={overviewId}
        disabled={loading || checkoutBusy} onClick={() => {
          overview.onToggle();
          if (!overview.open) requestAnimationFrame(() => {
            const heading = overviewDetails.current?.querySelector<HTMLElement>("[data-incident-title]") ?? overviewDetails.current;
            heading?.scrollIntoView?.({ block: "nearest", behavior: "instant" });
            heading?.focus({ preventScroll: true });
          });
        }}>{overview.open ? "Retour aux soins" : followup?.action === "Examiner" ? "Examiner les signes" : "Voir le suivi"}</button>}
    </div>
    {followup && followup.label !== "En forme" && <div className={healthStyles.zoneFollowupClue} aria-live="polite">
      <strong>{followup.label}</strong>{clue && !clueInView && <p data-culture-first-clue>{clue}</p>}
    </div>}
  </section>;
  const details = overview?.open ?? true;
  const inventory = overview && run?.state.incidentVersion === 1 && <div hidden={details} data-zone-care-reserve>
    <details className={styles.basicCareDetails}>
      <summary>Intrants et auxiliaires en réserve</summary>
      <KqIncidentTreatment state={run.state} zoneId={zoneId} reserve={reserve} loading={reserveLoading}
        reserveError={reserveError} disabled={loading} onLoad={() => { void loadReserve(); }} onOrder={order} onPendingChange={setPending}
        onApplyReserve={(code, sector, key, coverage) => submit(null, code, sector, key, coverage)} />
    </details>
  </div>;
  const mineralAlerts = inBed && run ? <KqSimulationAlerts state={run.state} mineralsOnly /> : null;
  const receipt = notice && <p role="status" data-incident-treatment-receipt>{notice}</p>;
  if (!run?.state.incidentView) return <>{summary}{mineralAlerts}{receipt}{inventory}<div id={overview ? overviewId : undefined} ref={overviewDetails} tabIndex={-1} hidden={!details}>
    <p>Ce bac ne dispose pas d’une enquête de culture sur ce plan.</p>
    {onOpenCulture && !onOpenPbi && <button className={styles.qualityLink} type="button" onClick={onOpenCulture}>Voir le suivi dans Culture</button>}
  </div></>;
  const view = run.state.incidentView;
  const canAct = !run.state.cultureDead && run.state.phase !== "complete" && run.state.stageIndex < 5;
  const openPbi = canAct && run.state.incidentVersion === 1 && !run.state.campaign ? onOpenPbi : undefined;
  const showReserve = (inBed && run.state.incidentVersion === 1) || (openPbi && !active.length);
  const labelSector = (sector: KqCareSector) => getKqCareSectorLabel(run.state, sector);
  return <>{summary}{mineralAlerts}{receipt}{inventory}<div id={overview ? overviewId : undefined} ref={overviewDetails} tabIndex={-1} hidden={!details}>
    <KqLivingIncidentPanel view={view} canAct={canAct}
      busy={loading || checkoutBusy} labelZone={label} labelSector={labelSector} observationSelection={observationSelection}
      renderObservationActions={observationActions?.(run.state, reload)}
      renderTreatment={observationActions ? undefined : (observation, target, blocked) => observation.sector?.zoneId === zoneId ? <KqIncidentTreatment
        key={observation.id} state={run.state} sector={observation.sector} target={target} reserve={reserve} onPendingChange={setPending}
        loading={reserveLoading} reserveError={reserveError} disabled={blocked && !checkoutBusy} onOpenPbi={openPbi}
        onLoad={() => {void loadReserve(); void reload();}} onApply={(code, sector, requestKey) => submit(observation.id, code, sector, requestKey)} onOrder={order} /> : null}
      renderReserve={showReserve ? selected => {
        const cell = selected?.sector;
        const hasCellActions = !!openPbi && !observationActions && cell?.zoneId === zoneId &&
          !view.pendingSectors.some(other => other.zoneId === zoneId && other.x === cell.x && other.y === cell.y);
        return <KqIncidentTreatment state={run.state} zoneId={zoneId} reserve={reserve} loading={reserveLoading}
          reserveError={reserveError} disabled={loading} onLoad={() => { void loadReserve(); }}
          onOpenPbi={openPbi} inputShortcut={hasCellActions} onOrder={order} onPendingChange={setPending}
          onApplyReserve={(code, sector, key, coverage) => submit(null, code, sector, key, coverage)} />;
      } : undefined}
      onAct={async (id, action) => {
        onCheckoutBusyChange?.(true);
        try {
          const { state } = await readKqResponse<{ state: KqGameState }>(await api.request(`/api/arena/placard/runs/${encodeURIComponent(runId)}/incidents`, {
            method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, action }),
          }));
          setRun(current => current && { ...current, state });
          onChange?.();
          return state;
        } finally { onCheckoutBusyChange?.(false); }
      }} />
    {!view.observations.length && <KqCareFieldGuide />}
    {!after && view.observations.some(observation => observation.awaitingEffect || observation.afterRelease) && <button type="button" className={styles.qualityLink}
      disabled={loading} onClick={() => void reload()}>{loading ? "Actualisation…" : "Actualiser le bilan"}</button>}
    {details && after?.(run.state, reload)}
  </div></>;
}
