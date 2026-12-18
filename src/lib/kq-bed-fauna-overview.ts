import {KQ_BED_WORM_GUILDS,KQ_BED_WORM_LABELS,type KqBedColonies,type KqBedColony,type KqBedPopulationObservation} from "./kq-medium-recipes";
export type KqFaunaFamily="worms"|"springtails"|"woodlice"|"fungi";
export type KqFaunaMark="tracked"|"introduced"|"unknown"|"absent"|"extinct"|"vacated";
const label:Record<KqFaunaMark,string>={tracked:"Suivi",introduced:"Relevé attendu",unknown:"À observer",absent:"Absent",extinct:"Éteint",vacated:"Déplacés"};

function arthropod(record:KqBedPopulationObservation|undefined,colony:KqBedColony|undefined,sample:number|undefined) {
 const state=record??(sample===0?"extinct":colony?.status==="absent"?"absent":sample?"tracked":"unknown");
 const index=(!record||state==="tracked")&&colony&&colony.points>0&&colony.capacity>0
   ?{value:colony.points,max:colony.capacity}:null;
 const info=state==="vacated"?"Déplacés":state==="extinct"?"Éteinte":state==="absent"?"Absents":state==="introduced"?"Relevé attendu"
  :index?colony?.status==="excess"?"Excédent":colony?.status==="low"?"Faible":"En équilibre"
  :state==="tracked"?"Suivis":"À observer";
 return {state,info,index};
}

export function getKqFaunaOverview(c:KqBedColonies|undefined) {
 const readings=c?.habitat;
 const wormMarks=KQ_BED_WORM_GUILDS.map(guild=>{
  const sample=readings?.wormLife?.[guild];
  const state:KqFaunaMark=c?.observation?.[guild]??(sample?.animals.length?"tracked":sample?.deaths?"extinct"
    :c?.wormGuilds?.[guild]===false?"absent":"unknown");
  return {state,name:KQ_BED_WORM_LABELS[guild].name,label:label[state]};
 });
 const followed=wormMarks.filter(m=>m.state==="tracked").length;
 const wormState:KqFaunaMark=followed?"tracked":wormMarks.some(m=>m.state==="introduced")?"introduced":wormMarks.some(m=>m.state==="unknown")?"unknown"
   :wormMarks.some(m=>m.state==="extinct")?"extinct":wormMarks.some(m=>m.state==="vacated")?"vacated":"absent";
 const fungi=c?.decomposers?.fungi;
 return {
  worms:{state:wormState,info:followed?`${followed}/3 groupes suivis`:wormState==="extinct"?"Éteints":wormState==="absent"?"Absents":label[wormState],marks:wormMarks},
  springtails:arthropod(c?.observation?.springtails,c?.springtails,readings?.arthropodLife?.springtails?.animals.length),
  woodlice:arthropod(c?.observation?.woodlice,c?.woodlice,readings?.arthropodLife?.woodlice?.animals.length),
  fungi:{state:!fungi?("unknown" as const):fungi==="absent"?("absent" as const):("tracked" as const),
   info:!fungi?"Non relevé":fungi==="absent"?"Inactif":fungi==="forming"?"S’installe":fungi==="slowed"?"Ralenti":"Actif",
   layers:readings?.mycelium},
 };
}
