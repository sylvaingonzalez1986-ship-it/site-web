"use client";
import { ArenaRewardFunding } from "./ArenaRewardFunding";
import Image from "next/image";
import type { RankSummary } from "@/lib/kq-rank";
import Link from "@/components/navigation/NavigationLink";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, Dices, Gift, Sprout, Trophy } from "lucide-react";
import { ARENA_CUSTOMER_PRIZE_FORMULA, ARENA_CUSTOMER_REWARD_DICE_RATES, projectArenaCustomerRewardPool } from "@/lib/arena-customer-rewards";
import { ARENA_FORMULA_VERSION } from "@/lib/arena-ranking";
import { formatArenaRewardGrams, getArenaRewardJarFill, isArenaRewardSeasonOpen } from "@/lib/arena-reward-presentation";
import styles from "./ArenaCustomerRewards.module.css";

export type ArenaCustomerRewardPool = {
  summary?: RankSummary | null;
  rankingRevision?: string | null;
  viewer?: { rank: number | null; battles: number | null; tastedFlowerCount?: number; eligible?: boolean; estimatedGrams: number | null; grant: { grams: number; kind: string } | null } | null;
  rankingFormulaVersion?: string;
  minimumTastedFlowers?: number | null;
  seasonCode: string;
  formulaVersion?: string;
  status: string;
  contributionRateBps: number;
  poolGrams: number;
  wholePoolGrams: number;
  carriedGrams: number;
  funding?: { base: number; carry: number; sales: number; adjustments: number; supplement: number };
  baseGrams?: number;
  carryInGrams?: number;
  carryPending?: boolean;
  reportGrams?: number;
  unknownSaleLines?: number | null;
  currentWeekGrams: number;
  weeklyDice: {
    startsOn: string | null;
    endsOn: string | null;
    rollCount: number;
    average: number | null;
    rateBps: number;
    eligibleFlowerGrams: number;
    contributionGrams: number;
  };
  startsAt: string | null;
  endsAt: string | null;
  updatedAt: string;
  minimumHumanBattles: number;
  eligiblePlayers: number;
  milestone: { previousGrams: number; nextGrams: number; progressPercent: number };
  topRewards: Array<{
    entryKey?: string;
    leaderboardRank: number;
    rewardRank: number;
    pseudo: string;
    shareBps: number;
    estimatedGrams: number;
    tiedPlayers?: number;
    occupiedThroughRank?: number;
  }>;
  surpriseReward: {
    shareBps: number;
    estimatedGrams: number;
    eligiblePlayers: number;
    oneChancePerCustomer: boolean;
  };
};

export function ArenaCustomerRewardPot({
  rankingId,
  rewardPool,
  onRewardPoolChange,
  loading,
  unavailable,
  viewerPseudo,
}: {
  rankingId: string;
  rewardPool: ArenaCustomerRewardPool | null;
  onRewardPoolChange: (pool: ArenaCustomerRewardPool) => void;
  loading: boolean;
  unavailable: boolean;
  viewerPseudo?: string;
}) {
  const [diceState, setDiceState] = useState<{
    eligible: boolean;
    viewerRoll: number | null;
  } | null>(null);
  const [diceLoading, setDiceLoading] = useState(false);
  const [diceRolling, setDiceRolling] = useState(false);
  const [diceError, setDiceError] = useState("");
  const viewer = rewardPool?.viewer;
  const viewerEntry = viewer?.rank ? { rank: viewer.rank, wins: viewer.battles ?? 0, losses: 0 } : null;
  const viewerReward = viewer?.estimatedGrams !== null && viewer?.estimatedGrams !== undefined
    ? { rewardRank: viewer.rank, estimatedGrams: viewer.estimatedGrams } : null;
  const viewerBattles = viewer?.battles ?? 0;
  const tastingEligible = rewardPool?.rankingFormulaVersion === ARENA_FORMULA_VERSION;
  const eligibilityCopy = tastingEligible ? `1 fleur achetée avec un avis validé ou ${rewardPool?.minimumHumanBattles ?? 3} rencontres classées minimum` : `${rewardPool?.minimumHumanBattles ?? 3} duels officiels minimum`;
  const viewerEligible = viewer?.eligible ?? Boolean(rewardPool && viewerBattles >= rewardPool.minimumHumanBattles);
  const viewerIsSurpriseEligible = Boolean(rewardPool && viewerEntry && viewerEligible && viewerEntry.rank > 10);
  const [selectedRank, setSelectedRank] = useState(1);
  const titleId = useId();
  const previousPool = useRef(rewardPool?.poolGrams ?? null);
  const [increase, setIncrease] = useState(0);
  const open = rewardPool ? isArenaRewardSeasonOpen(rewardPool) : false;
  const settled = rewardPool?.status === "settled";
  const prizeRules = rewardPool?.formulaVersion === ARENA_CUSTOMER_PRIZE_FORMULA;
  const authenticated = Boolean(viewer || viewerPseudo);
  const jarFillTopInset = 84 - getArenaRewardJarFill(rewardPool?.poolGrams ?? 0) * 0.61;
  const projection = projectArenaCustomerRewardPool(rewardPool?.poolGrams ?? 0);
  const selectedSlot = projection.slots.find((slot) => slot.rewardRank === selectedRank)!;
  const selectedPlayers = rewardPool?.topRewards.filter((reward) => reward.rewardRank <= selectedRank && (reward.occupiedThroughRank ?? reward.rewardRank) >= selectedRank) ?? [];
  const selectedPlayer = selectedPlayers[0];
  const tiedPlayers = selectedPlayer?.tiedPlayers ?? 1;
  const sharedSlots = tiedPlayers > 1 ? projection.slots.filter(slot => slot.rewardRank !== null && slot.rewardRank >= selectedPlayer!.rewardRank && slot.rewardRank <= selectedPlayer!.occupiedThroughRank!) : [selectedSlot];
  const selectedGrams = sharedSlots.reduce((sum, slot) => sum + slot.grams, 0);
  const selectedShareBps = sharedSlots.reduce((sum, slot) => sum + slot.shareBps, 0);
  useEffect(() => {
    const next = rewardPool?.poolGrams ?? null;
    if (next !== null && previousPool.current !== null && next > previousPool.current) setIncrease(next - previousPool.current);
    previousPool.current = next;
    const timer = window.setTimeout(() => setIncrease(0), 2000);
    return () => window.clearTimeout(timer);
  }, [rewardPool?.poolGrams]);
  const weeklyRatePercent = Math.max(1, Math.round((rewardPool?.weeklyDice.rateBps ?? 100) / 100));
  const statusCopy = viewerReward
    ? `Tu occupes la place récompensée #${viewerReward.rewardRank} · estimation ${viewerReward.estimatedGrams} g.`
    : viewerIsSurpriseEligible
      ? "Tu as une chance dans La Fleur Surprise, comme chaque participant éligible hors Top 10."
      : viewer && rewardPool && !viewerEligible && viewer.battles != null
        ? tastingEligible ? `Fais valider un avis sur une fleur achetée ou termine encore ${Math.max(0, rewardPool.minimumHumanBattles - viewerBattles)} rencontre(s) classée(s) pour devenir éligible.` : `${rewardPool.minimumHumanBattles - viewerBattles} duel(s) officiel(s) à terminer pour devenir éligible.`
        : viewerPseudo
          ? "Entre au classement général pour rejoindre la récompense client."
          : "Connecte-toi pour suivre ta place et ton éligibilité.";

  useEffect(() => {
    if (!viewerPseudo || !open) {
      setDiceState(null);
      setDiceLoading(false);
      return;
    }
    const controller = new AbortController();
    setDiceLoading(true);
    setDiceError("");
    void fetch("/api/arena/rewards/dice", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json() as {
          eligible?: boolean;
          viewerRoll?: number | null;
          error?: string;
        };
        if (!response.ok) throw new Error(payload.error || "État du lancer indisponible.");
        setDiceState({ eligible: payload.eligible === true, viewerRoll: payload.viewerRoll ?? null });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setDiceError(error instanceof Error ? error.message : "État du lancer indisponible.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setDiceLoading(false);
      });
    return () => controller.abort();
  }, [viewerPseudo, rewardPool?.weeklyDice.startsOn, open]);

  const rollWeeklyDice = async () => {
    if (!open || diceRolling || diceState?.viewerRoll) return;
    setDiceRolling(true);
    setDiceError("");
    try {
      const response = await fetch("/api/arena/rewards/dice", { method: "POST" });
      const payload = await response.json() as {
        viewerRoll?: number;
        pool?: ArenaCustomerRewardPool;
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error || "Lancer impossible.");
      setDiceState({ eligible: true, viewerRoll: payload.viewerRoll ?? null });
      if (payload.pool) onRewardPoolChange(payload.pool);
    } catch (error) {
      setDiceError(error instanceof Error ? error.message : "Lancer impossible.");
    } finally {
      setDiceRolling(false);
    }
  };

  return (
    <section className={styles.panel} aria-labelledby={titleId}>
      <header className={styles.heading}>
        <div>
        <h2 id={titleId}>Le Pot de la Canopée<span>.</span></h2>
        <span className={styles.season}>{rewardPool ? `Saison ${rewardPool.seasonCode}` : "Récompenses de saison"} · {settled ? "Récompenses attribuées" : open ? "En cours" : rewardPool ? "Lancers fermés" : loading ? "Chargement" : "Compteur indisponible"}</span>
        </div>
        <div className={styles.amount} aria-live="polite"><strong>{loading ? "…" : rewardPool ? formatArenaRewardGrams(rewardPool.poolGrams) : "—"}<small> g</small></strong><span>{settled ? "dotation de saison" : "à partager · estimation"}</span></div>
      </header>
      {unavailable && rewardPool ? <p className={styles.availability} role="status">Dernière estimation disponible : la mise à jour a échoué. Une nouvelle tentative sera faite automatiquement.</p> : null}
      {!rewardPool ? <p className={styles.availability} role="status">{loading ? "Comptage du bocal…" : unavailable ? "Le compteur est momentanément indisponible. Réessaie en actualisant la page." : "Aucune dotation disponible pour le moment."}</p> : null}
      {rewardPool ? <div className={styles.personal} aria-live="polite">
        <div><span className={styles.eyebrow}>Ta place dans la récolte</span><p>{settled ? viewer?.grant ? `Tu as remporté ${viewer.grant.grams} g de fleurs${viewer.grant.kind === "surprise" ? " avec la Fleur Surprise" : " au classement"}. ${prizeRules ? "Commande ton lot pour 0 €, livraison comprise." : "Retrouve ton bon dans le panier."}` : viewer ? "Aucune récompense attribuée à ton compte pour cette saison." : "Les récompenses sont attribuées. Connecte-toi pour consulter ton résultat." : !open ? "Les lancers sont fermés. Les gains restent estimatifs jusqu’à leur attribution." : statusCopy}</p>
          {open && viewerEntry ? <small>Rang #{viewerEntry.rank} · {tastingEligible ? `${viewer?.tastedFlowerCount ?? 0} fleur(s) dégustée(s) · ${viewerBattles} rencontre(s) classée(s)` : `${Math.min(viewerBattles, rewardPool.minimumHumanBattles)}/${rewardPool.minimumHumanBattles} duels requis terminés`}</small> : null}
        </div>
        {settled && viewer?.grant ? prizeRules
          ? <Link href="/arene/lots">Commander mon lot <Gift size={17} aria-hidden="true" /></Link>
          : <button type="button" onClick={() => window.dispatchEvent(new Event("shop:open-cart"))}>Ouvrir mon panier <Gift size={17} aria-hidden="true" /></button>
          : <div className={styles.actions}>
            <Link href={authenticated ? "/arene/placard" : "/compte/connexion?next=%2Farene%3Fvue%3Dclassement"}>{authenticated ? "Jouer pour progresser" : "Me connecter"}<ArrowUpRight size={17} aria-hidden="true" /></Link>
            {authenticated && prizeRules && <Link href="/arene/lots">Mes lots <Gift size={17} aria-hidden="true" /></Link>}
          </div>}
      </div> : null}
      {rewardPool && open ? <div className={styles.diceQuick}>
        <div className={styles.diceAction} aria-live="polite"><span><Dices size={18} aria-hidden="true" /> Dé collectif · taux actuel {weeklyRatePercent} %</span>
          {diceLoading ? <span>Vérification…</span> : diceState?.viewerRoll ? <strong>Ton dé : {diceState.viewerRoll}</strong> : diceState?.eligible ? <button type="button" onClick={() => void rollWeeklyDice()} disabled={diceRolling}><Dices aria-hidden="true" />{diceRolling ? "Le dé roule…" : "Lancer mon dé"}</button> : <Link href={authenticated ? "/arene/placard" : "/compte/connexion?next=%2Farene%3Fvue%3Dclassement"}>{authenticated ? "Créer mon profil Kanab Quest" : "Me connecter pour lancer"}</Link>}
        </div>
        {diceError ? <p role="alert">{diceError}</p> : null}
      </div> : null}
      <details className={styles.rewardDetails}>
        <summary><Gift size={20} aria-hidden="true" /><span>Répartition et fonctionnement<small>Top 10, Fleur Surprise et calcul de la dotation</small></span><ChevronDown size={20} aria-hidden="true" /></summary>
        <div className={styles.overview}>
        <div className={styles.numbers}>
          {rewardPool?.funding ? <ArenaRewardFunding pool={rewardPool} /> : prizeRules ? <p>La dotation réunit un socle de 100 g, les reports de la saison précédente et le bonus des ventes de fleurs Concours.</p>
            : <p><strong>Les ventes remplissent le bocal.</strong> Une part des grammes de fleurs vendus devient une récompense en nature pour les joueurs éligibles.</p>}
          {rewardPool ? <>
            <div className={styles.metrics}>
              <div><strong>{weeklyRatePercent} %</strong><span>des grammes de fleurs {prizeRules ? "Concours " : ""}vendus cette semaine</span></div>
              <div><strong>{formatArenaRewardGrams(rewardPool.currentWeekGrams)} g</strong><span>contribution {open ? "provisoire" : "de la dernière semaine"}</span></div>
              {prizeRules && rewardPool.baseGrams !== undefined && <div><strong>{formatArenaRewardGrams(rewardPool.baseGrams)} g</strong><span>socle de saison</span></div>}
              {prizeRules && rewardPool.carryInGrams !== undefined && <div><strong>{rewardPool.carryPending ? "En attente" : `${formatArenaRewardGrams(rewardPool.carryInGrams)} g`}</strong><span>report de la saison précédente</span></div>}
            </div>
            {prizeRules && rewardPool.reportGrams !== undefined && <p className={styles.note}>{settled ? "Report à la prochaine saison" : "Report estimé à la prochaine saison"} · {formatArenaRewardGrams(rewardPool.reportGrams)} g.</p>}
            {prizeRules && Boolean(rewardPool.unknownSaleLines) && <p className={styles.note}>Des lignes de vente restent à vérifier avant d’entrer dans le bonus.</p>}
            <p className={styles.note}>Prochain palier : {formatArenaRewardGrams(rewardPool.milestone.nextGrams)} g de fleurs dans le bocal.</p>
            <p className={styles.deadline}>{rewardPool.endsAt ? `Clôture : ${new Date(rewardPool.endsAt).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" })} (Paris)` : "La date de clôture sera annoncée ici."}</p>
          </> : null}
          <div className={styles.actions}>
            <a href={`#${rankingId}`}>Revenir au classement <ArrowUpRight size={17} aria-hidden="true" /></a>
          </div>
        </div>
        <div className={styles.jar}>
          <Image src="/contest/mascot/arena-customer-reward-jar-v4-empty.webp" alt="" width={1200} height={800} sizes="(max-width: 700px) 100vw, 40vw" />
          <Image className={styles.fill} src="/contest/mascot/arena-customer-reward-jar-v4-full.webp" alt="" width={1200} height={800} sizes="(max-width: 700px) 100vw, 40vw" style={{ clipPath: `inset(${jarFillTopInset}% 0 0 0)` }} />
          {increase > 0 ? <span key={rewardPool?.poolGrams} className={styles.growth} aria-hidden="true"><Sprout /> +{formatArenaRewardGrams(increase)} g</span> : null}
          <span className={styles.jarLabel}><Sprout size={17} aria-hidden="true" /> Le bocal de la saison</span>
          <span className={styles.jarScale}>Illustration : jusqu’à 1 000 g · le compteur continue au-delà</span>
        </div>
      </div>
      <div className={styles.split}>
        <div><Trophy aria-hidden="true" /><span><strong>90 % pour le Top 10</strong><small>Selon le classement général et l’éligibilité.</small></span></div>
        <div><Gift aria-hidden="true" /><span><strong>10 % pour la Fleur Surprise</strong><small>Un joueur éligible hors Top 10, tiré au sort.</small></span></div>
      </div>
      {rewardPool && !settled ? <section className={styles.explorer} aria-label="Explorer les parts du classement">
        <div className={styles.sectionHeading}><h3>À chaque place, sa part.</h3><span>Choisis un rang</span></div>
        <div className={styles.ranks}>{projection.slots.filter(slot => slot.rewardRank !== null).map(slot => <button key={slot.code} type="button" aria-pressed={selectedRank === slot.rewardRank} onClick={() => setSelectedRank(slot.rewardRank!)}>#{slot.rewardRank}<small>{(slot.shareBps / 100).toLocaleString("fr-FR")} %</small></button>)}</div>
        <div className={styles.rankDetail} aria-live="polite"><Trophy aria-hidden="true" /><div><strong>{tiedPlayers > 1 ? `Places #${selectedPlayer!.rewardRank} à #${Math.min(10, selectedPlayer!.occupiedThroughRank!)} · ${tiedPlayers} ex æquo` : `#${selectedRank} · ${selectedPlayer?.pseudo ?? "Part réservée à un joueur éligible"}`}</strong><p>{(selectedShareBps / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} % du bocal · {tiedPlayers > 1 ? "à partager entre tous les ex æquo" : selectedPlayer ? "selon la position actuelle" : eligibilityCopy}</p>{tiedPlayers > 1 ? <p>{selectedPlayers.slice(0, 5).map(player => `${player.pseudo} : ≈ ${player.estimatedGrams} g`).join(" · ")}{selectedPlayers.length > 5 ? ` · et ${selectedPlayers.length - 5} autres gains estimés` : ""}</p> : null}</div><b>≈ {selectedGrams} g<small>{tiedPlayers > 1 ? "à partager" : "estimation"}</small></b></div>
        <p className={styles.note}>Les parts sont arrondies en grammes entiers. {tastingEligible ? "Les ex æquo, y compris les inéligibles, partagent les places qu’ils occupent, jusqu’à la 10e. Les grammes indivisibles du groupe suivent un ordre stable. " : ""}{prizeRules ? "Les parts vacantes, les fractions et la Fleur Surprise sans candidat s’ajoutent au socle de la saison suivante. " : "La part des joueurs non éligibles reste vacante. "}{rewardPool.surpriseReward.eligiblePlayers ? `Fleur Surprise · ≈ ${rewardPool.surpriseReward.estimatedGrams} g pour un seul des ${rewardPool.surpriseReward.eligiblePlayers} participants éligibles hors Top 10.` : "Aucun candidat à la Fleur Surprise actuellement."}</p>
      </section> : null}
      <div className={styles.details}>
        <h3>Des ventes aux fleurs offertes</h3>
        <ol className={styles.steps}><li><b>1. Les ventes</b>Les grammes de fleurs {prizeRules ? "Concours " : ""}des commandes payées alimentent le calcul, hors cadeaux et annulations.</li><li><b>2. Le bocal</b>Le taux collectif de chaque semaine transforme une part de ce volume en dotation.</li><li><b>3. Le classement</b>{eligibilityCopy}. Le classement général détermine les parts du Top 10.</li><li><b>4. Ton lot</b>{prizeRules ? "Après attribution, une commande de remise pour le lot seul coûte 0 €, port et traitement compris." : "Après attribution, un bon en grammes de fleurs apparaît dans tes récompenses, à utiliser dans le panier."}</li></ol>
        {rewardPool ? <p className={styles.formula}><strong>{formatArenaRewardGrams(rewardPool.weeklyDice.eligibleFlowerGrams)} g vendus × {weeklyRatePercent} % = {formatArenaRewardGrams(rewardPool.currentWeekGrams)} g</strong><span>Contribution de la semaine. Le taux peut monter ou descendre jusqu’à sa finalisation. Le bocal cumule les contributions des semaines et les ajustements éventuels.</span></p> : null}
        {prizeRules ? <ul className={styles.steps}>
          <li><b>Don à la ferme</b>Soutien facultatif sans points ni crédit de jeu.</li>
          <li><b>Commande admissible</b>Le montant des produits peut créditer la caisse du jeu. Le solde seul ne donne aucun point.</li>
          <li><b>Dégustation</b>Un avis validé donne 100 points par fleur distincte achetée et évaluée dans la saison.</li>
        </ul> : <p className={styles.note}>Le calcul repose sur le poids des fleurs vendues. Les récompenses sont remises en fleurs. Le bon cadeau s’utilise dans une commande.</p>}
      </div>
      {rewardPool && open ? <details className={styles.dice}>
        <summary><Dices aria-hidden="true" /><span>Le dé collectif de la semaine<small>Un lancer par joueur · taux actuel {weeklyRatePercent} %</small></span><ChevronDown aria-hidden="true" /></summary>
        <div className={styles.diceBody}>
          <p>La moyenne arrondie des lancers fixe la part des grammes vendus ajoutée au bocal cette semaine.</p>
          <div className={styles.diceRates}>{ARENA_CUSTOMER_REWARD_DICE_RATES.map(rate => <span key={rate.rateBps} data-active={rate.rateBps === rewardPool.weeklyDice.rateBps || undefined}><small>Dé {rate.diceResult}</small><b>{rate.ratePercent} %</b></span>)}</div>
          <p>Moyenne : {rewardPool.weeklyDice.average?.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) ?? "—"}/6 · {rewardPool.weeklyDice.rollCount} lancers</p>
        </div>
      </details> : null}
      </details>
      <Link className="underline" href="/reglement-jeu-promo#pot-de-la-canopee">Règlement du Pot de la Canopée</Link>
    </section>
  );
}
