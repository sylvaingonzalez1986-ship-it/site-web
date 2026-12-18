/** Visual-only trial state. Never writes to a crop, its clock, its nutrients or its yield. */
export type KqBedTrainingMode = "leaf" | "tip" | "tie";
export type KqBedTraining = { leaves: readonly string[]; tied: string | null; stake: -1 | 0 | 1; apex: 0 | 1 | 2 | 3 };
export type KqBedTrainingTarget = { id: string; tool: KqBedTrainingMode; x: number; y: number; label: string };
export const KQ_BED_TRAINING_LEAF_LIMIT = 5;
export const EMPTY_KQ_BED_TRAINING: KqBedTraining = { leaves: [], tied: null, stake: 0, apex: 0 };
export function reviseBedTraining(state: KqBedTraining, event:
  | {kind:"stake";side:-1|1}
  | {kind:"gesture";tool:KqBedTrainingMode;id:string}
  | {kind:"observation"}) {
  if (event.kind === "stake") return state.stake ? state : {...state, stake:event.side};
  if (event.kind === "observation") return state.apex === 1 || state.apex === 2 ? {...state,apex:(state.apex+1) as 2|3} : state;
  if (event.tool === "tip") return !state.apex && event.id==="apex" ? {...state,apex:1 as const} : state;
  if (event.tool === "leaf") return state.leaves.includes(event.id)||state.leaves.length>=KQ_BED_TRAINING_LEAF_LIMIT ? state : {...state,leaves:[...state.leaves,event.id]};
  if (!state.stake || state.tied || !event.id.endsWith(`/${state.stake}`)) return state;
  return {...state,tied:event.id};
}
export function nearestBedTrainingTarget(targets: readonly KqBedTrainingTarget[], tool: KqBedTrainingMode, x:number,y:number,radius:number) {
  let nearest:KqBedTrainingTarget|undefined, distance=radius;
  for (const target of targets) {
    if(target.tool!==tool) continue;
    const d=Math.hypot(target.x-x,target.y-y);
    if(d<distance){distance=d;nearest=target;}
  }
  return nearest;
}
