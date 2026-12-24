"use client";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import {getKqBedConsumedValue,getKqBedCyclesBeforeFeed,isKqSameBedDosage,type KqBedMixProfile,type KqBedMixQuote} from "@/lib/kq-medium-recipes";
import mixStyles from "./KqLivingBedControls.module.css";
import board from "./KqWarehousePilotage.module.css";

const fitFields=[["fast","Bac qui sèche vite"],["balanced","Arrosage équilibré"],["wet","Bac souvent humide"]] as const;
const format=(value:number)=>value.toLocaleString("fr-FR");
const dryRate=(p:KqBedMixProfile)=>{
 const delta=p.dryRate-100;
 return delta===0?"Comme le terreau seul":`${Math.abs(delta)} % plus ${delta<0?"lent":"rapide"}`;
};
const harvest=(p:KqBedMixProfile)=>p.rootStress>0?`Jusqu’à −${p.rootStress} %`:"Aucune pénalité";
const cycleCount=(p:KqBedMixProfile)=>{
 const cycles=getKqBedCyclesBeforeFeed(p.reserve);
 return `${cycles} ${cycles===1?"culture":"cultures"}`;
};
type MixMetric={label:string;value:(p:KqBedMixProfile)=>string;note:(p:KqBedMixProfile)=>string;alert?:(p:KqBedMixProfile)=>boolean};
const metrics:MixMetric[]=[
 {label:"Entretien du bac",value:p=>`${p.reserve}/4`,note:p=>`Recharge possible après ${cycleCount(p)}`},
 {label:"Air aux racines",value:p=>`${p.air}/100`,note:p=>p.air<42?"Faible":p.air>60?"Bonne aération":"Intermédiaire",alert:p=>p.air<42},
 {label:"Dessèchement",value:dryRate,note:()=>"Par rapport au terreau seul"},
 {label:"Perte à la récolte",value:harvest,note:()=>"Due au dosage",alert:p=>p.rootStress>0},
];
function mixMetrics(...profiles:KqBedMixProfile[]):MixMetric[]{
 if(!profiles.some(p=>p.minerals))return metrics;
 const minerals=(["available","slow"] as const).map(stock=>({
  label:stock==="available"?"Disponibles au départ":"Libération lente",
  value:(p:KqBedMixProfile)=>p.minerals?`N ${p.minerals[stock].n} · P ${p.minerals[stock].p}`:"Non relevé",
  note:(p:KqBedMixProfile)=>p.minerals?`K ${p.minerals[stock].k} · Mg ${p.minerals[stock].mg}`:"",
 }));
 return [...minerals,...metrics];
}
export function KqBedMixResults({profile}: {profile:KqBedMixProfile}){
 return <>
  <h5>Effets estimés</h5>
  <dl className={mixStyles.results}>
   {mixMetrics(profile).map(({label,value,note,alert})=><div key={label} data-alert={alert?.(profile)||undefined}>
    <dt>{label}</dt><dd><strong>{value(profile)}</strong><small>{note(profile)}</small></dd>
   </div>)}
  </dl>
  {profile.minerals&&<small>Points de jeu par m². Le stock lent se libère après chaque culture terminée. Le bonus minéral plafonne à 15 L de lombricompost par m².</small>}
 </>;
}
export function KqBedWaterDetails({profile}: {profile:KqBedMixProfile}){
 return <details><summary>Profils d’arrosage</summary>
   <p>Rétention : {profile.holding}/100</p>
   {fitFields.map(([key,label])=><div key={key}><span>{label} : {profile.scores[key]}/100</span>{" "}
   <meter aria-label={label} min={0} max={100} value={profile.scores[key]} style={{width:"100%"}}/></div>)}
   <small>Indices du jeu, pour un bac neuf non paillé.</small>
 </details>;
}
export function KqBedConsumedValue({quote}: {quote:KqBedMixQuote}) {
 const {pricedCents,unpriced}=getKqBedConsumedValue(quote.rows);
 if(!unpriced.length)return <strong>{formatKqCash(pricedCents)}</strong>;
 if(unpriced.length===quote.rows.length)return <strong>Non chiffrée</strong>;
 return <><strong>{formatKqCash(pricedCents)}</strong><small>+ {unpriced.length} {unpriced.length===1?"ingrédient non chiffré":"ingrédients non chiffrés"}</small></>;
}
function doseSummary(q:KqBedMixQuote){
 const {verm,structure,compost,biochar}=q.dosage;
 return [`${format(q.base)} L de terreau`,verm>0&&`${format(verm)} L de vermiculite`,
   structure>0&&`${format(structure)} L de mélange aérant`,compost>0&&`${format(compost)} L de lombricompost`,
   biochar>0&&`${format(biochar)} g de biochar`].filter(Boolean).join(" · ");
}
export function KqBedMixComparison({reference,current,busy,onPin,onRestore,onClear}:
 {reference:KqBedMixQuote|null;current:KqBedMixQuote|null;busy:boolean;onPin:()=>void;onRestore:()=>void;onClear:()=>void}){
 if(!reference)return null;
 const same=current&&isKqSameBedDosage(reference.dosage,current.dosage);
 const canCompare=current&&!same&&current.zoneId===reference.zoneId&&current.area===reference.area;
 const cash=(q:KqBedMixQuote)=>q.available?formatKqCash(q.costCents):"Stock incomplet";
 return <section className={mixStyles.compare} aria-label="Comparaison des deux mélanges">
  <h5>{canCompare?"Comparer A et B":"Référence A enregistrée"}</h5>
  {canCompare?<table>
   <caption>Comparaison pour le même bac de {reference.area} m²</caption>
   <thead><tr><th scope="col">Critère</th><th scope="col">A · Référence</th><th scope="col">B · En cours</th></tr></thead>
   <tbody>
    <tr><th scope="row">À payer</th><td>{cash(reference)}</td><td>{cash(current)}</td></tr>
    <tr><th scope="row">Valeur utilisée</th><td><KqBedConsumedValue quote={reference}/></td><td><KqBedConsumedValue quote={current}/></td></tr>
    {mixMetrics(reference.profile,current.profile).map(({label,value,note,alert})=><tr key={label}><th scope="row">{label}</th>
      {[reference,current].map((quote,i)=><td key={i} data-alert={alert?.(quote.profile)||undefined}><strong>{value(quote.profile)}</strong><small>{note(quote.profile)}</small></td>)}
    </tr>)}
   </tbody>
  </table>:<p>{same?"Modifie les doses pour créer B.":"Calcule un autre mélange pour comparer."}</p>}
  {canCompare&&<details><summary>Profils d’arrosage</summary>
    <table><caption>Rétention et adéquation au bac</caption><thead><tr><th scope="col">Indice /100</th><th scope="col">A</th><th scope="col">B</th></tr></thead><tbody>
     <tr><th scope="row">Rétention</th><td>{reference.profile.holding}</td><td>{current.profile.holding}</td></tr>
     {fitFields.map(([key,label])=><tr key={key}><th scope="row">{label}</th><td>{reference.profile.scores[key]}</td><td>{current.profile.scores[key]}</td></tr>)}
    </tbody></table>
    <small>Indices du jeu, pour un bac neuf non paillé.</small>
   </details>}
  <details><summary>Doses et options du comparatif</summary>
   {reference.profile.minerals&&<p>Stocks en points de jeu par m². Le bonus minéral plafonne à 15 L de lombricompost par m².</p>}
   <p><strong>A :</strong> {doseSummary(reference)}</p>
   {canCompare&&<p><strong>B :</strong> {doseSummary(current)}</p>}
   <small>Le devis est recalculé avant l’achat.</small>
   <div className={mixStyles.compareActions}>
    {!same&&<button className={board.control} type="button" disabled={busy} onClick={onRestore}>Reprendre les doses de A</button>}
    {canCompare&&<button className={board.control} type="button" disabled={busy} onClick={onPin}>Prendre B comme référence</button>}
    <button className={board.control} type="button" disabled={busy} onClick={onClear}>Retirer la référence</button>
   </div>
  </details>
 </section>;
}
