"use client";
import {useId,type CSSProperties} from "react";
import {getKqBedMixVolume,type KqBedDosage,type KqBedMixCapacity,type KqLivingBed} from "@/lib/kq-medium-recipes";
import css from "./KqBedLiveCutaway.module.css";

const empty:KqBedDosage={verm:0,structure:0,compost:0,biochar:0};
const materials=[
 ["verm","Vermiculite","#e9b65c","triangle"],
 ["structure","Perlite / vermiculite","#ffecc2","diamond"],
 ["compost","Lombricompost","#b35d36","round"],
 ["biochar","Biochar","#323129","square"],
] as const;
const L=(ml:number)=>`${(ml/1000).toLocaleString("fr-FR")} L`;
const dots=Array.from({length:72},(_,i)=>[64+(i*101)%241,((i*37)%95+2)/100]);

export function KqBedLiveCutaway({capacity,area,dosage,bed,pour,cue}:{
 capacity?:KqBedMixCapacity;area:number;dosage?:KqBedDosage;bed?:KqLivingBed;
 pour?:{key:keyof KqBedDosage;id:number}|null;cue?:"fill"|"worms"|"springtails"|null;
}){
 const uid=useId(), mix=bed?.mix?.dosage??dosage??empty;
 const volume=capacity?getKqBedMixVolume(mix,capacity):null;
 const full=capacity?capacity.capacityMlPerM2*area:bed?.volumeMl??0;
 if(full<=0)return null;
 const additions=(volume?.componentsMl??0)*area;
 const stored=!!bed, invalid=!stored&&volume?.valid===false;
 const amount=stored?bed.volumeMl:additions;
 const height=92*Math.max(0,Math.min(1,amount/full)), top=145-height;
 const stream=!invalid&&!stored&&pour?materials.find(([key])=>key===pour.key):null;
 const settling=stored&&cue==="fill";
 const impact=Math.max(54,Math.min(143,top+2));
 const materialsInMix=materials.filter(([key])=>mix[key]>0);
 const shares=materialsInMix.map(([key])=>Math.max(1,Math.round(65*mix[key]*(key==="biochar"?capacity?.biocharMlPerGram??0:1000)*area/full)));
 return <figure className={css.frame} data-live-bed-cutaway={stored?"saved":"draft"} data-level-ml={amount} data-filling={settling||undefined}>
  <figcaption className={css.header}><strong>Le bac en coupe</strong><span>{invalid?"Mélange hors limites":stored?"En place":additions?"Aperçu du mélange":"Bac vide"}</span></figcaption>
  <div className={css.drawing}>
   <svg viewBox="0 0 372 163" aria-hidden="true" focusable="false">
    <defs>
     <pattern id={uid+"grain"} width="31" height="22" patternUnits="userSpaceOnUse"><path d="M3 16l5-3 3 2m4-10 5 1m3 11 4-5m0-7 2 2" fill="none" stroke="#dcaa73" strokeWidth="1.5" opacity=".6"/></pattern>
     <clipPath id={uid+"crop"}><path d="M55 48h260v97H55z"/></clipPath>
    </defs>
    <ellipse cx="187" cy="155" rx="157" ry="6" fill="#243f2b" opacity=".15"/>
    <path d="M43 40l23-14h240l23 14v104l-14 8H55l-12-8z" fill="#b88750" stroke="#273d2c" strokeWidth="3" strokeLinejoin="round"/>
    <path d="M56 48h258v97H56z" fill="#d9c6a0"/>
    <path d="M57 49h256v16H57z" fill="#436356" opacity=".8"/>
    <path d="M74 58h69m26-3h78m22 4h31" fill="none" stroke="#718573" strokeWidth="1.3"/>
    <path d="M58 144l21-10h218l17 10z" fill="#aa865f" opacity=".7"/>
    <g fill="#536859" stroke="#293d2d" strokeWidth="1.2"><circle cx="49" cy="57" r="2"/><circle cx="49" cy="136" r="2"/><circle cx="320" cy="57" r="2"/><circle cx="320" cy="136" r="2"/></g>
    <path d="M44 40l22-14h240l23 14-14 8H56z" fill="#dab181" stroke="#273d2c" strokeWidth="2"/>
    <path d="M62 36h55m22 0h62m19 0h80M47 64v28m276-17v48M48 109v29" fill="none" stroke="#78512d" strokeWidth="2" strokeLinecap="round"/>
    <g clipPath={`url(#${uid}crop)`}>
     {!stored&&<path d="M55 53h260" stroke="#5d5036" strokeWidth="1" strokeDasharray="5 4"/>}
     <g style={{"--fill-ratio":height/92} as CSSProperties} className={`${css.fill} ${settling?css.settle:""}`}><path d="M55 54q17-6 39 0t45 0 43 0 46 0 46 0 41 0v92H55z" fill={stored?"#644332":"#80533a"}/><path d="M55 58h260v88H55z" fill={`url(#${uid}grain)`}/></g>
     {materialsInMix.map(([key,,color,shape],j)=><g key={key} data-matter={key} className={settling?css.reveal:undefined}>
      {dots.slice(0,shares[j]).map(([x,y],i)=>{
       const cx=64+(x-64+j*43)%241, cy=top+height*(.18+.65*y);const r=Math.min(3,height*.28);
       return shape==="round"?<circle key={i} cx={cx} cy={cy} r={r} fill={color} stroke="#2c201a" strokeWidth=".8"/>:<path key={i} d={shape==="triangle"?`M${cx-r} ${cy+r}l${r} ${-r*2} ${r} ${r*2}z`:shape==="diamond"?`M${cx-r} ${cy}l${r} ${-r} ${r} ${r} ${-r} ${r}z`:`M${cx-r} ${cy-r}h${r*2}v${r*2}h${-r*2}z`} fill={color} stroke="#2c201a" strokeWidth=".8"/>;
      })}
     </g>)}
     {bed?.covered&&<path d="M58 54l15-3 10 5 18-4 19 3 16-5 19 4 22-4 15 4 23-5 20 4 20-3 27 3 20-4 18 2" fill="none" stroke="#d3ab57" strokeWidth="5"/>}
     {bed?.worms&&<g data-organism="worms" data-animate={cue==="worms"||undefined} className={cue==="worms"?css.wormWiggle:undefined} fill="none" strokeLinecap="round"><path d="M81 105c8-17 20 5 34-3s13-13 22-8m77 23c13-13 18 10 31 1s14-7 21-4" stroke="#402a25" strokeWidth="8"/><path d="M81 105c8-17 20 5 34-3s13-13 22-8m77 23c13-13 18 10 31 1s14-7 21-4" stroke="#eca796" strokeWidth="4.3"/></g>}
     {bed?.springtails&&<g data-organism="springtails" data-animate={cue==="springtails"||undefined} className={cue==="springtails"?css.springHop:undefined} fill="#f3e7d0" stroke="#372920" strokeWidth="1.1">{[[159,77],[188,86],[231,72]].map(([x,y])=><g key={x} transform={`translate(${x} ${y})`}><ellipse rx="5.3" ry="2.1"/><path d="M-5 0l-3-3m3 4-2 2m7-1 1 3m2-4 3 2m-5-5v-2" fill="none"/></g>)}</g>}
    </g>
    <path d="M56 49v95h258V49" fill="none" stroke="#273d2c" strokeWidth="2" strokeLinejoin="round"/>
    {stream&&<g key={pour!.id} data-pour={stream[0]} className={css.stream} fill={stream[2]} stroke="#45352b" strokeWidth=".8">
     {[[-14,0],[-8,2],[-2,1],[4,4],[12,3],[-11,5],[6,1],[1,6],[-5,4]].map(([x,n],i)=>{
      const d=stream[3]==="triangle"?"M-4 3L0-4 4 3Z":stream[3]==="diamond"?"M-4 0L0-4 4 0 0 4Z":stream[3]==="round"?"M-4 0q1-5 5-4q5 3 2 7q-6 2-7-3Z":"M-3-3H3V3H-3Z";
      return <g key={i} transform={`translate(${186+x} 12)`}><path d={d} className={css.grain} style={{"--lag":`${n*25}ms`,"--drop":`${impact-12}px`,"--spread":`${x*.65}px`} as CSSProperties}/></g>;
     })}
     <g transform={`translate(186 ${impact-3})`}><path className={css.impact} d="M-25-3l-9-5m14 0-5-7m45 7 5-7m0 12 9-5" fill="none" stroke="#eece86" strokeWidth="2" strokeLinecap="round"/></g>
    </g>}
   </svg>
  </div>
  <p className={css.readout}>{stored?<><b>{L(bed!.volumeMl)}</b> en place</>:<><b>{L(additions)}</b> d’ajouts {invalid?"· doses à corriger":<>· {L(Math.max(0,volume?.baseMl??0)*area)} de terreau à la validation</>}</>}</p>
  {materialsInMix.length>0&&<ul className={css.legend} aria-label="Matières du mélange">
   {materialsInMix.map(([key,label,color,shape])=><li key={key}><i aria-hidden="true" data-shape={shape} style={{backgroundColor:color}}/>{label} · {key==="biochar"?`${(mix[key]*area).toLocaleString("fr-FR")} g`:L(mix[key]*area*1000)}</li>)}
  </ul>}
  {stored&&<p className={css.fauna}>{[bed?.worms&&"Vers de compost",bed?.springtails&&"Collemboles"].filter(Boolean).join(" · ")||"Aucun auxiliaire installé"}</p>}
 </figure>;
}
