"use client";
import {useId} from "react";
import type {KqBedDosage} from "@/lib/kq-medium-recipes";
import styles from "./KqLivingBedControls.module.css";

const layers=[
 ["verm","Vermiculite","#f6dbac"],
 ["structure","Perlite / vermiculite","#ece9d2"],
 ["compost","Lombricompost","#b97752"],
 ["biochar","Biochar","#281b1a"],
] as const;
const random=(i:number)=>((i*97+6121)%497)/497;
export function KqBedDraft({dosage,area,capacity,baseMl,biocharMlPerGram,valid}:{
 dosage:KqBedDosage;area:number;capacity:number;baseMl:number;biocharMlPerGram:number;valid:boolean;
}){
 const id=useId();
 const show=(val:number)=>new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2}).format(val);
 const height=valid?88:98;
 return <figure className={styles.draftBed} data-draft-bed aria-label="Aperçu en coupe du mélange avant confirmation">
   <figcaption><strong>Ton mélange en coupe</strong><small>Brouillon · {show(capacity*area/1000)} L dans le bac à la fin</small></figcaption>
   <svg viewBox="0 0 416 192" aria-hidden="true">
     <defs>
      <linearGradient id={id+"soil"} x2="0" y2="1"><stop stopColor="#825939"/><stop offset="1" stopColor="#3f281f"/></linearGradient>
      <clipPath id={id}><path d="M37 67h336v103H37z"/></clipPath>
     </defs>
     <path d="M24 61l40-25h319l-14 25v112l-26 13H24z" fill="#bf8851" stroke="#382d23" strokeWidth="4" strokeLinejoin="round"/>
     <path fill="#4a3326" d="M37 67h336v104H37z"/>
     <g clipPath={`url(#${id})`}>
      <path d={`M37 ${171-height}q85-14 168-4t168 4v${height}H37z`} fill={`url(#${id}soil)`}/>
      {Array.from({length:96},(_,i)=><ellipse key={i} cx={43+random(i)*321} cy={99+random(i+173)*70} rx={1+i%3*.55} ry={.8+i%4*.31} fill={i%3===0?"#ba875d":"#573628"} opacity=".67"/>)}
      {layers.map(([k,label,color],j)=>{
        const value=Math.max(0,dosage[k]), ml=k==="biochar"?value*biocharMlPerGram:value*1000;
        const count=value===0?0:Math.min(49,Math.max(3,Math.round(ml/capacity*89)));
        return <g key={k} data-mix-ingredient={k} data-dose={value} aria-label={label}>
        {Array.from({length:count},(_,i)=><circle className={styles.mixGrain} key={i} cx={44+random(i*21+j*19)*320} cy={91+random(i*9+j*53)*74} r={1.9+(i%4)*.5} fill={color}/>)}
        </g>;
      })}
     </g>
     <path d="M24 61l40-25h319l-14 25H24z" fill="#a16b3f" stroke="#382d23" strokeWidth="3"/>
     <path d="M34 69v106m340-106v106M45 176h315m-56-128 36 2m-220-2 46-2" stroke="#d4ab72" strokeWidth="4" strokeLinecap="round"/>
   </svg>
   <ul aria-label="Quantités prévues, non débitées">
    <li><i style={{background:"#754e35"}}/>Terreau <b>{show(Math.max(0,baseMl)*area/1000)} L</b></li>
    {layers.filter(([k])=>dosage[k]>0).map(([k,label,color])=><li key={k}><i style={{background:color}}/>{label} <b>{show(dosage[k]*area)} {k==="biochar"?"g":"L"}</b></li>)}
   </ul>
   {!valid&&<p role="status">Le brouillon dépasse la place disponible. Réduis un ajout.</p>}
 </figure>;
}
