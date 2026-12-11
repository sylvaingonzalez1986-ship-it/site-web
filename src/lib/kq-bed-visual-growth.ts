import type {KqCultureCycle} from "./kanab-quest-culture-cycle";

const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const phaseLabels=["Germination","Plantule","Croissance","Premières fleurs","Fleurs en formation","Pleine floraison","Fin de floraison"] as const;
type VisualCycle=Pick<KqCultureCycle,"stage"|"events"|"harvestedAt">;
const stages={
 installation:[1,8],growth:[9,28],flowering:[29,45],maturation:[46,69],harvest:[70,77],
} as const;

/** Maps a confirmed simulation phase to the approved drawing's visual scale. It has no effect on the game clock. */
export function kqBedVisualGrowth(running:boolean,cycle:VisualCycle|undefined,serverNow:number|undefined,legacyStage?:string){
 if(!running||cycle?.harvestedAt)return null;
 let age=1;
 if(cycle){
  const [start,end]=stages[cycle.stage];
  const event=cycle.events.find(e=>e.kind===cycle.stage);
  const first=Date.parse(event?.opensAt??""),last=Date.parse(event?.closesAt??"");
  const fraction=Number.isFinite(serverNow)&&last>first?clamp((serverNow!-first)/(last-first)):0;
  age=start+(end-start)*fraction;
 }else if(legacyStage){
  age=/récolte/i.test(legacyStage)?77:/maturation/i.test(legacyStage)?62:/flor|fleur/i.test(legacyStage)?33:/croissance/i.test(legacyStage)?22:/enracinement/i.test(legacyStage)?5:1;
 }
 const phase=[0,3,9,29,39,53,70].reduce((current,from,index)=>age>=from?index:current,0);
 const smooth=(x:number)=>{const a=clamp(x);return a*a*(3-2*a);};
 return {phase,label:phaseLabels[phase],seed:1-smooth((age-1)/3),shoot:smooth((age-1)/32),
  primary:smooth((age+1.5)/25),branch:(birth:number,duration:number)=>smooth((age-birth)/duration),
  flower:smooth((age-28)/28),late:smooth((age-66)/12),
  blossom:(delay:number)=>{
   const a=Math.max(0,age-delay);
   const amounts=[smooth((a-29)/7),smooth((a-37)/10),smooth((a-49)/10),smooth((a-66)/12)];
   return amounts.map((fraction,i)=>({opacity:fraction*(1-(amounts[i+1]??0)),scale:.62+.38*fraction}));
  }};
}
