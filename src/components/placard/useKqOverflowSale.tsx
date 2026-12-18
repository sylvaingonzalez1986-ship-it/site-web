"use client";

import { useRef, useState, type RefObject } from "react";
import { AppDialog } from "@/components/ui/AppDialog";
import { createClientRequestKey } from "@/lib/client-request-key";
import type { KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { KQ_STORAGE_OVERFLOW_CENTS_PER_GRAM } from "@/lib/kanab-quest-storage";
import { getOverflowQuote, newOverflowReceipt } from "@/lib/kq-overflow-sale";
import { useKqPlayerActionTime } from "./KqPlayerActionTime";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import styles from "./KqOverflowSale.module.css";

type Quote = NonNullable<ReturnType<typeof getOverflowQuote>>;
type Review = {
  quote: Quote;
  before: KqStorageSnapshot;
  state: "review" | "uncertain" | "refused" | "receipt";
  message?: string;
  receipt?: KqStorageSnapshot["overflowSales"][number];
};
const mass = (units: number) => (units / 10).toLocaleString("fr-FR") + " g";

export function useKqOverflowSale(snapshot: KqStorageSnapshot | null, options: {
  lock: RefObject<boolean>; disabled: boolean; begin: () => void; end: () => void;
  accept: (data: KqStorageSnapshot) => void; onSold?: () => void;
}) {
  const api = useKqTutorialApi();
  const work = useKqPlayerActionTime("storage", "sell-overflow");
  const [sale, setSale] = useState<Review | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitted = useRef(false);

  function review(flowerId: string) {
    if (options.lock.current || options.disabled || !snapshot) return;
    if (sale?.state === "uncertain") { setOpen(true); return; }
    const quote = getOverflowQuote(snapshot, flowerId);
    if (!quote) return;
    submitted.current = false;
    setSale({ quote, before: snapshot, state: "review" });
    setOpen(true);
  }

  if (!sale) return { review, dialog: null };
  const { quote, state, receipt } = sale;
  const fresh = getOverflowQuote(snapshot, quote.flowerId);
  const stale = options.disabled || !fresh || fresh.units !== quote.units ||
    fresh.payoutCents !== quote.payoutCents || fresh.netPayoutCents !== quote.netPayoutCents;
  const short = work.hours !== null && work.remainingHours !== null && work.hours > work.remainingHours + 1e-8;

  async function send(current: Review, mode: "sell" | "check" | "refresh") {
    const sell = mode === "sell";
    if (options.lock.current || (sell && (submitted.current || work.requiresVerification || short || stale || current.state !== "review"))) return;
    if (sell) submitted.current = true;
    options.lock.current = true;
    options.begin();
    setBusy(true);
    const before = sell && snapshot ? snapshot : current.before;
    const uncertain = () => setSale({ ...current, before, state: "uncertain", message: "Vente non confirmée. Vérifie le reçu du lot sans relancer la vente." });
    try {
      const response = await api.request("/api/arena/placard/storage", {
        cache: "no-store", signal: AbortSignal.timeout(20_000),
        ...(sell ? { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "sell-overflow", flowerId: quote.flowerId, requestKey: createClientRequestKey() }) } : {}),
      });
      const result = await response.json();
      if (!response.ok) {
        if (sell && response.status >= 400 && response.status < 500 && response.status !== 408) {
          setSale({ ...current, state: "refused", message: result?.error || "Offre indisponible." });
          return;
        }
        throw new Error();
      }
      if (!Array.isArray(result?.lots) || !Number.isFinite(Date.parse(result.serverNow)) ||
          !Number.isFinite(result.capacity?.totalUnits) || !Number.isFinite(result.capacity?.reservedUnits)) throw new Error();
      options.accept(result);
      if (mode === "refresh") {
        const updated = getOverflowQuote(result, quote.flowerId);
        submitted.current = false;
        setSale(updated ? { quote: updated, before: result, state: "review", message: "Offre actualisée. Vérifie les montants." }
          : { ...current, state: "refused", message: "Plus d’offre pour ce lot. Ferme pour consulter le stockage." });
        return;
      }
      const found = newOverflowReceipt(before, result, quote.flowerId);
      if (!found) { uncertain(); return; }
      setSale({ ...current, state: "receipt", receipt: found, message: undefined });
      api.notify("kq:storage-updated");
      api.notify("kq:equipment-updated");
      options.onSold?.();
    } catch {
      if (mode === "refresh") setSale({ ...current, state: "refused", message: "Lecture impossible. Réessaie d’actualiser l’offre." });
      else uncertain();
    } finally {
      options.lock.current = false;
      options.end();
      setBusy(false);
    }
  }

  const check = state === "uncertain";
  const refresh = state === "refused" || (state === "review" && stale);
  const amounts = receipt ?? quote;
  return { review, dialog: <>
    {!open && (check || busy || receipt) && <button className={styles.action} type="button" onClick={() => setOpen(true)}>
      {busy ? "Opération en cours" : check ? "Vérifier le reçu" : "Voir le reçu"} · {quote.name}
    </button>}
    <AppDialog open={open} title={receipt ? "Reçu du lot" : "Vente du surplus"}
      closeLabel={state === "review" && !busy ? "Annuler la vente" : "Fermer"} onClose={() => setOpen(false)}
      className={styles.dialog} dialogProps={{ "data-overflow-dialog": state }}>
      <div className={styles.summary} aria-busy={busy}>
        <strong>{quote.name}</strong>
        <dl>
          <div><dt>{receipt ? "Surplus vendu" : "Surplus à vendre"}</dt><dd>{mass(amounts.units)}</dd></div>
          {!receipt && <div><dt>Tarif de reprise du surplus</dt><dd>{formatKqCash(KQ_STORAGE_OVERFLOW_CENTS_PER_GRAM)} TTC/g</dd></div>}
          {!receipt && snapshot && Number.isSafeInteger(snapshot.capacity?.freeUnits) && <div><dt>Place libre au stockage</dt><dd>{mass(snapshot.capacity.freeUnits)}</dd></div>}
          <div><dt>{receipt ? "Montant TTC" : "Offre TTC estimée"}</dt><dd>{formatKqCash(amounts.payoutCents)}</dd></div>
          <div><dt>{receipt ? "Net versé" : "Net estimé"}</dt><dd>{formatKqCash(amounts.netPayoutCents)}</dd></div>
        </dl>
        {receipt ? <p role="status">Vente manuelle enregistrée le {new Date(receipt.soldAt).toLocaleString("fr-FR")}.</p> : <>
          {state === "review" && <><p>{work.label}</p><p>Poids recalculé selon le quota du grossiste. Tu peux annuler et choisir un contenant pour comparer plus tard les offres ordinaires, selon la qualité et les quotas. Le surplus non vendu reste à ranger. Net après TVA et charges.</p></>}
          <div role="status">{busy ? "En cours…" : state === "review" && stale ? "Offre à actualiser avant de vendre." : work.requiresVerification && state === "review" ? "Durée à vérifier avant de vendre." : short && state === "review" ? "Temps de travail insuffisant aujourd’hui." : sale.message}</div>
          {state === "review" && !stale && (short || work.requiresVerification) &&
            <button type="button" className={styles.action} disabled={busy} onClick={() => api.notify("kq:player-work-updated")}>Actualiser les disponibilités</button>}
          <button type="button" className={styles.action} disabled={busy || (!check && !refresh && (short || work.requiresVerification))}
            onClick={() => void send(sale, check ? "check" : refresh ? "refresh" : "sell")}>
            {check ? "Vérifier le reçu" : refresh ? "Actualiser l’offre" : "Confirmer la vente"}
          </button>
        </>}
      </div>
    </AppDialog>
  </> };
}
