import { expect, it } from "vitest";
import { advanceKqIncidents, createKqIncidentState, getKqIncidentZoneImpact, queueKqIncidentIntervention, queueKqUnfocusedIntervention, seedKqIncident, type KqIncidentCause } from "./kanab-quest-incidents";
import { KQ_TERRALBA_EFFECTS } from "./kq-terralba-effects";
import { getKqWarehouseInputPack } from "./kanab-quest-warehouse-preparations";
import catalog from "./kq-terralba-shop.json";

const treatments=Object.entries(KQ_TERRALBA_EFFECTS);
function simulate(cause: KqIncidentCause, action?: string, at=0, through=7) {
  let state=seedKqIncident(createKqIncidentState(0),{id:"case",zoneId:"zone",cause,day:0});
  state=advanceKqIncidents(state,at,[]);
  if(action)state=queueKqIncidentIntervention(state,{id:"dose",incidentId:"case",action});
  return advanceKqIncidents(state,through,[]);
}
it.each(treatments)("makes %s useful only on the correct living incident, without recovering lost yield", (action, effect) => {
  const match=simulate(effect.target,action), reference=simulate(effect.target);
  const other = effect.target==="POTASSIUM" ? "MAGNESIUM" : "POTASSIUM";
  const wrong=simulate(other,action);
  expect(match.interventions[0]).toMatchObject({effect:"effective",dueDay:effect.delay});
  expect(match.incidents[0].pressure).toBeLessThan(reference.incidents[0].pressure);
  expect(getKqIncidentZoneImpact(match,"zone").yieldLoss).toBeLessThan(getKqIncidentZoneImpact(reference,"zone").yieldLoss);
  expect(wrong.interventions[0].effect).toBe("unmatched");
  expect(wrong.incidents[0]).toEqual(simulate(other).incidents[0]);
  const late=simulate(effect.target,action,5);
  expect(late.incidents[0].permanent.yieldLoss).toBeGreaterThanOrEqual(simulate(effect.target,undefined,0,5).incidents[0].permanent.yieldLoss);
  expect(getKqIncidentZoneImpact(match,"zone")).toMatchObject({cbdLoss:0,terpeneLoss:0});
  process.stderr.write(JSON.stringify({action,rescue:match.incidents[0].permanent.yieldLoss,control:reference.incidents[0].permanent.yieldLoss,late:late.incidents[0].permanent.yieldLoss})+"\n");
});
it.each(treatments)("makes %s counterproductive on an already salted cell, but does not invent a new problem on a healthy cell", (action,effect)=>{
  const yes=simulate("SALTS",action,0,effect.delay), no=simulate("SALTS",undefined,0,effect.delay);
  expect(yes.incidents[0].pressure-no.incidents[0].pressure).toBe(effect.saltedPenalty);
  const empty=createKqIncidentState(0);
  const treated=queueKqUnfocusedIntervention(empty,{id:"one",action,target:{zoneId:"zone",x:0,y:0}});
  const settled=advanceKqIncidents(treated,2,[]);
  expect(settled.incidents).toEqual(empty.incidents);
  expect(settled.unfocusedInterventions?.[0].effect).toBe("unmatched");
  process.stderr.write(JSON.stringify({action,saltsWithout:no.incidents[0].pressure,saltsWith:yes.incidents[0].pressure})+"\n");
});
it.each(treatments)("binds %s only to the verified exact pack, not a larger variant price", (action,effect)=>{
  const pack=getKqWarehouseInputPack(action)!;
  const entry=catalog.entries.find(e=>e.id===effect.entryId)!;
  expect(entry.variants.find(v=>v.id===effect.variantId)?.regularPriceCents).toBe(pack.packPriceCents);
  expect(pack.chargesPerPack*effect.chargeGrams).toBe(effect.target==="PHOSPHORUS"?2000:100);
  expect(entry.variants.filter(v=>v.regularPriceCents!=null)).toHaveLength(1);
});

it("keeps the faster nitrogen-specific option distinct from broad compost",()=>{
 const frass="CARE-TERRALBA-FRASS-N", compost="CARE-TERRALBA-LC1";
 const direct=simulate("NITROGEN",frass,0,1);
 const needsTime=simulate("NITROGEN",compost,0,1);
 expect(direct.interventions[0]).toMatchObject({dueDay:1,effect:"effective"});
 expect(needsTime.interventions[0]).toMatchObject({dueDay:2});
 expect(direct.incidents[0].pressure).toBeLessThan(needsTime.incidents[0].pressure);
 expect(getKqWarehouseInputPack(frass)?.packPriceCents).toBe(490);
 expect(getKqWarehouseInputPack(frass)?.chargesPerPack).toBe(10);
});
