export const KQ_MULCH_LABELS = {
 residues:"Résidus du bac", leaves:"Feuilles mortes", straw:"Paille de céréales", chips:"Broyat de feuillus", jute:"Toile de jute",
} as const;
export type KqMulchCode = keyof typeof KQ_MULCH_LABELS;
export type KqMulchOrigin = "stock"|"collect"|"buy";
export type KqMulchOption = {priceCents:number|null;collectMinutes:number|null;days:number;slow:number;matter:number;food:number};
export const KQ_MULCH_DESCRIPTIONS: Record<KqMulchCode,string> = {
 residues:"Réutilise les restes de récolte. Seuls les résidus peuvent alimenter le recyclage des vers.",
 leaves:"Litière vite transformée, à renouveler plus souvent.",
 straw:"Freine le plus le dessèchement dans le jeu. Rend peu de matière à court terme.",
 chips:"Tient le plus longtemps, avec un retour lent de matière.",
 jute:"Freine le dessèchement sans nourrir la faune pendant l’usage. À retirer ensuite.",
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
