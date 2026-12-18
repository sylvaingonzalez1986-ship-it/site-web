import {KQ_DIAL_MINERALS,getKqDialReadings,type KqDialReadings} from "./kq-bed-nutrient-dial";
import type {KqCultureCycle} from "./kanab-quest-culture-cycle";

export type KqFoliageTone="neutral"|"watch"|"deficient"|"recovering";
const signals=KQ_DIAL_MINERALS.map(item=>item.id);
const symbols=(ids:readonly (keyof KqDialReadings)[])=>KQ_DIAL_MINERALS.filter(item=>ids.includes(item.id)).map(item=>item.symbol).join(", ");
/** Illustration of the confirmed reading, not symptom detection or a yield rule. */
export function kqBedFoliage(cycle:KqCultureCycle|undefined,running:boolean) {
 const readings=getKqDialReadings(cycle,running);
 // A blocked reading suspends uptake without clearing an earlier deficiency.
 const deficient=signals.filter(id=>readings[id]?.deficiencyActive);
 const short=signals.filter(id=>readings[id]?.status==="short");
 const recovering=signals.filter(id=>readings[id]?.status==="recovering");
 const blocked=signals.some(id=>readings[id]?.status==="access-limited");
 const tone:KqFoliageTone=deficient.length?"deficient":short.length?"watch":recovering.length?"recovering":"neutral";
 const label=blocked&&deficient.length?`Carence simulée (${symbols(deficient)}) · absorption freinée`
  :deficient.length?`Feuillage pâli · carence simulée (${symbols(deficient)})`
  :short.length?`Feuillage sous surveillance · besoin non couvert (${symbols(short)})`
  :recovering.length?`Reprise du feuillage · besoin à nouveau couvert (${symbols(recovering)})`
  :blocked?"Absorption freinée · eau ou aération à vérifier":null;
 return {tone,label};
}
