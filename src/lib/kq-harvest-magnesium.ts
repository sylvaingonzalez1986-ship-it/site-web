import {baseLeaves,branches,type Study} from "../components/placard/kq-four-study";
import {nodalAttachments,nodalValue} from "../components/placard/kq-plant-nodal";
import type {KqGameState} from "./kanab-quest-game";
import {getKqHarvestStudyForResidues,getKqHarvestStudyForRecyclingV3} from "./kq-plant-care";

type Evidence={
  zoneId:string;
  /** Sum actually debited in the authoritative crop mineral account. */
  taken:number;
  /** Explicit disposition from the server, not a default for old records. */
  retainLeaves:boolean;
};

/** A V1 game convention, not a tissue assay: equal nominal weights per
 * standing leaf, grown axis or flowering site, with an unreturned basal
 * compartment. This is not a biomass or physical Mg estimate. */
function countTissues(study:Study){
  const axes=branches(study).filter(axis=>axis.ready);
  return {
    leaves:new Set([...baseLeaves(study),...axes.flatMap(axis=>axis.leaves)].map(leaf=>leaf.id)).size,
    structure:1+axes.length,
    flowers:axes.reduce((sum,axis)=>{
      if(!study.nodalFloral)return sum+Number(axis.bloom>0)+axis.nodes.filter(node=>node.floret>0).length;
      // The old Mg receipt works with integer *nominal compartments*, not grams.
      // Finer visual sites partition the same two lateral compartments per
      // axis; they must not multiply the resource-accounting denominator.
      const count=nodalAttachments(axis).filter(site=>nodalValue(study,site.id).bloom>0).length;
      const slots=2*(axis.pose?.tiers.length??0);
      return sum+Number(axis.bloom>0)+(slots?Math.min(2,Math.ceil(2*count/slots)):0);
    },0),
  };
}

export function previewKqHarvestMagnesium(state:KqGameState,evidence:Evidence) {
  if(evidence.zoneId!==state.warehouse?.zoneId
    ||!Number.isSafeInteger(evidence.taken)||evidence.taken<0
    ||typeof evidence.retainLeaves!=="boolean") return;
  const study=getKqHarvestStudyForResidues(state);
  if(!study)return;
  const tissues=countTissues(study);
  const total=tissues.leaves+tissues.structure+tissues.flowers;
  const retained=evidence.retainLeaves
    ? Number(BigInt(evidence.taken)*BigInt(tissues.leaves)/BigInt(total)) : 0;
  return {version:1 as const,zoneId:evidence.zoneId,taken:evidence.taken,tissues,retained,notReturned:evidence.taken-retained};
}

/** Only the server uses this transport. SQL reads Mg from the same locked
 * bed as the successful dryer release and strips this candidate. */
export function kqHarvestMgCandidate(state:KqGameState,pilotFrom:string|undefined,v3=false){
  const cutoff=pilotFrom && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(pilotFrom)
    ? Date.parse(pilotFrom) : NaN;
  const planted=Date.parse(state.cultureCycle?.plantedAt??"");
  if(!Number.isFinite(cutoff)||!Number.isFinite(planted)||planted<cutoff)return;
  const study=v3?getKqHarvestStudyForRecyclingV3(state):getKqHarvestStudyForResidues(state);
  if(!study)return;
  const {leaves,structure,flowers}=countTissues(study);
  return {version:v3?2 as const:1 as const,leaves,total:leaves+structure+flowers};
}
