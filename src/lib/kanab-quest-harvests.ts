import type { KqOfficialFlower, KqStorageSnapshot } from "./kanab-quest-api";
import { normalizeKqFlowerTrim, type KqFlowerTrim } from "./kanab-quest-flower-trim";
import { getKqTrimPresentation } from "./kanab-quest-jury-readiness";

export type KqHarvestState = "overflow" | "storage" | "trim" | "trim-check" | "jury" | "queued" | "duel" | "curing" | "ready" | "empty";
export type KqHarvestMarketSection = "sales" | "dashboard";
export type KqHarvestRow = {
  id: string;
  name: string;
  state: KqHarvestState;
  drying?: NonNullable<KqStorageSnapshot["dryingTransfers"]>[number];
  flower?: KqOfficialFlower;
  lot?: KqStorageSnapshot["lots"][number];
};
const order: Record<KqHarvestState, number> = { overflow: 0, storage: 1, "trim-check": 2, trim: 3, jury: 4, duel: 5, queued: 6, ready: 7, curing: 8, empty: 9 };
const knownAmount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

export function isKqHarvestBeforeJury(lot: Pick<StorageLot, "flowerStatus"|"individualJury">) {
  return !lot.individualJury && lot.flowerStatus !== "burned";
}

/** The journey stage stays available even when surplus takes priority in the list. */
export function getKqHarvestStep(status: string, projection?: StorageLot["projection"], trim?: KqFlowerTrim): Exclude<KqHarvestState, "overflow"> {
  if (!["available", "queued", "locked", "burned"].includes(status)) return "storage";
  if (status === "queued") return "queued";
  if (status === "locked") return "duel";
  const total = projection?.capacity?.totalUnits;
  if (status === "burned" && total === 0) return "empty";
  if (!projection || !["ready", "curing"].includes(projection.stage)) return "storage";
  if (status === "burned" && (!knownAmount(total) || !knownAmount(projection.capacity?.overflowUnits))) return "storage";
  if (projection.stage === "curing") return "curing";
  if (status === "available") {
    const progress = normalizeKqFlowerTrim(trim);
    if (progress.status === "unknown") return "trim-check";
    if (progress.status !== "ready") return "trim";
  }
  return status === "burned" ? "ready" : "jury";
}

function harvestState(status: string, projection?: StorageLot["projection"], trim?: KqFlowerTrim): KqHarvestState {
  const overflow = projection?.capacity?.overflowUnits;
  if (knownAmount(overflow) && overflow > 0) return "overflow";
  return getKqHarvestStep(status, projection, trim);
}

export function isKqHarvestAtJury(row: KqHarvestRow) {
  if (row.drying) return false;
  const step = getKqHarvestStep((row.lot?.individualJury ? "burned" : row.lot?.flowerStatus) ?? row.flower?.status ?? "unknown", row.lot?.projection ?? row.flower?.storage, row.lot ? row.lot.trim : row.flower?.trim);
  return step === "jury" || step === "queued" || step === "duel";
}

/** An empty jury list can still have a next step. Preserve the urgency
 * order of the harvest list and never suggest resubmitting a graded lot. */
export function getKqJuryBlocker(rows: readonly KqHarvestRow[], serverNow?: string) {
  const candidates = rows.filter(row => row.drying
    ? !row.lot && !row.flower
    : !row.lot?.individualJury && (row.lot?.flowerStatus ?? row.flower?.status) === "available"
      && row.lot?.projection.capacity?.totalUnits !== 0 && row.state !== "empty");
  const { todo } = getKqHarvestFilters(candidates, serverNow, () => false);
  return todo[0] ?? candidates[0];
}

export type KqHarvestFilter = "all" | "todo" | "jury";

/** Filters are presentation only. The server still checks the lot at every action. */
export function getKqHarvestFilters(rows: readonly KqHarvestRow[], serverNow: string | undefined, juryReady: (row: KqHarvestRow) => boolean) {
  const now = Date.parse(serverNow ?? "");
  const jury = rows.filter(juryReady);
  const todo = rows.filter(row => {
    if (row.drying) return Date.parse(row.drying.readyAt) <= now;
    if (row.state === "curing") {
      const { status } = normalizeKqFlowerTrim(row.lot ? row.lot.trim : row.flower?.trim);
      return (row.lot?.flowerStatus ?? row.flower?.status) === "available" && (status === "required" || status === "in-progress");
    }
    return row.state !== "empty" && row.state !== "queued" && row.state !== "duel";
  });
  return { all: rows, todo, jury };
}

type HarvestAction = { destination: "storage"; label: string }
  | { destination: "trim"; label: string }
  | { destination: "arena"; label: string }
  | { destination: "market"; label: string; section: KqHarvestMarketSection };

export function getKqHarvestActions(row: KqHarvestRow, individualOnly = false): HarvestAction[] {
  if (row.drying) return [];
  const status = (row.lot?.individualJury ? "burned" : row.lot?.flowerStatus) ?? row.flower?.status ?? "unknown";
  const trim = getKqTrimPresentation(row.lot ? row.lot.trim : row.flower?.trim);
  const step = getKqHarvestStep(status, row.lot?.projection ?? row.flower?.storage, row.lot ? row.lot.trim : row.flower?.trim);
  const overflow = row.state === "overflow";
  const actions: HarvestAction[] = [];
  if (overflow) actions.push({ destination: "storage", label: "Protéger le surplus" });
  if (status === "available" && trim.status !== "ready") actions.push({ destination: "trim", label: trim.buttonLabel });
  if (step === "jury" || step === "queued" || step === "duel") {
    if (!(step === "jury" && overflow && row.lot)) actions.push(
      individualOnly ? { destination: "storage", label: step === "jury" && row.lot ? "Présenter au jury" : "Vérifier le lot" }
        : step === "jury" && row.lot ? {destination:"storage",label:"Présenter au jury individuel"} : { destination: "arena", label: step === "jury" ? "Présenter au jury" : "Suivre le duel" });
  } else if (step === "empty") {
    actions.push({ destination: "market", section: "dashboard", label: "Voir mon stock en vente" });
  } else if (status === "burned" && (step === "ready" || step === "curing")) {
    actions.push({ destination: "market", section: "sales", label: step === "ready" && !overflow ? "Préparer la vente" : "Voir l’offre grossiste" });
  }
  if (!overflow && !actions.some(action=>action.destination==="storage") && step !== "empty" && (row.lot || !isKqHarvestAtJury(row))) {
    actions.push({ destination: "storage", label: step === "storage" ? "Vérifier le stockage" : isKqHarvestAtJury(row) ? "Voir le stockage" : "Gérer le stockage" });
  }
  return actions;
}

/** Explain the gate without turning a forecast into a confirmed jury entry. */
export function getKqHarvestJuryCue(row: KqHarvestRow, serverNow?: string) {
  const projection = row.lot?.projection ?? row.flower?.storage;
  const status = (row.lot?.individualJury ? "burned" : row.lot?.flowerStatus) ?? row.flower?.status;
  if (status !== "available") return null;
  const trim = normalizeKqFlowerTrim(row.lot ? row.lot.trim : row.flower?.trim);
  if (projection?.stage === "curing") {
    const readyAt = Date.parse(projection.readyAt);
    const received = Date.parse(serverNow ?? projection.serverNow ?? "");
    const checking = Number.isFinite(received) && readyAt <= received;
    return {
      message: checking ? "L’heure prévue est passée. Le jeu doit encore confirmer la fin de l’affinage."
        : trim.status === "ready" ? "Le trim est terminé. Le jury attend la fin de l’affinage."
        : trim.status === "unknown" ? "Le jury attend la fin de l’affinage et la confirmation du trim."
        : "Le jury attend la fin de l’affinage. Tu peux faire le trim (retirer les petites feuilles) pendant ce temps.",
      date: !checking && Number.isFinite(readyAt) ? projection.readyAt : null,
    };
  }
  if (projection?.stage !== "ready") return { message: "Vérifie l’état de l’affinage avant de passer au jury.", date: null };
  if (trim.status === "ready") return { message: "Affinage et trim terminés. Le jury individuel évalue ce lot sans duel. Tu gardes ton stock.", date: null };
  return {
    message: trim.status === "unknown" ? "L’affinage est terminé. Le jeu doit encore confirmer le trim avant le jury."
      : "L’affinage est terminé. Termine le trim (retire les petites feuilles) pour accéder au jury.",
    date: null,
  };
}

type KqHarvestJourneyDeadline = { label: string; value: string };

/** A single recommended action. The existing per-lot routes remain available as alternatives. */
export function getKqHarvestJourney(row: KqHarvestRow, serverNow?: string, individualOnly = false) {
  const projection = row.lot?.projection ?? row.flower?.storage;
  const trim = normalizeKqFlowerTrim(row.lot ? row.lot.trim : row.flower?.trim);
  const candidates = getKqHarvestActions(row, individualOnly);
  const received = Date.parse(serverNow ?? projection?.serverNow ?? "");
  const future = (value: string | null | undefined): value is string =>
    typeof value === "string" && Number.isFinite(received) && Date.parse(value) > received;
  let primary = candidates[0];
  let reason: string | null = null;
  let deadline: KqHarvestJourneyDeadline | null = null;
  let state: string | undefined;
  switch (row.state) {
    case "overflow": {
      state = "Surplus à protéger";
      const exposed = projection?.capacity?.overflowUnits;
      reason = knownAmount(exposed) && exposed > 0
        ? `${(exposed / 10).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g équiv. fleurs sans contenant.`
        : "Une partie du lot reste sans contenant.";
      const cutoff = projection?.capacity?.overflowDeadlineAt;
      if (future(cutoff)) deadline = { label: "Échéance du surplus", value: cutoff };
      break;
    }
    case "storage":
      primary = candidates.find(action => action.destination === "storage") ?? primary;
      reason = "Le stockage doit être confirmé avant la suite.";
      break;
    case "curing": {
      const readyAt = projection?.readyAt;
      if (future(readyAt)) deadline = { label: "Fin d’affinage prévue", value: readyAt };
      else reason = "La fin de l’affinage reste à confirmer.";
      if (trim.status === "unknown" || trim.status === "ready") {
        primary = candidates.find(action => action.destination === "storage") ?? primary;
      }
      break;
    }
    case "trim": {
      const completed = trim.completedGrams, total = trim.totalGrams;
      reason = trim.status === "in-progress" && completed !== null && total !== null
        ? `${completed.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g sur ${total.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g trimés.`
        : "Le jury attend la fin du trim.";
      break;
    }
    case "trim-check": reason = "Le trim doit être confirmé avant le jury."; break;
    case "jury": reason = row.lot ? individualOnly ? "Présente ce lot au jury individuel. Ta note ouvre les offres sans consommer le stock." : "Fais calculer la note de vente au Stockage, sans duel." : individualOnly ? "Le rangement du lot reste à confirmer avant le jury." : "Retrouve cette Fleur dans l’ancien jury."; break;
    case "queued": reason = individualOnly ? "Ancienne file en attente de libération. Ton stock est conservé ; vérifie le lot." : "Le jeu recherche un adversaire. Ton stock est conservé."; break;
    case "duel": reason = individualOnly ? "Ancienne rencontre en attente de reprise. Aucun nouveau duel ne t’est demandé." : "La vente s’ouvrira après le verdict."; break;
    case "ready": reason = "Compare les offres de ce lot avant de vendre."; break;
    case "empty": reason = "Les paquets déjà préparés restent dans ton stock en vente."; break;
  }
  const alternatives = candidates.filter(action => action !== primary);
  if (primary?.destination === "storage" && row.state === "curing") {
    primary = { ...primary, label: deadline ? "Suivre l’affinage" : "Vérifier l’affinage" };
  }
  return { primary, alternatives, reason, deadline, state };
}

type StorageLot = KqStorageSnapshot["lots"][number];
export type KqStorageHarvestAdvice = { kind: "curing"; lot: StorageLot; readyAt: string }
  | { kind: "overflow" | "ready" | "refresh"; lot: StorageLot; readyAt: null };

function storagePriority(lot: StorageLot) {
  return (lot.projection.capacity?.overflowUnits ?? 0) > 0 ? 0 : lot.projection.stage === "ready" ? 1 : 2;
}

function storageDate(lot: StorageLot) {
  const date = storagePriority(lot) === 0 ? lot.projection.capacity?.overflowDeadlineAt : lot.projection.readyAt;
  const timestamp = typeof date === "string" ? Date.parse(date) : NaN;
  return Number.isFinite(timestamp) ? timestamp : Number.POSITIVE_INFINITY;
}

/** Surface the next useful lot without advancing its state on the player's device. */
export function getKqStorageHarvestOverview(storage: KqStorageSnapshot | null): {
  lots: StorageLot[];
  advice: KqStorageHarvestAdvice | null;
} {
  const lots = [...(storage?.lots ?? [])].sort((a, b) => {
    const priority = storagePriority(a) - storagePriority(b);
    if (priority) return priority;
    const left = storageDate(a), right = storageDate(b);
    return left === right ? 0 : left < right ? -1 : 1;
  });
  const lot = lots[0];
  const serverNow = storage ? Date.parse(storage.serverNow) : NaN;
  if (!lot || !Number.isFinite(serverNow)) return { lots, advice: null };

  const { projection } = lot;
  const overflow = projection.capacity?.overflowUnits;
  let advice: KqStorageHarvestAdvice;
  if (typeof overflow === "number" && overflow > 0) advice = { kind: "overflow", lot, readyAt: null };
  else if (projection.stage === "ready" && overflow === 0) advice = { kind: "ready", lot, readyAt: null };
  else if (projection.stage === "curing" && Number.isFinite(Date.parse(projection.readyAt)) && Date.parse(projection.readyAt) > serverNow) {
    advice = { kind: "curing", lot, readyAt: projection.readyAt };
  } else advice = { kind: "refresh", lot, readyAt: null };
  return { lots, advice };
}

/** Keep one identity per harvest, and use server state rather than the device clock. */
export function getKqHarvestRows(flowers: readonly KqOfficialFlower[], storage: KqStorageSnapshot | null): KqHarvestRow[] {
  const rows = new Map<string, KqHarvestRow>();
  for (const lot of storage?.lots ?? []) {
    const state = harvestState(lot.individualJury?"burned":lot.flowerStatus, lot.projection, lot.trim);
    rows.set(lot.flowerId, { id: lot.flowerId, name: lot.varietyName, state, lot });
  }
  for (const flower of flowers) {
    if (flower.status === "burned" || rows.has(flower.id)) continue;
    rows.set(flower.id, { id: flower.id, name: flower.varietyName, state: harvestState(flower.status, flower.storage, flower.trim), flower });
  }
  // /flowers can be unavailable or limited to its latest 40 entries.
  // A confirmed storage record takes precedence during a transfer.
  for (const drying of storage?.dryingTransfers ?? []) {
    const row = rows.get(drying.flowerId);
    if (row?.lot) continue;
    rows.set(drying.flowerId, { ...row, id: drying.flowerId, name: drying.varietyName, state: "storage", drying });
  }
  return [...rows.values()].sort((a, b) => order[a.state] - order[b.state]);
}
