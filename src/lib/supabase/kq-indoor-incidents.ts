import "server-only";
import { KQ_LEGACY_GAME_DAY_MS, kqGameDeadlineMs } from "../kanab-quest-game-clock";
import { kqDay } from "../kanab-quest-incident-run";
import { kqIncidentArrivals } from "../kanab-quest-incident-schedule";
import {createKqIncidentCalendarV2} from "../kq-incident-calendar-v2";
import { createKqIncidentState, type KqIncidentState } from "../kanab-quest-incidents";

/**
 * Server-only rule for a newly sown indoor zone. Its aphid slot now represents
 * Myzus persicae. The private appointment records that choice at sowing,
 * independently of the plants present. Never call this when restoring a run.
 */
export function createKqIndoorIncidents(
  businessStartedAt: string, plantedAt: number, cutoverMs: number | undefined, seedKey: number,
  pilot?:{calendarV2:boolean;harvestAt?:number},
): KqIncidentState {
  const day = kqDay(businessStartedAt, plantedAt, cutoverMs);
  const simulation: KqIncidentState = {
    ...createKqIncidentState(day), seedKey, extendedSchedule: true, soilSchedule: true, nutritionNeedsEvidence: true,
  };
  if(pilot?.calendarV2&&cutoverMs!==undefined&&cutoverMs<=plantedAt&&Number.isFinite(pilot.harvestAt)){
    const plan=createKqIncidentCalendarV2(seedKey,day,kqDay(businessStartedAt,pilot.harvestAt!,cutoverMs));
    if(plan)simulation.calendarV2=plan;
  }
  const arrival = kqIncidentArrivals(simulation, day).find(a=>a.cause==="APHIDS");
  if (arrival?.cause === "APHIDS") {
    // Use the incident calendar's day boundary, even for mid-day sowing or
    // a speed change between sowing and exposure. SQL freezes eligibility then.
    const at = kqGameDeadlineMs(Date.parse(businessStartedAt), (arrival.day - 1) * KQ_LEGACY_GAME_DAY_MS, cutoverMs);
    simulation.basilArrival = { day: arrival.day, at: new Date(at).toISOString() };
  }
  return simulation;
}
