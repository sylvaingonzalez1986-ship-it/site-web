import { kqGameDeadlineMs } from "./kanab-quest-game-clock";
import { KQ_GAME_DAY_MS } from "./kanab-quest-business";
import type { KqCannabinoidTotals } from "./kanab-quest-care";
import { KQ_WAREHOUSE_SIMULATION } from "./kanab-quest-warehouse";

/** Versioned game balancing only: these values do not describe real varieties. */
type KqBuddieCultivationProfileV1 = {
  version: 1;
  buddieCode: string;
  rarity: "common" | "silver" | "gold" | "epic" | "legendary";
  archetype: "yield" | "balanced" | "expression";
  yieldFactor: number;
  cannabinoidTargets: KqCannabinoidTotals;
  terpenePotentialPercent: number;
  terpeneNotes: [string, string];
};

export type KqBuddieCultivationProfileV2 = Omit<KqBuddieCultivationProfileV1, "version"> & {
  version: 2;
  development: {
    flowering: "age" | "photoperiod";
    installationDay: number;
    growthDay: number;
    indoorFloweringDay: number;
    minimumOutdoorFloweringDay: number;
    outdoorFloweringAugustDay: number;
    maturationAfterFloweringDays: number;
    harvestAfterFloweringDays: number;
    waterDeficitSensitivity: number;
    waterExcessSensitivity: number;
  };
};

export type KqBuddieCultivationProfile = KqBuddieCultivationProfileV1 | KqBuddieCultivationProfileV2;
export type KqCultivationMode = "indoor" | "outdoor" | "greenhouse";
export type KqCultivationContext = { mode: KqCultivationMode; plantedOn: string; controlledLighting?: boolean };

// Immutable v2 game hypotheses. Profile identities and production targets still come from v1.
const developmentV2 = {
  yield: {
    flowering: "photoperiod", installationDay: 8, growthDay: 24, indoorFloweringDay: 55,
    minimumOutdoorFloweringDay: 39, outdoorFloweringAugustDay: 18,
    maturationAfterFloweringDays: 33, harvestAfterFloweringDays: 59,
    waterDeficitSensitivity: 1.2, waterExcessSensitivity: 0.9,
  },
  balanced: {
    flowering: "photoperiod", installationDay: 7, growthDay: 21, indoorFloweringDay: 44,
    minimumOutdoorFloweringDay: 34, outdoorFloweringAugustDay: 8,
    maturationAfterFloweringDays: 29, harvestAfterFloweringDays: 50,
    waterDeficitSensitivity: 0.85, waterExcessSensitivity: 0.9,
  },
  expression: {
    flowering: "age", installationDay: 6, growthDay: 18, indoorFloweringDay: 34,
    minimumOutdoorFloweringDay: 34, outdoorFloweringAugustDay: 0,
    maturationAfterFloweringDays: 24, harvestAfterFloweringDays: 44,
    waterDeficitSensitivity: 1, waterExcessSensitivity: 1.2,
  },
} as const satisfies Record<KqBuddieCultivationProfileV1["archetype"], KqBuddieCultivationProfileV2["development"]>;

/** Window lengths use simulated days; an occurrence ends at the closing boundary. */
export const KQ_CULTIVATION_EVENTS = [
  { id: "installation", label: "Installation", windowDays: 6 },
  { id: "growth", label: "Croissance", windowDays: 7 },
  { id: "flowering", label: "Transition florale", windowDays: 6 },
  { id: "maturation", label: "Maturation", windowDays: 8 },
  { id: "harvest", label: "Récolte", windowDays: 10 },
] as const;
export type KqCultivationEventId = typeof KQ_CULTIVATION_EVENTS[number]["id"];
export type KqCultivationWindow = { id: KqCultivationEventId; stageIndex: number; opensDay: number; closesDay: number };

const families = ["cbd", "cbg", "thc", "cbdv", "thcv", "cbc", "cbn"] as const;
const round = (value: number) => Math.round(value * 10_000) / 10_000;
const notes = ["Agrumes", "Pin", "Fruits rouges", "Bois", "Fleurs", "Épices", "Menthe", "Terre"];

/** Keep this v1 recipe immutable; future balancing requires another version.
 * Each identity has its own small variation. The three specializations exchange
 * simulated quantity for expression. Rarity adds at most 4% to either budget,
 * without changing dice, shared care, XP, or the warehouse's reserved capacity. */
function createProfile(cardNumber: number): KqBuddieCultivationProfileV1 {
  const rarity = cardNumber === 1 ? "legendary" : cardNumber <= 4 ? "epic"
    : cardNumber <= 9 ? "gold" : cardNumber <= 19 ? "silver" : "common";
  const rank = { common: 0, silver: 1, gold: 2, epic: 3, legendary: 4 }[rarity];
  const specialization = (cardNumber - 1) % 3;
  const archetype = (["yield", "balanced", "expression"] as const)[specialization];
  const individuality = ((cardNumber * 17) % 53) / 52;
  const expression = (0.88 + specialization * 0.1 + individuality * 0.015) * (1 + rank / 100);
  return {
    version: 1,
    buddieCode: `HH2026-${String(cardNumber).padStart(3, "0")}`,
    rarity,
    archetype,
    yieldFactor: round(Math.min(1, (0.96 - specialization * 0.08 + individuality * 0.012) * (1 + rank / 100))),
    cannabinoidTargets: {
      cbd: round((9 + (cardNumber % 4) * 1.4) * expression),
      cbg: round((0.7 + ((cardNumber * 3) % 7) * 0.23) * expression),
      thc: round((0.1 + (cardNumber % 5) * 0.02) * expression),
      cbdv: round((0.12 + ((cardNumber * 5) % 9) * 0.035) * expression),
      thcv: round((0.01 + (cardNumber % 3) * 0.01) * expression),
      cbc: round((0.22 + (cardNumber % 6) * 0.035) * expression),
      cbn: 0,
    },
    terpenePotentialPercent: round((1.5 + specialization * 0.65 + individuality * 0.12) * (1 + rank / 100)),
    terpeneNotes: [notes[(cardNumber - 1) % notes.length], notes[(cardNumber + 2) % notes.length]],
  };
}

/** A fresh snapshot is returned so callers cannot mutate the catalogue. */
export function getKqBuddieCultivationProfile(code: string, version?: 1): KqBuddieCultivationProfileV1;
export function getKqBuddieCultivationProfile(code: string, version: 2): KqBuddieCultivationProfileV2;
export function getKqBuddieCultivationProfile(code: string, version: 1 | 2): KqBuddieCultivationProfile;
export function getKqBuddieCultivationProfile(code: string, version: 1 | 2 = 1): KqBuddieCultivationProfile {
  if (!/^HH2026-\d{3}$/.test(code)) throw new Error("Buddie inconnu pour ce profil de simulation.");
  const cardNumber = Number(code.slice(-3));
  if (cardNumber < 1 || cardNumber > 52) throw new Error("Buddie inconnu pour ce profil de simulation.");
  const profile = createProfile(cardNumber);
  if (version === 1) return profile;
  const template = developmentV2[profile.archetype];
  const offset = (cardNumber * 7) % 5 - 2;
  return {
    ...profile,
    version: 2,
    development: {
      ...template,
      indoorFloweringDay: template.indoorFloweringDay + offset,
      minimumOutdoorFloweringDay: template.minimumOutdoorFloweringDay + offset,
      outdoorFloweringAugustDay: template.flowering === "photoperiod" ? template.outdoorFloweringAugustDay + offset : 0,
    },
  };
}

/** Exact version validation keeps imported saves from inventing stronger profiles. */
export function isKqBuddieCultivationProfile(value: unknown): value is KqBuddieCultivationProfile {
  if (!value || typeof value !== "object") return false;
  const profile = value as Record<string, unknown>;
  if ((profile.version !== 1 && profile.version !== 2) || typeof profile.buddieCode !== "string") return false;
  let expected: KqBuddieCultivationProfile;
  try { expected = getKqBuddieCultivationProfile(profile.buddieCode, profile.version); } catch { return false; }
  if (!profile.cannabinoidTargets || typeof profile.cannabinoidTargets !== "object") return false;
  const targets = profile.cannabinoidTargets as Record<string, unknown>;
  return Object.keys(profile).length === Object.keys(expected).length
    && profile.rarity === expected.rarity && profile.archetype === expected.archetype
    && profile.yieldFactor === expected.yieldFactor
    && profile.terpenePotentialPercent === expected.terpenePotentialPercent
    && Array.isArray(profile.terpeneNotes) && profile.terpeneNotes.length === 2
    && profile.terpeneNotes.every((note, index) => note === expected.terpeneNotes[index])
    && Object.keys(targets).length === families.length
    && families.every(family => targets[family] === expected.cannabinoidTargets[family])
    && (expected.version === 1 || matchesDevelopment(profile.development, expected.development));
}

function matchesDevelopment(value: unknown, expected: KqBuddieCultivationProfileV2["development"]): boolean {
  if (!value || typeof value !== "object") return false;
  const fields = value as Record<string, unknown>;
  return Object.keys(fields).length === Object.keys(expected).length
    && Object.entries(expected).every(([key, target]) => fields[key] === target);
}

const CIVIL_DAY_MS = 24 * 60 * 60 * 1000;
const REAL_HOUR_MS = 60 * 60 * 1000;

/** Resolve the first eligible simulated seasonal window in the northern hemisphere. */
function getSeasonalFloweringDay(plantedOn: string, development: KqBuddieCultivationProfileV2["development"]): number {
  const plantedAt = Date.parse(`${plantedOn}T00:00:00.000Z`);
  if (!Number.isFinite(plantedAt) || new Date(plantedAt).toISOString().slice(0, 10) !== plantedOn) {
    throw new Error("Date de mise en culture invalide.");
  }
  const eligibleAt = plantedAt + development.minimumOutdoorFloweringDay * CIVIL_DAY_MS;
  const year = new Date(eligibleAt).getUTCFullYear();
  const seasonStart = Date.UTC(year, 7, development.outdoorFloweringAugustDay);
  const seasonEnd = Date.UTC(year, 9, 1);
  const transitionAt = eligibleAt < seasonEnd
    ? Math.max(eligibleAt, seasonStart)
    : Date.UTC(year + 1, 7, development.outdoorFloweringAugustDay);
  return (transitionAt - plantedAt) / CIVIL_DAY_MS;
}

export function getKqCultivationSchedule(profile: KqBuddieCultivationProfile, context: KqCultivationContext): KqCultivationWindow[] {
  const { development } = profile.version === 2 ? profile : getKqBuddieCultivationProfile(profile.buddieCode, 2);
  const controlled = context.mode === "indoor" || (context.mode === "greenhouse" && context.controlledLighting === true);
  const floweringDay = development.flowering === "age" || controlled
    ? development.indoorFloweringDay
    : getSeasonalFloweringDay(context.plantedOn, development);
  const milestoneDays = [development.installationDay, development.growthDay, floweringDay,
    floweringDay + development.maturationAfterFloweringDays, floweringDay + development.harvestAfterFloweringDays];
  return KQ_CULTIVATION_EVENTS.map(({ id, windowDays }, stageIndex) => ({
    id, stageIndex, opensDay: milestoneDays[stageIndex], closesDay: milestoneDays[stageIndex] + windowDays,
  }));
}

const selectionTraits = {
  yield: { demand: "Soutenue", strength: "Récolte généreuse", sensitivity: "Manque d’eau" },
  balanced: { demand: "Souple", strength: "Tolère les écarts d’eau", sensitivity: "Excès d’eau marqué" },
  expression: { demand: "Vigilante", strength: "Cycle rapide", sensitivity: "Excès d’eau" },
} as const;

export function getKqCultivationWaterLimits(profile: KqBuddieCultivationProfileV2) {
  const { waterDeficitSensitivity, waterExcessSensitivity } = profile.development;
  return {
    deficitAtPercent: Math.round(35 * waterDeficitSensitivity),
    excessAtPercent: Math.round(90 - (waterExcessSensitivity - 1) * 25),
  };
}

/** Server time at the proposed sowing. Never infer the world clock from the age of a crop. */
export type KqCultivationClock = { nowMs: number; cutoverMs?: number };
export function getKqCultivationClock(nowMs: number, cutoverAt?: string | null): KqCultivationClock | undefined {
  if (!Number.isFinite(nowMs)) return;
  if (cutoverAt == null) return { nowMs };
  const cutoverMs = Date.parse(cutoverAt);
  return Number.isFinite(cutoverMs) ? { nowMs, cutoverMs } : undefined;
}

export function getKqCultivationSelection(profile: KqBuddieCultivationProfile, context: KqCultivationContext & { clock?: KqCultivationClock },
  zone?: { areaM2: number; estimatedHarvestGrams: number }) {
  const windows = getKqCultivationSchedule(profile, context);
  const durationDays = windows[windows.length - 1].opensDay;
  const currentProfile = profile.version === 2 ? profile : getKqBuddieCultivationProfile(profile.buddieCode, 2);
  return {
    durationDays,
    realHours: context.clock
      ? (kqGameDeadlineMs(context.clock.nowMs, durationDays * KQ_GAME_DAY_MS, context.clock.cutoverMs) - context.clock.nowMs) / REAL_HOUR_MS
      : durationDays * KQ_GAME_DAY_MS / REAL_HOUR_MS,
    referenceDryGramsPerM2: applyKqBuddieYield(KQ_WAREHOUSE_SIMULATION.estimatedDryGramsPerM2, profile),
    estimatedDryGrams: zone && zone.areaM2 > 0 ? applyKqBuddieYield(zone.estimatedHarvestGrams, profile) : undefined,
    ...getKqCultivationWaterLimits(currentProfile),
    ...selectionTraits[profile.archetype],
  };
}

/** Applied once, before the final receipt is frozen. A profile never adds mass. */
export function applyKqBuddieYield(grams: number, profile?: KqBuddieCultivationProfile): number {
  return profile ? Math.round(grams * profile.yieldFactor * 10) / 10 : grams;
}
