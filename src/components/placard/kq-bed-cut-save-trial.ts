import {initialPlantCutState,previewPlantCut,previewPlantDefoliation,type PlantCutState} from "./kq-bed-cut-graph";
import {advanceTrialBranches,freeCutSpecimen,moveTrialBranch,trialLamp} from "./kq-bed-cut-specimen";

// Isolated fixture contract. Not connected to accounts, the API, or the real work budget.
export type CutTrialScope={owner:string;zoneId:string|null;runId:string};
export type CutTrialCommand=
 | {kind:"cut";segment:string}
 | {kind:"strip";line:number}
 | {kind:"bend";shoot:string;angle:number}
 | {kind:"reading"};
type Packed=Omit<PlantCutState,"removed">&{removed:string[]};
type Receipt={requestId:string;fingerprint:string;workMinutes:number;revision:number};
export type CutTrialSnapshot={
 identity:string;version:1;revision:number;state:Packed;workMinutes:number;receipts:Receipt[];
};
export function cutTrialIdentity({owner,zoneId,runId}:CutTrialScope){
 // stageIndex, phase and the timestamp of the last update are not identity.
 return owner&&zoneId&&runId?JSON.stringify([owner,zoneId,runId]):null;
}
export function blankCutTrial(scope:CutTrialScope):CutTrialSnapshot|null{
 const identity=cutTrialIdentity(scope);
 return identity?{identity,version:1,revision:0,state:{...initialPlantCutState,removed:[]},workMinutes:0,receipts:[]}:null;
}
export function unpackCutTrial(snapshot:CutTrialSnapshot):PlantCutState{
 return {...snapshot.state,removed:new Set(snapshot.state.removed)};
}

function commandFingerprint(command:CutTrialCommand){
 switch(command.kind){
  case "cut":return JSON.stringify([command.kind,command.segment]);
  case "strip":return Number.isFinite(command.line)?JSON.stringify([command.kind,command.line]):null;
  case "bend":return Number.isFinite(command.angle)?JSON.stringify([command.kind,command.shoot,command.angle]):null;
  case "reading":return '["reading"]';
 }
}
export function applyCutTrialCommand(current:CutTrialSnapshot,scope:CutTrialScope,expectedRevision:number,requestId:string,command:CutTrialCommand){
 const unchanged=(status:"scope"|"stale"|"invalid"|"reused"|"noop")=>({status,snapshot:current,receipt:null});
 if(cutTrialIdentity(scope)!==current.identity)return unchanged("scope");
 const fingerprint=commandFingerprint(command);
 if(!fingerprint||!/^[a-zA-Z0-9._-]{1,64}$/.test(requestId))return unchanged("invalid");
 const existing=current.receipts.find(r=>r.requestId===requestId);
 if(existing)return existing.fingerprint===fingerprint?{status:"replayed",snapshot:current,receipt:existing}:unchanged("reused");
 if(expectedRevision!==current.revision)return unchanged("stale");
 const state=unpackCutTrial(current),graph=freeCutSpecimen(state);
 let next=state,workMinutes=0;
 switch(command.kind){
  case "cut":{
   if(command.segment==="tronc1"||!graph.stems.some(s=>s.id===command.segment))return unchanged("invalid");
   const cutAt=(state.limits[command.segment]??1)*.5;
   next=previewPlantCut(graph,state,{kind:"stem",id:command.segment,at:cutAt},trialLamp).after;
   break;
  }
  case "strip":{
   const strip=previewPlantDefoliation(graph,state,command.line,trialLamp);
   next=strip.after;workMinutes=strip.workMinutes;break;
  }
  case "bend":next=moveTrialBranch(state,command.shoot,command.angle);break;
  case "reading":next=advanceTrialBranches(state);break;
 }
 if(next===state)return unchanged("noop");
 const receipt={requestId,fingerprint,workMinutes,revision:current.revision+1};
 return {status:"applied",receipt,snapshot:{...current,revision:receipt.revision,
  state:{...next,removed:[...next.removed]},workMinutes:current.workMinutes+workMinutes,receipts:[...current.receipts,receipt]}};
}
