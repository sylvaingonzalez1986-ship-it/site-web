"use client";
import {useEffect,useId,useRef,useState} from "react";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import type {KqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import {kqBedVisualGrowth} from "@/lib/kq-bed-visual-growth";
import {KqBedPlantLayer,KqBedRootLayer} from "./KqBedPlantLayers";
import {KQ_MULCH_LABELS,type KqMulchCode} from "@/lib/kq-bed-mulch";
import styles from "./KqLivingBedControls.module.css";

const lanes=[
 "M320 459Q285 406 356 383T420 332Q409 289 439 259",
 "M646 490Q728 456 681 425T651 367Q704 305 681 266",
 "M537 499Q453 458 484 421T519 359Q473 327 510 262",
 "M740 458Q781 396 750 367T716 324Q742 292 765 266",
];
const gallery="M558 498C527 471 547 447 527 410S536 350 524 329S524 294 516 266M398 469C426 444 414 406 433 391S443 337 459 322M528 410Q569 411 592 388T645 375";
const fungiLines="M248 285q48 19 76 8t67 6 67-8M324 293q-20-18-8-28m13 29q25 18 42 21m24-15 9-17 28-10M693 279q-41 31-97 22t-47 16M595 302q18 14 33 12m4-16q19 1 36 16m-30-21 7-14M287 300Q316 324 340 353T404 397T447 442m-113-96q26-5 41-24t33-21m-61 65q-17 13-38 17l-26 20m91-25q18-17 40-12t34-8M629 318q-25 16-32 40t-34 32m40-45q22 1 43-12t37-23";
const atlas:Record<KqMulchCode,readonly [number,number]>={residues:[0,0],leaves:[1,0],straw:[2,0],chips:[0,1],jute:[1,1]};
const nearby=(points:number|undefined,cap:number)=>typeof points==="number"&&points>0?Math.min(cap,Math.max(1,Math.ceil(points))):0;
export function KqBedAquarium({bed,running,stage,cycle,serverNow}:{bed:KqLivingBed;running:boolean;stage?:string;cycle?:KqCultureCycle;serverNow?:number}){
 const svg=useRef<SVGSVGElement>(null),id=useId();
 const [playing,setPlaying]=useState(false);
 const [lens,setLens]=useState<"all"|"worms"|"spring"|"wood"|"fungi"|"air">("all");
 const worms=bed.colonies ? nearby(bed.colonies.worms.points,4) : (bed.worms?1:0);
 const spring=bed.colonies ? nearby(bed.colonies.springtails.points,8) : (bed.springtails?1:0);
 const wood=nearby(bed.colonies?.woodlice?.points,5);
 const fungi=bed.colonies?.decomposers?.fungi;
 const hasFungi=!!fungi&&fungi!=="absent";
 const cover=bed.mulch?.code??(bed.covered?"residues":null);
 const mulchTexture=cover?atlas[cover]:null;
 const frame=kqBedVisualGrowth(running,cycle,serverNow,stage);
 const [macro,setMacro]=useState(false);
 useEffect(()=>{
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  const sync=()=>setPlaying(!media.matches);sync();media.addEventListener("change",sync);
  return ()=>media.removeEventListener("change",sync);
 },[]);
 useEffect(()=>{
  const el=svg.current;
  if(playing)el?.unpauseAnimations?.();else el?.pauseAnimations?.();
 },[playing,macro]);
 const focus=(id:string)=>lens==="all"||lens===id?1:.18;
 const descriptions:Record<typeof lens,string>={
  all:"Observe la coupe sans faire avancer la partie.",
  worms:"Les vers se déplacent entre la litière et le sol. Les petits amas représentent les turricules.",
  spring:"Les collemboles sont minuscules : utilise « Voir de près » pour distinguer leurs sauts.",
  wood:"Les cloportes fragmentent la litière. Ils restent surtout près de la surface.",
  fungi:"Les filaments représentent le mycélium. Leur présence suit l’activité affichée par le bac.",
  air:"Les galeries facilitent la circulation de l’air ; elles ne produisent pas d’oxygène.",
 };
 const observable=[{key:"worms",name:"Vers",present:worms>0},{key:"spring",name:"Collemboles",present:spring>0},{key:"wood",name:"Cloportes",present:wood>0},{key:"fungi",name:"Champignons",present:hasFungi},{key:"air",name:"Galeries",present:worms>0}] as const;
 return <figure className={styles.aquarium} data-bed-aquarium aria-label="Coupe animée du bac">
  <svg ref={svg} viewBox={macro?(lens==="wood"?"580 268 230 160":lens==="spring"?"265 270 310 204":lens==="fungi"?"240 269 510 309":lens==="air"?"390 249 280 269":"254 235 520 293"):"0 0 1000 667"} role="img" aria-label="Bac en bois vu en coupe, habitants de la sauvegarde" className={styles.aquariumArt}>
   <defs>
    <clipPath id={id}><path d="M118 266Q480 259 881 268L881 530H117Z"/></clipPath><clipPath id={id+"cover"}><path d="M169 137L854 123L919 196L875 258L113 257L86 217Z"/></clipPath>
    <radialGradient id={id+"worm"}><stop stopColor="#f8b395"/><stop offset="1" stopColor="#ad6051"/></radialGradient>
   </defs>
   <image href="/placard/sol-vivant/bac-vivant-v1.webp" width="1000" height="667"/>
   {mulchTexture&&<g data-live-mulch={cover} clipPath={`url(#${id}cover)`} opacity={bed.mulch?.active===false?.65:.93}>
    <svg x="85" y="121" width="835" height="140" viewBox={`${mulchTexture[0]*100} ${mulchTexture[1]*100} 100 100`} preserveAspectRatio="none">
     <image href="/placard/soil/paillage-atlas-v1.webp" width="300" height="200" preserveAspectRatio="none"/>
    </svg>
   </g>}
   <g clipPath={`url(#${id})`}>
    {frame&&<KqBedRootLayer frame={frame}/>}
    {hasFungi&&<g data-live-fungi={fungi} fill="none" stroke="#f1dfb2" opacity={focus("fungi")*(fungi==="active"?.95:.48)} strokeWidth="3" strokeLinecap="round">
     <path d={fungiLines}/><path d={fungiLines} transform="translate(-8 9)" opacity=".48" strokeWidth="1.3"/></g>}
    {worms>0&&<g data-live-worms opacity={lens==="air"?1:focus("worms")}>
     <g data-live-galleries opacity={lens==="air"?1:.74}>
      <path d={gallery} fill="none" stroke="#21150f" opacity=".72" strokeWidth="17" strokeLinecap="round"/>
      <path d={gallery} fill="none" stroke="#bd915f" strokeWidth="1.8" strokeDasharray="3 7"/>
      <g fill="#bef0e1" stroke="#31594e" strokeWidth="1" opacity={lens==="air"?1:.4}>
       {[0,1,2].map((n)=><circle key={n} r={3.5-n*.55} cx="0" cy="0"><animateMotion path="M516 266C524 294 512 309 524 329S507 374 527 410S527 471 558 498" begin={`${n*1.9}s`} dur="7.5s" repeatCount="indefinite"/></circle>)}
      </g>
     </g>
     {[[573,493],[561,487],[528,278],[649,385]].map(([x,y],i)=><ellipse key={x} cx={x} cy={y} rx={4.5-i*.45} ry={2.9-i*.24} fill="#b68e64" stroke="#302218" strokeWidth=".7" data-live-cast />)}
     {bed.colonies?.worms?.status==="steady"&&<g data-live-cocoon aria-hidden="true" fill="#bc8750" stroke="#674622" strokeWidth=".8">
       <path d="M398 362q-4-4-1-8 3-4 7-1 5 4 0 8l-3 3z"/>
       <path d="M468 389q-4-4-1-8 3-4 7-1 5 4 0 8l-3 3z"/>
     </g>}
     {Array.from({length:worms},(_,i)=><g key={i} opacity={lens==="air"?.27:1}>
      <g transform={`scale(${.75+i*.045})`}>
       <path d="M-17 6q12-13 25-2t23-4" fill="none" stroke="#3b211c" strokeWidth="8" strokeLinecap="round"/>
       <path d="M-17 6q12-13 25-2t23-4" fill="none" stroke={`url(#${id}worm)`} strokeWidth="5.6" strokeLinecap="round"/>
       <path d="M-8 1l2 5m8-5 2 5m9 0 1 5m9-7 2 5" stroke="#844b47" fill="none" strokeWidth="1.2"/>
      </g>
      <animateMotion path={lanes[i%lanes.length]} begin={`-${i*5.1}s`} dur={`${21+i*4}s`} repeatCount="indefinite" rotate="auto" keyPoints="0;.20;1;1;.65;0" keyTimes="0;.19;.46;.56;.73;1" calcMode="linear"/>
     </g>)}
    </g>}
    {spring>0&&<g data-live-springtails opacity={focus("spring")} fill="#f3e7d2" stroke="#543e2d" strokeWidth="1.2">
     {Array.from({length:spring},(_,i)=><g key={i} transform={`translate(${280+i*37} ${300+i%3*13})`}>
      <g transform="scale(.34)"><ellipse cx="0" cy="0" rx="4" ry="2.1"/><circle cx="-4.2" cy="-.6" r="1.5"/><path d="M-5-1l-2-2m3 2-1-3m5 5-1 3" fill="none" stroke="#f3e7d2"/></g>
      <animateTransform attributeName="transform" additive="sum" type="translate" values="0 0;8 -8;15 0;0 0" dur={`${4.1+i*.7}s`} repeatCount="indefinite"/>
     </g>)}
    </g>}
    {wood>0&&<g data-live-woodlice opacity={focus("wood")}>
     {Array.from({length:wood},(_,i)=><g key={i} transform={`translate(${612+i*31} ${294+i%2*20})`}>
      <ellipse rx="9" ry="5.3" fill="#625b52" stroke="#1f2021" strokeWidth="1.8"/>
      <path d="M-5-4q3 4 0 8m3-9q3 5 0 10m3-10q3 5 0 10m3-9q3 5 0 8" fill="none" stroke="#a49a86" strokeWidth="1.4"/>
      <animateTransform attributeName="transform" additive="sum" type="translate" values="0 0;15 4;26 -2;0 0" dur={`${13+i*2}s`} repeatCount="indefinite"/>
     </g>)}
    </g>}
   </g>
   {frame&&<KqBedPlantLayer frame={frame}/>}
   {!macro&&bed.area===1&&<g aria-hidden="true" fill="#245040" stroke="#245040" transform="translate(799 553)"><path d="M0-5v10M0 0h79m0-5v10" fill="none" strokeWidth="2"/><text x="39.5" y="20" textAnchor="middle" stroke="none" fontSize="16">10 cm</text></g>}
  </svg>
  <div className={styles.aquariumTools}>
   <button type="button" onClick={()=>setPlaying(v=>!v)}>{playing?"Mettre en pause":"Animer la coupe"}</button>
   <div role="group" aria-label="Observer les habitants du bac">
    <button type="button" onClick={()=>{setLens("all");setMacro(false);}} aria-pressed={lens==="all"}>Tout voir</button>
    {observable.filter(x=>x.present).map(x=><button type="button" key={x.key} aria-pressed={lens===x.key} onClick={()=>setLens(x.key)}>{x.name}</button>)}
   </div>
   {lens!=="all"&&<button type="button" aria-pressed={macro} onClick={()=>setMacro(v=>!v)}>{macro?"Retour au bac":"Voir de près"}</button>}
  </div>
  <figcaption>{frame&&<strong>{frame.label} · </strong>}{cover&&<strong>{KQ_MULCH_LABELS[cover]}{bed.mulch?.active===false?" · à retirer":""} · </strong>}{lens==="all"?(observable.some(x=>x.present)?observable.filter(x=>x.present).map(x=>x.name).join(" · "):"Pas d’habitants visibles dans ce bac pour l’instant."):<span>{descriptions[lens]}</span>} <span>Animation illustrative : les populations suivent la sauvegarde, pas l’animation.</span></figcaption>
 </figure>;
}
