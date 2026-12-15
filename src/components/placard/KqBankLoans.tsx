"use client";

import { useKqTutorialApi } from "./KqTutorialApiContext";

import { useEffect, useRef, useState } from "react";
import { BadgeCheck, ChevronDown, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { createClientRequestKey } from "@/lib/client-request-key";
import { getKqBankerDialogue, getKqBankTerms, isKqBankSnapshot, parseKqBankEuros, KQ_BANK_INSTALLMENT_COUNT, KQ_BANK_SCENARIOS, KQ_BANK_TIERS, type KqBankSnapshot } from "@/lib/kanab-quest-bank";
import { KqFinanceRecoveryNotice, useKqFinanceRecovery } from "./KqFinanceRecovery";
import { getKqBankCadence, type KqBankCadence } from "@/lib/kanab-quest-bank-cadence";
import { getKqBankLoanSummary } from "@/lib/kanab-quest-bank-summary";
import { KqAllocationBar, KqBarChart, KqProgressMeter } from "./KqVisuals";
import { KqBankCreditChart, KqBankRepaymentChart } from "./KqBankVisuals";
import { KqBankConfirmation, type KqBankDraft } from "./KqBankConfirmation";
import { KqHelpDashboard, KqHelpGrid, KqHelpNote } from "./KqHelpDashboard";
import { KqDeskStamp } from "./KqEstranOfficeArt";
import styles from "./KqBankLoans.module.css";

const euros = (cents: number) => (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const percent = (bps: number) => (bps / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " %";
const date = (value: string) => new Date(value).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export function KqBankLoans({ onOpenCulture }: { onOpenCulture?: () => void } = {}) {
  const api = useKqTutorialApi();
  const recovery = useKqFinanceRecovery("bank"); const { requireLogin } = recovery;
  const [data, setData] = useState<KqBankSnapshot | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [amount, setAmount] = useState("1000");
  const [draft, setDraft] = useState<KqBankDraft | null>(null);
  const busy = recovery.busy || recovery.auth || !!recovery.saved || !!recovery.error;
  const retrying = !!recovery.saved;
  const noticeElement = useRef<HTMLParagraphElement>(null);
  const inFlight = useRef(false);
  const mutationVersion = useRef(0);

  useEffect(() => {
    if (!notice) return;
    const frame = requestAnimationFrame(() => {
      noticeElement.current?.focus({ preventScroll: true });
      noticeElement.current?.scrollIntoView({ block: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [notice]);

  useEffect(() => {
    const controller = new AbortController();
    const version = mutationVersion.current;
    async function load() {
      try {
        const response = await api.request("/api/arena/placard/bank", { cache: "no-store", signal: controller.signal });
        if (response.status === 401) { if (!controller.signal.aborted) requireLogin(); return; }
        const value: unknown = await response.json();
        if (!response.ok || !isKqBankSnapshot(value)) throw new Error("Le banquier ne peut pas ouvrir ton dossier pour le moment.");
        if (!controller.signal.aborted && version === mutationVersion.current && !inFlight.current) {
          setData(value); setError("");
          if (value.autoPaidCents > 0) {
            setNotice(`${euros(value.autoPaidCents)} prélevés pour les échéances de ton prêt.`);
            api.notify("kq:equipment-updated");
            api.notify("kq:treasury-updated");
          }
        }
      } catch (cause) { if (!controller.signal.aborted && version === mutationVersion.current) setError(cause instanceof Error ? cause.message : "Guichet indisponible."); }
    }
    void load();
    return () => controller.abort();
  }, [api, refresh, requireLogin]);
  useEffect(() => {
    const update = () => { if (!document.hidden && !inFlight.current) setRefresh(value => value + 1); };
    const timer = window.setInterval(update, 60_000);
    const unsubscribe_kq_equipment_updated = api.subscribe(["kq:equipment-updated"], update);
    document.addEventListener("visibilitychange", update);
    return () => { window.clearInterval(timer); unsubscribe_kq_equipment_updated(); document.removeEventListener("visibilitychange", update); };
  }, [api]);
  const amountCents = parseKqBankEuros(amount) ?? 0;
  const offer = data?.offer;
  const timing = data && getKqBankCadence(data);
  const [reviewTiming, setReviewTiming] = useState<KqBankCadence | null>(null);
  const durationLabel = timing?.total ?? "210 jours de jeu";
  const validAmount = !!offer && amountCents >= offer.minCents && amountCents <= offer.maxCents;
  const terms = validAmount && offer ? getKqBankTerms(amountCents, offer.rateBps) : null;
  const installmentMinCents = terms ? Math.min(...terms.installments) : 0;
  const installmentMaxCents = terms ? Math.max(...terms.installments) : 0;
  function review(value: KqBankDraft) {
    if (inFlight.current || recovery.blocked) return;
    setNotice("");
    setReviewTiming(timing);
    setDraft(value); setError("");
  }
  function cancelReview() {
    if (inFlight.current) return;
    setDraft(null); setError(""); setRefresh(value => value + 1);
  }
  async function confirm() {
    const command = recovery.saved?.command ?? (draft ? { ...draft, requestKey: createClientRequestKey() } : null);
    if (!command || inFlight.current) return;
    if (!recovery.saved && draft?.action === "borrow" && (!offer || !timing || !reviewTiming ||
      offer.quoteId !== draft.quoteId || offer.rateBps !== draft.expectedRateBps || timing.total !== reviewTiming.total ||
      timing.cadence !== reviewTiming.cadence)) {
      setError("L’offre ou son échéancier a changé. Reviens au dossier pour la vérifier.");
      return;
    }
    inFlight.current = true; mutationVersion.current++; setError(""); setNotice("");
    try {
      const value = await recovery.send(command, recovery.saved?.summary ?? `${command.action === "borrow" ? "Emprunt" : "Remboursement"} · ${euros(Number(command.amountCents))}${command.action === "borrow" ? ` · taux ${percent(Number(command.expectedRateBps))}` : ""}`, isKqBankSnapshot);
      setDraft(null);
      if (!isKqBankSnapshot(value)) return;
      setData(value);
      setNotice(command.action === "borrow" ? "Contrat signé. Le capital est disponible dans ta trésorerie." : "Prêt soldé. Ton dossier est à jour.");
      setDraft(null);
      api.notify("kq:equipment-updated");
      api.notify("kq:treasury-updated");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Connexion interrompue. Réessaie la même opération.");
    }
    finally { inFlight.current = false; }
  }
  const scenario = data ? KQ_BANK_SCENARIOS[data.market.scenario] : null;
  const loan = data?.loan;
  const loanSummary = data && loan ? getKqBankLoanSummary(loan, data.serverNow, data.cashCents) : null;
  const next = loanSummary?.nextInstallment;
  const minimumReputation = KQ_BANK_TIERS[0].reputation;
  const maximumTier = KQ_BANK_TIERS[KQ_BANK_TIERS.length - 1];
  const blockedReason = data?.blockedReason === "reputation"
    ? "Il te manque " + Math.max(0, minimumReputation - data.reputation).toLocaleString("fr-FR") + " points pour atteindre les " + minimumReputation + " points requis."
    : data?.blockedReason === "experience"
      ? data.eligibleAt ? "Tu pourras emprunter à partir du " + date(data.eligibleAt) + "." : "Une première culture terminée depuis au moins 24 heures est nécessaire."
      : data?.blockedReason === "arrears" ? "Régularise ton prêt en cours avant d’en demander un autre."
        : "Un seul prêt peut être en cours. Actualise ton dossier pour consulter son état.";

  return <section className={styles.bank} aria-labelledby="bank-loans-title" data-sylvain-target="bank"
    data-sylvain-seen={!api.isTutorial && data && !busy && !error ? "bank" : undefined} tabIndex={-1}>
    <header className={styles.heading}><KqDeskStamp kind="bank" size={36} /><h3 id="bank-loans-title">{loan ? "Mon prêt" : "Prêts"}</h3><button type="button" className={styles.refresh} disabled={busy} aria-label="Actualiser le dossier bancaire" onClick={() => setRefresh(value => value + 1)}><RefreshCw size={18} aria-hidden="true" /></button></header>
    {!data && !error ? <p role="status">Le banquier examine ton dossier…</p> : null}
    {error && !draft ? <p className={styles.error} role="alert">{error}</p> : null}
    <KqFinanceRecoveryNotice recovery={recovery} resume={() => void confirm()} />
    <p ref={noticeElement} className={styles.notice} role="status" tabIndex={-1} data-bank-notice>{notice ? <><BadgeCheck size={18} aria-hidden="true" />{notice}</> : null}</p>
    {data && scenario ? <>
      {loan && loanSummary ? <div className={styles.loan} data-bank-active-loan>
        {next ? <div className={styles.nextPayment} data-bank-next-installment data-state={next.status}>
          <span>{next.status === "overdue" ? "Échéance à régulariser" : "Prochaine échéance"} · {next.number}/{loanSummary.installmentCount}</span>
          <strong>{euros(next.remainingCents)}{next.paidCents > 0 ? <small>restant sur {euros(next.amountCents)}</small> : null}</strong>
          <time dateTime={next.at}>{date(next.at)}</time>
        </div> : <p className={styles.hint}>Toutes les échéances sont réglées.</p>}
        {loanSummary.overdueCents > 0 ? <p className={styles.error} role="status" data-bank-overdue><strong>{euros(loanSummary.overdueCents)} en retard au total.</strong> Les fonds disponibles régularisent ces échéances pendant le jeu. Aucun intérêt supplémentaire.</p>
          : next ? <p className={styles.hint}>Les échéances sont prélevées automatiquement pendant le jeu, à partir de leur date.</p> : null}
        <dl className={styles.keyNumbers}>
          <div><dt>Restant à rembourser</dt><dd>{euros(loan.remainingCents)}</dd></div>
          <div data-bank-cash><dt>Trésorerie disponible</dt><dd>{euros(data.cashCents)}</dd></div>
        </dl>
        <button type="button" className={styles.primary} data-bank-repay disabled={busy || !loanSummary.canRepay}
          aria-describedby="bank-repay-funds" onClick={() => review({ action: "repay", loanId: loan.id, amountCents: loan.remainingCents })}>Solder le prêt · {euros(loan.remainingCents)}</button>
        <p className={styles.hint} id="bank-repay-funds">{loanSummary.missingCents > 0
          ? "Il manque " + euros(loanSummary.missingCents) + " pour solder tout le prêt. Les prélèvements prévus continuent."
          : loanSummary.canRepay ? "Après remboursement : " + euros(loanSummary.cashAfterRepaymentCents!) + " en trésorerie. Aucun frais supplémentaire."
            : "Prêt remboursé. Actualise le dossier pour consulter les nouvelles offres."}</p>
        <KqProgressMeter label="Remboursement" value={loan.paidCents} max={loan.totalCents} valueLabel={euros(loan.paidCents) + " réglés sur " + euros(loan.totalCents)} hint={loanSummary.paidInstallments + " échéance" + (loanSummary.paidInstallments > 1 ? "s" : "") + " réglée" + (loanSummary.paidInstallments > 1 ? "s" : "") + " sur " + loanSummary.installmentCount} />
        <details className={styles.details} data-bank-schedule-details>
          <summary>Échéancier et contrat <ChevronDown size={16} aria-hidden="true" /></summary>
        <p className={styles.fixedTerms}>Taux signé : <strong>{percent(loan.rateBps)} fixe</strong> pour ce contrat. Les intérêts convenus restent dus même si tu soldes maintenant.</p>
          <KqBankRepaymentChart cadence={timing?.cadence} installments={loan.schedule} serverNow={data.serverNow} />
          <KqHelpGrid items={[
            { art: "help-accounts" as const, label: "Capital reçu", value: euros(loan.principalCents) },
            { art: "accounts" as const, label: "Intérêts fixes", value: euros(loan.interestCents) },
            { art: "accounts" as const, label: "Total convenu", value: euros(loan.totalCents) },
            { art: "help-time" as const, label: "Dernière échéance", value: date(loan.dueAt) },
          ]} />
          <ol className={styles.schedule}>{loan.schedule.map((item, i) => <li key={item.at}><span><strong>Échéance {i + 1}</strong><time dateTime={item.at}>{date(item.at)}</time>{timing?.mixed && <small>Intervalle : {timing.intervals[i]}</small>}</span><span><strong>{euros(item.amountCents)}</strong><small>{euros(item.paidCents)} réglés · {euros(item.amountCents - item.paidCents)} restant</small></span></li>)}</ol>
        </details>
      </div> : offer ? <div className={styles.offer} data-bank-offer>
        <div className={styles.termsGrid}>
        <section className={styles.estimate} aria-label="Montant du prêt">
        <dl className={styles.keyNumbers}>
          <div><dt>Plafond autorisé</dt><dd id="bank-personal-limit">{euros(offer.maxCents)}</dd></div>
          <div data-bank-cash><dt>Trésorerie disponible</dt><dd>{euros(data.cashCents)}</dd></div>
        </dl>
        <label className={styles.amountLabel} htmlFor="bank-loan-amount">Montant à emprunter · euros de jeu</label>
        <div className={styles.amount}><input id="bank-loan-amount" inputMode="decimal" value={amount} disabled={busy} onChange={event => setAmount(event.target.value)} aria-describedby="bank-amount-bounds" aria-invalid={!validAmount} /><span>€</span></div>
          <input className={styles.amountRange} type="range" aria-label="Ajuster le montant du prêt" min={offer.minCents} max={offer.maxCents} step={100} value={Math.max(offer.minCents, Math.min(amountCents, offer.maxCents))} aria-valuetext={euros(Math.max(offer.minCents, Math.min(amountCents, offer.maxCents)))} disabled={busy} onChange={event => setAmount((Number(event.target.value) / 100).toFixed(2))} />
        <p className={styles.bounds} id="bank-amount-bounds">De {euros(offer.minCents)} à {euros(offer.maxCents)}.</p>
        </section>
        <section className={styles.quote} aria-label="Projection du remboursement">
        {terms ? <>
          <dl className={styles.costs} aria-live="polite" aria-atomic="true">
            <div><dt>Intérêts fixes · {percent(offer.rateBps)}</dt><dd>{euros(terms.interestCents)}</dd></div>
            <div><dt>Total à rembourser</dt><dd>{euros(terms.totalCents)}</dd></div>
          </dl>
          <p className={styles.installments} id="bank-installment-repayment"><strong>{KQ_BANK_INSTALLMENT_COUNT} prélèvements de {installmentMinCents === installmentMaxCents ? euros(installmentMinCents) : euros(installmentMinCents) + " à " + euros(installmentMaxCents)}</strong><span>{timing?.cadence} · {durationLabel}. Premier prélèvement {timing?.first} après la signature.</span></p>
        </> : <p className={styles.error} role="status">Saisis un montant entre {euros(offer.minCents)} et {euros(offer.maxCents)}, avec au maximum deux décimales.</p>}
        <button type="button" className={styles.primary} data-bank-review data-kq-finance-primary disabled={!terms || busy} onClick={() => { if (terms) review({ action: "borrow", quoteId: offer.quoteId, amountCents, expectedRateBps: offer.rateBps }); }}>Examiner le contrat</button>
        </section>
        </div>
        <p className={styles.hint}>Aucun prêt avant ta confirmation. Les intérêts restent dus en cas de remboursement anticipé.</p>
        <details className={styles.details}>
          <summary>Choisir un montant rapidement <ChevronDown size={16} aria-hidden="true" /></summary>
          <div className={styles.amountPresets} role="group" aria-label="Choisir un montant de prêt">{([{ label: "25 %", share: .25 }, { label: "50 %", share: .5 }, { label: "Maximum", share: 1 }] as const).map(preset => {
            const cents = Math.min(offer.maxCents, Math.max(offer.minCents, Math.round(offer.maxCents * preset.share)));
            return <button type="button" key={preset.label} disabled={busy} aria-pressed={amountCents === cents} aria-label={preset.label + " du plafond : " + euros(cents)} onClick={() => setAmount((cents / 100).toFixed(2))}>{preset.label}</button>;
          })}</div>
        </details>
        {terms ? <details className={styles.details} data-bank-schedule-details><summary>Répartition et échéancier <ChevronDown size={16} aria-hidden="true" /></summary>
          <KqAllocationBar label="Ce que tu rembourseras" items={[{ label: "Capital reçu", value: amountCents, displayValue: euros(amountCents), tone: "teal" }, { label: "Intérêts fixes", value: terms.interestCents, displayValue: euros(terms.interestCents), tone: "gold" }]} />
          <KqBankRepaymentChart cadence={timing?.cadence} installments={terms.installments.map((amountCents, i) => ({ amountCents, at: timing?.dates[i] }))} />
          <KqHelpNote>Dates indicatives pour une signature le {date(data.serverNow)}. Le calendrier définitif est fixé à la signature.</KqHelpNote>
        </details> : null}
      </div> : <div className={styles.eligibility} data-bank-blocked-reason>
        <p className={styles.priorityLabel}>Aucun prêt disponible pour le moment</p>
        <h4>{data.blockedReason === "reputation" ? "Gagne de la réputation" : data.blockedReason === "experience" ? data.eligibleAt ? "Attends l’ouverture de ton dossier" : "Termine ta première culture" : "Vérifie ton dossier"}</h4>
        <p>{blockedReason}</p>
        {data.blockedReason === "reputation" ? <KqProgressMeter label="Réputation pour un premier prêt" value={data.reputation} max={minimumReputation} valueLabel={data.reputation.toLocaleString("fr-FR") + " / " + minimumReputation + " points"} /> : null}
        {data.blockedReason === "reputation" || (data.blockedReason === "experience" && !data.eligibleAt) ? <p className={styles.hint}>Un prêt n’est pas nécessaire pour commencer ta ferme.</p> : null}
        {data.blockedReason === "experience" && !data.eligibleAt && onOpenCulture ? <button className={styles.primary} type="button" disabled={busy || !!error} onClick={onOpenCulture}>Ouvrir mes cultures</button> : null}
        <p className={styles.cashLine} data-bank-cash>Trésorerie disponible <strong>{euros(data.cashCents)}</strong></p>
      </div>}

      <details className={styles.details} data-bank-market>
        <summary>Marché et capacité d’emprunt <ChevronDown size={16} aria-hidden="true" /></summary>
        <div className={styles.market}><span>{data.market.changeBps < 0 ? <TrendingDown size={20} aria-hidden="true" /> : <TrendingUp size={20} aria-hidden="true" />}<strong>{scenario.title}</strong><b>{data.market.changeBps > 0 ? "+" : ""}{(data.market.changeBps / 100).toLocaleString("fr-FR")} pt</b></span>
          <KqHelpNote>{scenario.description}</KqHelpNote><KqHelpGrid items={[
            { art: "accounts" as const, label: "Nouvelles offres · taux du marché", value: percent(data.market.rateBps), detail: `Prochain taux le ${date(data.market.expiresAt)}.` },
            ...(loan ? [{ art: "help-plan" as const, label: "Ton taux signé", value: percent(loan.rateBps), detail: "Fixe pour ton prêt en cours." }] : offer ? [{ art: "help-plan" as const, label: "Ton offre personnelle", value: percent(offer.rateBps), detail: `Pour ${durationLabel} ; valable jusqu’au ${date(offer.expiresAt)}.` }] : []),
          ]} />
        </div>
        {offer ? <div data-bank-credit-details><KqBankCreditChart reputation={data.reputation} maxCents={offer.maxCents} /></div> : <p>Ta réputation : {data.reputation.toLocaleString("fr-FR")} points.</p>}
        <p className={styles.banker}>{getKqBankerDialogue(data)}</p>
      </details>
      <details className={styles.details}><summary>Règles des prêts <ChevronDown size={16} aria-hidden="true" /></summary>
        <KqHelpDashboard><KqHelpGrid items={[
          { art: "help-accounts" as const, label: "Prêt en cours", value: "1 maximum", detail: "Monnaie de jeu uniquement." },
          { art: "help-quality" as const, label: "Accès", value: "200 points", detail: "Et 24 h après la première culture terminée." },
          { art: "help-accounts" as const, label: "Remboursement", value: "7 prélèvements", detail: timing?.cadence ?? "Tous les 30 jours de jeu." },
          { art: "help-time" as const, label: "Durée totale", value: durationLabel, detail: "210 jours de jeu." },
          { art: "accounts" as const, label: "Intérêts", value: "Coût fixe total", detail: "Pas un taux annuel. Dus même en remboursement anticipé, sans frais supplémentaires." },
          { art: "help-time" as const, label: "Retards", value: "Aucun intérêt ajouté", detail: "Échéances rattrapées automatiquement pendant le jeu, dans la limite de ta trésorerie." },
        ]} /><KqBarChart title="Plafonds repères selon la réputation" items={KQ_BANK_TIERS.map(tier => ({
          label: `${tier.reputation.toLocaleString("fr-FR")} points${tier.discountBps ? ` · taux réduit de ${(tier.discountBps / 100).toLocaleString("fr-FR")} point` : ""}`, value: tier.maxCents,
          displayValue: euros(tier.maxCents),
        }))} /><KqHelpNote>Le plafond augmente à chaque point entre ces repères, arrondi à l’euro inférieur ; maximum à {maximumTier.reputation.toLocaleString("fr-FR")} points. Les réductions de taux changent par palier. Le taux du marché change chaque jour pour les nouvelles offres.</KqHelpNote></KqHelpDashboard>
      </details>
      {data.history.length ? <details className={styles.details}><summary>Prêts remboursés <ChevronDown size={16} aria-hidden="true" /></summary><ul>{data.history.map(item => <li key={item.id}>{euros(item.principalCents)} empruntés · {euros(item.totalCents)} remboursés · {item.paidAt ? "soldé le " + date(item.paidAt) : "date de clôture indisponible"}.</li>)}</ul></details> : null}
    </> : null}
    <KqBankConfirmation timing={reviewTiming} draft={draft} cashCents={data?.cashCents ?? null} busy={recovery.busy} retrying={retrying} error={error} onCancel={cancelReview} onConfirm={() => void confirm()} />
  </section>;
}
