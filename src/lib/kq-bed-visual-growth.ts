import {KQ_CULTURE_EVENTS,getKqCultureCycleView,getKqCultureEventWindow,type KqCultureCycle} from "./kanab-quest-culture-cycle";

const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const phaseLabels=["Germination","Plantule","Croissance","Premières fleurs","Fleurs en formation","Pleine floraison","Fin de floraison"] as const;
type VisualCycle=Pick<KqCultureCycle,"stage"|"events"|"harvestedAt">&Partial<KqCultureCycle>;
const ageOnOpen=[3,9,29,53,70];
const stages={
 installation:[1,8],growth:[9,28],flowering:[29,45],maturation:[46,69],harvest:[70,77],
} as const;

const fraction=(now:number,start:number,end:number)=>end>start?clamp((now-start)/(end-start)):0;

function continuousAge(cycle:VisualCycle,serverNow:number){
 if(cycle.version!==1||!cycle.plantedAt||!KQ_CULTURE_EVENTS.every((kind,i)=>cycle.events[i]?.kind===kind))return undefined;
 const full=cycle as KqCultureCycle;
 const {stage}=getKqCultureCycleView(full,serverNow);
 const index=KQ_CULTURE_EVENTS.indexOf(stage);
 const window=getKqCultureEventWindow(full,index);
 if(index===0&&serverNow<window.opensAt){
  return 1+2*fraction(serverNow,Date.parse(full.plantedAt),window.opensAt);
 }
 const following=cycle.events[index+1]&&getKqCultureEventWindow(full,index+1).opensAt;
 const endsAt=following!==undefined&&following>window.opensAt?following:window.closesAt;
 const from=ageOnOpen[index], to=following===undefined?77:ageOnOpen[index+1]-.001;
 // Die deadlines do not stop the drawing. The next visual phase still stays
 // behind the real game gate, including accelerated cycles.
 return from+(to-from)*fraction(serverNow,window.opensAt,endsAt);
}

/** Maps a confirmed simulation phase to the approved drawing's visual scale. It has no effect on the game clock. */
export function kqBedVisualGrowth(running:boolean,cycle:VisualCycle|undefined,serverNow:number|undefined,legacyStage?:string){
 if(!running||cycle?.harvestedAt)return null;
 let age=1;
 if(cycle){
  const [start,end]=stages[cycle.stage];
  const event=cycle.events.find(e=>e.kind===cycle.stage);
  const first=Date.parse(event?.opensAt??""),last=Date.parse(event?.closesAt??"");
  const fraction=Number.isFinite(serverNow)&&last>first?clamp((serverNow!-first)/(last-first)):0;
  age=(Number.isFinite(serverNow)?continuousAge(cycle,serverNow!):undefined)??(start+(end-start)*fraction);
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
