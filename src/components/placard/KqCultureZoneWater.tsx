"use client";

import { useId, useRef, useState } from "react";
import { Droplet } from "lucide-react";
import { createClientRequestKey } from "@/lib/client-request-key";
import { isCultureZoneWaterCommand, readCultureWaterResult, readCultureZoneWater, type CultureWaterTarget } from "@/lib/kq-culture-zone-water";
import type { KqWarehouseCareCommand, KqWarehouseCareQuote } from "@/lib/kanab-quest-warehouse-care";
import { irrigationNeedSummary } from "@/lib/kq-warehouse-care-presentation";
import { formatKqCultureRealDelay } from "./KqCultureTimeline";
import { useWarehouseCareOrders } from "./useWarehouseCareOrders";
import styles from "./KqCultureOverview.module.css";

const noPayment = () => {};
const fmt = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
type Review = { kind: "central"; stationId: string; litres: number } | { kind: "manual"; quote: KqWarehouseCareQuote };

export function KqCultureZoneWater({ target, label, disabled, onManage }: {
  target: CultureWaterTarget; label: string; disabled?: boolean; onManage: () => void;
}) {
  const id = useId();
  const confirmRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const executing = useRef(false);
  const [startedHere, setStartedHere] = useState<string | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof readCultureWaterResult> | null>(null);
  const { state, request, busy, error, retry } = useWarehouseCareOrders(`culture:${target.runId}:${target.zoneId}`, true, noPayment);
  const live = state && readCultureZoneWater(state, target);
  const locked = Boolean(disabled || busy || verifying);
  const focusReview = () => requestAnimationFrame(() => confirmRef.current?.focus());
  const focusPrimary = () => requestAnimationFrame(() => primaryRef.current?.focus());

  async function previewManual() {
    setResult(null);
    const response = await request({ action: "quote", kind: "water", actorId: "player", zoneIds: [target.zoneId] });
    if (response?.quote?.kind === "water") {
      setReview({ kind: "manual", quote: response.quote });
      focusReview();
    }
  }

  async function execute(command?: KqWarehouseCareCommand) {
    if (!state || locked || executing.current) return;
    executing.current = true;
    setVerifying(true);
    setResult(null);
    try {
      let before = state;
      let order = command;
      if (!order) {
        if (!review) return;
        // Re-read the current lot, need and tank before sending a new order.
        const fresh = await request();
        if (!fresh) { setReview(null); return; }
        before = fresh;
        const latest = readCultureZoneWater(fresh, target);
        if (!latest.canWater || (review.kind === "central" && (latest.central?.stationId !== review.stationId || latest.central.litres !== review.litres))) {
          setResult({ tone: "check", message: review.kind === "central"
            ? "Les besoins ou la cuve ont changé. Vérifie la zone avant de confirmer."
            : "Les besoins en eau ont changé. Vérifie la zone avant de confirmer." });
          setReview(null);
          focusPrimary();
          return;
        }
        order = review.kind === "central"
          ? { action: "cycle", stationId: review.stationId, zoneIds: [target.zoneId], requestKey: createClientRequestKey() }
          : { action: "enqueue", kind: "water", actorId: "player", zoneIds: [target.zoneId], expectedQuoteKey: review.quote.quoteKey, requestKey: createClientRequestKey() };
      }
      if (!isCultureZoneWaterCommand(order, target.zoneId)) return;
      if (command && order.requestKey !== startedHere) return;
      setStartedHere(order.requestKey);
      const response = await request(order);
      setReview(null);
      if (response) {
        const receipt = readCultureWaterResult(response, before, target, order.action === "cycle" ? order.stationId : undefined);
        setResult(command && receipt.tone === "check" && readCultureZoneWater(response, target).alreadyPlanned
          ? { tone: "success", message: "L’arrosage est bien prévu sur cette zone." } : receipt);
        focusReview();
      }
    } finally { executing.current = false; setVerifying(false); }
  }

  const wait = live?.endsAt && state ? Date.parse(live.endsAt) - Date.parse(state.serverNow) : 0;
  const manual = review?.kind === "manual" ? review.quote.targets.find(item => item.zoneId === target.zoneId) : undefined;
  const phase = !live || error ? "checking" : live.alreadyPlanned ? "ongoing" : live.canWater ? "ready" : "quiet";
  return <section className={styles.zoneWater} aria-labelledby={id} data-culture-zone-water={target.zoneId} data-state={phase}>
    <h2 id={id}><Droplet size={18} aria-hidden="true" /> Arrosage</h2>
    {!error && <p>{!live ? "Vérification de la zone…" : live.alreadyPlanned
      ? <>{live.plannedLabel}{wait > 0 && <small> Fin prévue dans {formatKqCultureRealDelay(wait)} (temps réel).</small>}</>
      : irrigationNeedSummary(live.need)}</p>}
    {error && <div className={styles.waterMessage} role="status">
      <p>{error}</p>
      {retry && isCultureZoneWaterCommand(retry, target.zoneId) && retry.requestKey === startedHere
        ? <button className={styles.control} disabled={locked} type="button" onClick={() => void execute(retry)}>Vérifier cette intervention</button>
        : retry ? <button className={styles.control} type="button" onClick={onManage}>Ouvrir le suivi des interventions</button>
          : <button className={styles.control} disabled={locked} type="button" onClick={() => void request()}>Actualiser le suivi</button>}
    </div>}
    {result && <div className={styles.waterMessage} data-water-result={result.tone} role="status" tabIndex={-1} ref={!review ? confirmRef : undefined}>{result.message}</div>}
    {review && !error && <div className={styles.waterMessage} tabIndex={-1} ref={confirmRef} data-zone-water-confirm>
      <p><strong>{label} uniquement</strong> · {review.kind === "central" ? "Via la centrale" : "À la main"}</p>
      {review.kind === "central" ? <p>{fmt.format(review.litres)} L de la cuve · aucun achat</p>
        : manual?.accepted ? <p>{fmt.format(manual.waterLitres)} L · {fmt.format(review.quote.workHours)} h de travail en jeu</p>
          : <p>{manual?.reason ?? "Le soin n’est plus disponible pour cette zone."}</p>}
      <div className={styles.waterActions}>
        {(review.kind === "central" || manual?.accepted) && <button className={`${styles.control} ${styles.open}`} disabled={locked} type="button" onClick={() => void execute()}>Confirmer l’arrosage</button>}
        <button className={styles.control} disabled={locked} type="button" onClick={() => { setReview(null); focusPrimary(); }}>Revenir à la zone</button>
      </div>
    </div>}
    {!review && !error && live?.canWater && result?.tone !== "success" && <div className={styles.waterActions}>
      {!!state?.network.stations.length && live.alternative && <small>{live.alternative}</small>}
      {live.central ? <>
        <button ref={primaryRef} className={`${styles.control} ${styles.open}`} disabled={locked} type="button" onClick={() => { setResult(null); setReview({ kind: "central", ...live.central! }); focusReview(); }}>Arroser via la centrale</button>
        <button className={styles.textControl} disabled={locked} type="button" onClick={() => void previewManual()}>Autre méthode : à la main</button>
      </> : <button ref={primaryRef} className={`${styles.control} ${styles.open}`} disabled={locked} type="button" onClick={() => void previewManual()}>Arroser à la main</button>}
    </div>}
  </section>;
}
