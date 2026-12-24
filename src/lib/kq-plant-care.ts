import { isNodalFlowerModel, nodalAttachments, withNodalFlowerModel } from "../components/placard/kq-plant-nodal";
import { naturalStudy, natural } from "../components/placard/kq-plant-habit";
import { advance, branches, defoliate, exposure, flower, illuminate, initialStudy, maxAngle, orient, section, thin, type Study } from "../components/placard/kq-four-study";
import type { KqCultureCycle } from "./kanab-quest-culture-cycle";
import type { KqGameState } from "./kanab-quest-game";
import { kqPlantEnvironment } from "./kq-plant-environment";

export type KqPlantCommand =
  | { kind: "orient"; key: string; angle: number }
  | { kind: "section"; key: string; level: 0 | 1 }
  | { kind: "defoliate"; id: string }
  | { kind: "thin"; key: string };
export const KQ_INITIAL_BETA_GENERATION = "beta-initial";
export type KqPlantRequest = {
  expectedRevision: number; expectedTick: number; expectedStageIndex: number; expectedZoneId: string;
  expectedGeneration: string; command: KqPlantCommand;
};
type Entry = {tick:number; command:KqPlantCommand};
type Checkpoint = {tick:number; study:Study; control:Study};
export type KqPlantCheckpoint = {version:2; zoneId:string; revision:number; checkpoint:Checkpoint; last:Entry};
export type KqPlantCare = KqPlantCheckpoint;
export type KqPlantReceipt = {
  mass: number; controlMass: number; uniformity: number; quality: number;
  controlUniformity: number; controlQuality: number; yieldPercent: number; qualityPoints: number;
};
const flowering = 18, harvest = flowering + 12;
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const integer = (value: unknown, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= max;
const axis = /^[0-3](?::[0-3])*$/;
const leaf = /^(?:base|[0-3](?::[0-3])*)@[0-9]{1,2}$/;
const withinRequest = (value: unknown, pattern: RegExp): value is string =>
  typeof value === "string" && value.length<=768 && pattern.test(value);
const number = (value:unknown) => typeof value==="number"&&Number.isFinite(value)&&value>=0;

export function isKqPlantGeneration(value:unknown):value is string {
  return typeof value==="string"&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
}
function isCommand(value: unknown): value is KqPlantCommand {
  if (!record(value)) return false;
  const count = Object.keys(value).length;
  if (value.kind === "defoliate") return count === 2 && withinRequest(value.id,leaf);
  if (!withinRequest(value.key,axis)) return false;
  if (value.kind === "thin") return count === 2;
  if (value.kind === "section") return count === 3 && integer(value.level, 1);
  return count === 3 && value.kind === "orient" && typeof value.angle === "number" && Math.abs(value.angle) <= maxAngle;
}

export function isKqPlantRequest(raw: unknown): raw is KqPlantRequest {
  return record(raw) && Object.keys(raw).length === 6 && integer(raw.expectedTick,harvest-1)
    && integer(raw.expectedRevision,Number.MAX_SAFE_INTEGER-1) && isKqPlantGeneration(raw.expectedGeneration)
    && integer(raw.expectedStageIndex,3) && typeof raw.expectedZoneId === "string"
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
function isEntry(value:unknown):value is Entry {
  return record(value)&&Object.keys(value).length===2&&integer(value.tick,harvest-1)&&isCommand(value.command);
}

function clock(cycle:KqCultureCycle) {
  const opening = (index: number) => Date.parse(cycle.events[index]?.opensAt ?? "");
  return {start:opening(1), bloom:opening(2), finish:opening(4)};
}
function readingAt(cycle:KqCultureCycle,tick:number) {
  const {start,bloom,finish}=clock(cycle);
  return tick<=flowering?start+Math.ceil(tick*(bloom-start)/flowering):
    bloom+Math.ceil((tick-flowering)*(finish-bloom)/(harvest-flowering));
}
function makePlant(cycle?:KqCultureCycle):Study {
 const study=naturalStudy(initialStudy());
 return cycle?.plantModelVersion===2?withNodalFlowerModel(study):study;
}
function matchesPlantModel(care:KqPlantCare,cycle:KqCultureCycle){
 const nodal=cycle.plantModelVersion===2;
 return Boolean(care.checkpoint.study.nodalFloral)===nodal&&Boolean(care.checkpoint.control.nodalFloral)===nodal;
}
function directAt(study:Study,cycle:KqCultureCycle,at:number,powerOutage:boolean) {
  // Instantaneous illumination only affects the preview, not accumulated work.
  return illuminate(study,powerOutage||kqPlantEnvironment(cycle,at).directLight===false?"off":"center");
}
function reach(checkpoint:Checkpoint,end:number,cycle?:KqCultureCycle):Checkpoint {
  let {tick,study,control}=checkpoint;
  while (tick<end) {
    const next=tick+1;
    const at=cycle?readingAt(cycle,next):0;
    const env=cycle?kqPlantEnvironment(cycle,at):{vigor:1,directLight:true};
    const lamp=env.directLight===false?"off":"center";
    function step(plant:Study) {
      // The stage switch precedes the reading and any gesture at the boundary,
      // both on the next live request and when catching up after absence.
      if(next===flowering) plant=flower(plant,true);
      return advance(illuminate(plant,lamp),env.vigor);
    }
    study=step(study);control=step(control);tick=next;
  }
  return {tick,study,control};
}
function fromStart(cycle?:KqCultureCycle):Checkpoint {return {tick:0,study:makePlant(cycle),control:makePlant(cycle)};}
function checkpointAt(cycle:KqCultureCycle,plantCare:KqPlantCare|undefined,tick:number) {
  if(plantCare&&!matchesPlantModel(plantCare,cycle))throw new Error("kq_plant_model_mismatch");
  return reach(plantCare?.checkpoint??fromStart(cycle),tick,cycle);
}

export function getKqPlantView(cycle: KqCultureCycle, serverNow: number, plantCare?: KqPlantCare, powerOutage=false) {
  const {start,bloom,finish}=clock(cycle);
  const activeClock = Number.isFinite(serverNow) && start < bloom && bloom < finish;
  const scheduled = !activeClock || serverNow < start ? 0 : serverNow >= finish ? harvest :
    serverNow < bloom ? Math.floor(flowering * (serverNow-start)/(bloom-start))
      : flowering + Math.floor((harvest-flowering) * (serverNow-bloom)/(finish-bloom));
  const revision = plantCare?.revision ?? 0;
  const previousTick=plantCare?.checkpoint.tick;
  const tick = Math.max(scheduled,previousTick ?? 0);
  const canAct = activeClock && !cycle.migratedAt && !cycle.harvestedAt && serverNow >= start && serverNow < finish;
  const reached=checkpointAt(cycle,plantCare,tick);
  return {study:directAt(reached.study,cycle,serverNow,powerOutage), control:reached.control, tick, scheduled, canAct, revision};
}

const foliarSurface = (study: Study) => exposure(study).leaves.reduce((total, leaf) => total + leaf.surface, 0);

export function getKqRootDemandPermille(cycle: KqCultureCycle, care: KqPlantCare, index: number, at: number) {
  if (index < 1 || index > 3) return undefined;
  // Use the matched control, including for crops started under the older geometry.
  const view = getKqPlantView(cycle, at, care);
  if (care.checkpoint.tick > view.scheduled) return undefined;
  const witness = foliarSurface(view.control);
  if (!(witness > 0)) return undefined;
  const current = foliarSurface(view.study);
  // Use geometric surface, not captured light. A tie does not change demand
  // instantly; only eventual new growth does. The floor is maintenance.
  return Math.max(250, Math.min(1250, Math.round(1000 * current / witness)));
}

// Read the same end-of-cycle architecture as the botanical receipt, without
// touching its format or advance rules. The balance caller must bind the run.
export function getKqHarvestStudyForResidues(state:KqGameState):Study|undefined {
  const {cultureCycle,plantCare,plantReceipt,warehouse}=state;
  if (!supportsKqPlantCare(state)||!cultureCycle||!plantCare||plantCare.zoneId!==warehouse?.zoneId
    ||state.stageIndex<5||state.cultureDead||!plantReceipt||!(plantReceipt.mass>0)) return;
  return checkpointAt(cultureCycle,plantCare,harvest).study;
}

// V3 only: an untouched new game plant has the same deterministic visual
// architecture as the cutaway. There is no invented history or real assay.
export function getKqHarvestStudyForRecyclingV3(state:KqGameState):Study|undefined {
  const {cultureCycle,plantCare}=state;
  if(plantCare) return getKqHarvestStudyForResidues(state);
  if(!supportsKqPlantCare(state)||!cultureCycle||state.stageIndex<5||state.cultureDead||!cultureCycle.harvestedAt)return;
  return checkpointAt(cultureCycle,undefined,harvest).study;
}

export function supportsKqPlantCare(state: KqGameState) {
  return state.rulesVersion === 3 && state.warehouse?.version === 2 && !!state.warehouse.zoneId
    && !state.campaign && !!state.cultureCycle && !state.cultureCycle.migratedAt && !state.cultureCycle.legacyStartedAt;
}

function sameCommand(a:KqPlantCommand,b:KqPlantCommand) {
  return a.kind===b.kind&&Object.entries(a).every(([k,v])=>Reflect.get(b,k)===v);
}
export function prepareKqPlantCommand(state: KqGameState, now: number, request: KqPlantRequest) {
  if (!isKqPlantRequest(request) || !supportsKqPlantCare(state) || !state.cultureCycle
    || state.warehouse?.zoneId !== request.expectedZoneId || state.cultureDead || state.phase === "complete") return null;
  const old = state.plantCare;
  if(old&&!matchesPlantModel(old,state.cultureCycle))return null;
  const {command,expectedRevision} = request;
  if (old && old.revision===expectedRevision+1 &&
      old.last.tick===request.expectedTick && sameCommand(command,old.last.command)) return {plantCare:old,replayed:true};
  if (state.stageIndex !== request.expectedStageIndex || state.stageIndex >= 4
    || (old?.revision ?? 0) !== expectedRevision) return null;
  const {study,tick,canAct} = getKqPlantView(state.cultureCycle,now,old,state.powerOutage===true);
  if (!canAct || tick !== request.expectedTick) return null;
  const next=apply(study,command);
  if(next===study) return null;
  const reached=checkpointAt(state.cultureCycle,old,tick);
  const plantCare:KqPlantCheckpoint={version:2,zoneId:request.expectedZoneId,revision:expectedRevision+1,
    checkpoint:{...reached,study:next},last:{tick,command}};
  return {plantCare,replayed:false};
}

const round = (n: number) => Math.round(n*10000)/10000;
type Score = Pick<KqPlantReceipt,"mass"|"quality"|"uniformity">;
function score(study:Study):Score {
  const {mass,quality,uniformity}=exposure(study);
  return {mass:round(mass),quality:round(quality),uniformity:round(uniformity)};
}
// Both runs encounter the same recorded environment. The difference is the
// effect of plant care, not a second nutrient, light-service or incident tax.
export function settleKqPlantCare(care: KqPlantCare, cycle?:KqCultureCycle): KqPlantReceipt {
  if(cycle&&!matchesPlantModel(care,cycle))throw new Error("kq_plant_model_mismatch");
  const pair=reach(care.checkpoint,harvest,cycle);
  const current=score(pair.study),control=score(pair.control);
  const ratio = control.mass > 0 ? current.mass/control.mass : 1;
  const yieldPercent = round(Math.max(-100,Math.min(5,(ratio-1)*100)));
  const qualityDelta = .75*(current.quality-control.quality)+.25*(current.uniformity-control.uniformity);
  const qualityPoints = Math.max(-2,Math.min(ratio < .5 ? 0 : 2,Math.round(qualityDelta*8))) || 0;
  return {...current,controlMass:control.mass,controlQuality:control.quality,controlUniformity:control.uniformity,
    yieldPercent,qualityPoints};
}

function isStudy(study:unknown,allowNodalTrial=false):study is Study {
  if(!record(study)||!integer(study.stage,3)||typeof study.flowering!=="boolean"
    || !["center","off"].includes(String(study.lamp)) || !number(study.transition) || !number(study.wound)) return false;
  // No transforms, markup or arbitrary keys are accepted in a checkpoint.
  const allowed=new Set([...Object.keys(initialStudy()),"nodalFloral"]);
  if(Object.keys(study).some(key=>!allowed.has(key))) return false;
  for(const name of ["progress","blooms","wake","ages","induction","fill"]){
    const map=study[name];
    if(!record(map)||Object.entries(map).some(([key,value])=>!axis.test(key)||!number(value)))return false;
  }
  // Legacy saves never stored elongation on any of the four primary axes.
  // Reject partial tuples. An intact axis must never silently disappear.
  const roots=["0","1","2","3"].map(id=>(study.progress as Record<string,number>)[id]);
  if(roots.some(v=>v!==undefined)&&!roots.every(v=>v>=1&&v<=7))return false;
  if(!record(study.angles)||Object.entries(study.angles).some(([key,value])=>
    !axis.test(key)||typeof value!=="number"||!Number.isFinite(value)||Math.abs(value)>maxAngle))return false;
  if(!record(study.cuts)||Object.entries(study.cuts).some(([key,value])=>
    !axis.test(key)||!record(value)||!integer(value.level,1)||!number(value.readings)
    ||(value.frozen!==undefined&&!number(value.frozen))
    ||(value.modern!==undefined&&value.modern!==true)
    ||(value.recut!==undefined&&(value.recut!==true||value.modern!==true||value.level!==0))))return false;
  for(const [name,pattern] of [["removed",leaf],["thinned",axis]] as const) {
    const values=study[name];
    if(!Array.isArray(values)||values.some(value=>typeof value!=="string"||!pattern.test(value)))return false;
  }
  if(!record(study.lightHistory)||Object.entries(study.lightHistory).some(([key,value])=>
    !axis.test(key)||!record(value)||!number(value.first)||(value.first as number)>1||!integer(value.streak,2)))return false;
  if(!record(study.florets)||!Object.entries(study.florets).every(([key,value])=>
    axis.test(key)&&record(value)&&[value.induction,value.bloom,value.fill].every(number)))return false;
  if(study.nodalFloral===undefined)return true;
  if(!allowNodalTrial||!isNodalFlowerModel(study.nodalFloral)||Object.keys(study.florets).length||roots.some(v=>v===undefined))return false;
  // Only sites attached to the saved geometry are accepted. Legacy checkpoints
  // are not upgraded and never run the trial model.
  const possible=new Set(branches(study as unknown as Study).flatMap(nodalAttachments).map(n=>n.id));
  return Object.entries(study.nodalFloral.sites).every(([id,f])=>possible.has(id)&&.5*(f.induction+f.bloom)<=Number(study.transition));
}
function validCheckpoint(raw:unknown,allowNodalTrial:boolean):raw is KqPlantCheckpoint {
  return record(raw)&&Object.keys(raw).length===5&&raw.version===2&&typeof raw.zoneId==="string"
    &&!!raw.zoneId.trim()&&raw.zoneId.length<=80&&integer(raw.revision,Number.MAX_SAFE_INTEGER)&&raw.revision>0
    &&isEntry(raw.last)&&record(raw.checkpoint)&&Object.keys(raw.checkpoint).length===3
    &&raw.checkpoint.tick===raw.last.tick&&isStudy(raw.checkpoint.study,allowNodalTrial)&&isStudy(raw.checkpoint.control,allowNodalTrial)
    &&natural(raw.checkpoint.study)===natural(raw.checkpoint.control)
    &&Boolean(raw.checkpoint.study.nodalFloral)===Boolean(raw.checkpoint.control.nodalFloral);
}
export function isKqPlantCheckpoint(raw:unknown,cycle?:KqCultureCycle):raw is KqPlantCheckpoint {
 return validCheckpoint(raw,cycle?.plantModelVersion===2)&&(!cycle||matchesPlantModel(raw,cycle));
}
// Private trial fixture only, without an authoritative cycle marker.
export function isKqNodalTrialCheckpoint(raw:unknown):raw is KqPlantCheckpoint {
 return validCheckpoint(raw,true);
}
export function isKqPlantSave(state: KqGameState) {
  const care = state.plantCare;
  if(state.cultureCycle?.plantModelVersion===2&&!supportsKqPlantCare(state))return false;
  if (care === undefined) return state.plantReceipt === undefined;
  if (!supportsKqPlantCare(state)||!isKqPlantCheckpoint(care,state.cultureCycle)||care.zoneId!==state.warehouse?.zoneId) return false;
  try {
    if (state.stageIndex < 5 && !(state.stageIndex===4 && state.cultureDead && state.plantReceipt?.mass===0)) {
      return state.plantReceipt === undefined;
    }
    const expected = settleKqPlantCare(care,state.cultureCycle);
    const receipt = state.plantReceipt;
    return (expected.mass>0 || state.cultureDead===true) && record(receipt) && Object.keys(receipt).length === Object.keys(expected).length
      && Object.entries(expected).every(([k,v])=>Reflect.get(receipt,k)===v);
  } catch { return false; }
}
