"use client";

import { useEffect, useId, useState } from "react";
import Link from "@/components/navigation/NavigationLink";
import { ArrowRight, CalendarDays, Check, Gift, RefreshCw } from "lucide-react";
import { useCart } from "@/context/CartContext";
import type { MonthlyReviewDraw as DrawStatus } from "@/lib/monthly-review-draw";
import type { LotteryRewardClaimStatus } from "@/types/lottery";
import { formatDrawDate, fetchMonthlyDraw, MONTHLY_DRAW_ACCOUNT_LINK, MONTHLY_DRAW_CHANGED, MONTHLY_DRAW_OPEN, MONTHLY_DRAW_RULES_LINK, updateMonthlyDraw } from "./monthly-draw-client";
import styles from "./MonthlyReviewDraw.module.css";

const claimLabels: Record<LotteryRewardClaimStatus, string> = {
  available: "Bon disponible dans le panier",
  reserved: "Réservé sur une commande en cours",
  used: "Utilisé sur une commande",
  fulfilled: "Remis",
  cancelled: "Annulé",
};

export function MonthlyReviewDraw({ account = false, loginHref = "/compte/connexion?next=%2Fprofil%23tirage-mensuel" }: {
  account?: boolean;
  loginHref?: string;
}) {
  const { user, sessionLoading } = useCart();
  return <MonthlyDrawRequest key={user?.id ?? "public"} account={account} loginHref={loginHref} sessionLoading={sessionLoading} accountId={user?.id} />;
}

function MonthlyDrawRequest({ account, loginHref, sessionLoading, accountId }: { accountId?: string; account: boolean; loginHref: string; sessionLoading: boolean }) {
  const [draw, setDraw] = useState<DrawStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const refresh = () => setRefreshKey(value => value + 1);
    window.addEventListener(MONTHLY_DRAW_CHANGED, refresh);
    return () => window.removeEventListener(MONTHLY_DRAW_CHANGED, refresh);
  }, []);

  useEffect(() => {
    if (sessionLoading) return;
    const controller = new AbortController();
    void fetchMonthlyDraw(controller.signal, accountId).then(result => {
      if (controller.signal.aborted) return;
      setDraw(result);
      setError(false);
      setLoading(false);
    }, () => {
      if (controller.signal.aborted) return;
      setError(true);
      setLoading(false);
    });
    return () => controller.abort();
  }, [refreshKey, sessionLoading, accountId]);

  return <MonthlyDrawSummary accountId={accountId} account={account} draw={draw} error={error} loading={loading} loginHref={loginHref}
    onRefresh={() => { setLoading(true); setRefreshKey(value => value + 1); }} />;
}

export function MonthlyDrawSummary({ accountId, account = false, draw, error = false, loading = false, loginHref = "/compte/connexion", onRefresh, onOpen, onConsult }: {
  account?: boolean;
  accountId?: string;
  draw: DrawStatus | null;
  error?: boolean;
  loading?: boolean;
  loginHref?: string;
  onRefresh: () => void;
  onOpen?: () => void;
  onConsult?: (drawDate: string) => Promise<void>;
}) {
  const titleId = useId();
  const [consulting, setConsulting] = useState<string | null>(null);
  const [consultError, setConsultError] = useState(false);
  const Title = account ? "h2" : "h3";
  const current = draw?.current;
  const legacy = draw?.rulesVersion === "avis-v1";
  // Opening the invitation consumes the automatic launch. Keep the surprise until the result is shown.
  const resume = current?.state === "launched";
  const rewards = draw?.rewards.filter(reward => !resume || reward.drawDate !== current?.drawDate) ?? [];
  const availableReward = rewards.some(reward => reward.status === "available");
  const hasOlderGain = rewards.some(reward => reward.drawDate !== current?.drawDate && !reward.consulted);
  const consult = async (drawDate: string) => {
    if (consulting) return;
    setConsulting(drawDate);
    setConsultError(false);
    try {
      if (onConsult) await onConsult(drawDate);
      else {
        await updateMonthlyDraw({ drawDate, action: "consult" }, undefined, accountId);
        window.dispatchEvent(new Event(MONTHLY_DRAW_CHANGED));
      }
    } catch { setConsultError(true); }
    finally { setConsulting(null); }
  };

  return <section id={account ? "tirage-mensuel" : undefined} className={styles.panel} aria-labelledby={titleId} data-monthly-review-draw>
    <header className={styles.header}>
      <Gift size={25} aria-hidden="true" />
      <Title id={titleId}>Tirage mensuel des clients</Title>
    </header>
    <p>Un gagnant reçoit un bon pour 10 g de fleurs CBD chaque mois où il y a des participants.</p>
    {loading ? <p role="status">Vérification du tirage…</p> : null}
    {error ? <p className={styles.error} role="alert">Le tirage est momentanément indisponible.</p> : null}
    {draw ? <>
      {current ? <div className={styles.current}>
        <p><strong>Tirage de <time dateTime={current.drawDate}>{formatDrawDate(current.drawDate, true)}</time></strong></p>
        {current.state === "pending" ? <p>Le tirage est en attente. Le résultat apparaîtra ici dès qu’il sera prêt.</p> : null}
        {current.state === "not-participant" ? <p>Ton compte ne remplissait pas les conditions à la clôture de ce tirage.</p> : null}
        {current.state === "unrevealed" || resume ? <>
          <p>Ton résultat est prêt.</p>
          {account ? <button type="button" className={styles.action} onClick={onOpen ?? (() => window.dispatchEvent(new CustomEvent(MONTHLY_DRAW_OPEN, { detail: current.drawDate })))}>{resume ? "Découvrir mon résultat" : "Voir le tirage"} <ArrowRight size={17} aria-hidden="true" /></button>
            : <Link className={styles.action} href={MONTHLY_DRAW_ACCOUNT_LINK}>Voir le tirage dans mon compte <ArrowRight size={17} aria-hidden="true" /></Link>}
        </> : null}
        {current.state === "reserved" ? <p>La révélation est en préparation. Si elle a été interrompue, réessaie dans quelques instants.</p> : null}
        {!resume && current.outcome ? <>
          <p role="status"><strong>{current.outcome === "won" ? "Gagné · 10 g de fleurs CBD" : "Perdu pour ce tirage"}</strong></p>
          {current.state !== "revealed" ? <button type="button" className={styles.refresh} disabled={Boolean(consulting)} onClick={() => void consult(current.drawDate)}>Marquer le résultat comme lu</button> : null}
        </> : null}
      </div> : null}
      {consultError ? <p role="alert" className={styles.error}>Le résultat reste accessible. Tu peux réessayer de le marquer comme lu.</p> : null}
      <p className={styles.date}><CalendarDays size={18} aria-hidden="true" /><span>Prochain tirage <strong><time dateTime={draw.nextDrawDate}>{formatDrawDate(draw.nextDrawDate)}</time></strong><small>Clôture à 00 h, heure de Paris</small>
        {!legacy ? <small>Commandes à partir du <time dateTime={draw.periodStartsOn}>{formatDrawDate(draw.periodStartsOn)}</time></small> : null}
      </span></p>
      {draw.eligible !== null ? <p className={styles.participation}>{draw.eligible
        ? <><Check size={17} aria-hidden="true" /> Les conditions du prochain tirage sont remplies à ce jour.</>
        : legacy ? "Ton compte ne remplit pas encore les conditions du prochain tirage." : "Tu n’as pas de commande admissible pour le prochain tirage à ce jour."}</p> : null}
      {legacy ? <p className={styles.detail}>Le prochain tirage suit le règlement des avis. À compter du 1er janvier 2027, la participation dépend des commandes admissibles des six derniers mois.</p>
        : <p className={styles.detail}>À la clôture, chaque compte ayant au moins une commande admissible dans les six derniers mois participe une fois.</p>}
      {rewards.length > 0 ? <div className={styles.win}>
        <strong><Gift size={18} aria-hidden="true" /> Mes gains du tirage</strong>
        {hasOlderGain ? <p>Tu as un gain d’un tirage précédent à consulter.</p> : null}
        <ul>{rewards.map(reward => <li key={reward.claimId}>{draw.prizeGrams} g de fleurs · <time dateTime={reward.drawDate}>{formatDrawDate(reward.drawDate, true)}</time> · {claimLabels[reward.status]}
          {reward.drawDate !== current?.drawDate && !reward.consulted ? <button type="button" className={styles.refresh} disabled={Boolean(consulting)} onClick={() => void consult(reward.drawDate)}>Marquer ce gain comme lu</button> : null}
        </li>)}</ul>
        {availableReward ? <><p>Dans le panier, choisis ton bon de 10 g dans « Bon / cadeau », puis sélectionne « Utiliser ». Les fleurs seront jointes à ta commande payée.</p>
          <Link href="/boutique" className={styles.action}>Aller à la boutique <ArrowRight size={17} aria-hidden="true" /></Link></> : null}
      </div> : null}
      {draw.latestDraw ? <p className={styles.detail}>Tirage du <time dateTime={draw.latestDraw.drawDate}>{formatDrawDate(draw.latestDraw.drawDate)}</time> · {draw.latestDraw.participantCount === 0
        ? "aucun participant, aucun lot attribué" : `${draw.latestDraw.participantCount} participant${draw.latestDraw.participantCount > 1 ? "s" : ""}, un gagnant`}</p> : null}
      {draw.history.length > 0 ? <details className={styles.rules}>
        <summary>Mes résultats précédents</summary>
        <ul className={styles.history}>{draw.history.map(result => <li key={result.drawDate}><time dateTime={result.drawDate}>{formatDrawDate(result.drawDate, true)}</time> <strong>{result.outcome === "won" ? "Gagné · 10 g" : "Perdu"}</strong></li>)}</ul>
      </details> : null}
      {draw.eligible === null ? <Link href={loginHref} className={styles.action}>Vérifier ma participation <ArrowRight size={17} aria-hidden="true" /></Link> : null}
    </> : null}
    <div className={styles.links}>
      <button type="button" className={styles.refresh} disabled={loading} onClick={onRefresh}><RefreshCw size={15} aria-hidden="true" />{error ? "Réessayer" : "Actualiser"}</button>
      <Link href={MONTHLY_DRAW_RULES_LINK} className={styles.ruleLink}>Règlement du tirage</Link>
    </div>
  </section>;
}
