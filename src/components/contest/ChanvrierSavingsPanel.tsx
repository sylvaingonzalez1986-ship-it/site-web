"use client";

import { useKqTutorialApi } from "../placard/KqTutorialApiContext";
import { useEffect, useRef, useState } from "react";
import { PiggyBank, RefreshCw } from "lucide-react";
import { createClientRequestKey } from "@/lib/client-request-key";
import { parseSavingsAmount, previewSavingsDeposit, type ChanvrierSavings, type ChanvrierSavingsCommand } from "@/lib/chanvrier-savings";
import { KqAllocationBar } from "../placard/KqVisuals";
import styles from "./ChanvrierSavingsPanel.module.css";
const euro = (cents: number) => (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
export function ChanvrierSavingsPanel({ embedded = false, onSnapshot, refreshKey = 0 }: {
  embedded?: boolean; onSnapshot?: (snapshot: ChanvrierSavings) => void; refreshKey?: number;
} = {}) {
  const api = useKqTutorialApi();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<ChanvrierSavings | null>(null);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  const inFlight = useRef(false);
  const pending = useRef<ChanvrierSavingsCommand | null>(null);
  const cents = parseSavingsAmount(amount);
  const preview = data && !error && !busy ? previewSavingsDeposit(data, cents) : null;
  useEffect(() => {
    if (!open && !embedded) return;
    let disposed = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    setBusy(true); setError("");
    void api.request("/api/arena/chanvrier/savings", { cache: "no-store", signal: controller.signal }).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      if (!disposed) {
        setData(body); onSnapshot?.(body);
        if (body.interestCreditedCents > 0) api.notify("kq:treasury-updated");
      }
    }).catch(() => { if (!disposed) setError("Impossible d’ouvrir le livret. Réessaie."); }).finally(() => { clearTimeout(timer); if (!disposed) setBusy(false); });
    return () => { disposed = true; clearTimeout(timer); controller.abort(); };
  }, [api, open, embedded, refresh, refreshKey, onSnapshot]);
  async function transfer(action: "deposit" | "withdraw") {
    if (!cents || busy || inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(""); setNotice("");
    const command = pending.current?.action === action && pending.current.amountCents === cents ? pending.current : { action, amountCents: cents, requestKey: createClientRequestKey() };
    pending.current = command;
    try {
      const response = await api.request("/api/arena/chanvrier/savings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(command), signal: AbortSignal.timeout(15000) });
      const body = await response.json();
      if (!response.ok) { if (response.status < 500) pending.current = null; throw new Error(body.error); }
      setData(body); onSnapshot?.(body); setAmount(""); pending.current = null;
      setNotice(`${euro(cents)} ${action === "deposit" ? "déposés sur ton livret" : "retirés vers ta trésorerie"}.`);
      api.notify("kq:equipment-updated");
      api.notify("kq:treasury-updated");
    } catch (cause) { setError(cause instanceof Error && cause.name !== "TimeoutError" && !(cause instanceof TypeError) ? cause.message : "Réponse interrompue. Réessaie le même montant : l’opération ne sera comptée qu’une fois."); }
    finally { setBusy(false); inFlight.current = false; }
  }
  return <section className={`${styles.panel}${embedded ? ` ${styles.embedded}` : ""}`} aria-label="Mon livret d’épargne">
    {embedded ? <header className={styles.embeddedHeader}><PiggyBank size={23} aria-hidden="true" /><div><h3>Mon livret d’épargne</h3><small>Avantage Trésorier · +5 % toutes les 24 h</small></div></header> : <button type="button" className={styles.toggle} aria-expanded={open} onClick={() => setOpen(value => !value)}><PiggyBank size={22} aria-hidden="true" /><span><strong>Mon livret d’épargne</strong><small>Trésorier · +5 % toutes les 24 h</small></span><b>{open ? "−" : "+"}</b></button>}
    {open || embedded ? <div className={styles.body} aria-busy={busy} data-tutorial-observation={data && !busy && !error ? "banking-savings" : undefined}>
      {data ? <><KqAllocationBar label="Trésorerie et épargne" items={[{ label: "Sur ton livret", value: data.balanceCents, displayValue: euro(data.balanceCents), tone: "teal" }, { label: "Disponible en jeu", value: data.cashCents, displayValue: euro(data.cashCents), tone: "gold" }]} />
        {data.nextInterestAt ? <p>Prochains intérêts : {new Date(data.nextInterestAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}.</p> : <p>{data.balanceCents >= data.maxBalanceCents ? "Le plafond du livret est atteint." : "Dépose au moins 0,20 € pour commencer à gagner des intérêts."}</p>}
        {data.interestCreditedCents > 0 ? <p className={styles.gain}>+{euro(data.interestCreditedCents)} d’intérêts ajoutés au livret.</p> : null}
        <label>Montant en euros<input inputMode="decimal" placeholder="Ex. 100,00" value={amount} disabled={busy} onChange={event => { setAmount(event.target.value); setNotice(""); }} /></label>
        {preview && cents !== null && <div className={styles.preview} data-savings-preview aria-live="polite" aria-atomic="true">
          <strong>Si tu déposes {euro(cents)}</strong>
          <span>Disponible après dépôt <b>{euro(preview.cashAfter)}</b></span>
          <span>Sur le livret <b>{euro(preview.balanceAfter)}</b></span>
          <span>Intérêts de ce dépôt sur 7 jours réels <b>{preview.otherDeposits ? "au plus " : "≈ "}{euro(preview.interestWeek)}</b></span>
          <small>Estimation sans retrait, hors dépenses à venir.{preview.otherDeposits ? " Tes anciens dépôts partagent le plafond." : ""}</small>
        </div>}
        {cents && cents <= data.balanceCents && !error && !busy ? <p>Si tu retires {euro(cents)}, tu auras {euro(data.cashCents + cents)} disponibles et {euro(data.balanceCents - cents)} sur le livret.</p> : null}
        <div className={styles.actions}><button type="button" disabled={busy || !cents || cents > data.cashCents || cents + data.balanceCents > data.maxBalanceCents} onClick={() => void transfer("deposit")}>Déposer</button><button type="button" disabled={busy || !cents || cents > data.balanceCents} onClick={() => void transfer("withdraw")}>Retirer</button><button type="button" aria-label="Actualiser le livret" disabled={busy} onClick={() => setRefresh(value => value + 1)}><RefreshCw size={17} /></button></div>
        <details><summary>Règles du livret</summary><p>Retrait libre. Chaque dépôt rapporte 5 % après 24 h complètes, puis les intérêts sont réinvestis chaque jour, même pendant ton absence. Les centimes sont arrondis à l’inférieur. Plafond, intérêts compris : {euro(data.maxBalanceCents)}. Monnaie de jeu uniquement.</p></details>
      </> : busy ? <p role="status">Ouverture du livret…</p> : <button type="button" onClick={() => setRefresh(value => value + 1)}>Réessayer</button>}
      {notice ? <p role="status" className={styles.gain}>{notice}</p> : null}
      {error ? <p role="alert" className={styles.error}>{error}</p> : null}
    </div> : null}
  </section>;
}
