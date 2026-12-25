export const KQ_BED_COMPANION_NAMES = {
  basil: "Basilic", alyssum: "Alysson maritime", thyme: "Thym", marigold: "Œillet d’Inde", "white-clover":"Trèfle blanc",
} as const;
export type KqBedCompanionSpecies = keyof typeof KQ_BED_COMPANION_NAMES;
export type KqBedCompanionContainer = "bed" | "pot";
export const KQ_BED_COMPANION_STAGES = {
  seedling:"Jeune plant",growing:"En croissance",flowering:"En fleurs",senescent:"En fin de vie",
} as const;
export type KqBedPlacement={x:number;layer:0|1|2;y?:number};
export type KqBedCompanion = {
  id:string;species:KqBedCompanionSpecies;container:KqBedCompanionContainer;position:number;
  stage:keyof typeof KQ_BED_COMPANION_STAGES;biomass:number;cover:number;roots:number;flowers:number;water:number|null;
  plantedAt:string;shadedByStraw?:boolean;rootLayer?:0|1|2;placement?:KqBedPlacement;
};
export type KqCompanionCutPreview = { companionId:string; matterPoints:number; nitrogenMilliPoints:number|null };
export type KqCompanionCutReceipt = KqCompanionCutPreview & { id:string; species:KqBedCompanionSpecies; at:string; disposition:"keep"|"outside" };
export type KqCompanionCutReading = { previews:KqCompanionCutPreview[]; history:KqCompanionCutReceipt[] };
/** The book tracks only simulated organic N. No estimate of unmeasured P, K or Mg. */
export function formatKqCutNitrogen(value:number|null|undefined) {
 if(typeof value!=="number"||!Number.isSafeInteger(value)||value<0)return null;
 return new Intl.NumberFormat("fr-FR",{maximumFractionDigits:3}).format(value/1000);
}
export type KqBedCompanionOptions = {potCents:number;prices:Partial<Record<KqBedCompanionSpecies,number>>};
export const KQ_BED_COMPANION_POSITION = ["Bord gauche","À gauche","À droite","Bord droit"] as const;
export const KQ_BED_COMPANION_HINTS:Record<KqBedCompanionSpecies,string>={
 basil:"Nouveaux semis en intérieur · Dès 30 points de biomasse, un basilic en croissance ou en fleurs peut prévenir une arrivée de pucerons si l’humidité convient. Effet non cumulable, sans action sur un foyer installé.",
 alyssum:"Couvre la surface en s’étalant. Les fleurs ne font pas apparaître d’auxiliaire.",
 thyme:"Petit couvert persistant. Aucun effet antipuceron activé.",
 marigold:"Couvert dressé. Pas d’effet contre un ravageur absent du jeu.",
 "white-clover":"Couvre le sol et partage l’eau. La coupe reste sur place et rend de l’azote en se décomposant.",
};
export function isKqBedCompanionSpecies(value:unknown):value is KqBedCompanionSpecies {
 return typeof value==="string"&&Object.hasOwn(KQ_BED_COMPANION_NAMES,value);
}


export function describeKqCompanionWater(p:KqBedCompanion) {
 if(p.water===null)return "Eau non relevée";
 const reserve=p.container==="pot"?"Réserve du pot":p.rootLayer===1?"Eau au milieu":p.rootLayer===2?"Eau au fond":"Eau en surface";
 return `${reserve} : ${p.water}/100`;
}

export function describeKqCompanionNeed(p:KqBedCompanion) {
 if(p.stage==="senescent")return p.container==="bed"?"En fin de vie : la matière retourne au bac à mesure qu’elle se décompose.":"En fin de vie : retire la plante pour libérer le pot.";
 if(p.water===null)return null;
 if(p.water<38)return p.container==="pot"?"Réserve basse : tu peux arroser le pot.":"Racines au sec : compare les couches avant d’arroser.";
 if(p.water>88)return "Réserve très humide : vérifie l’aération avant un nouvel apport.";
 return null;
}


export const KQ_BED_PLANT_ANCHORS=[115,300,700,885] as const;
export function kqBedPlantX(p:Pick<KqBedCompanion,"placement"|"position">) {
 return p.placement?.x??KQ_BED_PLANT_ANCHORS[p.position]??500;
}
export function kqBedPlantPositionLabel(p:Pick<KqBedCompanion,"placement"|"position">) {
 return p.placement?`${Math.round(p.placement.x/10)} % depuis la gauche`:KQ_BED_COMPANION_POSITION[p.position];
}
