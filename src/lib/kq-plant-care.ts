import { advance, defoliate, exposure, flower, initialStudy, maxAngle, orient, section, thin, type Study } from "../components/placard/kq-four-study";
import type { KqCultureCycle } from "./kanab-quest-culture-cycle";
import type { KqGameState } from "./kanab-quest-game";

export type KqPlantCommand =
  | { kind: "orient"; key: string; angle: number }
  | { kind: "section"; key: string; level: 0 | 1 }
  | { kind: "defoliate"; id: string }
  | { kind: "thin"; key: string };
export type KqPlantRequest = {
  expectedRevision: number; expectedTick: number; expectedStageIndex: number; expectedZoneId: string; command: KqPlantCommand;
};
export type KqPlantCare = {
  version: 1; zoneId: string; revision: number;
  entries: { tick: number; command: KqPlantCommand }[];
};
export type KqPlantReceipt = {
  mass: number; controlMass: number; uniformity: number; quality: number;
  controlUniformity: number; controlQuality: number; yieldPercent: number; qualityPoints: number;
};
export const KQ_PLANT_COMMAND_LIMIT = 32;
const flowering = 18, harvest = flowering + 12;
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const integer = (value: unknown, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;

function isCommand(value: unknown): value is KqPlantCommand {
  if (!record(value)) return false;
  const count = Object.keys(value).length;
  if (value.kind === "defoliate") return count === 2 && typeof value.id === "string"
    && /^(?:base|[0-3](?::[0-3]){0,32})@[0-9]{1,2}$/.test(value.id);
  if (typeof value.key !== "string" || !/^[0-3](?::[0-3]){0,32}$/.test(value.key)) return false;
  if (value.kind === "thin") return count === 2;
  if (value.kind === "section") return count === 3 && integer(value.level, 1);
  return count === 3 && value.kind === "orient" && typeof value.angle === "number" && Math.abs(value.angle) <= maxAngle;
}

export function isKqPlantRequest(raw: unknown): raw is KqPlantRequest {
  return record(raw) && Object.keys(raw).length === 5 && integer(raw.expectedTick,harvest-1)
    && integer(raw.expectedRevision,KQ_PLANT_COMMAND_LIMIT-1)
    && integer(raw.expectedStageIndex,4) && typeof raw.expectedZoneId === "string"
    && !!raw.expectedZoneId.trim() && raw.expectedZoneId.length <= 80 && isCommand(raw.command);
}

function apply(s: Study, command: KqPlantCommand) {
  switch (command.kind) {
    case "defoliate": return defoliate(s,command.id);
    case "section": return section(s,command.key,command.level);
    case "thin": return thin(s,command.key);
    case "orient": return orient(s,command.key,command.angle);
  }
}

// No client transforms, growth, timestamps or scores. Replay is bounded even after years offline.
function replay(entries: KqPlantCare["entries"], end: number) {
  let study: Study = {...initialStudy(),stage:3,lamp:"left"};
  let tick = 0;
  function reach(target: number) {
    while (tick < target) {
      study = advance(study);
      if (++tick === flowering) study = flower(study,true);
    }
  }
  for (const entry of entries) {
    if (!record(entry) || Object.keys(entry).length !== 2 || !integer(entry.tick,harvest-1)
      || entry.tick < tick || !isCommand(entry.command)) throw new Error("invalid_plant_entry");
    reach(entry.tick);
    const next = apply(study,entry.command);
    if (next === study) throw new Error("invalid_plant_target");
    study = next;
  }
  reach(end);
  return study;
}
export function getKqPlantView(cycle: KqCultureCycle, serverNow: number, plantCare?: KqPlantCare) {
  const opening = (index: number) => Date.parse(cycle.events[index].opensAt);
  const start = opening(1), bloom = opening(2), finish = opening(4);
  const activeClock = Number.isFinite(serverNow) && start < bloom && bloom < finish;
  const scheduled = !activeClock || serverNow < start ? 0 : serverNow >= finish ? harvest :
    serverNow < bloom ? Math.floor(flowering * (serverNow-start)/(bloom-start))
      : flowering + Math.floor((harvest-flowering) * (serverNow-bloom)/(finish-bloom));
  const revision = plantCare?.revision ?? 0;
  const tick = Math.max(scheduled,plantCare?.entries.at(-1)?.tick ?? 0);
  const canAct = activeClock && !cycle.migratedAt && !cycle.harvestedAt && serverNow >= start && serverNow < finish
    && revision < KQ_PLANT_COMMAND_LIMIT;
  return {study:replay(plantCare?.entries ?? [],tick), tick, canAct, revision};
}
export function supportsKqPlantCare(state: KqGameState) {
  return state.rulesVersion === 3 && state.warehouse?.version === 2 && !!state.warehouse.zoneId
    && !state.campaign && !!state.cultureCycle && !state.cultureCycle.migratedAt && !state.cultureCycle.legacyStartedAt;
}

export function prepareKqPlantCommand(state: KqGameState, now: number, request: KqPlantRequest) {
  if (!isKqPlantRequest(request) || !supportsKqPlantCare(state) || !state.cultureCycle
    || state.warehouse?.zoneId !== request.expectedZoneId || state.cultureDead || state.phase === "complete") return null;
  const old = state.plantCare;
  const {command,expectedRevision} = request;
  if (old && old.revision === expectedRevision+1) {
    const last = old.entries[expectedRevision].command;
    if (old.entries[expectedRevision].tick === request.expectedTick && Object.entries(command).every(([k,v])=>Reflect.get(last,k)===v)) return {plantCare:old,replayed:true};
  }
  if (state.stageIndex !== request.expectedStageIndex || state.stageIndex >= 4
    || (old?.revision ?? 0) !== expectedRevision) return null;
  const {study,tick,canAct} = getKqPlantView(state.cultureCycle,now,old);
  if (!canAct || tick !== request.expectedTick || apply(study,command) === study) return null;
  const plantCare: KqPlantCare = {version:1,zoneId:request.expectedZoneId,revision:expectedRevision+1,
    entries:[...(old?.entries ?? []),{tick,command}]};
  return {plantCare,replayed:false};
}

const round = (n: number) => Math.round(n*10000)/10000;
type Score = Pick<KqPlantReceipt,"mass"|"quality"|"uniformity">;
// Repeated reads of a settled run validate the receipt against exactly the same
// gesture sequence. Cache only the numeric score and the anonymous input, never a run.
const scores = new Map<string,Score>();
function score(entries: KqPlantCare["entries"]) {
  const key = JSON.stringify(entries);
  const known = scores.get(key);
  if (known) return known;
  const {mass,quality,uniformity} = exposure(replay(entries,harvest));
  const result = {mass:round(mass),quality:round(quality),uniformity:round(uniformity)};
  if (scores.size>=64) scores.delete(scores.keys().next().value!);
  scores.set(key,result);
  return result;
}
// Fictional comparison within the already reserved room capacity. Nutrition,
// disease, power outages and drying keep their own existing accounting paths.
export function settleKqPlantCare(care: KqPlantCare): KqPlantReceipt {
  const current = score(care.entries), control = score([]);
  const ratio = control.mass > 0 ? current.mass/control.mass : 1;
  const yieldPercent = round(Math.max(-100,Math.min(5,(ratio-1)*100)));
  const qualityDelta = .75*(current.quality-control.quality)+.25*(current.uniformity-control.uniformity);
  const qualityPoints = Math.max(-2,Math.min(ratio < .5 ? 0 : 2,Math.round(qualityDelta*8))) || 0; // canonical JSON zero
  return {...current,controlMass:control.mass,controlQuality:control.quality,controlUniformity:control.uniformity,
    yieldPercent,qualityPoints};
}

export function isKqPlantSave(state: KqGameState) {
  const care = state.plantCare;
  if (care === undefined) return state.plantReceipt === undefined;
  if (!supportsKqPlantCare(state) || !record(care) || Object.keys(care).length !== 4
    || care.version !== 1 || care.zoneId !== state.warehouse?.zoneId || !integer(care.revision,KQ_PLANT_COMMAND_LIMIT)
    || !care.revision || !Array.isArray(care.entries) || care.entries.length !== care.revision) return false;
  try {
    if (state.stageIndex < 5 && !(state.stageIndex===4 && state.cultureDead && state.plantReceipt?.mass===0)) {
      replay(care.entries,0);
      return state.plantReceipt === undefined;
    }
    const expected = settleKqPlantCare(care);
    const receipt = state.plantReceipt;
    return (expected.mass>0 || state.cultureDead===true) && record(receipt) && Object.keys(receipt).length === Object.keys(expected).length
      && Object.entries(expected).every(([k,v])=>Reflect.get(receipt,k)===v);
  } catch { return false; }
}
