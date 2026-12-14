import {KQ_BED_WORM_GUILDS,type KqBedColonies,type KqBedHabitat} from "./kq-medium-recipes";

export function getKqBedPopulationSummary(colonies:KqBedColonies|undefined, legacyPresent:boolean) {
 const states=colonies?.observation;
 const groups=[colonies?.worms,colonies?.springtails,colonies?.woodlice];
 if(states) {
  const values=Object.values(states);
  const measurable=[["epigeic",colonies?.worms],["springtails",colonies?.springtails],["woodlice",colonies?.woodlice]] as const;
  if(values.includes("tracked"))return measurable.some(([kind,group])=>states[kind]==="tracked"&&group?.status==="steady")?"En équilibre":"Faune présente";
  if(values.includes("introduced"))return "Premier relevé en attente";
  if(values.includes("unknown"))return "Faune à observer";
  if(values.includes("extinct"))return "Colonies éteintes";
  return "Aucune colonie";
 }
 if(groups.some(group=>group?.status==="steady"))return "En équilibre";
 return legacyPresent||groups.some(group=>group&&group.points>0)?"Faune présente":"Aucune colonie";
}

export function getKqBedWormGroupCount(colonies:KqBedColonies) {
 return KQ_BED_WORM_GUILDS.filter(g=>{
  const observation=colonies.observation?.[g];
  return observation?observation==="introduced"||observation==="tracked"||observation==="unknown"&&colonies.wormGuilds?.[g]===true:
   colonies.wormGuilds?.[g]&&(colonies.habitat?.wormLife?.[g]?.animals.length??1)>0;
 }).length;
}

export function describeKqMulchActivity(habitat:KqBedHabitat|undefined,percent:number|undefined) {
 if(percent===100)return "Décomposition terminée.";
 const rest=habitat?.active!==true;
 if(!habitat||rest&&(habitat.restSamples==null||habitat.water==null))return "Pas de relevé récent de la décomposition.";
 if(habitat.dryNow)return "Sol sec en moyenne : la décomposition du paillage est en pause.";
 if(habitat.airNow||(habitat.water??0)>=90)return "Peu d’air dans le bac : la décomposition ralentit.";
 return rest?"La décomposition peut continuer au repos si le sol reste humide et aéré.":"Décomposition en cours.";
}
