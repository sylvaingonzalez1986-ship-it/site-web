export const KQ_MULCH_LABELS = {
 residues:"Résidus du bac", leaves:"Feuilles mortes", straw:"Paille de céréales", chips:"Broyat de feuillus", jute:"Toile de jute",
} as const;
export type KqMulchCode = keyof typeof KQ_MULCH_LABELS;
export type KqMulchOrigin = "stock"|"collect"|"buy";
export type KqMulchNutrients = {n:number;p:number;k:number};
export type KqMulchOption = {priceCents:number|null;collectMinutes:number|null;days:number;slow:number;matter:number;food:number;nutrients?:KqMulchNutrients};
export const KQ_MULCH_DESCRIPTIONS: Record<KqMulchCode,string> = {
 residues:"Recycle les restes de récolte. Le retour d’azote et de phosphore est progressif dans le jeu.",
 leaves:"Litière transformée rapidement dans le jeu, à renouveler plus souvent.",
 straw:"Protège du dessèchement. Une partie du potassium revient avant le gros de la décomposition dans le jeu.",
 chips:"Couverture durable. La matière se transforme lentement et restitue peu de nutriments à court terme dans le jeu.",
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
