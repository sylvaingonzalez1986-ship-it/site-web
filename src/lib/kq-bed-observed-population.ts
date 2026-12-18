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
  if(values.includes("vacated"))return "Habitants déplacés";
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

/** These are individuals carried by the saved observation, not colony points. */
export function getKqBedWormReadings(colonies: KqBedColonies) {
 return KQ_BED_WORM_GUILDS.map(guild => {
  const state = colonies.observation?.[guild];
  const animals = colonies.habitat?.wormLife?.[guild]?.animals;
  if (state === "absent") return { guild, count: null, label: "Absents" };
  if (state === "vacated") return { guild, count: 0, label: "0 · Déplacés hors du bac" };
  if (state === "extinct") return { guild, count: 0, label: "0 · Colonie éteinte" };
  if (state === "introduced") return { guild, count: null, label: "Relevé en attente" };
  if (state === "unknown" || !animals) return { guild, count: null, label: "Aucun relevé" };
  return { guild, count: animals.length, label: `${animals.length} ${animals.length > 1 ? "suivis" : "suivi"}` };
 });
}

export function describeKqMulchActivity(habitat:KqBedHabitat|undefined,percent:number|undefined) {
 if(percent===100)return "Décomposition terminée.";
 const rest=habitat?.active!==true;
 if(!habitat||rest&&(habitat.restSamples==null||habitat.water==null))return "Pas de relevé récent de la décomposition.";
 if(habitat.dryNow)return "Sol sec en moyenne : la décomposition du paillage est en pause.";
 if(habitat.airNow||(habitat.water??0)>=90)return "Peu d’air dans le bac : la décomposition ralentit.";
 return rest?"La décomposition peut continuer au repos si le sol reste humide et aéré.":"Décomposition en cours.";
}

// The journal compares complete observations, never colony points or
// individuals still waiting for their first observation after introduction.
export function getKqBedJournalCounts(colonies:KqBedColonies|undefined) {
 const groups=colonies?getKqBedWormReadings(colonies):[];
 const arthropod=(kind:"woodlice"|"springtails")=>{
  const state=colonies?.observation?.[kind];
  if(state==="vacated"||state==="extinct")return 0;
  if(state&&state!=="tracked")return undefined;
  return colonies?.habitat?.arthropodLife?.[kind]?.animals.length;
 };
 return {
  worms:groups.length===3&&groups.every(g=>g.count!==null)
   ?groups.reduce((sum,g)=>sum+g.count!,0):undefined,
  springtails:arthropod("springtails"),
  woodlice:arthropod("woodlice"),
 };
}
