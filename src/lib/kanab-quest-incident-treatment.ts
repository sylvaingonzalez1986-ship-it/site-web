import {openKqPbiPopulation} from "./kq-pbi-population";
import {getKqCareSectors} from "./kanab-quest-care-spatial";
import {isKqBedPbiCode,kqPbiReleaseReceipt,supportsKqPbiPursuit} from "./kq-pbi-cohort";
import type {KqPbiOrigin} from "./kq-pbi-placement";
import { queueKqIncidentIntervention, queueKqUnfocusedIntervention } from "./kanab-quest-incidents";
import { kqIncidentSector } from "./kanab-quest-incident-run";
import type { KqGameState } from "./kanab-quest-game";
import type { KqCareSector } from "./kanab-quest-care-spatial";

export function kqQueueRunCare(state: KqGameState, action: string, key: string, target?: KqCareSector, decisionStage = state.stageIndex + Number(state.phase === "resolved"),origin?:KqPbiOrigin,coverage=1) {
  let simulation = state.incidentSimulation;
  if (!simulation) return;
  const whole=coverage>1;
  if(!Number.isSafeInteger(coverage)||coverage<1||coverage>1600||whole&&
    (!target||!origin||!isKqBedPbiCode(action)||!!state.campaign||
     getKqCareSectors(state).filter(s=>s.zoneId===target.zoneId).length!==coverage)){
    throw new Error("Surface du lâcher incorrecte.");
  }
  const receipt=kqPbiReleaseReceipt(key);
  if(receipt&&target&&simulation.pbiCohorts?.some(c=>c.receipt===receipt&&c.zoneId===target.zoneId))return simulation;
  let focused = false;
  for (const incident of simulation.incidents) {
    const sector = kqIncidentSector(state, incident.id);
    if (target && (!sector || sector.zoneId !== target.zoneId || !whole && (sector.x !== target.x || sector.y !== target.y))) continue;
    if (incident.pressure > 0) focused = true;
    const before:NonNullable<KqGameState["incidentSimulation"]>=simulation;
    simulation = queueKqIncidentIntervention(simulation, { id: key + ":" + incident.id, incidentId: incident.id, action, decisionStage });
    if(whole&&incident.pressure>0&&before===simulation)throw new Error("Un foyer de cette zone a déjà un soin en attente.");
  }
  if (target && !focused) simulation = queueKqUnfocusedIntervention(simulation, { id: key + ":sector", target, action });
  if(target&&isKqBedPbiCode(action)){
    if(!receipt||!simulation.pbiCohorts?.some(c=>c.receipt===receipt&&c.zoneId===target.zoneId)){
      if(receipt||origin||whole)throw new Error("Lâcher indisponible sur ce secteur. Aucune dose utilisée.");
      return simulation;
    }
    const phase=state.cultureCycle?.stage;
    const flowering=phase==="flowering"||phase==="maturation"||phase==="harvest";
    const pursue=state.rulesVersion===3&&state.incidentVersion===1&&!state.campaign&&supportsKqPbiPursuit(action);
    const population=openKqPbiPopulation(action,coverage,flowering);
    simulation={...simulation,pbiCohorts:simulation.pbiCohorts.map(c=>{
      if(c.receipt!==receipt||c.zoneId!==target.zoneId)return c;
      const immature=action==="CARE-COCCINELLA"||action==="CARE-APHIDIUS";
      return {...c,...(origin?{origin}:{}),population,...(pursue?{pursuitVersion:1 as const}:{}),...(immature?{developed:0}:{})};
    })};
  }
  return simulation;
}
