import {kqPbiReleaseReceipt} from "./kq-pbi-cohort";
import type {KqPbiOrigin} from "./kq-pbi-placement";
import { queueKqIncidentIntervention, queueKqUnfocusedIntervention } from "./kanab-quest-incidents";
import { kqIncidentSector } from "./kanab-quest-incident-run";
import type { KqGameState } from "./kanab-quest-game";
import type { KqCareSector } from "./kanab-quest-care-spatial";

export function kqQueueRunCare(state: KqGameState, action: string, key: string, target?: KqCareSector, decisionStage = state.stageIndex + Number(state.phase === "resolved"),origin?:KqPbiOrigin) {
  let simulation = state.incidentSimulation;
  if (!simulation) return;
  let focused = false;
  for (const incident of simulation.incidents) {
    const sector = kqIncidentSector(state, incident.id);
    if (target && (!sector || sector.zoneId !== target.zoneId || sector.x !== target.x || sector.y !== target.y)) continue;
    if (incident.pressure > 0) focused = true;
    simulation = queueKqIncidentIntervention(simulation, { id: key + ":" + incident.id, incidentId: incident.id, action, decisionStage });
  }
  if (target && !focused) simulation = queueKqUnfocusedIntervention(simulation, { id: key + ":sector", target, action });
  if(origin&&target){
    const receipt=kqPbiReleaseReceipt(key);
    if(!receipt||!simulation.pbiCohorts?.some(c=>c.receipt===receipt&&c.zoneId===target.zoneId))
      throw new Error("Lâcher indisponible sur ce secteur. Aucune dose utilisée.");
    simulation={...simulation,pbiCohorts:simulation.pbiCohorts.map(c=>c.receipt===receipt&&c.zoneId===target.zoneId&&!c.origin?{...c,origin}:c)};
  }
  return simulation;
}
