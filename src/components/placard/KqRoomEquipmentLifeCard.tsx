"use client";
import { KqGameLoading } from "./KqGameLoading";
import { useEffect, useRef, useState } from "react";
import { KQ_LEGACY_GAME_DAY_MS } from "@/lib/kanab-quest-game-clock";

import { RoomLifeDefinitiveError, type RoomLifeAdapter, type RoomLifeCommand, type RoomLifeReport, type RoomLifeReplacement, isRoomLifeReplacementReceipt } from "@/lib/kq-room-life-contract";
import { formatKqPostHarvestService } from "@/lib/kq-postharvest-service";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { KqEquipmentWearGauge } from "./KqEquipmentVitals";

export function KqRoomEquipmentLifeCard({ assetId, adapter, disabled, buttonClass, onReport, onBuyNew, postHarvestPaidCents, deviceName, lamp = false, pump = false, reserveAlternative = false, showWearGauge = false }: {
  assetId: string; adapter: RoomLifeAdapter; disabled: boolean; buttonClass: string;
  postHarvestPaidCents?: number;
  deviceName?: string;
  lamp?: boolean;
  pump?: boolean;
  reserveAlternative?: boolean;
  showWearGauge?: boolean;
  onBuyNew?: () => void;
  onReport: (report: RoomLifeReport) => void;
}) {
  const postHarvest = postHarvestPaidCents !== undefined;
  const [report, setReport] = useState<RoomLifeReport | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const active = useRef(true);
  const request = useRef<RoomLifeCommand | null>(null);
  const pending = useRef(false);
  const [confirming, setConfirming] = useState(false);
  const [replacement, setReplacement] = useState<RoomLifeReplacement | null>(null);
  const quote = postHarvest && adapter.replace && !report?.operational ? report?.replacement : undefined;

  useEffect(() => {
    let current = true;
    active.current = true;
    adapter.read(assetId).then(result => {
      if (!current) return;
      if (result.assetId !== assetId) { setNotice("L’état reçu concerne un autre appareil."); return; }
      setReport(result);
      onReport(result);
    }).catch(() => { if (current) setNotice("Impossible de lire l’état de cet appareil."); });
    return () => { current = false; active.current = false; };
  }, [adapter, assetId, onReport, refresh]);

  async function replace() {
    if (!confirming || pending.current || disabled || request.current || !report || report.operational || !quote
      || !adapter.replace || (!replacement && report.cashCents < quote.costCents)) return;
    const command: RoomLifeReplacement = replacement ?? { operation: "replace", assetId, revision: report.revision,
      expectedCostCents: quote.costCents, expectedCreditCents: quote.creditCents, requestKey: crypto.randomUUID() };
    pending.current = true;
    setReplacement(command); setBusy(true); setNotice(null);
    try {
      const receipt = await adapter.replace(command);
      if (!isRoomLifeReplacementReceipt(receipt, command)) throw new Error("Unconfirmed replacement");
      onReport(receipt);
      if (!active.current) return;
      setReplacement(null); setConfirming(false);
      // The old instance must never receive the new one's service credit.
      setReport(null); setNotice("Remplacement confirmé. Mise à jour du plan…");
    } catch (error) {
      if (!active.current) return;
      if (error instanceof RoomLifeDefinitiveError && error.status !== 429) {
        setReplacement(null); setConfirming(false); setReport(null); setNotice(error.message); setRefresh(value => value + 1);
      } else setNotice("Achat non confirmé. Vérifie la même demande avant toute autre action.");
    } finally {
      pending.current = false;
      if (active.current) setBusy(false);
    }
  }

  async function repair() {
    if (pending.current || confirming || replacement || disabled || !report || report.repairCents === null || report.operational || !request.current && report.cashCents < report.repairCents) return;
    const command = request.current ?? { assetId, revision: report.revision, expectedCostCents: report.repairCents, requestKey: crypto.randomUUID() };
    request.current = command;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const result = await adapter.repair(command);
      if (result.assetId !== assetId || !result.operational || result.paidCents !== command.expectedCostCents) throw new Error("Unconfirmed repair");
      request.current = null;
      onReport(result);
      if (!active.current) return;
      setReport(result);
      setNotice((result.paidCents > 0 ? `Réparation confirmée · ${formatKqCash(result.paidCents)}.` : "Réparation gratuite confirmée.")
        + (pump ? " Réactive les programmes si nécessaire." : ""));
    } catch (error) {
      if (!active.current) return;
      if (error instanceof RoomLifeDefinitiveError && error.status !== 429) {
        request.current=null; setReport(null); setNotice(error.message); setRefresh(value=>value+1);
      } else setNotice("Réparation non confirmée. Réessaie pour vérifier la même demande.");
    } finally {
      pending.current = false;
      if (active.current) setBusy(false);
    }
  }

  return <div data-room-life-card aria-busy={busy || undefined}>
    {report ? <>
      <strong data-room-life-status>{report.operational ? postHarvest ? "Fonctionnel" : lamp ? "Fonctionnelle" : "En service" : "En panne"}</strong>
      {showWearGauge && <KqEquipmentWearGauge remaining={report.usableSeconds > 0
        ? 100 * report.remainingSeconds / report.usableSeconds : undefined} />}
      {postHarvest && <p>Prix payé : {formatKqCash(postHarvestPaidCents)}.</p>}
      {report.operational ? postHarvest ? <p>Service restant : {formatKqPostHarvestService(report.remainingSeconds)}.</p> : pump ? <p>{report.remainingSeconds < 14400 ? "Moins d’un jour" : `${Math.ceil(report.remainingSeconds / 14400).toLocaleString("fr-FR")} jours`} de service avant la prochaine panne possible.</p> : lamp ? <p>{Math.floor(report.remainingSeconds / 600).toLocaleString("fr-FR")} h de jeu d’allumage restantes.</p> : <p>{report.remainingSeconds < KQ_LEGACY_GAME_DAY_MS / 1000 ? "Moins d’un jour" : `${Math.floor(report.remainingSeconds * 1000 / KQ_LEGACY_GAME_DAY_MS)} j`} de jeu en fonctionnement avant usure complète.</p>
        : <>
          {report.repairCents === null ? <p>Prix d’achat inconnu : pas de devis de réparation.</p> : <>
            {postHarvest && <p>Bricoleur : gratuit. Sinon, un tiers du prix payé.</p>}
            <p>Réparer : 6 mois de jeu {lamp ? 'en heures d’allumage cumulées' : pump ? 'en jours de service' : 'en fonctionnement'}.</p>
            {(report.repairCents > 0 || quote) && <p>Trésorerie : {formatKqCash(report.cashCents)}</p>}
            <button className={buttonClass} type="button" disabled={busy || confirming || disabled || (!request.current && report.cashCents < report.repairCents)}
              data-room-life-repair onClick={() => void repair()}>{busy && !replacement ? "Réparation en cours…" : request.current ? "Vérifier la réparation"
                : report.repairCents === 0 ? "Réparer · gratuit" : `Réparer · ${formatKqCash(report.repairCents)}`}</button>
            {report.cashCents < report.repairCents && !request.current && <p>Il manque {formatKqCash(report.repairCents - report.cashCents)} pour cette réparation.</p>}
          </>}
          {quote && <div data-postharvest-new>
            <p>{deviceName || "Même modèle"} · neuf, 2 ans de jeu en fonctionnement.</p>
            {confirming ? <>
              <p>Matériel : {formatKqCash(quote.deviceCents)} · pose : {formatKqCash(quote.installationCents)} · total : {formatKqCash(quote.priceCents)}.{quote.creditCents > 0 && <> Crédit déduit : {formatKqCash(quote.creditCents)}.</>}</p>
              <p>Le neuf prend sa place. L’ancien reste en panne, en réserve.</p>
              <button type="button" className={buttonClass} data-postharvest-replace
                disabled={busy || disabled || (!replacement && report.cashCents < quote.costCents)}
                onClick={() => void replace()}>{busy ? "Achat en cours…" : replacement ? "Vérifier le remplacement"
                  : `Acheter neuf et remplacer · ${formatKqCash(quote.costCents)}`}</button>
              {!replacement && report.cashCents < quote.costCents && <p>Il manque {formatKqCash(quote.costCents - report.cashCents)} pour acheter neuf.</p>}
              {!replacement && <button type="button" className={buttonClass} data-postharvest-cancel
                onClick={() => setConfirming(false)}>Annuler</button>}
            </> : <button type="button" className={buttonClass} data-postharvest-new-quote
              disabled={busy || disabled || !!request.current} onClick={() => setConfirming(true)}>Voir le devis neuf · {formatKqCash(quote.costCents)}</button>}
          </div>}
          {onBuyNew && <>
            {!reserveAlternative && <p>Neuf : au moins {pump ? 3 : 2} ans de jeu en fonctionnement.</p>}
            <button className={buttonClass} type="button" disabled={busy || disabled || !!request.current}
            data-room-life-buy-new onClick={onBuyNew}>{reserveAlternative ? "Installer une autre centrale" : "Acheter neuf"}</button>
          </>}
        </>}
      {disabled && !report.operational && <p>{postHarvest ? "Termine les opérations en cours et enregistre ou annule le devis avant de réparer." : "Ferme l’aménagement avant de réparer."}</p>}
    </> : !notice && <KqGameLoading>Lecture de l’état…</KqGameLoading>}
    {notice && !report && showWearGauge && <KqEquipmentWearGauge />}
    {notice && <p role="status" data-room-life-feedback>{notice}</p>}
    {!report && notice && <button className={buttonClass} type="button" onClick={() => { setNotice(null); setRefresh(value => value + 1); }}>Relire l’état</button>}
  </div>;
}
