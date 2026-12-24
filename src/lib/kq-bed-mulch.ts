import {KQ_LEGACY_GAME_DAY_MS} from "./kanab-quest-game-clock";

export const KQ_MULCH_LABELS = {
 residues:"Résidus du bac", leaves:"Feuilles mortes", straw:"Paille de céréales", chips:"Broyat de feuillus", jute:"Toile de jute",
 "kitchen-compost":"Compost de cuisine", "garden-greens":"Fanes du jardin", "coffee-compost":"Marc composté",
 "terralba-alfalfa":"Luzerne en pellets", "terralba-nettle":"Ortie en feuille",
 "terralba-horsetail":"Prêle coupée", "terralba-comfrey":"Consoude en pellets",
} as const;
export type KqMulchCode = keyof typeof KQ_MULCH_LABELS;
export type KqMulchOrigin = "stock"|"collect"|"buy";
/** Quantities are in m² of game coverage. Only the server quotes a top-up. */
export type KqMulchTopUp = {remainingPercent:number;addedPercent:number} & (
 | {reason:"full"|"limit"|"expired"|"care"|"mixed"}
 | {percent:number;quantity:number;units:number;offers:Partial<Record<KqMulchOrigin,{cents:number;minutes:number}>>}
);
export type KqMulchNutrients = {n:number;p:number;k:number};
export type KqMulchOption = {priceCents:number|null;collectMinutes:number|null;days:number;releaseShape?:number;slow:number;matter:number;food:number;nutrients?:KqMulchNutrients};
/** The catalogue uses 86 400 reference seconds, a crop day 14 400.
 * Round the fauna-adjusted duration before conversion, as the RPC does.
 * Dates of installed layers always come directly from the bed. */
export function getKqMulchCultureDays(rule:KqMulchOption,fast=false) {
 const duration=fast&&rule.matter>0?Math.ceil(rule.days*.75):rule.days;
 return duration*86_400_000/KQ_LEGACY_GAME_DAY_MS;
}
export const KQ_MULCH_DESCRIPTIONS: Record<KqMulchCode,string> = {
 residues:"Recycle les restes de récolte. Le retour d’azote et de phosphore est progressif dans le jeu.",
 leaves:"Litière transformée rapidement dans le jeu, à renouveler plus souvent.",
 straw:"Protège du dessèchement. Une partie du potassium revient avant le gros de la décomposition dans le jeu.",
 chips:"Couverture durable. La matière se transforme lentement et restitue peu de nutriments à court terme dans le jeu.",
 "kitchen-compost":"Épluchures et restes végétaux déjà compostés. Restitution équilibrée, sans effet immédiat.",
 "garden-greens":"Restes végétaux à récupérer. Ils se décomposent assez vite, mais protègent peu du dessèchement.",
 "coffee-compost":"Marc déjà composté, pas du marc frais. Surtout de l’azote dans la simulation.",
 "terralba-alfalfa":"Pellets végétaux : se ramollissent et se décomposent. Dans le jeu, surtout de l’azote à terme.",
 "terralba-nettle":"Feuilles sèches coupées : un dépôt végétal, pas un purin. Les fragments se transforment progressivement.",
 "terralba-horsetail":"Tiges sèches et fibreuses : surtout de la couverture dans ce modèle. Silice non mesurée.",
 "terralba-comfrey":"Feuilles séchées en pellets. Dans le jeu, dépôt surtout potassique à terme ; pas une correction immédiate.",
 jute:"Couverture à retirer après usage. Aucun apport nutritif n’est simulé pour la toile.",
};
export function getKqMulchQuote(rule:KqMulchOption,area:number,origin:KqMulchOrigin,storing=false) {
 if ((origin==="buy"&&rule.priceCents===null)||(origin==="collect"&&rule.collectMinutes===null)||(origin==="stock"&&storing)) return null;
 const raw=(origin==="buy"?15:origin==="collect"?(rule.collectMinutes??0)+15*area:0)+(storing?0:15*area);
 return {cents:origin==="buy"?(rule.priceCents??0)*area:0,minutes:Math.ceil(raw/30)*30};
}
export function formatKqMulchTime(minutes:number) {
 const h=Math.floor(minutes/60), m=minutes%60;
 return h>0?`${h} h${m?` ${m}`:""}`:`${m} min`;
}

/** Ecology notes, not additional effects or a source of numeric values. */
export const KQ_MULCH_ECOLOGY:Record<KqMulchCode,{workers:string;returnToSoil:string}> = {
 residues:{
  workers:"Les vers et les cloportes fragmentent les débris. Bactéries et champignons poursuivent la décomposition.",
  returnToSoil:"La matière est recyclée dans le bac. Les nutriments déjà restitués ne sont pas ajoutés une deuxième fois."
 },
 leaves:{
  workers:"Les cloportes préfèrent souvent les feuilles déjà ramollies. Les champignons et les bactéries décomposent les fragments.",
  returnToSoil:"La litière restitue peu à peu des nutriments. La vitesse dépend notamment de la feuille et de l’humidité."
 },
 straw:{
  workers:"Les microbes, dont les champignons, dégradent les tiges fibreuses. Leur présence ne garantit pas une libération rapide d’azote.",
  returnToSoil:"Elle protège d’abord de l’évaporation. Dans le jeu, du potassium peut revenir avant la grosse décomposition."
 },
 chips:{
  workers:"Les champignons décomposent lentement le bois. Les petits fragments deviennent accessibles à d’autres décomposeurs.",
  returnToSoil:"Couverture durable qui restitue peu de nutriments à court terme dans le jeu."
 },
 jute:{
  workers:"La toile n’alimente pas les décomposeurs dans cette simulation.",
  returnToSoil:"Elle couvre le sol : aucun nutriment libéré dans le jeu."
 },
 "kitchen-compost":{
  workers:"Les épluchures ont déjà été transformées en compost. Les microbes continuent à dégrader ce qui reste décomposable.",
  returnToSoil:"Un retour progressif de N, P et K dans le bac. Les proportions dépendent du mélange : les points affichés sont ceux du jeu."
 },
 "garden-greens":{
  workers:"Les microbes attaquent les tissus verts ; des cloportes peuvent fragmenter les morceaux ramollis.",
  returnToSoil:"Les tissus verts peuvent restituer N, P et K plus tôt que des feuilles mortes. Ici, les fanes se décomposent assez vite mais couvrent moins longtemps."
 },
 "terralba-alfalfa":{
  workers:"Les granulés végétaux ramollissent ; les microbes décomposent progressivement la matière.",
  returnToSoil:"Principalement de l’azote dans le profil du jeu. Il faut une décomposition, pas seulement la pose."
 },
 "terralba-nettle":{
  workers:"Les microbes transforment les fragments de feuilles ; les cloportes peuvent fragmenter les feuilles déjà ramollies.",
  returnToSoil:"Azote et potassium représentent l’essentiel du profil du jeu. Aucun apport soluble immédiat."
 },
 "terralba-horsetail":{
  workers:"Des tiges sèches restent fibreuses ; bactéries et champignons décomposent progressivement la matière.",
  returnToSoil:"Peu de N/P/K dans le jeu. Le silicium n’est pas suivi : aucun bonus de défense n’est attribué."
 },
 "terralba-comfrey":{
  workers:"Les pellets de feuilles se transforment peu à peu, après humidification.",
  returnToSoil:"Le modèle privilégie le potassium dans le retour à terme. Ce profil d’équilibrage ne vaut pas analyse du sachet."
 },
 "coffee-compost":{
  workers:"C’est du marc déjà mélangé et composté, pas du marc frais. Les microbes poursuivent la transformation dans le sol.",
  returnToSoil:"Dans le jeu, il restitue surtout de l’azote à terme. Ça n’en fait ni un correcteur immédiat ni une nourriture garantie pour les vers."
 },
};

/** Reference prices for one 100 g pack, verified on the official product pages. */
export const KQ_TERRALBA_SURFACE={
 "terralba-alfalfa":{entryId:"47",variantId:"3505",cents:490,pack:"100 g"},
 "terralba-nettle":{entryId:"52",variantId:"1637",cents:590,pack:"100 g"},
 "terralba-horsetail":{entryId:"48",variantId:"3514",cents:690,pack:"100 g"},
 "terralba-comfrey":{entryId:"59",variantId:"3511",cents:790,pack:"100 g"},
} as const satisfies Partial<Record<KqMulchCode,{entryId:string;variantId:string;cents:number;pack:string}>>;
export function getKqTerralbaSurface(code:KqMulchCode){
 return Object.hasOwn(KQ_TERRALBA_SURFACE,code)?KQ_TERRALBA_SURFACE[code as keyof typeof KQ_TERRALBA_SURFACE]:undefined;
}


export const KQ_MIX_PAIRS=[["leaves","straw"],["leaves","chips"],["straw","chips"]] as const;
export type KqMulchMixPart={material:"leaves"|"straw"|"chips";percent:25|50|75;origin:KqMulchOrigin};
export type KqMulchMix={a:KqMulchMixPart["material"];b:KqMulchMixPart["material"];pct:25|50|75;slow:number;food:number;seconds:number};
export function isKqMulchMixParts(value:unknown):value is [KqMulchMixPart,KqMulchMixPart]{
 if(!Array.isArray(value)||value.length!==2)return false;
 if(!value.every(p=>p&&typeof p==="object"&&!Array.isArray(p)&&Object.keys(p).length===3
   &&[25,50,75].includes(p.percent)&&["stock","buy","collect"].includes(p.origin)))return false;
 return KQ_MIX_PAIRS.some(([a,b])=>value[0].material===a&&value[1].material===b)&&value[0].percent+value[1].percent===100;
}
export function getKqMulchMixQuote(options:Partial<Record<KqMulchCode,KqMulchOption>>,area:number,parts:unknown){
 if(!isKqMulchMixParts(parts)||!Number.isInteger(area)||area<1)return null;
 let cents=0,minutes=15*area;
 const stockNeeded:Partial<Record<KqMulchCode,number>>={},spare:Partial<Record<KqMulchCode,number>>={};
 for(const part of parts){
  const rule=options[part.material],quantity=area*part.percent/100,units=Math.ceil(quantity);
  if(!rule)return null;
  if(part.origin==="buy"){
   if(rule.priceCents===null)return null;
   cents+=rule.priceCents*units;minutes+=15;
  }else if(part.origin==="collect"){
   if(rule.collectMinutes===null)return null;
   minutes+=rule.collectMinutes+15*units;
  }else stockNeeded[part.material]=quantity;
  if(part.origin!=="stock")spare[part.material]=units-quantity;
 }
 return {cents,minutes:Math.ceil(minutes/30)*30,stockNeeded,spare};
}
