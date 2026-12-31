"use client";

import { usesKqFarmObservation } from "@/lib/kq-farm-stage-assessment";

import { KqGameLoading } from "./KqGameLoading";
import { projectKqDryerAir, type KqDryerAirSnapshot } from "@/lib/kq-dryer-airflow";
import { getKqInstalledDryingMethods, KQ_DRYING_METHODS, kqSoloDryingTransferReadyAt, type KqDryingMethod } from "@/lib/kq-drying-method";
import { KqFlowerTcgCard as FlowerTcgCard, KqGameDie as GameDie, KqSupportCardView as SupportCard, KqCardArtwork as CardArtwork, KQ_FLOWER_STAT_LABELS as FLOWER_STAT_LABELS, KQ_SUPPORT_CATEGORY_LABELS as CATEGORY_LABELS } from "./KqGameCards";
import { KqCardEffectGuide as CardEffectGuide, KqCardRoleLegend } from "./KqCardEffectGuide";
import { KQ_SITUATION_TAG_LABELS, KQ_CARD_RARITY_LABELS, getKqCardRarityLabel } from "@/lib/kanab-quest-card-guide";
import { AppDialog } from "@/components/ui/AppDialog";
import { navigateAfterOverlays } from "@/lib/overlay-history";
import { createClientRequestKey } from "@/lib/client-request-key";
import { useGameViewport } from "@/hooks/useGameViewport";
import { getKqProductionUnits } from "@/lib/kanab-quest-production";
import { KqEnergyPanel, type KqSowingBudget } from "./KqEnergyPanel";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { KqBuddieCarousel } from "./KqBuddieCarousel";
import { KqCultureLoading } from "./KqCultureLoading";
import { KqCultureOverview, getKqCultureOverviewCount } from "./KqCultureOverview";
import { KqCultureZoneWater } from "./KqCultureZoneWater";
import { KqCultureBuddies, hasKqFreePreparationZone } from "./KqCultureBuddies";
import { getKqBuddieSelectionContext, KqBuddieCultivationStats } from "./KqBuddieCultivationStats";
import { farmBilanHistory, hasRecoveredFarmBilan } from "./kq-farm-bilan-history";
import { KqCultureTimeline, formatKqCultureRealDelay, getKqCultureEventLabel, getKqCultureScene, getKqDiceWaiting, getKqNextConfirmedCultureEvent } from "./KqCultureTimeline";
import { hasReadKqDiceResult, KQ_DICE_RESULTS_READ_PREFIX, saveReadKqDiceResult } from "./kq-dice-result-read";
import { getKqCultivationClock } from "@/lib/kanab-quest-buddie-cultivation";
import { formatKqFarmDate, getKqFarmDate } from "@/lib/kanab-quest-farm-calendar";
import { KQ_PLAYER_DAILY_HOURS } from "@/lib/kanab-quest-player-work";
import { measureKqGameMilestone } from "@/lib/kq-first-session-measurement";
import { KqCultureRunHeader, KqCultureRunStats } from "./KqCultureRunHeader";
import type { KqBuddieAssignmentSnapshot } from "@/lib/kanab-quest-buddie-assignment";
import { getKqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import { getKqBuddieRotationMessage, getKqBuddieRotationRemaining, KQ_BUDDIE_ROTATION_REQUIRED, recordKqBuddieUse, type KqBuddieRotation } from "@/lib/kanab-quest-buddie-rotation";
import { KqInventoryCarousel } from "./KqInventoryCarousel";
import { KqCardCarousel } from "./KqCardCarousel";
import { KqDeckPreparation } from "./KqDeckPreparation";
import { KqSupportRecovery } from "./KqSupportRecovery";
import { getKqPreparationStartingXp } from "@/lib/kanab-quest-deck-preparation";
import { getKqVerifiedPreparationHeritages, reconcileKqPreparationSelection, type KqPreparationSelection } from "@/lib/kanab-quest-preparation-selection";
import { CHANVRIER_STRENGTHS, type ChanvrierStrength } from "@/lib/arena-chanvrier";
import { KqHeritageCarousel } from "./KqHeritageCarousel";
import { KqSeasonBoard } from "./KqSeasonBoard";
import { KqBattleHistory } from "./KqBattleHistory";
import { KqChapterHeading } from "./KqChapterHeading";
import { getKqJuryTarget } from "@/lib/kanab-quest-jury-target";
import { getKqJuryReadiness, getKqTrimHref, getKqTrimPresentation } from "@/lib/kanab-quest-jury-readiness";
import { KqRevenge } from "./KqRevenge";
import { KqBattleVerdictDialog } from "./KqBattleVerdictDialog";
import { KqCulturePreparation } from "./KqCulturePreparation";
import { KqLivingBedControls } from "./KqLivingBedControls";
import { getKqSowingSoilStatus } from "@/lib/kq-medium-recipes";
import { KQ_WOOD_BED_CODE } from "@/lib/kq-wood-bed";
import { KqWarehouseLaunchSupplies } from "./KqWarehouseLaunchSupplies";
import { WarehouseRunSupplies } from "./KqWarehouseSupplies";
import { KqCultureCarousel, type KqCulturePanelId } from "./KqCultureCarousel";
import { KqCultureContract } from "./KqCultureContract";
import { KqHarvestMoment } from "./KqHarvestMoment";
import { KqBedFlowerContribution } from "./KqBedFlowerContribution";
import { getKqHarvestMoment } from "@/lib/kanab-quest-harvest-moment";
import { getKqHarvestRestart } from "@/lib/kq-harvest-restart";
import { KqProgressMeter } from "./KqVisuals";
import { KqHelpDashboard, KqHelpGrid, KqHelpNote, KqHelpSteps } from "./KqHelpDashboard";
import { KqHarvestTierProgress } from "./KqHarvestTierProgress";
import { KqCardChoiceDialog } from "./KqCardChoiceDialog";
import { KqCardRecoveryNotice } from "./KqCardRecoveryNotice";
import { KqHandAdjustment } from "./KqHandAdjustment";
import { readKqCardRecovery, verifyKqCardPlayResult, type KqCardAttempt } from "@/lib/kanab-quest-card-recovery";
import { getKqCardPlayPreview } from "@/lib/kanab-quest-card-preview";
import { KQ_HARVEST_TIERS_LEGACY, KQ_HARVEST_TIERS_V2, KQ_LEGENDARY_REQUIREMENTS } from "@/lib/kanab-quest-harvest-tiers";
import { KQ_ENERGY_MODES, type KqEnergyMode, type KqEnergyQuote } from "@/lib/kanab-quest-energy";

import Image from "next/image";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import Link from "@/components/navigation/NavigationLink";
import { ArrowRight, Banknote, CalendarDays, Check, ChevronDown, CircleHelp, Dices, Droplets, Flame, HeartPulse, Layers3, Leaf, RotateCcw, Scale, ShoppingBag, Sparkles, Sprout, Star, Swords, Target, Trophy, X, Zap } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { playKqDiceAnimation } from "@/lib/kanab-quest-dice-animation";
import {
  advanceKqStage,
  activateKqHeritage,
  canActivateKqHeritage,
  canRedrawKqHand,
  canSwapKqHeritageHandCard,
  getKqHandCodes,
  getKqEffectNoticeKind,
  getKqHarvestBreakdown,
  getKqHarvestTier,
  getKqStateHeritage,
  getKqRunProjection,
  getKqStageTarget,
  getKqUnrescuedZeroSuccessStageCount,
  hasKqFirstCultureRescue,
  KQ_LIVING_SOIL,
  getKqCultureSystemSituationStatus,
  getKqSituation,
  doesKqCardMatchSituation,
  isKqCultureDead,
  KQ_BUDDIES,
  KQ_CARDS,
  KQ_ACTIVE_CARDS,
  KQ_HAND_SIZE,
  KQ_COLLECTIONS,
  KQ_STAGES,
  getKqStageDisplayName,
  playKqCard,
  previewKqResolution,
  redrawKqHand,
  resolveKqStage,
  rollKqDice,
  startKqGame,
  swapKqHeritageHandCard,
  type KqGameState,
  type KqSupportCard,
} from "@/lib/kanab-quest-game";
import { createKqFlower, createKqOpponent, getKqJuryProgram, lockKqBattle, resolveKqBattle, type KqBattle } from "@/lib/kanab-quest-battle";
import { KqCultureCarePanel } from "./KqCultureCarePanel";
import { getKqCultureFollowup, getKqCultureHealthGauge, getKqCultureVisibleClue } from "@/lib/kanab-quest-culture-followup";
import { KqCultureRoom } from "./KqCultureRoom";
import type { KqCareSector } from "@/lib/kanab-quest-care-spatial";
import { KqCultureRunPicker } from "./KqCultureRunPicker";
import { KqCannabinoidReport } from "./KqCannabinoidReport";
import { addKqBoosterToInventory, applyKqArenaStreakReward, openKqSupportBooster } from "@/lib/kanab-quest-booster";
import { claimKqChallenges, evaluateKqChallenges, getKqChallengeProgress, getKqDailyChallenges, getKqGameChallengeDate } from "@/lib/kanab-quest-challenges";
import type { KqMissionCode, KqMissionDestination } from "@/lib/kanab-quest-missions";
import { buildKqCollectionDeck, buildKqRecommendedDeck, getKqCardChallengeFit, getKqDeckCoverage, getKqOpeningHandChance, sanitizeKqDeckSelection, summarizeKqCardEconomy } from "@/lib/kanab-quest-economy";
import { applyKqBattleToRanking, createKqRankProfile, getKqLocalLeaderboard, getKqMatchmaking, type KqRankProfile } from "@/lib/kanab-quest-ranking";
import { createLocalKqRepository, type KqBurnReceipt, type KqFavoriteDeck, type KqRepository } from "@/lib/kanab-quest-repository";
import { KQ_HERITAGE_CARDS, type KqHeritageCard } from "@/lib/kanab-quest-heritage";
import { getKqCardArtwork } from "@/lib/kanab-quest-artwork";
import { getBuddieArtwork } from "@/lib/buddie-artwork";
import { getKqSituationArtwork } from "@/lib/kanab-quest-situation-artwork";
import { getKqOutcomeArtwork, KQ_OUTCOME_LABELS } from "@/lib/kanab-quest-outcome-artwork";
import { getKqFeedbackTone } from "@/lib/kanab-quest-feedback";
import { calculateKqPlacardScore } from "@/lib/kanab-quest-reputation";
import {
  getKqJuryScoreFromRounds,
  getKqPinnedRouteFlowerPreview,
  getKqPinnedRouteVerdictStatus,
  KQ_MARKET_ROUTES,
  type KqMarketRouteCode,
} from "@/lib/kanab-quest-market";
import { applyKqRemoteAction, createKqScopedRequest, enqueueKqRemoteRandomBattle, finalizeKqRemoteBattle, finalizeKqRemoteBotBattle, getKqRemoteActiveRun, getKqRemoteBattles, getKqRemoteFlowers, leaveKqRemoteRandomBattleQueue, playKqRemoteCard, pollKqRemoteRandomBattleQueue, startKqRemoteRun, swapKqRemoteHeritageCard, type KqApiBurnReceipt, type KqApiScope, type KqOfficialBattle, type KqOfficialFlower } from "@/lib/kanab-quest-api";
import { KqCultureWorkStatus, useKqCultureWorkQuote } from "./KqCultureWorkStatus";
import { startArenaVisiblePolling } from "@/lib/arena-visible-polling";
import { canReuseKqBootstrapProgress } from "@/lib/kanab-quest-bootstrap-policy";
import { formatKqQueueWait } from "@/lib/kanab-quest-random-queue";
import { getKqRemainingDailyChallengePoints, KQ_REWARD_BALANCE } from "@/lib/kanab-quest-reward-balance";
import { KqPhysicsDice, type KqDiceMotionPhase, type KqDiceTableStatus, type KqPhysicsDiceHandle } from "./KqPhysicsDice";
import { assistKqPlayableLesson, type KqPlayableLessonPort } from "@/lib/kanab-quest-playable-lesson";
import { getKqPlayerCardChoices, getKqPlayerCardPermission } from "@/lib/kanab-quest-player-feedback";
import { getKqCareAvailabilityScope, type KqCareAvailabilityNotice } from "@/lib/kanab-quest-care-reserve";
import { KqActionBadge } from "./KqActionBadge";
import { getKqPressureHint, getKqTurnPreview } from "@/lib/kanab-quest-turn-preview";
import { KqTurnPreview } from "./KqTurnPreview";
import { KqCultureRecap, KqJuryRecap } from "./KqPersonalRecap";
import { KqSimulationAlerts, KqSimulationJournal } from "./KqSimulationJournal";
import { KqLotLeague } from "./KqLotLeague";
import { clearKqZoneStartRequestKey, getKqClientRunZoneId, getKqZoneStartRequestKey, KQ_CAMPAIGN_START_SCOPE, selectKqClientRun, type KqClientRunSelection } from "@/lib/kanab-quest-client-run-selection";
import { getKqCampaignMemberState, getKqCampaignParticipants, getKqCampaignTotals } from "@/lib/kanab-quest-campaign";
import { KqCampaignSummary } from "./KqCampaignSummary";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import { isKqWarehouseState, isKqWarehouseZoneOperational, type KqWarehouseZone } from "@/lib/kanab-quest-warehouse";
import { isKqProductionReservation } from "@/lib/kanab-quest-production-reservation";
import styles from "./KanabQuestDicePrototype.module.css";

const LOCAL_COLLECTION_CODES = KQ_ACTIVE_CARDS.map((card) => card.code);
const DEFAULT_LOCAL_INVENTORY = Object.fromEntries(KQ_ACTIVE_CARDS.map((card) => [card.code, 3]));

function keepDiceInView(surface: HTMLElement, tray: HTMLElement, until: AbortSignal) {
  const board = tray.closest<HTMLElement>("[data-culture-decision]");
  if (!board) return;
  board.focus({ preventScroll: true });
  const bounds = tray.getBoundingClientRect();
  if (bounds.top < parseFloat(getComputedStyle(board).scrollMarginTop) || bounds.bottom > window.innerHeight) {
    board.scrollIntoView({ block: "start", behavior: "instant" });
  }
  const top = tray.getBoundingClientRect().top;
  const input = new AbortController();
  // The work receipt and the room above the tray can resize independently
  // when the server confirms the turn. Keep that reflow out of the throw.
  const observer = new ResizeObserver(() => {
    const shift = tray.getBoundingClientRect().top - top;
    if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: "instant" });
  });
  observer.observe(surface);
  function release() {
    observer.disconnect();
    input.abort();
  }
  for (const event of ["wheel", "pointerdown", "touchmove", "keydown", "resize"]) {
    window.addEventListener(event, release, { passive: true, signal: input.signal });
  }
  until.addEventListener("abort", release, { once: true, signal: input.signal });
}
const isVerifiedInventory = (value: unknown): value is Record<string, number> => Boolean(value) && typeof value === "object"
  && !Array.isArray(value) && Object.values(value as Record<string, unknown>).every(count => Number.isSafeInteger(count) && Number(count) >= 0);
const HarvestReward = dynamic(() => import("./KqHarvestReward").then(module => module.KqHarvestReward), { ssr: false });
const FirstDecision = dynamic(() => import("./KqFirstDecision").then(module => module.KqFirstDecision), { ssr: false });
const RecoveryTrial = dynamic(() => import("./KqFirstCultureTrial").then(module => module.KqFirstCultureTrial), { ssr: false });
type RemoteCollectionStatus = {
  loading: boolean;
  error: string;
  ownerFound: boolean;
  collectionActive: boolean;
  totalCopies: number;
  cardCount: number;
  cultureTokenBalance: number;
};
type OfficialRankProgress = {
  seasonCode: string;
  rank: number | null;
  placardScore: number;
  rating: number;
  seasonPoints: number;
  reputation: number;
  businessScore: number;
  wins: number;
  losses: number;
  streak: number;
  leaderboardGeneratedAt?: string | null;
  arenaExperience: number;
  claimedChallengeCodes: string[];
};
type OfficialLeaderboardEntry = {
  rank: number;
  pseudo: string;
  placardScore: number;
  rating: number;
  seasonPoints: number;
  reputation: number;
  businessScore?: number | null;
  wins: number;
  losses: number;
  streak: number;
};
type BotBattleResult = {
  battleId: string;
  playerFlowerId: string;
  winner: "player" | "opponent";
  burnedAt: string;
  experienceAwarded: number;
  todayCount: number;
  dailyLimit: number;
  opponentName: string;
  varietyName: string;
  rounds: KqOfficialBattle["rounds"];
  challengePoints: number;
  completedChallenges: Array<{ code: string; title: string; points: number }>;
  rewardCard: null | {
    code: string;
    name: string;
    rarity: string;
    description: string;
    imageUrl: string;
  };
};
type OfficialBattleResult = {
  battleId: string;
  playerFlowerId?: string;
  winner: "player" | "opponent";
  burnedAt: string;
  experienceAwarded: number;
  rounds: KqOfficialBattle["rounds"];
  playerVariety: string;
  opponentVariety: string;
  challengePoints: number;
  completedChallengeTitles: string[];
  pvpBoosterGranted: boolean;
  pvpBoosterCardCount: number;
  rankProfile: null | {
    rating: number;
    seasonPoints: number;
    wins: number;
    losses: number;
    streak: number;
  };
};
type PlayerSessionPayload = {
  cutoverAt?: string | null;
  serverNow?: string;
  businessStartedAt?: string | null;
  buddieRotation?: KqBuddieRotation | null;
  warnings?: string[];
  activeRun?: Awaited<ReturnType<typeof getKqRemoteActiveRun>>["activeRun"];
  activeRuns?: NonNullable<Awaited<ReturnType<typeof getKqRemoteActiveRun>>["activeRun"]>[];
  flowers?: KqOfficialFlower[];
  battles?: KqOfficialBattle[];
  progress?: OfficialRankProgress | null;
};
type KqRoutePlan = { route: KqMarketRouteCode; equipmentCode: string };
type RemoteHeritageCard = KqHeritageCard & {
  isActive: boolean;
  ownedCopies: number;
  producerNames: string[];
};

const PEST_LABELS = { aphids: "Pucerons", mites: "Acariens", thrips: "Thrips" } as const;
const SITUATION_TAG_LABELS = KQ_SITUATION_TAG_LABELS;
const INCIDENT_LABELS = {
  "electricity-bill": "Incident · Trésorerie",
  "ddtm-inspection": "Incident · Contrôle",
  "crop-theft": "Incident · Sécurité",
} as const;
const COVERAGE_LABELS = { roots: "Racines", water: "Eau", climate: "Climat", pest: "Ravageurs", flower: "Floraison", drying: "Séchage" } as const;
function PinnedRouteFlowerTarget({
  route,
  stats,
}: {
  route: KqMarketRouteCode | null;
  stats: Record<string, number>;
}) {
  const preview = getKqPinnedRouteFlowerPreview({ route, stats });
  if (!preview) return null;
  return (
    <div className={styles.flowerRouteTarget} data-ready={preview.likelyReady || undefined}>
      <Target aria-hidden="true" />
      <span>
        <small>Filière épinglée · estimation pré-jury</small>
        <strong>{preview.name} · seuil {preview.minimumJuryScore.toFixed(1)}/10</strong>
        <em>{preview.likelyReady
          ? `Profil estimé ${preview.estimatedJuryScore.toFixed(1)}/10 · seuil atteint avant verdict`
          : `Profil estimé ${preview.estimatedJuryScore.toFixed(1)}/10 · encore +${preview.qualityGap.toFixed(1)}`}</em>
      </span>
    </div>
  );
}

function VerdictMarketTarget({
  route,
  rounds,
}: {
  route: KqMarketRouteCode | null;
  rounds: Array<{ playerScore: number; opponentScore: number }>;
}) {
  const juryScore = getKqJuryScoreFromRounds(rounds, "player");
  const routeStatus = getKqPinnedRouteVerdictStatus({ route, rounds });
  return (
    <section className={styles.verdictMarketTarget} data-qualified={routeStatus?.qualified || undefined} aria-label="Résultat commercial du jury">
      <Banknote aria-hidden="true" />
      <span>
        <small>Note du jury</small>
        <strong>{juryScore.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}/10</strong>
        <b>{routeStatus
          ? routeStatus.qualified
            ? `${routeStatus.name} · seuil qualité atteint`
            : `${routeStatus.name} · seuil non atteint au jury`
          : "Ta récolte continue au comptoir"}</b>
        <em>L’affinage déjà accompli est conservé. Le verdict ouvre les débouchés de ton lot.</em>
        <em>Le comptoir confirme le stock, les contenants et les offres.</em>
      </span>
    </section>
  );
}

const STAGE_ILLUSTRATIONS: Record<(typeof KQ_STAGES)[number], { src: string; alt: string }> = {
  Germination: {
    src: "/app/kanab-quest/stages/sylvain-germination-v1.webp",
    alt: "Loïc place une graine germée dans son support de culture",
  },
  Enracinement: {
    src: "/app/kanab-quest/stages/sylvain-enracinement-v1.webp",
    alt: "Loïc transplante un jeune plant aux racines développées",
  },
  Croissance: {
    src: "/app/kanab-quest/stages/sylvain-croissance-v1.webp",
    alt: "Loïc guide les branches du plant pendant sa croissance",
  },
  Floraison: {
    src: "/app/kanab-quest/stages/sylvain-floraison-v1.webp",
    alt: "Loïc inspecte la floraison et règle la ventilation",
  },
  Récolte: {
    src: "/app/kanab-quest/stages/sylvain-recolte-v1.webp",
    alt: "Loïc récolte soigneusement les fleurs arrivées à maturité",
  },
  "Séchage & affinage": {
    src: "/app/kanab-quest/stages/sylvain-sechage-affinage-v1.webp",
    alt: "Loïc contrôle le séchage de sa récolte avant le jury",
  },
};
const formatKqDate = (value: string | null | undefined) => value ? new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
}).format(new Date(value)) : "date inconnue";
const toLocalReceipt = (receipt: KqApiBurnReceipt, runSeed: number): KqBurnReceipt => ({
  id: receipt.id, cardCode: receipt.cardCode, runSeed, stageIndex: receipt.stageIndex,
  useKind: receipt.useKind, burnedAt: receipt.burnedAt,
});

function HarvestYieldBreakdown({ state }: { state: KqGameState }) {
  const breakdown = getKqHarvestBreakdown(state);
  const tents = breakdown.tentHarvests ?? [];
  const tentCount = getKqProductionUnits(state.equipment?.productionUnits);
  const grams = (value: number) => `${value.toLocaleString("fr-FR")} g`;
  const isComplete = state.phase === "complete";
  return (
    <section className={styles.tentHarvestBreakdown} aria-label="Détail de la récolte">
      <h3>{state.warehouse ? `Récolte des ${state.warehouse.activeAreaM2} m² cultivés` : tentCount > 1 ? `${tentCount} tentes · récoltes additionnées` : "Récolte de la tente"}</h3>
      {breakdown.tentHarvests === null && !breakdown.reconciledRoom ? <p>Le total enregistré est conservé. Le détail des pertes est indisponible.</p> : <>
        {tents.length > 1 ? <ul className={styles.tentHarvestList}>
          {tents.map(tent => <li key={tent.tentNumber}>
            <span><b>Tente {tent.tentNumber}</b><small>{tent.quantityPercent > 0 ? `Matériel : +${tent.quantityPercent.toLocaleString("fr-FR")} % de quantité` : "Matériel : quantité de base"}</small></span>
            <span><strong>{grams(tent.finalHarvestGrams)}</strong>{breakdown.harvestLossPercent > 0 ? <small>{grams(tent.grossHarvestGrams)} avant pertes</small> : null}</span>
          </li>)}
        </ul> : null}
        <div className={styles.yieldEquation}>
          <span><small>Total avant pertes</small><strong>{grams(breakdown.grossHarvestGrams)}</strong></span>
          <span data-loss={breakdown.harvestLossPercent > 0 || undefined}><small>Pertes{breakdown.harvestLossPercent > 0 ? ` · −${breakdown.harvestLossPercent} %` : ""}</small><strong>{breakdown.lostHarvestGrams > 0 ? `−${grams(breakdown.lostHarvestGrams)}` : "Aucune"}</strong></span>
          {!!breakdown.cultivationAdjustmentGrams && <span><small>Variété</small><strong>{breakdown.cultivationAdjustmentGrams > 0 ? "+" : ""}{grams(breakdown.cultivationAdjustmentGrams)}</strong></span>}
          {!!breakdown.dryingLossGrams && <span><small>Perte au séchage</small><strong>−{grams(breakdown.dryingLossGrams)}</strong></span>}
          {state.energy && breakdown.energyAdjustmentGrams !== 0 ? <span><small>Mode {KQ_ENERGY_MODES[state.energy.mode].name}</small><strong>{breakdown.energyAdjustmentGrams > 0 ? "+" : ""}{grams(breakdown.energyAdjustmentGrams)}</strong></span> : null}
        </div>
      </>}
      {state.roomHarvestReceipt && state.warehouse && state.roomHarvestReceipt.potentialGrams < state.warehouse.estimatedHarvestGrams &&
        <p>Potentiel de la pièce ramené de {grams(state.warehouse.estimatedHarvestGrams)} à {grams(state.roomHarvestReceipt.potentialGrams)} avant le calcul du lot.
          {state.roomHarvestReceipt.missingLightingPercent !== undefined && <> Éclairage indisponible pendant {state.roomHarvestReceipt.missingLightingPercent < .1 ? "moins de 0,1" : state.roomHarvestReceipt.missingLightingPercent.toLocaleString("fr-FR")} % du temps prévu.</>}</p>}
      {!!breakdown.nutritionLossPercent&&<p data-harvest-nutrition-loss>Carence confirmée · perte de {breakdown.nutritionLossPercent.toLocaleString("fr-FR",{maximumFractionDigits:1})} point{breakdown.nutritionLossPercent>=2?"s":""} de rendement, déjà incluse dans le total.
        {state.cultureCycle?.rootHarvestVersion===2&&" Elle dépend des quantités manquantes aux bilans, dans la limite de 4 points."}</p>}
      <p className={styles.tentHarvestTotal}><span>{isComplete ? "Total récolté" : "Total estimé"}{breakdown.harvestLossPercent > 0 ? " après pertes" : ""}</span><strong>{grams(breakdown.finalHarvestGrams)}</strong></p>
      {tentCount > 1 ? <p>Chaque tente contribue selon son propre matériel ; une tente de départ produit moins qu’une tente améliorée.</p> : null}
    </section>
  );
}

function HarvestScoreSheet({ state, simulationOnly }: { state: KqGameState; simulationOnly?:boolean }) {
  const breakdown = getKqHarvestBreakdown(state);
  const signed = (value: number) => `${value > 0 ? "+" : ""}${value.toLocaleString("fr-FR",{maximumFractionDigits:2})}`;
  const zone = state.warehouse?.version === 2 ? getKqZoneIdentity(state.warehouse.sourceState, state.warehouse.zoneId) : null;
  const finalIncidentImpact = state.phase === "complete" ? state.incidentView?.impact : undefined;
  const lostQuality = finalIncidentImpact && state.incidentHarvestQualityBase !== undefined
    ? Math.max(0, state.incidentHarvestQualityBase - breakdown.finalQuality) : 0;
  const permanentDamage = !!finalIncidentImpact && (finalIncidentImpact.yieldLoss > 0 || lostQuality > 0 || finalIncidentImpact.cbdLoss > 0 || finalIncidentImpact.terpeneLoss > 0);
  const recentIncidents = state.phase === "complete" ? state.incidentView?.recent : undefined;
  const lastCareHelped = recentIncidents?.some(entry => entry.status === "effective");
  const lastCareContained = recentIncidents?.some(entry => entry.status === "contained");
  return (
    <section className={styles.harvestScoreSheet} aria-label="Bulletin de la récolte">
      <header><span><Trophy aria-hidden="true" /><strong>Détail de la qualité de culture</strong></span><p>Des points de culture, distincts de la future note du jury sur 10.</p></header>
      {state.campaign ? <p className={styles.harvestNote} data-harvest-score-scope>Calcul pour {state.varietyName}{zone ? ` · ${zone.label}` : ""}. Les quantités et qualités des autres variétés figurent dans « Tes récoltes ».</p> : null}
      <div className={styles.qualityEquation} aria-label={`${breakdown.stageQuality} points de culture plus ${breakdown.equipmentQualityBonus} points de matériel donnent ${breakdown.finalQuality} points de qualité`}>
        <article><small>{state.warehouse ? "Culture et pièce après ajustements" : lostQuality > 0 ? "Étapes après dégâts" : `Résultats des ${state.history.length} étapes`}</small><strong>{signed(breakdown.stageQuality)} pts</strong></article><b>+</b>
        <article><small>Matériel durable</small><strong>{signed(breakdown.equipmentQualityBonus)} pts</strong></article><b>=</b>
        <article data-final><small>Qualité de culture</small><strong>{breakdown.finalQuality} pts</strong></article>
      </div>
      {state.plantReceipt && !state.cultureDead && <p className={styles.harvestNote} data-plant-receipt>
        <strong>Conduite de la plante.</strong> Masse florale simulée {state.plantReceipt.mass.toLocaleString("fr-FR")} contre {state.plantReceipt.controlMass.toLocaleString("fr-FR")} unités sans intervention.
        {" "}Homogénéité {Math.round(100*state.plantReceipt.uniformity)} %, qualité florale {Math.round(100*state.plantReceipt.quality)} %.
        {" "}Effets déjà inclus dans le calcul du lot, dans les limites de la pièce et du score minimal de zéro.
        {" "}Rendement {signed(state.plantReceipt.yieldPercent)} %, qualité de culture {signed(state.plantReceipt.qualityPoints)} pts.
      </p>}
      {!!state.roomHarvestReceipt?.missingQualityPoints && <p className={styles.harvestNote}>Service de la pièce réduit pendant la culture. {state.roomHarvestReceipt.missingQualityPoints} points de bonus en moins, déjà pris en compte.</p>}
      {permanentDamage && <p className={styles.harvestNote} data-harvest-incident-impact>
        <strong>Dégâts de culture conservés.</strong>
        {lostQuality > 0 ? ` −${lostQuality} pt${lostQuality > 1 ? "s" : ""} de qualité, déjà déduit${lostQuality > 1 ? "s" : ""} ci-dessus.` : ""}
        {finalIncidentImpact.yieldLoss > 0 ? " La baisse de rendement est déjà incluse dans les pertes du lot." : ""}
        {finalIncidentImpact.terpeneLoss > 0 ? " Le relevé de terpènes tient compte des dégâts." : ""}
        {finalIncidentImpact.cbdLoss > 0 ? " Le potentiel CBD a également été touché." : ""}
      </p>}
      {lastCareHelped || lastCareContained ? <p className={styles.harvestNote} data-harvest-incident-care>
        {lastCareHelped ? "Un soin récent a amélioré le suivi du lot. " : ""}
        {lastCareContained ? "Une mesure de protection récente a aussi été enregistrée. " : ""}
        Les pertes définitives ne sont pas récupérées.
      </p> : null}
      <HarvestYieldBreakdown state={state} />
      {!simulationOnly&&<ol className={styles.harvestStageLedger}>
        {state.history.map((entry, index) => <li key={`${entry.stage}-${index}`} data-outcome={entry.expired ? undefined : entry.outcome}><b>{index + 1}</b><span><strong>{recordedStageLabel(state, index)}</strong>{!entry.expired && <small>{entry.situation}{entry.dice && <> · Ancien lancer : {entry.dice.join("-")}</>}</small>}</span><em>{entry.expired ? "Fenêtre passée" : KQ_OUTCOME_LABELS[entry.outcome]}</em>{!entry.expired && <mark data-negative={(entry.qualityDelta ?? 0) < 0 || undefined}>{entry.qualityDelta === undefined ? "Ancien reçu" : `${signed(entry.qualityDelta)} qualité · +${entry.xpGain ?? 0} XP`}</mark>}</li>)}
      </ol>}
    </section>
  );
}

function recordedStageLabel(state: KqGameState, index: number) {
  const event = state.cultureCycle?.events[index];
  return event ? getKqCultureEventLabel(event.kind) : getKqStageDisplayName(state.history[index].stage);
}

type KqDiceProps = {
  apiScope?: KqApiScope;
  showAdminOperations?: boolean;
  showPackLab?: boolean;
  viewMode?: "full" | "game" | "arena";
  onOpenArena?: () => void;
  onOpenGame?: () => void;
  onOpenMarket?: (flowerId?: string) => void;
  onOpenMissionDestination?: (destination: KqMissionDestination, code?: KqMissionCode) => void;
  onOpenStorage?: (flowerId?: string) => void;
  onOpenDrying?: (flowerId?: string) => void;
  onOpenTrim?: (flowerId: string) => void;
  onOpenRun?: (selection: KqClientRunSelection) => void;
  onOpenPilotage?: (selection: KqClientRunSelection) => void;
  onOpenWarehouse?: (zoneId?: string) => void;
  onOpenCultureStation?: (station: "irrigation" | "equipment" | "postHarvest", zoneId?: string) => void;
  onOpenBuddiePacks?: () => void;
  showWarehouseNavigation?: boolean;
  inWarehouseZone?: boolean;
  onZoneActionBusy?: (busy: boolean) => void;
  onOpenZoneHealth?: () => void;
  healthInBed?: boolean;
  initialFlowerId?: string;
  initialZoneId?: string;
  initialRunId?: string;
  initialCampaign?: boolean;
  chooseVariety?: boolean;
  focusCare?: boolean;
  focusCycle?: boolean;
  cultureSection?: "active" | "prepare";
  focusedRunId?: string;
  focusedAction?: "culture" | "pilotage";
  onCultureSection?: (section: "active" | "prepare") => void;
  tutorial?: KqPlayableLessonPort;
  isolatedStorage?: { persistent: Pick<Storage, "getItem" | "setItem" | "removeItem">; session: Pick<Storage, "getItem" | "setItem" | "removeItem"> };
  onPreparationChange?: (preparation: KqPreparationSelection) => void;
  onPreparationConsumed?: () => void;
  initialPreparation?: KqPreparationSelection;
};

function subscribeToReadDiceResults(notify: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key?.startsWith(KQ_DICE_RESULTS_READ_PREFIX) || event.key === null) notify();
  };
  window.addEventListener("storage", sync);
  return () => window.removeEventListener("storage", sync);
}

export function KanabQuestDicePrototype(props: KqDiceProps) {
  const warehouseHref = `/arene/placard?view=workshop${props.initialZoneId ? `&zone=${encodeURIComponent(props.initialZoneId)}` : ""}`;
  return <>{props.showWarehouseNavigation !== false && props.apiScope === "player" && !props.tutorial && props.viewMode !== "arena" ? <nav className={styles.zoneNavigation} data-kq-palette="choices" aria-label="Navigation de la culture">{props.onOpenWarehouse ? <button type="button" onClick={() => props.onOpenWarehouse?.(props.initialZoneId)}>← L’entrepôt</button> : <Link href={warehouseHref}>← L’entrepôt</Link>}</nav> : null}<KqGameSession key={`${props.apiScope ?? "admin"}:${props.initialZoneId ?? ""}:${props.initialRunId ?? ""}:${props.initialCampaign ? "campaign" : "single"}:${props.focusCare ? "care" : props.focusCycle ? "cycle" : "default"}`} {...props} /></>;
}

function KqGameSession({
  apiScope = "admin",
  showAdminOperations: requestedAdminOperations = true,
  showPackLab = false,
  viewMode = "full",
  onOpenArena,
  onOpenGame,
  onOpenMarket,
  onOpenMissionDestination,
  onOpenStorage,
  onOpenDrying,
  onOpenTrim,
  initialFlowerId,
  initialZoneId,
  initialRunId,
  initialCampaign = false,
  chooseVariety = false,
  focusCare = false,
  focusCycle = false,
  cultureSection, focusedRunId, focusedAction, onCultureSection,
  onOpenRun,
  onOpenPilotage,
  onOpenWarehouse,
  inWarehouseZone = false,
  onZoneActionBusy,
  onOpenZoneHealth,
  healthInBed = false,
  onOpenCultureStation,
  onOpenBuddiePacks,
  tutorial,
  isolatedStorage,
  onPreparationChange,
  onPreparationConsumed,
  initialPreparation,
}: KqDiceProps) {
  const api = useKqTutorialApi();
  const router = useRouter();
  const openStorage = (flowerId?: string) => {
    if (onOpenStorage) onOpenStorage(flowerId);
    else router.push(`/arene/placard?view=workshop&section=storage${flowerId ? `&flower=${encodeURIComponent(flowerId)}` : ""}`);
  };
  const [freshHarvestKey, setFreshHarvestKey] = useState<string | null>(null);
  const [presentationView, setPresentationView] = useState(viewMode);
  const currentPresentationView = useRef(viewMode);
  // The same session serves culture and jury. Consume the entrance animation
  // when leaving its view, while preserving the authoritative game state.
  if (presentationView !== viewMode) {
    setPresentationView(viewMode);
    setFreshHarvestKey(null);
  }
  useLayoutEffect(() => { currentPresentationView.current = viewMode; }, [viewMode]);
  const isPlayerMode = !tutorial && apiScope === "player";
  const playerPresentation = isPlayerMode || Boolean(tutorial);
  const practiceSession = Boolean(tutorial) || api.isTutorial;
  const individualLaunch = isPlayerMode && !practiceSession;
  const cultureHome = individualLaunch && viewMode === "game" && !!onCultureSection;
  const browseAllRuns = cultureHome && !initialRunId && !initialZoneId && !initialCampaign;
  const showAdminOperations = !tutorial && requestedAdminOperations;
  const lifecycle = useRef<{ mounted: boolean; controller: AbortController | null }>({ mounted: false, controller: null });
  useEffect(() => {
    lifecycle.current = { mounted: true, controller: new AbortController() };
    return () => { lifecycle.current.mounted = false; lifecycle.current.controller?.abort(); };
  }, []);
  const remoteRequest = useMemo<typeof fetch>(() => {
    if (tutorial) return async () => Response.json({ error: "Action officielle indisponible dans cet essai." }, { status: 403 });
    // Exercise transports own their notifications too; the live scoped helper
    // deliberately emits account progress events after official transactions.
    const request: typeof fetch = api.isTutorial
      ? (input, init) => api.request(typeof input === "string" && apiScope === "player" ? input.replace(/^\/api\/admin\/placard/, "/api/arena/placard") : input, init)
      : createKqScopedRequest(apiScope, api.request);
    return async (input, init) => {
      const signal = lifecycle.current.controller?.signal;
      if (!lifecycle.current.mounted || signal?.aborted) throw new DOMException("Culture fermée", "AbortError");
      const response = await request(input, { ...init, signal: signal && init?.signal ? AbortSignal.any([signal, init.signal]) : signal ?? init?.signal });
      if (!lifecycle.current.mounted) throw new DOMException("Culture fermée", "AbortError");
      // Re-read the shared allowance even after an ambiguous response; never infer its delta here.
      if (apiScope === "player" && init?.method === "POST" && typeof input === "string"
        && /\/(?:runs|actions|cards|care)(?:\?|$)/.test(input)) api.notify("kq:player-work-updated");
      return response;
    };
  }, [api, apiScope, tutorial]);
  const sessionStoragePrefix = isPlayerMode ? `kq-player${initialZoneId ? `-zone-${initialZoneId}` : initialRunId ? `-run-${initialRunId}` : ""}` : "kq-admin";
  const [zoneContext, setZoneContext] = useState<KqWarehouseZone | null>(null);
  const [campaignParticipants, setCampaignParticipants] = useState<ReturnType<typeof getKqCampaignParticipants>>([]);
  const [preferredLaunchZone, setPreferredLaunchZone] = useState<string>();
  const [farmClock, setFarmClock] = useState<{ nowMs: number; origin: string | null; cutoverAt?: string | null } | null>(null);
  const [deferredEvent, setDeferredEvent] = useState<string>();
  const [openedZoneDice, setOpenedZoneDice] = useState<string>();
  const [preparationWarehouse, setPreparationWarehouse] = useState<KqBuddieAssignmentSnapshot | null>(null);
  const [buddieAssignmentBlocked, setBuddieAssignmentBlocked] = useState(false);
  const [selectionReady, setSelectionReady] = useState(!isPlayerMode);
  const [selectionError, setSelectionError] = useState("");
  const [contractBusy, setContractBusy] = useState(false);
  const [activeRuns, setActiveRuns] = useState<NonNullable<PlayerSessionPayload["activeRun"]>[]>([]);
  const startInFlight = useRef(false);
  const [state, setState] = useState<KqGameState>(() => tutorial?.initialGame ?? startKqGame(2026, { domiciliation: "retired" }));
  const simulationSurface = isPlayerMode && viewMode === "game" && !api.isTutorial;
  const farmObservation = viewMode === "game" && !api.isTutorial && usesKqFarmObservation(state);
  const prepareFarmObservation = individualLaunch && viewMode === "game" && !api.isTutorial;
  const cultureDead = isKqCultureDead(state);
  const outcomeArtwork = getKqOutcomeArtwork(state);
  const zeroSuccessStages = getKqUnrescuedZeroSuccessStageCount(state);
  const firstCultureRescueAvailable = hasKqFirstCultureRescue(state);
  const rescuedStageIndex = state.history.findIndex(entry => entry.rescued === true);
  const [recoveryTrialOpen, setRecoveryTrialOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [rolling, setRolling] = useState(false);
  const rollInFlightRef = useRef(false);
  const farmBilanInFlight = useRef(false);
  const lastRollPress = useRef(-Infinity);
  const rollPresentation = useRef<AbortController | null>(null);
  const savedLocalRoll = useRef<KqGameState | null>(null);
  const displayedDiceScope = useRef("");
  const focusAfterDiceSkip = useRef(false);
  const [diceStatus, setDiceStatus] = useState<KqDiceTableStatus>("loading");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [fastDice, setFastDice] = useState(false);
  const [gameActionError, setGameActionError] = useState("");
  const [directDiceResult, setDirectDiceResult] = useState(false);
  const [culturePanel, setCulturePanel] = useState<KqCulturePanelId>(focusCare && !individualLaunch ? "care" : "play");
  const [followupOpen, setFollowupOpen] = useState(focusCare);
  const [zoneSuppliesVisited, setZoneSuppliesVisited] = useState(false);
  const followupId = useId();
  const followupReturn = useRef<HTMLElement | null>(null);
  const [careChoice, setCareChoice] = useState<{ code: string; eligible: KqCareSector[]; scope: string; submit: (cell: KqCareSector) => Promise<void>; busy: boolean; error: string; attempted?: KqCareSector } | null>(null);
  const depositing = useRef(false);
  const returnToProduct = useRef<HTMLElement | null>(null);
  const [cultureRecapPanel, setCultureRecapPanel] = useState<KqCulturePanelId>("harvest");
  const [careAvailability, setCareAvailability] = useState<KqCareAvailabilityNotice | null>(null);
  const staticDice = directDiceResult || reducedMotion || diceStatus === "error";
  const physicsDiceActive = !staticDice && diceStatus === "ready";
  const [diceMotionPhase, setDiceMotionPhase] = useState<KqDiceMotionPhase>("idle");
  const [diceVisualSyncing, setDiceVisualSyncing] = useState(false);
  const [battle, setBattle] = useState<KqBattle | null>(null);
  const [battleHistory, setBattleHistory] = useState<KqBattle[]>([]);
  const [burnHistory, setBurnHistory] = useState<KqBurnReceipt[]>([]);
  const [inventory, setInventory] = useState<Record<string, number>>(() => ({ ...DEFAULT_LOCAL_INVENTORY }));
  const [setupOpen, setSetupOpen] = useState(tutorial?.setupOpen ?? true);
  const [setupSection, setSetupSection] = useState<"buddie" | "cards" | "heritage" | null>(null);
  const [selectedBuddie, setSelectedBuddie] = useState(tutorial?.initialGame.varietyCode ?? KQ_BUDDIES[0].code);
  const initialPreparationRef = useRef(initialPreparation);
  const [selectedCards, setSelectedCards] = useState<string[]>(() => [...(initialPreparation?.deckCodes ?? tutorial?.initialGame.deckCodes ?? ["BOTTE-003", "BOTTE-017", "BOTTE-005", "BOTTE-006"])]);
  const [selectedHeritage, setSelectedHeritage] = useState(initialPreparation?.heritageCode ?? "");
  const [preparationNotice, setPreparationNotice] = useState("");
  const [heritageNotice, setHeritageNotice] = useState("");
  const preparationCallbacks = useRef({ change: onPreparationChange, consumed: onPreparationConsumed });
  const publishedPreparation = useRef<string | null>(null);
  const consumedPreparationRun = useRef<string | null>(null);
  useLayoutEffect(() => { preparationCallbacks.current = { change: onPreparationChange, consumed: onPreparationConsumed }; }, [onPreparationChange, onPreparationConsumed]);
  const consumePreparation = useCallback((runId: string) => {
    if (consumedPreparationRun.current === runId) return;
    consumedPreparationRun.current = runId;
    publishedPreparation.current = null;
    preparationCallbacks.current.consumed?.();
  }, []);
  const [rankProfile, setRankProfile] = useState<KqRankProfile>(() => createKqRankProfile());
  const [pendingBurnCode, setPendingBurnCode] = useState<string | null>(null);
  const [handFilterChoice, setHandFilterChoice] = useState<{ scope: string; value: "playable" | "all" } | null>(null);
  const [pendingStart, setPendingStart] = useState(false);
  const [soilReady, setSoilReady] = useState<{zoneId:string;canSow:boolean} | null>(null);
  const [preparationKey, setPreparationKey] = useState<string | null>(null);
  const [lastBooster, setLastBooster] = useState<KqSupportCard[]>([]);
  const [boosterNonce, setBoosterNonce] = useState(0);
  const [pendingBattleVerdict, setPendingBattleVerdict] = useState(false);
  const physicsDiceRef = useRef<KqPhysicsDiceHandle | null>(null);
  const diceTrayRef = useRef<HTMLDivElement>(null);
  const verdictTimerRef = useRef<number | null>(null);
  const repositoryRef = useRef<KqRepository | null>(null);
  const remoteInventoryRef = useRef<Record<string, number>>({});
  const remoteAvailableInventoryRef = useRef<Record<string, number>>({});
  const remoteInventoryVerifiedRef = useRef(false);
  const skipNextSessionFetchRef = useRef(false);
  const gameViewportRef = useGameViewport(`${viewMode}:${setupOpen ? "setup" : cultureDead ? "dead" : state.phase === "complete" ? "harvest" : "play"}`);
  const campaignFocusPending = useRef(false);
  const focusCampaignLots = useCallback(() => {
    const target = gameViewportRef.current?.querySelector<HTMLElement>("[data-campaign-lots-panel]");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [gameViewportRef]);
  useEffect(() => {
    if (cultureRecapPanel !== "harvest" || !campaignFocusPending.current) return;
    campaignFocusPending.current = false;
    focusCampaignLots();
  }, [cultureRecapPanel, focusCampaignLots]);
  const openCultureQuality = () => {
    if (state.phase === "complete") setCultureRecapPanel("harvest");
    else setCulturePanel("harvest");
    window.requestAnimationFrame(() => {
      const panel = gameViewportRef.current?.querySelector<HTMLElement>('[data-culture-panel="harvest"]');
      panel?.focus({ preventScroll: true });
      panel?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  };
  const [revealedRounds, setRevealedRounds] = useState(0);
  const [deckNotice, setDeckNotice] = useState("");
  const [deckFilter, setDeckFilter] = useState<"all" | "equipment" | "know-how" | "luck">("all");
  const [deckRarity, setDeckRarity] = useState("all");
  const [favoriteDeck, setFavoriteDeck] = useState<KqFavoriteDeck | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [dailyChallenges, setDailyChallenges] = useState(() => getKqDailyChallenges());
  const [remoteCollection, setRemoteCollection] = useState<RemoteCollectionStatus>({
    loading: true, error: "", ownerFound: false, collectionActive: false, totalCopies: 0, cardCount: 0, cultureTokenBalance: 0,
  });
  const [collectionRefreshNonce, setCollectionRefreshNonce] = useState(0);
  const [remoteInventory, setRemoteInventory] = useState<Record<string, number>>({});
  const [remoteAvailableInventory, setRemoteAvailableInventory] = useState<Record<string, number>>({});
  const [remoteHeritageOwnedCodes, setRemoteHeritageOwnedCodes] = useState<string[]>([]);
  const [remoteHeritageVerified, setRemoteHeritageVerified] = useState(false);
  const [remoteHeritageCards, setRemoteHeritageCards] = useState<RemoteHeritageCard[]>([]);
  const [remoteHeritageProducerNames, setRemoteHeritageProducerNames] = useState<Record<string, string[]>>({});
  const [launchReadiness, setLaunchReadiness] = useState<null | {
    contentReady: boolean;
    readyForActivation: boolean;
    safelyDormant: boolean;
    checks: Array<{ code: string; label: string; ready: boolean }>;
    blockers: string[];
    activationStillRequired: string[];
  }>(null);
  const [seasonRewardPreview, setSeasonRewardPreview] = useState<null | {
    rewardsLive: boolean;
    eligiblePlayers: number;
    alreadyGranted: number;
    pendingGrants: number;
    totalSupportBoosters: number;
    totalHeritageFragments: number;
  }>(null);
  const [seasonRolloverPreview, setSeasonRolloverPreview] = useState<null | {
    fromSeason: string;
    toSeason: string | null;
    players: number;
    eligiblePlayers: number;
    missingRewardGrants: number;
    lockedBattles: number;
    ready: boolean;
    blockers: string[];
  }>(null);
  const [notebookRewardPreview, setNotebookRewardPreview] = useState<null | {
    rewardsLive: boolean;
    unlockedBadges: number;
    alreadyGranted: number;
    pendingBadges: number;
    pendingSupportBoosters: number;
    pendingCultureTokens: number;
    badges: Array<{
      profileBadgeId: number;
      code: string;
      label: string;
      supportBoosters: number;
      cultureTokens: number;
      granted: boolean;
    }>;
  }>(null);
  const [seasonDistributionPending, setSeasonDistributionPending] = useState(false);
  const [notebookRetroCursor, setNotebookRetroCursor] = useState<number | null>(0);
  const [notebookRetroPending, setNotebookRetroPending] = useState(false);
  const [remoteBurnsEnabled, setRemoteBurnsEnabled] = useState(isPlayerMode);
  const [energyMode, setEnergyMode] = useState<KqEnergyMode>("balanced");
  const [energyEstimate, setEnergyEstimate] = useState<KqEnergyQuote | null>(null);
  const [sowingRefresh, setSowingRefresh] = useState(0);
  const [sowingBudget, setSowingBudget] = useState<KqSowingBudget>({ status: "loading" });
  const [remoteRunId, setRemoteRunId] = useState<string | null>(null);
  const cultureWorkEnabled = isPlayerMode && !practiceSession && remoteBurnsEnabled;
  const cultureWork = useKqCultureWorkQuote({ enabled: cultureWorkEnabled, runId: remoteRunId, stageIndex: state.stageIndex, phase: state.phase, request: remoteRequest });
  const cultureRollBlocked = cultureWorkEnabled && (!cultureWork.quote || cultureWork.quote.source === "blocked");
  const [persistedFlowerId, setPersistedFlowerId] = useState<string | null>(null);
  const [officialFlowers, setOfficialFlowers] = useState<KqOfficialFlower[]>([]);
  const focusedFlowerId = useRef<string | null>(null);
  const requestedJuryFlower = useRef(initialFlowerId);
  const jurySelectionNotice = useRef<HTMLDivElement>(null);
  const queuedFlowerIdsKey = useMemo(() => officialFlowers
    .filter((flower) => flower.status === "queued")
    .map((flower) => flower.id)
    .sort()
    .join(","), [officialFlowers]);
  const curingFlowersNeedRefresh = officialFlowers.some(flower => flower.status === "available" && !getKqJuryReadiness(flower).ready);
  const [botBattleResult, setBotBattleResult] = useState<BotBattleResult | null>(null);
  const [matchmakingLoading, setMatchmakingLoading] = useState(false);
  const [juryCheckNeeded, setJuryCheckNeeded] = useState(false);
  const [juryChecking, setJuryChecking] = useState(false);
  const juryMutationLock = useRef(false);
  const juryUncertain = useRef(false);
  const juryPresentation = useRef(true);
  const juryPending = useRef<{ flowerId?: string; battleId?: string } | null>(null);
  const [pendingRandomQueueFlowerId, setPendingRandomQueueFlowerId] = useState<string | null>(null);
  const [pendingTrainingFlowerId, setPendingTrainingFlowerId] = useState<string | null>(null);
  const [officialBattles, setOfficialBattles] = useState<KqOfficialBattle[]>([]);
  const [recentBattlesLoaded, setRecentBattlesLoaded] = useState(false);
  const [recentBattlesLoading, setRecentBattlesLoading] = useState(false);
  const [recentBattlesError, setRecentBattlesError] = useState("");
  const [pendingOfficialVerdictId, setPendingOfficialVerdictId] = useState<string | null>(null);
  const [officialBattleResult, setOfficialBattleResult] = useState<OfficialBattleResult | null>(null);
  const botRecapBattle = botBattleResult ? officialBattles.find(item => item.id === botBattleResult.battleId) : undefined;
  const officialRecapBattle = officialBattleResult ? officialBattles.find(item => item.id === officialBattleResult.battleId) : undefined;
  // Bind the continuation to this verdict, never to a subsequently selected Flower.
  const officialVerdictFlowerId = officialBattleResult?.playerFlowerId ?? officialRecapBattle?.playerFlower.id;
  const reserveFlowers = officialFlowers
    .filter(flower => flower.status !== "burned" && !officialBattles.some(battle => battle.playerFlower.id === flower.id && battle.status === "verdict"))
    .map(flower => officialBattles.some(battle => battle.playerFlower.id === flower.id && battle.status === "locked") ? { ...flower, status: "locked" as const } : flower);
  const juryDataReady = selectionReady && !selectionError && !remoteCollection.loading;
  const juryTarget = getKqJuryTarget(officialFlowers, officialBattles, initialFlowerId);
  useEffect(() => {
    if (requestedJuryFlower.current !== initialFlowerId) { requestedJuryFlower.current = initialFlowerId; focusedFlowerId.current = null; }
    if (!hydrated || viewMode !== "arena" || !juryDataReady || !initialFlowerId || focusedFlowerId.current === initialFlowerId || juryTarget.kind === "battle") return;
    const frame = requestAnimationFrame(() => {
      const target = juryTarget.kind === "flower" ? document.getElementById(`placard-flower-${initialFlowerId}`) : jurySelectionNotice.current;
      if (!target) return;
      focusedFlowerId.current = initialFlowerId;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [hydrated, viewMode, juryDataReady, initialFlowerId, juryTarget.kind, recentBattlesLoaded]);
  const [officialChallengeReward, setOfficialChallengeReward] = useState<{ points: number; titles: string[] } | null>(null);
  const [remoteAction, setRemoteAction] = useState<"start" | "card" | "game" | null>(null);
  const cardOperation = useRef(false);
  const cardSyncGeneration = useRef(0);
  const cardRecoveryRef = useRef<KqCardAttempt | null>(null);
  const [cardRecovery, setCardRecovery] = useState<KqCardAttempt | null>(null);
  const [cardChecking, setCardChecking] = useState(false);
  const [cardRecoveryMessage, setCardRecoveryMessage] = useState("");
  const [cardRecoveryResult, setCardRecoveryResult] = useState("");
  const cardContextKey = `${apiScope}:${initialRunId ?? ""}:${initialZoneId ?? ""}:${Boolean(initialCampaign)}`;
  const cardContext = useRef(cardContextKey);
  useLayoutEffect(() => {
    if (cardContext.current === cardContextKey) return;
    cardContext.current = cardContextKey;
    rollPresentation.current?.abort();
    rollPresentation.current = null;
    rollInFlightRef.current = false;
    farmBilanInFlight.current = false;
    setRolling(false);
    setDiceMotionPhase("idle");
    cardSyncGeneration.current += 1;
    cardOperation.current = false;
    cardRecoveryRef.current = null;
    setCardRecovery(null);
    setCardChecking(false);
    setCardRecoveryMessage("");
    setCardRecoveryResult("");
    setPendingBurnCode(null);
    setRemoteAction(current => current === "card" || current === "game" ? null : current);
  }, [cardContextKey]);
  const [careBusy, setCareBusy] = useState(false);
  const careStorage = !remoteBurnsEnabled && typeof window !== "undefined" ? tutorial?.storage ?? (isolatedStorage?.persistent ?? window.localStorage) : undefined;
  const [remoteNotice, setRemoteNotice] = useState("");
  const [ownedBuddieCodes, setOwnedBuddieCodes] = useState<string[]>([]);
  const [buddieRotation, setBuddieRotation] = useState<KqBuddieRotation | null>(null);
  const [ownedBuddieArtwork, setOwnedBuddieArtwork] = useState<Record<string, { imageUrl: string; ownedCopies: number }>>({});
  const [officialRankProgress, setOfficialRankProgress] = useState<OfficialRankProgress | null>(null);
  const [officialLeaderboard, setOfficialLeaderboard] = useState<OfficialLeaderboardEntry[]>([]);
  const [routePlan, setRoutePlan] = useState<KqRoutePlan | null>(null);
  const [preparationStrength, setPreparationStrength] = useState<ChanvrierStrength | null | undefined>(undefined);
  const plannedMarketRoute = useMemo(
    () => routePlan ? KQ_MARKET_ROUTES.find((route) => route.code === routePlan.route) ?? null : null,
    [routePlan],
  );

  const readyZoneChoices = campaignParticipants.filter(member => member.warehouse.activeAreaM2 > 0 && !activeRuns.some(run => !run.state.bedReleasedForDrying && (getKqClientRunZoneId(run) === member.zoneId
    || run.state.campaign?.members.some(active => active.zoneId === member.zoneId))));
  const availableZone = readyZoneChoices.find(member => ownedBuddieCodes.includes(member.buddieCode)
    && !getKqBuddieRotationRemaining(member.buddieCode, buddieRotation?.recentBuddieCodes ?? []));
  const preferredZone = readyZoneChoices.find(member => member.zoneId === preferredLaunchZone);
  const launchZone = individualLaunch ? initialZoneId || preferredZone?.zoneId || availableZone?.zoneId || readyZoneChoices[0]?.zoneId : undefined;
  const launchParticipants = individualLaunch ? readyZoneChoices.filter(member => member.zoneId === launchZone) : campaignParticipants;
  const needsSoilCheck = individualLaunch && !api.isTutorial && launchParticipants[0]?.warehouse.sourceState?.zones
    .some(zone => zone.id === launchZone && zone.optionCodes?.includes(KQ_WOOD_BED_CODE));
  const sowingSoilBlocked = !!needsSoilCheck && !(soilReady?.zoneId === launchZone && soilReady?.canSow);
  const preparationBuddie = isPlayerMode ? launchParticipants[0]?.buddieCode ?? "" : selectedBuddie;
  const unavailableParticipant = launchParticipants.find(member => !ownedBuddieCodes.includes(member.buddieCode)
    || activeRuns.some(run => run.state.bedReleasedForDrying && run.buddieCode === member.buddieCode)
    || getKqBuddieRotationRemaining(member.buddieCode, buddieRotation?.recentBuddieCodes ?? []) > 0);
  const cultivationClock = farmClock ? getKqCultivationClock(farmClock.nowMs, farmClock.cutoverAt) : undefined;
  const plantedOn = cultivationClock && farmClock?.origin && Number.isFinite(Date.parse(farmClock.origin))
    ? getKqFarmDate(farmClock.origin, cultivationClock.nowMs, cultivationClock.cutoverMs).isoDate : undefined;
  const cycleNowMs = farmClock?.nowMs ?? (state.cultureCycle ? Date.parse(state.cultureCycle.plantedAt) : 0);
  const cycleView = state.cultureCycle;
  const currentEvent = cycleView?.events[state.stageIndex];
  const currentOccurrence = currentEvent && `${remoteRunId}:${currentEvent.id}`;
  const resultRun = state.campaign?.leaderRunId ?? remoteRunId;
  const resolvedResult = resultRun && currentEvent?.status === "resolved" && state.phase === "resolved"
    ? `${resultRun}:${currentEvent.id}` : null;
  const readResult = useCallback(() => {
    if (!resolvedResult) return false;
    try { return hasReadKqDiceResult(tutorial?.storage ?? isolatedStorage?.persistent ?? window.localStorage, resolvedResult); }
    catch { return false; }
  }, [resolvedResult, tutorial, isolatedStorage]);
  const resultRead = useSyncExternalStore(subscribeToReadDiceResults, readResult, () => false);
  const zoneBriefMode = inWarehouseZone && !!onOpenZoneHealth && !!cycleView && !state.campaign && !api.isTutorial
    && !state.cultureDead && state.stageIndex < 5 && state.phase !== "complete";
  // An available turn is opt-in in the zone fiche. An unfinished roll and an
  // unread result remain visible even after navigating away.
  const gateZoneDice = inWarehouseZone && !api.isTutorial && !state.cultureDead && state.stageIndex < 5 && state.phase === "prepare"
    && currentOccurrence !== undefined && openedZoneDice !== currentOccurrence;
  const { decisionAvailable: cycleDecisionAvailable, harvestReady: cycleHarvestReady, dryingReadyTime,
    drying: cycleDrying, open: cycleSceneOpen } = getKqCultureScene(state, cycleNowMs,
      gateZoneDice || resultRead || deferredEvent !== undefined && deferredEvent === currentOccurrence, farmObservation);
  const manualDryingChoice = isPlayerMode && !practiceSession && !!remoteRunId && !!state.warehouse
    && !state.campaign && cycleHarvestReady;
  const [dryingOffer, setDryingOffer] = useState<{ runId: string; methods: KqDryingMethod[]; airflow: Partial<Record<KqDryingMethod,KqDryerAirSnapshot>> } | null>(null);
  const [dryingOfferError, setDryingOfferError] = useState(false);
  const [dryingRefresh, setDryingRefresh] = useState(0);
  const [dryingSelection, setDryingSelection] = useState<{runId: string; method: KqDryingMethod} | null>(null);
  useEffect(() => {
    if (!manualDryingChoice || !remoteRunId) return;
    const controller = new AbortController();
    setDryingOffer(null);
    setDryingOfferError(false);
    void (async () => {
      const result = await remoteRequest("/api/admin/placard/warehouse", { cache: "no-store", signal: controller.signal });
      const reply = await result.json() as { state?: unknown };
      if (!result.ok || !isKqWarehouseState(reply.state)) throw new Error("Séchoir indisponible");
      const methods = getKqInstalledDryingMethods(reply.state);
      const airflow: Partial<Record<KqDryingMethod,KqDryerAirSnapshot>> = {};
      for (const method of methods) {
        const view = projectKqDryerAir(reply.state, method, state.warehouse?.estimatedHarvestGrams ?? 0);
        if (view) airflow[method] = view;
      }
      if (!controller.signal.aborted) setDryingOffer({ runId: remoteRunId, methods, airflow });
    })().catch(() => { if (!controller.signal.aborted) setDryingOfferError(true); });
    return () => controller.abort();
  }, [manualDryingChoice, remoteRunId, remoteRequest, dryingRefresh, state.warehouse?.estimatedHarvestGrams]);
  const dryingMethods = manualDryingChoice && dryingOffer?.runId === remoteRunId ? dryingOffer?.methods : undefined;
  const pickedDryingMethod = dryingSelection?.runId === remoteRunId && dryingMethods?.includes(dryingSelection.method)
    ? dryingSelection.method : undefined;
  const currentDryingMethod = state.cultureCycle?.dryingMethod;
  const trimInProgress = cycleDrying && currentDryingMethod && currentDryingMethod.preparationMinutes > 0
    && cycleNowMs < Date.parse(state.cultureCycle?.harvestedAt ?? "") + currentDryingMethod.preparationMinutes * 60_000 / (state.cultureCycle?.spedUpAt ? 3 : 1);
  const diceWaiting = !cycleSceneOpen && !cycleDrying && !cycleHarvestReady
    ? getKqDiceWaiting(cycleView, farmClock?.nowMs) : null;
  const pendingCycleRuns = activeRuns.flatMap(run => {
    const next = getKqNextConfirmedCultureEvent(run.runId === remoteRunId ? cycleView : run.state.cultureCycle);
    return next?.status === "available" ? [{ run, next }] : [];
  }).sort((left, right) => left.next.closesAt.localeCompare(right.next.closesAt));
  const selectedBuddieRemaining = remoteBurnsEnabled && buddieRotation
    ? getKqBuddieRotationRemaining(preparationBuddie, buddieRotation.recentBuddieCodes) : 0;
  const buddieStartBlockReason = isPlayerMode && (!selectionReady || selectionError)
    ? selectionError || "Chargement de la zone…"
    : isPlayerMode && buddieAssignmentBlocked
      ? "Vérifie l’enregistrement de tes Buddies avant de commencer."
    : isPlayerMode && (individualLaunch ? activeRuns.some(run => !getKqClientRunZoneId(run) && !run.state.campaign) : activeRuns.length > 0)
      ? "Termine tes cultures en cours avant de lancer une nouvelle campagne."
      : isPlayerMode && !remoteCollection.loading && !remoteCollection.error && ownedBuddieCodes.length === 0
        ? "Il te faut au moins un Buddie dans ta collection. Les Packs Buddies sont accessibles ci-dessus."
      : isPlayerMode && !launchParticipants.length
        ? preparationWarehouse?.productionReservation && !preparationWarehouse.state.zones.some(zone => zone.active && zone.id !== preparationWarehouse.productionReservation?.zoneId)
          ? "Ta zone active est réservée au personnel. Ajoute une zone pour cultiver."
          : individualLaunch && initialZoneId ? "Choisis la variété de ce bac." : "Choisis une variété pour une zone libre."
      : isPlayerMode && new Set(launchParticipants.map(member => member.buddieCode)).size !== launchParticipants.length
        ? "Choisis un Buddie différent pour chaque zone."
    : remoteBurnsEnabled && (remoteCollection.loading || remoteCollection.error || !buddieRotation)
    ? remoteCollection.error || "Vérification des Buddies disponibles. Actualise la page si le chargement échoue."
    : !prepareFarmObservation && remoteBurnsEnabled && selectedHeritage && !remoteHeritageVerified
      ? "Ton Héritage doit être vérifié. Actualise la collection ou choisis Sans Héritage."
    : selectedBuddieRemaining > 0
      ? getKqBuddieRotationMessage(selectedBuddieRemaining)
      : isPlayerMode && unavailableParticipant
        ? "Un Buddie est indisponible ou en rotation. Change-le ou retire-le ci-dessus."
        : "";

  const refreshBuddieRotation = useCallback(async () => {
    const response = await remoteRequest("/api/admin/placard/session", { cache: "no-store" });
    if (!response.ok) return;
    const payload = await response.json() as PlayerSessionPayload;
    if (payload.buddieRotation !== undefined) setBuddieRotation(payload.buddieRotation);
  }, [remoteRequest]);

  const refreshOfficialRanking = useCallback(async (includeProgress = true) => {
    if (!isPlayerMode) return;
    // The shared ranking may lag by a minute; transactions still return the
    // current personal balances and rewards. Reuse bootstrap progress on entry.
    const leaderboardResponse = await api.request("/api/arena/placard/rankings", { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (leaderboardResponse.ok) {
      const payload = await leaderboardResponse.json() as { entries?: OfficialLeaderboardEntry[] };
      setOfficialLeaderboard(payload.entries ?? []);
    }
    if (includeProgress) {
      const progressResponse = await api.request("/api/arena/placard/me", { cache: "no-store", signal: AbortSignal.timeout(20_000) });
      if (progressResponse.ok) {
        const payload = await progressResponse.json() as { progress?: OfficialRankProgress | null };
        setOfficialRankProgress(payload.progress ?? null);
      }
    }
  }, [api, isPlayerMode]);

  const resolveSelectedSession = useCallback(async (payload: PlayerSessionPayload, signal: AbortSignal): Promise<PlayerSessionPayload> => {
    const generation = cardSyncGeneration.current;
    if (!isPlayerMode) return payload;
    let resolved = payload;
    if (individualLaunch || initialZoneId || initialRunId) {
      const params = new URLSearchParams();
      if (initialZoneId) params.set("zoneId", initialZoneId);
      if (initialRunId) params.set("runId", initialRunId);
      const response = await remoteRequest(`/api/admin/placard/runs?${params}`, { cache: "no-store", signal });
      const runs = await response.json() as PlayerSessionPayload & { error?: string };
      if (!response.ok) throw new Error(runs.error || "Cette culture est indisponible.");
      if (!Array.isArray(runs.activeRuns) && runs.activeRun === undefined) throw new Error("La liste des cultures est indisponible.");
      resolved = { ...payload, activeRun: runs.activeRun, activeRuns: runs.activeRuns ?? (runs.activeRun ? [runs.activeRun] : []), serverNow: runs.serverNow ?? payload.serverNow,
        businessStartedAt: runs.businessStartedAt ?? payload.businessStartedAt, cutoverAt: runs.cutoverAt === undefined ? payload.cutoverAt : runs.cutoverAt };
    }
    const selected = browseAllRuns ? null : selectKqClientRun(resolved, { zoneId: initialZoneId, runId: initialRunId, campaign: initialCampaign });
    let zone: KqWarehouseZone | null = null;
    let participants: ReturnType<typeof getKqCampaignParticipants> = [];
    let confirmedWarehouse: KqBuddieAssignmentSnapshot | null = null;
    if (selected) {
      const zoneId = getKqClientRunZoneId(selected);
      zone = selected.state.campaign?.members.find(member => member.zoneId === initialZoneId)?.warehouse.zones[0]
        ?? selected.state.warehouse?.zones.find(item => item.id === zoneId) ?? null;
    } else if (initialRunId) {
      throw new Error("Ce lot ne figure plus dans cette zone.");
    } else {
      const response = await remoteRequest("/api/admin/placard/warehouse", { cache: "no-store", signal });
      const warehouse = await response.json() as KqBuddieAssignmentSnapshot & { error?: string };
      if (!response.ok || !isKqWarehouseState(warehouse.state)) throw new Error(warehouse.error || "La zone est indisponible.");
      if (warehouse.productionReservation !== undefined && !isKqProductionReservation(warehouse.productionReservation)) throw new Error("La réservation de la zone autonome doit être actualisée.");
      if (!Number.isSafeInteger(warehouse.revision) || warehouse.revision < 1) throw new Error("Le plan doit être actualisé avant de choisir tes Buddies.");
      confirmedWarehouse = warehouse;
      zone = warehouse.state.zones.find(item => item.id === initialZoneId) ?? null;
      if (initialZoneId && !zone) throw new Error("Cette zone n’existe plus. Choisis une zone dans l’entrepôt.");
      participants = getKqCampaignParticipants(warehouse.state, warehouse.revision ?? 0, undefined, warehouse.productionReservation?.zoneId ?? null, practiceSession ? undefined : 2);
    }
    if (signal.aborted || !lifecycle.current.mounted || generation !== cardSyncGeneration.current || cardOperation.current || cardRecoveryRef.current) throw new DOMException("Culture fermée", "AbortError");
    const recoveredZoneId = selected ? getKqClientRunZoneId(selected) : undefined;
    if (recoveredZoneId && selected?.state.phase !== "complete") clearKqZoneStartRequestKey((isolatedStorage?.session ?? window.sessionStorage), recoveredZoneId);
    if (selected?.state.campaign) clearKqZoneStartRequestKey((isolatedStorage?.session ?? window.sessionStorage), KQ_CAMPAIGN_START_SCOPE);
    setCampaignParticipants(participants);
    setPreparationWarehouse(confirmedWarehouse);
    setEnergyEstimate(null);
    setZoneContext(zone);
    setSelectionError("");
    setSelectionReady(true);
    return { ...resolved, activeRun: selected };
  }, [browseAllRuns, individualLaunch, initialCampaign, initialRunId, initialZoneId, isolatedStorage?.session, isPlayerMode, practiceSession, remoteRequest]);

  const applyBuddieAssignment = useCallback((snapshot: KqBuddieAssignmentSnapshot) => {
    setPreparationWarehouse(snapshot);
    setCampaignParticipants(getKqCampaignParticipants(snapshot.state, snapshot.revision, undefined, snapshot.productionReservation?.zoneId ?? null, practiceSession ? undefined : 2));
    setZoneContext(snapshot.state.zones.find(zone => zone.id === initialZoneId) ?? null);
    setEnergyEstimate(null);
  }, [initialZoneId, practiceSession]);

  const applyOfficialSessionPayload = useCallback((payload: PlayerSessionPayload) => {
    if (!lifecycle.current.mounted || cardOperation.current || cardRecoveryRef.current) return;
    const nowMs = Date.parse(payload.serverNow ?? "");
    if (Number.isFinite(nowMs)) setFarmClock(current => ({ nowMs, origin: payload.businessStartedAt ?? current?.origin ?? null,
      cutoverAt: payload.cutoverAt === undefined ? current?.cutoverAt : payload.cutoverAt }));
    if (payload.buddieRotation !== undefined) setBuddieRotation(payload.buddieRotation);
    const activeRun = payload.activeRun ?? null;
    setActiveRuns(payload.activeRuns ?? (payload.activeRun ? [payload.activeRun] : []));
    const flowers = payload.flowers ?? [];
    setOfficialFlowers(flowers);
    setOfficialBattles(payload.battles ?? []);
    setRecentBattlesLoaded(false);
    setOfficialRankProgress(payload.progress ?? null);
    if (!activeRun) {
      setRemoteRunId(null);
      if (isPlayerMode) {
        setState(startKqGame(Date.now(), { domiciliation: "retired" }));
        setBattle(null);
        setSetupOpen(true);
      }
      (isolatedStorage?.session ?? window.sessionStorage).removeItem(`${sessionStoragePrefix}-remote-run-id`);
      setRemoteNotice("");
    } else {
      const receipts = activeRun.burnReceipts.map((receipt) => toLocalReceipt(receipt, activeRun.state.seed));
      setRemoteRunId(activeRun.runId);
      (isolatedStorage?.session ?? window.sessionStorage).setItem(`${sessionStoragePrefix}-remote-run-id`, activeRun.runId);
      setState(activeRun.state);
      setSelectedBuddie(activeRun.state.varietyCode);

      setSelectedCards(activeRun.state.deckCodes.filter((code) => !["substrate", "pbi"].includes(KQ_CARDS.find((card) => card.code === code)?.category ?? "")));
      setBurnHistory((history) => [...receipts, ...history.filter((entry) => !receipts.some((receipt) => receipt.id === entry.id))].slice(0, 100));
      setSetupOpen(false);
      setRemoteNotice(`Culture officielle reprise · ${receipts.length} reçu${receipts.length > 1 ? "s" : ""} vérifié${receipts.length > 1 ? "s" : ""}.`);
    }
    const matchingFlower = activeRun ? flowers.find((flower) => flower.runId === activeRun.runId)
      : flowers.find((flower) => flower.id === (isolatedStorage?.session ?? window.sessionStorage).getItem(`${sessionStoragePrefix}-remote-flower-id`));
    if (matchingFlower) {
      setPersistedFlowerId(matchingFlower.id);
      (isolatedStorage?.session ?? window.sessionStorage).setItem(`${sessionStoragePrefix}-remote-flower-id`, matchingFlower.id);
    } else if (activeRun) {
      setPersistedFlowerId(null);
      (isolatedStorage?.session ?? window.sessionStorage).removeItem(`${sessionStoragePrefix}-remote-flower-id`);
    }
    if ((payload.warnings?.length ?? 0) > 0) setRemoteNotice(payload.warnings!.join(" · "));
  }, [isolatedStorage?.session, isPlayerMode, sessionStoragePrefix]);

  useEffect(() => {
    if (tutorial) return;
    const refreshCollection = () => setCollectionRefreshNonce((value) => value + 1);
    return api.subscribe(["kq:collection-updated"], refreshCollection);
  }, [api, tutorial]);

  useEffect(() => {
    if (!isPlayerMode) return;
    let active = true;
    let controller: AbortController | undefined;
    const refreshRoutePlan = () => {
      controller?.abort();
      const requestController = new AbortController();
      controller = requestController;
      setPreparationStrength(undefined);
      void api.request("/api/arena/placard/equipment", { cache: "no-store", signal: requestController.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error("Équipement indisponible.");
          return response.json() as Promise<{ routePlan?: KqRoutePlan | null; strength?: unknown }>;
        })
        .then((payload) => {
          if (!active || requestController.signal.aborted) return;
          setRoutePlan(payload.routePlan ?? null);
          setPreparationStrength(payload.strength === null ? null
            : CHANVRIER_STRENGTHS.some(item => item.code === payload.strength) ? payload.strength as ChanvrierStrength : undefined);
        })
        .catch(() => {
          if (active && !requestController.signal.aborted) setPreparationStrength(undefined);
        });
    };
    if (remoteBurnsEnabled && setupOpen) refreshRoutePlan();
    const unsubscribe = api.subscribe(["kq:equipment-updated"], refreshRoutePlan);
    return () => { active = false; controller?.abort(); unsubscribe(); };
  }, [api, isPlayerMode, remoteBurnsEnabled, setupOpen]);

  useEffect(() => {
    const repository = tutorial?.repository ?? createLocalKqRepository((isolatedStorage?.persistent ?? window.localStorage));
    repositoryRef.current = repository;
    if (!tutorial) {
      if (!isPlayerMode) setRemoteRunId((isolatedStorage?.session ?? window.sessionStorage).getItem(`${sessionStoragePrefix}-remote-run-id`));
      setPersistedFlowerId((isolatedStorage?.session ?? window.sessionStorage).getItem(`${sessionStoragePrefix}-remote-flower-id`));
      setRemoteBurnsEnabled(isPlayerMode || (isolatedStorage?.session ?? window.sessionStorage).getItem(`${sessionStoragePrefix}-remote-burns`) === "1");
    }
    setDirectDiceResult((tutorial?.storage ?? (isolatedStorage?.persistent ?? window.localStorage)).getItem("kq-dice-direct-result") === "1");
    setFastDice((tutorial?.storage ?? (isolatedStorage?.persistent ?? window.localStorage)).getItem("kq-dice-fast") === "1");
    let cancelled = false;
    void repository.loadSession().then((snapshot) => {
      if (cancelled) return;
      if (!isPlayerMode && snapshot.game) {
        setState(snapshot.game);
        setSelectedBuddie(snapshot.game.varietyCode);

        if (!initialPreparationRef.current || !tutorial?.setupOpen) setSelectedCards(snapshot.game.deckCodes.filter((code) => !["substrate", "pbi"].includes(KQ_CARDS.find((card) => card.code === code)?.category ?? "")));
        setSetupOpen(tutorial ? tutorial.storage.getItem("setup-open") !== "0" && tutorial.setupOpen : false);
      }
      if (!isPlayerMode) {
        if (snapshot.battle) setBattle(snapshot.battle);
        setBattleHistory(snapshot.battleHistory);
        setBurnHistory(snapshot.burnHistory);
        if (snapshot.ranking) setRankProfile(snapshot.ranking);
        if (snapshot.inventory) setInventory({ ...DEFAULT_LOCAL_INVENTORY, ...snapshot.inventory });
      }
      if (tutorial) {
        try {
          const preparation = JSON.parse(tutorial.storage.getItem("preparation") ?? "null") as { buddie?: unknown; cards?: unknown; heritage?: unknown; energy?: unknown } | null;
          if (KQ_BUDDIES.some(item => item.code === preparation?.buddie)) setSelectedBuddie(preparation!.buddie as string);
          if (!initialPreparationRef.current) {
            if (Array.isArray(preparation?.cards) && preparation.cards.every(code => typeof code === "string")) setSelectedCards(sanitizeKqDeckSelection(preparation.cards as string[], snapshot.inventory ?? DEFAULT_LOCAL_INVENTORY));
            if (preparation?.heritage === "" || KQ_HERITAGE_CARDS.some(item => item.code === preparation?.heritage)) setSelectedHeritage(preparation!.heritage as string);
          }
          if (preparation?.energy === "eco" || preparation?.energy === "balanced" || preparation?.energy === "intensive") setEnergyMode(preparation.energy);
        } catch { /* Invalid local preferences do not invalidate the culture. */ }
      }
      setFavoriteDeck(snapshot.favoriteDeck);
      setShowOnboarding(!snapshot.onboardingSeen && !isPlayerMode && !tutorial);
      setHydrated(true);
    });
    return () => { cancelled = true; };
  }, [isPlayerMode, isolatedStorage?.persistent, isolatedStorage?.session, sessionStoragePrefix, tutorial]);

  useEffect(() => {
    if (!isPlayerMode) return;
    const refreshAfterMarketSale = () => void refreshOfficialRanking();
    return api.subscribe(["kq:market-updated"], refreshAfterMarketSale);
  }, [api, isPlayerMode, refreshOfficialRanking]);

  useEffect(() => {
    if (!isPlayerMode || !remoteRunId) return;
    let generation = 0;
    const unsubscribe = api.subscribe(["kq:provision-used"], async () => {
      const current = ++generation;
      try {
        const { activeRun } = await getKqRemoteActiveRun(remoteRequest, { runId: remoteRunId });
        if (current !== generation || activeRun?.runId !== remoteRunId) return;
        const preparations = activeRun.state.warehousePreparations;
        if (preparations) setState(previous => ({ ...previous, warehousePreparations: preparations }));
      } catch {
        if (current === generation) setRemoteNotice("Provision utilisée. Le bilan de la culture sera actualisé à la prochaine action.");
      }
    });
    return () => { generation++; unsubscribe(); };
  }, [api, isPlayerMode, remoteRequest, remoteRunId]);

  useEffect(() => {
    if (!isPlayerMode && !showAdminOperations) {
      setRemoteCollection((current) => ({ ...current, loading: false, error: "" }));
      return;
    }
    const controller = new AbortController();
    if (cardOperation.current || cardRecoveryRef.current) return;
    const generation = cardSyncGeneration.current;
    remoteInventoryVerifiedRef.current = false;
    setRemoteHeritageVerified(false);
    setRemoteCollection(current => ({ ...current, loading: true, error: "" }));
    const bootstrapUrl = isPlayerMode
      ? "/api/arena/placard/bootstrap"
      : "/api/admin/placard/bootstrap";
    void api.request(bootstrapUrl, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json() as {
          error?: string;
          warnings?: string[];
          readiness?: typeof launchReadiness;
          seasonRewards?: typeof seasonRewardPreview;
          seasonRollover?: typeof seasonRolloverPreview;
          notebookRewards?: typeof notebookRewardPreview;
          heritage?: null | {
            collectionActive?: boolean;
            purchaseDrawsLive?: boolean;
            cards?: Array<{
              code?: string;
              name?: string;
              timing?: KqHeritageCard["timing"];
              effectCode?: KqHeritageCard["effect"];
              description?: string;
              imageUrl?: string;
              ownedCopies?: number;
              isActive?: boolean;
              producerId?: string | null;
              producerName?: string;
              producerNames?: string[];
            }>;
            eligiblePurchaseUnits?: number;
            attributedPurchaseUnits?: number;
            pendingPurchaseUnits?: number;
            fragmentBalance?: number;
          };
          collection?: null | {
            ownerFound?: boolean;
            collectionActive?: boolean;
            inventory?: Record<string, number>;
            availableInventory?: Record<string, number>;
            cards?: unknown[];
            cultureTokenBalance?: number;
          };
          buddieRotation?: KqBuddieRotation | null;
          ownedBuddieCodes?: string[];
          ownedBuddies?: Array<{ code: string; imageUrl?: string; ownedCopies?: number }>;
          routePlan?: KqRoutePlan | null;
          playerSession?: PlayerSessionPayload | null;
        };
        if (controller.signal.aborted || generation !== cardSyncGeneration.current) return;
        if (!response.ok) throw new Error(payload.error || "Initialisation de Kanab Quest indisponible.");
        setBuddieRotation(payload.buddieRotation ?? payload.playerSession?.buddieRotation ?? null);
        if ((payload.warnings?.length ?? 0) > 0) setRemoteNotice(payload.warnings!.join(" · "));
        setLaunchReadiness(showAdminOperations ? payload.readiness ?? null : null);
        setSeasonRewardPreview(showAdminOperations ? payload.seasonRewards ?? null : null);
        setSeasonRolloverPreview(showAdminOperations ? payload.seasonRollover ?? null : null);
        setNotebookRewardPreview(showAdminOperations ? payload.notebookRewards ?? null : null);
        const heritage = payload.heritage ?? {};
        const verifiedHeritages = getKqVerifiedPreparationHeritages(heritage.cards);
        setRemoteHeritageVerified(verifiedHeritages !== null);
        const heritageCards = (Array.isArray(heritage.cards) ? heritage.cards : []).flatMap((card) => {
          if (!card || typeof card !== "object") return [];
          const code = String(card.code ?? "");
          const name = String(card.name ?? "");
          const description = String(card.description ?? "");
          if (!code || !name || !description || !card.timing || !card.effectCode) return [];
          return [{
            code,
            name,
            timing: card.timing,
            effect: card.effectCode,
            description,
            imageUrl: String(card.imageUrl ?? ""),
            ...(card.producerId ? { producerId: String(card.producerId) } : {}),
            producerName: String(card.producerName ?? ""),
            producerNames: (card.producerNames ?? []).map(String).filter(Boolean),
            isActive: card.isActive === true,
            ownedCopies: Number(card.ownedCopies ?? 0),
          } satisfies RemoteHeritageCard];
        });
        setRemoteHeritageCards(heritageCards);
        setRemoteHeritageOwnedCodes(verifiedHeritages ?? []);
        setRemoteHeritageProducerNames(Object.fromEntries(heritageCards.flatMap((card) => {
          return card.code ? [[card.code, card.producerNames]] : [];
        })));
        const collection = payload.collection ?? {};
        if (isPlayerMode) {
          setRoutePlan(payload.routePlan ?? null);
          const ownedCodes = (payload.ownedBuddieCodes ?? []).filter((code) =>
            KQ_BUDDIES.some((buddie) => buddie.code === code));
          setOwnedBuddieCodes(ownedCodes);
          setOwnedBuddieArtwork(Object.fromEntries((payload.ownedBuddies ?? []).map((buddie) => [
            buddie.code,
            { imageUrl: buddie.imageUrl ?? "", ownedCopies: Number(buddie.ownedCopies ?? 0) },
          ])));
          setSelectedBuddie((current) => ownedCodes.includes(current) ? current : ownedCodes[0] ?? current);
        }
        const inventory = collection.inventory;
        const availableInventory = collection.availableInventory ?? inventory;
        if (isVerifiedInventory(inventory) && isVerifiedInventory(availableInventory)) {
          remoteInventoryVerifiedRef.current = true;
          remoteInventoryRef.current = inventory;
          setRemoteInventory(inventory);
          remoteAvailableInventoryRef.current = availableInventory;
          setRemoteAvailableInventory(availableInventory);
          setRemoteCollection({
            loading: false,
            error: "",
            ownerFound: collection.ownerFound === true,
            collectionActive: collection.collectionActive === true,
            totalCopies: Object.values(inventory).reduce((sum, count) => sum + count, 0),
            cardCount: collection.cards?.length ?? 0,
            cultureTokenBalance: Math.max(0, Number(collection.cultureTokenBalance ?? 0)),
          });
        } else {
          setRemoteCollection(current => ({ ...current, loading: false, error: "Inventaire distant indisponible." }));
        }
        const sessionReusable = Boolean(payload.playerSession && (payload.playerSession.warnings?.length ?? 0) === 0);
        if (isPlayerMode && payload.playerSession && sessionReusable) {
          skipNextSessionFetchRef.current = true;
          const selectedSession = await resolveSelectedSession(payload.playerSession, controller.signal);
          if (controller.signal.aborted || generation !== cardSyncGeneration.current) return;
          applyOfficialSessionPayload(selectedSession);
          const warnings = [...(payload.warnings ?? []), ...(payload.playerSession.warnings ?? [])];
          if (warnings.length > 0) setRemoteNotice(warnings.join(" · "));
        }
        if (isPlayerMode && !controller.signal.aborted) {
          const progressReusable = sessionReusable && canReuseKqBootstrapProgress(payload.playerSession?.progress);
          await refreshOfficialRanking(!progressReusable);
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || generation !== cardSyncGeneration.current) return;
        if (error instanceof DOMException && error.name === "AbortError") return;
        const message = error instanceof Error ? error.message : "Initialisation de Kanab Quest indisponible.";
        if (isPlayerMode) { setSelectionError(message); setSelectionReady(true); }
        setRemoteNotice(message);
        setRemoteCollection((current) => ({ ...current, loading: false, error: message }));
      });
    return () => controller.abort();
  }, [api, applyOfficialSessionPayload, collectionRefreshNonce, isPlayerMode, refreshOfficialRanking, resolveSelectedSession, showAdminOperations]);

  useEffect(() => {
    if (remoteBurnsEnabled && remoteCollection.loading) return;
    if (cardOperation.current || cardRecoveryRef.current) return;
    const generation = cardSyncGeneration.current;
    if (!remoteBurnsEnabled || !remoteCollection.ownerFound) {
      setOfficialFlowers([]);
      setOfficialBattles([]);
      return;
    }
    if (isPlayerMode && skipNextSessionFetchRef.current) {
      skipNextSessionFetchRef.current = false;
      return;
    }
    const controller = new AbortController();
    setRemoteAction("game");
    const sessionUrl = isPlayerMode
      ? "/api/arena/placard/session"
      : "/api/admin/placard/session";
    void api.request(sessionUrl, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json() as {
          error?: string;
          warnings?: string[];
          buddieRotation?: KqBuddieRotation | null;
          activeRun?: Awaited<ReturnType<typeof getKqRemoteActiveRun>>["activeRun"];
          activeRuns?: NonNullable<PlayerSessionPayload["activeRun"]>[];
          flowers?: KqOfficialFlower[];
          battles?: KqOfficialBattle[];
          progress?: OfficialRankProgress | null;
        };
        if (controller.signal.aborted || generation !== cardSyncGeneration.current) return;
        if (!response.ok) throw new Error(payload.error || "Session Kanab Quest indisponible.");
        const selectedSession = await resolveSelectedSession(payload, controller.signal);
        if (controller.signal.aborted || generation !== cardSyncGeneration.current) return;
        applyOfficialSessionPayload(selectedSession);
      })
      .catch((error: unknown) => {
        if (generation !== cardSyncGeneration.current) return;
        if (error instanceof DOMException && error.name === "AbortError") return;
        const message = error instanceof Error ? error.message : "Session Kanab Quest indisponible.";
        if (isPlayerMode) { setSelectionError(message); setSelectionReady(true); }
        setRemoteNotice(message);
      })
      .finally(() => { if (generation === cardSyncGeneration.current) setRemoteAction(null); });
    return () => controller.abort();
  }, [api, applyOfficialSessionPayload, isPlayerMode, remoteBurnsEnabled, remoteCollection.loading, remoteCollection.ownerFound, resolveSelectedSession]);

  useEffect(() => {
    if (!remoteBurnsEnabled || !queuedFlowerIdsKey) return;
    let active = true;
    const queuedIds = new Set(queuedFlowerIdsKey.split(","));
    const refreshQueue = async () => {
      try {
        const queuedFlowerId = queuedFlowerIdsKey.split(",")[0];
        const matchAttempt = await pollKqRemoteRandomBattleQueue(queuedFlowerId, remoteRequest);
        // Waiting has not changed the collection: only reload after leaving the queue.
        if (!active || matchAttempt.matchStatus === "queued") return;
        const [flowersSnapshot, battlesSnapshot] = await Promise.all([
          getKqRemoteFlowers(remoteRequest),
          getKqRemoteBattles(remoteRequest),
        ]);
        if (!active) return;
        const resolvedBattle = battlesSnapshot.battles.find((candidate) => (
          queuedIds.has(candidate.playerFlower.id) && candidate.status === "verdict"
        ));
        setOfficialFlowers(flowersSnapshot.flowers);
        setOfficialBattles(battlesSnapshot.battles);
        setRecentBattlesLoaded(true);
        if (resolvedBattle) {
          setRemoteNotice(`${resolvedBattle.winner === "player" ? "Victoire" : "Défaite"} · la file aléatoire a trouvé un adversaire et les deux Fleurs ont été brûlées.`);
          await refreshOfficialRanking();
        } else if (matchAttempt?.matchStatus === "matched") {
          setRemoteNotice("Adversaire aléatoire trouvé. Le duel est verrouillé et le jury termine son verdict.");
        }
      } catch {
        // La file reste durable côté serveur ; une prochaine vérification reprendra.
      }
    };
    const stopPolling = startArenaVisiblePolling(refreshQueue);
    return () => {
      active = false;
      stopPolling();
    };
  }, [queuedFlowerIdsKey, refreshOfficialRanking, remoteBurnsEnabled, remoteRequest]);

  useEffect(() => {
    if (!remoteBurnsEnabled || viewMode !== "arena" || !curingFlowersNeedRefresh) return;
    let active = true;
    const stopPolling = startArenaVisiblePolling(async () => {
      const snapshot = await getKqRemoteFlowers(remoteRequest);
      if (active) setOfficialFlowers(snapshot.flowers);
    });
    return () => { active = false; stopPolling(); };
  }, [curingFlowersNeedRefresh, remoteBurnsEnabled, remoteRequest, viewMode]);

  useEffect(() => {
    if (hydrated && !isPlayerMode && savedLocalRoll.current !== state) void repositoryRef.current?.saveGame(state);
  }, [hydrated, isPlayerMode, state]);

  useEffect(() => {
    if (!hydrated || isPlayerMode) return;
    void repositoryRef.current?.saveBattle(battle);
  }, [battle, hydrated, isPlayerMode]);

  useEffect(() => {
    if (hydrated && !isPlayerMode) void repositoryRef.current?.saveRanking(rankProfile);
  }, [hydrated, isPlayerMode, rankProfile]);

  useEffect(() => {
    if (hydrated && !isPlayerMode) void repositoryRef.current?.saveInventory(inventory);
  }, [hydrated, inventory, isPlayerMode]);

  useEffect(() => {
    if (!hydrated || !tutorial) return;
    tutorial.storage.setItem("setup-open", setupOpen ? "1" : "0");
    tutorial.onProgress({ game: state, battle, setupOpen, revealedRounds });
  }, [battle, hydrated, revealedRounds, setupOpen, state, tutorial]);

  useEffect(() => {
    if (!hydrated || !tutorial) return;
    tutorial.storage.setItem("preparation", JSON.stringify({ buddie: selectedBuddie, cards: selectedCards, heritage: selectedHeritage, energy: energyMode }));
  }, [energyMode, hydrated, selectedBuddie, selectedCards, selectedHeritage, tutorial]);

  useEffect(() => {
    if (!hydrated || !setupOpen || viewMode === "arena"
      || browseAllRuns && (cultureSection === "active" || !cultureSection && !chooseVariety && activeRuns.length > 0)
      || isPlayerMode && (!selectionReady || selectionError || remoteRunId || (!individualLaunch && activeRuns.length > 0))) return;
    if (remoteBurnsEnabled && (remoteCollection.loading || remoteCollection.error || !remoteInventoryVerifiedRef.current)) return;
    const current = { deckCodes: selectedCards, heritageCode: selectedHeritage || null };
    const reconciled = reconcileKqPreparationSelection(current,
      remoteBurnsEnabled ? remoteAvailableInventory : inventory,
      remoteBurnsEnabled && remoteHeritageVerified ? remoteHeritageOwnedCodes : null);
    if (reconciled.removedCopies || reconciled.removedHeritage) {
      if (reconciled.removedCopies) setSelectedCards(reconciled.selection.deckCodes);
      if (reconciled.removedHeritage) setSelectedHeritage("");
      if (reconciled.removedCopies) setPreparationNotice(reconciled.removedCopies === 1
        ? "1 copie de soutien indisponible retirée." : `${reconciled.removedCopies} copies de soutien indisponibles retirées.`);
      if (reconciled.removedHeritage) setHeritageNotice("L’Héritage indisponible a été retiré de la préparation.");
      return;
    }
    const signature = JSON.stringify(current);
    if (publishedPreparation.current === signature) return;
    publishedPreparation.current = signature;
    preparationCallbacks.current.change?.({ deckCodes: [...selectedCards], heritageCode: current.heritageCode });
  }, [activeRuns.length, browseAllRuns, chooseVariety, cultureSection, hydrated, individualLaunch, inventory, isPlayerMode, remoteAvailableInventory, remoteBurnsEnabled, remoteCollection.error, remoteCollection.loading, remoteHeritageOwnedCodes, remoteHeritageVerified, remoteRunId, selectedCards, selectedHeritage, selectionError, selectionReady, setupOpen, viewMode]);

  useEffect(() => () => {
    rollPresentation.current?.abort();
    if (verdictTimerRef.current) window.clearTimeout(verdictTimerRef.current);
  }, []);

  useEffect(() => {
    const refreshDailyChallenges = () => setDailyChallenges((current) => {
      const next = getKqDailyChallenges();
      return current[0]?.dayKey === next[0]?.dayKey ? current : next;
    });
    refreshDailyChallenges();
    const timer = window.setInterval(refreshDailyChallenges, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (battle?.status !== "verdict" || revealedRounds >= battle.rounds.length) return;
    verdictTimerRef.current = window.setTimeout(() => setRevealedRounds((count) => count + 1), revealedRounds === 0 ? 250 : 650);
    return () => {
      if (verdictTimerRef.current) window.clearTimeout(verdictTimerRef.current);
      verdictTimerRef.current = null;
    };
  }, [battle, revealedRounds]);

  const situation = state.phase === "complete" ? null : getKqSituation(state);
  const situationArtwork = getKqSituationArtwork(situation?.code ?? "", Boolean(state.powerOutage))
    ?? STAGE_ILLUSTRATIONS[KQ_STAGES[state.stageIndex]];
  const activeInventory = remoteBurnsEnabled ? setupOpen ? remoteAvailableInventory : remoteInventory : inventory;
  const preview = previewKqResolution(state);
  const turnPreview = useMemo(() => getKqTurnPreview(state), [state]);
  const claimedChallengeCodes = isPlayerMode
    ? officialRankProgress?.claimedChallengeCodes ?? []
    : rankProfile.claimedChallengeCodes;
  const rewardableDailyChallenges = dailyChallenges.filter((challenge) => !claimedChallengeCodes.includes(challenge.claimKey));
  const remainingDailyChallengePoints = getKqRemainingDailyChallengePoints(dailyChallenges, claimedChallengeCodes);
  const cardChoices = useMemo(() => getKqPlayerCardChoices(state, activeInventory), [state, activeInventory]);
  const handStockKnown = !remoteBurnsEnabled || (!remoteCollection.loading && !remoteCollection.error && remoteInventoryVerifiedRef.current && !cardRecovery);
  const lastPlayedCard = KQ_CARDS.find(card => card.code === state.playedThisStage.at(-1));
  const lastCardEffect = lastPlayedCard && state.effectNotices?.findLast(notice => notice.startsWith(`${lastPlayedCard.name} :`) || notice.startsWith(`${lastPlayedCard.name} activée :`));
  const actionHintsBusy = Boolean(cardRecovery) || Boolean(pendingBurnCode) || remoteAction !== null || careBusy || rolling || diceVisualSyncing;
  const playableActionCount = actionHintsBusy || (remoteBurnsEnabled && (remoteCollection.loading || Boolean(remoteCollection.error) || !remoteInventoryVerifiedRef.current)) ? null : cardChoices.playableCount;
  const careActionCount = !actionHintsBusy && careAvailability?.scope === getKqCareAvailabilityScope(state, remoteRunId) ? careAvailability.count : null;
  const availableCards = [...cardChoices.choices].sort((left, right) => Number(right.allowed) - Number(left.allowed)
    || Number(Boolean(situation && doesKqCardMatchSituation(right.card, situation))) - Number(Boolean(situation && doesKqCardMatchSituation(left.card, situation))))
    .map(choice => choice.card);
  const handFilterScope = `${remoteRunId ?? state.seed}:${state.stageIndex}:${state.phase}`;
  const handFilter = !handStockKnown || cardChoices.playableCount === 0 ? "all"
    : handFilterChoice?.scope === handFilterScope ? handFilterChoice.value : "playable";
  const displayedCards = handFilter === "all" ? availableCards
    : availableCards.filter(card => getKqPlayerCardPermission(state, card, activeInventory[card.code] ?? 0).allowed);
  const handCodes = useMemo(() => getKqHandCodes(state), [state]);
  const supportDeckSize = state.deckCodes.filter((code) => !["substrate", "pbi"].includes(KQ_CARDS.find((card) => card.code === code)?.category ?? "")).length;
  const burnedSupportCount = state.usedCards.filter((code) => !["substrate", "pbi"].includes(KQ_CARDS.find((card) => card.code === code)?.category ?? "")).length;
  const handAdjustmentBusy = remoteAction !== null || careBusy || rolling || diceVisualSyncing || (remoteBurnsEnabled && remoteCollection.loading);
  const cycleRefreshPaused = handAdjustmentBusy || contractBusy || Boolean(careChoice || pendingBurnCode || cardRecovery || pendingStart);
  const zoneActionBusy = remoteAction !== null || careBusy || contractBusy || rolling || diceVisualSyncing;
  useEffect(() => {
    onZoneActionBusy?.(zoneActionBusy);
    return () => onZoneActionBusy?.(false);
  }, [onZoneActionBusy, zoneActionBusy]);
  const hasTimedRuns = Boolean((state.phase !== "complete" && state.cultureCycle) || activeRuns.some(run => run.state.cultureCycle));
  const nextEvents = [getKqNextConfirmedCultureEvent(cycleView), ...activeRuns.filter(run => run.runId !== remoteRunId)
    .map(run => getKqNextConfirmedCultureEvent(run.state.cultureCycle))];
  const nextCycleBoundary = Math.min(cycleDrying ? dryingReadyTime : Infinity, ...nextEvents.flatMap(event => event
    ? [Date.parse(event.status === "available" ? event.closesAt : event.opensAt)] : []));
  const cycleRefreshInterval = Math.max(1_000, Math.min(60_000, nextCycleBoundary - cycleNowMs));
  const cycleRefreshDelay = useRef(cycleRefreshInterval);
  useLayoutEffect(() => { cycleRefreshDelay.current = cycleRefreshInterval; }, [cycleRefreshInterval]);
  const cycleRunUpdatedAt = useRef<string>(undefined);
  useEffect(() => {
    if (!remoteBurnsEnabled || practiceSession || viewMode === "arena" || !hasTimedRuns || cycleRefreshPaused) return;
    const controller = new AbortController();
    const request: typeof fetch = (input, init) => remoteRequest(input, { ...init, signal: controller.signal });
    const polling = startArenaVisiblePolling(async () => {
      if (document.querySelector("dialog[open], [data-buddie-variety-popover]") || cardOperation.current || rollInFlightRef.current) return;
      const generation = cardSyncGeneration.current;
      const snapshot: Awaited<ReturnType<typeof getKqRemoteActiveRun>> & Pick<PlayerSessionPayload, "cutoverAt"> = await getKqRemoteActiveRun(request, remoteRunId ? { runId: remoteRunId } : {});
      if (controller.signal.aborted || generation !== cardSyncGeneration.current || cardOperation.current || rollInFlightRef.current
        || document.querySelector("dialog[open], [data-buddie-variety-popover]")) return;
      const nowMs = Date.parse(snapshot.serverNow ?? "");
      if (Number.isFinite(nowMs)) setFarmClock(current => ({ nowMs, origin: snapshot.businessStartedAt ?? current?.origin ?? null,
        cutoverAt: snapshot.cutoverAt === undefined ? current?.cutoverAt : snapshot.cutoverAt }));
      setActiveRuns(snapshot.activeRuns);
      const refreshed = snapshot.activeRun;
      if (remoteRunId && refreshed?.runId === remoteRunId && refreshed.state.cultureCycle && refreshed.updatedAt !== cycleRunUpdatedAt.current) {
        cycleRunUpdatedAt.current = refreshed.updatedAt;
        setState(refreshed.state);
      }
    }, () => cycleRefreshDelay.current);
    return () => { controller.abort(); polling(); };
  }, [cycleRefreshPaused, hasTimedRuns, practiceSession, remoteBurnsEnabled, remoteRequest, remoteRunId, viewMode]);
  const handAdjustmentBlockedReason = cardRecovery ? "Vérifie la culture avant d’ajuster ta main."
    : pendingBurnCode ? "Ferme la carte consultée avant d’ajuster ta main."
      : rolling || diceVisualSyncing ? "Attends la fin du lancer."
        : remoteAction !== null || careBusy ? "Attends la confirmation en cours."
          : remoteBurnsEnabled && remoteCollection.loading ? "Attends la fin du chargement de ta culture." : undefined;
  const handAdjustmentScope = JSON.stringify([remoteRunId, state.startedAt, state.seed, state.stageIndex, state.phase,
    state.preparationPlayed, state.playedThisStage, state.heritageCode, state.heritageUsed, state.handRedrawsUsed, handCodes, state.heritageReserveCodes,
    Boolean(cardRecovery), Boolean(pendingBurnCode), handAdjustmentBusy]);

  const diceScope = JSON.stringify([remoteRunId, state.startedAt, state.seed, state.stageIndex]);
  useLayoutEffect(() => {
    if (!rolling && state.phase === "rolled" && (directDiceResult || reducedMotion) && lastRollPress.current !== -Infinity) {
      // On a slow touch device the confirmation can be painted well after the
      // first contact. Protect the new action from a queued second contact.
      lastRollPress.current = performance.now();
    }
  }, [directDiceResult, reducedMotion, rolling, state.phase]);
  useEffect(() => {
    if (!rolling && focusAfterDiceSkip.current) {
      focusAfterDiceSkip.current = false;
      gameViewportRef.current?.querySelector<HTMLElement>("[data-culture-result]")?.focus({ preventScroll: true });
    }
  }, [gameViewportRef, rolling]);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motionChanged = () => {
      setReducedMotion(media.matches);
      if (media.matches) rollPresentation.current?.abort();
    };
    const finishHidden = () => { if (document.hidden) rollPresentation.current?.abort(); };
    motionChanged();
    media.addEventListener("change", motionChanged);
    document.addEventListener("visibilitychange", finishHidden);
    return () => {
      media.removeEventListener("change", motionChanged);
      document.removeEventListener("visibilitychange", finishHidden);
    };
  }, []);

  useLayoutEffect(() => {
    const renderer = physicsDiceRef.current;
    if (rolling) return;
    if (!renderer || !physicsDiceActive || !state.dice || state.phase === "prepare") {
      displayedDiceScope.current = "";
      if (state.phase === "prepare") renderer?.rest();
      setDiceVisualSyncing(false);
      return;
    }
    const values = state.bonusDie ? [...state.dice, state.bonusDie] : [...state.dice];
    const controller = new AbortController();
    const sameThrow = displayedDiceScope.current === diceScope;
    setDiceVisualSyncing(true);
    void playKqDiceAnimation(() => renderer.sync(values, sameThrow), undefined, controller.signal).then(ok => {
      if (controller.signal.aborted) return;
      if (ok && (state.phase !== "resolved" || renderer.reveal(values))) displayedDiceScope.current = diceScope;
      else setDiceStatus("error");
      setDiceVisualSyncing(false);
    });
    return () => controller.abort();
  }, [physicsDiceActive, diceScope, rolling, state.bonusDie, state.dice, state.phase]);

  const presentConfirmedAction = (next: KqGameState) => {
    if (!lifecycle.current.mounted || currentPresentationView.current === "arena" || document.visibilityState !== "visible") return;
    const identity = next.campaign?.id ?? `${next.startedAt}:${next.seed}`;
    if (state.phase !== "complete" && next.phase === "complete" && !isKqCultureDead(next)) {
      setFreshHarvestKey(identity);
    }
  };

  const applyGameAction = async (action: "roll" | "observe" | "resolve" | "advance" | "redraw" | "heritage", dryingMethod?: KqDryingMethod): Promise<KqGameState | null> => {
    if (careBusy || cardOperation.current || cardRecoveryRef.current) return null;
    const context = cardContext.current;
    setGameActionError("");
    if (!remoteBurnsEnabled) {
      if (action === "observe") return null;
      const next = action === "roll" ? rollKqDice(state) : action === "resolve" ? resolveKqStage(state) : action === "advance" ? advanceKqStage(state) : action === "redraw" ? redrawKqHand(state) : activateKqHeritage(state);
      const nextState = tutorial ? assistKqPlayableLesson(next) : next;
      if (action === "roll") {
        await repositoryRef.current?.saveGame(nextState);
        savedLocalRoll.current = nextState;
        if (!lifecycle.current.mounted || context !== cardContext.current) return null;
      }
      setState(nextState);
      presentConfirmedAction(nextState);
      return nextState;
    }
    if ((remoteAction !== null || careBusy)) return null;
    if (!remoteRunId) {
      setGameActionError("La culture n’est plus synchronisée. Actualise-la avant de continuer.");
      return null;
    }
    setRemoteAction("game");
    try {
      const result = await applyKqRemoteAction(remoteRunId, action, remoteRequest, {
        expectedStageIndex: state.stageIndex,
        ...(!state.campaign && isPlayerMode && state.warehouse?.version === 2 && state.warehouse.zoneId
          ? { expectedZoneId: initialZoneId ?? state.warehouse.zoneId } : {}),
        ...(dryingMethod ? { dryingMethod } : {}), ...((action === "roll" || action === "observe") && cultureWorkEnabled ? { workChoice: cultureWork.choice } : {}),
      });
      if (!lifecycle.current.mounted || context !== cardContext.current) return null;
      setState(result.state);
      if (result.state.cultureCycle) cycleRunUpdatedAt.current = undefined;
      const nowMs = Date.parse(result.serverNow ?? "");
      if (Number.isFinite(nowMs)) setFarmClock(current => ({ ...current, nowMs, origin: current?.origin ?? null }));
      presentConfirmedAction(result.state);
      if (result.state.phase === "complete") {
        setRemoteRunId(null);
        (isolatedStorage?.session ?? window.sessionStorage).removeItem(`${sessionStoragePrefix}-remote-run-id`);
      }
      if (isKqCultureDead(result.state)) {
        setPersistedFlowerId(null);
        (isolatedStorage?.session ?? window.sessionStorage).removeItem(`${sessionStoragePrefix}-remote-flower-id`);
      }
      const firstFlower = result.persistedFlower ?? result.persistedFlowers?.[0];
      if (isPlayerMode && !practiceSession && !result.replayed && result.state.phase === "complete") {
        const flowers = result.persistedFlowers ?? (result.persistedFlower ? [result.persistedFlower] : []);
        for (const flower of flowers) {
          if (flower.id && flower.status === "available" && Number.isFinite(Date.parse(flower.createdAt))) {
            void measureKqGameMilestone("jeu_recolte_confirmee", flower.id);
          }
        }
      }
      if (firstFlower?.id) {
        setPersistedFlowerId(firstFlower.id);
        (isolatedStorage?.session ?? window.sessionStorage).setItem(`${sessionStoragePrefix}-remote-flower-id`, firstFlower.id);
        const refreshed = await getKqRemoteFlowers(remoteRequest);
        setOfficialFlowers(refreshed.flowers);
      }
      setRemoteNotice(action === "roll" ? "Lancer confirmé par le serveur." : action === "observe" ? "Vérification enregistrée." : "");
      return result.state;
    } catch (error) {
      if (!lifecycle.current.mounted || context !== cardContext.current) return null;
      if (action === "roll" || action === "observe" || action === "resolve" && farmObservation) {
        // A disconnected response can follow a successful transaction. Read the
        // selected run once, without replaying the action or charging its work.
        const snapshot = await getKqRemoteActiveRun(remoteRequest, { runId: remoteRunId }).catch(() => null);
        if (!lifecycle.current.mounted || context !== cardContext.current) return null;
        const stored = snapshot?.activeRun;
        if (stored?.runId === remoteRunId && (action === "resolve" ? hasRecoveredFarmBilan(state, stored.state)
          : stored.state.stageIndex === state.stageIndex && (action === "observe" || stored.state.dice) && stored.state.phase !== "prepare")) {
          setState(stored.state);
          setRemoteNotice(action === "resolve" ? "Bilan déjà enregistré · retrouvé sans nouvelle action." : action === "observe" ? "Vérification retrouvée dans la culture enregistrée." : "Lancer retrouvé dans la culture enregistrée.");
          return stored.state;
        }
      }
      const message = error instanceof Error ? error.message : "Synchronisation impossible.";
      setRemoteNotice(message);
      setGameActionError(message);
      return null;
    } finally {
      if (lifecycle.current.mounted && context === cardContext.current) {
        setRemoteAction(null);
        if (cultureWorkEnabled && (action === "roll" || action === "observe")) cultureWork.refresh();
      }
    }
  };

  const adjustHand = async (exchange?: { handIndex: number; reserveIndex: number }): Promise<boolean> => {
    if (cardOperation.current || cardRecoveryRef.current || rollInFlightRef.current || pendingBurnCode || handAdjustmentBusy) return false;
    const permission = exchange ? canSwapKqHeritageHandCard(state, exchange.handIndex, exchange.reserveIndex) : canRedrawKqHand(state);
    if (!permission.allowed) throw new Error(permission.reason);
    if (remoteBurnsEnabled && !remoteRunId) throw new Error("La culture n’est plus synchronisée. Actualise-la avant de continuer.");
    // The synchronous lock also suspends card plays, care and stale background reads.
    // Repeating a swap while its first response is pending could undo that swap.
    cardOperation.current = true;
    const generation = ++cardSyncGeneration.current;
    setRemoteAction("game");
    setRemoteNotice("");
    setGameActionError("");
    try {
      let nextState: KqGameState;
      if (remoteBurnsEnabled && remoteRunId) {
        const result = exchange
          ? await swapKqRemoteHeritageCard(remoteRunId, exchange.handIndex, exchange.reserveIndex, remoteRequest, state.stageIndex)
          : await applyKqRemoteAction(remoteRunId, "redraw", remoteRequest, { expectedStageIndex: state.stageIndex });
        nextState = result.state;
      } else {
        const next = exchange ? swapKqHeritageHandCard(state, exchange.handIndex, exchange.reserveIndex) : redrawKqHand(state);
        nextState = tutorial ? assistKqPlayableLesson(next) : next;
        await repositoryRef.current?.saveGame(nextState);
      }
      if (!lifecycle.current.mounted || generation !== cardSyncGeneration.current) return false;
      setState(nextState);
      return true;
    } catch (error) {
      if (!lifecycle.current.mounted || generation !== cardSyncGeneration.current) return false;
      throw error instanceof Error ? error : new Error("La confirmation n’a pas été reçue. Actualise la culture avant de réessayer.");
    } finally {
      if (generation === cardSyncGeneration.current) {
        cardOperation.current = false;
        setRemoteAction(null);
      }
    }
  };

  const roll = async () => {
    if (cardOperation.current || cardRecoveryRef.current || rollInFlightRef.current || rolling || remoteAction !== null || careBusy || state.phase !== "prepare" || cultureRollBlocked
      || (cycleView && (cycleDrying || (state.stageIndex < 5 && !cycleDecisionAvailable)))) return;
    rollInFlightRef.current = true;
    cardSyncGeneration.current += 1;
    const presentation = new AbortController();
    rollPresentation.current = presentation;
    if (gameViewportRef.current && diceTrayRef.current) keepDiceInView(gameViewportRef.current, diceTrayRef.current, presentation.signal);
    setRolling(true);
    setDiceMotionPhase("preparing");
    let renderer = staticDice ? null : physicsDiceRef.current;
    try {
      renderer?.gather(fastDice);
    } catch {
      renderer = null;
      setDiceStatus("error");
    }
    try {
      const confirmed = await applyGameAction("roll");
      if (!confirmed?.dice || confirmed.phase !== "rolled" || presentation.signal.aborted || !lifecycle.current.mounted) return;
      if (!renderer || renderer !== physicsDiceRef.current || document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const values = confirmed.bonusDie ? [...confirmed.dice, confirmed.bonusDie] : [...confirmed.dice];
      const completed = await playKqDiceAnimation(() => renderer.roll(values, phase => {
        if (!presentation.signal.aborted && lifecycle.current.mounted) setDiceMotionPhase(phase);
      }, fastDice, presentation.signal), undefined, presentation.signal);
      if (rollPresentation.current !== presentation || !lifecycle.current.mounted) return;
      if (!completed) {
        renderer.finish();
        if (!presentation.signal.aborted) setDiceStatus("error");
      }
      displayedDiceScope.current = diceScope;
    } catch (error) {
      if (!presentation.signal.aborted && lifecycle.current.mounted) setGameActionError(error instanceof Error ? error.message : "Le lancer est indisponible. Actualise la culture.");
    } finally {
      presentation.abort();
      if (rollPresentation.current === presentation) {
        rollInFlightRef.current = false;
        rollPresentation.current = null;
        if (lifecycle.current.mounted) {
          setRolling(false);
          setDiceMotionPhase("idle");
        }
      }
    }
  };

  const finishDiceMotion = () => {
    physicsDiceRef.current?.finish();
    rollPresentation.current?.abort();
  };

  const setDicePreference = (mode: string) => {
    const direct = mode === "direct";
    const fast = mode === "fast";
    setDirectDiceResult(direct);
    setFastDice(fast);
    if (direct) finishDiceMotion();
    try {
      const storage = tutorial?.storage ?? isolatedStorage?.persistent ?? window.localStorage;
      storage.setItem("kq-dice-direct-result", direct ? "1" : "0");
      storage.setItem("kq-dice-fast", fast ? "1" : "0");
    } catch { /* The choice still applies to this session. */ }
  };

  const reset = () => {
    if (careBusy || cardOperation.current || cardRecoveryRef.current) return;
    if (isPlayerMode && remoteRunId && state.phase !== "complete") {
      setRemoteNotice("Ta culture officielle est toujours active. Termine-la avant d’en préparer une nouvelle.");
      return;
    }
    setCulturePanel("play");
    setCultureRecapPanel("harvest");
    if (isPlayerMode && onOpenRun && ((initialRunId && initialZoneId)
      || (viewMode === "game" && !practiceSession && state.phase === "complete"))) {
      onOpenRun({ zoneId: zoneContext?.id ?? initialZoneId });
      return;
    }
    setBattle(null);
    setRolling(false);
    setSelectedCards((current) => sanitizeKqDeckSelection(current, activeInventory));
    setSetupOpen(true);
    setPersistedFlowerId(null);
    if (!tutorial) (isolatedStorage?.session ?? window.sessionStorage).removeItem(`${sessionStoragePrefix}-remote-flower-id`);
  };

  const setRemoteMode = (enabled: boolean) => {
    if (isPlayerMode || tutorial || cardOperation.current || cardRecoveryRef.current) return;
    setRemoteBurnsEnabled(enabled);
    if (enabled && selectedHeritage && !remoteHeritageOwnedCodes.includes(selectedHeritage)) setSelectedHeritage("");
    setRemoteNotice(enabled
      ? "Mode officiel activé : chaque confirmation brûlera une vraie copie."
      : "Mode simulation locale : aucune copie enregistrée ne sera touchée.");
    (isolatedStorage?.session ?? window.sessionStorage).setItem(`${sessionStoragePrefix}-remote-burns`, enabled ? "1" : "0");
  };

  const juryRequest: typeof fetch = (input, init) => {
    const timeout = AbortSignal.timeout(20_000);
    return remoteRequest(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout });
  };

  const loadRecentBattles = async () => {
    if (recentBattlesLoading || matchmakingLoading) return;
    if (jurySelectionNotice.current?.contains(document.activeElement)) focusedFlowerId.current = null;
    setRecentBattlesLoading(true);
    setRecentBattlesError("");
    try {
      const result = await getKqRemoteBattles(juryRequest);
      if (!lifecycle.current.mounted) return;
      setOfficialBattles(result.battles);
      setRecentBattlesLoaded(true);
    } catch {
      if (lifecycle.current.mounted) setRecentBattlesError("L’historique n’a pas pu être chargé. Réessaie.");
    } finally {
      if (lifecycle.current.mounted) setRecentBattlesLoading(false);
    }
  };

  const reconcileJury = async () => {
    if (!lifecycle.current.mounted) return false;
    setJuryChecking(true);
    try {
      const [flowersSnapshot, battlesSnapshot] = await Promise.all([
        getKqRemoteFlowers(juryRequest), getKqRemoteBattles(juryRequest),
      ]);
      if (!lifecycle.current.mounted) return false;
      setOfficialFlowers(flowersSnapshot.flowers);
      setOfficialBattles(battlesSnapshot.battles);
      setRecentBattlesLoaded(true);
      const pending = juryPending.current;
      const resolved = battlesSnapshot.battles.find(item => item.id === pending?.battleId || (pending?.flowerId && item.playerFlower.id === pending.flowerId));
      const flower = flowersSnapshot.flowers.find(item => item.id === pending?.flowerId);
      if (resolved?.status === "verdict") {
        setRemoteNotice(`Le verdict est bien enregistré : ${resolved.winner === "player" ? "victoire" : "défaite"}. Retrouve les manches dans l’historique des duels.`);
        setPendingTrainingFlowerId(null); setPendingRandomQueueFlowerId(null); setPendingOfficialVerdictId(null);
        api.notify("kq:boosters-updated");
        setCollectionRefreshNonce(value => value + 1);
      } else if (resolved?.status === "locked" || flower?.status === "queued" || flower?.status === "locked") {
        setRemoteNotice(flower?.status === "queued" ? "Ta Fleur attend dans la file. Son état a été vérifié." : "Ton duel est enregistré. Le jury n’a pas encore terminé ; retrouve-le dans l’historique.");
        setPendingTrainingFlowerId(null); setPendingRandomQueueFlowerId(null);
      } else if (pending?.flowerId && (!flower || flower.status === "burned")) {
        setRemoteNotice("Ta Fleur a déjà été utilisée. Les récoltes et l’historique sont à jour.");
        setPendingTrainingFlowerId(null); setPendingRandomQueueFlowerId(null);
      } else {
        setRemoteNotice("État du jury vérifié. Aucun nouveau verdict n’est enregistré pour cette demande. Tu peux réessayer si ta Fleur est disponible.");
      }
      juryUncertain.current = false;
      juryPending.current = null;
      setJuryCheckNeeded(false);
      return true;
    } catch {
      if (lifecycle.current.mounted) setJuryCheckNeeded(true);
      return false;
    } finally {
      if (lifecycle.current.mounted) setJuryChecking(false);
    }
  };

  const juryRecovery = <aside className={styles.juryRecovery} role="status" data-jury-recovery>
    <p>La réponse du jury n’a pas pu être confirmée. L’action a peut-être déjà été enregistrée. Vérifie son résultat avant de recommencer.</p>
    <button type="button" disabled={juryChecking} onClick={() => void reconcileJury()}>{juryChecking ? "Vérification…" : "Vérifier le résultat"}</button>
  </aside>;

  const prepareAfterVerdict = () => {
    setOfficialBattleResult(null);
    setBotBattleResult(null);
    // Arena/game share this component instance. Update its screen before the
    // parent changes views, preserving a different culture still in progress.
    if (remoteRunId && state.phase !== "complete") setSetupOpen(false);
    else reset();
    onOpenGame?.();
  };

  const joinRandomBattleQueue = async (flowerId: string) => {
    if (juryMutationLock.current || juryUncertain.current) return;
    const readiness = getKqJuryReadiness(officialFlowers.find(flower => flower.id === flowerId));
    if (!readiness.ready) {
      setRemoteNotice(readiness.description);
      return;
    }
    juryMutationLock.current = true;
    juryPresentation.current = true;
    juryPending.current = { flowerId };
    setMatchmakingLoading(true);
    setRemoteNotice("");
    try {
      const result = await enqueueKqRemoteRandomBattle(flowerId, juryRequest);
      setPendingRandomQueueFlowerId(null);
      if (result.matchStatus === "queued") {
        setOfficialFlowers((flowers) => flowers.map((flower) => (
          flower.id === flowerId ? { ...flower, status: "queued", queuedAt: result.queuedAt } : flower
        )));
        setRemoteNotice(result.replayed
          ? "Cette Fleur attend déjà dans la file aléatoire. Tu peux encore la retirer."
          : "Fleur déposée dans la file aléatoire. Elle sera engagée et jugée automatiquement dès qu’une Fleur d’un autre joueur arrivera.");
        return;
      }

      const [flowersSnapshot, battlesSnapshot] = await Promise.all([
        getKqRemoteFlowers(juryRequest),
        getKqRemoteBattles(juryRequest),
      ]);
      setOfficialFlowers(flowersSnapshot.flowers);
      setOfficialBattles(battlesSnapshot.battles);
      setRecentBattlesLoaded(true);
      if (result.verdict) {
        const verdict = result.verdict;
        const matchedBattle = battlesSnapshot.battles.find((battle) => battle.id === verdict.battleId);
        if (juryPresentation.current) setOfficialBattleResult({
          battleId: verdict.battleId,
          playerFlowerId: matchedBattle?.playerFlower.id,
          winner: verdict.winner,
          burnedAt: verdict.burnedAt,
          experienceAwarded: verdict.experienceAwarded,
          rounds: verdict.rounds,
          playerVariety: matchedBattle?.playerFlower.variety ?? "Ta Fleur",
          opponentVariety: matchedBattle?.opponentFlower.variety ?? "Fleur adverse aléatoire",
          challengePoints: verdict.challengePoints,
          completedChallengeTitles: verdict.completedChallenges.map((challenge) => challenge.title),
          pvpBoosterGranted: verdict.pvpBoosterGranted,
          pvpBoosterCardCount: verdict.pvpBoosterCardCount,
          rankProfile: verdict.rankProfile,
        });
        setOfficialChallengeReward({
          points: verdict.challengePoints,
          titles: verdict.completedChallenges.map((challenge) => challenge.title),
        });
        if (verdict.pvpBoosterGranted) api.notify("kq:boosters-updated");
        setRemoteNotice(`${verdict.winner === "player" ? "Victoire" : "Défaite"} · adversaire tiré au hasard · les deux Fleurs ont été jugées puis brûlées.`);
        void refreshOfficialRanking().catch(() => undefined);
      } else {
        setRemoteNotice("Adversaire aléatoire trouvé. Le duel est verrouillé ; le jury peut être relancé depuis l’historique.");
      }
    } catch (error) {
      setRemoteNotice(error instanceof Error ? error.message : "File de duel indisponible.");
      juryUncertain.current = true; setJuryCheckNeeded(true);
      await reconcileJury();
    } finally {
      juryMutationLock.current = false;
      if (!juryUncertain.current) juryPending.current = null;
      setMatchmakingLoading(false);
    }
  };

  const leaveRandomBattleQueue = async (flowerId: string) => {
    if (juryMutationLock.current || juryUncertain.current) return;
    juryMutationLock.current = true;
    juryPresentation.current = true;
    juryPending.current = { flowerId };
    setMatchmakingLoading(true);
    setRemoteNotice("");
    try {
      const result = await leaveKqRemoteRandomBattleQueue(flowerId, juryRequest);
      setOfficialFlowers((flowers) => flowers.map((flower) => (
        flower.id === flowerId ? { ...flower, status: "available", queuedAt: null } : flower
      )));
      setRemoteNotice(result.left
        ? "Fleur retirée de la file : elle est de nouveau disponible."
        : "Cette Fleur n’était plus dans la file.");
    } catch (error) {
      setRemoteNotice(error instanceof Error ? error.message : "Sortie de file impossible.");
      juryUncertain.current = true; setJuryCheckNeeded(true);
      await reconcileJury();
    } finally {
      juryMutationLock.current = false;
      if (!juryUncertain.current) juryPending.current = null;
      setMatchmakingLoading(false);
    }
  };

  const confirmRemoteBattle = async () => {
    if (!pendingTrainingFlowerId) return;
    const trainingFlowerId = pendingTrainingFlowerId;
    if (juryMutationLock.current || juryUncertain.current) return;
    const readiness = getKqJuryReadiness(officialFlowers.find(flower => flower.id === trainingFlowerId));
    if (!readiness.ready) {
      setRemoteNotice(readiness.description);
      return;
    }
    juryMutationLock.current = true;
    juryPresentation.current = true;
    juryPending.current = { flowerId: trainingFlowerId };
    setMatchmakingLoading(true);
    try {
      const result = await finalizeKqRemoteBotBattle(trainingFlowerId, juryRequest);
      setOfficialFlowers((flowers) => flowers.filter((flower) => flower.id !== trainingFlowerId));
      const score = `${result.rounds.filter((round) => round.winner === "player").length}–${result.rounds.filter((round) => round.winner === "opponent").length}`;
      const opponentName = result.opponentFlower.ownerName || "Bot d’entraînement";
      if (juryPresentation.current) setBotBattleResult({
        battleId: result.battleId,
        playerFlowerId: trainingFlowerId,
        winner: result.winner,
        burnedAt: result.burnedAt,
        experienceAwarded: result.experienceAwarded,
        todayCount: result.todayCount,
        dailyLimit: result.dailyLimit,
        opponentName,
        varietyName: result.opponentFlower.variety,
        rounds: result.rounds,
        challengePoints: result.challengePoints,
        completedChallenges: result.completedChallenges,
        rewardCard: result.rewardCard,
      });
      if (result.rewardCard) {
        setRemoteInventory((current) => ({
          ...current,
          [result.rewardCard!.code]: (current[result.rewardCard!.code] ?? 0) + 1,
        }));
        setCollectionRefreshNonce((nonce) => nonce + 1);
      }
      const challengeReward = result.challengePoints > 0 ? ` · +${result.challengePoints} points de défis` : "";
      setRemoteNotice(`${result.winner === "player" ? "Victoire" : "Défaite"} contre ${opponentName} · ${score} · bot tiré au hasard · +${result.experienceAwarded.toLocaleString("fr-FR")} EXP d’Arène${challengeReward} · entraînement ${result.todayCount}/${result.dailyLimit}. Ta Fleur a été brûlée.`);
      setPendingTrainingFlowerId(null);
      try {
        const refreshed = await getKqRemoteBattles(juryRequest);
        setOfficialBattles(refreshed.battles);
        setRecentBattlesLoaded(true);
      } catch {
        // Le reçu affiché reste la source de vérité jusqu’au prochain rechargement.
      }
      void refreshOfficialRanking().catch(() => undefined);
    } catch (error) {
      setRemoteNotice(error instanceof Error ? error.message : "Verrouillage du duel impossible.");
      juryUncertain.current = true; setJuryCheckNeeded(true);
      await reconcileJury();
    } finally {
      juryMutationLock.current = false;
      if (!juryUncertain.current) juryPending.current = null;
      setMatchmakingLoading(false);
    }
  };

  const distributeSeasonRewards = async () => {
    if (!seasonRewardPreview?.rewardsLive || seasonDistributionPending) return;
    if (!window.confirm("Distribuer définitivement les récompenses de fin de saison aux joueurs éligibles ?")) return;
    setSeasonDistributionPending(true);
    setRemoteNotice("");
    try {
      const response = await api.request("/api/admin/placard/season-rewards", {
        method: "POST",
        headers: { "content-type": "application/json" },
      });
      const payload = await response.json() as {
        error?: string;
        live?: boolean;
        eligiblePlayers?: number;
        granted?: number;
        alreadyGranted?: number;
      };
      if (!response.ok) throw new Error(payload.error || "Distribution de saison impossible.");
      const granted = Number(payload.granted ?? 0);
      const alreadyGranted = Number(payload.alreadyGranted ?? 0);
      const eligiblePlayers = Number(payload.eligiblePlayers ?? 0);
      setSeasonRewardPreview((current) => current ? {
        ...current,
        eligiblePlayers,
        alreadyGranted: granted + alreadyGranted,
        pendingGrants: Math.max(0, eligiblePlayers - granted - alreadyGranted),
      } : current);
      setRemoteNotice(`${granted} récompense${granted > 1 ? "s" : ""} de saison attribuée${granted > 1 ? "s" : ""} · ${alreadyGranted} déjà traitée${alreadyGranted > 1 ? "s" : ""}.`);
    } catch (error) {
      setRemoteNotice(error instanceof Error ? error.message : "Distribution de saison impossible.");
    } finally {
      setSeasonDistributionPending(false);
    }
  };

  const runNotebookRetroBatch = async () => {
    if (!notebookRewardPreview?.rewardsLive || notebookRetroCursor === null || notebookRetroPending) return;
    if (notebookRetroCursor === 0 && !window.confirm("Lancer la rétro-attribution des badges Carnet déjà obtenus, par lots de 50 ?")) return;
    setNotebookRetroPending(true);
    setRemoteNotice("");
    try {
      const response = await api.request("/api/admin/placard/notebook-rewards", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cursor: notebookRetroCursor }),
      });
      const payload = await response.json() as {
        error?: string;
        processed?: number;
        granted?: number;
        alreadyGranted?: number;
        nextCursor?: number | null;
      };
      if (!response.ok) throw new Error(payload.error || "Rétro-attribution Carnet impossible.");
      setNotebookRetroCursor(payload.nextCursor ?? null);
      setRemoteNotice(`Lot Carnet traité · ${Number(payload.granted ?? 0)} nouvelle${Number(payload.granted ?? 0) > 1 ? "s" : ""} attribution${Number(payload.granted ?? 0) > 1 ? "s" : ""} · ${Number(payload.alreadyGranted ?? 0)} déjà reçue${Number(payload.alreadyGranted ?? 0) > 1 ? "s" : ""}.${payload.nextCursor == null ? " Rétro-attribution terminée." : " Un lot suivant est disponible."}`);
    } catch (error) {
      setRemoteNotice(error instanceof Error ? error.message : "Rétro-attribution Carnet impossible.");
    } finally {
      setNotebookRetroPending(false);
    }
  };

  const confirmOfficialVerdict = async () => {
    if (!pendingOfficialVerdictId) return;
    if (juryMutationLock.current || juryUncertain.current) return;
    juryMutationLock.current = true;
    juryPresentation.current = true;
    juryPending.current = { battleId: pendingOfficialVerdictId };
    setMatchmakingLoading(true);
    try {
      const verdict = await finalizeKqRemoteBattle(pendingOfficialVerdictId, juryRequest);
      const resolvedBattle = officialBattles.find((battle) => battle.id === verdict.battleId);
      // Replace confirmation and result together, before asynchronous refreshes,
      // so retiring the old overlay cannot dismiss the newly presented verdict.
      setPendingOfficialVerdictId(null);
      setOfficialBattles((battles) => battles.map((battle) => battle.id === verdict.battleId ? {
        ...battle, status: "verdict", rounds: verdict.rounds, winner: verdict.winner, verdictAt: verdict.burnedAt,
        playerFlower: { ...battle.playerFlower }, opponentFlower: { ...battle.opponentFlower },
      } : battle));
      if (juryPresentation.current) setOfficialBattleResult({
        battleId: verdict.battleId,
        playerFlowerId: resolvedBattle?.playerFlower.id,
        winner: verdict.winner,
        burnedAt: verdict.burnedAt,
        experienceAwarded: verdict.experienceAwarded,
        rounds: verdict.rounds,
        playerVariety: resolvedBattle?.playerFlower.variety ?? "Ta Fleur",
        opponentVariety: resolvedBattle?.opponentFlower.variety ?? "Fleur adverse",
        challengePoints: verdict.challengePoints,
        completedChallengeTitles: verdict.completedChallenges.map((challenge) => challenge.title),
        pvpBoosterGranted: verdict.pvpBoosterGranted,
        pvpBoosterCardCount: verdict.pvpBoosterCardCount,
        rankProfile: verdict.rankProfile,
      });
      setOfficialFlowers((flowers) => flowers.map((flower) => flower.id === officialBattles.find((battle) => battle.id === verdict.battleId)?.playerFlower.id ? { ...flower, status: "burned" } : flower));
      setOfficialChallengeReward({
        points: verdict.challengePoints,
        titles: verdict.completedChallenges.map((challenge) => challenge.title),
      });
      try {
        const [flowersSnapshot, battlesSnapshot] = await Promise.all([
          getKqRemoteFlowers(juryRequest),
          getKqRemoteBattles(juryRequest),
        ]);
        setOfficialFlowers(flowersSnapshot.flowers);
        setOfficialBattles(battlesSnapshot.battles);
        setRecentBattlesLoaded(true);
      } catch {
        // The verdict receipt above remains authoritative. A later page refresh
        // will reload the same burned flowers and battle archive.
      }
      setRemoteNotice(verdict.replayed
        ? `Verdict déjà enregistré et resynchronisé · ${verdict.winner === "player" ? "victoire" : "défaite"} · aucun nouveau burn.`
        : `${verdict.winner === "player" ? "Victoire" : "Défaite"} · les deux Fleurs ont été brûlées · cote ${verdict.rankProfile?.rating ?? "mise à jour"}${verdict.challengePoints > 0 ? ` · +${verdict.challengePoints} points de défis` : ""}${verdict.pvpBoosterGranted ? " · booster Botte du Chanvrier de 3 cartes gagné !" : ""}.`);
      if (verdict.pvpBoosterGranted) {
        api.notify("kq:boosters-updated");
      }
      void refreshOfficialRanking().catch(() => undefined);
    } catch (error) {
      setRemoteNotice(error instanceof Error ? error.message : "Verdict impossible.");
      juryUncertain.current = true; setJuryCheckNeeded(true);
      await reconcileJury();
    } finally {
      juryMutationLock.current = false;
      if (!juryUncertain.current) juryPending.current = null;
      setMatchmakingLoading(false);
    }
  };

  const startSelectedGame = async () => {
    if (sowingSoilBlocked) return;
    if (cardOperation.current || cardRecoveryRef.current || startInFlight.current || remoteAction !== null || careBusy || contractBusy) return;
    if (buddieStartBlockReason) {
      setRemoteNotice(buddieStartBlockReason);
      return;
    }
    if (playerPresentation && (!energyEstimate || energyEstimate.mode !== energyMode)) return;
    if (isPlayerMode && !practiceSession && !preparationKey) return;
    const currentDailyChallenges = getKqDailyChallenges();
    if (!prepareFarmObservation && dailyChallenges[0]?.dayKey !== currentDailyChallenges[0]?.dayKey) {
      setDailyChallenges(currentDailyChallenges);
      setDeckNotice("Les défis du jour viennent de changer. Vérifie-les avant de lancer ta culture.");
      setPendingStart(false);
      return;
    }
    if (remoteBurnsEnabled) {
      startInFlight.current = true;
      setRemoteAction("start");
      setRemoteNotice("");
      try {
        const input: Parameters<typeof startKqRemoteRun>[0] = {
          buddieCode: preparationBuddie,
          deckCodes: prepareFarmObservation ? [] : [...selectedCards],
          cultureTokens: 0,
          energyMode,
          expectedEnergyCents: isPlayerMode ? energyEstimate?.totalCents : undefined,
          expectedWarehouseRevision: isPlayerMode ? launchParticipants[0]?.warehouse.revision : undefined,
          expectedProductionReservedZoneId: isPlayerMode ? preparationWarehouse?.productionReservation?.zoneId ?? null : undefined,
          heritageCode: prepareFarmObservation ? undefined : selectedHeritage || undefined,
          ...(individualLaunch ? {
            zoneId: launchZone,
            warehouseInputs: {},
            expectedPreparationKey: preparationKey ?? undefined,
          } : isPlayerMode ? { campaign: true } : {}),
        };
        const requestScope = launchZone ?? KQ_CAMPAIGN_START_SCOPE;
        const requestKey = isPlayerMode ? getKqZoneStartRequestKey((isolatedStorage?.session ?? window.sessionStorage), requestScope, input, createClientRequestKey) : undefined;
        const result = await startKqRemoteRun({ ...input, ...(requestKey ? { requestKey } : {}) }, remoteRequest);
        if (!lifecycle.current.mounted) return;
        setBuddieRotation((current) => result.buddieRotation ?? {
          requiredDistinctBuddies: KQ_BUDDIE_ROTATION_REQUIRED,
          recentBuddieCodes: recordKqBuddieUse(result.state.varietyCode, current?.recentBuddieCodes ?? []),
        });
        const nextInventory = remoteInventory;
        setState(result.state);
        const nowMs = Date.parse(result.serverNow ?? "");
        if (Number.isFinite(nowMs)) setFarmClock(current => ({ ...current, nowMs, origin: current?.origin ?? null }));
        setBattle(null);
        remoteInventoryRef.current = nextInventory;
        setRemoteInventory(nextInventory);
        setRemoteCollection((current) => ({ ...current, cultureTokenBalance: result.cultureTokenBalance }));
        if (result.burnReceipt) {
          const receipt = toLocalReceipt(result.burnReceipt, result.state.seed);
          setBurnHistory((history) => [receipt, ...history.filter((entry) => entry.id !== receipt.id)].slice(0, 100));
        }
        if (!isPlayerMode) void repositoryRef.current?.saveGame(result.state);
        setRemoteRunId(result.runId);
        (isolatedStorage?.session ?? window.sessionStorage).setItem(`${sessionStoragePrefix}-remote-run-id`, result.runId);
        setRemoteNotice(result.state.campaign ? "Campagne lancée." : "Lot semé sur sol vivant.");
        setPendingStart(false);
        setSetupOpen(false);
        if (isPlayerMode) {
          if (!practiceSession && !result.replayed && (input.zoneId || input.campaign)) measureKqGameMilestone("jeu_semis_confirme", result.runId);
          consumePreparation(result.runId);
          clearKqZoneStartRequestKey((isolatedStorage?.session ?? window.sessionStorage), requestScope);
          onOpenRun?.({ campaign: !!result.state.campaign, runId: result.state.campaign?.leaderRunId ?? result.runId, zoneId: launchZone });
        }
      } catch (error) {
        setRemoteNotice(error instanceof Error ? error.message : "Démarrage distant impossible.");
        void refreshBuddieRotation().catch(() => undefined);
      } finally {
        startInFlight.current = false;
        setRemoteAction(null);
      }
      return;
    }
    const hasBiocontrolChallenge = rewardableDailyChallenges.some((challenge) => challenge.code === "biocontrol");
    const startConfig: Parameters<typeof startKqGame>[1] = {
      domiciliation: "retired",
      varietyCode: selectedBuddie,
      deckCodes: [...selectedCards],
      collectionCodes: LOCAL_COLLECTION_CODES.filter((code) => (activeInventory[code] ?? 0) > 0),
      recentSituationCodes: state.situationCodes,
      challengeDayKey: dailyChallenges[0]?.dayKey,
      requiredSituationTags: hasBiocontrolChallenge ? ["pest"] : [],
      startingXp: hasBiocontrolChallenge ? 2 : 1,
      heritageCode: selectedHeritage || undefined,
      heritageCard: selectedHeritageCard,
      ...(tutorial ? { energyMode } : {}),
      startedAt: new Date().toISOString(),
    };
    const nextState = tutorial ? tutorial.startGame(startConfig) : startKqGame(Date.now(), startConfig);
    setState(nextState);
    setBattle(null);
    void repositoryRef.current?.saveGame(nextState);
    setPendingStart(false);
    setSetupOpen(false);
  };

  const openCardInspection = (code: string) => {
    setRemoteNotice("");
    setPendingBurnCode(code);
  };

  const focusCardRecovery = (afterClose = false) => {
    const generation = cardSyncGeneration.current;
    const focus = () => window.requestAnimationFrame(() => {
      if (!lifecycle.current.mounted || currentPresentationView.current === "arena" || generation !== cardSyncGeneration.current) return;
      const target = document.querySelector<HTMLElement>("[data-card-choice-notice]")
        ?? gameViewportRef.current?.querySelector<HTMLElement>("[data-card-recovery-status]");
      target?.focus({ preventScroll: true });
      (target?.closest<HTMLElement>("[data-card-recovery]") ?? target)?.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
    // Closing a dialog retires its history entry. Restore the notice after the
    // browser's scroll restoration as well as after the React update.
    if (afterClose) window.addEventListener("popstate", focus, { once: true, signal: AbortSignal.timeout(1_000) });
    focus();
  };

  const checkCardRecovery = async () => {
    const attempt = cardRecoveryRef.current;
    if (!attempt || cardOperation.current || remoteAction !== null || careBusy) return;
    cardOperation.current = true;
    const generation = ++cardSyncGeneration.current;
    setCardChecking(true);
    setCardRecoveryMessage("Vérification de la culture et des copies de l’album…");
    try {
      const timeout = AbortSignal.timeout(20_000);
      const request: typeof fetch = (input, init) => remoteRequest(input, { ...init, signal: timeout });
      const result = await readKqCardRecovery(attempt, request);
      const completed = result.run.state.phase === "complete";
      const harvestedFlowers = completed ? await getKqRemoteFlowers(request) : null;
      if (!lifecycle.current.mounted || generation !== cardSyncGeneration.current) return;
      setState(result.run.state);
      setRemoteRunId(completed ? null : result.run.runId);
      setActiveRuns(current => completed ? current.filter(run => run.runId !== result.run.runId) : current.some(run => run.runId === result.run.runId)
        ? current.map(run => run.runId === result.run.runId ? result.run : run) : [...current, result.run]);
      if (harvestedFlowers) {
        setOfficialFlowers(harvestedFlowers.flowers);
        const flower = harvestedFlowers.flowers.find(item => item.runId === result.run.runId);
        setPersistedFlowerId(flower?.id ?? null);
        const session = isolatedStorage?.session ?? window.sessionStorage;
        session.removeItem(`${sessionStoragePrefix}-remote-run-id`);
        if (flower) session.setItem(`${sessionStoragePrefix}-remote-flower-id`, flower.id);
        else session.removeItem(`${sessionStoragePrefix}-remote-flower-id`);
      }
      remoteInventoryRef.current = result.inventory;
      remoteAvailableInventoryRef.current = result.availableInventory;
      remoteInventoryVerifiedRef.current = true;
      setRemoteInventory(result.inventory);
      setRemoteAvailableInventory(result.availableInventory);
      setRemoteCollection(current => ({ ...current, loading: false, error: "", totalCopies: Object.values(result.inventory).reduce((sum, value) => sum + value, 0) }));
      const receipts = result.run.burnReceipts.map(receipt => toLocalReceipt(receipt, result.run.state.seed));
      setBurnHistory(history => [...receipts, ...history.filter(entry => !receipts.some(receipt => receipt.id === entry.id))].slice(0, 100));
      cardRecoveryRef.current = null;
      setCardRecovery(null);
      setCardRecoveryMessage("");
      setCardRecoveryResult(result.receipt
        ? "Carte déjà jouée : son effet et les copies de l’album sont actualisés. Tu peux continuer."
        : "Culture et album actualisés. Aucun reçu trouvé pour cette carte à cette étape. Consulte les cartes avant de décider de la suite.");
      setRemoteNotice("");
      setPendingBurnCode(null);
      focusCardRecovery(true);
    } catch (error) {
      if (!lifecycle.current.mounted || generation !== cardSyncGeneration.current) return;
      setCardRecoveryMessage(error instanceof Error && error.name !== "TimeoutError" ? error.message : "La vérification n’a pas abouti. Réessaie quand la connexion revient.");
      focusCardRecovery();
    } finally {
      if (generation === cardSyncGeneration.current) {
        cardOperation.current = false;
        setCardChecking(false);
      }
    }
  };

  const closeCardInspection = () => {
    setPendingBurnCode(null);
    if (cardRecoveryRef.current) { focusCardRecovery(true); return; }
    const generation = cardSyncGeneration.current;
    const restoreFocus = () => window.requestAnimationFrame(() => {
      if (!lifecycle.current.mounted || generation !== cardSyncGeneration.current) return;
      if (document.activeElement === document.body || !document.activeElement?.isConnected) {
        gameViewportRef.current?.querySelector<HTMLElement>("[data-culture-hand]")?.focus({ preventScroll: true });
      }
    });
    // A played card can move while React updates the hand, after the native
    // dialog restored it. Retry once after its history entry has been retired.
    window.addEventListener("popstate", restoreFocus, { once: true, signal: AbortSignal.timeout(1_000) });
    restoreFocus();
  };

  const playAndBurnCard = async (code: string) => {
    if (cardOperation.current || cardRecoveryRef.current || careBusy || remoteAction !== null || rolling || diceVisualSyncing) return;
    const selectedCard = KQ_CARDS.find(card => card.code === code);
    if (!selectedCard || !getKqPlayerCardPermission(state, selectedCard, activeInventory[code] ?? 0).allowed) return;
    if (remoteBurnsEnabled) {
      if (remoteCollection.loading || remoteCollection.error || !remoteInventoryVerifiedRef.current) return;
      if (!remoteRunId) {
        setRemoteNotice("Cette culture n’est pas enregistrée. Recommence-la en mode officiel.");
        closeCardInspection();
        return;
      }
      cardOperation.current = true;
      const generation = ++cardSyncGeneration.current;
      const attempt: KqCardAttempt = { runId: remoteRunId, cardCode: code, stageIndex: state.stageIndex, seed: state.seed,
        receiptIds: [...new Set([...(activeRuns.find(run => run.runId === remoteRunId)?.burnReceipts.map(receipt => receipt.id) ?? []),
          ...burnHistory.filter(receipt => receipt.runSeed === state.seed).map(receipt => receipt.id)])],
        inventoryCodes: Object.keys(remoteInventoryRef.current) };
      setCardRecoveryResult("");
      setRemoteAction("card");
      setRemoteNotice("");
      try {
        const timeout = AbortSignal.timeout(20_000);
        const request: typeof fetch = (input, init) => remoteRequest(input, { ...init, signal: timeout });
        const result = verifyKqCardPlayResult(await playKqRemoteCard(remoteRunId, code, request, { expectedStageIndex: attempt.stageIndex }), attempt);
        if (!lifecycle.current.mounted || generation !== cardSyncGeneration.current) return;
        const nextInventory = { ...remoteInventoryRef.current, [code]: Math.max(0, (remoteInventoryRef.current[code] ?? 0) - 1) };
        const receipt = toLocalReceipt(result.burnReceipt, result.state.seed);
        setState(result.state);
        setActiveRuns(current => current.map(run => run.runId === remoteRunId
          ? { ...run, state: result.state, burnReceipts: [...run.burnReceipts.filter(item => item.id !== result.burnReceipt.id), result.burnReceipt] } : run));
        remoteInventoryRef.current = nextInventory;
        setRemoteInventory(nextInventory);
        setBurnHistory((history) => [receipt, ...history.filter((entry) => entry.id !== receipt.id)].slice(0, 100));
        if (!isPlayerMode) void repositoryRef.current?.saveGame(result.state);
        setRemoteNotice(`${KQ_CARDS.find((card) => card.code === code)?.name ?? code} appliquée · reçu ${receipt.id.slice(0, 8)}.`);
        closeCardInspection();
      } catch (error) {
        if (!lifecycle.current.mounted || generation !== cardSyncGeneration.current) return;
        cardRecoveryRef.current = attempt;
        setCardRecovery(attempt);
        remoteInventoryVerifiedRef.current = false;
        setRemoteNotice("");
        setCardRecoveryMessage(error instanceof Error && error.name !== "TimeoutError" ? error.message : "La confirmation n’a pas été reçue.");
        focusCardRecovery();
      } finally {
        if (generation === cardSyncGeneration.current) {
          cardOperation.current = false;
          setRemoteAction(null);
        }
      }
      return;
    }
    const played = playKqCard(state, code);
    if (played === state) return;
    const next = tutorial ? assistKqPlayableLesson(played) : played;
    const nextInventory = { ...inventory, [code]: Math.max(0, (inventory[code] ?? 0) - 1) };
    const card = KQ_CARDS.find((item) => item.code === code);
    const receipt: KqBurnReceipt = { id: `BURN-${next.seed}-${next.stageIndex}-${code}-${next.usedCards.length}`, cardCode: code, runSeed: next.seed, stageIndex: next.stageIndex, useKind: card?.category === "pbi" ? "pbi" : "support", burnedAt: new Date().toISOString() };
    setState(next);
    setInventory(nextInventory);
    setBurnHistory((history) => [receipt, ...history.filter((entry) => entry.id !== receipt.id)].slice(0, 100));
    void repositoryRef.current?.saveBurnTransaction(next, nextInventory, receipt);
    closeCardInspection();
  };

  const addCardCopy = (code: string) => {
    const selectedCopies = selectedCards.filter((item) => item === code).length;
    if (selectedCopies >= (activeInventory[code] ?? 0)) {
      setDeckNotice("Toutes les copies disponibles de cette carte sont déjà dans le deck.");
      return;
    }
    setSelectedCards([...selectedCards, code]);
    setDeckNotice("Une copie ajoutée. La taille du deck dépend uniquement de ta collection.");
  };

  const removeCardCopy = (code: string) => {
    const index = selectedCards.lastIndexOf(code);
    if (index < 0) return;
    setSelectedCards(selectedCards.filter((_, itemIndex) => itemIndex !== index));
    setDeckNotice("Une copie retirée du deck.");
  };

  const applyCollectionDeck = (mode: "one-each" | "all-copies") => {
    const deck = buildKqCollectionDeck(activeInventory, mode);
    setSelectedCards(deck);
    setDeckNotice(mode === "one-each"
      ? `Une copie de chacune de tes ${new Set(deck).size} références jouables a été ajoutée.`
      : `Toutes tes ${deck.length} copies jouables ont été engagées.`);
  };

  const applyRecommendedDeck = () => {
    const buddie = KQ_BUDDIES.find(item => item.code === preparationBuddie) ?? KQ_BUDDIES.find(item => item.code === selectedBuddie) ?? KQ_BUDDIES[0];
    const deck = buildKqRecommendedDeck(buddie.effect, activeInventory, rewardableDailyChallenges.map(challenge => challenge.code), buddie.code, { startingXp: preparationStartingXp }).support;
    setSelectedCards(deck);
    setDeckNotice(deck.length
      ? `Deck conseillé : ${deck.length} carte${deck.length > 1 ? "s" : ""} de ta collection. Seules tes copies disponibles sont utilisées ; tu peux modifier ce choix.`
      : "Aucune carte jouable disponible. Tu peux cultiver sans carte Botte du Chanvrier.");
  };

  const saveFavoriteDeck = () => {
    const favorite = { buddieCode: preparationBuddie, supportCodes: [...selectedCards] };
    setFavoriteDeck(favorite);
    setDeckNotice(`Deck favori enregistré avec ${selectedCards.length} carte${selectedCards.length > 1 ? "s" : ""}.`);
    void repositoryRef.current?.saveFavoriteDeck(favorite);
  };

  const restoreFavoriteDeck = () => {
    if (!favoriteDeck) return;
    const restoredCards = sanitizeKqDeckSelection(favoriteDeck.supportCodes, activeInventory);
    const remaining = remoteBurnsEnabled && buddieRotation
      ? getKqBuddieRotationRemaining(favoriteDeck.buddieCode, buddieRotation.recentBuddieCodes) : 0;
    const favoriteUnavailable = remoteBurnsEnabled && (!buddieRotation || remaining > 0)
      || isPlayerMode && !ownedBuddieCodes.includes(favoriteDeck.buddieCode);
    if (!favoriteUnavailable && !(isPlayerMode && initialZoneId)) setSelectedBuddie(favoriteDeck.buddieCode);

    setSelectedCards(restoredCards);
    const missing = favoriteDeck.supportCodes.length - restoredCards.length;
    const cardsNotice = missing > 0 ? `Deck favori restauré sans ${missing} copie${missing > 1 ? "s" : ""} indisponible${missing > 1 ? "s" : ""}.` : "Deck favori restauré.";
    setDeckNotice(isPlayerMode && initialZoneId ? cardsNotice : favoriteUnavailable
      ? `Cartes Botte du Chanvrier restaurées. Buddie favori indisponible. ${remaining > 0 ? getKqBuddieRotationMessage(remaining) : "Choisis un Buddie disponible dans ton album."}`
      : cardsNotice);
  };

  const deleteFavoriteDeck = () => {
    setFavoriteDeck(null);
    setDeckNotice("Deck favori supprimé.");
    void repositoryRef.current?.saveFavoriteDeck(null);
  };

  const closeOnboarding = () => {
    setShowOnboarding(false);
    void repositoryRef.current?.saveOnboardingSeen(true);
  };

  const openTestBooster = () => {
    const cards = openKqSupportBooster(Date.now() + boosterNonce);
    setInventory((current) => addKqBoosterToInventory(current, cards));
    setLastBooster(cards);
    setBoosterNonce((value) => value + 1);
  };

  const matchmaking = getKqMatchmaking(rankProfile);
  const randomLocalRival = matchmaking[Math.abs(state.seed + battleHistory.length * 97) % matchmaking.length];
  const leaderboard = getKqLocalLeaderboard(rankProfile);
  const playerLeaderboardEntry = leaderboard.find((entry) => entry.isPlayer);
  const displayedRank = isPlayerMode ? officialRankProgress?.rank ?? null : playerLeaderboardEntry?.rank ?? null;
  const displayedRating = isPlayerMode ? officialRankProgress?.rating ?? 1000 : rankProfile.rating;
  const displayedSeasonPoints = isPlayerMode ? officialRankProgress?.seasonPoints ?? 0 : rankProfile.seasonPoints;
  const displayedWins = isPlayerMode ? officialRankProgress?.wins ?? 0 : rankProfile.wins;
  const displayedLosses = isPlayerMode ? officialRankProgress?.losses ?? 0 : rankProfile.losses;
  const displayedStreak = isPlayerMode ? officialRankProgress?.streak ?? 0 : rankProfile.streak;
  const displayedArenaExperience = isPlayerMode ? officialRankProgress?.arenaExperience ?? 0 : 0;
  const displayedBusinessScore = isPlayerMode ? officialRankProgress?.businessScore ?? 0 : 0;
  const displayedPlacardScore = isPlayerMode
    ? officialRankProgress?.placardScore ?? calculateKqPlacardScore({
      rating: displayedRating,
      seasonPoints: displayedSeasonPoints,
      reputation: officialRankProgress?.reputation ?? 0,
      businessScore: displayedBusinessScore,
    }).score
    : calculateKqPlacardScore({
      rating: rankProfile.rating,
      seasonPoints: rankProfile.seasonPoints,
      reputation: 0,
    }).score;
  const displayedLeaderboard = isPlayerMode
    ? officialLeaderboard.slice(0, 3).map((entry) => ({
      id: `${entry.rank}-${entry.pseudo}`,
      rank: entry.rank,
      name: entry.pseudo,
      placardScore: entry.placardScore,
      rating: entry.rating,
      reputation: entry.reputation,
      businessScore: entry.businessScore,
      isPlayer: entry.rank === officialRankProgress?.rank,
    }))
    : leaderboard.slice(0, 3).map((entry) => ({
      ...entry,
      placardScore: calculateKqPlacardScore({
        rating: entry.rating,
        seasonPoints: entry.seasonPoints,
        reputation: 0,
      }).score,
      reputation: 0,
    }));
  const activeSubstrate = KQ_LIVING_SOIL;
  const cultureSystemStatus = situation ? getKqCultureSystemSituationStatus(state) : null;
  const activeHeritage = getKqStateHeritage(state);
  const selectableHeritageCards: readonly KqHeritageCard[] = remoteHeritageCards.length > 0
    ? remoteHeritageCards.filter((card) => card.isActive)
    : KQ_HERITAGE_CARDS;
  const selectedHeritageCard = selectableHeritageCards.find((card) => card.code === selectedHeritage);
  const preparationStartingXp = getKqPreparationStartingXp({
    source: remoteBurnsEnabled ? "official" : tutorial ? "tutorial" : "local",
    buddieCodes: isPlayerMode ? selectionReady && !selectionError ? campaignParticipants.map(member => member.buddieCode) : [] : [selectedBuddie],
    heritageCard: !selectedHeritage ? null : remoteBurnsEnabled
      ? remoteHeritageCards.find(card => card.code === selectedHeritage && card.isActive && card.ownedCopies > 0)
      : selectedHeritageCard,
    chanvrierStrength: preparationStrength,
    cultureTokens: 0,
    localBaseXp: tutorial ? 1 : rewardableDailyChallenges.some(challenge => challenge.code === "biocontrol") ? 2 : 1,
  });
  const heritagePermission = canActivateKqHeritage(state);
  const challengeResults = battle?.status === "verdict" ? evaluateKqChallenges(state, battle) : [];

  const judgeBattle = () => {
    if (!battle) return;
    const recentJuryCodes = battleHistory.slice(0, 3).flatMap((entry) => entry.rounds.map((round) => round.code));
    const verdict = resolveKqBattle(battle, state.seed, new Date(), recentJuryCodes);
    const rankedProfile = claimKqChallenges(applyKqBattleToRanking(rankProfile, verdict, verdict.opponentRating), evaluateKqChallenges(state, verdict));
    const reward = applyKqArenaStreakReward(rankedProfile, inventory, state.seed);
    const nextProfile = reward.profile;
    const nextInventory = reward.inventory;
    if (reward.cards.length > 0) setInventory(nextInventory);
    setPendingBattleVerdict(false);
    setRevealedRounds(0);
    setBattle(verdict);
    setBattleHistory((history) => [verdict, ...history.filter((entry) => entry.id !== verdict.id)].slice(0, 20));
    setRankProfile(nextProfile);
    void repositoryRef.current?.saveVerdictTransaction(verdict, nextProfile, nextInventory);
  };

  const contractRun = isPlayerMode && !api.isTutorial ? <KqCultureContract mode="run" runId={state.campaign?.leaderRunId ?? remoteRunId ?? initialRunId}
    refreshKey={`${state.stageIndex}:${state.phase}:${state.usedCards.length}:${state.quality}`} disabled={Boolean(cardRecovery) || remoteAction !== null || careBusy} onBusyChange={setContractBusy} /> : null;

  const contextPlan = preparationWarehouse?.state ?? state.warehouse?.sourceState;
  const contextZoneIdentity = contextPlan && zoneContext ? getKqZoneIdentity(contextPlan, zoneContext.id) : null;
  const contextZoneLabel = contextZoneIdentity && zoneContext ? `${contextZoneIdentity.label} · ${zoneContext.width * zoneContext.height} m²` : null;
  const openCultureStation = (station: "irrigation" | "equipment" | "postHarvest") => {
    const zoneId = zoneContext?.id ?? initialZoneId;
    if (onOpenCultureStation) { onOpenCultureStation(station, zoneId); return; }
    const params = new URLSearchParams({ view: "workshop", from: "game" });
    if (zoneId) params.set("zone", zoneId);
    if (station === "equipment") params.set("catalog", "equipment");
    else params.set("section", station === "postHarvest" ? "storage" : "irrigation");
    router.push(`/arene/placard?${params}`);
  };
  const openDiceScene = () => {
    setOpenedZoneDice(currentOccurrence);
    setDeferredEvent(undefined);
    setCulturePanel("play");
    window.requestAnimationFrame(() => {
      const scene = gameViewportRef.current?.querySelector<HTMLElement>("[data-culture-decision]");
      scene?.focus({ preventScroll: true });
      scene?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  };
  const openQueuedRun = (run: NonNullable<PlayerSessionPayload["activeRun"]>) => {
    if (run.runId === remoteRunId) { openDiceScene(); return; }
    const zoneId = getKqClientRunZoneId(run);
    if (onOpenRun) onOpenRun({ runId: run.runId, zoneId });
    else router.push(`/arene/placard?view=game&run=${encodeURIComponent(run.runId)}${zoneId ? `&zone=${encodeURIComponent(zoneId)}` : ""}`);
  };
  const cultureQueue = pendingCycleRuns.length > 0 ? <details className={styles.cycleQueue} data-culture-event-queue>
    <summary>{simulationSurface?<CalendarDays size={16} aria-hidden="true" />:<Dices size={16} aria-hidden="true" />}{pendingCycleRuns.length} rendez-vous disponible{pendingCycleRuns.length > 1 ? "s" : ""}</summary>
    <ul>{pendingCycleRuns.map(({ run, next }) => <li key={run.runId}><button type="button" className={styles.primaryButton}
      disabled={cycleRefreshPaused} onClick={() => openQueuedRun(run)}>{run.state.varietyName} · {getKqCultureEventLabel(next.kind)}</button></li>)}</ul>
  </details> : null;
  const confirmedGuideRun = isPlayerMode && remoteBurnsEnabled && !practiceSession && !cardRecovery && remoteRunId ? remoteRunId : undefined;
  let guidePreparationRecovery: "install" | "prepare" | undefined;
  if (isPlayerMode && !practiceSession && preparationWarehouse && !buddieAssignmentBlocked && !activeRuns.some(run => !run.state.bedReleasedForDrying)) {
    const reservedZone = preparationWarehouse.productionReservation?.zoneId;
    const hasPersonalZone = preparationWarehouse.state.zones.some(zone => zone.id !== reservedZone && isKqWarehouseZoneOperational(zone));
    if (!hasPersonalZone) guidePreparationRecovery = "install";
    else if (!remoteCollection.loading && !remoteCollection.error && buddieRotation && (!campaignParticipants.length || unavailableParticipant)) {
      guidePreparationRecovery = "prepare";
    }
  }
  const followup = getKqCultureFollowup(state);
  const zoneFollowup = individualLaunch && viewMode === "game" && !state.campaign;
  const followedCycle = useRef(false);
  useEffect(() => {
    if (!focusCycle || !hydrated || !selectionReady || followedCycle.current || !currentOccurrence || !cycleView || state.cultureDead) return;
    if (state.phase === "prepare") {
      if (!cycleDecisionAvailable) return;
      if (!cycleSceneOpen) { setOpenedZoneDice(currentOccurrence); return; }
    }
    let frame = 0;
    let attempts = 0;
    const reveal = () => {
      const viewport = gameViewportRef.current;
      const target = viewport?.querySelector<HTMLElement>("[data-culture-primary-action]")
        ?? viewport?.querySelector<HTMLElement>("[data-culture-waiting]")
        ?? viewport?.querySelector<HTMLElement>("[data-zone-next-dice]");
      const dialog = target?.closest<HTMLDialogElement>("dialog");
      if (!target?.getClientRects().length || (dialog && !dialog.open)) {
        if (++attempts < 12) frame = requestAnimationFrame(reveal);
        return;
      }
      // A landscape dialog clips its own scroll body, even when the target
      // intersects the browser viewport. Centre the real action inside it.
      const body = target.closest<HTMLElement>("[data-app-dialog-body]");
      target.scrollIntoView({ block: "center", behavior: "instant" });
      if (body) {
        const box = target.getBoundingClientRect(), bounds = body.getBoundingClientRect();
        if (box.bottom > bounds.bottom - 8 || box.top < bounds.top + 8) {
          body.scrollTop += (box.top + box.bottom - bounds.top - bounds.bottom) / 2;
        }
      }
      target.focus({ preventScroll: true });
      frame = requestAnimationFrame(() => {
        const box = target.getBoundingClientRect(), bounds = body?.getBoundingClientRect();
        const top = Math.max(0, bounds?.top ?? 0), bottom = Math.min(innerHeight, bounds?.bottom ?? innerHeight);
        if (box.top >= top - 1 && box.bottom <= bottom + 1) followedCycle.current = true;
        else if (++attempts < 12) frame = requestAnimationFrame(reveal);
      });
    };
    frame = requestAnimationFrame(() => { frame = requestAnimationFrame(reveal); });
    return () => cancelAnimationFrame(frame);
  }, [focusCycle, hydrated, selectionReady, currentOccurrence, cycleView, state.cultureDead, state.phase, cycleDecisionAvailable, cycleSceneOpen, gameViewportRef]);
  const followedCare = useRef(false);
  useEffect(() => {
    if (!focusCare || !hydrated || !selectionReady || followedCare.current || !state.care) return;
    const frame = requestAnimationFrame(() => {
      const current = gameViewportRef.current;
      const panel = current?.querySelector<HTMLElement>("[data-living-incidents]:not([hidden])")
        ?? current?.querySelector<HTMLElement>("[data-culture-followup-toggle]");
      if (!panel?.getClientRects().length) return;
      followedCare.current = true;
      panel.focus({ preventScroll: true });
      panel.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [focusCare, hydrated, selectionReady, state.care, state.incidentView, gameViewportRef]);

  function retryCultureSelection() {
    setSelectionReady(false);
    setSelectionError("");
    setCollectionRefreshNonce(value => value + 1);
  }

  if (cultureHome && (!hydrated || !selectionReady || selectionError)) {
    return <main className={styles.cultureDirectory} data-culture-selection>
      <section className={styles.directoryStatus} aria-busy={!selectionError}>
        {selectionError ? <><h2>Culture indisponible</h2><p role="alert">{selectionError}</p>
          <button className={styles.primaryButton} type="button" onClick={retryCultureSelection}>Réessayer</button>
        </> : <KqCultureLoading detail="Lecture des lots et des zones." />}
      </section>
    </main>;
  }
  if (!hydrated) return <main data-culture-run={state.campaign?.leaderRunId ?? remoteRunId ?? initialRunId} data-culture-campaign={state.campaign?.id} data-culture-zone={zoneContext?.id} data-culture-phase={state.phase} data-culture-stage={state.stageIndex} data-culture-variety={state.varietyCode} ref={gameViewportRef} className={styles.page}><KqGameLoading className={styles.loading}>{simulationSurface?"Ouverture du suivi de culture…":"Ouverture de Botte du Chanvrier…"}</KqGameLoading></main>;

  if (isPlayerMode && viewMode !== "arena" && (!selectionReady || selectionError)) {
    return <section className={styles.zoneSelection} data-culture-selection aria-busy={!selectionError}>
      {selectionError ? <><h2>Culture indisponible</h2><p role="alert">{selectionError}</p>
        <button type="button" onClick={retryCultureSelection}>Réessayer</button>
      </> : <KqCultureLoading detail="Vérification de la zone et de ta sauvegarde." />}
    </section>;
  }
  const visibleRuns = activeRuns.filter(run => run.state.phase !== "complete");
  const cultureCount = getKqCultureOverviewCount(visibleRuns);
  const showingActive = cultureSection === "active" || (!cultureSection && !chooseVariety && !initialZoneId && cultureCount > 0);
  const directory = cultureHome && setupOpen;
  const noFreeZone = directory && !!preparationWarehouse && !hasKqFreePreparationZone(preparationWarehouse, visibleRuns);
  const cultureNavigation = directory && !inWarehouseZone && <div className={styles.directoryBar}><nav className={styles.cultureNavigation} aria-label="Mes cultures">
    <button type="button" aria-current={showingActive ? "page" : undefined} onClick={() => onCultureSection?.("active")}>
      {showingActive && <Check size={16} aria-hidden="true" />} En cours <b>{cultureCount}</b>
    </button>
    <button type="button" aria-current={!showingActive ? "page" : undefined} onClick={() => onCultureSection?.("prepare")}>
      {!showingActive && <Check size={16} aria-hidden="true" />} Préparer
    </button>
  </nav>
    {plantedOn && farmClock?.origin && <span className={styles.directoryDate}>
      <CalendarDays size={16} aria-hidden="true" />
      <span>En jeu · <time dateTime={plantedOn}>{formatKqFarmDate(farmClock.origin, farmClock.nowMs, cultivationClock?.cutoverMs)}</time></span>
    </span>}
  </div>;
  if (directory && showingActive && !inWarehouseZone) return <main className={styles.cultureDirectory} data-culture-view="active">
    {cultureNavigation}
    {cultureCount ? <KqCultureOverview runs={visibleRuns} warehouse={preparationWarehouse?.state} artwork={ownedBuddieArtwork}
      serverNowMs={farmClock?.nowMs} onOpen={onOpenRun} onOpenPilotage={onOpenPilotage} focusedRunId={focusedRunId} focusedAction={focusedAction} /> : <section className={styles.directoryStatus}><h2>Aucune culture en cours</h2><p>Dans Préparer, choisis une zone et son Buddie pour semer un lot.</p></section>}
  </main>;

  if (!individualLaunch && isPlayerMode && viewMode !== "arena" && setupOpen && activeRuns.length > 0) {
    return <section className={styles.zoneSelection} data-culture-selection><h2>Mes cultures</h2>
      <KqCultureRunPicker runs={activeRuns} onOpen={onOpenRun} />
      {onOpenWarehouse ? <button type="button" onClick={() => onOpenWarehouse()}>Ouvrir l’entrepôt</button> : <Link href="/arene/placard?view=workshop">Ouvrir l’entrepôt</Link>}</section>;
  }

  if (setupOpen || viewMode === "arena") {
    const supportCards = KQ_ACTIVE_CARDS.filter((card) => (deckFilter === "all" || card.category === deckFilter) && (deckRarity === "all" || card.rarity === deckRarity));
    const ownedBotteCount = KQ_ACTIVE_CARDS.filter((card) => (activeInventory[card.code] ?? 0) > 0).length;
    const totalBotteCopies = KQ_ACTIVE_CARDS.reduce((sum, card) => sum + (activeInventory[card.code] ?? 0), 0);
    const seedMember = individualLaunch ? launchParticipants[0] : undefined;
    const seedArtwork = seedMember ? getBuddieArtwork(seedMember.buddieCode, getKqCardArtwork(seedMember.buddieCode) ?? "") : "";
    const seedLabel = seedMember && [
      getKqZoneIdentity(seedMember.warehouse.sourceState, seedMember.zoneId)?.label ?? seedMember.zoneId,
      KQ_BUDDIES.find(buddie => buddie.code === seedMember.buddieCode)?.name ?? seedMember.buddieCode,
    ].join(" · ");
    const selectedReferenceCount = new Set(selectedCards).size;
    const deckCoverage = getKqDeckCoverage(selectedCards);
    const seasonBoard = (<KqSeasonBoard
            seasonCode={officialRankProgress?.seasonCode} rank={displayedRank} score={displayedPlacardScore}
            rating={displayedRating} seasonPoints={displayedSeasonPoints} reputation={isPlayerMode ? officialRankProgress?.reputation ?? 0 : 0}
            businessScore={displayedBusinessScore}
            wins={displayedWins} losses={displayedLosses} streak={displayedStreak} arenaExperience={displayedArenaExperience}
            leaderboard={displayedLeaderboard} updatedAt={officialRankProgress?.leaderboardGeneratedAt}
            local={!isPlayerMode || api.isTutorial} onOpenArena={() => {
              const reserve = document.getElementById("placard-reserve");
              if (reserve && reserve.getClientRects().length > 0) {
                reserve.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
                reserve.focus({ preventScroll: true });
              } else onOpenArena?.();
            }}
          />);
    const mostBurned = Object.entries(burnHistory.reduce<Record<string, number>>((counts, receipt) => ({ ...counts, [receipt.cardCode]: (counts[receipt.cardCode] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return (
      <main data-culture-run={state.campaign?.leaderRunId ?? remoteRunId ?? initialRunId} data-culture-campaign={state.campaign?.id} data-culture-zone={zoneContext?.id} data-culture-phase={state.phase} data-culture-stage={state.stageIndex} data-culture-variety={state.varietyCode} ref={gameViewportRef} className={styles.page} data-player-mode={playerPresentation || undefined} data-playable-lesson={Boolean(tutorial) || undefined} data-admin-operations={showAdminOperations || undefined} data-view-mode={viewMode}>
        {cultureNavigation}
        <section className={styles.setupPanel} data-kq-jury={viewMode === "arena" || undefined} data-culture-view={directory ? "prepare" : undefined}
          data-sylvain-culture-setup={isPlayerMode && !practiceSession && viewMode !== "arena" || undefined}
          data-sylvain-culture-recovery={viewMode !== "arena" ? guidePreparationRecovery : undefined}
          data-preparation-deck={setupOpen && viewMode !== "arena" ? selectedCards.join(",") : undefined}
          data-preparation-heritage={setupOpen && viewMode !== "arena" ? selectedHeritage : undefined}>
          {isPlayerMode && viewMode !== "arena"
            ? <h2 className={styles.preparationTitle} data-culture-intro>{inWarehouseZone ? "Préparer le semis" : "Préparer mes cultures"}</h2>
            : <h1 className={styles.cultureIntroTitle} data-culture-intro>{contextZoneLabel ?? "Cultures"}</h1>}
          <details className={styles.setupRules} data-culture-setup-help>
            <summary><CircleHelp size={16} aria-hidden="true" />Aide<ChevronDown size={14} aria-hidden="true" /></summary>
            <KqHelpDashboard>{tutorial ? <KqHelpGrid art="help-training" items={[{ label: "Essai assisté", value: "Récolte fictive", detail: "Un dé peut être ajusté avant validation pour y parvenir." }]} /> : <>
              <KqHelpGrid art="help-care" items={[
                { label: "Vitalité", value: "Suit tes opérations", detail: "Et les problèmes rencontrés.", art: "help-culture" },
                { label: "À 0 avant récolte", value: "Culture perdue" },
              ]} />
              {isPlayerMode ? <KqHelpNote>Toute première culture : un secours gratuit, une seule fois. Les pénalités de l’étape restent.</KqHelpNote> : null}
            </>}</KqHelpDashboard>
          </details>
          {showAdminOperations && !isPlayerMode ? <div className={styles.remoteCollectionStatus} data-error={remoteCollection.error || undefined}>
            <span>{isPlayerMode ? "Mes cartes Botte du Chanvrier" : "Données sécurisées · test admin"}</span>
            {remoteCollection.loading ? <KqGameLoading>Chargement de tes cartes…</KqGameLoading> : remoteCollection.error ? <strong>{remoteCollection.error}</strong> : <strong>{remoteCollection.totalCopies} carte{remoteCollection.totalCopies > 1 ? "s" : ""} disponible{remoteCollection.totalCopies > 1 ? "s" : ""}</strong>}
            <small>{remoteCollection.loading ? "Connexion à ton album…" : remoteCollection.error ? "Ta collection est momentanément indisponible." : isPlayerMode ? "Seules les cartes réellement jouées seront brûlées." : `${remoteCollection.ownerFound ? "Compte admin retrouvé" : "Aucun compte collection associé"} · collection ${remoteCollection.collectionActive ? "active" : "inactive"}.`}</small>
            {!isPlayerMode ? <button type="button" className={styles.remoteModeButton} disabled={Boolean(cardRecovery) || remoteCollection.loading || !remoteCollection.ownerFound || (remoteAction !== null || careBusy)} data-active={remoteBurnsEnabled || undefined} aria-pressed={remoteBurnsEnabled} onClick={() => setRemoteMode(!remoteBurnsEnabled)}>{remoteBurnsEnabled ? "🔥 Burns officiels activés" : "Simulation locale"}</button> : null}
          </div> : null}
          {remoteNotice ? <div className={styles.remoteNotice} data-tone={getKqFeedbackTone(remoteNotice)} role="status" aria-live="polite">{remoteNotice}</div> : null}
          {juryCheckNeeded ? juryRecovery : null}
          {launchReadiness ? <details className={styles.launchReadiness} data-safe={launchReadiness.safelyDormant || undefined}><summary><span>Préflight de lancement</span><strong>{launchReadiness.readyForActivation ? "Contenu complet · activation encore verrouillée" : `${launchReadiness.blockers.length} blocage${launchReadiness.blockers.length > 1 ? "s" : ""} restant${launchReadiness.blockers.length > 1 ? "s" : ""}`}</strong><small>{launchReadiness.contentReady ? "Contenu : complet" : "Contenu : incomplet"} · {launchReadiness.safelyDormant ? "Sécurité : tous les verrous sont fermés" : "Alerte : un verrou de lancement est déjà ouvert"}</small></summary><div>{launchReadiness.checks.map((check) => { const safetyCheck = check.code.endsWith("-dormant"); return <p key={check.code} data-ready={check.ready || undefined} data-kind={safetyCheck ? "safety" : "content"}><b>{check.ready ? "✓" : "○"}</b><span>{check.label}</span><strong>{check.ready ? safetyCheck ? "Fermé" : "Prêt" : safetyCheck ? "À refermer" : "À terminer"}</strong></p>; })}<section className={styles.activationSequence}><h3>Fenêtre de lancement coordonnée</h3><small>Cette liste est volontairement informative : aucune activation automatique depuis cet écran.</small><ol>{launchReadiness.activationStillRequired.map((step) => <li key={step}>{step}</li>)}</ol></section></div></details> : null}
          {seasonRewardPreview ? <details className={styles.seasonRewardPreview}><summary><span>Fin de saison · {seasonRewardPreview.rewardsLive ? "distribution active" : "aperçu dormant"}</span><strong>{seasonRewardPreview.eligiblePlayers} joueur(s) éligible(s)</strong><small>{seasonRewardPreview.rewardsLive ? "La commande applique les reçus idempotents après confirmation." : "Aucune récompense n’est distribuée pendant les tests."}</small></summary><div><b>{seasonRewardPreview.pendingGrants}<small>attributions en attente</small></b><b>{seasonRewardPreview.alreadyGranted}<small>déjà attribuées</small></b><b>{seasonRewardPreview.totalSupportBoosters}<small>boosters Botte du Chanvrier prévus</small></b><b>{seasonRewardPreview.totalHeritageFragments}<small>fragments Héritage prévus</small></b></div><p>Distribution {seasonRewardPreview.rewardsLive ? "active" : "dormante"} · palier minimum : 3 duels terminés. Les titres, cadres et rubans restent prioritaires sur la puissance.</p><button type="button" className={styles.seasonDistributionButton} disabled={!seasonRewardPreview.rewardsLive || seasonRewardPreview.pendingGrants <= 0 || seasonDistributionPending} title={!seasonRewardPreview.rewardsLive ? "Le verrou KQ_SEASON_REWARDS_LIVE est désactivé." : undefined} onClick={() => void distributeSeasonRewards()}>{seasonDistributionPending ? "Distribution en cours…" : seasonRewardPreview.rewardsLive ? "Distribuer les récompenses" : "Distribution verrouillée"}</button></details> : null}
          {seasonRolloverPreview ? <details className={styles.seasonRewardPreview}><summary><span>Passage de saison · préflight seul</span><strong>{seasonRolloverPreview.fromSeason} → {seasonRolloverPreview.toSeason ?? "à planifier"}</strong><small>{seasonRolloverPreview.ready ? "Toutes les conditions techniques sont réunies." : "La clôture reste impossible tant que les blocages ne sont pas levés."}</small></summary><div><b>{seasonRolloverPreview.players}<small>joueurs classés</small></b><b>{seasonRolloverPreview.eligiblePlayers}<small>éligibles aux lots</small></b><b>{seasonRolloverPreview.missingRewardGrants}<small>récompenses manquantes</small></b><b>{seasonRolloverPreview.lockedBattles}<small>duels verrouillés</small></b></div><p>{seasonRolloverPreview.blockers.length > 0 ? seasonRolloverPreview.blockers.join(" · ") : "Archive et remise à zéro prêtes. Aucune exécution n’est exposée dans l’interface."}</p><button type="button" className={styles.seasonDistributionButton} disabled>Clôture non activée</button></details> : null}
          {notebookRewardPreview ? <details className={styles.notebookRewardPreview}><summary><span>Carnet → Kanab Quest · {notebookRewardPreview.rewardsLive ? "actif" : "aperçu dormant"}</span><strong>{notebookRewardPreview.pendingBadges} badge{notebookRewardPreview.pendingBadges > 1 ? "s" : ""} avec gains prévus</strong><small>La note donnée n’influence jamais la récompense.</small></summary><div className={styles.notebookRewardTotals}><b>{notebookRewardPreview.pendingSupportBoosters}<small>boosters Botte du Chanvrier prévus</small></b><b>{notebookRewardPreview.pendingCultureTokens}<small>jetons Coup de pouce prévus</small></b><b>{notebookRewardPreview.alreadyGranted}<small>badges déjà traités</small></b></div><ul>{notebookRewardPreview.badges.map((badge) => <li key={badge.profileBadgeId} data-granted={badge.granted || undefined}><span><strong>{badge.label}</strong><small>{badge.granted ? "Déjà attribué" : notebookRewardPreview.rewardsLive ? "À attribuer automatiquement" : "Prévu au lancement"}</small></span><b>{badge.supportBoosters > 0 ? `${badge.supportBoosters} booster${badge.supportBoosters > 1 ? "s" : ""}` : ""}{badge.supportBoosters > 0 && badge.cultureTokens > 0 ? " + " : ""}{badge.cultureTokens > 0 ? `${badge.cultureTokens} jeton${badge.cultureTokens > 1 ? "s" : ""}` : ""}</b></li>)}</ul><p>Aucun bouton client de réclamation : les gains seront attribués automatiquement et une seule fois après validation du badge.</p><button type="button" className={styles.notebookRetroButton} disabled={!notebookRewardPreview.rewardsLive || notebookRetroCursor === null || notebookRetroPending} title={!notebookRewardPreview.rewardsLive ? "Le verrou KQ_NOTEBOOK_REWARDS_LIVE est désactivé." : undefined} onClick={() => void runNotebookRetroBatch()}>{notebookRetroPending ? "Traitement du lot…" : !notebookRewardPreview.rewardsLive ? "Rétro-attribution verrouillée" : notebookRetroCursor === null ? "Rétro-attribution terminée" : notebookRetroCursor === 0 ? "Lancer la rétro-attribution" : "Traiter le lot suivant"}</button></details> : null}
          {!playerPresentation ? <div className={styles.albumSummary}>
            <article><span>Collection variétés</span><strong>{KQ_COLLECTIONS.buddies.title}</strong><p><b>{KQ_BUDDIES.length}</b> variétés jouables dans le prototype · {KQ_COLLECTIONS.buddies.totalCards} cartes dans l’album complet</p><div><i style={{ width: `${KQ_BUDDIES.length / KQ_COLLECTIONS.buddies.totalCards * 100}%` }} /></div></article>
            <article><span>Collection auxiliaire</span><strong>{KQ_COLLECTIONS.support.title}</strong><p><b>{ownedBotteCount}</b> références disponibles · {totalBotteCopies} copies · objectif {KQ_COLLECTIONS.support.totalCards}</p><div><i style={{ width: `${ownedBotteCount / KQ_COLLECTIONS.support.totalCards * 100}%` }} /></div></article>
          </div> : null}
          {viewMode === "arena" ? (
            <div className={styles.arenaModeHero}><KqChapterHeading title={practiceSession ? "Jury (essai)" : "Jury"} level={1} compact><p>{practiceSession ? "Dans cet essai historique, le jury compare deux fleurs. Dans ta partie, chaque lot reçoit un jury individuel." : "Après l’affinage et le trim, fais juger ta fleur. Le stock récolté reste disponible pour la vente."}</p></KqChapterHeading></div>
          ) : null}
          {viewMode !== "arena" ? seasonBoard : null}
          <details className={styles.packFormat}>
            <summary><span>Deux collections · deux parcours</span><strong>Les boosters Buddies restent inchangés</strong><small>Botte du Chanvrier possède sa boutique dans L’Arène.</small></summary>
            <KqHelpDashboard><KqHelpGrid art="collection" items={[
              { label: "Buddies", value: "Album habituel", art: "help-culture" },
              { label: "Botte du Chanvrier", value: "10 cartes · 5 points", art: "card-shop" },
              { label: "Héritages", value: "Avis éligibles", detail: "Dégustations en Regular ou Concours." },
            ]} /><KqHelpNote>Points d’achat utilisables dans les deux boutiques ; chaque boutique garde son tarif.</KqHelpNote></KqHelpDashboard>
          </details>
          {!isPlayerMode && (showAdminOperations || showPackLab) ? <details className={styles.boosterLab} open={showPackLab || undefined}><summary>Prévisualisation locale · Booster Botte du Chanvrier</summary><div><div><span>Boutique de L’Arène</span><strong>Booster Botte du Chanvrier · 10 cartes</strong><p>Aperçu local uniquement : aucune carte n’est enregistrée.</p></div><aside><button type="button" onClick={openTestBooster}><Sparkles /> Ouvrir un booster test</button></aside></div></details> : null}
          {lastBooster.length > 0 ? <div className={styles.boosterReveal} aria-live="polite">{lastBooster.map((card, index) => <article key={`${card.code}-${index}`} data-rarity={card.rarity}><CardArtwork code={card.code} name={card.name} /><span>{getKqCardRarityLabel(card.rarity)}</span><strong>{card.name}</strong><small>{remoteBurnsEnabled ? "Aperçu local · aucune copie enregistrée" : `Tu en possèdes maintenant ${inventory[card.code] ?? 0}`}</small></article>)}</div> : null}
          {burnHistory.length > 0 ? <div className={styles.burnArchive}><Flame /><span><small>Registre permanent · {burnHistory.length} burns</small><strong>Cartes les plus utilisées</strong><div>{mostBurned.map(([code, count]) => <b key={code}>{KQ_CARDS.find((card) => card.code === code)?.name ?? code} ×{count}</b>)}</div></span></div> : null}
          {playerPresentation ? <div className={styles.setupChoices} data-culture-setup-choices>
            {individualLaunch && !initialZoneId && readyZoneChoices.length > 1 && <label className={styles.launchZoneChoice}>Zone à semer
              <select value={launchZone} disabled={remoteAction !== null || careBusy || contractBusy || pendingStart} onChange={event => {
                setPreferredLaunchZone(event.target.value);
                setEnergyEstimate(null);
                setPreparationKey(null);
              }}>{readyZoneChoices.map(member => <option key={member.zoneId} value={member.zoneId}>{getKqZoneIdentity(member.warehouse.sourceState, member.zoneId)?.label ?? member.zoneId} · {KQ_BUDDIES.find(buddie => buddie.code === member.buddieCode)?.name ?? member.buddieCode}</option>)}</select>
            </label>}
            {isPlayerMode ? <div data-arena-tour="culture"><KqCultureBuddies key={initialZoneId ?? "all-zones"} snapshot={preparationWarehouse} activeRuns={visibleRuns} onOpenRun={onOpenRun} chooseVariety={chooseVariety} preferredZoneId={initialZoneId} plantedOn={plantedOn} clock={cultivationClock} individual={individualLaunch}
              ownedCodes={remoteCollection.loading || remoteCollection.error ? null : ownedBuddieCodes}
              artwork={ownedBuddieArtwork} rotation={buddieRotation} loading={remoteCollection.loading} disabled={remoteAction !== null || careBusy || pendingStart}
              onSaved={applyBuddieAssignment} onBlockedChange={setBuddieAssignmentBlocked}
              onOpenWarehouse={() => onOpenWarehouse ? onOpenWarehouse(initialZoneId) : router.push("/arene/placard?view=workshop")}
              onOpenBuddiePacks={onOpenBuddiePacks}
              onRefresh={() => setCollectionRefreshNonce(value => value + 1)} />
              {!individualLaunch && campaignParticipants.length > 0 ? <details className={styles.cultureDisclosure} data-preparation-projections><summary>Rendements et profils estimés</summary><KqCampaignSummary participants={campaignParticipants} /></details> : null}
            </div> : <details className={styles.setupChoice} open={setupSection === "buddie"} data-setup-choice="buddie" data-arena-tour="culture">
              <summary onClick={event => { event.preventDefault(); setSetupSection(setupSection === "buddie" ? null : "buddie"); }}>
                <span className={styles.setupChoiceIcon}><Leaf aria-hidden="true" /></span>
                <span><small>1 · Ta variété</small><strong>{KQ_BUDDIES.find(buddie => buddie.code === selectedBuddie)?.name ?? "Choisir un Buddie"}</strong><em>{buddieStartBlockReason || "Ton Buddie reste dans ta collection."}</em></span>
                <span className={styles.setupChoiceEdit}>{setupSection === "buddie" ? "Fermer" : "Modifier"}<ChevronDown size={16} aria-hidden="true" /></span>
              </summary>
              {setupSection === "buddie" ? <div className={styles.setupChoiceContent}><KqBuddieCarousel buddies={KQ_BUDDIES.filter(buddie => !isPlayerMode || ownedBuddieCodes.includes(buddie.code))}
                artwork={ownedBuddieArtwork} selectedCode={selectedBuddie} rotation={remoteBurnsEnabled ? buddieRotation : undefined} onSelect={setSelectedBuddie} />
                <button type="button" className={styles.setupChoiceDone} data-culture-keep-choice onClick={() => { setSetupSection(null); document.querySelector<HTMLElement>('[data-setup-choice="buddie"] > summary')?.focus(); }}><Check size={16} aria-hidden="true" /> Garder cette variété</button></div> : null}
            </details>}
            {!prepareFarmObservation && <><details className={styles.setupChoice} open={setupSection === "cards"} data-setup-choice="cards">
              <summary onClick={event => { event.preventDefault(); setSetupSection(setupSection === "cards" ? null : "cards"); }}>
                <span className={styles.setupChoiceIcon}><Layers3 aria-hidden="true" /></span>
                <span><small data-game-caption>Cartes de soutien · facultatif</small><strong data-game-caption>{selectedCards.length ? `${selectedCards.length} carte${selectedCards.length > 1 ? "s" : ""} choisie${selectedCards.length > 1 ? "s" : ""}` : "Sans carte de soutien"}</strong>{selectedCards.length > 0 && <span className={styles.supportThumbnails} aria-hidden="true">{Array.from(new Set(selectedCards)).slice(0, 5).map(code =>
                  <CardArtwork key={code} code={code} name={KQ_CARDS.find(card => card.code === code)?.name ?? code} />)}</span>}
                {preparationNotice && <em role="status" data-game-caption data-preparation-adjusted>{preparationNotice}</em>}</span>
                <span className={styles.setupChoiceEdit}>{setupSection === "cards" ? "Fermer" : "Modifier"}<ChevronDown size={16} aria-hidden="true" /></span>
              </summary>
              {setupSection === "cards" ? <div className={styles.setupChoiceContent}>
                <p>Seules les copies jouées pendant la culture seront consommées.</p>
                <KqDeckPreparation deckCodes={selectedCards} inventory={remoteBurnsEnabled && (remoteCollection.loading || remoteCollection.error) ? null : activeInventory}
                  startingXp={preparationStartingXp} loading={remoteBurnsEnabled && remoteCollection.loading} error={remoteBurnsEnabled ? remoteCollection.error : ""} />
                {isPlayerMode ? <KqSupportRecovery inventory={remoteCollection.loading || remoteCollection.error ? null : activeInventory}
                  onReturnToCards={() => document.querySelector<HTMLElement>("[data-deck-preparation]")?.focus({ preventScroll: true })}
                  onOpenDestination={(destination, code) => { if (onOpenMissionDestination) onOpenMissionDestination(destination, code); else if (destination === "market" && onOpenMarket) onOpenMarket(); else if ((destination === "workshop" || destination === "harvests") && onOpenWarehouse) onOpenWarehouse(initialZoneId); else router.push(`/arene/placard?view=${destination === "collection" ? "missions" : destination}`); }} /> : null}
                <div className={styles.setupDeckActions}><button type="button" data-recommended-deck disabled={remoteBurnsEnabled && (remoteCollection.loading || Boolean(remoteCollection.error))} onClick={applyRecommendedDeck}>Deck conseillé</button><button type="button" disabled={selectedCards.length === 0} onClick={saveFavoriteDeck}>{favoriteDeck ? "Enregistrer ce favori" : "Garder comme favori"}</button><button type="button" disabled={!favoriteDeck || remoteBurnsEnabled && (remoteCollection.loading || Boolean(remoteCollection.error))} onClick={restoreFavoriteDeck}>Reprendre mon favori</button><button type="button" disabled={selectedCards.length === 0} onClick={() => setSelectedCards([])}>Retirer les cartes</button></div>
                {deckNotice ? <p role="status">{deckNotice}</p> : null}
                <KqInventoryCarousel inventory={activeInventory} selectedCodes={selectedCards} onAdd={addCardCopy} onRemove={removeCardCopy}
                  loading={remoteBurnsEnabled && remoteCollection.loading} error={remoteBurnsEnabled ? remoteCollection.error : ""} />
                <button type="button" className={styles.setupChoiceDone} data-culture-keep-choice onClick={() => { setPreparationNotice(""); setSetupSection(null); document.querySelector<HTMLElement>('[data-setup-choice="cards"] > summary')?.focus(); }}><Check size={16} aria-hidden="true" /> Garder ces cartes</button></div> : null}
            </details>
            <details className={styles.setupChoice} open={setupSection === "heritage"} data-setup-choice="heritage">
              <summary onClick={event => { event.preventDefault(); setSetupSection(setupSection === "heritage" ? null : "heritage"); }}>
                <span className={styles.setupChoiceIcon}><Sparkles aria-hidden="true" /></span>
                <span><small data-game-caption>Héritage · facultatif</small><strong data-game-caption>{selectedHeritageCard?.name ?? (selectedHeritage ? "Héritage à vérifier" : "Sans héritage")}</strong>{heritageNotice && <em data-game-caption role="status">{heritageNotice}</em>}</span>
                <span className={styles.setupChoiceEdit}>{setupSection === "heritage" ? "Fermer" : "Modifier"}<ChevronDown size={16} aria-hidden="true" /></span>
              </summary>
              {setupSection === "heritage" ? <div className={styles.setupChoiceContent}><KqHeritageCarousel cards={selectableHeritageCards} ownedCodes={remoteHeritageOwnedCodes}
                ownershipRequired={remoteBurnsEnabled} producerNames={remoteHeritageProducerNames}
                selectedCode={selectedHeritage} onSelect={code => { setSelectedHeritage(code); setHeritageNotice(""); }}
                renderArtwork={(card, producerLabel) => <CardArtwork code={card.code} name={card.name} producerName={producerLabel} imageUrl={card.imageUrl} />} />
                <button type="button" className={styles.setupChoiceDone} data-culture-keep-choice onClick={() => { setSetupSection(null); document.querySelector<HTMLElement>('[data-setup-choice="heritage"] > summary')?.focus(); }}><Check size={16} aria-hidden="true" /> Garder ce choix</button></div> : null}
            </details>
</>}
          </div> : <KqBuddieCarousel buddies={KQ_BUDDIES} artwork={ownedBuddieArtwork} selectedCode={selectedBuddie} rotation={remoteBurnsEnabled ? buddieRotation : undefined} onSelect={setSelectedBuddie} />}
          {!prepareFarmObservation && <>
          <h2 id="placard-deck" tabIndex={-1} className={styles.deckSectionTitle}>{isPlayerMode ? "3" : "2"}. Botte du Chanvrier <small>{selectedCards.length} carte{selectedCards.length > 1 ? "s" : ""}</small></h2>
          <p className={`${styles.deckNotice} ${styles.deckSelectionNotice}`} role="status" aria-live="polite">{deckNotice || "Ajoute autant de copies que tu en possèdes. Chaque copie jouée sera brûlée."}</p>
          <div className={styles.deckOdds}><div><span>Taille du deck</span><strong>{selectedCards.length}</strong></div><div><span>Références différentes</span><strong>{selectedReferenceCount}</strong></div><p>Plus le deck est grand, moins une carte précise a de chances d’apparaître dans ta main de {KQ_HAND_SIZE} cartes.</p></div>
          <div className={styles.deckCoverage}><span>Couverture des situations</span><div>{Object.entries(COVERAGE_LABELS).map(([tag, label]) => { const count = deckCoverage[tag as keyof typeof COVERAGE_LABELS]; return <b key={tag} data-empty={count === 0 || undefined}>{label}<small>{count}</small></b>; })}<b data-versatile><Sparkles /> Polyvalentes<small>{deckCoverage.versatile}</small></b></div><p>Même à zéro, les dés et les cartes polyvalentes restent utilisables.</p></div>
          <div className={styles.deckQuickActions}><span>Composition rapide</span><div><button type="button" data-recommended-deck onClick={applyRecommendedDeck}>Deck conseillé</button><button type="button" onClick={() => applyCollectionDeck("one-each")}>1 de chaque</button><button type="button" onClick={() => applyCollectionDeck("all-copies")}>Toutes mes copies</button><button type="button" disabled={selectedCards.length === 0} onClick={() => { setSelectedCards([]); setDeckNotice("Deck vidé. Tu peux commencer sans carte Botte du Chanvrier."); }}>Vider</button></div></div>
          <div className={styles.favoriteDeckActions}><span>Deck favori · local</span><div><button type="button" disabled={selectedCards.length === 0} onClick={saveFavoriteDeck}>{favoriteDeck ? "Remplacer le favori" : "Enregistrer"}</button><button type="button" disabled={!favoriteDeck} onClick={restoreFavoriteDeck}>Restaurer</button><button type="button" disabled={!favoriteDeck} onClick={deleteFavoriteDeck}>Supprimer</button></div></div>
          <div className={styles.deckFilters} aria-label="Filtrer les cartes Botte du Chanvrier">{([['all', 'Toutes'], ['equipment', 'Équipement'], ['know-how', 'Savoir-faire'], ['luck', 'Chance']] as const).map(([value, label]) => <button key={value} type="button" data-selected={deckFilter === value || undefined} aria-pressed={deckFilter === value} onClick={() => setDeckFilter(value)}>{label}</button>)}</div>
          <label className={styles.deckRarityFilter}>Rareté<select aria-label="Filtrer le deck par rareté" value={deckRarity} onChange={event => setDeckRarity(event.target.value)}><option value="all">Toutes les raretés</option>{Object.entries(KQ_CARD_RARITY_LABELS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
          <p className={styles.deckNotice}>Une seule carte épique peut être jouée par culture.</p>
          <div className={styles.deckChoices}>{supportCards.map((card) => { const challengeFit = getKqCardChallengeFit(card, rewardableDailyChallenges.map((challenge) => challenge.code)); const selectedCopies = selectedCards.filter((code) => code === card.code).length; const ownedCopies = activeInventory[card.code] ?? 0; const drawChance = getKqOpeningHandChance(selectedCards.length, selectedCopies); return <article key={card.code} className={styles.deckChoiceCard} data-selected={selectedCopies > 0 || undefined} data-empty={ownedCopies <= 0 || undefined} data-challenge-fit={challengeFit || undefined}><CardArtwork code={card.code} name={card.name} /><span>{CATEGORY_LABELS[card.category]}</span>{challengeFit ? <i className={styles.challengeFit}><Star /> Aide défi</i> : null}<strong>{card.name}</strong><CardEffectGuide card={card} /><em>{ownedCopies} copie(s) · {card.xpCost} XP</em>{selectedCopies > 0 ? <small className={styles.drawChance}>{drawChance}% dans la première main</small> : null}<div><button type="button" aria-label={`Retirer une copie de ${card.name}`} disabled={selectedCopies <= 0} onClick={() => removeCardCopy(card.code)}>−</button><b>{selectedCopies} / {ownedCopies}</b><button type="button" aria-label={`Ajouter une copie de ${card.name}`} disabled={selectedCopies >= ownedCopies} onClick={() => addCardCopy(card.code)}>+</button></div></article>; })}</div>
          </>}
          <div className={styles.pbiReserve}><span>Suivi vivant · intrants et protection biologique</span><p>Observation gratuite dans Santé. Les intrants et auxiliaires s’y achètent et restent hors du deck.</p></div>
          {isPlayerMode && !api.isTutorial ? <KqCultureContract disabled={remoteAction !== null || careBusy || pendingStart} onBusyChange={setContractBusy} /> : null}
          {noFreeZone ? null : playerPresentation ? <section className={styles.setupLaunch} data-culture-preparation aria-labelledby="culture-preparation-title"
            data-sylvain-preparation={isPlayerMode && !practiceSession && !buddieStartBlockReason && campaignParticipants.length > 0 ? "ready" : undefined}>
            <div><h2 id="culture-preparation-title">{individualLaunch ? "Semer un lot" : "Prêt à cultiver ?"}</h2>{(!individualLaunch || seedLabel) && <p>{individualLaunch ? seedLabel ? prepareFarmObservation ? seedLabel : `${seedLabel} · ${selectedCards.length} carte${selectedCards.length > 1 ? "s" : ""} de soutien` : null : isPlayerMode ? "6 étapes communes de dés, cartes et soins." : "6 étapes à jouer. Le sol vivant est inclus."}</p>}{buddieStartBlockReason ? <p className={styles.setupLaunchWarning} role="status">{buddieStartBlockReason}</p> : null}</div>
            {individualLaunch && launchParticipants[0] && <KqBuddieCultivationStats code={preparationBuddie} context={plantedOn ? getKqBuddieSelectionContext(
              launchParticipants[0].warehouse.sourceState, launchParticipants[0].zoneId, plantedOn, getKqZoneIdentity(launchParticipants[0].warehouse.sourceState, launchParticipants[0].zoneId)?.label ?? "Zone sélectionnée", cultivationClock,
            ) : undefined} />}
            {(!individualLaunch || seedMember || api.isTutorial) && <button type="button" data-culture-start-review data-sylvain-target="supplies-open" disabled={Boolean(buddieStartBlockReason) || remoteAction !== null || careBusy || contractBusy} onClick={() => { setEnergyEstimate(null); setSowingBudget({ status: "loading" }); setSoilReady(null); setPendingStart(true); }}>{remoteAction !== null || careBusy || contractBusy ? "Action en cours…" : individualLaunch ? "Voir le devis" : isPlayerMode ? "Vérifier et lancer" : "Lancer ma culture"}<ArrowRight size={20} aria-hidden="true" /></button>}
            <details><summary>Comment se déroule une étape ?</summary>{prepareFarmObservation ? <p>Reviens aux jalons indiqués, vérifie l’étape et enregistre le bilan. Les cartes et les dés sont réservés à l’Arène.</p> : <KqHelpDashboard>
              <KqHelpSteps art="help-culture" steps={[
                { label: "Lire la situation", detail: "Carte ou soin facultatif.", art: "help-plan" },
                { label: "Lancer les dés", detail: "Une réaction reste possible.", art: "help-training" },
                { label: "Valider le résultat", detail: individualLaunch ? "Les prochains dés s’ouvrent au jalon suivant." : "Puis passer à l’étape suivante." },
              ]} />
              <KqHelpNote>Achats et cartes consommées demandent toujours ton action.</KqHelpNote>
            </KqHelpDashboard>}</details>
          </section> : <KqCulturePreparation cardCount={selectedCards.length} note="Sol vivant inclus. Seules les cartes jouées sont consommées." disabled={Boolean(buddieStartBlockReason)} disabledReason={buddieStartBlockReason} busy={(remoteAction !== null || careBusy)} onEditDeck={() => {
            const target = document.getElementById("inventory-carousel-title") ?? document.getElementById("placard-deck");
            target?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
            target?.focus({ preventScroll: true });
          }} onStart={()=>setPendingStart(true)} />}
          {remoteBurnsEnabled ? (
            <section id="placard-reserve" tabIndex={-1} className={styles.officialFlowerReserve}>
              {viewMode === "arena" && juryDataReady && !api.isTutorial && <KqRevenge flowers={officialFlowers} battles={officialBattles} />}
              {!juryDataReady || reserveFlowers.length === 0 ? <header><h2>Mes Fleurs d’Arène</h2></header> : null}
              {!juryDataReady ? <div className={styles.jurySelection} role={selectionError ? "alert" : undefined} data-jury-loading>{selectionError ? <p>{selectionError}</p> : <KqGameLoading>Ouverture de tes Fleurs d’Arène…</KqGameLoading>}{selectionError ? <button type="button" onClick={() => setCollectionRefreshNonce(value => value + 1)}>Réessayer</button> : null}</div> : initialFlowerId && juryTarget.kind === "missing" ? <div ref={jurySelectionNotice} className={styles.jurySelection} data-jury-selection="missing" tabIndex={-1} role="status"><strong>Lot {initialFlowerId.slice(0, 8)}</strong><p>{recentBattlesLoaded ? "Ce lot n’apparaît ni dans la réserve ni dans les duels récents chargés." : "Cette Fleur n’apparaît plus dans la réserve. Son verdict peut se trouver dans les duels récents."}</p>{!recentBattlesLoaded ? <button type="button" disabled={recentBattlesLoading} onClick={() => void loadRecentBattles()}>{recentBattlesLoading ? "Recherche du verdict…" : "Rechercher son verdict"}</button> : null}<button type="button" onClick={() => openStorage(initialFlowerId)}>Retrouver ce lot dans le stockage</button>{recentBattlesError ? <p role="alert">{recentBattlesError}</p> : null}</div> : null}
              {juryDataReady && reserveFlowers.length > 0 ? (
                <KqCardCarousel id="jury-flowers-title" title="Mes Fleurs d’Arène" label="Fleurs d’Arène en réserve" count={reserveFlowers.length} className={styles.juryFlowerCarousel} preservePosition showPosition
                  intro={<p className={styles.juryCarouselIntro}>{reserveFlowers.length} Fleur{reserveFlowers.length > 1 ? "s" : ""} en réserve. Les Fleurs déjà jugées se retrouvent dans Mes duels.</p>}>
                  {reserveFlowers.map((flower) => {
                    const readiness = getKqJuryReadiness(flower);
                    const trim = getKqTrimPresentation(flower.trim);
                    return (
                    <div className={styles.officialFlowerSlot} key={flower.id} id={`placard-flower-${flower.id}`} role="listitem" aria-labelledby={`jury-flower-name-${flower.id}`} tabIndex={-1} data-requested={initialFlowerId === flower.id || undefined}>
                      <div className={styles.juryFlowerArt} data-jury-flower-card={flower.id}>
                        <FlowerTcgCard
                          varietyName={flower.varietyName}
                          varietyCode={flower.varietyCode}
                          tier={flower.tier ?? getKqHarvestTier(flower.quality, flower)}
                          quality={flower.quality}
                          stats={flower.stats}
                          imageUrl={ownedBuddieArtwork[flower.varietyCode]?.imageUrl}
                          reference={`Fleur ${flower.id.slice(0, 8)}`}
                          status={flower.status}
                          statusLabel={flower.status === "available" ? readiness.label : undefined}
                          selected={pendingTrainingFlowerId === flower.id || pendingRandomQueueFlowerId === flower.id}
                        />
                      </div>
                      <div className={styles.juryFlowerInfo}>
                      <div className={styles.juryFlowerIdentity}>
                        <h3 id={`jury-flower-name-${flower.id}`}>{flower.varietyName}</h3>
                        <p>Qualité de culture : <strong>{flower.quality.toLocaleString("fr-FR")} pts</strong> · Fleur {flower.id.slice(0, 8)}</p>
                      </div>
                      {flower.status === "locked" ? <p className={styles.curingStatus}>Duel engagé</p> : null}
                      {flower.status === "available" ? (
                        readiness.ready ? <>
                          <p className={styles.curingStatus}>{readiness.description} · prête pour le jury</p>
                          <p className={styles.juryFlowerConsequence} id={`jury-flower-use-${flower.id}`}>Dans les deux modes, la Fleur d’Arène est consommée au verdict. Ton stock récolté est conservé.</p>
                          <div className={styles.juryFlowerChoices}>
                            <div>
                              <button type="button" disabled={matchmakingLoading || juryCheckNeeded} data-culture-ranked-flower={flower.id} aria-describedby={`jury-ranked-${flower.id} jury-flower-use-${flower.id}`} onClick={() => { setRemoteNotice(""); setPendingRandomQueueFlowerId(flower.id); }}>
                                <Swords aria-hidden="true" /> Duel classé
                              </button>
                              <p id={`jury-ranked-${flower.id}`}>Contre un joueur · attente possible.<br />Classement et série en jeu.</p>
                            </div>
                            <div>
                              <button type="button" disabled={matchmakingLoading || juryCheckNeeded} data-culture-training-flower={flower.id} aria-describedby={`jury-training-${flower.id} jury-flower-use-${flower.id}`} onClick={() => { setRemoteNotice(""); setPendingTrainingFlowerId(flower.id); }}>
                                <Dices aria-hidden="true" /> Entraînement immédiat
                              </button>
                              <p id={`jury-training-${flower.id}`}>Adversaire automatique · sans attente.<br />Sans effet sur le classement ni la série.</p>
                            </div>
                          </div>
                        </> : <>
                          <div className={styles.curingStatus} data-culture-curing={flower.id}>
                            {flower.storage?.stage === "curing" ? <KqProgressMeter label="Affinage avant jury" value={flower.storage.progressPercent} max={100}
                              valueLabel={`${flower.storage.progressPercent.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} %`}
                              hint={`Fin prévue : ${formatKqDate(flower.storage.readyAt)}`} />
                              : <p>{flower.storage?.stage === "ready" ? "Affinage terminé." : "État de l’affinage à vérifier."}</p>}
                            <p data-jury-trim-status={trim.status}><strong>{trim.label}.</strong> {trim.description}</p>
                            {flower.storage?.capacity && flower.storage.capacity.overflowUnits > 0 ? <p>Une partie de cette récolte attend un contenant.</p> : null}
                          </div>
                          {trim.status !== "ready" ? <button type="button" data-culture-open-trim={flower.id} onClick={() => onOpenTrim ? onOpenTrim(flower.id) : router.push(getKqTrimHref(flower.id, "arena"))}>{trim.buttonLabel}<ArrowRight aria-hidden="true" /></button> : null}
                          {trim.status === "unknown" ? <button type="button" data-jury-refresh-trim onClick={() => setCollectionRefreshNonce(value => value + 1)}>Actualiser le suivi</button> : null}
                          <button type="button" data-culture-open-storage={flower.id} onClick={() => openStorage(flower.id)}>Voir le stockage <ArrowRight aria-hidden="true" /></button>
                        </>
                      ) : flower.status === "queued" ? (
                        <>
                          <p className={styles.queueWait} role="status">Recherche en cours · {formatKqQueueWait(flower.queuedAt)}</p>
                          <button type="button" disabled={matchmakingLoading || juryCheckNeeded} onClick={() => void leaveRandomBattleQueue(flower.id)}>
                            <X /> Retirer de la file
                          </button>
                        </>
                      ) : flower.status === "locked" ? <button type="button" data-culture-follow-duel={flower.id} onClick={() => {
                        const battle = officialBattles.find(battle => battle.status === "locked" && battle.playerFlower.id === flower.id);
                        const target = Array.from(gameViewportRef.current?.querySelectorAll<HTMLElement>("[data-pending-battle]") ?? []).find(node => node.dataset.battleId === battle?.id);
                        if (target) { target.focus({ preventScroll: true }); target.scrollIntoView({ block: "start", behavior: "instant" }); }
                        else void loadRecentBattles();
                      }}>Voir le duel <ArrowRight aria-hidden="true" /></button> : null}
                      <details className={styles.juryFlowerDetails} data-jury-flower-details={flower.id}>
                        <summary>Analyses de la Fleur <ChevronDown aria-hidden="true" /></summary>
                        <div className={styles.juryFlowerDetailContent}>
                          <div className={styles.juryFlowerAnalysis}>
                            {flower.cannabinoidReport ? <KqCannabinoidReport report={flower.cannabinoidReport} /> : <p>Aucune analyse de cannabinoïdes enregistrée pour cette Fleur.</p>}
                            <PinnedRouteFlowerTarget route={routePlan?.route ?? null} stats={flower.stats} />
                          </div>
                        </div>
                      </details>
                      </div>
                    </div>
                  ); })}
                </KqCardCarousel>
              ) : juryDataReady ? <p className={styles.emptyFlowerReserve}>Aucune Fleur en attente de jury. Retrouve les verdicts dans Mes duels ou poursuis tes cultures.</p> : null}
              <details className={styles.duelHelp}>
                <summary>Duels : règles et récompenses <ChevronDown aria-hidden="true" /></summary>
                <aside aria-label="Comparaison des récompenses de duel"><KqHelpDashboard>
                  <KqHelpGrid art="help-training" items={[
                    { label: "Duel aléatoire · classé", value: `${KQ_REWARD_BALANCE.pvp.directSeasonPoints.min} à ${KQ_REWARD_BALANCE.pvp.directSeasonPoints.max} points directs`, detail: `${KQ_REWARD_BALANCE.pvp.arenaExperience.min} à ${KQ_REWARD_BALANCE.pvp.arenaExperience.max} EXP · Elo + série · ${KQ_REWARD_BALANCE.pvp.winnerCardCount} cartes au gagnant.`, art: "harvest" },
                    { label: "Entraînement · immédiat", value: `${KQ_REWARD_BALANCE.training.arenaExperience.min.toLocaleString("fr-FR")} EXP`, detail: `0 point direct · sans Elo ni série · ${KQ_REWARD_BALANCE.training.winnerCardCount} carte si victoire.` },
                    { label: "Défis du jour · deux modes", value: `Jusqu’à +${remainingDailyChallengePoints} points`, detail: "Encore disponibles aujourd’hui. Encaissés une seule fois.", art: "missions" },
                  ]} />
                </KqHelpDashboard></aside>
              </details>
            </section>
          ) : null}
          {viewMode === "arena" && isPlayerMode && !practiceSession ? <KqLotLeague /> : null}
          {remoteBurnsEnabled && juryDataReady ? <section className={styles.officialBattles}>
            {officialChallengeReward ? <div className={styles.officialChallengeReward}><Star /><span><strong>+{officialChallengeReward.points} points de défis</strong><small>{officialChallengeReward.titles.length > 0 ? officialChallengeReward.titles.join(" · ") : "Aucun défi supplémentaire validé"}</small></span></div> : null}
            <KqBattleHistory battles={officialBattles} pending={matchmakingLoading || juryCheckNeeded} onRequestVerdict={setPendingOfficialVerdictId}
              initialBattleId={viewMode === "arena" && juryTarget.kind === "battle" ? juryTarget.id : undefined} onOpenLot={onOpenMarket}
              onLoadRecent={() => void loadRecentBattles()} loadingRecent={recentBattlesLoading} recentLoaded={recentBattlesLoaded} recentError={recentBattlesError} />
          </section> : null}
          {viewMode === "arena" ? <details className={styles.jurySeason} data-jury-season><summary>Classement et progression <ChevronDown aria-hidden="true" /></summary>{officialRankProgress || !isPlayerMode || api.isTutorial ? seasonBoard : <p>Le classement est momentanément indisponible.</p>}</details> : null}
          {battleHistory.length > 0 ? <section className={styles.battleHistory}><span>Archives locales</span><h2>Derniers concours</h2><div>{battleHistory.slice(0, 5).map((receipt) => <article key={receipt.id}><Flame /><span><strong>{receipt.playerFlower.variety} vs {receipt.opponentFlower.variety}</strong><small>{receipt.winner === "player" ? "Victoire" : "Défaite"} · brûlées le {formatKqDate(receipt.burnedAt)}</small></span><b>{receipt.rounds.filter((round) => round.winner === "player").length}–{receipt.rounds.filter((round) => round.winner === "opponent").length}</b></article>)}</div></section> : null}
        </section>
        {showOnboarding && !simulationSurface ? <div className={styles.onboardingBackdrop} role="presentation" onClick={closeOnboarding}><section className={styles.onboarding} role="dialog" aria-modal="true" aria-labelledby="kq-guide-title" aria-describedby="kq-guide-intro" onClick={(event) => event.stopPropagation()}><button type="button" className={styles.onboardingClose} aria-label="Fermer les règles" onClick={closeOnboarding}><X /></button><h2 id="kq-guide-title">Cultive. Transforme. Réinvestis.</h2><p id="kq-guide-intro" className={styles.onboardingIntro}>Tes choix de culture fabriquent une récolte unique. Sa qualité ouvre de meilleurs débouchés, finance ton atelier et construit ta réputation.</p><div className={styles.onboardingSteps}>
          <article><ShoppingBag /><b>1. Prépare ton atelier</b><p>Remplis le bac si ta zone est équipée d’un bac de sol vivant. Choisis ton Buddie et tes cartes <strong>Botte du Chanvrier</strong>. Les équipements durables déjà achetés renforcent chaque nouvelle partie.</p></article>
          <article><Dices /><b>2. Passe les 6 étapes</b><p>Lance les dés, réponds aux situations et dépense tes cartes au bon moment. Protège à la fois la <strong>qualité</strong> et la quantité récoltée.</p></article>
          <article><Layers3 /><b>3. Range et affine ta récolte</b><p>Choisis les contenants de chaque lot, en gardant les variétés séparées. L’affinage commence à la récolte et avance hors connexion. Tes équipements protègent les fleurs pendant cette attente.</p></article>
          <article><Scale /><b>4. Choisis ton verdict</b><p>Au Stockage, le jury individuel note ton lot sans consommer ta Fleur d’Arène. En entraînement ou en classé, tu la dépenses pour un duel. Ton stock reste disponible.</p></article>
          <article><Flame /><b>5. Choisis ton débouché</b><p>Après le verdict, vends le lot brut, transforme-le en hash ou rosin, ou valorise-le en biomasse. L’affinage déjà accompli reste acquis.</p></article>
          <article><Trophy /><b>6. Réinvestis intelligemment</b><p>Utilise ton argent pour améliorer tente, lumière et machines. La qualité vendue augmente aussi ta <strong>réputation</strong> et départage le classement.</p></article>
        </div><button type="button" className={styles.primaryButton} onClick={closeOnboarding}>C’est parti · préparer mon atelier</button></section></div> : null}
          {pendingStart ? <AppDialog open onClose={() => setPendingStart(false)}
            title={<span id="culture-system-burn-title">{individualLaunch ? "Semer ce lot ?" : isPlayerMode ? "Lancer mes cultures ?" : "Commencer la culture ?"}</span>}
            labelledBy="culture-system-burn-title" className={styles.verdictDialog} bodyClassName={styles.startConfirm}
            dialogProps={individualLaunch ? { "data-sowing-confirmation": true } : undefined}
            footer={individualLaunch ? <div className={styles.sowingFooter}>
              <div className={styles.sowingCost} aria-live="polite">
                {sowingBudget.status === "ready" && energyEstimate?.mode === energyMode
                  ? <><span>Débité au semis</span><strong>0 €</strong>
                    {sowingSoilBlocked ? <small>Sol à vérifier</small> : !practiceSession && !preparationKey ? <small>Préparation à vérifier</small> : null}</>
                  : <strong>{sowingBudget.status === "unavailable" ? "Devis indisponible" : "Calcul…"}</strong>}
              </div>
              {sowingBudget.status === "unavailable" ? <button type="button" data-refresh-sowing
                disabled={remoteAction !== null || careBusy || contractBusy} onClick={() => {
                  setEnergyEstimate(null);
                  setSowingBudget({ status: "loading" });
                  setSowingRefresh(value => value + 1);
                }}>Recalculer le devis</button> : <button type="button" disabled={remoteAction !== null || careBusy || contractBusy || Boolean(buddieStartBlockReason)
                || sowingSoilBlocked || (!practiceSession && !preparationKey) || sowingBudget.status !== "ready" || !energyEstimate || energyEstimate.mode !== energyMode}
                data-culture-confirm-start data-sylvain-target="launch" onClick={() => void startSelectedGame()}>
                <Sprout size={18} aria-hidden="true" />{remoteAction === "start" ? "Semis en cours…" : "Semer le lot"}
              </button>}
            </div> : undefined}>
            {isPlayerMode && !practiceSession && <div data-farm-guide-host />}
            {practiceSession ? <p className={styles.startTrialNotice}>Essai · cartes et budget fictifs</p> : null}
            {individualLaunch ? <>
              {seedMember && <div className={styles.sowingIdentity} data-culture-launch-scope>
                <span className={styles.sowingCard} aria-hidden="true">{seedArtwork ? <CardArtwork code={seedMember.buddieCode} name={preparationBuddie} imageUrl={seedArtwork} /> : <Sprout size={24} />}</span>
                <div><strong>{KQ_BUDDIES.find(buddie => buddie.code === seedMember.buddieCode)?.name ?? seedMember.buddieCode}</strong>
                  <span>{getKqZoneIdentity(seedMember.warehouse.sourceState, seedMember.zoneId)?.label ?? seedMember.warehouse.zones[0]?.name ?? "Zone"} · {seedMember.warehouse.activeAreaM2.toLocaleString("fr-FR")} m²</span>
                </div>
              </div>}
              {sowingBudget.status === "ready" && energyEstimate?.mode === energyMode && <div className={styles.restartBudget} data-sowing-reserve aria-live="polite">
                <strong>Budget conseillé pour le cycle · {formatKqCash(sowingBudget.cycle.reserveCents)}</strong>
                <small>Énergie et fournitures · <span data-sowing-budget>{formatKqCash(sowingBudget.totalCents)}</span>. Analyse à la récolte · {formatKqCash(sowingBudget.cycle.analysisCents)}. Hors soins et anciennes factures.</small>
                {sowingBudget.cycle.cashCents !== null && <small>Trésorerie : {formatKqCash(sowingBudget.cycle.cashCents)}{sowingBudget.cycle.shortfallCents !== null && sowingBudget.cycle.shortfallCents > 0 && <> · Il manque {formatKqCash(sowingBudget.cycle.shortfallCents)} pour cette réserve.</>}</small>}
              </div>}
              {needsSoilCheck && launchZone && <KqLivingBedControls key={launchZone} zoneId={launchZone} compactSowing
                disabled={remoteAction !== null} onPaid={(cashCents) => setSowingBudget(current => current.status !== "ready" ? current : {
                  ...current, cycle: { ...current.cycle, cashCents, shortfallCents: Math.max(0, current.cycle.reserveCents - cashCents) },
                })}
                onSnapshot={snapshot => {
                  const status = snapshot && getKqSowingSoilStatus(snapshot.livingSoil, launchZone);
                  setSoilReady({zoneId:launchZone,canSow:status==="ready"||status==="legacy"});
                }} />}
              <KqWarehouseLaunchSupplies members={launchParticipants} onReady={setPreparationKey} />
              <details className={styles.sowingCharges} data-sowing-charges>
                <summary>Charges et échéances <ChevronDown size={16} aria-hidden="true" /></summary>
                <KqEnergyPanel key={sowingRefresh} zoneId={launchZone} disabled={remoteAction !== null || careBusy}
                  selectedMode={energyMode} onModeChange={setEnergyMode} onQuoteChange={setEnergyEstimate} onSowingBudgetChange={setSowingBudget} />
              </details>
            </> : <>
              {isPlayerMode && launchParticipants.length > 0 ? <p className={styles.startScope} data-culture-launch-scope>{seedLabel && <strong>{seedLabel} · </strong>}<strong>{launchParticipants.length} Buddie{launchParticipants.length > 1 ? "s" : ""} · {getKqCampaignTotals(launchParticipants).areaM2.toLocaleString("fr-FR")} m²</strong></p> : null}
              {playerPresentation ? <KqEnergyPanel zoneId={launchZone} campaign={isPlayerMode} campaignZoneCount={launchParticipants.length} disabled={(remoteAction !== null || careBusy)} selectedMode={energyMode} onModeChange={setEnergyMode} onQuoteChange={setEnergyEstimate} /> : null}
              {isPlayerMode && launchParticipants.length > 0 ? <details data-culture-launch-participants><summary>Buddies et zones</summary>
                <ul className={styles.startParticipants}>{launchParticipants.map(member => <li key={member.zoneId}>
                  <strong>{KQ_BUDDIES.find(buddie => buddie.code === member.buddieCode)?.name ?? member.buddieCode}</strong>
                  <span>{getKqZoneIdentity(member.warehouse.sourceState, member.zoneId)?.label ?? member.warehouse.zones[0]?.name ?? "Zone"} · {member.warehouse.activeAreaM2.toLocaleString("fr-FR")} m²</span>
                </li>)}</ul>
                <p>Les Buddies partagent les mêmes étapes et les mêmes cartes.</p>
              </details> : null}
              <p><strong>Aucune carte consommée au départ.</strong></p>
              {playerPresentation ? <p data-culture-timing>{practiceSession
                ? "Dans ta partie personnelle, la date de fin d’affinage est indiquée sur ton lot."
                : "Après la récolte, l’affinage avance même hors connexion. La date de fin est indiquée sur ton lot."}</p> : null}
              <details data-culture-launch-cards><summary>Cartes et déroulement</summary><KqHelpDashboard>
                <KqHelpGrid art="collection" items={[
                  { label: "Dans ton deck", value: `${selectedCards.length} cartes choisies`, detail: "Disponibles pendant la culture." },
                  { label: "Copies consommées", value: "Seulement celles jouées" },
                ]} />
                <KqHelpNote>Avance à ton rythme, étape par étape.</KqHelpNote>
              </KqHelpDashboard></details>
            </>}
            {buddieStartBlockReason || remoteNotice ? <p className={styles.modalNotice} role="status" data-sylvain-launch-reason>{buddieStartBlockReason || remoteNotice}</p> : null}
            {isPlayerMode && remoteNotice && remoteAction === null ? <button type="button" className={styles.startRecovery} data-culture-refresh-preparation data-sylvain-target="launch-refresh" disabled={careBusy || contractBusy} onClick={() => {
              setPendingStart(false);
              setRemoteNotice("");
              setEnergyEstimate(null);
              setCollectionRefreshNonce(value => value + 1);
            }}>Actualiser la préparation</button> : null}
            {!individualLaunch && <div className={styles.startConfirmActions}>
              <button type="button" onClick={() => setPendingStart(false)}>{remoteAction === "start" ? "Fermer" : "Annuler"}</button>
              <button type="button" disabled={(remoteAction !== null || careBusy) || Boolean(buddieStartBlockReason) || (isPlayerMode && !practiceSession && !preparationKey) || (playerPresentation && (!energyEstimate || energyEstimate.mode !== energyMode))}
                data-culture-confirm-start data-sylvain-target="launch" onClick={() => void startSelectedGame()}>{remoteAction === "start" ? "Confirmation…" : isPlayerMode ? "Lancer mes cultures" : "Commencer"}<ArrowRight size={18} aria-hidden="true" /></button>
            </div>}
          </AppDialog> : null}
          {pendingRandomQueueFlowerId ? <AppDialog open onClose={() => { juryPresentation.current = false; setPendingRandomQueueFlowerId(null); }} title="Le jury" labelledBy="random-queue-title" className={styles.verdictDialog} bodyClassName={styles.burnConfirm}><Swords /><span>{practiceSession ? "Duel classé d’essai" : "Duel aléatoire · classé"}</span><h2 id="random-queue-title">Entrer dans le duel classé ?</h2><p data-jury-confirm-flower={pendingRandomQueueFlowerId}>{officialFlowers.find(flower => flower.id === pendingRandomQueueFlowerId)?.varietyName} · Fleur {pendingRandomQueueFlowerId.slice(0, 8)}</p><p>Une Fleur d’un autre joueur est tirée au hasard, quelle que soit sa qualité. Tu peux retirer la tienne pendant l’attente. Dès qu’un adversaire est trouvé, le verdict est automatique et les deux Fleurs d’Arène sont définitivement consommées.</p><p data-jury-stock-consequence>Ton stock récolté{practiceSession ? " dans cet essai" : ""} est conservé. Le verdict ouvre ses possibilités de vente ; la Fleur d’Arène ne pourra plus servir en duel.</p><small>{!practiceSession && "Le verdict compte pour les missions de duels. Les points de ce duel humain sont convertis en points au Général. "}Gain garanti au verdict : {KQ_REWARD_BALANCE.pvp.directSeasonPoints.min} à {KQ_REWARD_BALANCE.pvp.directSeasonPoints.max} points de saison directs et {KQ_REWARD_BALANCE.pvp.arenaExperience.min} à {KQ_REWARD_BALANCE.pvp.arenaExperience.max} EXP. Le gagnant reçoit {KQ_REWARD_BALANCE.pvp.winnerCardCount} cartes Botte du Chanvrier.</small>{remoteNotice ? <small className={styles.modalNotice}>{remoteNotice}</small> : null}<div><button type="button" onClick={() => { juryPresentation.current = false; setPendingRandomQueueFlowerId(null); }}>{matchmakingLoading ? "Fermer" : "Annuler"}</button><button type="button" className={styles.burnButton} disabled={matchmakingLoading || juryCheckNeeded} onClick={() => void joinRandomBattleQueue(pendingRandomQueueFlowerId)}><Swords /> {matchmakingLoading ? "Recherche…" : "Entrer dans la file"}</button></div>{matchmakingLoading ? <p className={styles.modalNotice}>Tu peux fermer cette fenêtre : l’action soumise au jury continue.</p> : null}{juryCheckNeeded ? juryRecovery : null}</AppDialog> : null}
          {pendingTrainingFlowerId ? <AppDialog open onClose={() => { juryPresentation.current = false; setPendingTrainingFlowerId(null); }} title="Le jury" labelledBy="remote-battle-title" className={styles.verdictDialog} bodyClassName={styles.burnConfirm}><Swords /><span>{practiceSession ? "Entraînement d’essai" : "Entraînement immédiat"}</span><h2 id="remote-battle-title">Évaluer cette Fleur ?</h2><p data-jury-confirm-flower={pendingTrainingFlowerId}>{officialFlowers.find(flower => flower.id === pendingTrainingFlowerId)?.varietyName} · Fleur {pendingTrainingFlowerId.slice(0, 8)}</p><p data-jury-stock-consequence>Ton stock récolté{practiceSession ? " dans cet essai" : ""} est conservé. La Fleur d’Arène sera définitivement consommée : elle ne pourra plus servir en duel.</p><p>Verdict immédiat contre un adversaire automatique tiré au hasard. Le lot pourra ensuite être vendu selon les offres disponibles.</p><small>{!practiceSession && "Le verdict compte pour les missions de duels. Cet entraînement ne rapporte aucun point de duel au Général. "}{KQ_REWARD_BALANCE.training.arenaExperience.min.toLocaleString("fr-FR")} EXP d’Arène · 1 carte si victoire. Sans effet sur ton Elo ni ta série.</small><details><summary>Défis du jour</summary><KqHelpGrid art="missions" items={[{ label: "Défis validés", value: "Points de saison en plus", detail: "Selon les conditions du défi." }]} /></details>{remoteNotice ? <small className={styles.modalNotice}>{remoteNotice}</small> : null}<div><button type="button" onClick={() => { juryPresentation.current = false; setPendingTrainingFlowerId(null); }}>{matchmakingLoading ? "Fermer" : "Annuler"}</button><button type="button" className={styles.burnButton} disabled={matchmakingLoading || juryCheckNeeded} data-culture-confirm-training onClick={() => void confirmRemoteBattle()}><Swords /> {matchmakingLoading ? "Tirage et jury…" : "Lancer l’entraînement"}</button></div>{matchmakingLoading ? <p className={styles.modalNotice}>Tu peux fermer cette fenêtre : l’action soumise au jury continue.</p> : null}{juryCheckNeeded ? juryRecovery : null}</AppDialog> : null}
          {botBattleResult ? (
            <KqBattleVerdictDialog battleId={botBattleResult.battleId}
              revenge={!api.isTutorial && botRecapBattle && <KqRevenge flowers={officialFlowers} battles={officialBattles} battle={botRecapBattle} />} flowerId={botBattleResult.playerFlowerId} kind="training" winner={botBattleResult.winner}
              subtitle={`Face à ${botBattleResult.opponentName} · ${botBattleResult.varietyName}.`}
              rounds={botBattleResult.rounds} experience={botBattleResult.experienceAwarded}
              challengePoints={botBattleResult.challengePoints} challenges={botBattleResult.completedChallenges.map(challenge => challenge.title)}
              cardCount={botBattleResult.rewardCard ? 1 : 0}
              rewardCard={botBattleResult.rewardCard ? { ...botBattleResult.rewardCard, imageUrl: getKqCardArtwork(botBattleResult.rewardCard.code) ?? botBattleResult.rewardCard.imageUrl } : null}
              trainingProgress={`${botBattleResult.todayCount}/${botBattleResult.dailyLimit}`}
              playerStats={botRecapBattle?.playerFlower.stats} opponentStats={botRecapBattle?.opponentFlower.stats}
              onPrepare={onOpenGame || viewMode !== "arena" ? () => navigateAfterOverlays(prepareAfterVerdict) : undefined}
              prepareHref={!tutorial ? "/arene/placard?view=game" : undefined}
              prepareLabel={remoteRunId && state.phase !== "complete" ? "Reprendre ma culture en cours" : undefined}
              receipt={`Verdict enregistré · ${formatKqDate(botBattleResult.burnedAt)} · reçu ${botBattleResult.battleId.slice(0, 8)}`}
              continuation={<VerdictMarketTarget route={routePlan?.route ?? null} rounds={botBattleResult.rounds} />}
              onOpenLot={onOpenMarket && botBattleResult.playerFlowerId ? () => navigateAfterOverlays(() => onOpenMarket(botBattleResult.playerFlowerId)) : undefined}
              onClose={() => setBotBattleResult(null)}>
              <KqJuryRecap rounds={botBattleResult.rounds} playerStats={botRecapBattle?.playerFlower.stats} opponentStats={botRecapBattle?.opponentFlower.stats} />
            </KqBattleVerdictDialog>
          ) : null}
          {officialBattleResult ? (
            <KqBattleVerdictDialog battleId={officialBattleResult.battleId}
              revenge={!api.isTutorial && officialRecapBattle && <KqRevenge flowers={officialFlowers} battles={officialBattles} battle={officialRecapBattle} />} flowerId={officialVerdictFlowerId} kind="official" winner={officialBattleResult.winner}
              subtitle={`${officialBattleResult.playerVariety} face à ${officialBattleResult.opponentVariety}.`}
              rounds={officialBattleResult.rounds} experience={officialBattleResult.experienceAwarded}
              challengePoints={officialBattleResult.challengePoints} challenges={officialBattleResult.completedChallengeTitles}
              cardCount={officialBattleResult.pvpBoosterGranted ? officialBattleResult.pvpBoosterCardCount : 0}
              rank={officialBattleResult.rankProfile}
              playerStats={officialRecapBattle?.playerFlower.stats} opponentStats={officialRecapBattle?.opponentFlower.stats}
              onPrepare={onOpenGame || viewMode !== "arena" ? () => navigateAfterOverlays(prepareAfterVerdict) : undefined}
              prepareHref={!tutorial ? "/arene/placard?view=game" : undefined}
              prepareLabel={remoteRunId && state.phase !== "complete" ? "Reprendre ma culture en cours" : undefined}
              receipt={`Verdict enregistré · ${formatKqDate(officialBattleResult.burnedAt)} · reçu ${officialBattleResult.battleId.slice(0, 8)}`}
              continuation={<VerdictMarketTarget route={routePlan?.route ?? null} rounds={officialBattleResult.rounds} />}
              onOpenLot={onOpenMarket && officialVerdictFlowerId ? () => navigateAfterOverlays(() => onOpenMarket(officialVerdictFlowerId)) : undefined}
              onClose={() => setOfficialBattleResult(null)}>
              <KqJuryRecap rounds={officialBattleResult.rounds} playerStats={officialRecapBattle?.playerFlower.stats} opponentStats={officialRecapBattle?.opponentFlower.stats} />
            </KqBattleVerdictDialog>
          ) : null}
          {pendingOfficialVerdictId ? <AppDialog open onClose={() => { juryPresentation.current = false; setPendingOfficialVerdictId(null); }} title="Le jury" labelledBy="official-verdict-title" className={styles.verdictDialog} bodyClassName={styles.burnConfirm}><Flame /><span>{practiceSession ? "Verdict d’essai" : "Verdict officiel irréversible"}</span><h2 id="official-verdict-title">Confirmer le verdict ?</h2><p>Le jury compare les trois manches, désigne le gagnant et met le classement à jour. Les deux Fleurs d’Arène sont définitivement consommées et ne pourront plus servir en duel.</p><p data-jury-stock-consequence>Ton stock récolté{practiceSession ? " dans cet essai" : ""} est conservé. Le verdict ouvre ses possibilités de vente.{!practiceSession && " Il compte pour les missions de duels."}</p>{remoteNotice ? <small className={styles.modalNotice}>{remoteNotice}</small> : null}<div><button type="button" onClick={() => { juryPresentation.current = false; setPendingOfficialVerdictId(null); }}>Fermer</button><button type="button" className={styles.burnButton} disabled={matchmakingLoading || juryCheckNeeded} data-culture-confirm-verdict onClick={() => void confirmOfficialVerdict()}><Flame /> {matchmakingLoading ? "Jury en cours…" : "Confirmer le verdict"}</button></div>{matchmakingLoading ? <p className={styles.modalNotice}>Tu peux fermer cette fenêtre : l’action soumise au jury continue.</p> : null}{juryCheckNeeded ? juryRecovery : null}</AppDialog> : null}
      </main>
    );
  }

  if (state.phase === "complete") {
    const recoveredCardNotice = simulationSurface?null:<KqCardRecoveryNotice pending={false} checking={false} message="" result={cardRecoveryResult} onCheck={() => void checkCardRecovery()} />;
    const economy = summarizeKqCardEconomy(state);
    const burnedCards = economy.burnedCodes.map((code) => KQ_CARDS.find((card) => card.code === code)).filter((card): card is KqSupportCard => Boolean(card));
    const preservedCards = economy.preservedCodes.map((code) => KQ_CARDS.find((card) => card.code === code)).filter((card): card is KqSupportCard => Boolean(card));
    const harvestFlowerId = persistedFlowerId ?? initialFlowerId ?? undefined;
    const savedHarvest = officialFlowers.find(flower => flower.id === harvestFlowerId || (remoteRunId && flower.runId === remoteRunId));
    const transferPending = isPlayerMode && !state.campaign && !!kqSoloDryingTransferReadyAt(state.cultureCycle)
      && (state.harvestGrams ?? 0) > 0 && !savedHarvest?.storage && !!onOpenDrying;
    const showCampaignLots = () => {
      if (cultureRecapPanel === "harvest") focusCampaignLots();
      else {
        campaignFocusPending.current = true;
        setCultureRecapPanel("harvest");
      }
    };
    const harvestMoment = <><KqHarvestMoment state={state} flowers={isPlayerMode ? officialFlowers : undefined}
      runId={remoteRunId ?? initialRunId ?? officialFlowers.find(item => item.id === persistedFlowerId)?.runId}
      artwork={simulationSurface?undefined:outcomeArtwork ?? undefined} fresh={freshHarvestKey === (state.campaign?.id ?? `${state.startedAt}:${state.seed}`)}
      transferPending={transferPending}
      onContinue={isPlayerMode ? state.campaign ? showCampaignLots : () => transferPending ? onOpenDrying?.(savedHarvest?.id ?? harvestFlowerId) : openStorage(harvestFlowerId) : undefined} />
      <KqCultureRoom state={state} initialZoneId={initialZoneId} freshHarvest={freshHarvestKey === (state.campaign?.id ?? `${state.startedAt}:${state.seed}`)} /></>;
    if (isPlayerMode && state.campaign) {
      return <main data-culture-run={state.campaign.leaderRunId} data-culture-campaign={state.campaign.id} data-culture-phase={state.phase} ref={gameViewportRef} className={styles.page} data-player-mode="true">
        {recoveredCardNotice}
        {harvestMoment}
        {contractRun}
        <KqCultureCarousel activeId={cultureRecapPanel} onChange={setCultureRecapPanel} panels={[
          { id: "harvest", label: "Récoltes", content: <div className={styles.cultureSheet} data-campaign-lots-panel tabIndex={-1}><KqChapterHeading title="Les récoltes" compact /><KqCampaignSummary state={state} flowers={officialFlowers} request={api.request} /></div> },
          { id: "journal", label: "Journal", content: <div className={styles.cultureSheet} data-culture-campaign-recap><KqChapterHeading title="Journal de la campagne" compact />{simulationSurface?<><KqSimulationJournal state={state} /><KqSimulationAlerts state={state} archive /></>:<KqCultureRecap state={state} />}<HarvestScoreSheet state={state} simulationOnly={simulationSurface} />{!simulationSurface&&<p>{burnedCards.length} copie{burnedCards.length > 1 ? "s" : ""} brûlée{burnedCards.length > 1 ? "s" : ""} · {preservedCards.length} conservée{preservedCards.length > 1 ? "s" : ""}, pour l’ensemble de la campagne.</p>}</div> },
          { id: "care", label: "Santé", content: <div className={styles.cultureSheet}><KqCultureCarePanel compact presentation="carousel" active={cultureRecapPanel === "care"} state={state} request={remoteRequest} runId={state.campaign.leaderRunId} disabled onStateChange={setState} onBusyChange={setCareBusy} onOpenHarvest={openCultureQuality} />{!state.care ? <p>Aucun suivi de santé enregistré pour cette culture.</p> : null}</div> },
          { id: "charges", label: "Charges", content: <div className={styles.cultureSheet} data-harvest-charges><KqChapterHeading title="Charges et factures" compact /><KqEnergyPanel campaign campaignMembers={state.campaign.members} runId={state.campaign.leaderRunId} /></div> },
        ]} />
        <div className={styles.zoneNavigation}>{onOpenWarehouse ? <button type="button" onClick={() => onOpenWarehouse()}>Retour à l’entrepôt</button> : <Link href="/arene/placard?view=workshop">Retour à l’entrepôt</Link>}</div>
      </main>;
    }
    if (cultureDead) {
      return (
        <main data-culture-run={state.campaign?.leaderRunId ?? remoteRunId ?? initialRunId} data-culture-campaign={state.campaign?.id} data-culture-zone={zoneContext?.id} data-culture-phase={state.phase} data-culture-stage={state.stageIndex} data-culture-variety={state.varietyCode} ref={gameViewportRef} className={styles.page} data-player-mode={playerPresentation || undefined} data-view-mode={viewMode}>
          {recoveredCardNotice}
          {contractRun}
          <section className={styles.cultureDeath} aria-labelledby="culture-death-title" data-outcome="dead" data-outcome-stage={outcomeArtwork?.stage}>
            {!simulationSurface&&state.plantReceipt?.mass!==0&&outcomeArtwork?.outcome === "dead" ? (
              <span className={styles.cultureDeathArtwork}>
                <Image src={outcomeArtwork.src} alt={outcomeArtwork.alt} fill sizes="(max-width: 760px) 240px, 300px" />
              </span>
            ) : null}
            <div className={styles.cultureDeathCopy}>
              <span>Culture terminée · {state.varietyName}</span>
              <h1 id="culture-death-title">Culture terminée sans récolte</h1>
              <p>{state.plantReceipt?.mass===0?"Récolte perdue. Aucune inflorescence conservée au moment de la coupe. Le lot ne passe pas au séchoir.":simulationSurface?"Consulte les relevés de cette culture et les incidents enregistrés.":state.care ? "La vitalité est tombée à 0 au dernier bilan. Le journal du suivi explique les problèmes et les pertes accumulées." : <>La dernière étape a été validée à 0 réussite alors que ta culture avait déjà une étape à zéro{rescuedStageIndex >= 0 ? " et que ton secours avait été utilisé" : ""}.</>}</p>
              <strong>{simulationSurface?"Aucune récolte":"Aucune récolte · Aucune carte Fleur"}</strong>
            </div>
          </section>
          <section className={styles.recoveryPanel} data-culture-recovery aria-label="Comprendre et préparer la suite">
            <h2>Ton aventure continue</h2>
            {!simulationSurface&&<p><strong>Tu gardes ta collection :</strong> ton Buddie, ton Héritage et les cartes non jouées. Les copies utilisées pendant cette culture restent consommées.</p>}
            <p><strong>Avant de repartir :</strong> relis le journal, puis vérifie la réserve du prochain lot dans le devis. Tu peux reprendre la même zone sans l’agrandir ; les charges du cycle terminé restent dues.</p>
            {!simulationSurface&&<p>Tu peux aussi t’entraîner avec du matériel prêté : l’essai gratuit garantit une récolte fictive.</p>}
            <div className={styles.recoveryActions}>
              <button type="button" className={styles.primaryButton} data-culture-recovery-action="prepare" onClick={reset}><RotateCcw /> Préparer une nouvelle culture</button>
              <button type="button" data-culture-recovery-action="trial" onClick={() => simulationSurface || farmObservation ? router.push("/arene/placard?view=competition") : setRecoveryTrialOpen(true)}>{simulationSurface || farmObservation ? "Aller à l’Arène" : "M’entraîner sans frais"}</button>
            </div>
          </section>
          <KqCultureRoom state={state} initialZoneId={initialZoneId} />
          <KqCultureCarousel activeId={cultureRecapPanel} onChange={setCultureRecapPanel} panels={[
            { id: "journal", label: "Journal", content: (
          <section className={styles.traitsPanel}>
            <KqChapterHeading title="L’histoire de cette culture" compact />{simulationSurface?<><KqSimulationJournal state={state} /><KqSimulationAlerts state={state} archive /></>:<KqCultureRecap state={state} />}
            {!simulationSurface&&<>
            <ol className={styles.cultureDeathHistory} aria-label="Résultats des étapes validées">
              {state.history.map((entry, index) => (
                <li key={`${entry.stage}-${index}`} data-zero={!entry.expired && entry.total === 0 && !entry.rescued || undefined} data-rescued={entry.rescued || undefined}>
                  <span><strong>{index + 1}. {recordedStageLabel(state, index)}</strong>{!entry.expired && <small>{entry.situation}</small>}</span>
                  {entry.expired ? <b>Fenêtre passée</b> : <b>{entry.total} réussite{entry.total === 1 ? "" : "s"}{entry.rescued ? " · secours utilisé" : ""}</b>}
                </li>
              ))}
            </ol>
            <div className={styles.cultureReceipt}>
              <article><Flame /><span><small>Copies brûlées · {burnedCards.length}</small><div>{burnedCards.length > 0 ? burnedCards.map((card, index) => <b key={`${card.code}-${index}`}>{card.name}</b>) : <em>Aucune carte brûlée</em>}</div></span></article>
              <article><Sparkles /><span><small>Cartes conservées · {preservedCards.length}</small><div>{preservedCards.length > 0 ? preservedCards.map((card, index) => <b key={`${card.code}-${index}`}>{card.name}</b>) : <em>Aucune carte du deck conservée</em>}</div></span></article>
            </div>
            </>}
          </section>
            ) },
            { id: "care", label: "Santé", content: <div className={styles.cultureSheet}>
          <KqCultureCarePanel compact presentation="carousel" active={cultureRecapPanel === "care"} state={state} request={remoteRequest} storage={careStorage} runId={remoteRunId} disabled={Boolean(cardRecovery) || careBusy || remoteAction !== null || rolling || diceVisualSyncing || Boolean(pendingBurnCode)} onStateChange={setState} onBusyChange={setCareBusy} />
          {!state.care ? <p>Aucun suivi de santé enregistré pour cette culture.</p> : null}
            </div> },
          ]} />
          {!simulationSurface && !farmObservation && recoveryTrialOpen ? <RecoveryTrial storageKey="recovery" continueLabel="Préparer ma prochaine culture"
            onClose={() => setRecoveryTrialOpen(false)} onContinue={() => { setRecoveryTrialOpen(false); reset(); }} /> : null}
        </main>
      );
    }
    const harvestProjection = getKqRunProjection(state);
    if (isPlayerMode) {
      const runId = remoteRunId ?? initialRunId ?? officialFlowers.find(item => item.id === persistedFlowerId)?.runId;
      const result = getKqHarvestMoment(state, officialFlowers, runId);
      const hasHarvest = result?.outcome === "harvest";
      const restart = viewMode === "game" && !practiceSession ? getKqHarvestRestart(state, result) : null;
      const restartAdvice = restart?.kind === "health"
        ? <>Le suivi de santé a enregistré <strong>{restart.gramsLost.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g de pertes</strong>. Au prochain signal, ouvre « Examiner » avant de choisir un soin.</>
        : restart?.kind === "window"
          ? <><strong>{recordedStageLabel(state, restart.stageIndex)}</strong> : la fenêtre est passée. Regarde la date du prochain {simulationSurface?"relevé":"lancer"} dans le suivi de la zone.</>
          : restart?.kind === "roll"
            ? simulationSurface ? <>Vérifie les conditions dans le suivi de la zone avant de préparer le prochain lot.</> : <><strong>{recordedStageLabel(state, restart.stageIndex)}</strong> : un lancer a échoué. Si tu as une réaction compatible, regarde son effet avant de valider le prochain lancer difficile.</>
            : restart?.kind === "quality" ? <>Relis le journal pour choisir une seule chose à changer. Tu peux reprendre la même zone avec un Buddie disponible.</>
            : <>Il n’y a pas de lot à ranger. Vérifie les charges de la prochaine culture avant de semer à nouveau.</>;

      const recordedFlower = hasHarvest && runId ? officialFlowers.find(item => item.runId === runId) : undefined;
      return (
        <main data-culture-run={state.campaign?.leaderRunId ?? remoteRunId ?? initialRunId} data-culture-campaign={state.campaign?.id} data-culture-zone={zoneContext?.id} data-culture-phase={state.phase} data-culture-stage={state.stageIndex} data-culture-variety={state.varietyCode} ref={gameViewportRef} className={styles.page} data-player-mode="true">
          {recoveredCardNotice}
          {harvestMoment}
          {contractRun}
          {!simulationSurface && recordedFlower && !practiceSession && !api.isTutorial && <HarvestReward />}
          {hasHarvest ? <p className={styles.harvestNote}>{simulationSurface?"Retrouve la note du jury individuel dans le suivi du lot pour préparer la vente.":"Le jury individuel note ton lot pour la vente. Seuls l’entraînement et le classé consomment ta Fleur d’Arène et comptent pour les missions de duels."}</p> : null}
          {restart && <section className={styles.recoveryPanel} data-harvest-restart={restart.kind} aria-label="Préparer le prochain lot">
            <h2>Repartir sur un lot</h2>
            <p>{restartAdvice}</p>
            {restart.kind !== "empty" && <p>Tu peux continuer à ranger ce lot. Préparer le suivant ne lance ni vente ni semis.</p>}
            <div className={styles.recoveryActions}>
              <button type="button" className={styles.primaryButton} data-harvest-restart-prepare disabled={careBusy || Boolean(cardRecovery)} onClick={reset}><Sprout aria-hidden="true" /> Préparer le prochain lot</button>
            </div>
          </section>}
          <KqCultureCarousel activeId={cultureRecapPanel} onChange={setCultureRecapPanel} panels={[
            { id: "harvest", label: simulationSurface?"Lot":"Fleur", content: <div className={styles.cultureSheet} data-harvest-flower><KqChapterHeading title={simulationSurface?"Lot récolté":"Ma Fleur d’Arène"} compact />

            {simulationSurface?<p>Retrouve le poids, la qualité et l’état du lot au Séchoir ou au Stockage.</p>:recordedFlower ? <>
            {harvestProjection.nextTier && harvestProjection.qualityToNextTier === 0 ? <p><KqHarvestTierProgress projection={harvestProjection} /></p> : null}
            <div className={styles.traitsList}>{recordedFlower.traits.map((trait, index) => <span key={`${trait}-${index}`}><Star />{trait}</span>)}</div>
            <section className={styles.harvestFlowerCard} aria-label="Carte Fleur obtenue">
              <FlowerTcgCard
                varietyName={recordedFlower.varietyName}
                varietyCode={recordedFlower.varietyCode}
                tier={recordedFlower.tier ?? harvestProjection.tier}
                quality={recordedFlower.quality}
                stats={recordedFlower.stats}
                imageUrl={ownedBuddieArtwork[state.varietyCode]?.imageUrl}
                reference={recordedFlower.id.slice(0, 8)}
                status={recordedFlower.status}
                statusLabel={recordedFlower.status === "available" ? "Fleur enregistrée" : undefined}
              />
            </section>
            </> : <p>La Fleur d’Arène de cette culture n’a pas encore été retrouvée. Consulte le stockage pour vérifier ce lot.</p>}
            </div> },
            { id: "journal", label: "Journal", content: <div className={styles.cultureSheet} data-harvest-journal><KqChapterHeading title={simulationSurface?"Journal de culture":"Journal et cartes"} compact />

            {!simulationSurface&&<div className={styles.cultureReceipt}>
              <article><Flame /><span><small>Copies consommées · {burnedCards.length}</small><div>{burnedCards.length > 0 ? burnedCards.map((card, index) => <b key={`${card.code}-${index}`}>{card.name}</b>) : <em>Aucune copie consommée</em>}</div></span></article>
              <article><Sparkles /><span><small>Cartes conservées · {preservedCards.length}</small><div>{preservedCards.length > 0 ? preservedCards.map((card, index) => <b key={`${card.code}-${index}`}>{card.name}</b>) : <em>Aucune carte conservée</em>}</div></span></article>
            </div>}
            {simulationSurface?<><KqSimulationJournal state={state} /><KqSimulationAlerts state={state} archive /></>:<KqCultureRecap state={state} />}

            {hasHarvest && Number.isFinite(state.quality) ? <HarvestScoreSheet state={state} simulationOnly={simulationSurface} /> : <p>Le journal conserve le parcours de la culture. Aucun bulletin de récolte n’est présenté sans quantité récoltée connue.</p>}
            </div> },
            { id: "care", label: "Santé", content: <div className={styles.cultureSheet}>
            <KqCultureCarePanel compact presentation="carousel" active={cultureRecapPanel === "care"} state={state} request={remoteRequest} storage={careStorage} runId={runId} disabled onStateChange={setState} onBusyChange={setCareBusy} />
            {!state.care ? <p>Aucun suivi de santé enregistré pour cette culture.</p> : null}
            </div> },
            { id: "charges", label: "Charges", content: <div className={styles.cultureSheet} data-harvest-charges><KqChapterHeading title="Charges et factures" compact />
              {state.energy ? <KqEnergyPanel lockedQuote={state.energy} lockedWarehouse={state.warehouse} lockedTents={state.equipment?.tents} lockedScope={state.equipment?.scope} productionUnits={state.equipment?.productionUnits} runId={runId} zoneId={initialZoneId} /> : <p>Aucun relevé d’énergie disponible pour cette culture.</p>}
            </div> },
          ]} />
        </main>
      );
    }
    const flower = createKqFlower(state);
    const recentJuryCodes = battleHistory.slice(0, 3).flatMap((entry) => entry.rounds.map((round) => round.code));
    const juryProgram = getKqJuryProgram(state.seed, recentJuryCodes, state.rulesVersion);
    return (
      <main data-culture-run={state.campaign?.leaderRunId ?? remoteRunId ?? initialRunId} data-culture-campaign={state.campaign?.id} data-culture-zone={zoneContext?.id} data-culture-phase={state.phase} data-culture-stage={state.stageIndex} data-culture-variety={state.varietyCode} ref={gameViewportRef} className={styles.page} data-player-mode={playerPresentation || undefined} data-playable-lesson={Boolean(tutorial) || undefined}>
        {recoveredCardNotice}
        {harvestMoment}
        <p className={styles.integrityCode}>Culture #{String(state.seed).padStart(5, "0")} · Empreinte {flower.integrityCode}</p>
        <section className={styles.traitsPanel}>
          <h2>L’histoire de cette culture</h2>
          {harvestProjection.nextTier && harvestProjection.qualityToNextTier === 0 ? <p><KqHarvestTierProgress projection={harvestProjection} /></p> : null}
          <div className={styles.cultureReceipt}>
            <article><Flame /><span><small>Copies brûlées · {burnedCards.length}</small><div>{burnedCards.map((card, index) => <b key={`${card.code}-${index}`}>{card.name}</b>)}</div></span></article>
            <article><Sparkles /><span><small>Cartes conservées · {preservedCards.length}</small><div>{preservedCards.length > 0 ? preservedCards.map((card, index) => <b key={`${card.code}-${index}`}>{card.name}</b>) : <em>Aucune carte du deck conservée</em>}</div></span></article>
          </div>
          <KqCultureRecap state={state} />
          <KqCultureCarePanel state={state} request={remoteRequest} storage={careStorage} runId={remoteRunId} disabled={Boolean(cardRecovery) || careBusy || remoteAction !== null || rolling || diceVisualSyncing || Boolean(pendingBurnCode)} onStateChange={setState} onBusyChange={setCareBusy} />
            <HarvestScoreSheet state={state} />
          <div className={styles.traitsList}>{flower.traits.map((trait, index) => <span key={`${trait}-${index}`}><Star />{trait}</span>)}</div>
          {state.combos.length > 0 ? <div className={styles.comboList}>{state.combos.map((combo) => <span key={combo}><Sparkles />Combo · {combo}</span>)}</div> : null}
          <section className={styles.harvestFlowerCard} aria-label="Carte Fleur obtenue">
            <FlowerTcgCard
              varietyName={flower.variety}
              varietyCode={state.varietyCode}
              tier={flower.tier}
              quality={state.quality}
              stats={flower.stats}
              imageUrl={ownedBuddieArtwork[state.varietyCode]?.imageUrl}
              reference={flower.integrityCode}
              status="new"
            />
          </section>
          {!battle ? (
            <div className={styles.battleEntry}>
              <div><Swords /><span><strong>Battle Fleur contre Fleur · tirage aléatoire</strong><small>Aucun rival à choisir : le simulateur forme le duel, puis les deux Fleurs brûlent au verdict.</small></span></div>
              <button type="button" className={styles.primaryButton} disabled={!randomLocalRival} onClick={() => {
                if (!randomLocalRival) return;
                setBattle(lockKqBattle(
                  flower,
                  createKqOpponent(state.seed + randomLocalRival.seedOffset, {
                    rulesVersion: state.rulesVersion,
                    ownerName: randomLocalRival.name,
                    variety: randomLocalRival.variety,
                    rating: randomLocalRival.rating,
                  }),
                  state.seed,
                  randomLocalRival.rating,
                ));
              }}><Swords /> Trouver un adversaire au hasard</button>
            </div>
          ) : null}
          {battle?.status === "locked" ? (
            <div className={styles.versusPanel}>
              <article><small>Ta Fleur</small><strong>{battle.playerFlower.variety}</strong><span>{battle.playerFlower.tier}</span><div className={styles.flowerStats}>{Object.entries(battle.playerFlower.stats).map(([stat, value]) => <span key={stat}><small>{FLOWER_STAT_LABELS[stat as keyof typeof FLOWER_STAT_LABELS]}</small><b>{value}</b></span>)}</div></article>
              <b>VS</b>
              <article><small>{battle.opponentFlower.ownerName}</small><strong>{battle.opponentFlower.variety}</strong><span>{battle.opponentFlower.tier}</span><div className={styles.flowerStats}>{Object.entries(battle.opponentFlower.stats).map(([stat, value]) => <span key={stat}><small>{FLOWER_STAT_LABELS[stat as keyof typeof FLOWER_STAT_LABELS]}</small><b>{value}</b></span>)}</div></article>
              <div className={styles.juryProgram}><span>Programme du jury</span>{juryProgram.map((round, index) => <div key={round.code}><b>{index + 1}</b><strong>{round.label}</strong><small>{round.explanation}</small></div>)}</div>
              <p><Flame /> Après validation du jury, les deux cartes seront définitivement brûlées.</p>
              <button type="button" className={styles.primaryButton} onClick={() => setPendingBattleVerdict(true)}>Lancer le verdict du jury</button>
            </div>
          ) : null}
          {battle?.status === "locked" && pendingBattleVerdict ? <AppDialog open onClose={() => setPendingBattleVerdict(false)} title="Le jury" labelledBy="flower-burn-title" className={styles.verdictDialog} bodyClassName={styles.burnConfirm}><Flame /><span>{tutorial ? "Verdict d’essai" : "Verdict irréversible"}</span><h2 id="flower-burn-title">Confirmer le verdict ?</h2><p>Les Fleurs d’Arène {battle.playerFlower.variety} et {battle.opponentFlower.variety} seront définitivement consommées après les trois manches et ne pourront plus servir en duel. {tutorial ? "Seules les Fleurs prêtées et le classement fictif de cet essai sont concernés." : "Le résultat sera ajouté au classement et ne pourra pas être rejoué."}</p><div><button type="button" onClick={() => setPendingBattleVerdict(false)}>Retour au duel</button><button type="button" className={styles.burnButton} onClick={judgeBattle}><Flame /> Confirmer le verdict</button></div></AppDialog> : null}
          {battle?.status === "verdict" ? (
            <div className={styles.verdictPanel}>
              <span className={styles.verdictKicker}>{tutorial ? "Verdict fictif" : "Verdict officiel"}</span>
              <h2>{revealedRounds >= battle.rounds.length ? battle.winner === "player" ? "Victoire !" : "Défaite honorable" : "Délibération du jury…"}</h2>
              {revealedRounds >= battle.rounds.length ? <KqJuryRecap rounds={battle.rounds} playerStats={battle.playerFlower.stats} opponentStats={battle.opponentFlower.stats} onPrepare={reset} /> : null}
              {revealedRounds >= battle.rounds.length ? <small className={styles.verdictDate}>Fleurs brûlées le {formatKqDate(battle.burnedAt)}</small> : null}
              {revealedRounds >= battle.rounds.length && rankProfile.lastArenaRewardCards.length > 0 ? <div className={styles.arenaBoosterReward}><Sparkles /><span><small>Série de {rankProfile.streak} victoires · booster gagné</small><strong>{rankProfile.lastArenaRewardCards.map((code) => KQ_CARDS.find((card) => card.code === code)?.name ?? code).join(" · ")}</strong></span></div> : null}
              <div className={styles.battleRounds}>{battle.rounds.slice(0, revealedRounds).map((round) => <div key={round.code} data-winner={round.winner}><strong>{round.label}<small>{round.explanation}</small></strong><span>{round.playerScore}<small>{round.winner === "player" ? "Gagné" : ""}</small></span><b>–</b><span>{round.opponentScore}<small>{round.winner === "opponent" ? "Gagné" : ""}</small></span></div>)}</div>
              {revealedRounds < battle.rounds.length ? <div className={styles.juryWaiting}><i /><i /><i /><span>Manche {Math.min(revealedRounds + 1, 3)} sur 3</span></div> : <><p className={styles.burnReceipt}><Flame /> {battle.playerFlower.variety} et {battle.opponentFlower.variety} ont été brûlées. Leurs reçus restent dans l’historique.</p><div className={styles.rewardDeltas}><div className={styles.ratingDelta} data-positive={rankProfile.lastRatingDelta > 0 || undefined}><Trophy /><span><small>Évolution de ta cote</small><strong>{rankProfile.lastRatingDelta > 0 ? "+" : ""}{rankProfile.lastRatingDelta}</strong></span></div><div className={styles.seasonDelta}><Star /><span><small>Gain de saison</small><strong>+{rankProfile.lastSeasonPointsDelta}</strong></span></div></div><div className={styles.challengeResults}><h3>Défis du jour · {challengeResults[0]?.dayKey}</h3>{challengeResults.map((challenge) => { const awarded = rankProfile.lastClaimedChallengeCodes.includes(challenge.claimKey); return <div key={challenge.claimKey} data-completed={challenge.completed || undefined}><span><strong>{challenge.completed ? "✓ " : "○ "}{challenge.title}</strong><small>{challenge.description}</small></span><b>{awarded ? `+${challenge.points}` : challenge.completed ? "Déjà gagné" : "—"}</b></div>; })}</div><div className={styles.rankSummary}><span><strong>{rankProfile.rating}</strong><small>Cote</small></span><span><strong>{rankProfile.seasonPoints}</strong><small>Points saison</small></span><span><strong>{rankProfile.wins}-{rankProfile.losses}</strong><small>Victoires-défaites</small></span></div><ol className={styles.leaderboard}>{leaderboard.map((entry) => <li key={entry.id} data-player={entry.isPlayer || undefined}><b>#{entry.rank}</b><span>{entry.name}</span><strong>{entry.rating}</strong></li>)}</ol><button type="button" className={styles.primaryButton} onClick={reset}><RotateCcw /> Nouvelle culture</button></>}
            </div>
          ) : null}
        </section>
      </main>
    );
  }

  if (simulationSurface && !farmObservation) {
    return <main className={styles.page} data-culture-compatibility data-view-mode="game">
      <KqChapterHeading title="Suivi de culture" compact />
      <p><strong>{state.varietyName}</strong></p>
      <p>Cette ancienne culture reste consultable. Ses scénarios ne sont plus jouables depuis l’Entrepôt.</p>
      <KqSimulationJournal state={state} />
      {!healthInBed && <KqSimulationAlerts state={state} onCare={onOpenZoneHealth} />}
      <div className={styles.zoneNavigation}>
        {onOpenWarehouse&&<button type="button" onClick={()=>onOpenWarehouse(initialZoneId)}>Revenir à la zone</button>}
        <Link href="/arene/placard?view=competition">Aller à l’Arène</Link>
      </div>
    </main>;
  }
  if (!situation) return null;
  const runChallenges = getKqDailyChallenges(getKqGameChallengeDate(state));
  const runProjection = getKqRunProjection(state);
  const displayedHarvestGrams = state.campaign ? state.campaign.members.reduce((sum, member) =>
    sum + getKqRunProjection(getKqCampaignMemberState(state, member)).harvestGrams, 0) : runProjection.harvestGrams;
  const lastStageReward = state.phase === "resolved" ? state.history.at(-1) ?? null : null;
  const primaryAction = state.phase === "prepare" ? farmObservation ? "observe" : "roll" : state.phase === "rolled" ? "resolve" : "advance";
  const stageTarget = getKqStageTarget(state);
  const requiredSuccesses = `${stageTarget} ${stageTarget > 1 ? "réussites requises" : "réussite requise"}`;
  const actionContext = rolling ? requiredSuccesses : state.phase === "prepare"
    ? `${requiredSuccesses} · ${cardChoices.label.toLowerCase()}`
    : state.phase === "rolled" && preview
      ? turnPreview?.dead ? "Valider ce bilan entraînera la mort de la culture, sans récolte."
        : turnPreview?.rescued ? "Valider ce bilan utilisera ton secours de première culture."
        : turnPreview?.heritage?.changesOutcome ? `${turnPreview.heritage.name} assurera la réussite de ce bilan.`
        : preview.total === 0
        ? state.care ? "0 réussite : le bilan actualisera la santé et les problèmes en cours." : zeroSuccessStages > 0
          ? firstCultureRescueAvailable ? "0 réussite : ton secours permettra de continuer." : "0 réussite : valider fera mourir la culture."
          : "0 réussite : valider comptera comme une première étape à risque."
        : `${preview.total}/${preview.target} réussites · ${cardChoices.label.toLowerCase()}`
      : `${lastStageReward ? KQ_OUTCOME_LABELS[lastStageReward.outcome] : "Étape validée"} · ${state.xp} XP disponibles`;
  const zoneHealth = followup ? getKqCultureHealthGauge(followup.vitality) : null;
  const openZoneFollowup = () => {
    if (onOpenZoneHealth) { onOpenZoneHealth(); return; }
    followupReturn.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setFollowupOpen(true);
    requestAnimationFrame(() => {
      const button = gameViewportRef.current?.querySelector<HTMLElement>("[data-culture-followup-toggle]");
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  };
  const returnFromFollowup = () => {
    setFollowupOpen(false);
    requestAnimationFrame(() => {
      const previous = followupReturn.current;
      const current = gameViewportRef.current;
      const destination = previous?.isConnected && previous.getClientRects().length ? previous
        : current?.querySelector<HTMLElement>('[data-culture-tab][aria-selected="true"]')
          ?? current?.querySelector<HTMLElement>("[data-culture-decision]");
      destination?.focus({ preventScroll: true });
      destination?.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
  };
  const focusTurnElement = (selector: string) => {
    if (zoneFollowup && selector.includes("options")) {
      openZoneFollowup();
      return;
    }
    setCulturePanel(selector.includes("hand") ? "cards" : selector.includes("options") ? "care" : "play");
    window.requestAnimationFrame(() => {
      const element = gameViewportRef.current?.querySelector<HTMLElement>(selector);
      element?.focus({ preventScroll: true });
      element?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  };
  const performTurnAction = async () => {
    if (cardOperation.current || cardRecoveryRef.current || pendingBurnCode || rolling || (remoteAction !== null || careBusy) || diceVisualSyncing || farmBilanInFlight.current) return;
    if (culturePanel !== "play") {
      focusTurnElement("[data-culture-decision]");
      return;
    }
    if (primaryAction === "roll") {
      await roll();
    } else if (cycleView && primaryAction === "advance" && (state.stageIndex < 4 || manualDryingChoice)) {
      if (resolvedResult) {
        try { saveReadKqDiceResult(tutorial?.storage ?? isolatedStorage?.persistent ?? window.localStorage, resolvedResult); }
        catch { /* Closing still works now if browser storage is unavailable. */ }
      }
      setDeferredEvent(currentOccurrence);
      window.requestAnimationFrame(() => {
        const viewport = gameViewportRef.current;
        const next = viewport?.querySelector<HTMLElement>("[data-culture-next-summary]")
          ?? viewport?.querySelector<HTMLElement>("[data-culture-dice-waiting]")
          ?? viewport?.querySelector<HTMLElement>("[data-culture-waiting]");
        next?.focus({ preventScroll: true });
        next?.scrollIntoView({ block: "nearest", behavior: "instant" });
      });
    } else {
      const context = cardContext.current;
      if (farmObservation) farmBilanInFlight.current = true;
      try {
        const nextState = await applyGameAction(primaryAction);
        if (nextState?.phase === "prepare") focusTurnElement("[data-culture-situation]");
        else if (nextState?.phase === "resolved" && !isKqCultureDead(nextState)) {
          if (farmObservation && nextState.stageIndex < 5) requestAnimationFrame(() => {
            const receipt = gameViewportRef.current?.querySelector<HTMLElement>("[data-farm-last-bilan]");
            receipt?.focus({ preventScroll: true });
            receipt?.scrollIntoView({ block: "nearest", behavior: "instant" });
          });
          else focusTurnElement("[data-culture-result]");
        }
      } finally { if (context === cardContext.current) farmBilanInFlight.current = false; }
    }
  };
  const showTurnOptions = () => {
    if (cardChoices.playableCount > 0) {
      setHandFilterChoice({ scope: handFilterScope, value: "playable" });
      focusTurnElement("[data-culture-hand]");
    } else focusTurnElement("[data-culture-options]");
  };
  const scope = JSON.stringify([state.campaign?.id, remoteRunId, state.seed, state.startedAt, state.stageIndex, state.phase]);
  const treatment = careChoice?.scope === scope ? careChoice : null;
  const showRoom = () => {
    const room = gameViewportRef.current?.querySelector<HTMLElement>("[data-culture-room]");
    const frame = room?.querySelector<HTMLElement>("[data-grow-camera]") ?? room;
    frame?.focus({ preventScroll: true });
    (room?.querySelector("[data-pbi-instructions]") ?? frame)?.scrollIntoView({ block: "start", behavior: "instant" });
  };
  const chooseCareSector = (code: string, eligible: KqCareSector[], submit: (cell: KqCareSector) => Promise<void>) => {
    returnToProduct.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setCareChoice({ code, eligible, scope, submit, busy: false, error: "" });
    requestAnimationFrame(showRoom);
  };
  const deposit = async (cell: KqCareSector) => {
    if (!treatment || depositing.current) return;
    depositing.current = true;
    setCareChoice({ ...treatment, busy: true, attempted: cell, error: "" });
    try {
      await treatment.submit(cell);
      setCareChoice(null);
      requestAnimationFrame(() => {
        const previous = returnToProduct.current;
        if (previous?.getClientRects().length && !previous.closest("[inert]") && !previous.matches(":disabled")) {
          previous.focus({ preventScroll: true });
        }
        else gameViewportRef.current?.querySelector<HTMLElement>("[data-incident-title]")?.focus({ preventScroll: true });
      });
    } catch (err) {
      setCareChoice({ ...treatment, busy: false, attempted: cell, error: err instanceof Error ? err.message : "Dépôt à vérifier." });
    } finally { depositing.current = false; }
  };
  const cancelCareSelection = () => {
    if (depositing.current) return;
    setCareChoice(null);
    requestAnimationFrame(() => returnToProduct.current?.focus());
  };
  const turnControls = <div className={styles.turnActions} data-culture-actionbar data-suspended={Boolean(pendingBurnCode) || undefined}>
            {cycleDecisionAvailable && <button type="button" className={styles.turnOptionsLink} disabled={cycleRefreshPaused} onClick={() => {
              setDeferredEvent(currentOccurrence);
              window.requestAnimationFrame(() => gameViewportRef.current?.querySelector<HTMLElement>("[data-culture-next-summary], [data-culture-waiting]")?.focus({ preventScroll: true }));
            }}>{farmObservation ? "Revenir plus tard" : "Jouer plus tard"}</button>}
            {culturePanel === "care" || culturePanel === "cards" ? <button type="button" className={styles.turnOptionsLink} data-culture-show-room onClick={showRoom}>Voir la salle</button> : !farmObservation && state.phase !== "resolved" && (!zoneFollowup || cardChoices.playableCount > 0) ? <button type="button" className={styles.turnOptionsLink} data-culture-options-action={cardChoices.playableCount > 0 ? "cards" : "options"} onClick={showTurnOptions}>{cardChoices.playableCount > 0 ? "Cartes" : "Soins"} <KqActionBadge count={cardChoices.playableCount > 0 ? playableActionCount : careActionCount} /></button> : null}
            <small className={styles.turnActionContext} data-warning={!rolling && state.phase === "rolled" && (turnPreview?.dead || turnPreview?.rescued || preview?.total === 0) || undefined}>{farmObservation ? state.phase === "prepare" ? "Vérifie l’état actuel de la culture." : state.phase === "rolled" ? "Enregistre le relevé pour actualiser le suivi." : state.stageIndex === 4 ? "Consulte la suite de la récolte." : "Le relevé est enregistré." : actionContext}</small>
            <button type="button" className={state.phase === "prepare" ? styles.rollButton : styles.primaryButton}
              data-culture-primary-action data-action={primaryAction}
              disabled={Boolean(cardRecovery) || Boolean(pendingBurnCode) || (remoteAction !== null || careBusy) || rolling || diceVisualSyncing || culturePanel === "play" && state.phase === "prepare" && cultureRollBlocked}
              aria-busy={(remoteAction !== null || careBusy) || rolling || diceVisualSyncing}
              onClick={event => {
                if (event.detail > 0 && primaryAction === "resolve" &&
                  (event.detail > 1 || event.timeStamp - lastRollPress.current < 500)) return;
                if (event.detail > 0 && (primaryAction === "roll" || primaryAction === "observe")) lastRollPress.current = event.timeStamp;
                void performTurnAction();
              }}>
              {state.phase === "prepare" && !farmObservation ? <Dices aria-hidden="true" /> : null}
              {cardRecovery ? "Culture à vérifier" : rolling ? "Les dés roulent…" : diceVisualSyncing ? "Mise à jour des dés…" : (remoteAction !== null || careBusy) ? "Confirmation…"
                : culturePanel !== "play" ? farmObservation ? "Revenir au suivi" : "Revenir aux dés" : state.phase === "prepare" ? cultureRollBlocked ? cultureWork.quote?.source === "blocked" ? "Culture en attente" : "Heures à vérifier" : farmObservation ? "Vérifier l’étape" : "Lancer les dés" : state.phase === "rolled" ? farmObservation ? "Enregistrer le bilan" : "Valider le résultat"
                  : state.stageIndex === KQ_STAGES.length - 1 ? "Révéler la Récolte" : cycleView ? state.stageIndex === 4 && !manualDryingChoice ? (farmObservation ? "Récolter" : "Lancer la récolte") : (farmObservation ? "Voir la suite" : "Fermer le résultat") : "Étape suivante"}
            </button>
  </div>;

  const careZoneId = zoneContext?.id ?? initialZoneId;
  const careMember = state.campaign?.members.find(member => member.zoneId === careZoneId);
  const careRunId = state.campaign ? careMember?.runId : remoteRunId ?? initialRunId;
  const careZone = zoneContext ?? (careZoneId ? contextPlan?.zones.find(zone => zone.id === careZoneId) : undefined);
  const hasZoneWater = individualLaunch && viewMode === "game" && !state.cultureDead
    && state.stageIndex < 5 && !!careZoneId && !!careRunId && (!state.campaign || !!initialZoneId);
  const hasFollowupSummary = Boolean(!healthInBed && zoneFollowup && !onOpenZoneHealth && followup && zoneHealth && !treatment);
  const visibleClue = hasFollowupSummary && followup?.action === "Examiner" ? getKqCultureVisibleClue(state.incidentView) : null;
  const showRunVariety = Boolean(cycleView) || (state.campaign?.members.length ?? 1) === 1;
  const firstSownNext = confirmedGuideRun && cycleView && state.stageIndex === 0 && state.phase === "prepare"
    && !state.cultureDead && state.history.length === 0 && !treatment && !focusCare
    && !state.incidentView?.observations.some(observation => observation.stage !== "controlled")
    ? diceWaiting ? { kind: "waiting" as const, ...diceWaiting }
      : cycleDecisionAvailable && currentEvent?.status === "available" ? { kind: "ready" as const } : null
    : null;
  const simpleZone = zoneBriefMode && !treatment;
  const topFarmReview = inWarehouseZone && farmObservation && cycleSceneOpen && !treatment && !state.campaign;
  const farmReceipt = farmObservation && state.stageIndex >= 5 && state.phase === "resolved" ? <div className={styles.farmFollowupReceipt} data-culture-result tabIndex={-1} role="status">
    <div className={styles.farmReceiptHeading}><Check size={18} aria-hidden="true" /><strong>Bilan enregistré</strong></div>
    <div className={styles.farmReceiptMetrics}>
      {!healthInBed && lastStageReward?.observation?.measurement.vitality != null && <div><HeartPulse aria-hidden="true" /><KqProgressMeter label="Santé" value={lastStageReward.observation.measurement.vitality} max={100} valueLabel={`${lastStageReward.observation.measurement.vitality}/100`} /></div>}
      {!healthInBed && lastStageReward?.observation?.measurement.waterPercent != null && <div><Droplets aria-hidden="true" /><KqProgressMeter label="Réserve d’eau" value={lastStageReward.observation.measurement.waterPercent} max={100} valueLabel={`${lastStageReward.observation.measurement.waterPercent} %`} /></div>}
      <div className={styles.farmHarvestEstimate}><Scale aria-hidden="true" /><span><small>Récolte estimée</small><strong>{displayedHarvestGrams.toLocaleString("fr-FR")} g</strong></span></div>
    </div>
    {lastStageReward?.observation?.measurement.appliedYieldLossPercent != null && lastStageReward.observation.measurement.appliedYieldLossPercent > 0 && <p>Pertes déjà constatées : {lastStageReward.observation.measurement.appliedYieldLossPercent} %</p>}
    {lastStageReward?.observation?.outcome === null && <p>Données insuffisantes pour qualifier cet état.</p>}
  </div> : null;
  const savedFarmBilans = farmObservation ? farmBilanHistory(state) : [];
  const latestFarmBilan = savedFarmBilans.at(-1);
  const farmBilanSummary = latestFarmBilan && <section className={styles.farmFollowupReceipt} data-farm-last-bilan data-culture-result={state.stageIndex < 5 && !cycleSceneOpen || undefined} tabIndex={-1} aria-label="Dernier bilan de la culture">
    <div className={styles.farmReceiptHeading}><Check size={18} aria-hidden="true" /><strong>{getKqCultureEventLabel(latestFarmBilan.stage)} · {latestFarmBilan.status === "expired" ? "Étape non observée" : "Bilan enregistré"}</strong></div>
    {state.phase === "resolved" && state.stageIndex < 5 && currentEvent?.id === latestFarmBilan.eventId && latestFarmBilan.status === "resolved" && <p>Récolte estimée actuelle · <strong>{displayedHarvestGrams.toLocaleString("fr-FR")} g</strong></p>}
    {!cycleHarvestReady && <p>{latestFarmBilan.status === "expired" ? "La fenêtre est passée. Aucun bilan rétroactif." : "Ce bilan reste consultable, sans autre validation."}</p>}
    <details className={styles.cultureDisclosure} data-farm-bilan-history><summary>Consulter les bilans passés ({savedFarmBilans.length})</summary>
      {savedFarmBilans.slice().reverse().map(bilan => <section key={bilan.eventId} data-farm-bilan-event={bilan.eventId}>
        <h3>{getKqCultureEventLabel(bilan.stage)} · {bilan.status === "expired" ? "Non observé" : "Enregistré"}</h3>
        {bilan.status === "expired" ? <p>Aucun relevé enregistré pour cette étape.</p> : bilan.observation?.measurement ? <>
          {bilan.observation.measurement.vitality !== null && <p>Santé lors du bilan : {bilan.observation.measurement.vitality}/100</p>}
          {bilan.observation.measurement.waterPercent !== null && <p>Réserve d’eau lors du bilan : {bilan.observation.measurement.waterPercent} %</p>}
          {bilan.observation.measurement.appliedYieldLossPercent !== null && <p>Pertes constatées : {bilan.observation.measurement.appliedYieldLossPercent} %</p>}
          {bilan.observation.outcome === null && <p>Données insuffisantes pour qualifier cet état.</p>}
        </> : <p>Aucun détail de relevé conservé pour cette étape.</p>}
      </section>)}
    </details>
  </section>;
  const workOverview = <div className={styles.cultureWorkOverview}>
    {cultureWorkEnabled ? <KqCultureWorkStatus compact farmObservation={farmObservation} quote={cultureWork.quote} error={cultureWork.error} onRefresh={cultureWork.refresh}
      choices={cultureWork.choices} selectedChoice={cultureWork.selectedChoice} onSelectChoice={cultureWork.selectChoice} playerRemainingHours={cultureWork.playerRemainingHours}
      selectionDisabled={state.phase !== "prepare" || remoteAction !== null || careBusy || !!pendingBurnCode || rolling || handAdjustmentBusy} /> : null}
  </div>;

  const showCareShortcut = !healthInBed && simpleZone && !!followup && (followup.tone === "notice" || followup.tone === "waiting");
  const careShortcutLabel = followup?.action === "Examiner" ? "Voir les signes" : "Voir le suivi des soins";
  const progressDetail = state.cultureCycle && <KqCultureTimeline cycle={state.cultureCycle} serverNowMs={cycleNowMs}
    businessStartedAt={cultivationClock ? farmClock?.origin : undefined} cutoverMs={cultivationClock?.cutoverMs} farmObservation={farmObservation} waitingSummaryVisible={Boolean(diceWaiting)} />;
  const zonePriority = simpleZone && ((!firstSownNext && !topFarmReview) || showCareShortcut) ? <div className={styles.zonePriority}
    data-culture-next-summary tabIndex={-1} aria-label="Prochaine étape">
    {!firstSownNext && !topFarmReview && (cycleHarvestReady ? <button className={styles.primaryButton} type="button" disabled={cycleRefreshPaused} onClick={() => {
        const target = gameViewportRef.current?.querySelector<HTMLElement>("[data-culture-waiting]");
        if (target) { target.focus({preventScroll:true}); target.scrollIntoView({block:"start",behavior:"instant"}); }
      }}>Préparer la récolte <ArrowRight size={16} aria-hidden="true" /></button>
      : diceWaiting ? <div data-culture-dice-waiting>
        <p><strong>{diceWaiting.checking ? farmObservation ? "Ouverture de l’étape à confirmer" : "Ouverture des dés à confirmer" : diceWaiting.delay ? `${farmObservation ? "Prochaine étape" : "Prochain lancer"} dans ${diceWaiting.delay}` : farmObservation ? "Prochaine étape prévue" : "Prochain lancer prévu"}</strong>{diceWaiting.delay && " (temps réel)"}</p>
        <p><time dateTime={diceWaiting.opensAt}>{diceWaiting.date}</time> (Paris)</p>
      </div>
      : cycleDecisionAvailable && !cycleSceneOpen ? <button className={styles.primaryButton} type="button" data-zone-next-dice data-culture-open-dice
        disabled={cycleRefreshPaused} onClick={openDiceScene}>{farmObservation ? "Ouvrir l’étape" : "Voir les dés"}</button>
      : cycleSceneOpen ? <p><strong>{state.phase === "rolled" ? farmObservation ? "Bilan à enregistrer" : "Lancer en cours · bilan à valider" : state.phase === "resolved" ? "Bilan disponible" : farmObservation ? "Étape à vérifier" : "Tour prêt à jouer"}</strong></p>
      : <p><strong>Aucune échéance confirmée</strong></p>)}
    {showCareShortcut && <div className={styles.zonePriorityCare}>
      <small>{followup?.label}</small>
      <button type="button" data-zone-next-care data-sylvain-target="care" className={styles.turnOptionsLink}
        disabled={actionHintsBusy} onClick={openZoneFollowup}>{careShortcutLabel}</button>
    </div>}
  </div> : null;

  return (
    <main data-culture-run={state.campaign?.leaderRunId ?? remoteRunId ?? initialRunId} data-culture-campaign={state.campaign?.id} data-culture-zone={zoneContext?.id} data-culture-phase={state.phase} data-culture-stage={state.stageIndex} data-culture-variety={state.varietyCode} ref={gameViewportRef} className={styles.page} data-view-mode={viewMode} data-player-mode={playerPresentation || undefined} data-playable-lesson={Boolean(tutorial) || undefined} data-culture-play data-choosing-pbi={!!treatment || undefined}
      data-sylvain-run={confirmedGuideRun}
      data-sylvain-care-confirmed={confirmedGuideRun && state.care?.history.some(event => event.kind === "intervention") || undefined}
      data-guide-card-played={isPlayerMode && remoteBurnsEnabled && !!remoteRunId && !api.isTutorial && !cardRecovery && state.usedCards.length > 0 || undefined}
      data-guide-culture-started={isPlayerMode && remoteBurnsEnabled && !!remoteRunId && !api.isTutorial || undefined}
      data-guide-turn-resolved={isPlayerMode && remoteBurnsEnabled && !!remoteRunId && !api.isTutorial && state.history.some(entry => !entry.expired) || undefined}>
      <div className={styles.farmReviewLayout} data-active={topFarmReview || undefined}>
      <KqCultureRunHeader
        key={state.varietyCode}
        title={showRunVariety ? state.varietyName : "Ma campagne"}
        zoneLabel={showRunVariety ? contextZoneLabel : null}
        contextLabel={!cycleView ? tutorial ? "Culture d’essai" : isPlayerMode ? "Culture officielle" : "Prototype local" : undefined}
        buddie={showRunVariety ? KQ_BUDDIES.find(item => item.code === state.varietyCode) : undefined}
        imageUrl={ownedBuddieArtwork[state.varietyCode]?.imageUrl}
        xp={cardRecovery ? null : state.xp}
        farmObservation={farmObservation}
        projectedQuality={runProjection.projectedQuality}
        pressure={state.pressure}
        onReset={!isPlayerMode ? reset : undefined}
        compactStage={simpleZone && cycleView ? getKqCultureEventLabel(cycleView.stage) : undefined}
        priority={zonePriority}
      />

      {topFarmReview && <section className={`${styles.diceBoard} ${styles.farmReviewPriority}`} aria-label="Suivi de l’étape"
        data-culture-decision data-farm-followup data-phase={state.phase} tabIndex={-1}>
        <div className={styles.farmReviewHeading}>
          <div><h2>Bilan de l’étape</h2><small>{currentEvent ? getKqCultureEventLabel(currentEvent.kind) : "Suivi de culture"}</small></div>
          <span data-state={state.phase}>{state.phase === "resolved" ? <Check aria-hidden="true" /> : <CalendarDays aria-hidden="true" />}{state.phase === "resolved" ? "Bilan enregistré" : state.phase === "rolled" ? "À enregistrer" : "À faire"}</span>
        </div>
        {state.phase === "prepare" && workOverview}
        {turnControls}
        {farmReceipt}
      </section>}

      </div>
      {firstSownNext && <aside className={styles.firstSownNext} data-first-sown-next={firstSownNext.kind}
        data-sylvain-target={firstSownNext.kind === "ready" || !firstSownNext.checking ? "next" : undefined} tabIndex={-1}
        aria-label="Prochaine étape après le semis">
        <strong>{state.campaign ? "Campagne semée" : "Lot semé"}</strong>
        {firstSownNext.kind === "waiting" ? <p>{firstSownNext.checking
          ? farmObservation ? "Heure de vérification prévue (à confirmer) : " : "L’heure prévue est passée. Le jeu doit encore confirmer l’ouverture des dés. Heure prévue : "
          : farmObservation ? "Prochaine étape : " : "Prochain lancer : "}<time dateTime={firstSownNext.opensAt}>{firstSownNext.date}</time> (heure de Paris).</p>
          : <p>{farmObservation ? "L’étape est prête à être vérifiée." : "Les dés sont disponibles. Tu peux examiner la situation avant de lancer."}</p>}
        {firstSownNext.kind === "ready" && <button type="button" className={styles.primaryButton} data-culture-open-dice disabled={cycleRefreshPaused} onClick={openDiceScene}>{farmObservation ? "Ouvrir l’étape" : "Voir les dés"}</button>}
        {firstSownNext.kind === "waiting" && !firstSownNext.checking && !api.isTutorial && !farmObservation && <FirstDecision />}
      </aside>}

      {!healthInBed && zoneFollowup && !onOpenZoneHealth && followup && zoneHealth && <section className={`${styles.cultureSheet} ${styles.zoneFollowup}`} data-culture-followup data-culture-at-a-glance data-tone={followup.tone}
        aria-labelledby={`${followupId}-heading`} hidden={Boolean(treatment)}>
        <div className={styles.zoneFollowupSummary}>
          <div className={styles.zoneFollowupHealth}>
            <h2 id={`${followupId}-heading`}>Santé de la culture</h2>
            <div className={styles.zoneHealthGauge} data-tone={zoneHealth.tone}>
              <span className={styles.zoneHealthTrack} data-culture-health role="meter" aria-label="Santé de la culture"
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={zoneHealth.value} aria-valuetext={zoneHealth.label}>
                {Array.from({ length: 10 }, (_, index) => <span className={styles.zoneHealthSegment} key={index} aria-hidden="true">
                  <i style={{ inlineSize: `${Math.min(100, Math.max(0, (zoneHealth.value - index * 10) * 10))}%` }} />
                </span>)}
              </span>
              <span aria-hidden="true">{zoneHealth.label}</span>
            </div>
          </div>
          <button type="button" className={styles.zoneFollowupToggle} data-culture-followup-toggle data-sylvain-target="care"
            aria-expanded={followupOpen} aria-controls={followupId} disabled={careBusy}
            onClick={() => setFollowupOpen(open => !open)}>{followupOpen ? "Replier" : followup.action}</button>
        </div>
        {(visibleClue || followup.label !== "En forme" && followup.label !== "Vitalité à surveiller") && (
          <div className={styles.zoneFollowupClue} aria-live="polite">
            <strong data-culture-followup-status>{followup.label}</strong>
            {visibleClue && <p data-culture-first-clue>{visibleClue}</p>}
          </div>
        )}
        {diceWaiting && !firstSownNext ? <div className={styles.zoneFollowupDate} data-culture-dice-waiting tabIndex={-1}>
          <strong>{diceWaiting.checking ? farmObservation ? "Ouverture de l’étape à confirmer" : "Ouverture des dés à confirmer" : diceWaiting.delay ? `${farmObservation ? "Prochaine étape" : "Prochain lancer"} dans ${diceWaiting.delay}` : farmObservation ? "Prochaine étape prévue" : "Prochain lancer prévu"}</strong>
          <small>{diceWaiting.stage} · <time dateTime={diceWaiting.opensAt}>{diceWaiting.date}</time> (heure de Paris){diceWaiting.checking ? "" : " · temps réel"}</small>
        </div> : !firstSownNext && cycleSceneOpen && cycleDecisionAvailable ? <p className={styles.zoneFollowupDate}>{farmObservation?"Prochaine action : vérifier l’étape.":"Prochaine action : les dés sont disponibles."}</p> : null}
        <div id={followupId} data-culture-options tabIndex={-1} hidden={!followupOpen} inert={!followupOpen}>
          <KqCultureCarePanel compact presentation="followup" active={followupOpen && !treatment} state={state} request={remoteRequest}
            storage={careStorage} runId={remoteRunId} disabled={actionHintsBusy} onStateChange={setState} onBusyChange={setCareBusy}
            onChooseCareSector={chooseCareSector} onMaintenance={() => requestAnimationFrame(showRoom)} />
          {remoteRunId && <details className={styles.cultureDisclosure} onToggle={event => {
            if (event.currentTarget.open) setZoneSuppliesVisited(true);
          }}><summary>Nutrition et prévention de la zone</summary>
            {zoneSuppliesVisited && <WarehouseRunSupplies locked={actionHintsBusy} runs={[{ runId: remoteRunId, name: contextZoneIdentity?.label ?? state.varietyName }]} />}
          </details>}
          {cycleSceneOpen && <button className={styles.turnOptionsLink} data-culture-followup-return type="button" disabled={careBusy}
            onClick={returnFromFollowup}>{farmObservation?"Revenir au suivi":"Revenir au lancer"}</button>}
        </div>
      </section>}

      {simulationSurface&&!treatment&&!healthInBed&&<KqSimulationAlerts state={state} onCare={onOpenZoneHealth ?? (zoneFollowup?openZoneFollowup:undefined)} />}
      {!healthInBed && !zoneFollowup && !cycleSceneOpen && !treatment && state.stageIndex < 5 && (
        (state.care?.investigationVersion === 1 && state.care.problems.length > 0)
        || state.incidentView?.observations.some(observation => observation.stage !== "controlled")
        || (focusCare && state.incidentView)) &&
        <KqCultureCarePanel compact initiallyExpanded={focusCare} state={state} request={remoteRequest} storage={careStorage} runId={remoteRunId}
          disabled={cycleRefreshPaused || remoteAction !== null || careBusy || rolling}
          onStateChange={setState} onBusyChange={setCareBusy}
          onChooseCareSector={chooseCareSector} />}

      {!inWarehouseZone && hasZoneWater && careRunId && careZoneId && !treatment && <KqCultureZoneWater key={`${careRunId}:${careZoneId}`}
        target={{ runId: careRunId, zoneId: careZoneId, area: careZone ? careZone.width * careZone.height : undefined }}
        label={contextZoneIdentity?.label ?? careZone?.name ?? "Cette zone"}
        disabled={cycleRefreshPaused || remoteAction !== null || careBusy || rolling}
        onManage={() => openCultureStation("irrigation")} />}

      {!cycleSceneOpen && (!simpleZone || cycleHarvestReady) && <section className={styles.cycleWaiting} data-culture-waiting tabIndex={-1}>
        <div>
          {!firstSownNext && !(hasFollowupSummary && diceWaiting) && <KqChapterHeading title={trimInProgress ? "Trim à frais en cours" : cycleDrying ? "Séchage en cours" : cycleHarvestReady ? "Récolte à organiser" : cycleDecisionAvailable ? farmObservation ? "Étape à vérifier" : "Dés disponibles" : diceWaiting ? farmObservation ? "Prochaine étape" : diceWaiting.checking ? "Ouverture des dés à confirmer" : "Dés pas encore disponibles" : "Préparer la suite"} compact />}
          {diceWaiting && !firstSownNext && !hasFollowupSummary && <div data-culture-dice-waiting tabIndex={-1}>
            <p>{diceWaiting.checking
              ? farmObservation ? "Le jeu doit confirmer que l’étape est prête." : "L’heure prévue est passée. Le jeu doit encore confirmer que les dés sont disponibles."
              : farmObservation ? "Reviens au prochain jalon pour vérifier l’étape." : "Il faut laisser passer du temps réel avant de pouvoir lancer les dés."}</p>
            <p><strong>{diceWaiting.checking ? "Ouverture prévue" : diceWaiting.delay ? `${farmObservation ? "Prochaine étape" : "Prochain lancer"} dans ${diceWaiting.delay}` : farmObservation ? "Prochaine étape prévue" : "Prochain lancer prévu"}</strong>
              {" · "}{diceWaiting.stage} · <time dateTime={diceWaiting.opensAt}>{diceWaiting.date}</time> (heure de Paris).</p>
          </div>}
          {state.care && !zoneFollowup && !healthInBed && <p>Vitalité · {state.care.vitality} sur 100</p>}
          {cycleDrying && <p>{currentDryingMethod && <><strong>{KQ_DRYING_METHODS[currentDryingMethod.code].title}</strong><br /></>}
            Lot sec dans {formatKqCultureRealDelay(dryingReadyTime - cycleNowMs)} (temps réel).{currentDryingMethod?.code === "rack-wet-trim" ? " Aucun trim à refaire." : ""}</p>}
          {cultureWork.playerRemainingHours !== undefined && <KqProgressMeter label="Travail disponible aujourd’hui"
            value={cultureWork.playerRemainingHours} max={KQ_PLAYER_DAILY_HOURS}
            valueLabel={`${cultureWork.playerRemainingHours.toLocaleString("fr-FR")} h restantes`} tone="teal" />}
          {cycleHarvestReady && !state.campaign && <KqBedFlowerContribution profile={state.livingBedFlowerProfile} />}
          {manualDryingChoice && dryingOfferError && <p role="status">Le matériel du Séchoir n’a pas pu être vérifié.{" "}
            <button type="button" className={styles.primaryButton} onClick={() => setDryingRefresh(value => value + 1)}>Actualiser</button></p>}
          {manualDryingChoice && !dryingOfferError && !dryingMethods && <p role="status">Vérification des supports du Séchoir…</p>}
          {cycleHarvestReady && (dryingMethods?.length ? <div role="group" aria-label="Choisir le séchage du lot">
            {dryingMethods.map(method => <p key={method}><button type="button" className={styles.primaryButton}
              aria-pressed={pickedDryingMethod === method} disabled={remoteAction !== null}
              onClick={() => remoteRunId && setDryingSelection({ runId: remoteRunId, method })}>
              {KQ_DRYING_METHODS[method].title}</button><br />{KQ_DRYING_METHODS[method].detail}</p>)}
            {pickedDryingMethod && dryingOffer?.airflow[pickedDryingMethod] && <p role="status">
              {dryingOffer.airflow[pickedDryingMethod]!.spoilagePermille > 0
                ? `Air stagnant : jusqu’à ${(dryingOffer.airflow[pickedDryingMethod]!.spoilagePermille / 10).toLocaleString("fr-FR")} % du lot à risque. Tu peux déplacer le ventilateur au Séchoir avant de confirmer.`
                : "Aucune perte liée à l’air stagnant prévue pour cette charge."}
            </p>}
          </div> : !manualDryingChoice || dryingMethods?.length === 0
            ? <p>Le lot peut être récolté. Vérifie la place au Séchoir avant de lancer.</p> : null)}
          <div className={styles.cycleActions}>
            {cycleDecisionAvailable && !firstSownNext && <button type="button" className={styles.primaryButton} data-culture-open-dice disabled={cycleRefreshPaused} onClick={openDiceScene}>{farmObservation ? "Ouvrir l’étape" : "Ouvrir les dés"}</button>}
            {cycleHarvestReady && (!manualDryingChoice || dryingMethods !== undefined) && <button type="button" className={styles.primaryButton}
              disabled={cycleRefreshPaused || remoteAction !== null || (!!dryingMethods?.length && !pickedDryingMethod)}
              onClick={() => void applyGameAction("advance", pickedDryingMethod)}>{pickedDryingMethod ? "Confirmer le séchage du lot" : "Lancer la récolte"}</button>}
            {cycleView?.stage === "harvest" || cycleView?.stage === "maturation"
              ? <button type="button" className={styles.primaryButton} disabled={cycleRefreshPaused} onClick={() => openCultureStation("postHarvest")}>Séchoir et capacités</button>
              : !hasZoneWater && !inWarehouseZone ? <button type="button" className={styles.primaryButton} disabled={cycleRefreshPaused} onClick={() => openCultureStation("irrigation")}>Irrigation &amp; nutrition</button> : null}
          </div>
          {!inWarehouseZone && <details className={styles.cycleQueue}><summary>Autres actions</summary><ul>
            {hasZoneWater && cycleView?.stage !== "harvest" && cycleView?.stage !== "maturation" && <li><button type="button" className={styles.primaryButton} disabled={cycleRefreshPaused} onClick={() => openCultureStation("irrigation")}>Nutrition et réglages</button></li>}
            <li><button type="button" className={styles.primaryButton} disabled={cycleRefreshPaused} onClick={() => openCultureStation("equipment")}>Matériel de la zone</button></li>
            <li><button type="button" className={styles.primaryButton} disabled={cycleRefreshPaused} onClick={() => openCultureStation(cycleView?.stage === "harvest" || cycleView?.stage === "maturation" ? "irrigation" : "postHarvest")}>{cycleView?.stage === "harvest" || cycleView?.stage === "maturation" ? "Irrigation & nutrition" : "Séchoir et capacités"}</button></li>
          </ul></details>}
        </div>
      </section>}

      {farmBilanSummary}
      {simpleZone ? <details data-zone-culture-details className={styles.cultureDisclosure}>
        <summary>Détails de la culture</summary>
        <KqCultureRunStats xp={cardRecovery ? null : state.xp} projectedQuality={runProjection.projectedQuality} pressure={state.pressure} farmObservation={farmObservation} />
        {!topFarmReview && progressDetail}
        {cultureQueue}
        {!cycleSceneOpen && !cycleHarvestReady && cultureWork.playerRemainingHours !== undefined && <KqProgressMeter label="Travail disponible aujourd’hui"
          value={cultureWork.playerRemainingHours} max={KQ_PLAYER_DAILY_HOURS}
          valueLabel={`${cultureWork.playerRemainingHours.toLocaleString("fr-FR")} h restantes`} tone="teal" />}
      </details> : <>{!topFarmReview && progressDetail}{cycleView && cultureQueue}</>}
      {(!inWarehouseZone || treatment) && <KqCultureRoom state={state} initialZoneId={initialZoneId} observe={isPlayerMode}
        treatment={treatment && { ...treatment, choose: deposit, cancel: cancelCareSelection }} />}
      {!inWarehouseZone && !treatment && cycleSceneOpen && <nav className={styles.roomShortcuts} data-kq-palette="choices" aria-label="Actions de culture sur mobile">
        {!zoneFollowup && <button type="button" onClick={() => focusTurnElement("[data-culture-options]")}>Santé</button>}
        <button type="button" data-room-show-dice onClick={() => focusTurnElement("[data-culture-decision]")}>{farmObservation ? "Voir le suivi" : "Voir les dés"}</button>
      </nav>}
      {!farmObservation && <KqCardRecoveryNotice pending={Boolean(cardRecovery)} checking={cardChecking} message={cardRecoveryMessage}
        result={cardRecoveryResult} onCheck={() => void checkCardRecovery()} />}
      {!state.cultureCycle && <nav className={styles.stageTrack} aria-label="Étapes de production">
        {KQ_STAGES.map((stage, index) => <span key={stage} data-current={index === state.stageIndex || undefined} data-done={index < state.stageIndex || undefined} aria-current={index === state.stageIndex ? "step" : undefined}><b>{index + 1}</b><small>{getKqStageDisplayName(stage)}</small></span>)}
      </nav>}

      {cycleSceneOpen && <>
      {!farmObservation && !state.care && state.firstCultureRescue ? <aside className={styles.rescueNotice} data-culture-rescue data-status={firstCultureRescueAvailable ? "available" : "used"} role="status">
        <strong>{firstCultureRescueAvailable ? "Première culture · 1 secours gratuit disponible" : `Secours utilisé à l’étape ${rescuedStageIndex + 1}`}</strong>
        <span>{firstCultureRescueAvailable
          ? "Au deuxième résultat validé à zéro, ta culture continuera. Les dés, la qualité et les XP de l’étape garderont leur résultat normal."
          : "Ta culture a pu continuer. Un nouveau résultat validé à zéro mettra fin à cette culture sans récolte."}</span>
      </aside> : !farmObservation && !state.care && zeroSuccessStages > 0 ? <aside className={styles.cultureFailureRule} data-warning role="status"><strong>1 étape à 0 réussite.</strong> {tutorial ? "Dans cet essai, un dé sera assisté si nécessaire pour te laisser découvrir la récolte." : "Une deuxième étape validée à 0, même plus tard, entraînera la mort de la culture sans récolte."}</aside> : null}

      {(!topFarmReview || state.phase !== "prepare") && workOverview}
      {contractRun}
      {!healthInBed && !simpleZone && zoneFollowup && followup && (followup.tone === "notice" || followup.tone === "waiting") && !treatment &&
        <p data-culture-turn-followup className={styles.turnFollowupLink}>{followup.label} · <button type="button"
          className={styles.turnOptionsLink} disabled={careBusy} onClick={openZoneFollowup}>{followup.action}</button></p>}
      <KqCultureCarousel farmObservation={farmObservation} activeId={zoneFollowup && culturePanel === "care" ? "play" : culturePanel} onChange={setCulturePanel}
        disabled={Boolean(pendingBurnCode) || remoteAction !== null || careBusy || rolling || diceVisualSyncing}
        panels={[
          { id: "play", label: farmObservation ? "Suivi" : "Jouer", detail: currentEvent ? getKqCultureEventLabel(currentEvent.kind) : `Étape ${state.stageIndex + 1}/6`, content: (
      topFarmReview ? <section data-culture-situation data-simulation-stage tabIndex={-1}>{progressDetail}</section> : <section className={styles.gameGrid}>
        {farmObservation ? <section className={styles.cultureSheet} data-culture-situation data-simulation-stage tabIndex={-1}>
          <KqChapterHeading title={currentEvent ? getKqCultureEventLabel(currentEvent.kind) : "Étape de culture"} compact />
          <p>Le relevé s’appuie sur l’état actuel de la zone. Les signes observés et les interventions sont visibles dans le suivi des soins.</p>
        </section> : <div className={styles.situationCard} data-culture-situation tabIndex={-1}>
          <span className={styles.stepLabel}>{currentEvent ? getKqCultureEventLabel(currentEvent.kind) : `Étape ${state.stageIndex + 1}/6 · ${getKqStageDisplayName(situation.stage)}`}</span>
          {situation.incident ? <span className={styles.incidentLabel}>{INCIDENT_LABELS[situation.incident]}</span> : null}
          <div className={styles.situationArt}>
            <Image
              src={situationArtwork.src}
              width={768}
              height={768}
              sizes="(max-width: 760px) 100vw, 380px"
              alt={state.care?.investigationVersion && situation.pest && state.phase !== "resolved" ? "" : situationArtwork.alt}
              priority={state.stageIndex === 0}
            />
          </div>
          <div className={styles.situationCopy}>
            <h2>{state.care?.investigationVersion && situation.pest && state.phase !== "resolved" ? "Des traces sur le feuillage" : situation.name}</h2>
            <p>{state.care?.investigationVersion && situation.pest && state.phase !== "resolved" ? `Quelque chose a changé sur tes plants. Ouvre ${onOpenZoneHealth ? "Soins" : "Santé"} pour relever les signes et consulter l’encyclopédie.` : situation.story}</p>
            <div className={styles.tags}>{situation.tags.map((tag) => <span key={tag}>{tag === "pest" ? state.care ? "Ravageur suivi dans le panneau de santé" : state.revealedPest ? `Ravageur : ${PEST_LABELS[state.revealedPest]}` : "Ravageur non identifié" : SITUATION_TAG_LABELS[tag] ?? tag}</span>)}</div>
          </div>
          {!farmObservation && <div className={styles.target}><small>Réussites requises</small><strong>{stageTarget}</strong></div>}
        </div>}

        <div className={styles.diceBoard} aria-label={farmObservation ? "Suivi de l’étape" : "Décision du tour"} data-culture-decision data-farm-followup={farmObservation || undefined} data-phase={state.phase} tabIndex={-1}>
          {farmObservation ? <h2>Bilan de l’étape</h2> : <>
            <span className={styles.buddyName}>{state.campaign ? state.campaign.members.length === 1 ? "1 culture" : `${state.campaign.members.length} cultures réunies` : "Buddie cultivé"}</span>
            <h2>{state.campaign ? "Un lancer pour tous" : state.varietyName}</h2>
          </>}
          {state.powerOutage && !farmObservation ? <div className={styles.outageAlert}><Zap /><span><strong>Coupure de courant</strong><small>Le meilleur dé deviendra un Danger pendant cette étape.</small></span></div> : null}
          {!farmObservation && <div className={styles.pressureMeter} role="meter" aria-label={`Pression ${state.pressure} sur 4`} aria-valuemin={0} aria-valuemax={4} aria-valuenow={state.pressure}>
            <span>{[1, 2, 3, 4].map((level) => <i key={level} data-filled={level <= state.pressure || undefined} data-danger={level >= 3 || undefined} />)}</span>
            <small>{getKqPressureHint(state)}</small>
          </div>}
          {!farmObservation && <div ref={diceTrayRef} className={styles.diceTray} data-phase={state.phase} data-motion-phase={diceMotionPhase} data-rolling={rolling || undefined} data-result={state.phase === "rolled" && !rolling || undefined} data-direct-result={directDiceResult || undefined} data-physics={physicsDiceActive || undefined}>
            {hydrated && !directDiceResult && !reducedMotion ? <KqPhysicsDice ref={physicsDiceRef} onStatusChange={setDiceStatus} /> : null}
            {diceMotionPhase === "preparing" || (!staticDice && diceStatus === "loading") ? (
              <KqGameLoading className={styles.diceMotionStatus}>{rolling ? "Préparation du lancer…" : "Chargement des dés…"}</KqGameLoading>
            ) : null}
            <div className={styles.dice} role="status" aria-live="polite" aria-label={rolling ? "Lancer en cours" : state.dice ? `Résultat des dés : ${state.dice[0]}, ${state.dice[1]} et ${state.dice[2]}${state.bonusDie ? `. Quatrième dé ${state.bonusDie} écarté` : ""}` : "Les dés n’ont pas encore été lancés"}>
              {staticDice && [0, 1, 2].map(index => <GameDie key={index} value={rolling ? undefined : state.dice?.[index]} index={index} validated={state.phase === "resolved"} />)}
            </div>
            {staticDice && !rolling && state.bonusDie ? <span className={styles.discardedDie}><GameDie value={state.bonusDie} index={3} validated={state.phase === "resolved"} /><small>4e dé · écarté</small></span> : null}
          </div>}
          {culturePanel === "play" && turnControls}
          {!farmObservation && (!inWarehouseZone || onOpenWarehouse) && <div className={styles.roomShortcuts}>
            <button type="button" data-dice-show-room
              disabled={inWarehouseZone && (remoteAction !== null || rolling || diceVisualSyncing || careBusy || !!pendingBurnCode)}
              onClick={inWarehouseZone ? () => onOpenWarehouse?.(initialZoneId) : showRoom}>Revenir à la salle</button>
          </div>}
          {!farmObservation && rolling && state.dice && !staticDice ? <button className={styles.skipDice} type="button" onClick={() => {
            focusAfterDiceSkip.current = true;
            finishDiceMotion();
          }}>Voir le résultat</button> : null}
          {!farmObservation && state.dice && !rolling ? <p className={styles.diceReadout}>Dés conservés <strong>{state.dice.join(" · ")}</strong>{state.bonusDie ? <> <span>4e dé écarté <b>{state.bonusDie}</b></span></> : null}</p> : null}
          {!farmObservation && <div className={styles.diceLegend} aria-label="Légende des faces de dés">
            <span data-kind="danger"><b>1</b> Danger</span>
            <span data-kind="neutral"><b>2–3</b> Neutre</span>
            <span data-kind="success"><b>4–5</b> Réussite</span>
            <span data-kind="spark"><b>6</b><span>Réussite +1 XP<small>Étincelle</small></span></span>
          </div>}
          {!farmObservation && state.phase === "rolled" && !rolling && preview ? (
            <div className={styles.rollResult} data-culture-result tabIndex={-1} aria-live="polite">
              <span>Réussites</span><strong>{preview.total}/{preview.target}</strong><small>{preview.dangers} Danger · {preview.sparks} Étincelle</small>
              {turnPreview ? <KqTurnPreview preview={turnPreview} /> : null}
              {!state.care && preview.total === 0 && turnPreview?.outcome !== "success" && turnPreview?.outcome !== "critical" ? <p className={styles.cultureDeathWarning}>{tutorial ? "Cette étape restera ratée. L’essai assistera un dé si nécessaire aux étapes suivantes pour permettre la récolte fictive." : zeroSuccessStages > 0
                ? firstCultureRescueAvailable
                  ? `Valider utilisera ton secours gratuit : la culture continuera, sans changer le résultat de cette étape.${cardChoices.playableCount > 0 ? " Tu peux encore jouer une réaction pour conserver ce secours." : ""}`
                  : `Valider ce résultat à 0 réussite mettra fin à ta culture.${cardChoices.playableCount > 0 ? " Tu peux encore tenter de la sauver avec une carte de réaction." : ""}`
                : firstCultureRescueAvailable
                  ? "Ce zéro restera une étape ratée. Ton secours sera gardé pour un éventuel deuxième résultat à zéro."
                  : "Valider ce résultat comptera comme une étape à 0 réussite. Une deuxième étape à 0 entraînera la mort de ta culture sans récolte."}</p> : null}
              <p>{cardChoices.playableCount > 0 ? `${cardChoices.label} avant de valider. Leur effet est indiqué dans ta main.` : "Aucune carte de réaction ne peut être jouée maintenant."}</p>
            </div>
          ) : null}

          {!farmObservation && state.phase === "resolved" && outcomeArtwork && outcomeArtwork.outcome !== "dead" ? (
            <div className={styles.outcome} data-culture-result tabIndex={-1} data-outcome={outcomeArtwork.outcome} data-outcome-stage={outcomeArtwork.stage} role="status" aria-live="polite">
              <span key={outcomeArtwork.src} className={styles.outcomeReaction}>
                <Image
                  src={outcomeArtwork.src}
                  alt={outcomeArtwork.alt}
                  fill
                  sizes="(max-width: 760px) 110px, 220px"
                />
              </span>
              {state.history.at(-1)?.dice?.every(face => face === 6) ? <div className={styles.tripleSpark} role="status"><Sparkles size={22} /><div><strong>Triple étincelle !</strong><span>Trois 6 conservés. Termine la culture pour avancer dans ce succès.</span></div></div> : null}
                <h3>{KQ_OUTCOME_LABELS[outcomeArtwork.outcome]}</h3><strong>{lastStageReward?.trait ?? state.traits.at(-1)}</strong>{(lastStageReward?.combos?.length ?? 0) > 0 ? <small className={styles.comboNotice}><Sparkles aria-hidden="true" /> {lastStageReward?.combos?.join(" · ")}</small> : null}{outcomeArtwork.outcome === "critical" ? <small className={styles.pressureRelief}>Pression −1 · la culture reprend son souffle</small> : null}
              {lastStageReward ? <div className={styles.stageRewardReceipt} aria-label="Gains de l’étape"><span data-negative={(lastStageReward.qualityDelta ?? 0) < 0 || undefined}><Star aria-hidden="true" /><strong>{(lastStageReward.qualityDelta ?? 0) > 0 ? "+" : ""}{lastStageReward.qualityDelta ?? 0}</strong><small>Qualité</small></span><span><Zap aria-hidden="true" /><strong>+{lastStageReward.xpGain ?? 0}</strong><small>XP gagnés</small></span><span><Scale aria-hidden="true" /><strong>{displayedHarvestGrams.toLocaleString("fr-FR")} g</strong><small>Lot projeté</small></span>{(lastStageReward.harvestLossPercent ?? 0) > 0 ? <span data-negative><Flame aria-hidden="true" /><strong>−{lastStageReward.harvestLossPercent} %</strong><small>Récolte volée</small></span> : null}</div> : null}
              <p>Réserve disponible : {state.xp} XP.</p>
              {lastStageReward?.rescued ? <p className={styles.rescueReceipt} data-culture-rescue-receipt><strong>Ton secours a permis de continuer.</strong> Le résultat et les gains de cette étape restent inchangés. Le secours de première culture est maintenant utilisé.</p> : null}
            </div>
          ) : null}
          {farmReceipt}
        </div>
      </section>
          ) },
          ...(!zoneFollowup ? [{ id: "care" as const, label: "Santé", detail: state.care ? `${state.care.vitality}/100 santé` : "Suivi", actionCount: careActionCount, content: (
            <section className={styles.cultureSheet} data-culture-options tabIndex={-1} aria-label="Soins et suivi">
            <KqCultureCarePanel compact presentation="carousel" active={culturePanel === "care"} state={state} request={remoteRequest} storage={careStorage} runId={remoteRunId} disabled={Boolean(cardRecovery) || careBusy || remoteAction !== null || rolling || diceVisualSyncing || Boolean(pendingBurnCode)} onStateChange={setState} onBusyChange={setCareBusy} onOpenHarvest={openCultureQuality} onAvailabilityChange={setCareAvailability} onChooseCareSector={chooseCareSector} onMaintenance={() => requestAnimationFrame(showRoom)} />
            {isPlayerMode && !practiceSession && remoteRunId && <details className={styles.cultureDisclosure}><summary>Nutrition et prévention de la zone</summary>
              <WarehouseRunSupplies locked={Boolean(cardRecovery) || careBusy || remoteAction !== null || rolling || diceVisualSyncing || Boolean(pendingBurnCode)} runs={state.campaign?.members.map(member => ({ runId: member.runId, name: getKqZoneIdentity(member.warehouse.sourceState, member.zoneId)?.label ?? member.zoneId })) ?? [{ runId: remoteRunId, name: state.varietyName }]} />
            </details>}
            </section>
          ) }] : []),
          ...(!farmObservation ? [{ id: "cards" as const, label: "Cartes", detail: cardChoices.label, actionCount: playableActionCount, content: (
            <div className={styles.cultureCards}>
          <section className={styles.handDetails} data-culture-hand tabIndex={-1}>

            <section className={styles.deckPanel}>
              <KqChapterHeading title="Ta main" compact><p data-hand-capacity>{handCodes.length} / {KQ_HAND_SIZE} copie{handCodes.length > 1 ? "s" : ""} distribuée{handCodes.length > 1 ? "s" : ""} · {Math.max(0, supportDeckSize - burnedSupportCount)} copie{Math.max(0, supportDeckSize - burnedSupportCount) > 1 ? "s" : ""} non brûlée{Math.max(0, supportDeckSize - burnedSupportCount) > 1 ? "s" : ""}.</p></KqChapterHeading>
              {lastPlayedCard && !cardRecovery ? <div className={styles.playedCardReceipt} data-card-play-result role="status">
                <strong>{lastPlayedCard.name} jouée</strong>
                <span>{lastPlayedCard.xpCost} XP engagés · 1 copie détruite · {state.xp} XP restants</span>
                {lastCardEffect ? <span>{lastCardEffect}</span> : null}
              </div> : null}
              <p className={styles.cardChoiceHint} data-card-choice-hint>{handStockKnown ? cardChoices.explanation : "Les cartes restent consultables pendant la vérification de ton album."}</p>
              <p className={styles.handTurnLimit}>Par étape : 1 préparation avant les dés, puis 1 réaction après, au maximum.</p>
              <nav className={styles.handFilters} aria-label="Afficher les cartes de la main">
                <button type="button" data-hand-filter="playable" aria-pressed={handFilter === "playable"} disabled={!handStockKnown || cardChoices.playableCount === 0} onClick={() => setHandFilterChoice({ scope: handFilterScope, value: "playable" })}>Jouables <b>{handStockKnown ? cardChoices.playableCount : "À vérifier"}</b></button>
                <button type="button" data-hand-filter="all" aria-pressed={handFilter === "all"} onClick={() => setHandFilterChoice({ scope: handFilterScope, value: "all" })}>Toutes <b>{availableCards.length}</b></button>
              </nav>
              {displayedCards.length > 1 ? <p className={styles.handScrollHint}>Fais défiler les cartes · au clavier : ← →.</p> : null}
              <div key={`${handFilterScope}:${handFilter}`} className={styles.cardRow} data-culture-hand-cards role="region" aria-label="Cartes de ta main" aria-keyshortcuts="ArrowLeft ArrowRight" tabIndex={0}
                onKeyDown={event => {
                  if (event.target !== event.currentTarget || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
                  event.preventDefault();
                  event.currentTarget.scrollBy({ left: (event.key === "ArrowRight" ? 1 : -1) * event.currentTarget.clientWidth * .85, behavior: "auto" });
                }}>{displayedCards.map((card) => {
                  const usedCopies = state.usedCards.filter(code => code === card.code).length;
                  const deckCopies = state.deckCodes.filter(code => code === card.code).length;
                  return <SupportCard key={card.code} card={card} state={state} copies={handStockKnown ? activeInventory[card.code] ?? 0 : null}
                    handCopies={card.category === "pbi" ? 0 : handCodes.filter(code => code === card.code).length}
                    deckCopies={card.category === "pbi" ? 0 : Math.max(0, deckCopies - usedCopies)} onPlay={openCardInspection} compact />;
                })}</div>
              <details className={styles.handGuide}><summary>Rôle des cartes</summary><KqCardRoleLegend /></details>
              <KqHandAdjustment
                key={`${cardContextKey}:${remoteRunId ?? `${state.startedAt}:${state.seed}`}`}
                state={state}
                selectionScope={handAdjustmentScope}
                busy={handAdjustmentBusy}
                blockedReason={handAdjustmentBlockedReason}
                onSwap={(handIndex, reserveIndex) => adjustHand({ handIndex, reserveIndex })}
                onRedraw={() => adjustHand()}
              />
              {state.care ? null : state.revealedPest ? <div className={styles.pestReveal}><strong>🔎 {PEST_LABELS[state.revealedPest]} révélés</strong><span>{availableCards.filter((card) => card.category === "pbi").length} auxiliaire(s) compatible(s) de ta collection affiché(s).</span></div> : situation.pest ? <div className={styles.pestHidden}><strong>Ravageur inconnu</strong><span>Joue la Loupe d’inspection avant les dés pour ouvrir la réserve PBI.</span></div> : null}

            </section>
          </section>
          {activeHeritage && activeHeritage.timing === "once-per-run" && (heritagePermission.allowed || state.heritageArmed) ? (
            <aside className={styles.heritageInPlay} data-used={state.heritageUsed || undefined} data-armed={state.heritageArmed || undefined} aria-label={`Héritage équipé : ${activeHeritage.name}`}>
              <CardArtwork code={activeHeritage.code} name={activeHeritage.name} producerName={activeHeritage.producerName} imageUrl={activeHeritage.imageUrl} />
              <div>
                <span>Héritage équipé · ne brûle pas</span>
                <strong>{activeHeritage.name}</strong>
                <p>{activeHeritage.description}</p>
              </div>
              <footer>
                <small>{state.heritageArmed ? "Pouvoir armé" : "Pouvoir disponible"}</small>
                <button type="button" disabled={Boolean(cardRecovery) || !heritagePermission.allowed || (remoteAction !== null || careBusy)} onClick={() => void applyGameAction("heritage")}>
                  {state.heritageArmed ? "Pouvoir armé" : remoteAction === "game" ? "Activation…" : "Activer le pouvoir"}
                </button>
              </footer>
            </aside>
          ) : activeHeritage ? (
            <details className={styles.heritageSummary}>
              <summary><span>{activeHeritage.name}</span><small>Héritage · {state.heritageUsed ? "pouvoir utilisé" : activeHeritage.timing === "passive" ? "passif actif" : "en attente"}</small></summary>
              <div><CardArtwork code={activeHeritage.code} name={activeHeritage.name} producerName={activeHeritage.producerName} imageUrl={activeHeritage.imageUrl} /><span><strong>Héritage équipé · ne brûle pas</strong><p>{activeHeritage.description}</p>{activeHeritage.timing === "once-per-run" && !state.heritageUsed ? <small>{heritagePermission.reason}</small> : null}</span></div>
            </details>
          ) : null}

            </div>
          ) }] : []),
          { id: "harvest", label: "Récolte", detail: `${displayedHarvestGrams.toLocaleString("fr-FR")} g estimés`, content: (
            <div className={styles.cultureSheet}>
              <KqChapterHeading title="Récolte estimée" compact />
        {state.campaign && <section data-campaign-progress><KqCampaignSummary state={state} /></section>}
        <section hidden={!!state.campaign}>

          <section className={styles.runProjection} aria-label="Projection de la récolte">
            <header><span>Trajectoire actuelle</span><small>Recalculée après chaque étape</small></header>
            <div>
              <article><Star aria-hidden="true" /><span><strong>{runProjection.projectedQuality} pts</strong><small>Qualité de culture estimée{runProjection.equipmentQualityBonus > 0 ? ` · +${runProjection.equipmentQualityBonus} matériel` : ""}</small></span></article>
              <article><Trophy aria-hidden="true" /><span><strong>{runProjection.tier}</strong><small>Palier actuel</small></span></article>
              <article><Scale aria-hidden="true" /><span><strong>{displayedHarvestGrams.toLocaleString("fr-FR")} g</strong><small>Total estimé · {state.warehouse ? `${state.warehouse.activeAreaM2} m²` : `${getKqProductionUnits(state.equipment?.productionUnits)} tente${getKqProductionUnits(state.equipment?.productionUnits)>1?"s":""}`}{runProjection.harvestLossPercent > 0 ? " · après pertes" : ""}</small></span></article>
              <article><Sparkles aria-hidden="true" /><span><strong>{runProjection.remainingStages}</strong><small>Étape{runProjection.remainingStages > 1 ? "s" : ""} encore ouverte{runProjection.remainingStages > 1 ? "s" : ""}</small></span></article>
            </div>
            <p><KqHarvestTierProgress projection={runProjection} /></p>
            {getKqProductionUnits(state.equipment?.productionUnits) > 1 || runProjection.harvestLossPercent > 0 ? <details className={styles.tentHarvestDetails}><summary>{state.warehouse ? "Voir le calcul de la récolte et les pertes" : "Voir le détail par tente et les pertes"}</summary><HarvestYieldBreakdown state={state} /></details> : null}
            {plannedMarketRoute ? <aside className={styles.runRouteTarget}><Target aria-hidden="true" /><span><small>Cap commercial épinglé</small><strong>{plannedMarketRoute.name} · jury ≥ {plannedMarketRoute.minimumJuryScore.toFixed(1)}/10</strong><em>La Qualité de culture prépare la Fleur ; seul le verdict officiel donnera la note commerciale.</em></span></aside> : null}
            <p>Projection non garantie : seuls les résultats déjà validés et le matériel installé sont comptés.</p>
          </section>
        </section>
              <div className={styles.substrate} data-tone={cultureSystemStatus?.tone}><Sparkles /><span><small>Culture indoor</small><strong>{activeSubstrate.name}</strong><em>{cultureSystemStatus?.detail ?? activeSubstrate.description}</em></span>{cultureSystemStatus ? <b className={styles.cultureSystemStatus}>{cultureSystemStatus.label}</b> : null}</div>        <details className={styles.cultureDisclosure}>
          <summary><span>Barème des fleurs</span><small>Les paliers de cette culture</small></summary>
          <ul className={styles.cultureHistory}>
            {(state.harvestTierVersion === 2 ? KQ_HARVEST_TIERS_V2 : KQ_HARVEST_TIERS_LEGACY).map(tier => <li key={tier.name}><strong>{tier.name}</strong><b>Dès {tier.minimumQuality} points</b></li>)}
          </ul>
          <div className={styles.cultureHelp}><KqHelpDashboard>
            {state.harvestTierVersion === 2 ? <KqHelpGrid art="help-quality" items={[
              { label: "Fleur légendaire", value: `≥ ${KQ_LEGENDARY_REQUIREMENTS.minimumQuality} pts de Qualité` },
              { label: "Étapes réussies requises", value: `≥ ${KQ_LEGENDARY_REQUIREMENTS.minimumSuccessfulStages}`, art: "help-culture" },
              { label: "Dont réussites critiques", value: `≥ ${KQ_LEGENDARY_REQUIREMENTS.minimumCriticalStages}`, art: "help-training" },
            ]} /> : <KqHelpNote>Cette culture conserve son barème d’origine.</KqHelpNote>}
            <KqHelpNote>Qualité de culture, note du jury et qualité commerciale sur 10 sont distinctes.</KqHelpNote>
          </KqHelpDashboard></div>
        </details>

            </div>
          ) },
          { id: "journal", label: "Journal", detail: `${state.history.length} étape${state.history.length > 1 ? "s" : ""}`, content: (
            <div className={styles.cultureSheet}>
              <KqChapterHeading title="Journal de culture" compact />
        <section className={styles.cultureSheet}>

          {farmObservation ? <><KqSimulationJournal state={state} /><KqSimulationAlerts state={state} archive /></> : state.history.length > 0 ? <ol className={styles.cultureHistory}>{state.history.map((entry, index) => <li key={`${entry.stage}-${index}`}><span><strong>{index + 1}. {recordedStageLabel(state, index)} · {entry.expired ? "Fenêtre passée" : KQ_OUTCOME_LABELS[entry.outcome]}{entry.rescued ? " · secours utilisé" : ""}</strong>{!entry.expired && <small>{entry.situation}{!farmObservation && entry.dice && <> · Ancien lancer : {entry.dice.join("–")}</>}</small>}</span>{!entry.expired && <b>{entry.qualityDelta === undefined ? "Ancien reçu" : `${entry.qualityDelta > 0 ? "+" : ""}${entry.qualityDelta} qualité${farmObservation ? "" : ` · +${entry.xpGain ?? 0} XP`}`}</b>}</li>)}</ol> : <p className={styles.cultureHelp}>Aucune étape validée pour le moment.</p>}
          {!farmObservation && <div className={styles.ashes}><Flame /><span><small>Cendres de cette culture · {state.usedCards.length} copie{state.usedCards.length === 1 ? "" : "s"} brûlée{state.usedCards.length === 1 ? "" : "s"}</small><div>{state.usedCards.map((code, index) => <b key={`${code}-${index}`}>{KQ_CARDS.find((card) => card.code === code)?.name ?? code}</b>)}</div></span></div>}
        </section>
        {!farmObservation && <details className={styles.cultureDisclosure}>
          <summary><span>Défis du jour</span><small>{runChallenges.filter((challenge) => getKqChallengeProgress(state, challenge.code).reached).length}/{runChallenges.length} atteints</small></summary>
          <section className={styles.liveChallenges} aria-label="Progression des défis du jour">
            {runChallenges.map((challenge) => { const progress = getKqChallengeProgress(state, challenge.code); const claimed = claimedChallengeCodes.includes(challenge.claimKey); return <article key={challenge.claimKey} data-reached={progress.reached || undefined} data-claimed={claimed || undefined}><Star /><div><strong>{challenge.title}</strong><small>{claimed ? "Déjà gagné aujourd’hui" : progress.label}</small></div></article>; })}
          </section>
        </details>}

            </div>
          ) },
          { id: "rules", label: "Repères", detail: farmObservation ? "Temps et bilans" : "Règles et dés", content: (
            <div>
              <KqChapterHeading title="Repères de culture" compact />
              {cultureWorkEnabled ? <KqCultureWorkStatus detailsOnly farmObservation={farmObservation} quote={cultureWork.quote} error={cultureWork.error} onRefresh={cultureWork.refresh} /> : null}
        <section className={styles.cultureSheet}>

          <div className={styles.cultureHelp}>{farmObservation ? <p>Vérifie l’étape quand elle est prête, puis enregistre le bilan. Les soins restent dans le suivi de la zone.</p> : <KqHelpDashboard>
            <KqHelpGrid art="help-training" items={[
              { label: state.care ? "Santé à 0 avant récolte" : "Deux étapes validées à 0 réussite", value: "Culture perdue", detail: "Sans récolte. Première culture : un secours unique.", art: "help-care" },
              { label: "Dès 3 Pression", value: "+1 réussite exigée", detail: "Cible plafonnée à 3.", art: "help-culture" },
              { label: "Lancer parfait", value: "−1 Pression" },
            ]} />
            <KqHelpSteps art="collection" steps={[
              { label: "Avant le lancer", detail: "Carte de préparation, selon son effet.", art: "help-plan" },
              { label: "Avant de valider", detail: "Carte de réaction, selon son effet." },
            ]} />
            <KqHelpNote>Une carte Botte jouée brûle une copie de l’album. Coût, avantage et risque sont présentés avant confirmation.</KqHelpNote>
            {state.care ? <KqHelpNote>La vitalité suit les opérations et les problèmes. Observer est gratuit ; retrouve les soins dans le suivi de la culture.</KqHelpNote> : null}
          </KqHelpDashboard>}
          {!farmObservation && <label className={styles.dicePreferences}>Animation du lancer
            <select value={directDiceResult ? "direct" : fastDice ? "fast" : "normal"} onChange={event => setDicePreference(event.target.value)}>
              <option value="normal">Lancer naturel</option>
              <option value="fast">Lancer accéléré</option>
              <option value="direct">Résultat direct</option>
            </select>
          </label>}
          </div>
        </section>

            </div>
          ) },
        ]} />
          {!farmObservation&&(state.effectNotices?.length ?? 0) > 0 ? <div className={styles.effectNotices} role="status" aria-live="polite" aria-atomic="true"><strong><Sparkles /> Résultat des effets</strong>{state.effectNotices?.map((notice, index) => { const kind = getKqEffectNoticeKind(notice); return <p key={`${notice}-${index}`} data-kind={kind}>{kind === "applied" ? "✓" : "○"} {notice}</p>; })}</div> : null}
      {!topFarmReview && culturePanel !== "play" && turnControls}
      </>}

      {!farmObservation&&pendingBurnCode ? (() => {
        const card = KQ_CARDS.find((item) => item.code === pendingBurnCode);
        if (!card) return null;
        const permission = getKqPlayerCardPermission(state, card, activeInventory[card.code] ?? 0);
        const inventoryUnavailable = remoteBurnsEnabled && (remoteCollection.loading || Boolean(remoteCollection.error) || !remoteInventoryVerifiedRef.current);
        const busy = Boolean(cardRecovery) || inventoryUnavailable || remoteAction !== null || careBusy || rolling || diceVisualSyncing;
        const blockedReason = cardRecovery ? "Vérifie la culture et ton album avant de jouer une carte."
          : inventoryUnavailable ? remoteCollection.error || "Vérification des copies de ton album en cours…"
          : !permission.allowed ? permission.reason : busy ? "Attends la fin de l’action en cours pour jouer cette carte." : null;
        const cardPreview = !busy ? getKqCardPlayPreview(state, card, activeInventory[card.code] ?? 0) : null;
        let teachingAssistance = false;
        if (tutorial && cardPreview?.kind === "deterministic") {
          const played = playKqCard(state, card.code);
          const assisted = assistKqPlayableLesson(played);
          teachingAssistance = assisted.care?.vitality !== played.care?.vitality || assisted.dice?.join() !== played.dice?.join();
        }
        const target = state.campaign ? `Campagne · ${state.campaign.members.length} zone${state.campaign.members.length === 1 ? "" : "s"}` : [contextZoneLabel, state.varietyName].filter(Boolean).join(" · ");
        return <KqCardChoiceDialog card={card} copies={handStockKnown ? activeInventory[card.code] ?? 0 : null} xp={state.xp}
          target={target} situation={`${getKqStageDisplayName(situation.stage)} · ${state.care?.investigationVersion && situation.pest && state.phase !== "resolved" ? "Des traces sur le feuillage" : situation.name}`}
          preview={cardPreview} blockedReason={blockedReason} teachingAssistance={teachingAssistance}
          confirming={remoteAction === "card"} notice={cardRecovery ? cardRecoveryMessage : remoteNotice}
          recovery={cardRecovery ? { checking: cardChecking, onCheck: () => void checkCardRecovery() } : undefined}
          onClose={closeCardInspection} onConfirm={() => void playAndBurnCard(card.code)} />;
      })() : null}

      {gameActionError ? (
        <div className={styles.gameActionError} role="alert">
          <p>{gameActionError}</p>
          <button type="button" disabled={Boolean(cardRecovery) || (remoteAction !== null || careBusy) || rolling} onClick={() => {
            setGameActionError("");
            setCollectionRefreshNonce((value) => value + 1);
          }}>Actualiser la culture</button>
        </div>
      ) : null}
    </main>
  );
}
