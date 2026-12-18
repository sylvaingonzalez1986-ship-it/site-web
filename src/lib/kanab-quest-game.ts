import type { KqHarvestMassReceipt } from "./kq-harvest-mass-receipt";
import { settleKqPlantCare, type KqPlantCare, type KqPlantReceipt } from "./kq-plant-care";
import { getKqNutritionHarvest } from "./kq-nutrition-harvest";
import type { KqRoomCropAdjustment } from "./kq-room-life-crop";
import { getKqDryerExposureSpoilage, isKqDryerExposure } from "./kq-drying-live-loss";
import { getKqDryerSpoilage } from "./kq-dryer-airflow";
import { applyKqDryingAromaLoss } from "./kq-drying-method";
import { closeKqIncidentsAtHarvest } from "./kanab-quest-incidents";
import { getKqRunIncidentImpact } from "./kanab-quest-incident-run";
import { quoteKqEnergy, applyKqEnergyHarvest, KQ_ENERGY_MODES, type KqEnergyMode, type KqEnergyQuote } from "@/lib/kanab-quest-energy";
import type { KqDomiciliation } from "./kanab-quest-business";
import { getKqProductionUnits, type KqTentEquipmentProfile } from "./kanab-quest-production-scale";
import { summarizeKqTentEquipment } from "./kanab-quest-production";
import { isKqWarehouseRunSnapshot, type KqWarehouseRunSnapshot } from "./kanab-quest-warehouse";
import { getKqCareProblemPlants, sameKqCareSector } from "./kanab-quest-care-spatial";
import { calculateKqWarehouseHarvest, quoteKqWarehouseEnergy } from "./kanab-quest-warehouse-run";
import { getKqWarehousePreparationEffects, type KqWarehouseRunPreparations } from "./kanab-quest-warehouse-preparations";
import { getKqWarehouseProtectedTheftLoss, type KqWarehouseSecurityDecision } from "./kanab-quest-warehouse-security";
import { applyKqBuddieYield, isKqBuddieCultivationProfile, type KqBuddieCultivationProfile } from "./kanab-quest-buddie-cultivation";
import type { KqCampaign } from "./kanab-quest-campaign";
import { getKqHarvestTierProgress, type KqLegendaryRequirements } from "./kanab-quest-harvest-tiers";
export { getKqHarvestTier } from "./kanab-quest-harvest-tiers";
import {
  KQ_HERITAGE_CARDS,
  KQ_HERITAGE_STARTING_XP_BONUS,
  resolveKqHeritageCard,
  type KqHeritageCard,
  type KqHeritageEffect,
  type KqHeritageTiming,
} from "@/lib/kanab-quest-heritage";
import {
  getKqEquipmentDefinition,
  isKqProcessingEquipment,
  getKqEquipmentLevel,
  getKqEquipmentBuildingNumber,
  summarizeKqEquipmentLoadout,
  KQ_STARTING_EQUIPMENT_CODES,
} from "@/lib/kanab-quest-equipment";
import {
  calculateKqEquipmentQualityBonus,
  calculateKqHarvestGrams,
} from "@/lib/kanab-quest-market";
import { createKqCareState, observeKqCareStage, resolveKqCareStage, isKqCareReplacedCard, getKqCareProduct, getKqCareProblem, type KqCareState } from "./kanab-quest-care";

export const KQ_STAGES = ["Germination", "Enracinement", "Croissance", "Floraison", "Récolte", "Séchage & affinage"] as const;

export type KqStage = (typeof KQ_STAGES)[number];
/** Preserve archived stage identifiers while moving long curing after the jury. */
export function getKqStageDisplayName(stage: string): string {
  return stage === "Séchage & affinage" ? "Séchage" : stage;
}
export type KqTiming = "passive" | "before-roll" | "after-roll";
export type KqCardCategory = "substrate" | "pbi" | "equipment" | "know-how" | "luck";
export type KqSupportEffect = "hygrometer-balance" | "water-rescue" | "patient-curing" | "leaf-thinning" | "pbi-neutral-strong" | "pbi-mite-shield" | "reroll-neutral" | "pbi-success" | "pbi-strong-success" | "pbi-success-xp" | "cancel-danger" | "reveal-pest" | "reroll-two-low" | "neutral-to-success" | "four-keep-three" | "three-to-success"
  | "thermal-check" | "pest-monitor" | "double-danger-shield" | "moisture-calibration"
  | "harvest-four-quality" | "harvest-cool" | "danger-to-neutral" | "clean-cut"
  | "compliance-clearance" | "illegal-power" | "bill-relief" | "theft-guard"
  | "shade-screen" | "living-soil-buffer" | "starter-stability"
  | "hydroponic-control" | "aeroponic-precision" | "timer-reset"
  | "hygiene-buffer" | "cross-diagnosis" | "pbi-thrips-relief"
  | "gentle-recovery" | "humidity-balance" | "expert-recovery"
  | "emergency-adjustment" | "harvest-team" | "controlled-drying";
export type KqSituationTag = "roots" | "water" | "climate" | "pest" | "flower" | "harvest" | "drying" | "energy" | "compliance" | "security" | "light" | "hygiene";
export type KqPest = "aphids" | "mites" | "thrips";
export type KqBuddieEffect = "none" | "starting-xp-1" | "starting-xp-2" | "starting-xp-3" | "starting-xp-4";
export const KQ_HAND_SIZE = 10;
export const KQ_HERITAGE_RESERVE_SIZE = 3;
const KQ_EFFECT_NOTICE_LIMIT = 12;

function appendKqEffectNotice(notices: string[] | undefined, notice: string) {
  return [...(notices ?? []), notice].slice(-KQ_EFFECT_NOTICE_LIMIT);
}

export function getKqEffectNoticeKind(notice: string): "applied" | "missed" {
  return /aucun dé|non déclench|effet non déclench/i.test(notice) ? "missed" : "applied";
}

export const KQ_COLLECTIONS = {
  buddies: { code: "KANAB_QUEST_2026", title: "Buddies", totalCards: 52 },
  support: { code: "BOTTE_DU_CHANVRIER_2026", title: "Botte du Chanvrier", totalCards: 30, alphaCards: 30 },
} as const;

export type KqBuddie = {
  code: string;
  name: string;
  cardNumber: number;
  rarity: "common" | "silver" | "gold" | "epic" | "legendary";
  ability: string;
  effect: KqBuddieEffect;
  advantageLevel: 0 | 1 | 2 | 3 | 4;
};

export type KqSupportCard = {
  code: string;
  name: string;
  category: KqCardCategory;
  rarity: "common" | "uncommon" | "rare" | "epic";
  xpCost: number;
  timing: KqTiming;
  description: string;
  tags: KqSituationTag[];
  /** Exact compatible operations. Absent for universal cards and archived rules. */
  situationCodes?: string[];
  targets?: KqPest[];
  effect: KqSupportEffect;
};

export type KqSituation = {
  code: string;
  stage: KqStage;
  name: string;
  story: string;
  difficulty: 1 | 2 | 3;
  tags: KqSituationTag[];
  pest?: KqPest;
  incident?: "electricity-bill" | "ddtm-inspection" | "crop-theft";
  successTrait: string;
  fragileTrait: string;
  failureTrait: string;
};

export type KqOutcome = "critical" | "success" | "fragile" | "failure";

export type KqSharedEquipmentRunProfile = { codes: string[]; levels: Record<string, number> };

export type KqEquipmentRunProfile = ReturnType<typeof summarizeKqEquipmentLoadout> & {
  codes: string[];
  levels?: Record<string, number>;
  /** Capacity frozen when the culture starts; historical runs have one unit. */
  productionUnits?: number;
  /** Effective tent profiles; historical runs can retain different models. */
  tents?: KqTentEquipmentProfile[];
  /** Common processing machines frozen once, independently of the grow tents. */
  shared?: KqSharedEquipmentRunProfile;
  /** Tent ownership is explicit; installation scope preserves historical shared runs. */
  scope?: "installation" | "tent" | "building";
};

/** Position immediately before validation, after all cards and Heritage actions.
 * This is not a stock receipt: real account copies are intentionally unknown. */
export type KqStageDecision = {
  version: 1 | 2;
  care?: KqCareState;
  warehouseSecurity?: KqWarehouseSecurityDecision;
  xp: number;
  quality: number;
  pressure: number;
  handCodes: string[];
  usedCards: string[];
  playedThisStage: string[];
  preparationPlayed: boolean;
  reactionPlayed: boolean;
  revealedPest: KqPest | null;
  cancelledDangers: number;
  rollNonce: number;
  bonusDie: number | null;
  heritageUsed: boolean;
  heritageArmed: boolean;
  powerOutage: boolean;
  harvestLossPercent: number;
};

export type KqGameState = {
  /** Table only. Absent on existing attempts, which retain legacy scoring. */
  competitionScoringVersion?: 2;
  harvestMassReceipt?: KqHarvestMassReceipt;
  harvestMassReceiptPending?: 1;
  incidentVersion?: 1;
  /** Private authoritative state; strip before returning this run to a player. */
  incidentSimulation?: import("./kanab-quest-incidents").KqIncidentState;
  incidentView?: import("./kanab-quest-incident-run").KqIncidentView;
  incidentHarvestQualityBase?: number;
  cultureCycle?: import("./kanab-quest-culture-cycle").KqCultureCycle;
  warehouse?: KqWarehouseRunSnapshot;
  /** Frozen by the server at sowing. Scoped to this zone; absent on legacy runs. */
  bedReleasedForDrying?: true;
  plantCare?: KqPlantCare;
  plantReceipt?: KqPlantReceipt;
  roomHarvestReceipt?: { version:1; zoneId:string; potentialGrams:number; missingQualityPoints:number; missingLightingPercent?:number };
  livingBedFlowerProfile?: import("./kq-bed-flower-profile").KqBedFlowerProfile;
  livingBedMulch?: { zoneId: string; until: string; slow: number };
  livingBedRootStress?: { zoneId: string; lossPercent: number };
  warehousePreparations?: KqWarehouseRunPreparations;
  rulesVersion?: 2 | 3;
  /** Absent on existing cultures, which keep their original harvest scale. */
  harvestTierVersion?: 2;
  care?: KqCareState;
  /** Recorded once at culture start; later changes apply to the next culture. */
  domiciliation?: KqDomiciliation;
  energy?: KqEnergyQuote;
  seed: number;
  challengeDayKey?: string;
  startedAt?: string;
  completedAt?: string;
  /** A terminal loss; completed cultures saved before this rule stay unchanged. */
  cultureDead?: boolean;
  farmObservationVersion?: 1;
  /** Server grants one rescue to the account's first official culture only. */
  firstCultureRescue?: boolean;
  varietyCode: string;
  varietyName: string;
  /** Explicitly frozen for new shared campaigns; absent on historical cultures. */
  cultivationProfile?: KqBuddieCultivationProfile;
  campaign?: KqCampaign;
  deckCodes: string[];
  handCodes?: string[];
  heritageReserveCodes?: string[];
  handRedrawsUsed?: number;
  heritageCode?: string;
  heritageName?: string;
  heritageTiming?: KqHeritageTiming;
  heritageEffect?: KqHeritageEffect;
  heritageProducerName?: string;
  heritageImageUrl?: string;
  heritageUsed?: boolean;
  heritageArmed?: boolean;
  collectionCodes: string[];
  situationCodes: string[];
  stageIndex: number;
  phase: "prepare" | "rolled" | "resolved" | "complete";
  xp: number;
  quality: number;
  equipment?: KqEquipmentRunProfile;
  equipmentQualityBonus?: number;
  harvestGrams?: number;
  powerOutage?: boolean;
  harvestLossPercent?: number;
  dice: [number, number, number] | null;
  bonusDie?: number | null;
  effectNotices?: string[];
  rollNonce: number;
  pressure: number;
  cancelledDangers: number;
  preparationPlayed: boolean;
  reactionPlayed: boolean;
  revealedPest: KqPest | null;
  playedThisStage: string[];
  usedCards: string[];
  traits: string[];
  combos: string[];
  lastOutcome: KqOutcome | null;
  history: Array<{
    stage: KqStage;
    situation: string;
    dice: [number, number, number] | null;
    observation?: import("./kq-farm-stage-assessment").KqFarmStageAssessment;
    total: number;
    target: number;
    outcome: KqOutcome;
    trait: string;
    expired?: true;
    dangers?: number;
    sparks?: number;
    pressureAfter?: number;
    combos?: string[];
    qualityDelta?: number;
    xpGain?: number;
    harvestLossPercent?: number;
    /** Local incident deltas; only building-scope cultures use this journal. */
    buildingHarvestLosses?: Record<string, number>;
    /** A failed stage excluded from the death counter; its result stays unchanged. */
    rescued?: boolean;
    /** Optional for cultures saved before explanatory recaps were introduced. */
    decision?: KqStageDecision;
  }>;
};

/** Incident losses are derived from the frozen journal, never from a second counter. */
export function getKqBuildingHarvestLosses(state: Pick<KqGameState, "equipment" | "history">): Record<string, number> {
  const losses: Record<string, number> = {};
  for (const tent of state.equipment?.tents ?? []) losses[getKqEquipmentBuildingNumber(tent.tentNumber)] = 0;
  for (const entry of state.history) for (const building of Object.keys(losses)) {
    losses[building] = Math.min(80, losses[building] + (entry.buildingHarvestLosses?.[building] ?? 0));
  }
  return losses;
}

/** Informational average weighted by the number of tents; harvest uses each local loss. */
export function getKqBuildingLossAverage(state: Pick<KqGameState, "equipment">, losses: Record<string, number>): number {
  const tents = state.equipment?.tents ?? [];
  return tents.length ? Math.round(tents.reduce((sum, tent) => sum + (losses[getKqEquipmentBuildingNumber(tent.tentNumber)] ?? 0), 0) / tents.length * 100) / 100 : 0;
}

export function getKqBuildingIncidentLosses(state: KqGameState, situation: KqSituation, outcome: KqOutcome): Record<string, number> {
  const globalTheftShield = state.playedThisStage.some(code => KQ_CARDS.find(card => card.code === code)?.effect === "theft-guard")
    || getKqStateHeritage(state)?.effect === "harvest-theft-shield";
  return Object.fromEntries((state.equipment?.tents ?? []).filter(tent => (tent.tentNumber - 1) % 4 === 0).map(tent => {
    const unlocks = summarizeKqEquipmentLoadout(tent.codes, tent.levels).unlocks;
    const loss = situation.incident === "crop-theft" && !globalTheftShield && !unlocks.includes("theft-protection")
      ? outcome === "failure" ? 35 : outcome === "fragile" ? 15 : 0
      : situation.incident === "electricity-bill" && !unlocks.includes("power-backup") && (outcome === "failure" || outcome === "fragile") ? 10 : 0;
    return [getKqEquipmentBuildingNumber(tent.tentNumber), loss];
  }));
}

export function getKqStateHeritage(state: Pick<KqGameState,
  "heritageCode" | "heritageName" | "heritageTiming" | "heritageEffect" | "heritageProducerName" | "heritageImageUrl"
>) {
  return resolveKqHeritageCard(state);
}

const KQ_BUDDIE_NAMES = [
  "L’Arbre Mère - Toutes Variétés", "Charlotte’s Web", "Cannatonic", "Harlequin", "ACDC",
  "Sour Space Candy", "Hawaiian Haze", "Lifter", "Elektra", "Suver Haze", "Cherry Wine",
  "Ringo’s Gift", "Remedy", "Sour Tsunami", "Harle-Tsu", "Stephen Hawking Kush", "Pennywise",
  "Sweet and Sour Widow", "Special Sauce", "Strawberry CBD", "Amnesia Haze CBD",
  "White Widow CBD", "Skywalker OG CBD", "Bubba Kush CBD", "OG Kush CBD", "Gelato CBD",
  "Gorilla Glue CBD", "Blue Dream CBD", "Pineapple Express CBD", "Lemon Haze CBD",
  "Critical Mass CBD", "Super Lemon Haze CBD", "Skunk CBD", "Afghan CBD", "Cheese CBD",
  "Mango Haze CBD", "Dinamed CBD", "Baox", "Berry Blossom", "The Wife", "Therapy CBD",
  "Dancehall", "Frank’s Gift", "Valentine X", "Carmagnola", "Cherry Abacus", "Magic Bullet",
  "Otto II", "Swiss Dream CBD", "CB Dream", "CBD Kush", "Diesel CBD",
] as const;

const KQ_BUDDIE_ABILITIES: Record<KqBuddieEffect, string> = {
  none: "Buddie commun : aucun avantage de jeu.",
  "starting-xp-1": "Avantage Argent I : +1 XP au départ de la culture.",
  "starting-xp-2": "Avantage Or II : +2 XP au départ de la culture.",
  "starting-xp-3": "Avantage Épique III : +3 XP au départ de la culture.",
  "starting-xp-4": "Avantage Légendaire IV : +4 XP au départ de la culture.",
};

export const KQ_BUDDIES: KqBuddie[] = KQ_BUDDIE_NAMES.map((name, index) => {
  const cardNumber = index + 1;
  const rarity: KqBuddie["rarity"] = cardNumber === 1
    ? "legendary"
    : cardNumber <= 4
      ? "epic"
      : cardNumber <= 9
        ? "gold"
        : cardNumber <= 19
          ? "silver"
          : "common";
  const advantageLevel: KqBuddie["advantageLevel"] = rarity === "legendary" ? 4
    : rarity === "epic" ? 3
      : rarity === "gold" ? 2
        : rarity === "silver" ? 1
          : 0;
  const effect: KqBuddieEffect = advantageLevel === 0 ? "none" : `starting-xp-${advantageLevel}` as KqBuddieEffect;
  return {
    code: `HH2026-${String(cardNumber).padStart(3, "0")}`,
    name,
    cardNumber,
    rarity,
    ability: KQ_BUDDIE_ABILITIES[effect],
    effect,
    advantageLevel,
  };
});

const KQ_CARD_CATALOG: KqSupportCard[] = [
  { code: "BOTTE-001", name: "Terreau horticole", category: "substrate", rarity: "common", xpCost: 0, timing: "passive", description: "Sur Racines ou Eau, si aucun dé ne réussit, transforme le meilleur dé neutre en 4.", tags: ["roots", "water"], effect: "starter-stability" },
  { code: "BOTTE-002", name: "Chrysope affamée", category: "pbi", rarity: "uncommon", xpCost: 2, timing: "after-roll", description: "Un dé faible (1, 2 ou 3) devient 4. Cible : pucerons ou thrips identifiés.", tags: ["pest"], targets: ["aphids", "thrips"], effect: "pbi-success" },
  { code: "BOTTE-003", name: "Brassage ajusté", category: "equipment", rarity: "common", xpCost: 1, timing: "before-roll", description: "Adapte la circulation d’air et protège contre un Danger (1). Le dé ne devient pas une réussite.", tags: ["climate", "drying"], effect: "cancel-danger" },
  { code: "BOTTE-004", name: "Loupe d’inspection", category: "equipment", rarity: "common", xpCost: 1, timing: "before-roll", description: "Identifie le ravageur, ouvre la réserve PBI et protège contre un Danger (1).", tags: ["pest"], effect: "reveal-pest" },
  { code: "BOTTE-005", name: "Arrosage mesuré", category: "know-how", rarity: "common", xpCost: 1, timing: "before-roll", description: "Relance un dé neutre (2 ou 3). Le nouveau résultat est conservé.", tags: ["water", "roots"], effect: "reroll-neutral" },
  { code: "BOTTE-006", name: "Deuxième chance", category: "luck", rarity: "rare", xpCost: 2, timing: "after-roll", description: "Relance les deux dés les plus faibles. Les nouveaux résultats sont conservés.", tags: [], effect: "reroll-two-low" },
  { code: "BOTTE-007", name: "Hydroponie recirculante", category: "substrate", rarity: "uncommon", xpCost: 0, timing: "passive", description: "Sur Eau ou Floraison, relance un dé neutre et garde la meilleure face ; une coupure arrête les pompes.", tags: ["water", "flower"], effect: "hydroponic-control" },
  { code: "BOTTE-008", name: "Aéroponie haute pression", category: "substrate", rarity: "rare", xpCost: 0, timing: "passive", description: "Sur Racines, Eau ou Climat, transforme un dé neutre en 5 ; une coupure transforme les deux meilleurs dés en Dangers.", tags: ["roots", "water", "climate"], effect: "aeroponic-precision" },
  { code: "BOTTE-009", name: "Sol vivant", category: "substrate", rarity: "rare", xpCost: 0, timing: "passive", description: "Sur Racines ou Ravageur, la vie du sol amortit le premier Danger en résultat neutre.", tags: ["roots", "pest"], effect: "living-soil-buffer" },
  { code: "BOTTE-010", name: "Coccinelle à sept points", category: "pbi", rarity: "rare", xpCost: 3, timing: "after-roll", description: "Un dé faible devient 6 : une réussite et +1 XP au verdict. Cible : pucerons identifiés.", tags: ["pest"], targets: ["aphids"], effect: "pbi-strong-success" },
  { code: "BOTTE-011", name: "Amblyseius swirskii", category: "pbi", rarity: "uncommon", xpCost: 1, timing: "after-roll", description: "Un dé neutre (2 ou 3) devient 5. Cible : thrips identifiés.", tags: ["pest"], targets: ["thrips"], effect: "pbi-neutral-strong" },
  { code: "BOTTE-012", name: "Aphidius colemani", category: "pbi", rarity: "uncommon", xpCost: 2, timing: "after-roll", description: "Un dé faible devient 4. +1 XP si l’étape réussit. Cible : pucerons identifiés.", tags: ["pest"], targets: ["aphids"], effect: "pbi-success-xp" },
  { code: "BOTTE-013", name: "Voile d’ombrage", category: "equipment", rarity: "common", xpCost: 1, timing: "before-roll", description: "Un Danger (1) devient neutre (3). +1 Pression dès que la carte est jouée.", tags: ["light", "climate"], effect: "shade-screen" },
  { code: "BOTTE-014", name: "Hygromètre vintage", category: "equipment", rarity: "uncommon", xpCost: 2, timing: "before-roll", description: "Ajuste les conditions à partir de la mesure : −1 Pression immédiatement. Au lancer, un 3 devient 4.", tags: ["water", "climate", "drying"], effect: "hygrometer-balance" },
  { code: "BOTTE-015", name: "Palissage doux", category: "know-how", rarity: "uncommon", xpCost: 2, timing: "before-roll", description: "Au lancer, un dé neutre (2 ou 3) devient une réussite (4).", tags: ["flower"], effect: "neutral-to-success" },
  { code: "BOTTE-016", name: "Séchage patient", category: "know-how", rarity: "rare", xpCost: 2, timing: "before-roll", description: "−1 Pression immédiatement. +1 Qualité si l’étape réussit.", tags: ["drying"], effect: "patient-curing" },
  { code: "BOTTE-017", name: "Main verte", category: "luck", rarity: "common", xpCost: 2, timing: "before-roll", description: "Lance 4 dés et garde les 3 meilleurs.", tags: [], effect: "four-keep-three" },
  { code: "BOTTE-018", name: "Thermomètre infrarouge", category: "equipment", rarity: "uncommon", xpCost: 2, timing: "after-roll", description: "Corrige un écart thermique : relance le dé le plus faible. Récupère 1 XP si sa valeur augmente.", tags: ["climate", "light"], effect: "thermal-check" },
  { code: "BOTTE-019", name: "Minuteur recalé", category: "equipment", rarity: "common", xpCost: 1, timing: "after-roll", description: "Corrige un seul dé : un 1 devient 2 ; sans 1, un 2 devient 4.", tags: ["light", "energy"], effect: "timer-reset" },
  { code: "BOTTE-020", name: "Nettoyage du placard", category: "know-how", rarity: "uncommon", xpCost: 2, timing: "before-roll", description: "Au lancer, un 1 devient 3 et retire 1 Pression. Sans 1, aucun effet.", tags: ["pest", "hygiene"], effect: "hygiene-buffer" },
  { code: "BOTTE-021", name: "Diagnostic croisé", category: "know-how", rarity: "rare", xpCost: 2, timing: "after-roll", description: "Avec exactement 2 réussites, le dernier dé neutre devient 6 : réussite critique et +1 XP au verdict.", tags: [], effect: "cross-diagnosis" },
  { code: "BOTTE-022", name: "Phytoseiulus persimilis", category: "pbi", rarity: "rare", xpCost: 3, timing: "after-roll", description: "Un Danger (1) devient 4. Protège contre un autre Danger. Cible : acariens identifiés.", tags: ["pest"], targets: ["mites"], effect: "pbi-mite-shield" },
  { code: "BOTTE-023", name: "Orius laevigatus", category: "pbi", rarity: "uncommon", xpCost: 2, timing: "after-roll", description: "Un dé faible devient 4 et retire 1 Pression. Cible : thrips identifiés.", tags: ["pest"], targets: ["thrips"], effect: "pbi-thrips-relief" },
  { code: "BOTTE-024", name: "Réserve d’eau de secours", category: "equipment", rarity: "common", xpCost: 1, timing: "after-roll", description: "Un Danger (1) devient une réussite (4). Ajoute 1 Pression.", tags: ["water"], effect: "water-rescue" },
  { code: "BOTTE-025", name: "Plaque engluée de suivi", category: "equipment", rarity: "uncommon", xpCost: 1, timing: "before-roll", description: "Identifie le ravageur, ouvre la réserve PBI et rembourse son coût de 1 XP.", tags: ["pest"], effect: "pest-monitor" },
  { code: "BOTTE-026", name: "Extracteur bien réglé", category: "equipment", rarity: "uncommon", xpCost: 2, timing: "before-roll", description: "Protège contre 2 Dangers (1). Les dés ne deviennent pas des réussites.", tags: ["climate", "drying"], effect: "double-danger-shield" },
  { code: "BOTTE-027", name: "Papiers en règle", category: "equipment", rarity: "rare", xpCost: 3, timing: "before-roll", description: "Les 3 dés deviennent 4 : réussite critique garantie au contrôle DDTM.", tags: ["compliance"], effect: "compliance-clearance" },
  { code: "BOTTE-028", name: "Branchement illégal", category: "luck", rarity: "uncommon", xpCost: 1, timing: "after-roll", description: "Sur une surcharge non maîtrisée, les 2 dés les plus faibles deviennent 4. +2 Pression.", tags: ["energy"], effect: "illegal-power" },
  { code: "BOTTE-029", name: "Effeuillage mesuré", category: "know-how", rarity: "common", xpCost: 1, timing: "before-roll", description: "Relance un dé neutre (2 ou 3) en gardant la meilleure valeur. +1 Pression immédiate.", tags: ["flower", "climate"], effect: "leaf-thinning" },
  { code: "BOTTE-030", name: "Sonde d’humidité", category: "equipment", rarity: "rare", xpCost: 2, timing: "after-roll", description: "Ajuste le séchage après la mesure : un 3 devient 5 ; sans 3, un 2 devient 4. Une seule correction.", tags: ["drying"], effect: "moisture-calibration" },
  { code: "BOTTE-031", name: "Charge répartie", category: "know-how", rarity: "common", xpCost: 1, timing: "before-roll", description: "Face à la surcharge, réduit de 1 le nombre de réussites demandé, avec un minimum de 1.", tags: ["energy"], effect: "bill-relief" },
  { code: "BOTTE-032", name: "Loupe à trichomes", category: "equipment", rarity: "rare", xpCost: 2, timing: "before-roll", description: "Lance 4 dés, garde les 3 meilleurs. +1 Qualité si l’étape réussit.", tags: ["harvest"], effect: "harvest-four-quality" },
  { code: "BOTTE-033", name: "Récolte au frais", category: "know-how", rarity: "common", xpCost: 1, timing: "before-roll", description: "Protège contre un Danger (1). −1 Pression si cette protection sert.", tags: ["harvest", "climate"], effect: "harvest-cool" },
  { code: "BOTTE-034", name: "Gros molosse", category: "equipment", rarity: "rare", xpCost: 2, timing: "before-roll", description: "Aucune perte de récolte lors du vol, même si les dés échouent.", tags: ["security"], effect: "theft-guard" },
  { code: "BOTTE-035", name: "Tri et isolement", category: "know-how", rarity: "uncommon", xpCost: 2, timing: "after-roll", description: "Un Danger (1) devient neutre (3). Contient le risque sans réparer les dégâts déjà subis.", tags: ["harvest", "drying", "hygiene", "flower"], effect: "danger-to-neutral" },
  { code: "BOTTE-036", name: "Sécateur propre", category: "equipment", rarity: "common", xpCost: 1, timing: "before-roll", description: "Protège contre un Danger (1). +1 XP si l’étape réussit.", tags: ["harvest", "hygiene"], effect: "clean-cut" },
  { code: "BOTTE-037", name: "Reprise délicate", category: "know-how", rarity: "common", xpCost: 1, timing: "after-roll", description: "Accompagne la reprise : un dé neutre (2 ou 3) devient une réussite (4).", tags: ["roots"], effect: "gentle-recovery" },
  { code: "BOTTE-038", name: "Humidité rééquilibrée", category: "know-how", rarity: "common", xpCost: 1, timing: "before-roll", description: "−1 Pression immédiatement et protège contre un Danger (1). Le dé ne devient pas une réussite.", tags: ["water", "climate", "drying"], effect: "humidity-balance" },
  { code: "BOTTE-039", name: "Reprise experte", category: "know-how", rarity: "epic", xpCost: 4, timing: "after-roll", description: "Les deux dés faibles les plus bas deviennent 4. Protège contre le Danger restant.", tags: ["roots", "water"], effect: "expert-recovery" },
  { code: "BOTTE-040", name: "Réglage d’urgence", category: "know-how", rarity: "epic", xpCost: 3, timing: "after-roll", description: "Les deux dés faibles les plus bas deviennent 4. La Pression retombe à zéro.", tags: ["climate", "light", "energy"], effect: "emergency-adjustment" },
  { code: "BOTTE-041", name: "Équipe de récolte", category: "know-how", rarity: "epic", xpCost: 3, timing: "after-roll", description: "Le dé faible le plus bas devient 6, puis un autre dé faible devient 4. +1 Qualité si l’étape réussit.", tags: ["harvest", "hygiene"], effect: "harvest-team" },
  { code: "BOTTE-042", name: "Séchage sous contrôle", category: "know-how", rarity: "epic", xpCost: 4, timing: "after-roll", description: "Tous les dés faibles deviennent 4. Les réussites et les Étincelles déjà obtenues sont conservées.", tags: ["drying"], effect: "controlled-drying" },
];

const situationCodes = (...numbers: number[]) => numbers.map(number => `SIT-${String(number).padStart(3, "0")}`);
const KQ_CARD_SITUATIONS: Readonly<Record<string, string[]>> = {
  "BOTTE-003": situationCodes(4, 6, 10, 22, 32, 34, 45),
  "BOTTE-005": situationCodes(1, 8, 16, 20, 42),
  "BOTTE-013": situationCodes(4, 31, 45),
  "BOTTE-014": situationCodes(6, 12, 17, 18, 20, 22, 28, 29, 30, 38),
  "BOTTE-015": situationCodes(9, 10, 23, 43),
  "BOTTE-016": situationCodes(6, 12, 28, 29, 30),
  "BOTTE-018": situationCodes(4, 7, 26, 45),
  "BOTTE-019": situationCodes(33),
  "BOTTE-020": situationCodes(3, 13, 14, 34, 36, 37, 40, 47, 50),
  "BOTTE-024": situationCodes(1, 8, 16, 42),
  "BOTTE-026": situationCodes(4, 6, 10, 22, 34, 45),
  "BOTTE-027": situationCodes(24),
  "BOTTE-028": situationCodes(21),
  "BOTTE-029": situationCodes(9, 10, 22),
  "BOTTE-030": situationCodes(6, 12, 28, 29, 30, 38),
  "BOTTE-031": situationCodes(21),
  "BOTTE-032": situationCodes(5, 11, 25),
  "BOTTE-033": situationCodes(26),
  "BOTTE-034": situationCodes(27),
  "BOTTE-035": situationCodes(11, 25, 29, 36, 37, 40, 46, 48, 50),
  "BOTTE-036": situationCodes(5, 11, 25, 26, 36, 37, 40, 47),
  "BOTTE-037": situationCodes(1, 2, 15, 19, 41),
  "BOTTE-038": situationCodes(6, 12, 17, 18, 20, 22, 28, 29, 30, 38, 49),
  "BOTTE-039": situationCodes(1, 2, 8, 15, 16, 17, 18, 19, 20, 41, 42, 44),
  "BOTTE-040": situationCodes(4, 7, 9, 10, 21, 22, 26, 28, 31, 32, 33, 34, 35, 39, 45),
  "BOTTE-041": situationCodes(5, 11, 25, 26, 37, 47, 48),
  "BOTTE-042": situationCodes(6, 12, 28, 29, 30, 38, 49, 50),
};

/** Tags describe families; only this predicate determines actual compatibility. */
export function doesKqCardMatchSituation(card: KqSupportCard, situation: KqSituation) {
  return card.situationCodes ? card.situationCodes.includes(situation.code)
    : card.tags.length === 0 || card.tags.some(tag => situation.tags.includes(tag));
}

// Retired definitions remain readable for historical receipts and saved runs.
export const KQ_RETIRED_SUBSTRATE_CODES = ["BOTTE-001", "BOTTE-007", "BOTTE-008", "BOTTE-009"] as const;
export const isKqRetiredSubstrate = (code: string) => KQ_RETIRED_SUBSTRATE_CODES.some((retired) => retired === code);
export const KQ_RETIRED_CARDS = KQ_CARD_CATALOG.filter((card) => isKqRetiredSubstrate(card.code));
export const KQ_CARDS = KQ_CARD_CATALOG.filter((card) => !isKqRetiredSubstrate(card.code))
  .map(card => KQ_CARD_SITUATIONS[card.code] ? { ...card, situationCodes: KQ_CARD_SITUATIONS[card.code] } : card);
export const KQ_ACTIVE_CARDS = KQ_CARDS.filter(card => !isKqCareReplacedCard(card.code));
export const KQ_LIVING_SOIL = {
  code: "living-soil", name: "Sol vivant", technique: "Culture indoor sur sol vivant",
  mastery: "Base commune", electricity: "Éclairage et ventilation",
  description: "Toutes les cultures démarrent sur sol vivant, sans carte à installer ni à consommer.",
};

const KQ_CARD_LIMITS: Readonly<Record<string, string>> = {
  "BOTTE-002": "Ravageur identifié obligatoire. Ne sert pas contre les acariens.",
  "BOTTE-003": "Sans Danger au lancer, la protection est perdue.",
  "BOTTE-004": "Ne corrige aucun dé faible ; les PBI se jouent ensuite en réaction.",
  "BOTTE-005": "La relance peut donner un Danger (1).",
  "BOTTE-006": "Une bonne face peut aussi être relancée et devenir moins bonne.",
  "BOTTE-010": "Coûte 3 XP et ne cible que les pucerons.",
  "BOTTE-011": "Ne corrige pas les Dangers (1) et ne cible que les thrips.",
  "BOTTE-012": "Le remboursement exige une réussite de l’étape.",
  "BOTTE-013": "Ajoute 1 Pression même si aucun Danger ne sort.",
  "BOTTE-014": "Sans 3, aucun dé ne change ; la baisse de Pression reste acquise.",
  "BOTTE-015": "Sans dé neutre, aucun effet.",
  "BOTTE-016": "Ne corrige pas les dés ; le bonus Qualité exige une réussite.",
  "BOTTE-017": "Coûte 2 XP sans garantir la réussite.",
  "BOTTE-018": "La relance peut être moins bonne. Aucun remboursement en cas d’égalité.",
  "BOTTE-019": "Ne corrige pas les 3. Un Danger devient seulement neutre.",
  "BOTTE-020": "Coûte 2 XP ; sans Danger, aucune baisse de Pression.",
  "BOTTE-021": "Exige 2 réussites et un 2 ou un 3. Impossible de sauver un mauvais lancer.",
  "BOTTE-022": "Exige un Danger et des acariens identifiés. Coûte 3 XP.",
  "BOTTE-023": "Ne cible que les thrips identifiés.",
  "BOTTE-024": "Ajoute 1 Pression ; à 3 Pression, le seuil de réussite augmente.",
  "BOTTE-025": "Exige 1 XP disponible. Aucun dé corrigé ni Danger protégé.",
  "BOTTE-026": "Coûte 2 XP, même avec zéro ou un seul Danger.",
  "BOTTE-027": "Coûte 3 XP et ne sert qu’au contrôle DDTM.",
  "BOTTE-028": "Ajoute 2 Pression : la réussite reste soumise au nouveau seuil.",
  "BOTTE-029": "Ajoute 1 Pression même sans dé neutre.",
  "BOTTE-030": "Exige un dé neutre au Séchage. Ne corrige pas les Dangers.",
  "BOTTE-031": "Ne retire pas les Dangers et ne répond qu’à la surcharge au compteur.",
  "BOTTE-032": "Réservée à la Récolte. Le bonus Qualité exige une réussite.",
  "BOTTE-033": "Sans Danger protégé, aucune baisse de Pression.",
  "BOTTE-034": "Ne change ni les dés ni la qualité obtenue à cette étape.",
  "BOTTE-035": "Coûte 2 XP et ne crée aucune réussite.",
  "BOTTE-036": "Le remboursement exige une réussite de l’étape.",
  "BOTTE-037": "Exige un 2 ou un 3. Ne corrige pas les Dangers ni toutes les causes d’une mauvaise reprise.",
  "BOTTE-038": "Sans Danger, seule la baisse de Pression sert. Ne crée aucune réussite.",
  "BOTTE-039": "Une seule épique par culture. Coûte 4 XP ; deux réussites ne suffisent pas toujours à un seuil de 3.",
  "BOTTE-040": "Une seule épique par culture. Un Danger restant peut encore empêcher la réussite.",
  "BOTTE-041": "Une seule épique par culture. Le bonus Qualité exige une réussite ; les dégâts antérieurs restent acquis.",
  "BOTTE-042": "Une seule épique par culture. Coûte 4 XP. Ne raccourcit pas l’affinage et ne restaure pas les pertes passées.",
};

export function getKqCardTradeoff(card: KqSupportCard) {
  const limit = KQ_CARD_LIMITS[card.code];
  if (limit) return { benefit: card.description, risk: limit };
  if (card.effect === "living-soil-buffer") return { benefit: "La biologie du Sol vivant amortit automatiquement le premier Danger sur Racines ou Ravageur.", risk: "Le résultat devient seulement neutre et le système n'accélère pas les autres étapes." };
  if (card.effect === "starter-stability") return { benefit: "Garantit une réussite à partir d’un dé neutre quand les Racines n’en obtiennent aucune.", risk: "Ne se déclenche ni si une réussite est déjà présente, ni sur un lancer composé uniquement de Dangers." };
  if (card.effect === "hydroponic-control") return { benefit: "Relance un dé neutre sans jamais conserver un résultat inférieur sur Eau ou Floraison.", risk: "La circulation de la solution dépend de l'électricité." };
  if (card.effect === "aeroponic-precision") return { benefit: "Transforme automatiquement un dé neutre en réussite forte sur trois familles de Situations.", risk: "Une coupure de courant transforme les deux meilleurs dés en Dangers." };
  return { benefit: card.description, risk: "La copie est définitivement brûlée après utilisation." };
}

export function getKqCultureSystemSummary(_deckCodes: readonly string[]) {
  void _deckCodes; // Kept for callers handling archived runs.
  return KQ_LIVING_SOIL;
}

export const KQ_SITUATIONS: KqSituation[] = [
  { code: "SIT-001", stage: "Germination", name: "Départ hésitant", story: "La première pousse cherche son rythme.", difficulty: 1, tags: ["roots", "water"], successTrait: "Départ vigoureux", fragileTrait: "Départ prudent", failureTrait: "Germination lente" },
  { code: "SIT-007", stage: "Germination", name: "Nuit un peu fraîche", story: "La jeune pousse attend que les conditions deviennent plus accueillantes.", difficulty: 2, tags: ["climate", "roots"], successTrait: "Réveil énergique", fragileTrait: "Départ courageux", failureTrait: "Pousse frileuse" },
  { code: "SIT-002", stage: "Enracinement", name: "Substrat compact", story: "Les racines rencontrent une zone moins accueillante.", difficulty: 2, tags: ["roots"], successTrait: "Racines solides", fragileTrait: "Racines patientes", failureTrait: "Enracinement fragile" },
  { code: "SIT-008", stage: "Enracinement", name: "Réserve irrégulière", story: "Certaines zones du substrat sèchent plus vite que les autres.", difficulty: 2, tags: ["water", "roots"], successTrait: "Réserve équilibrée", fragileTrait: "Racines adaptables", failureTrait: "Racines assoiffées" },
  { code: "SIT-003", stage: "Croissance", name: "Traces sous les feuilles", story: "De petits visiteurs se sont installés, mais il faut encore les identifier.", difficulty: 2, tags: ["pest"], pest: "aphids", successTrait: "Feuillage protégé", fragileTrait: "Quelques marques", failureTrait: "Feuillage affaibli" },
  { code: "SIT-009", stage: "Croissance", name: "Poussée désordonnée", story: "La plante grandit vite, mais sa structure manque d’équilibre.", difficulty: 2, tags: ["climate", "flower"], successTrait: "Structure harmonieuse", fragileTrait: "Canopée sauvage", failureTrait: "Croissance déséquilibrée" },
  { code: "SIT-013", stage: "Croissance", name: "Feuillage ponctué", story: "De minuscules marques apparaissent ; la Loupe permettra d’identifier leur origine.", difficulty: 3, tags: ["pest"], pest: "mites", successTrait: "Acariens maîtrisés", fragileTrait: "Feuillage surveillé", failureTrait: "Pression d’acariens" },
  { code: "SIT-014", stage: "Croissance", name: "Reflets argentés", story: "Des stries claires apparaissent sur les jeunes feuilles ; une inspection révélera les visiteurs.", difficulty: 2, tags: ["pest"], pest: "thrips", successTrait: "Thrips maîtrisés", fragileTrait: "Marques contenues", failureTrait: "Jeunes feuilles marquées" },
  { code: "SIT-004", stage: "Floraison", name: "Coup de chaud", story: "La température grimpe au pire moment.", difficulty: 2, tags: ["climate", "flower"], successTrait: "Floraison expressive", fragileTrait: "Floraison résistante", failureTrait: "Arômes discrets" },
  { code: "SIT-010", stage: "Floraison", name: "Canopée trop dense", story: "Les fleurs se serrent et l’air circule moins facilement.", difficulty: 3, tags: ["flower", "climate"], successTrait: "Fleurs bien réparties", fragileTrait: "Floraison compacte", failureTrait: "Floraison étouffée" },
  { code: "SIT-005", stage: "Récolte", name: "Fenêtre idéale", story: "Il faut choisir le bon moment sans se précipiter.", difficulty: 2, tags: ["harvest"], successTrait: "Récolte précise", fragileTrait: "Récolte honnête", failureTrait: "Récolte précipitée" },
  { code: "SIT-011", stage: "Récolte", name: "Maturation inégale", story: "Toutes les fleurs ne semblent pas prêtes au même instant.", difficulty: 2, tags: ["harvest", "flower"], successTrait: "Tri méticuleux", fragileTrait: "Lot contrasté", failureTrait: "Tri approximatif" },
  { code: "SIT-006", stage: "Séchage & affinage", name: "Lot encore humide", story: "Le cœur du lot évolue moins vite que l’extérieur.", difficulty: 2, tags: ["drying", "climate"], successTrait: "Arômes préservés", fragileTrait: "Séchage acceptable", failureTrait: "Séchage irrégulier" },
  { code: "SIT-012", stage: "Séchage & affinage", name: "Séchage trop pressé", story: "L’extérieur du lot évolue rapidement et menace son équilibre.", difficulty: 3, tags: ["drying", "climate"], successTrait: "Séchage patient", fragileTrait: "Séchage rapide", failureTrait: "Arômes dissipés" },
  { code: "SIT-015", stage: "Germination", name: "Coque tenace", story: "La jeune pousse peine à se libérer complètement de son enveloppe.", difficulty: 2, tags: ["roots"], successTrait: "Émergence nette", fragileTrait: "Pousse volontaire", failureTrait: "Départ contraint" },
  { code: "SIT-016", stage: "Germination", name: "Surface trop sèche", story: "La couche supérieure perd son humidité plus vite que prévu.", difficulty: 2, tags: ["water", "roots"], successTrait: "Humidité régulière", fragileTrait: "Réveil tardif", failureTrait: "Levée irrégulière" },
  { code: "SIT-017", stage: "Germination", name: "Excès d’humidité", story: "Le jeune système racinaire manque d’air dans un milieu trop chargé en eau.", difficulty: 3, tags: ["water", "roots"], successTrait: "Départ bien aéré", fragileTrait: "Pousse sensible", failureTrait: "Racines engorgées" },
  { code: "SIT-018", stage: "Enracinement", name: "Pot qui retient l’eau", story: "L’eau s’évacue lentement et réduit l’air disponible autour des racines.", difficulty: 3, tags: ["water", "roots"], successTrait: "Drainage maîtrisé", fragileTrait: "Racines vigilantes", failureTrait: "Zone asphyxiée" },
  { code: "SIT-019", stage: "Enracinement", name: "Bord du pot colonisé", story: "Les racines atteignent rapidement les limites de leur espace.", difficulty: 2, tags: ["roots"], successTrait: "Chevelu dense", fragileTrait: "Racines contenues", failureTrait: "Croissance freinée" },
  { code: "SIT-020", stage: "Enracinement", name: "Arrosage trop rapproché", story: "Le substrat n’a pas eu le temps de retrouver son équilibre entre deux apports.", difficulty: 2, tags: ["water", "roots"], successTrait: "Cycle bien réglé", fragileTrait: "Rythme ajusté", failureTrait: "Racines paresseuses" },
  { code: "SIT-021", stage: "Croissance", name: "Surcharge au compteur", story: "L’installation électrique sature. Si les dés ne passent pas, une panne coupe le courant pour l’étape suivante. La facture du cycle sera calculée à la récolte.", difficulty: 2, tags: ["energy", "climate"], incident: "electricity-bill", successTrait: "Charge maîtrisée", fragileTrait: "Installation sous tension", failureTrait: "Courant coupé" },
  { code: "SIT-022", stage: "Floraison", name: "Air trop humide", story: "L’humidité reste haute au cœur des fleurs et demande une bonne circulation d’air.", difficulty: 3, tags: ["climate", "flower"], successTrait: "Fleurs bien aérées", fragileTrait: "Humidité contenue", failureTrait: "Floraison humide" },
  { code: "SIT-023", stage: "Floraison", name: "Branches chargées", story: "Le poids des fleurs met les branches les plus fines à l’épreuve.", difficulty: 2, tags: ["flower"], successTrait: "Charpente solide", fragileTrait: "Branches souples", failureTrait: "Port affaissé" },
  { code: "SIT-024", stage: "Floraison", name: "Contrôle DDTM", story: "Une contrôleuse demande les justificatifs pendant que Loïc tente de retrouver le bon classeur.", difficulty: 3, tags: ["compliance"], incident: "ddtm-inspection", successTrait: "Dossier irréprochable", fragileTrait: "Papiers éparpillés", failureTrait: "Contrôle défavorable" },
  { code: "SIT-025", stage: "Récolte", name: "Trichomes contrastés", story: "Les signes de maturité ne racontent pas exactement la même histoire partout.", difficulty: 3, tags: ["harvest", "flower"], successTrait: "Lecture précise", fragileTrait: "Choix prudent", failureTrait: "Maturité mal estimée" },
  { code: "SIT-026", stage: "Récolte", name: "Matinée trop chaude", story: "La température monte rapidement et menace la fraîcheur aromatique du lot.", difficulty: 2, tags: ["harvest", "climate"], successTrait: "Fraîcheur préservée", fragileTrait: "Récolte accélérée", failureTrait: "Arômes échauffés" },
  { code: "SIT-027", stage: "Récolte", name: "Renard à deux pattes", story: "Quelqu’un vient de repartir avec une caisse de la production. Sans protection, une partie du poids final disparaît.", difficulty: 3, tags: ["harvest", "security"], incident: "crop-theft", successTrait: "Voleur repoussé", fragileTrait: "Caisse entamée", failureTrait: "Production dérobée" },
  { code: "SIT-028", stage: "Séchage & affinage", name: "Air trop sec", story: "L’extérieur des fleurs sèche vite alors que leur cœur demande encore du temps.", difficulty: 3, tags: ["drying", "climate"], successTrait: "Séchage progressif", fragileTrait: "Surface sèche", failureTrait: "Fleurs cassantes" },
  { code: "SIT-029", stage: "Séchage & affinage", name: "Plateau de séchage surchargé", story: "Les fleurs sont trop serrées sur le plateau. Leur répartition demande une correction pour un séchage plus homogène.", difficulty: 2, tags: ["drying"], successTrait: "Séchage homogène", fragileTrait: "Lot surveillé", failureTrait: "Séchage inégal" },
  { code: "SIT-030", stage: "Séchage & affinage", name: "Parfum encore vert", story: "Les premières notes végétales dominent pendant le séchage. Préserver le lot demande de la patience ; l’affinage suivra le jury.", difficulty: 2, tags: ["drying"], successTrait: "Bouquet préservé", fragileTrait: "Profil jeune", failureTrait: "Notes végétales" },
  { code: "SIT-031", stage: "Germination", name: "Lampe trop agressive", story: "La jeune pousse reçoit une lumière trop intense. Un incident d’éclairage, pas forcément de chaleur.", difficulty: 2, tags: ["light", "climate"], successTrait: "Lumière adoucie", fragileTrait: "Pousse surveillée", failureTrait: "Départ stressé" },
  { code: "SIT-032", stage: "Enracinement", name: "Soufflerie de face", story: "Les jeunes feuilles encaissent un courant d’air permanent.", difficulty: 2, tags: ["climate"], successTrait: "Air bien réparti", fragileTrait: "Feuilles secouées", failureTrait: "Pousse malmenée" },
  { code: "SIT-033", stage: "Enracinement", name: "Horloge décalée", story: "Le minuteur ne suit plus le rythme prévu. L’installation demande une vérification.", difficulty: 2, tags: ["light", "energy"], successTrait: "Cycle régulier", fragileTrait: "Rythme retrouvé", failureTrait: "Éclairage irrégulier" },
  { code: "SIT-034", stage: "Croissance", name: "Extraction encrassée", story: "Le débit d’air baisse et la chaleur s’accumule dans le placard.", difficulty: 2, tags: ["climate", "hygiene"], successTrait: "Air renouvelé", fragileTrait: "Installation surveillée", failureTrait: "Chaleur accumulée" },
  { code: "SIT-035", stage: "Floraison", name: "Fuite de lumière", story: "Une lumière parasite perturbe la période de repos du placard.", difficulty: 2, tags: ["light"], successTrait: "Obscurité retrouvée", fragileTrait: "Repos perturbé", failureTrait: "Rythme instable" },
  { code: "SIT-036", stage: "Floraison", name: "Dépôt suspect sur les feuilles", story: "Un dépôt inhabituel fait craindre une maladie. Inspection et hygiène deviennent prioritaires.", difficulty: 3, tags: ["hygiene"], successTrait: "Foyer contenu", fragileTrait: "Feuillage sous surveillance", failureTrait: "Feuillage dégradé" },
  { code: "SIT-037", stage: "Récolte", name: "Fleur suspecte dans le lot", story: "Une fleur semble altérée. Le tri et la propreté passent avant la précipitation.", difficulty: 2, tags: ["harvest", "hygiene"], successTrait: "Tri rigoureux", fragileTrait: "Lot isolé", failureTrait: "Tri insuffisant" },
  { code: "SIT-038", stage: "Séchage & affinage", name: "Condensation au séchoir", story: "Des gouttelettes apparaissent sur une paroi du séchoir. Le lot et les conditions du local demandent une vérification.", difficulty: 2, tags: ["drying", "climate", "hygiene"], successTrait: "Lot contrôlé", fragileTrait: "Séchage surveillé", failureTrait: "Conservation fragile" },
  { code: "SIT-039", stage: "Germination", name: "Semis filant", story: "La tige s’allonge et se penche vers la lampe : la lumière manque au niveau des semis. Ce départ fragile demande une observation attentive.", difficulty: 2, tags: ["light", "roots"], successTrait: "Pousse mieux éclairée", fragileTrait: "Tige surveillée", failureTrait: "Semis étiolé" },
  { code: "SIT-040", stage: "Germination", name: "Fonte des semis", story: "Un semis s’effondre, le collet aminci et brun. Il ne repartira pas : l’enjeu est de protéger les pousses encore saines dans le plateau.", difficulty: 3, tags: ["hygiene", "roots"], successTrait: "Semis voisins protégés", fragileTrait: "Plateau sous surveillance", failureTrait: "Levée décimée" },
  { code: "SIT-041", stage: "Enracinement", name: "Motte bousculée", story: "Au rempotage, la motte s’est effritée et des radicelles ont été abîmées. La plante accuse le choc et sa reprise ralentit.", difficulty: 2, tags: ["roots"], successTrait: "Reprise assurée", fragileTrait: "Reprise prudente", failureTrait: "Choc de rempotage" },
  { code: "SIT-042", stage: "Enracinement", name: "Substrat qui repousse l’eau", story: "La motte trop sèche laisse l’eau filer le long du pot sans vraiment s’imbiber. La soucoupe se remplit, mais les racines restent au sec.", difficulty: 2, tags: ["water", "roots"], successTrait: "Motte réhumidifiée", fragileTrait: "Imbibition partielle", failureTrait: "Motte desséchée" },
  { code: "SIT-043", stage: "Croissance", name: "Attache trop serrée", story: "La tige a épaissi, mais son lien au tuteur n’a pas suivi. Une marque se creuse sous l’attache et fragilise la branche.", difficulty: 2, tags: ["flower"], successTrait: "Lien ajusté", fragileTrait: "Tige marquée", failureTrait: "Tige étranglée" },
  { code: "SIT-044", stage: "Croissance", name: "Dépôts de sels", story: "Une croûte blanchâtre apparaît sur le pot et certaines pointes brunissent. Une accumulation de sels est possible : les apports et l’eau demandent un contrôle.", difficulty: 3, tags: ["water", "roots"], successTrait: "Apports rééquilibrés", fragileTrait: "Accumulation surveillée", failureTrait: "Stress salin" },
  { code: "SIT-045", stage: "Floraison", name: "Sonde trompeuse", story: "La sonde près de l’arrivée d’air affiche une température rassurante. Au niveau des fleurs, une seconde mesure révèle une chaleur bien plus élevée.", difficulty: 2, tags: ["climate", "flower"], successTrait: "Mesure représentative", fragileTrait: "Climat réévalué", failureTrait: "Chaleur sous-estimée" },
  { code: "SIT-046", stage: "Floraison", name: "Pollen indésirable", story: "De petites fleurs mâles sont repérées dans le placard. Le pollen peut féconder les fleurs voisines et donner des graines dans un lot destiné aux fleurs.", difficulty: 3, tags: ["flower"], successTrait: "Risque de pollen contenu", fragileTrait: "Floraison à surveiller", failureTrait: "Graines dans le lot" },
  { code: "SIT-047", stage: "Récolte", name: "Ciseaux encrassés", story: "La résine et les débris collent aux lames. Les coupes deviennent moins nettes et l’outil sale menace la propreté du lot.", difficulty: 2, tags: ["harvest", "hygiene"], successTrait: "Coupes propres", fragileTrait: "Manucure ralentie", failureTrait: "Fleurs malmenées" },
  { code: "SIT-048", stage: "Récolte", name: "Étiquettes mélangées", story: "Deux étiquettes se sont détachées des bacs. Avant de constituer l’échantillon du labo, il faut retrouver quel lot correspond au carnet de culture.", difficulty: 2, tags: ["harvest", "compliance"], successTrait: "Lots identifiés", fragileTrait: "Traçabilité reconstituée", failureTrait: "Traçabilité incertaine" },
  { code: "SIT-049", stage: "Séchage & affinage", name: "Porte du séchoir mal fermée", story: "La porte ferme mal et laisse entrer un air différent de celui du séchoir. Retrouver une fermeture correcte aide à stabiliser l’humidité du lot.", difficulty: 2, tags: ["drying", "climate"], successTrait: "Séchoir stabilisé", fragileTrait: "Séchage surveillé", failureTrait: "Air instable au séchoir" },
  { code: "SIT-050", stage: "Séchage & affinage", name: "Poussière au séchoir", story: "Un dépôt s’est accumulé sur le filet et près des fleurs. Le lot exposé demande un contrôle ; nettoyer le local ne rend pas automatiquement les fleurs propres.", difficulty: 3, tags: ["drying", "hygiene"], successTrait: "Lot contrôlé et trié", fragileTrait: "Lot tenu à l’écart", failureTrait: "Lot souillé" },
];

const clampSeed = (seed: number) => Math.abs(Math.floor(seed)) % 100000;

function deterministicDie(seed: number, stageIndex: number, nonce: number, dieIndex: number) {
  const x = Math.sin(seed * 12.9898 + stageIndex * 78.233 + nonce * 39.425 + dieIndex * 11.137) * 43758.5453;
  return Math.floor((x - Math.floor(x)) * 6) + 1;
}

export function getKqSituation(state: Pick<KqGameState, "stageIndex">) {
  const code = "situationCodes" in state ? (state as Pick<KqGameState, "situationCodes">).situationCodes[state.stageIndex] : undefined;
  const situation = KQ_SITUATIONS.find((situation) => situation.code === code) ?? KQ_SITUATIONS.filter((situation) => situation.stage === KQ_STAGES[state.stageIndex])[0];
  return "rulesVersion" in state && state.rulesVersion === 3 && situation.pest
    ? { ...situation, story: "Des traces de ravageurs sont suivies dans le panneau Santé. Consulte les observations et les interventions actives avant de préparer cette opération." }
    : situation;
}

export type KqCultureSystemSituationStatus = {
  tone: "active" | "neutral" | "danger";
  label: string;
  detail: string;
};

export function getKqCultureSystemSituationStatus(
  state: Pick<KqGameState, "deckCodes" | "stageIndex" | "situationCodes" | "powerOutage">,
): KqCultureSystemSituationStatus {
  return state.powerOutage
    ? { tone: "danger", label: "Coupure en cours", detail: "L’éclairage et la ventilation sont arrêtés : le meilleur dé devient un Danger." }
    : { tone: "neutral", label: "Sol vivant", detail: KQ_LIVING_SOIL.description };
}

// A mixed seed avoids locking a stage when its pool size divides a multiplier.
function scenarioIndex(seed: number, salt: number, length: number) {
  let value = (Math.trunc(seed) ^ Math.imul(salt + 1, 0x9e3779b9)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
  value = Math.imul(value ^ (value >>> 15), 0x735a2d97);
  return ((value ^ (value >>> 15)) >>> 0) % length;
}

// History is flattened from newest culture to oldest. Only the most recent
// appearance matters: an old duplicate must not make a just-seen event eligible.
function leastRecentSituations(pool: KqSituation[], history: string[]) {
  const recency = (situation: KqSituation) => {
    const index = history.indexOf(situation.code);
    return index < 0 ? Infinity : index;
  };
  const oldest = Math.max(...pool.map(recency));
  return pool.filter(situation => recency(situation) === oldest);
}

export function buildKqScenarioPath(seed: number, recentSituationCodes: string[] = [], requiredTags: KqSituationTag[] = [], allowedPests: KqPest[] = [], domiciliation?: KqDomiciliation, timedCulture = false) {
  const stages = KQ_STAGES.map(stage => KQ_SITUATIONS.filter(situation => situation.stage === stage));
  const floralTransitionCodes = ["SIT-035", "SIT-046"];
  const pools = timedCulture ? [[...stages[0], ...stages[1]], stages[2],
    stages[3].filter(situation => floralTransitionCodes.includes(situation.code)),
    stages[3].filter(situation => !floralTransitionCodes.includes(situation.code)), stages[4], stages[5]] : stages;
  const path = pools.map((pool, stageIndex) => {
    if (domiciliation && KQ_STAGES[stageIndex] === "Récolte") {
      const theft = pool.find(situation => situation.incident === "crop-theft")!;
      // Theft remains an independent risk, including after a recent theft:
      // New retired-address cultures have the normal 1/N risk. Keep the old
      // 2/N home rule for deterministic historical replays and older servers.
      // Rotation applies only to the safe outcomes.
      const risk = domiciliation === "home" ? 2 : 1;
      if (scenarioIndex(seed, 71, pool.length) < risk) return theft.code;
      const safe = leastRecentSituations(pool.filter(situation => situation.incident !== "crop-theft"), recentSituationCodes);
      return safe[scenarioIndex(seed, stageIndex, safe.length)].code;
    }
    const candidates = leastRecentSituations(pool, recentSituationCodes);
    return candidates[scenarioIndex(seed, stageIndex, candidates.length)].code;
  });
  const tags = [...new Set(requiredTags)];
  if (tags.length === 0) return path;
  const maskOf = (situation: KqSituation) => tags.reduce((mask, tag, index) => (
    situation.tags.includes(tag) && (tag !== "pest" || allowedPests.length === 0 || Boolean(situation.pest && allowedPests.includes(situation.pest)))
      ? mask | (1 << index) : mask
  ), 0);
  const target = (1 << tags.length) - 1;
  if (path.reduce((mask, code) => mask | maskOf(KQ_SITUATIONS.find(situation => situation.code === code)!), 0) === target) return path;

  // Solve required tags together: replacing one stage must not silently erase
  // another mission's only compatible event. Prefer the fewest changes, then
  // the least recently encountered replacements; seeded ordering breaks ties.
  type Choice = { codes: string[]; changes: number; recency: number };
  let choices = new Map<number, Choice>([[0, { codes: [], changes: 0, recency: 0 }]]);
  pools.forEach((pool, stageIndex) => {
    const next = new Map<number, Choice>();
    // Ordinary missions cannot reroll the independent theft draw. A mission
    // explicitly requesting security is the intentional exception.
    const candidates = domiciliation && KQ_STAGES[stageIndex] === "Récolte" && !tags.includes("security")
      ? pool.filter(situation => (situation.incident === "crop-theft") === (KQ_SITUATIONS.find(item => item.code === path[stageIndex])?.incident === "crop-theft"))
      : pool;
    const offset = scenarioIndex(seed, stageIndex + KQ_STAGES.length, candidates.length);
    const ordered = [...candidates.slice(offset), ...candidates.slice(0, offset)];
    for (const [mask, choice] of choices) for (const situation of ordered) {
      const changed = situation.code !== path[stageIndex];
      const lastSeen = recentSituationCodes.indexOf(situation.code);
      const candidate = {
        codes: [...choice.codes, situation.code],
        changes: choice.changes + Number(changed),
        recency: choice.recency + (changed && lastSeen >= 0 ? recentSituationCodes.length - lastSeen : 0),
      };
      const combined = mask | maskOf(situation);
      const previous = next.get(combined);
      if (!previous || candidate.changes < previous.changes || (candidate.changes === previous.changes && candidate.recency < previous.recency)) next.set(combined, candidate);
    }
    choices = next;
  });
  // Incompatible requirements keep the ordinary path rather than pretending
  // that a partly satisfied set guarantees every requested mission.
  return choices.get(target)?.codes ?? path;
}

// Callers starting a current local culture pass domiciliation: "retired";
// a server start uses its advertised capability. Absence stays deterministic
// for older scenario replays and the prepared, fixed teaching scenarios.
export function startKqGame(
  seed = Date.now(),
  config: { careInvestigations?: boolean; cultivationProfile?: KqBuddieCultivationProfile; cultureCycle?: KqGameState["cultureCycle"]; warehouse?: KqWarehouseRunSnapshot; rulesVersion?: 2 | 3; domiciliation?: KqDomiciliation; varietyCode?: string; deckCodes?: string[]; collectionCodes?: string[]; recentSituationCodes?: string[]; challengeDayKey?: string; requiredSituationTags?: KqSituationTag[]; allowedPests?: KqPest[]; startingXp?: number; startedAt?: string; firstCultureRescue?: boolean; heritageCode?: string; heritageCard?: KqHeritageCard; equipmentCodes?: string[]; equipmentLevels?: Record<string, number>; energyMode?: KqEnergyMode; productionUnits?: number; equipmentTents?: KqTentEquipmentProfile[]; equipmentShared?: KqSharedEquipmentRunProfile; equipmentScope?: "installation" | "tent" | "building" } = {},
): KqGameState {
  if (config.warehouse && (!isKqWarehouseRunSnapshot(config.warehouse) || config.warehouse.activeAreaM2 <= 0)) {
    throw new Error("Aménage et active une zone de culture avant de lancer.");
  }
  const warehouse = config.warehouse ? structuredClone(config.warehouse) : undefined;
  // Old equipment remains readable on historical runs. A room never inherits tent bonuses.
  if (warehouse) config = { ...config, equipmentCodes: [], equipmentLevels: {}, equipmentTents: undefined,
    equipmentShared: undefined, equipmentScope: undefined, productionUnits: 1, energyMode: "balanced" };
  const rulesVersion = config.rulesVersion ?? 3;
  const buddie = KQ_BUDDIES.find((item) => item.code === config.varietyCode) ?? KQ_BUDDIES[0];
  if (config.cultivationProfile && (rulesVersion !== 3 || !isKqBuddieCultivationProfile(config.cultivationProfile)
    || config.cultivationProfile.buddieCode !== buddie.code)) throw new Error("Le profil de simulation ne correspond pas au Buddie.");
  const requestedDeck = config.deckCodes ?? (rulesVersion === 3 ? KQ_ACTIVE_CARDS : KQ_CARDS)
    .filter(card => card.category !== "substrate" && card.category !== "pbi").slice(0, KQ_HAND_SIZE).map((card) => card.code);
  const requestedCards = requestedDeck
    .map((code) => KQ_CARDS.find((card) => card.code === code))
    .filter((card): card is KqSupportCard => Boolean(card) && card?.category !== "pbi" && (rulesVersion === 2 || !isKqCareReplacedCard(card!.code)));
  const deckCodes = requestedCards.map((card) => card.code);
  const situationCodes = buildKqScenarioPath(clampSeed(seed), config.recentSituationCodes, config.requiredSituationTags, config.allowedPests, config.domiciliation, Boolean(config.cultureCycle));
  const heritage = config.heritageCard
    ?? KQ_HERITAGE_CARDS.find((card) => card.code === config.heritageCode);
  const heritageStartingXp = heritage
    ? KQ_HERITAGE_STARTING_XP_BONUS + (heritage.effect === "starting-xp-two" ? 2 : 0)
    : 0;
  const productionUnits = getKqProductionUnits(config.productionUnits ?? config.equipmentTents?.length);
  const normalizeEquipment = (codes: string[], requestedLevels: Record<string, number> = {}) => {
    const installedCodes = [...new Set(codes)].filter(code => Boolean(getKqEquipmentDefinition(code)));
    return { codes: installedCodes, levels: Object.fromEntries(installedCodes.map(code => [code, getKqEquipmentLevel(requestedLevels[code])])) };
  };
  const installation = config.equipmentScope === "installation";
  const shared = config.equipmentShared ? normalizeEquipment(config.equipmentShared.codes.filter(isKqProcessingEquipment), config.equipmentShared.levels) : installation ? normalizeEquipment((config.equipmentCodes ?? []).filter(isKqProcessingEquipment), config.equipmentLevels) : undefined;
  const individualCodes = (codes: string[]) => shared ? codes.filter(code => !isKqProcessingEquipment(code)) : codes;
  const tents = config.equipmentTents || installation ? Array.from({ length: productionUnits }, (_, index) => {
    const tentNumber = index + 1;
    const requested = config.equipmentTents?.find(tent => tent.tentNumber === (installation ? 1 : tentNumber))
      ?? (installation ? { codes: config.equipmentCodes ?? [...KQ_STARTING_EQUIPMENT_CODES], levels: config.equipmentLevels } : undefined);
    return { tentNumber, ...normalizeEquipment(individualCodes(requested?.codes ?? [...KQ_STARTING_EQUIPMENT_CODES]), requested?.levels) };
  }) : undefined;
  const { codes: equipmentCodes, levels } = tents?.[0] ?? normalizeEquipment(individualCodes(config.equipmentCodes ?? []), config.equipmentLevels);
  const equipment: KqEquipmentRunProfile = {
    codes: equipmentCodes, levels, ...(productionUnits > 1 ? { productionUnits } : {}),
    ...(tents ? { tents } : {}),
    ...(shared ? { shared } : {}),
    ...(config.equipmentScope ? { scope: config.equipmentScope } : {}),
    ...(tents || shared ? summarizeKqTentEquipment(tents ?? [{ tentNumber: 1, codes: equipmentCodes, levels }], shared, config.equipmentScope) : summarizeKqEquipmentLoadout(equipmentCodes, levels)),
  };
  const energy = warehouse ? quoteKqWarehouseEnergy(warehouse)
    : config.energyMode ? quoteKqEnergy(equipmentCodes, levels, config.energyMode, productionUnits, tents, config.equipmentScope) : undefined;
  const initialState: KqGameState = {
    ...(config.cultureCycle ? { cultureCycle: config.cultureCycle } : {}),
    ...(warehouse ? { warehouse } : {}),
    ...(config.cultivationProfile ? { cultivationProfile: structuredClone(config.cultivationProfile) } : {}),
    rulesVersion,
    ...(rulesVersion === 3 ? { care: createKqCareState(config.careInvestigations) } : {}),
    ...(config.firstCultureRescue === true ? { firstCultureRescue: true } : {}),
    ...(config.domiciliation ? { domiciliation: config.domiciliation } : {}),
    ...(energy ? { energy } : {}),
    seed: clampSeed(seed), ...(config.challengeDayKey ? { challengeDayKey: config.challengeDayKey } : {}), ...(config.startedAt ? { startedAt: config.startedAt } : {}), varietyCode: buddie.code, varietyName: buddie.name, deckCodes,
    collectionCodes: (config.collectionCodes ?? KQ_CARDS.map((card) => card.code)).filter((code) => !isKqRetiredSubstrate(code)),
    situationCodes,
    ...(heritage ? {
      heritageCode: heritage.code,
      heritageName: heritage.name,
      heritageTiming: heritage.timing,
      heritageEffect: heritage.effect,
      ...(heritage.producerName ? { heritageProducerName: heritage.producerName } : {}),
      ...(heritage.imageUrl ? { heritageImageUrl: heritage.imageUrl } : {}),
      heritageUsed: false,
      heritageArmed: false,
    } : {}),
    harvestTierVersion: 2,
    stageIndex: 0, phase: "prepare", xp: Math.max(1, config.startingXp ?? 1) + buddie.advantageLevel + heritageStartingXp, quality: warehouse?.qualityBonus ?? 0, equipment, dice: null, bonusDie: null, effectNotices: [
      ...(buddie.advantageLevel > 0 ? [`${buddie.name} : +${buddie.advantageLevel} XP au départ.`] : []),
      ...(heritage ? [`${heritage.name} : +${heritageStartingXp} XP au départ.`] : []),
      ...(equipmentCodes.length > 0 ? [`Installation : ${equipmentCodes.length} équipement${equipmentCodes.length > 1 ? "s" : ""} · ${equipment.powerWatts} W.`] : []),
      ...(warehouse ? [`Pièce de culture : ${warehouse.activeAreaM2} m² actifs · matériel et coûts figés pour cette campagne.`] : []),
      ...(warehouse?.qualityBonus ? [`Matériel et modules : +${warehouse.qualityBonus} points de Qualité au départ (bonus de simulation, distinct de la note du jury sur 10).`] : []),
      ...(equipment.pressureDelta > 0 ? [`Grande installation : +${equipment.pressureDelta} Pression au départ.`] : []),
    ],
    rollNonce: 0, pressure: Math.max(0, Math.min(4, equipment.pressureDelta + (energy ? KQ_ENERGY_MODES[energy.mode].pressure : 0))), cancelledDangers: 0, powerOutage: false, harvestLossPercent: 0,
    preparationPlayed: false, reactionPlayed: false, revealedPest: null, playedThisStage: [], usedCards: [],
    traits: [], combos: [], lastOutcome: null, history: [],
  };
  const openingDraw = drawKqAvailableHandCodes(initialState, heritage?.effect === "opening-hand-reserve" ? KQ_HAND_SIZE + KQ_HERITAGE_RESERVE_SIZE : KQ_HAND_SIZE);
  const drawnState: KqGameState = {
    ...initialState,
    handCodes: openingDraw.slice(0, KQ_HAND_SIZE),
    ...(openingDraw.length > KQ_HAND_SIZE ? { heritageReserveCodes: openingDraw.slice(KQ_HAND_SIZE) } : {}),
    handRedrawsUsed: 0,
  };
  return observeKqCareStage(drawnState, getKqSituation(drawnState));
}

export function canPlayKqCard(state: KqGameState, card: KqSupportCard) {
  if (state.rulesVersion === 3 && isKqCareReplacedCard(card.code)) return { allowed: false, reason: "Observation et auxiliaires accessibles dans le suivi de sante." };
  const situation = getKqSituation(state);
  if (!situation || state.phase === "resolved" || state.phase === "complete") return { allowed: false, reason: "L’étape est déjà terminée." };
  const ownsCard = state.collectionCodes.includes(card.code);
  const collectionPbi = card.category === "pbi" && state.revealedPest !== null && ownsCard;
  if (card.category === "pbi" && !ownsCard) return { allowed: false, reason: "Cette carte PBI n’est pas dans ta collection." };
  if (!state.deckCodes.includes(card.code) && !collectionPbi) return { allowed: false, reason: "Cette carte n’est pas dans le deck." };
  if (!collectionPbi && card.category !== "substrate" && !getKqHandCodes(state).includes(card.code)) return { allowed: false, reason: "Cette carte n’est pas dans ta main pour cette étape." };
  if (card.timing === "passive") return { allowed: false, reason: "Ce Substrat est déjà actif." };
  const deckCopies = state.deckCodes.filter((code) => code === card.code).length;
  const usedCopies = state.usedCards.filter((code) => code === card.code).length;
  if (!collectionPbi && usedCopies >= deckCopies) return { allowed: false, reason: "Toutes les copies de cette carte ont été utilisées." };
  if (collectionPbi && card.category === "pbi" && state.playedThisStage.includes(card.code)) return { allowed: false, reason: "Cet auxiliaire a déjà été utilisé à cette étape." };
  if (state.xp < card.xpCost) return { allowed: false, reason: `Il faut ${card.xpCost} XP.` };
  if (card.rarity === "epic" && state.usedCards.some(code => KQ_CARDS.find(item => item.code === code)?.rarity === "epic")) return { allowed: false, reason: "Une carte épique a déjà été jouée dans cette culture." };
  if (card.category === "pbi" && !state.revealedPest) return { allowed: false, reason: "Identifie d’abord le ravageur avec la Loupe ou la Plaque de suivi." };
  if (card.category === "pbi" && state.revealedPest && !card.targets?.includes(state.revealedPest)) return { allowed: false, reason: "Cet auxiliaire ne cible pas le ravageur révélé." };
  if (card.timing === "before-roll" && state.phase !== "prepare") return { allowed: false, reason: "À jouer avant les dés." };
  if (card.timing === "after-roll" && state.phase !== "rolled") return { allowed: false, reason: "À jouer après les dés." };
  if (card.timing === "before-roll" && state.preparationPlayed) return { allowed: false, reason: "Une préparation a déjà été jouée." };
  if (card.timing === "after-roll" && state.reactionPlayed) return { allowed: false, reason: "Une réaction a déjà été jouée." };
  if (card.effect === "gentle-recovery" && state.dice && !state.dice.some(die => die === 2 || die === 3)) return { allowed: false, reason: "Il faut un dé neutre (2 ou 3) pour accompagner la reprise." };
  if (card.rarity === "epic" && state.dice && state.dice.every(die => die >= 4) && !(card.effect === "emergency-adjustment" && state.pressure > 0)) return { allowed: false, reason: "Aucun dé faible ne justifie ce secours épique." };
  if (["water-rescue", "pbi-mite-shield"].includes(card.effect) && state.dice && !state.dice.includes(1)) return { allowed: false, reason: "Il faut un Danger à corriger." };
  if (card.effect === "pbi-neutral-strong" && state.dice && !state.dice.some((die) => die === 2 || die === 3)) return { allowed: false, reason: "Il faut un dé neutre à améliorer." };
  if (card.effect === "three-to-success" && state.dice && !state.dice.includes(3)) return { allowed: false, reason: "Il faut un dé affichant 3 à transformer." };
  if (card.effect === "moisture-calibration" && state.dice && !state.dice.some((die) => die === 2 || die === 3)) return { allowed: false, reason: "Il faut un dé affichant 2 ou 3 à calibrer." };
  if (card.effect === "danger-to-neutral" && state.dice && !state.dice.includes(1)) return { allowed: false, reason: "Il faut un Danger à isoler." };
  if (card.effect === "timer-reset" && state.dice && !state.dice.some((die) => die === 1 || die === 2)) return { allowed: false, reason: "Il faut un dé affichant 1 ou 2 à corriger." };
  if (card.effect === "cross-diagnosis" && state.dice && (state.dice.filter((die) => die >= 4).length !== 2 || !state.dice.some((die) => die === 2 || die === 3))) return { allowed: false, reason: "Il faut exactement deux réussites et un dé neutre." };
  if (card.effect === "reroll-two-low" && state.dice && state.dice.every((die) => die >= 4)) return { allowed: false, reason: "Aucun dé faible ne justifie cette relance." };
  if (card.effect === "compliance-clearance" && situation.incident !== "ddtm-inspection") return { allowed: false, reason: "Ces papiers répondent au contrôle DDTM, pas à une confusion entre les lots." };
  if (card.effect === "shade-screen" && situation.code === "SIT-039") return { allowed: false, reason: "Le semis manque déjà de lumière : l’ombrage aggraverait la situation." };
  if (["neutral-to-success", "leaf-thinning"].includes(card.effect) && situation.code === "SIT-046") return { allowed: false, reason: "Modifier les branches ou le feuillage ne maîtrise pas le pollen indésirable." };
  if (card.effect === "illegal-power" && situation.incident !== "electricity-bill") return { allowed: false, reason: "Cette prise de risque ne répond qu’à la surcharge électrique." };
  if (card.effect === "illegal-power" && state.dice && ["success", "critical"].includes(previewKqResolution(state)?.outcome ?? "")) return { allowed: false, reason: "La surcharge est déjà maîtrisée : inutile de prendre ce risque." };
  if (card.category === "pbi" && state.dice && state.dice.every((die) => die >= 4)) return { allowed: false, reason: "Tous les dés sont déjà des réussites." };
  if (!doesKqCardMatchSituation(card, situation)) return { allowed: false, reason: "Cette carte ne répond pas à la Situation." };
  return { allowed: true, reason: card.timing === "before-roll" ? "Prépare le lancer." : "Peut modifier le résultat." };
}

function getKqRemainingSupportCopies(state: Pick<KqGameState, "deckCodes" | "usedCards">) {
  const burnsLeft = state.usedCards.reduce<Record<string, number>>((counts, code) => {
    counts[code] = (counts[code] ?? 0) + 1;
    return counts;
  }, {});
  return state.deckCodes.filter((code) => {
    const card = KQ_CARDS.find((item) => item.code === code);
    if (!card || card.category === "substrate" || card.category === "pbi") return false;
    if ((burnsLeft[code] ?? 0) <= 0) return true;
    burnsLeft[code] -= 1;
    return false;
  });
}

function drawKqAvailableHandCodes(
  state: Pick<KqGameState, "deckCodes" | "usedCards" | "seed" | "stageIndex" | "handRedrawsUsed">,
  limit = KQ_HAND_SIZE,
) {
  return getKqRemainingSupportCopies(state)
    .map((code, index) => ({
      code,
      index,
      order: Math.sin((state.seed + 1) * 17.137 + (state.stageIndex + 1) * 31.733 + (index + 1) * 11.919 + ((state.handRedrawsUsed ?? 0) + 1) * 53.417),
    }))
    .sort((a, b) => a.order - b.order || a.index - b.index)
    .slice(0, limit)
    .map((entry) => entry.code);
}

export function getKqHandCodes(state: Pick<KqGameState, "deckCodes" | "usedCards" | "seed" | "stageIndex" | "handCodes" | "handRedrawsUsed">) {
  return Array.isArray(state.handCodes) ? state.handCodes : drawKqAvailableHandCodes(state);
}

/** Checks the remaining physical copies, never the next random draw. */
export function canRedrawKqHand(state: KqGameState) {
  const supportPlayedThisStage = state.playedThisStage.some((code) => KQ_CARDS.find((card) => card.code === code)?.category !== "substrate");
  const redrawLimit = getKqStateHeritage(state)?.effect === "two-extra-redraws" ? 3 : 1;
  const remaining = Math.max(0, redrawLimit - (state.handRedrawsUsed ?? 0));
  if (isKqCultureDead(state) || state.phase === "complete") return { allowed: false, remaining, reason: "Cette culture est terminée." };
  if (state.phase !== "prepare") return { allowed: false, remaining, reason: "La main se change avant le lancer." };
  if (state.preparationPlayed || supportPlayedThisStage) return { allowed: false, remaining, reason: "Une carte a déjà été jouée : conserve le changement pour une prochaine étape." };
  if (remaining === 0) return { allowed: false, remaining, reason: "Tous les changements de main de cette culture ont été utilisés." };
  const pool = getKqRemainingSupportCopies(state);
  const hand = getKqHandCodes(state);
  const drawSize = Math.min(KQ_HAND_SIZE, pool.length);
  const sameCopies = hand.length === drawSize && (pool.length <= KQ_HAND_SIZE
    ? [...pool].sort().join("|") === [...hand].sort().join("|")
    : new Set(pool).size === 1 && hand.every(code => code === pool[0]));
  if (sameCopies) return {
    allowed: false, remaining,
    reason: pool.length === 0 ? "Il ne reste aucune carte à piocher dans ce deck."
      : pool.length <= KQ_HAND_SIZE ? "Toutes les cartes restantes sont déjà dans ta main. Le changement est conservé."
        : "Les copies restantes ne permettent pas une main différente. Le changement est conservé.",
  };
  return { allowed: true, remaining, reason: "Nouvelle pioche parmi les copies restantes, sans garantie de carte jouable." };
}

export function redrawKqHand(state: KqGameState): KqGameState {
  if (!canRedrawKqHand(state).allowed) return state;
  const nextState = { ...state, handCodes: undefined, heritageReserveCodes: undefined, handRedrawsUsed: (state.handRedrawsUsed ?? 0) + 1 };
  return { ...nextState, handCodes: drawKqAvailableHandCodes(nextState) };
}

/** Omit both positions to check whether the opening reserve can still be arranged. */
export function canSwapKqHeritageHandCard(state: KqGameState, handIndex?: number, reserveIndex?: number) {
  const heritage = getKqStateHeritage(state);
  const hand = getKqHandCodes(state);
  const reserve = state.heritageReserveCodes ?? [];
  if (heritage?.effect !== "opening-hand-reserve") return { allowed: false, reason: "Cet Héritage ne donne pas de réserve à échanger." };
  if (state.stageIndex !== 0) return { allowed: false, reason: "La réserve se compose uniquement à la première étape." };
  if (state.phase !== "prepare") return { allowed: false, reason: "La réserve se compose avant le premier lancer." };
  if (state.heritageUsed) return { allowed: false, reason: "Le pouvoir de cette réserve a déjà été utilisé." };
  if (state.preparationPlayed) return { allowed: false, reason: "Une préparation est déjà jouée : la main est fixée pour cette étape." };
  if (hand.length === 0 || reserve.length === 0) return { allowed: false, reason: "Aucune carte de réserve à échanger avec ta main." };
  if (handIndex !== undefined || reserveIndex !== undefined) {
    if (typeof handIndex !== "number" || typeof reserveIndex !== "number"
      || !Number.isInteger(handIndex) || !Number.isInteger(reserveIndex)
      || handIndex < 0 || handIndex >= hand.length || reserveIndex < 0 || reserveIndex >= reserve.length) {
      return { allowed: false, reason: "Choisis une carte de ta main et une carte de réserve encore disponibles." };
    }
  }
  return { allowed: true, reason: "Échange gratuit : aucun XP dépensé, aucune copie brûlée." };
}

export function swapKqHeritageHandCard(state: KqGameState, handIndex: number, reserveIndex: number): KqGameState {
  if (!Number.isInteger(handIndex) || !Number.isInteger(reserveIndex)
    || !canSwapKqHeritageHandCard(state, handIndex, reserveIndex).allowed) return state;
  const heritage = getKqStateHeritage(state)!;
  const hand = getKqHandCodes(state);
  const reserve = state.heritageReserveCodes ?? [];
  const nextHand = [...hand];
  const nextReserve = [...reserve];
  [nextHand[handIndex], nextReserve[reserveIndex]] = [nextReserve[reserveIndex], nextHand[handIndex]];
  return {
    ...state,
    handCodes: nextHand,
    heritageReserveCodes: nextReserve,
    effectNotices: appendKqEffectNotice(state.effectNotices, `${heritage.name} : échange effectué, la main reste à ${nextHand.length} cartes.`),
  };
}

function usesTimedKqMilestones(state: KqGameState) {
  return Boolean(state.cultureCycle && !state.cultureCycle.migratedAt);
}

export function canActivateKqHeritage(state: KqGameState) {
  const heritage = getKqStateHeritage(state);
  if (!heritage) return { allowed: false, reason: "Aucun Héritage équipé." };
  if (heritage.timing === "passive") return { allowed: false, reason: "Cet Héritage est passif." };
  if (state.heritageUsed) return { allowed: false, reason: "Cet Héritage a déjà été utilisé." };
  if (heritage.effect === "five-keep-three") {
    if (state.heritageArmed) return { allowed: false, reason: "Le lancer de 5 dés est déjà préparé." };
    return state.phase === "prepare"
      ? { allowed: true, reason: "Prépare un lancer de 5 dés et conserve les 3 meilleurs." }
      : { allowed: false, reason: "À activer avant le lancer." };
  }
  if (heritage.effect === "free-pest-mastery") {
    return ["prepare", "rolled"].includes(state.phase)
      ? { allowed: true, reason: "+2 XP et identification gratuite du ravageur présent." }
      : { allowed: false, reason: "À activer avant ou après le lancer." };
  }
  if (state.phase !== "rolled" || !state.dice) return { allowed: false, reason: "À activer après le lancer." };
  const timed = usesTimedKqMilestones(state);
  const flowering = state.stageIndex === 3 || (timed && state.stageIndex === 2);
  if (heritage.effect === "germination-lowest-to-strong" && state.stageIndex !== 0) return { allowed: false, reason: "Réservé à la Germination." };
  if (heritage.effect === "germination-lowest-to-strong" && state.dice.every((die) => die >= 5)) return { allowed: false, reason: "Tous les dés valent déjà au moins 5." };
  if (heritage.effect === "rooting-pressure-reset" && state.stageIndex !== (timed ? 0 : 1)) return { allowed: false, reason: timed ? "Réservé à l’Installation." : "Réservé à l’Enracinement." };
  if (heritage.effect === "rooting-pressure-reset" && state.pressure <= 0 && state.dice.every((die) => die >= 4)) return { allowed: false, reason: "La Pression est à zéro et tous les dés sont déjà des réussites." };
  if (heritage.effect === "growth-danger-reroll" && state.stageIndex !== (timed ? 1 : 2)) return { allowed: false, reason: "Réservé à la Croissance." };
  if (heritage.effect === "growth-danger-reroll" && state.dice.every((die) => die >= 4)) return { allowed: false, reason: "Tous les dés sont déjà des réussites." };
  if (heritage.effect === "flower-success-to-spark" && !flowering) return { allowed: false, reason: "Réservé à la Floraison." };
  if (heritage.effect === "flower-lowest-plus-three" && !flowering) return { allowed: false, reason: "Réservé à la Floraison." };
  if (heritage.effect === "flower-lowest-plus-three" && state.dice.every((die) => die === 6)) return { allowed: false, reason: "Les trois dés valent déjà 6." };
  if (heritage.effect === "flower-neutrals-to-success" && !flowering) return { allowed: false, reason: "Réservé à la Floraison." };
  if (heritage.effect === "drying-lowest-to-spark" && state.stageIndex !== KQ_STAGES.length - 1) return { allowed: false, reason: "Réservé au séchage." };
  if (["neutral-to-spark", "drying-lowest-to-spark", "flower-success-to-spark"].includes(heritage.effect) && state.dice.every((die) => die === 6)) return { allowed: false, reason: "Les trois dés sont déjà des Étincelles." };
  if (heritage.effect === "flower-neutrals-to-success" && state.dice.every((die) => die >= 4)) return { allowed: false, reason: "Tous les dés sont déjà des réussites." };
  if (heritage.effect === "dangers-to-success" && !state.dice.includes(1)) return { allowed: false, reason: "Aucun Danger à transformer." };
  return [
    "neutral-to-spark",
    "flower-neutrals-to-success",
    "drying-lowest-to-spark",
    "dangers-to-success",
    "germination-lowest-to-strong",
    "rooting-pressure-reset",
    "growth-danger-reroll",
    "flower-success-to-spark",
    "flower-lowest-plus-three",
  ].includes(heritage.effect)
    ? { allowed: true, reason: "Pouvoir disponible." }
    : { allowed: false, reason: "Cet Héritage se déclenche automatiquement." };
}

export function activateKqHeritage(state: KqGameState): KqGameState {
  const permission = canActivateKqHeritage(state);
  if (!permission.allowed) return state;
  const heritage = getKqStateHeritage(state)!;
  if (heritage.effect === "five-keep-three") {
    return { ...state, heritageArmed: true, effectNotices: appendKqEffectNotice(state.effectNotices, `${heritage.name} armée : le prochain lancer utilisera 5 dés.`) };
  }
  if (heritage.effect === "free-pest-mastery") {
    const pest = getKqSituation(state).pest ?? null;
    return { ...state, heritageUsed: true, xp: state.xp + 2, revealedPest: pest, effectNotices: appendKqEffectNotice(state.effectNotices, `${heritage.name} : +2 XP${pest ? ", ravageur identifié gratuitement" : ""}.`) };
  }
  const dice = [...state.dice!] as [number, number, number];
  let rollNonce = state.rollNonce;
  const cancelledDangers = state.cancelledDangers;
  if (heritage.effect === "neutral-to-spark" || heritage.effect === "drying-lowest-to-spark") {
    const index = dice.indexOf(Math.min(...dice));
    dice[index] = 6;
  } else if (heritage.effect === "flower-neutrals-to-success") {
    dice.splice(0, dice.length, ...dice.map((die) => Math.max(4, die)) as [number, number, number]);
  } else if (heritage.effect === "dangers-to-success") {
    dice.splice(0, dice.length, ...dice.map((die) => die === 1 ? 4 : die) as [number, number, number]);
  } else if (heritage.effect === "germination-lowest-to-strong") {
    const index = dice.indexOf(Math.min(...dice));
    dice[index] = Math.max(dice[index], 5);
  } else if (heritage.effect === "rooting-pressure-reset") {
    const index = dice.indexOf(Math.min(...dice));
    dice[index] = Math.max(dice[index], 4);
  } else if (heritage.effect === "growth-danger-reroll") {
    const index = dice.indexOf(Math.min(...dice));
    rollNonce += 1;
    dice[index] = Math.max(4, deterministicDie(state.seed, state.stageIndex, rollNonce, index));
  } else if (heritage.effect === "flower-success-to-spark") {
    if (dice.some((die) => die === 4 || die === 5)) {
      dice.splice(0, dice.length, ...dice.map((die) => die === 4 || die === 5 ? 6 : die) as [number, number, number]);
    } else {
      dice[dice.indexOf(Math.min(...dice))] = 6;
    }
  } else if (heritage.effect === "flower-lowest-plus-three") {
    const lowest = Math.min(...dice);
    const lowestIndexes = dice.flatMap((die, index) => die === lowest ? [index] : []);
    const index = lowest === 1
      ? lowestIndexes[Math.min(cancelledDangers, lowestIndexes.length - 1)]
      : lowestIndexes[0];
    dice[index] = Math.min(6, dice[index] + 3);
  }
  return {
    ...state, dice, rollNonce, cancelledDangers, heritageUsed: true,
    ...(heritage.effect === "rooting-pressure-reset" ? { pressure: 0 } : {}),
    effectNotices: appendKqEffectNotice(state.effectNotices, `${heritage.name} activé : ${heritage.description}`),
  };
}

export function getKqVisibleActionCards(state: KqGameState) {
  const handCodes = getKqHandCodes(state);
  return KQ_CARDS.filter((card) => {
    if (state.rulesVersion === 3 && isKqCareReplacedCard(card.code)) return false;
    if (card.timing === "passive") return false;
    if (handCodes.includes(card.code)) return true;
    return card.category === "pbi"
      && state.revealedPest !== null
      && state.collectionCodes.includes(card.code)
      && Boolean(card.targets?.includes(state.revealedPest));
  });
}

export function playKqCard(state: KqGameState, cardCode: string, drawDie = deterministicDie): KqGameState {
  const card = KQ_CARDS.find((item) => item.code === cardCode);
  if (!card) throw new Error("Carte inconnue.");
  const permission = canPlayKqCard(state, card);
  if (!permission.allowed) return state;

  let dice = state.dice;
  const diceBefore = state.dice ? [...state.dice] : null;
  let rollNonce = state.rollNonce;
  let revealedPest = state.revealedPest;
  if (["reveal-pest", "pest-monitor"].includes(card.effect) && getKqSituation(state).pest) revealedPest = getKqSituation(state).pest ?? null;
  if (card.effect === "reroll-two-low" && dice) {
    const indexes = [0, 1, 2].sort((a, b) => dice![a] - dice![b]).slice(0, 2);
    const nextDice: [number, number, number] = [...dice];
    indexes.forEach((index, offset) => { nextDice[index] = drawDie(state.seed, state.stageIndex, rollNonce + offset + 1, index); });
    dice = nextDice;
    rollNonce += 2;
  }
  let extraDangerShield = 0;
  let pressureRelief = 0;
  if (["patient-curing", "hygrometer-balance", "humidity-balance"].includes(card.effect)) pressureRelief = 1;
  if (card.effect === "emergency-adjustment") pressureRelief = state.pressure;
  if (dice && card.effect === "gentle-recovery") {
    const index = dice.findIndex(die => die === 2 || die === 3);
    dice = dice.map((die, dieIndex) => dieIndex === index ? 4 : die) as [number, number, number];
  }
  if (dice && ["expert-recovery", "emergency-adjustment", "harvest-team"].includes(card.effect)) {
    const indexes = [0, 1, 2].filter(index => dice![index] < 4).sort((a, b) => dice![a] - dice![b]).slice(0, 2);
    dice = dice.map((die, index) => !indexes.includes(index) ? die
      : card.effect === "harvest-team" && index === indexes[0] ? 6 : 4) as [number, number, number];
    if (card.effect === "expert-recovery") extraDangerShield = Math.max(0, dice.filter(die => die === 1).length - state.cancelledDangers);
  }
  if (dice && card.effect === "controlled-drying") dice = dice.map(die => die < 4 ? 4 : die) as [number, number, number];
  if (dice && ["water-rescue", "pbi-mite-shield", "pbi-neutral-strong"].includes(card.effect)) {
    const index = dice.findIndex((die) => card.effect === "pbi-neutral-strong" ? die === 2 || die === 3 : die === 1);
    if (index >= 0) {
      dice = dice.map((die, i) => i === index ? card.effect === "pbi-neutral-strong" ? 5 : 4 : die) as [number, number, number];
      if (card.effect === "pbi-mite-shield") extraDangerShield = 1;
    }
  }
  if (dice && ["pbi-success", "pbi-success-xp", "pbi-thrips-relief"].includes(card.effect)) {
    const index = dice.findIndex((die) => die < 4);
    if (index >= 0) {
      dice = dice.map((die, dieIndex) => dieIndex === index ? 4 : die) as [number, number, number];
      if (card.effect === "pbi-thrips-relief") pressureRelief = 1;
    }
  }
  if (dice && card.effect === "pbi-strong-success") {
    const index = dice.findIndex((die) => die < 4);
    if (index >= 0) dice = dice.map((die, dieIndex) => dieIndex === index ? 6 : die) as [number, number, number];
  }
  if (dice && card.effect === "three-to-success") {
    const index = dice.findIndex((die) => die === 3);
    if (index >= 0) dice = dice.map((die, dieIndex) => dieIndex === index ? 4 : die) as [number, number, number];
  }
  let effectXpRefund = card.effect === "pest-monitor" ? 1 : 0;
  if (dice && card.effect === "thermal-check") {
    const index = dice.indexOf(Math.min(...dice));
    const previous = dice[index];
    const next = drawDie(state.seed, state.stageIndex, rollNonce + 1, index);
    dice = dice.map((die, dieIndex) => dieIndex === index ? next : die) as [number, number, number];
    rollNonce += 1;
    if (next > previous) effectXpRefund += 1;
  }
  if (dice && card.effect === "moisture-calibration") {
    const threeIndex = dice.findIndex((die) => die === 3);
    const index = threeIndex >= 0 ? threeIndex : dice.findIndex((die) => die === 2);
    if (index >= 0) dice = dice.map((die, dieIndex) => dieIndex === index ? (die === 3 ? 5 : 4) : die) as [number, number, number];
  }
  if (dice && card.effect === "danger-to-neutral") {
    const index = dice.findIndex((die) => die === 1);
    if (index >= 0) dice = dice.map((die, dieIndex) => dieIndex === index ? 3 : die) as [number, number, number];
  }
  if (dice && card.effect === "timer-reset") {
    const dangerIndex = dice.findIndex((die) => die === 1);
    const index = dangerIndex >= 0 ? dangerIndex : dice.findIndex((die) => die === 2);
    if (index >= 0) dice = dice.map((die, dieIndex) => dieIndex === index ? (die === 1 ? 2 : 4) : die) as [number, number, number];
  }
  if (dice && card.effect === "cross-diagnosis") {
    const index = dice.findIndex((die) => die === 2 || die === 3);
    if (index >= 0) dice = dice.map((die, dieIndex) => dieIndex === index ? 6 : die) as [number, number, number];
  }
  if (dice && card.effect === "illegal-power") {
    const indexes = [0, 1, 2].sort((left, right) => dice![left] - dice![right]).slice(0, 2);
    dice = dice.map((die, index) => indexes.includes(index) ? 4 : die) as [number, number, number];
  }

  const effectNotice = diceBefore && dice
    ? `${card.name} : ${diceBefore.join(" · ")} → ${dice.join(" · ")}.${pressureRelief ? ` Pression −${pressureRelief}.` : ""}${extraDangerShield ? " Danger restant protégé." : ""}`
    : ["reveal-pest", "pest-monitor"].includes(card.effect) && revealedPest
      ? `${card.name} : ${revealedPest === "aphids" ? "pucerons" : revealedPest === "mites" ? "acariens" : "thrips"} identifiés, réserve PBI ouverte.`
      : `${card.name} activée : ${card.description}`;
  return {
    ...state, xp: state.xp - card.xpCost + effectXpRefund, dice, rollNonce, revealedPest,
    cancelledDangers: state.cancelledDangers + extraDangerShield,
    pressure: Math.max(0, Math.min(4, state.pressure + (card.effect === "illegal-power" ? 2 : ["shade-screen", "water-rescue", "leaf-thinning"].includes(card.effect) ? 1 : 0) - pressureRelief)),
    preparationPlayed: state.preparationPlayed || card.timing === "before-roll",
    reactionPlayed: state.reactionPlayed || card.timing === "after-roll",
    playedThisStage: [...state.playedThisStage, card.code], usedCards: [...state.usedCards, card.code],
    effectNotices: appendKqEffectNotice(state.effectNotices, effectNotice),
  };
}

export function rollKqDice(state: KqGameState, drawDie = deterministicDie): KqGameState {
  if (state.phase !== "prepare") return state;
  const situation = getKqSituation(state);
  let nonce = state.rollNonce + 1;
  const playedEffects = state.playedThisStage.map((code) => KQ_CARDS.find((card) => card.code === code)).filter((card) => card?.timing !== "passive").map((card) => card?.effect);
  const mainVerte = playedEffects.includes("four-keep-three") || playedEffects.includes("harvest-four-quality");
  const heritageFiveDice = state.heritageArmed && getKqStateHeritage(state)?.effect === "five-keep-three";
  const dieCount = heritageFiveDice ? 5 : mainVerte ? 4 : 3;
  let rolled = Array.from({ length: dieCount }, (_, index) => drawDie(state.seed, state.stageIndex, nonce, index));
  let bonusDie: number | null = null;
  const effectNotices = [...(state.effectNotices ?? [])];
  if (dieCount > 3) {
    const sorted = [...rolled].sort((a, b) => b - a);
    bonusDie = sorted.at(-1) ?? null;
    rolled = sorted.slice(0, 3);
    effectNotices.push(heritageFiveDice
      ? `Signature du maître : 5 dés lancés, les 2 moins bons écartés, les 3 meilleurs conservés.`
      : `Main verte : 4 dés lancés, ${bonusDie} écarté, les 3 meilleurs conservés.`);
  }
  let dice = rolled as [number, number, number];
  let rollPressureRelief = 0;
  const shouldRerollNeutral = playedEffects.includes("reroll-neutral");
  if (shouldRerollNeutral) {
    const index = dice.findIndex((die) => die === 2 || die === 3);
    if (index >= 0) {
      const previous = dice[index];
      nonce += 1;
      dice = dice.map((die, dieIndex) => dieIndex === index ? drawDie(state.seed, state.stageIndex, nonce, index) : die) as [number, number, number];
      effectNotices.push(`Carte de relance : dé neutre ${previous} relancé en ${dice[index]}.`);
    }
    else effectNotices.push(`Carte de relance : aucun dé neutre, relance non déclenchée.`);
  }
  if (playedEffects.includes("leaf-thinning")) {
    const index = dice.findIndex((die) => die === 2 || die === 3);
    if (index >= 0) {
      nonce += 1;
      dice[index] = Math.max(dice[index], drawDie(state.seed, state.stageIndex, nonce, index));
      effectNotices.push("Effeuillage mesuré : relance sans perte, Pression +1.");
    }
  }
  if (playedEffects.includes("hygrometer-balance")) {
    const index = dice.indexOf(3);
    if (index >= 0) dice[index] = 4;
    effectNotices.push("Hygromètre : Pression −1, un 3 devient 4 s’il est présent.");
  }
  if (playedEffects.includes("shade-screen")) {
    const index = dice.findIndex((die) => die === 1);
    if (index >= 0) {
      dice = dice.map((die, dieIndex) => dieIndex === index ? 3 : die) as [number, number, number];
      effectNotices.push("Voile d’ombrage : un 1 devient 3, Pression +1 pour l’ajustement.");
    } else effectNotices.push("Voile d’ombrage : aucun 1 à corriger ; la Pression a tout de même augmenté.");
  }
  if (playedEffects.includes("hygiene-buffer")) {
    const index = dice.findIndex((die) => die === 1);
    if (index >= 0) {
      dice = dice.map((die, dieIndex) => dieIndex === index ? 3 : die) as [number, number, number];
      rollPressureRelief = 1;
      effectNotices.push("Nettoyage du placard : un 1 devient 3 et la Pression baisse de 1.");
    } else effectNotices.push("Nettoyage du placard : aucun 1 à corriger, les 2 XP sont dépensés.");
  }
  const convertNeutral = playedEffects.includes("neutral-to-success");
  if (convertNeutral) {
    const index = dice.findIndex((die) => die === 2 || die === 3);
    if (index >= 0) {
      const previous = dice[index];
      dice = dice.map((die, dieIndex) => dieIndex === index ? 4 : die) as [number, number, number];
      effectNotices.push(`Transformation réussie : le dé neutre ${previous} devient 4.`);
    }
    else effectNotices.push("Transformation prête, mais aucun dé neutre : effet non déclenché.");
  }
  if (playedEffects.includes("compliance-clearance")) {
    dice = [4, 4, 4];
    effectNotices.push("Papiers en règle : dossier accepté, les trois dés deviennent des réussites.");
  }
  if (state.powerOutage) {
    const affectedCount = 1;
    const indexes = [0, 1, 2].sort((left, right) => dice[right] - dice[left]).slice(0, affectedCount);
    const previous = indexes.map((index) => dice[index]).join(" et ");
    dice = dice.map((die, dieIndex) => indexes.includes(dieIndex) ? 1 : die) as [number, number, number];
    effectNotices.push(`Coupure de courant : le meilleur dé ${previous} devient un Danger.`);
  }
  const cancelledDangers = playedEffects.includes("double-danger-shield") ? 2
    : playedEffects.some((effect) => ["cancel-danger", "harvest-cool", "clean-cut", "reveal-pest", "humidity-balance"].includes(effect ?? "")) ? 1 : 0;
  const heritage = getKqStateHeritage(state);
  const heritageDangerShield = !state.heritageUsed
    && heritage?.effect === "first-danger-shield"
    && dice.filter((die) => die === 1).length > cancelledDangers;
  if (heritageDangerShield) {
    const dangerIndexes = dice.flatMap((die, index) => die === 1 ? [index] : []);
    dice[dangerIndexes[cancelledDangers]] = 6;
    effectNotices.push(`${heritage.name} : un Danger non protégé devient une Étincelle.`);
  }
  const openingHandConsumed = !state.heritageUsed && heritage?.effect === "opening-hand-reserve" && state.stageIndex === 0;
  const rootSpark = !state.heritageUsed
    && heritage?.effect === "root-danger-to-spark"
    && state.stageIndex === (usesTimedKqMilestones(state) ? 0 : 1)
    && dice.some((die) => die < 6);
  const climateSpark = !state.heritageUsed
    && heritage?.effect === "climate-danger-to-spark"
    && (situation.tags.includes("climate") || state.stageIndex === KQ_STAGES.length - 1)
    && dice.some((die) => die < 6);
  const automaticSpark = rootSpark || climateSpark;
  if (automaticSpark) {
    const index = dice.indexOf(Math.min(...dice));
    dice[index] = 6;
    effectNotices.push(`${heritage?.name} : le dé le plus faible devient une Étincelle.`);
  }
  if (cancelledDangers > 0) {
    const cancelledNow = Math.min(cancelledDangers, dice.filter((die) => die === 1).length);
    effectNotices.push(cancelledNow > 0
      ? `Protection déclenchée : ${cancelledNow} Danger annulé${cancelledNow > 1 ? "s" : ""}.`
      : "Protection prête, mais aucun Danger : effet non déclenché.");
  }
  return {
    ...state,
    pressure: Math.min(4, Math.max(0, state.pressure - rollPressureRelief)),
    phase: "rolled",
    rollNonce: nonce,
    cancelledDangers,
    dice,
    bonusDie,
    effectNotices: effectNotices.slice(-KQ_EFFECT_NOTICE_LIMIT),
    heritageUsed: heritageFiveDice || automaticSpark || heritageDangerShield ? true : state.heritageUsed,
    ...(openingHandConsumed ? { heritageUsed: true, heritageReserveCodes: undefined } : {}),
    heritageArmed: false,
  };
}

export function previewKqResolution(state: KqGameState) {
  const situation = getKqSituation(state);
  if (!situation || !state.dice) return null;
  const target = getKqStageTarget(state);
  const total = state.dice.filter((die) => die >= 4).length;
  const sparks = state.dice.filter((die) => die === 6).length;
  const dangers = Math.max(0, state.dice.filter((die) => die === 1).length - state.cancelledDangers);
  const outcome: KqOutcome = total === 3 ? "critical" : total >= target && dangers === 0 ? "success" : total >= Math.max(1, target - 1) ? "fragile" : "failure";
  return { target, total, outcome, dangers, sparks };
}

export function getKqStageTarget(state: KqGameState) {
  const situation = getKqSituation(state);
  const billRelief = situation.tags.includes("energy")
    && state.playedThisStage.some((code) => KQ_CARDS.find((card) => card.code === code)?.effect === "bill-relief");
  const calmRelief = state.pressure <= 2 && getKqStateHeritage(state)?.effect === "calm-target-relief";
  return Math.max(1, Math.min(3, situation.difficulty - (billRelief ? 1 : 0) - (calmRelief ? 1 : 0) + (state.pressure >= 3 ? 1 : 0)));
}

export function getKqZeroSuccessStageCount(state: Pick<KqGameState, "history">) {
  return state.history.filter((entry) => entry.total === 0).length;
}

export function hasKqFirstCultureRescue(state: Pick<KqGameState, "firstCultureRescue" | "history">) {
  return state.firstCultureRescue === true && !state.history.some((entry) => entry.rescued === true);
}

export function getKqUnrescuedZeroSuccessStageCount(state: Pick<KqGameState, "firstCultureRescue" | "history">) {
  return state.history.filter((entry) => entry.total === 0
    && entry.outcome !== "success" && entry.outcome !== "critical"
    && !(state.firstCultureRescue === true && entry.rescued === true)).length;
}

export function isKqCultureDead(state: Pick<KqGameState, "cultureDead">) {
  return state.cultureDead === true;
}

function endKqDeadCulture(state: KqGameState): KqGameState {
  return {
    ...state,
    phase: "complete",
    ...(state.incidentSimulation ? { incidentSimulation: closeKqIncidentsAtHarvest(state.incidentSimulation) } : {}),
    cultureDead: true,
    completedAt: state.completedAt ?? new Date().toISOString(),
    equipmentQualityBonus: 0,
    harvestGrams: 0,
    powerOutage: false,
    effectNotices: appendKqEffectNotice(state.effectNotices, state.plantReceipt?.mass===0
      ? "Récolte perdue. Aucune inflorescence conservée à la coupe, aucun passage au séchoir ni carte Fleur."
      : state.rulesVersion === 3
      ? "Culture perdue : la vitalité ou l’intégrité du lot est épuisée. Aucune récolte ni carte Fleur."
      : state.history.some((entry) => entry.rescued === true)
      ? "Culture morte : deux étapes à 0 réussite non secourues. Aucune récolte ni carte Fleur."
      : "Culture morte : deux étapes à 0 réussite. Aucune récolte ni carte Fleur."),
  };
}

export function getKqTheftLoss(outcome: KqOutcome) {
  return outcome === "failure" ? 35 : outcome === "fragile" ? 15 : 0;
}

export function getKqTheftZones(state: KqGameState) {
  return state.campaign?.members.flatMap(member => member.warehouse.zones) ?? state.warehouse?.zones ?? [];
}

export function resolveKqStage(state: KqGameState, warehouseSecurity?: KqWarehouseSecurityDecision,
  options?: { completeAllStages?: boolean; observation?: import("./kq-farm-stage-assessment").KqFarmStageAssessment }): KqGameState {
  const observation = options?.observation;
  if (state.phase !== "rolled" || (!state.dice && !observation)) return state;
  const legacySituation = getKqSituation(state);
  // Real-zone incidents have their own journal. No fictitious theft, bill or
  // inspection is inferred from a snapshot of the crop's vitality.
  const situation: KqSituation = observation ? {
    ...legacySituation, incident: undefined, pest: undefined,
    name: state.stageIndex < 5 ? "Observation de la culture" : "Contrôle du séchage",
    tags: state.stageIndex === 0 ? ["roots"] : state.stageIndex === 5 ? ["drying"] : [],
    successTrait: "Conditions favorables", fragileTrait: "Conditions à surveiller", failureTrait: "Vitalité faible",
  } : legacySituation;
  if (observation?.outcome === null) return {
    ...state, phase: "resolved", dice: null, bonusDie: null, lastOutcome: null,
    history: [...state.history, { stage: situation.stage, situation: situation.name, dice: null,
      total: 0, target: 0, outcome: "fragile", trait: "Non noté", expired: true, observation, qualityDelta: 0, xpGain: 0 }],
  };
  const result = observation?.outcome ? {
    target: 0, total: observation.outcome === "success" ? 1 : 0, outcome: observation.outcome, dangers: 0, sparks: 0,
  } : previewKqResolution(state);
  if (!situation || !result) return state;
  const heritage = getKqStateHeritage(state);
  const failureRecovery = !state.heritageUsed && heritage?.effect === "failure-to-fragile" && result.outcome === "failure";
  const dryingRecovery = !state.heritageUsed
    && heritage?.effect === "drying-fragile-to-success"
    && state.stageIndex === KQ_STAGES.length - 1
    && (result.outcome === "fragile" || result.outcome === "failure");
  const effectiveOutcome: KqOutcome = failureRecovery || dryingRecovery ? "success" : result.outcome;
  // A successful Heritage rescue protects the culture independently of the
  // onboarding rescue. Keep the actual dice totals in the journal.
  let rescued = state.rulesVersion !== 3 && result.total === 0
    && effectiveOutcome !== "success" && effectiveOutcome !== "critical"
    && hasKqFirstCultureRescue(state) && getKqUnrescuedZeroSuccessStageCount(state) === 1;
  const relevantOperation = state.playedThisStage.some(code => {
    const card = KQ_CARDS.find(item => item.code === code);
    return card && card.category !== "pbi" && card.timing !== "passive" && card.tags.length > 0 && doesKqCardMatchSituation(card, situation);
  });
  let care = resolveKqCareStage(state, situation, effectiveOutcome, relevantOperation);
  if (state.rulesVersion === 3 && care?.vitality === 0 && hasKqFirstCultureRescue(state)) {
    rescued = true;
    care = { ...care, vitality: 15, history: [...care.history, { stageIndex: state.stageIndex, kind: "intervention" as const, message: "Secours de première culture : vitalité rétablie à 15. Les pertes déjà subies sont conservées.", vitalityDelta: 15, terpenesDelta: 0 }].slice(-48) };
  }
  const targetedPbi = state.rulesVersion === 3 && state.stageIndex < 5 && state.care?.interventions.some(intervention => {
    const product = getKqCareProduct(intervention.productCode);
    return intervention.stageIndex <= state.stageIndex && product?.kind === "pbi"
      && !(product.code === "CARE-PHYTOSEIULUS" && state.care?.problems.some(problem => problem.code === "HEAT"))
      && state.care?.problems.some(problem => product.targets.includes(getKqCareProblem(problem.code)!.target)
        && (!intervention.target || getKqCareProblemPlants(state, problem).some(p => sameKqCareSector(p, intervention.target))));
  });
  const theftAtTable = state.competitionScoringVersion === 2 && situation.incident === "crop-theft";
  const guardPlayed = state.playedThisStage.some(code => KQ_CARDS.find(card => card.code === code)?.effect === "theft-guard");
  const avoidedLoss = theftAtTable && guardPlayed ? getKqTheftLoss(effectiveOutcome) : 0;
  const trait = avoidedLoss ? "Tentative de vol évitée" : effectiveOutcome === "critical" || effectiveOutcome === "success" ? situation.successTrait : effectiveOutcome === "fragile" ? situation.fragileTrait : situation.failureTrait;
  const harvestQualityBonus = effectiveOutcome === "critical" || effectiveOutcome === "success"
    ? state.playedThisStage.filter(code => ["harvest-four-quality", "harvest-team"].includes(KQ_CARDS.find(card => card.code === code)?.effect ?? "")).length : 0;
  const heritageQualityBonus = heritage?.effect === "critical-quality-boost" ? (effectiveOutcome === "critical" ? 2 : effectiveOutcome === "success" ? 1 : 0)
    : heritage?.effect === "fragile-quality-boost" ? (effectiveOutcome === "fragile" ? 2 : effectiveOutcome === "failure" ? 1 : 0)
    : heritage?.effect === "harvest-theft-shield" && KQ_STAGES[state.stageIndex] === "Récolte" ? 1
    : 0;
  const won = effectiveOutcome === "success" || effectiveOutcome === "critical";
  const patientQuality = won && state.playedThisStage.some((code) => KQ_CARDS.find((card) => card.code === code)?.effect === "patient-curing") ? 1 : 0;
  const qualityDelta = patientQuality + (effectiveOutcome === "critical" ? 3 : effectiveOutcome === "success" ? 2 : effectiveOutcome === "fragile" ? 1 : -1) + harvestQualityBonus + heritageQualityBonus;
  const aphidiusBonus = state.playedThisStage.some((code) => KQ_CARDS.find((card) => card.code === code)?.effect === "pbi-success-xp") && (result.outcome === "critical" || result.outcome === "success") ? 1 : 0;
  const playedPbi = state.playedThisStage.some((code) => KQ_CARDS.find((card) => card.code === code)?.category === "pbi");
  const stageCombos = [
    ...(targetedPbi ? ["PBI ciblée"] : []),
    ...(state.playedThisStage.some((code) => KQ_CARDS.find((card) => card.code === code)?.effect === "reveal-pest") && playedPbi ? ["PBI ciblée"] : []),
    ...(effectiveOutcome === "critical" ? ["Coup parfait"] : []),
    ...(state.playedThisStage.filter((code) => KQ_CARDS.find((card) => card.code === code)?.timing !== "passive").length >= 2 ? ["Main bien préparée"] : []),
    ...(situation.incident === "ddtm-inspection" && state.playedThisStage.some((code) => KQ_CARDS.find((card) => card.code === code)?.effect === "compliance-clearance") ? ["Dossier béton"] : []),
    ...(situation.incident === "crop-theft" && guardPlayed ? ["Gardien du lot"] : []),
    ...(situation.incident === "electricity-bill" && (state.equipment?.unlocks.includes("power-backup") ?? false) && (effectiveOutcome === "fragile" || effectiveOutcome === "failure") ? ["Autonomie solaire"] : []),
  ];
  const newCombos = stageCombos.filter((combo) => !state.combos.includes(combo));
  const cleanCutBonus = state.playedThisStage.some((code) => KQ_CARDS.find((card) => card.code === code)?.effect === "clean-cut")
    && (effectiveOutcome === "critical" || effectiveOutcome === "success") ? 1 : 0;
  const firstSuccessfulStage = (effectiveOutcome === "critical" || effectiveOutcome === "success")
    && !state.history.some((entry) => entry.outcome === "critical" || entry.outcome === "success");
  const heritageXpBonus = heritage?.effect === "first-success-xp-two" && won ? (firstSuccessfulStage ? 3 : 1) : 0;
  const xpGain = (effectiveOutcome === "critical" ? 3 : effectiveOutcome === "success" ? 2 : 1) + result.sparks + aphidiusBonus + cleanCutBonus + heritageXpBonus + (newCombos.includes("PBI ciblée") ? 1 : 0);
  const cooledHarvest = state.playedThisStage.some((code) => KQ_CARDS.find((card) => card.code === code)?.effect === "harvest-cool")
    && (state.dice?.filter((die) => die === 1).length ?? 0) > 0;
  const pressureBeforeHeritage = Math.max(0, Math.min(4, state.pressure + result.dangers - (effectiveOutcome === "critical" ? 1 : 0) - (cooledHarvest ? 1 : 0)));
  const sparkPressureRelief = !state.heritageUsed
    && heritage?.effect === "spark-pressure-relief"
    && result.sparks > 0
    && pressureBeforeHeritage > 0;
  const pressureAfter = Math.max(0, pressureBeforeHeritage - (sparkPressureRelief ? 2 : 0));
  const heritageNotices = [
    ...(patientQuality > 0 ? ["Séchage patient : +1 Qualité grâce à une étape réussie."] : []),
    ...(failureRecovery ? [`${heritage?.name} : le premier échec devient une réussite.`] : []),
    ...(dryingRecovery ? [`${heritage?.name} : le résultat du Séchage devient une réussite.`] : []),
    ...(heritageXpBonus > 0 ? [`${heritage?.name} : ${firstSuccessfulStage ? "première réussite" : "nouvelle réussite"}, +${heritageXpBonus} XP.`] : []),
    ...(heritageQualityBonus > 0 ? [`${heritage?.name} : +${heritageQualityBonus} Qualité sur cette étape.`] : []),
    ...(sparkPressureRelief ? [`${heritage?.name} : l’Étincelle fait baisser la Pression de 2.`] : []),
  ];
  const hasPowerBackup = state.equipment?.unlocks.includes("power-backup") ?? false;
  const billFailed = situation.incident === "electricity-bill" && (effectiveOutcome === "fragile" || effectiveOutcome === "failure");
  const buildingScope = state.equipment?.scope === "building";
  const powerOutage = buildingScope ? false : state.powerOutage ? false : billFailed && !hasPowerBackup;
  const theftProtected = (state.equipment?.unlocks.includes("theft-protection") ?? false)
    || guardPlayed
    || heritage?.effect === "harvest-theft-shield";
  const rawTheftLoss = situation.incident === "crop-theft" && !theftProtected ? getKqTheftLoss(effectiveOutcome) : 0;
  const security = state.warehouse && rawTheftLoss > 0 ? warehouseSecurity : undefined;
  const theftLoss = security ? getKqWarehouseProtectedTheftLoss(security, getKqTheftZones(state), rawTheftLoss) : rawTheftLoss;
  const buildingHarvestLosses = buildingScope ? getKqBuildingIncidentLosses(state, situation, effectiveOutcome) : undefined;
  const previousBuildingLosses = buildingScope ? getKqBuildingHarvestLosses(state) : {};
  const nextBuildingLosses = Object.fromEntries(Object.entries(previousBuildingLosses).map(([building, loss]) =>
    [building, Math.min(80, loss + (buildingHarvestLosses?.[building] ?? 0))]));
  const harvestLossPercent = buildingScope ? getKqBuildingLossAverage(state, nextBuildingLosses)
    : Math.min(80, (state.harvestLossPercent ?? 0) + theftLoss);
  const incidentLoss = buildingScope ? Math.round((harvestLossPercent - getKqBuildingLossAverage(state, previousBuildingLosses)) * 100) / 100 : theftLoss;
  const buildingIncidentNotices = Object.entries(buildingHarvestLosses ?? {}).flatMap(([building, loss]) => {
    if (situation.incident === "crop-theft") return [loss > 0
      ? `Entrepôt ${building} : vol, −${loss} points de rendement sur ses tentes uniquement.`
      : `Entrepôt ${building} : aucune perte liée au vol${effectiveOutcome === "failure" || effectiveOutcome === "fragile" ? ", protection active" : ""}.`];
    if (billFailed) return [loss > 0
      ? `Entrepôt ${building} : coupure sans secours solaire, −10 points de rendement sur ses tentes. Aucun dé pénalisé à l’étape suivante.`
      : `Entrepôt ${building} : la batterie solaire prend le relais, aucune perte liée à la coupure.`];
    return [];
  });
  const incidentNotices = [
    ...buildingIncidentNotices,
    ...(!buildingScope && billFailed && hasPowerBackup ? ["Panneau solaire : la batterie prend le relais, aucune coupure."] : []),
    ...(powerOutage ? ["Surcharge électrique : coupure de courant à la prochaine étape."] : []),
    ...(!buildingScope && situation.incident === "crop-theft" && theftProtected ? [
      theftAtTable && guardPlayed
        ? avoidedLoss ? `Gros molosse a évité une perte simulée de ${avoidedLoss} %. Le verdict des dés reste le même.`
          : "Gros molosse n’a pas eu à intervenir. Le lancer suffisait à éviter le vol."
        : heritage?.effect === "harvest-theft-shield"
        ? `${heritage.name} : la mémoire du gardien protège toute la récolte.`
        : guardPlayed
          ? "Gros molosse : récolte intégralement protégée."
          : `${state.equipment?.codes.map(getKqEquipmentDefinition).find((item) => item?.category === "security")?.name ?? "Sécurité"} : récolte intégralement protégée.`,
    ] : []),
    ...(!buildingScope && theftLoss > 0 && theftLoss === rawTheftLoss ? [
      theftAtTable ? `Vol simulé de ${theftLoss} % de la récolte. Aucun stock de la ferme n’est touché.`
        : `Renard à deux pattes : -${theftLoss} % sur le poids final.`,
    ] : []),
    ...(security && theftLoss < rawTheftLoss ? [`Sécurité de l’entrepôt : la perte liée au vol passe de ${rawTheftLoss} % à ${theftLoss} %${state.campaign ? " sur la surface de la campagne" : ""}.`] : []),
  ];
  const heritageEffectNotices = heritageNotices.reduce((notices, notice) => appendKqEffectNotice(notices, notice), state.effectNotices);
  const nextNotices = incidentNotices.reduce((notices, notice) => appendKqEffectNotice(notices, notice), heritageEffectNotices);
  const resolved: KqGameState = {
    ...state, phase: "resolved", xp: state.xp + xpGain, quality: state.quality + qualityDelta,
    ...(care ? { care } : {}),
    pressure: pressureAfter,
    powerOutage,
    harvestLossPercent,
    heritageUsed: failureRecovery || dryingRecovery || sparkPressureRelief ? true : state.heritageUsed,
    effectNotices: rescued && state.rulesVersion === 3 ? appendKqEffectNotice(nextNotices, "Secours de première culture : vitalité rétablie à 15, pertes conservées.") : rescued ? appendKqEffectNotice(nextNotices,
      "Secours de première culture utilisé : cette étape à 0 réussite ne compte pas pour la mort. Dés, résultat et gains inchangés.") : nextNotices,
    traits: [...state.traits, trait], combos: [...state.combos, ...newCombos], lastOutcome: effectiveOutcome,
    history: [...state.history, {
      stage: situation.stage,
      situation: situation.name,
      dice: observation ? null : state.dice,
      ...(observation ? { observation } : {}),
      total: result.total,
      target: result.target,
      outcome: effectiveOutcome,
      trait,
      dangers: result.dangers,
      sparks: result.sparks,
      pressureAfter,
      combos: newCombos,
      qualityDelta,
      xpGain,
      harvestLossPercent: incidentLoss,
      ...(buildingHarvestLosses ? { buildingHarvestLosses } : {}),
      ...(rescued ? { rescued: true } : {}),
      decision: {
        version: state.rulesVersion === 3 ? 2 : 1,
        ...(state.rulesVersion === 3 && state.care ? { care: structuredClone(state.care) } : {}),
        ...(security ? { warehouseSecurity: security } : {}),
        xp: state.xp,
        quality: state.quality,
        pressure: state.pressure,
        handCodes: [...getKqHandCodes(state)],
        usedCards: [...state.usedCards],
        playedThisStage: [...state.playedThisStage],
        preparationPlayed: state.preparationPlayed,
        reactionPlayed: state.reactionPlayed,
        revealedPest: state.revealedPest,
        cancelledDangers: state.cancelledDangers,
        rollNonce: state.rollNonce,
        bonusDie: state.bonusDie ?? null,
        heritageUsed: state.heritageUsed === true,
        heritageArmed: state.heritageArmed === true,
        powerOutage: state.powerOutage === true,
        harvestLossPercent: state.harvestLossPercent ?? 0,
      },
    }],
  };
  return (!options?.completeAllStages && (state.rulesVersion === 3 ? care?.vitality === 0 : getKqUnrescuedZeroSuccessStageCount(resolved) >= 2)) ? endKqDeadCulture(resolved) : resolved;
}

export function advanceKqStage(state: KqGameState, dryingExposure?: number, roomCrop?: KqRoomCropAdjustment, options?: { completeAllStages: boolean }): KqGameState {
  if (state.phase !== "resolved") return state;
  if (!options?.completeAllStages && (state.rulesVersion === 3 ? state.care?.vitality === 0 : getKqUnrescuedZeroSuccessStageCount(state) >= 2)) return endKqDeadCulture(state);
  if (state.stageIndex >= KQ_STAGES.length - 1) {
    const projection = getKqRunProjection(state, roomCrop);
    const { equipmentQualityBonus, projectedQuality: quality, harvestGrams } = projection;
    const dryingAir = state.cultureCycle?.dryingAir;
    const { usableGrams, spoiledGrams } = dryingAir
      ? isKqDryerExposure(dryingExposure) ? getKqDryerExposureSpoilage(harvestGrams, dryingExposure) : getKqDryerSpoilage(harvestGrams,dryingAir)
      : { usableGrams: harvestGrams, spoiledGrams: 0 };
    const equipmentNotice = equipmentQualityBonus > 0 || (state.equipment?.quantityPercent ?? 0) > 0
      ? `Matériel durable : +${equipmentQualityBonus} Qualité · récolte estimée ${harvestGrams.toLocaleString("fr-FR")} g.`
      : `Récolte estimée : ${harvestGrams.toLocaleString("fr-FR")} g.`;
    const climate = state.cultureCycle?.dryingClimate;
    const heatAromaLoss = !state.cultureCycle?.dryingMethod && climate?.version === 5 ? climate.heatAromaLoss : 0;
    return {
      ...state,
      phase: "complete",
      quality,
      ...(state.incidentVersion === 1 ? { incidentHarvestQualityBase: state.quality + equipmentQualityBonus + (state.plantReceipt?.qualityPoints ?? 0) - (roomCrop?.missingQualityPoints ?? 0) } : {}),
      ...(state.care && (state.cultureCycle?.dryingMethod || heatAromaLoss || getKqRunIncidentImpact(state)?.terpeneLoss) ? { care: {
        ...state.care, terpenes: applyKqDryingAromaLoss(
          Math.max(35, state.care.terpenes - (getKqRunIncidentImpact(state)?.terpeneLoss ?? 0) - heatAromaLoss),
          state.cultureCycle?.dryingMethod),
      } } : {}),
      equipmentQualityBonus,
      harvestGrams: usableGrams,
      ...(roomCrop && state.warehouse?.version===2 && state.warehouse.zoneId && !state.campaign ? {
        roomHarvestReceipt: {version:1 as const, zoneId:state.warehouse.zoneId, potentialGrams:roomCrop.potentialGrams,
          missingQualityPoints:roomCrop.missingQualityPoints,
          ...(roomCrop.missingLightingPercent !== undefined ? {missingLightingPercent:roomCrop.missingLightingPercent} : {})},
      } : {}),
      ...(dryingAir && state.cultureCycle ? { cultureCycle: { ...state.cultureCycle, spoiledDryGrams: spoiledGrams } } : {}),
      effectNotices: appendKqEffectNotice(roomCrop &&
        (roomCrop.missingQualityPoints > 0 || roomCrop.potentialGrams < (state.warehouse?.estimatedHarvestGrams ?? 0))
        ? appendKqEffectNotice(state.effectNotices, roomCrop.missingLightingPercent !== undefined
          ? `Éclairage : ${roomCrop.missingLightingPercent < 0.1 ? "moins de 0,1" : roomCrop.missingLightingPercent.toLocaleString("fr-FR")} % du service prévu perdu. La récolte tient compte des pannes de cette zone.`
          : "Matériel de la pièce : bonus ajusté au service réellement reçu par cette culture.")
        : state.effectNotices, equipmentNotice),
      completedAt: state.completedAt ?? new Date().toISOString(),
    };
  }
  const stageIndex = state.stageIndex + 1;
  const plantReceipt = stageIndex === 5 && state.plantCare && !state.plantReceipt
    ? settleKqPlantCare(state.plantCare,state.cultureCycle) : undefined;
  // A lot without flowers cannot enter drying or mint a battle card.
  if (plantReceipt?.mass === 0 && state.care) {
    return endKqDeadCulture({...state,plantReceipt,care:{...state.care,vitality:0}});
  }
  const nextState: KqGameState = {
    ...state, stageIndex, phase: "prepare", dice: null, bonusDie: null, effectNotices: [], cancelledDangers: 0,
    ...(plantReceipt ? {plantReceipt} : {}),
    ...(stageIndex === 5 && state.incidentSimulation
      ? { incidentSimulation: closeKqIncidentsAtHarvest(state.incidentSimulation) } : {}),
    preparationPlayed: false, reactionPlayed: false, revealedPest: null,
    playedThisStage: [], lastOutcome: null,
  };
  return observeKqCareStage({ ...nextState, handCodes: drawKqAvailableHandCodes(nextState), heritageReserveCodes: undefined }, getKqSituation(nextState));
}

export type KqRunProjection = {
  currentQuality: number;
  equipmentQualityBonus: number;
  projectedQuality: number;
  tier: string;
  nextTier: string | null;
  qualityToNextTier: number;
  successfulStages: number;
  criticalStages: number;
  legendaryRequirements: KqLegendaryRequirements | null;
  remainingStages: number;
  harvestGrams: number;
  harvestLossPercent: number;
};

export type KqTentHarvestBreakdown = {
  tentNumber: number;
  quantityPercent: number;
  grossHarvestGrams: number;
  afterLossHarvestGrams: number;
  finalHarvestGrams: number;
};

export type KqHarvestBreakdown = {
  stageQuality: number;
  equipmentQualityBonus: number;
  finalQuality: number;
  successfulStages: number;
  quantityPercent: number;
  grossHarvestGrams: number;
  harvestLossPercent: number;
  nutritionLossPercent?:number;
  dryingLossGrams?: number;
  reconciledRoom?: boolean;
  lostHarvestGrams: number;
  energyAdjustmentGrams: number;
  cultivationAdjustmentGrams?: number;
  finalHarvestGrams: number;
  tentHarvests: KqTentHarvestBreakdown[] | null;
};

/**
 * Gives the player a transparent snapshot of the existing end-of-run formula.
 * It only counts results already resolved; future stages remain deliberately
 * unknown and can still raise or lower this projection.
 */
export function getKqRunProjection(state: KqGameState, roomCrop?: KqRoomCropAdjustment): KqRunProjection {
  const cultureDead = isKqCultureDead(state);
  const successfulStages = state.history.filter((entry) => entry.outcome === "success" || entry.outcome === "critical").length;
  const equipmentQualityBonus = cultureDead ? 0 : state.phase === "complete"
    ? state.equipmentQualityBonus ?? 0
    : calculateKqEquipmentQualityBonus(state.equipment?.qualityMaxBonus ?? 0, successfulStages);
  const incidentQualityLoss = getKqRunIncidentImpact(state)?.qualityLoss ?? 0;
  const preIncidentQuality = state.quality + (state.phase === "complete" ? 0 : equipmentQualityBonus - (roomCrop?.missingQualityPoints ?? 0));
  const projectedQuality = state.phase === "complete" ? state.quality : Math.max(0, preIncidentQuality + (state.plantReceipt?.qualityPoints ?? 0) - incidentQualityLoss);
  const tierProgress = getKqHarvestTierProgress(projectedQuality, state);
  const harvestLossPercent = getKqProjectedHarvestLoss(state);
  const harvestGrams = cultureDead ? 0 : state.phase === "complete" && state.harvestGrams !== undefined
    ? state.harvestGrams
    : calculateKqInstallationHarvest(state, preIncidentQuality, successfulStages, harvestLossPercent, roomCrop?.potentialGrams).finalGrams;

  return {
    currentQuality: state.quality,
    equipmentQualityBonus,
    projectedQuality,
    tier: cultureDead ? state.plantReceipt?.mass===0 ? "Récolte perdue" : "Culture morte" : tierProgress.tier,
    nextTier: cultureDead ? null : tierProgress.nextTier,
    qualityToNextTier: cultureDead ? 0 : tierProgress.qualityToNextTier,
    successfulStages,
    criticalStages: state.history.filter(entry => entry.outcome === "critical").length,
    legendaryRequirements: cultureDead ? null : tierProgress.legendaryRequirements,
    remainingStages: state.phase === "complete" ? 0 : Math.max(0, KQ_STAGES.length - state.history.length),
    harvestGrams,
    harvestLossPercent,
  };
}

function getKqProjectedHarvestLoss(state: KqGameState) {
  let loss = state.harvestLossPercent ?? 0;
  if (state.campaign && state.warehouse?.version === 2) {
    for (const entry of state.history) {
      const security = entry.decision?.warehouseSecurity;
      if (security) loss += getKqWarehouseProtectedTheftLoss(security, state.warehouse.zones, getKqTheftLoss(entry.outcome)) - (entry.harvestLossPercent ?? 0);
    }
  }
  return Math.max(0, Math.min(80, loss));
}

/** Preserve each tent's yield cap and rounding, including legacy identical installations. */
function calculateKqInstallationHarvest(state: KqGameState, quality: number, successfulStages: number, lossPercent: number, roomPotentialGrams?: number) {
  if (state.warehouse) {
    const preparation = state.warehouse.zoneId ? state.warehousePreparations?.[state.warehouse.zoneId] : undefined;
    const effects = getKqWarehousePreparationEffects(state.warehouse.activeAreaM2, preparation);
    const rootStress = state.livingBedRootStress?.zoneId === state.warehouse.zoneId
      ? state.livingBedRootStress?.lossPercent ?? 0 : 0;
    const healthBase=(state.care?.yieldLossPercent??0)+(preparation?.waterStressLossPercent??0)+(getKqRunIncidentImpact(state)?.yieldLoss??0)+rootStress;
    const nutrition=state.warehouse.zoneId&&!state.campaign&&state.rulesVersion===3?getKqNutritionHarvest(state.cultureCycle).lossPercent:0;
    const nutritionLossPercent=Math.min(nutrition,Math.max(0,40-healthBase));
    const harvest = calculateKqWarehouseHarvest({ warehouse: roomPotentialGrams === undefined ? state.warehouse
      : { ...state.warehouse, estimatedHarvestGrams: roomPotentialGrams }, quality, successfulStages,
      inputBonusPercent: (state.care?.yieldBonusPercent ?? 0) + (state.warehouse.preparationVersion === 2 ? 0 : effects.yieldBonusPercent),
      healthLossPercent: Math.min(40, healthBase+nutritionLossPercent),
      incidentLossPercent: lossPercent,
      plantYieldPercent:state.plantReceipt?.yieldPercent });
    return { ...harvest, nutritionLossPercent, beforeCultivationGrams: harvest.finalGrams,
      finalGrams: applyKqBuddieYield(harvest.finalGrams, state.cultivationProfile) };
  }
  const buildingLosses = state.equipment?.scope === "building" ? getKqBuildingHarvestLosses(state) : null;
  const quantityBonuses = state.equipment?.tents
    ? state.equipment.tents.map(tent => ({ tentNumber: tent.tentNumber, quantityPercent: summarizeKqEquipmentLoadout(tent.codes, tent.levels).quantityPercent }))
    : Array.from({ length: getKqProductionUnits(state.equipment?.productionUnits) }, (_, index) => ({ tentNumber: index + 1, quantityPercent: state.equipment?.quantityPercent ?? 0 }));
  const tentHarvests = quantityBonuses.map(({ tentNumber, quantityPercent }) => {
    const inputBonus = state.rulesVersion === 3 ? state.care?.yieldBonusPercent ?? 0 : 0;
    const healthLoss = state.rulesVersion === 3 ? state.care?.yieldLossPercent ?? 0 : 0;
    const gross = Math.min(500, Math.round(calculateKqHarvestGrams({ quality, successfulStages, quantityPercent }) * (1 + inputBonus / 100) * 10) / 10);
    const localLoss = buildingLosses ? buildingLosses[getKqEquipmentBuildingNumber(tentNumber)] ?? 0 : lossPercent;
    const afterIncident = Math.round(gross * (1 - localLoss / 100) * (1 - healthLoss / 100) * 10) / 10;
    return {
      tentNumber,
      quantityPercent,
      grossHarvestGrams: gross,
      afterLossHarvestGrams: afterIncident,
      beforeCultivationGrams: applyKqEnergyHarvest(afterIncident, state.energy),
      finalHarvestGrams: applyKqBuddieYield(applyKqEnergyHarvest(afterIncident, state.energy), state.cultivationProfile),
    };
  });
  const totals = tentHarvests.reduce((sum, tent) => ({
    grossGrams: sum.grossGrams + tent.grossHarvestGrams,
    afterIncidentGrams: sum.afterIncidentGrams + tent.afterLossHarvestGrams,
    beforeCultivationGrams: sum.beforeCultivationGrams + tent.beforeCultivationGrams,
    finalGrams: sum.finalGrams + tent.finalHarvestGrams,
  }), { grossGrams: 0, afterIncidentGrams: 0, beforeCultivationGrams: 0, finalGrams: 0 });
  return {
    grossGrams: Math.round(totals.grossGrams * 10) / 10,
    afterIncidentGrams: Math.round(totals.afterIncidentGrams * 10) / 10,
    beforeCultivationGrams: Math.round(totals.beforeCultivationGrams * 10) / 10,
    finalGrams: Math.round(totals.finalGrams * 10) / 10,
    nutritionLossPercent:0,
    tentHarvests: tentHarvests.map(({ tentNumber, quantityPercent, grossHarvestGrams, afterLossHarvestGrams, finalHarvestGrams }) =>
      ({ tentNumber, quantityPercent, grossHarvestGrams, afterLossHarvestGrams, finalHarvestGrams })),
  };
}

/** Exact audit trail for the two formulas applied when a culture completes. */
export function getKqHarvestBreakdown(state: KqGameState): KqHarvestBreakdown {
  const cultureDead = isKqCultureDead(state);
  const successfulStages = state.history.filter((entry) => entry.outcome === "success" || entry.outcome === "critical").length;
  const equipmentQualityBonus = cultureDead ? 0 : (state.equipmentQualityBonus
    ?? calculateKqEquipmentQualityBonus(state.equipment?.qualityMaxBonus ?? 0, successfulStages));
  const incidentImpact = getKqRunIncidentImpact(state);
  const plantQuality = state.plantReceipt?.qualityPoints ?? 0;
  const beforeIncidents = state.phase === "complete" ? state.incidentHarvestQualityBase ?? state.quality : state.quality + equipmentQualityBonus + plantQuality;
  const finalQuality = state.phase === "complete" ? state.quality : Math.max(0, beforeIncidents - (incidentImpact?.qualityLoss ?? 0));
  const quantityPercent = state.equipment?.quantityPercent ?? 0;
  const harvestLossPercent = getKqProjectedHarvestLoss(state);
  const harvest = cultureDead ? { grossGrams: 0, afterIncidentGrams: 0, beforeCultivationGrams: 0, finalGrams: 0, tentHarvests: [], nutritionLossPercent:0 }
    : calculateKqInstallationHarvest(state, beforeIncidents - plantQuality, successfulStages, harvestLossPercent, state.roomHarvestReceipt?.potentialGrams);
  const { grossGrams: grossHarvestGrams, afterIncidentGrams, finalGrams: calculatedFinalGrams } = harvest;
  const finalHarvestGrams = cultureDead ? 0 : state.phase === "complete" && state.harvestGrams !== undefined
    ? state.harvestGrams
    : calculatedFinalGrams;

  const dryingLossGrams = state.cultureCycle?.spoiledDryGrams ?? 0;
  const reconciledRoom = !!state.warehouse && Math.round((finalHarvestGrams+dryingLossGrams)*10)===Math.round(calculatedFinalGrams*10);
  return {
    ...(state.warehouse ? {reconciledRoom,dryingLossGrams} : {}),
    stageQuality: finalQuality - equipmentQualityBonus,
    equipmentQualityBonus,
    finalQuality,
    successfulStages,
    quantityPercent,
    grossHarvestGrams,
    harvestLossPercent,
    ...(harvest.nutritionLossPercent>0?{nutritionLossPercent:harvest.nutritionLossPercent}:{}),
    lostHarvestGrams: Math.round(Math.max(0, grossHarvestGrams - afterIncidentGrams) * 10) / 10,
    energyAdjustmentGrams: Math.round((harvest.beforeCultivationGrams - afterIncidentGrams) * 10) / 10,
    ...(state.cultivationProfile ? { cultivationAdjustmentGrams: Math.round((calculatedFinalGrams - harvest.beforeCultivationGrams) * 10) / 10 } : {}),
    finalHarvestGrams,
    // An older saved receipt remains authoritative if its original formula differed.
    tentHarvests: !state.warehouse && finalHarvestGrams === calculatedFinalGrams ? harvest.tentHarvests : null,
  };
}
