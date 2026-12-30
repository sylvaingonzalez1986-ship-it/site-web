"use client";
import { ArenaRewardFunding } from "./ArenaRewardFunding";
import { KqGameLoading } from "../placard/KqGameLoading";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useOverlayHistory } from "@/hooks/useOverlayHistory";
import { ARENA_CUSTOMER_PRIZE_FORMULA, ARENA_CUSTOMER_REWARD_TOP_SIZE } from "@/lib/arena-customer-rewards";
import { ARENA_FORMULA_VERSION, ARENA_POINTS_PER_FLOWER, calculateArenaScore } from "@/lib/arena-ranking";
import { rankDeadline, rankDelivery } from "@/lib/kq-rank";
import { isArenaRewardSeasonOpen } from "@/lib/arena-reward-presentation";
import type { ArenaCustomerRewardPool } from "./ArenaCustomerRewards";
import css from "./KqRank.module.css";

type Props = { shortLabel?: boolean; snapshot?: ArenaCustomerRewardPool; inline?: boolean; onDuel?: () => void; onCompetition?: () => void; className?: string };
const number = (n: number) => n.toLocaleString("fr-FR", {maximumFractionDigits: 1});
const grams = (n?: number | null) => n != null && Number.isFinite(n) ? number(n) + " g" : "Non disponible";
const duels = (n:number) => n + (n === 1 ? " rencontre classée" : " rencontres classées");

function RankSheet({snapshot: pool, onDuel, onCompetition}: Props) {
  if (!pool) return null;
  const {summary, viewer, surpriseReward: surprise} = pool;
  const score = summary?.contributions;
  const settled = pool.status === "settled";
  const active = isArenaRewardSeasonOpen(pool);
  const known = Boolean(summary && viewer);
  const rank = known ? viewer?.rank : null;
  const tasting = pool.rankingFormulaVersion === ARENA_FORMULA_VERSION;
  const remaining = viewer?.battles != null ? Math.max(0, pool.minimumHumanBattles - viewer.battles) : null;
  const draw = rank && rank > ARENA_CUSTOMER_REWARD_TOP_SIZE && viewer?.eligible;
  const shares = pool.topRewards.reduce((sum,row) => sum + row.estimatedGrams,0);
  const vacant = pool.wholePoolGrams - shares - surprise.estimatedGrams;
  const next = summary?.nextRank;
  const grant = settled ? viewer?.grant : null;
  const target = active && rank && rank > 1 && next && summary?.score != null && Number.isFinite(next.score)
    && next.score > 0 && summary.score >= 0 && next.score >= summary.score ? next.score : null;
  const progress = target != null && summary?.score != null ? Math.min(1, summary.score / target) : null;
  const rewardLabel = settled ? "Lot attribué" : "Part estimée";
  const rewardValue = grant ? grams(grant.grams) : settled ? viewer ? "Aucun" : "—" :
    draw ? surprise.estimatedGrams ? "Tirage" : "0 g" : known && viewer?.eligible ? grams(viewer.estimatedGrams) : "—";
  return <section className={css.sheet} aria-label="Mon rang et mes gains">
    <div className={css.header}><div><small>Classement général</small><strong>Pot de la Canopée</strong></div><div className={css.season}><span data-open={active}>{active ? "En cours" : settled ? "Résultats" : pool.status === "frozen" ? "Figé" : "Hors période"}</span><small>{pool.seasonCode}</small></div></div>
    <div className={css.hero} data-ranked={Boolean(rank)} data-leader={rank === 1}>
      <div className={css.rankTile}>
        {rank && <img src="/placard/ui/competition/menu-v1/ranking.webp" width="112" height="112" alt="" className={css.rankArt}/>}
        <div><small>{rank === 1 ? "En tête" : rank ? "Classé" : known ? "Non classé" : "Rang"}</small><b className={css.rankNumber}>{rank ? "#" + rank : "—"}</b>{summary && <span className={css.rankCount}>sur {summary.totalPlayers} joueurs</span>}</div>
      </div>
      <div className={css.pointsTile}><small>Points au Général</small><b>{summary?.score == null ? "—" : number(summary.score)}</b></div>
      {progress != null && next && <div className={css.rankProgress}><div><span>Vers le rang #{next.rank}</span><strong>{number(next.score - (summary?.score ?? 0))} pts d’écart</strong></div><progress aria-label={"Score actuel vers le rang " + next.rank} value={progress} max={1}/></div>}
    </div>
    <div className={css.reward} data-settled={settled}>
      <img src="/contest/mascot/arena-customer-reward-pot-v3.webp" alt="" width="68" height="68" />
      <div><small>{rewardLabel}</small><b>{rewardValue}</b><span>{settled ? grant ? "Attribution confirmée" : viewer ? "Aucun lot confirmé" : "Connecte-toi" : draw ? "Fleur Surprise" : pool.status === "frozen" ? "Attribution en attente" : "Estimation · non attribuée"}</span></div>
    </div>
    <p className={css.status} data-frozen={pool.status === "frozen"} role="status">{!viewer ? "Connecte-toi pour connaître ta part." : !summary ? "Classement indisponible : qualification à vérifier." :
      <><strong data-eligible={viewer.eligible}>{viewer.eligible == null ? "Éligibilité à confirmer" : viewer.eligible ? "Éligible" : "Non éligible"}</strong>
      {active && !viewer.eligible && remaining != null && remaining > 0 ? " · Encore " + duels(remaining) + " sans achat, gagnées ou perdues" + (tasting ? ", ou un avis validé sur une fleur admissible achetée cette saison." : ".") :
       !settled ? draw ? surprise.estimatedGrams ? " · Fleur Surprise : une chance sur " + surprise.eligiblePlayers + ". Aucun lot attribué." : " · Fleur Surprise : pas encore de gramme à tirer." : " · Aucun lot attribué." : grant?.kind === "surprise" ? " · Fleur Surprise" : null}{pool.status === "frozen" && <span className={css.frozenLabel}>Saison clôturée · attribution en attente</span>}</>}</p>
    {active && known && onDuel && <button className={`${css.action} ${css.duelAction}`} type="button" onClick={onDuel}>Jouer à l’Arène</button>}
    {onCompetition && <div className={css.competition}><span><small>Classement distinct du Général</small></span><button className={`${css.action} ${css.competitionAction}`} type="button" onClick={onCompetition}>Classement de l’Arène <span aria-hidden="true">→</span></button></div>}
    <details className={css.rules}><summary>Dates et remise du lot</summary><div className={css.terms}><span>Clôture : <b>{rankDeadline(pool.endsAt)}</b></span><span>Remise : <b>{rankDelivery(pool.formulaVersion)}</b></span></div></details>
    {known && <details data-loic-rank-details data-loic-contributions={score ? "ready" : "unavailable"}><summary data-sylvain-target="general-points">Mes points et le rang suivant</summary>
      {score ? <><p>Carnet : {number(score.notebookScore)} pts · Duels : {number(score.placardScore)} pts · Entreprise : {number(score.businessScore)} pts.</p>
      {tasting && <p>Chaque fleur admissible distincte achetée avec avis validé vaut {ARENA_POINTS_PER_FLOWER} pts. Tes {number(score.duelSeasonPoints)} pts de duels sont convertis en {number(score.placardScore)} pts au Général, avec un rendement décroissant.</p>}</> : <p>Détail des contributions indisponible.</p>}
      {tasting && <p>Exemples de conversion au Général · {[50, 150, 350].map(points =>
        `${points} pts de duels humains donnent ${number(calculateArenaScore({ tastedFlowerCount: 0, duelSeasonPoints: points }).placard)} pts`).join(" · ")}. Chaque exemple correspond à un total de saison.</p>}
      {tasting && <p>L’entreprise cumule les points de surface moyenne cultivée sur les 720 dernières heures réelles, de ventes HT de la saison et de réputation actuelle. Chaque contribution progresse de moins en moins vite. Les dépenses ne sont pas déduites. Tu peux gagner des points même à perte. Les points d’entreprise seuls ne qualifient pas pour le Pot.</p>}
      <p>{next ? "Rang #" + next.rank + " : " + number(next.score) + " pts" + (summary?.score != null ? " · Écart : " + number(next.score - summary.score) + " pts." : ".") : rank === 1 ? "Tu es en tête." : "Pas encore de rang de référence."}
      {summary && summary.tied > 1 && " " + summary.tied + " ex æquo à ton rang."} {tasting && "À égalité de total, le Carnet départage, puis les duels et l’entreprise."}</p>
      <p>Qualification : {viewer?.battles ?? "—"}/{pool.minimumHumanBattles} rencontres humaines classées terminées{tasting && " ou " + (viewer?.tastedFlowerCount ?? "—") + "/1 fleur admissible avec avis validé"}. Les rencontres classées de cartes comptent après 21 h. Les anciens duels de fleurs restent acquis. L’avis validé est une voie indépendante.</p>
    </details>}
    <details><summary>Répartition du Pot · {grams(pool.poolGrams)}</summary>
      <ArenaRewardFunding pool={pool} />
      {settled ? <p>Seule une attribution confirmée fait foi.</p> : summary && <>
        <p>Top 10 : {grams(shares)} de parts individuelles estimées. Fleur Surprise : {grams(surprise.estimatedGrams)} · {surprise.eligiblePlayers ? surprise.eligiblePlayers + " éligibles hors Top 10, une chance chacun." : "aucun candidat, part vacante sans tirage."}</p>
        <p>Places vacantes du Top 10 · {grams(vacant)}. Fraction hors partage : {grams(pool.carriedGrams)}. {pool.formulaVersion === ARENA_CUSTOMER_PRIZE_FORMULA ? "Report prévu sur la saison suivante." : "Pas de redistribution aux autres joueurs."}</p>
        <ol>{pool.topRewards.map((r,i) => <li key={r.entryKey ?? i}><span>#{r.rewardRank} · {r.pseudo}</span><b>≈ {grams(r.estimatedGrams)}</b></li>)}</ol>
      </>}
      <p>Les grammes entiers sont répartis selon les plus forts restes. {tasting && "Les ex æquo se partagent les places couvertes jusqu’à la 10e. Les grammes indivisibles suivent l’ordre des identifiants. Les parts inéligibles restent vacantes."}</p>
      <p>Le dé hebdomadaire modifie le taux collectif ({number(pool.weeklyDice.rateBps / 100)} % cette semaine), pas ton rang ni un gain individuel.</p>
    </details>
    <details><summary>Pourquoi mon score change depuis le village ?</summary>
      <p>Le village additionne la cote, des bonus de saison et de réputation plafonnés, et l’entreprise. Seul le Général détermine les parts du Pot.</p>
      <p>Le jury individuel et l’entraînement ne comptent pas comme rencontres humaines classées. Les missions et ton grade témoignent de ta progression, sans attribuer de part.</p>
    </details>
  </section>;
}

export function KqRank({inline, onDuel, onCompetition, snapshot, className, shortLabel}: Props) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef<AbortController | null>(null);
  const [pool, setPool] = useState<ArenaCustomerRewardPool | null>(null);
  const [error,setError] = useState(false);
  const [mounted,setMounted] = useState(false);
  const history = useOverlayHistory(mounted, () => {
    pending.current?.abort();
    pending.current = null;
    dialog.current?.close();
    setMounted(false);
    if (trigger.current?.isConnected) trigger.current.focus({ preventScroll: true });
  });
  useBodyScrollLock(mounted);
  useEffect(() => () => pending.current?.abort(), []);
  const attachDialog = useCallback((node: HTMLDialogElement | null) => {
    dialog.current = node;
    if (node && !node.open) node.showModal();
  }, []);
  if (inline) return <RankSheet snapshot={snapshot} onDuel={onDuel} onCompetition={onCompetition}/>;
  const refresh = async () => {
    pending.current?.abort();
    setError(false);
    setPool(null);
    if (snapshot) return;
    const controller = new AbortController();
    pending.current = controller;
    const timer = setTimeout(()=>controller.abort(),12000);
    try {
      const response = await fetch("/api/arena/rewards",{cache:"no-store",signal:controller.signal});
      if (!response.ok) throw Error();
      const result = await response.json();
      if (!result?.seasonCode || !result.surpriseReward || !Array.isArray(result.topRewards) || !result.weeklyDice || !Number.isFinite(result.minimumHumanBattles)) throw Error();
      if (pending.current === controller) setPool(result);
    } catch { if (pending.current === controller) setError(true); }
    finally { clearTimeout(timer); }
  };
  return <>
    <button className={className ?? css.action} ref={trigger} type="button" aria-haspopup="dialog"
      aria-label="Mon rang et mes gains" aria-expanded={mounted} aria-controls={mounted ? `${id}-dialog` : undefined} data-kq-rank-trigger data-sylvain-target="general-rank" onClick={()=>{
        if (mounted) return;
        setMounted(true);
        void refresh();
      }}>{shortLabel ? "Général" : "Mon rang et mes gains"}</button>
    {mounted && createPortal(<dialog className={css.modal} id={`${id}-dialog`} aria-labelledby={id} ref={attachDialog} data-kq-skin="estran"
      onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); history.close(); }}>
      <div className={css.bar}><strong id={id}>Mon rang et mes gains</strong><button className={css.action} type="button" onClick={history.close}>Fermer</button></div>
      {snapshot || pool ? <RankSheet snapshot={snapshot ?? pool ?? undefined} onDuel={onDuel ? ()=>history.navigate(onDuel) : undefined} onCompetition={onCompetition ? ()=>history.navigate(onCompetition) : undefined}/> :
        error ? <p role="alert">Relevé indisponible. <button className={css.action} type="button" onClick={()=>void refresh()}>Réessayer</button></p> : <KqGameLoading>Lecture du classement…</KqGameLoading>}
    </dialog>,document.body)}
  </>;
}
