"use client";
import {useEffect,useId,useRef,useState} from "react";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import styles from "./KqLivingBedControls.module.css";

const lanes=[
 "M245 321Q225 290 255 274T333 282T404 272Q426 273 439 299",
 "M765 325Q781 296 753 275T685 285T614 268Q601 264 586 278",
 "M324 374Q285 344 317 319T394 298T449 281Q465 276 483 293",
 "M706 376Q740 354 701 328T638 311T556 287Q539 285 528 301",
];
const fungiLines="M248 285q48 19 76 8t67 6 67-8M324 293q-20-18-8-28m13 29q25 18 42 21m24-15 9-17 28-10M693 279q-41 31-97 22t-47 16M595 302q18 14 33 12m4-16q19 1 36 16m-30-21 7-14";
const rootPaths=[
 "M503 266C503 292 495 317 497 343C499 365 506 379 496 407S484 443 488 466Q493 493 482 522",
 "M500 301Q480 335 420 360T374 343M500 313Q529 337 593 346T627 373M497 340Q470 356 426 385T407 422",
 "M497 350Q533 363 597 381T654 397M502 376Q478 404 438 432T398 448M502 387Q526 414 552 430T569 473",
];
const nearby=(points:number|undefined,cap:number)=>typeof points==="number"&&points>0?Math.min(cap,Math.max(1,Math.ceil(points))):0;
export function KqBedAquarium({bed,running,stage}:{bed:KqLivingBed;running:boolean;stage?:string}){
 const svg=useRef<SVGSVGElement>(null),id=useId();
 const [playing,setPlaying]=useState(false);
 const [lens,setLens]=useState<"all"|"worms"|"spring"|"wood"|"fungi">("all");
 const worms=bed.colonies ? nearby(bed.colonies.worms.points,4) : (bed.worms?1:0);
 const spring=bed.colonies ? nearby(bed.colonies.springtails.points,8) : (bed.springtails?1:0);
 const wood=nearby(bed.colonies?.woodlice?.points,5);
 const fungi=bed.colonies?.decomposers?.fungi;
 const hasFungi=!!fungi&&fungi!=="absent";
 const mulch=!!bed.mulch?.active||(!bed.mulch&&bed.covered);
 const stageIndex=running?(/récolte|floraison/i.test(stage??"")?4:/croissance/i.test(stage??"")?3:/enracinement/i.test(stage??"")?2:1):0;
 useEffect(()=>{
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  const sync=()=>setPlaying(!media.matches);sync();media.addEventListener("change",sync);
  return ()=>media.removeEventListener("change",sync);
 },[]);
 useEffect(()=>{
  const el=svg.current;
  if(playing)el?.unpauseAnimations?.();else el?.pauseAnimations?.();
 },[playing]);
 const focus=(id:string)=>lens==="all"||lens===id?1:.18;
 const observable=[{key:"worms",name:"Vers",present:worms>0},{key:"spring",name:"Collemboles",present:spring>0},{key:"wood",name:"Cloportes",present:wood>0},{key:"fungi",name:"Champignons",present:hasFungi}] as const;
 return <figure className={styles.aquarium} data-bed-aquarium aria-label="Coupe animée du bac">
  <svg ref={svg} viewBox="0 0 1000 667" role="img" aria-label="Bac en bois vu en coupe, habitants de la sauvegarde" className={styles.aquariumArt}>
   <defs>
    <clipPath id={id}><path d="M118 266Q480 259 881 268L881 530H117Z"/></clipPath>
    <radialGradient id={id+"worm"}><stop stopColor="#f8b395"/><stop offset="1" stopColor="#ad6051"/></radialGradient>
   </defs>
   <image href="/placard/sol-vivant/bac-vivant-v1.webp" width="1000" height="667"/>
   {mulch&&<g data-live-mulch fill="#c19d56" stroke="#674827" strokeWidth="2">
    {Array.from({length:44},(_,i)=><path key={i} d={`M${139+(i*29)%720} ${190+(i*17)%73}q5-6 15-3-7 11-15 3z`} transform={`rotate(${(i%8)*20-70} ${146+(i*29)%720} ${191+(i*17)%73})`}/>)}
   </g>}
   <g clipPath={`url(#${id})`}>
    {stageIndex>0&&<g data-live-roots={stageIndex} opacity=".92" fill="none" stroke="#eed9a3" strokeLinecap="round" transform={`translate(${503*(1-stageIndex/4)} ${266*(1-stageIndex/4)}) scale(${stageIndex/4})`}>
     {rootPaths.slice(0,Math.max(1,stageIndex-1)).map((d,i)=><path key={d} d={d} strokeWidth={i===0?5:3}/>)}</g>}
    {hasFungi&&<g data-live-fungi={fungi} fill="none" stroke="#f1dfb2" opacity={focus("fungi")*(fungi==="active"?.95:.48)} strokeWidth="3" strokeLinecap="round">
     <path d={fungiLines}/><path d={fungiLines} transform="translate(-8 9)" opacity=".48" strokeWidth="1.3"/></g>}
    {worms>0&&<g data-live-worms opacity={focus("worms")}>
     <path d="M558 498C527 471 547 447 527 410S536 350 524 329S524 294 516 266" fill="none" stroke="#21150f" opacity=".62" strokeWidth="19" strokeLinecap="round"/>
     {Array.from({length:worms},(_,i)=><g key={i} transform={`translate(${240+i*100} ${325+i*12})`}>
      <path d="M-17 6q12-13 25-2t23-4" fill="none" stroke="#3b211c" strokeWidth="10" strokeLinecap="round"/>
      <path d="M-17 6q12-13 25-2t23-4" fill="none" stroke={`url(#${id}worm)`} strokeWidth="7" strokeLinecap="round"/>
      <path d="M-8 1l2 5m8-5 2 5m9 0 1 5m9-7 2 5" stroke="#844b47" fill="none" strokeWidth="1.4"/>
      <animateMotion path={lanes[i%lanes.length]} begin={`${i*.6}s`} dur={`${14+i*2}s`} repeatCount="indefinite" rotate="auto" keyPoints="0;1;0" keyTimes="0;.56;1" calcMode="linear"/>
     </g>)}
    </g>}
    {spring>0&&<g data-live-springtails opacity={focus("spring")} fill="#f3e7d2" stroke="#543e2d" strokeWidth="1.2">
     {Array.from({length:spring},(_,i)=><g key={i} transform={`translate(${280+i*37} ${300+i%3*13})`}>
      <ellipse cx="0" cy="0" rx="4" ry="2.1"/><circle cx="-4.2" cy="-.6" r="1.5"/><path d="M-5-1l-2-2m3 2-1-3m5 5-1 3" fill="none" stroke="#f3e7d2"/>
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
   {stageIndex>0&&<g data-live-plant={stageIndex} transform={`translate(502 256) scale(${stageIndex*.24+.21})`} stroke="#294831" strokeWidth="5" strokeLinejoin="round">
    <path d="M0 0q2-52-5-144" fill="none" stroke="#577a41"/>
    <path d="M-2-42q-40 1-64-36 44-5 64 36q22-41 65-42-10 37-65 42M-4-79q-35-2-54-43 35 1 54 43q18-36 52-41-10 28-52 41M-4-115q-31-8-37-35 26 1 37 35q4-22 33-38-2 23-33 38" fill="#819b52"/>
    {stageIndex===4&&<g fill="#c6a665" stroke="#59683b" strokeWidth="3"><ellipse cx="-4" cy="-145" rx="12" ry="19"/><ellipse cx="-29" cy="-100" rx="8" ry="13"/><ellipse cx="24" cy="-93" rx="9" ry="12"/></g>}
   </g>}
  </svg>
  <div className={styles.aquariumTools}>
   <button type="button" onClick={()=>setPlaying(v=>!v)}>{playing?"Mettre en pause":"Animer la coupe"}</button>
   <div role="group" aria-label="Observer les habitants du bac">
    <button type="button" onClick={()=>setLens("all")} aria-pressed={lens==="all"}>Tout voir</button>
    {observable.filter(x=>x.present).map(x=><button type="button" key={x.key} aria-pressed={lens===x.key} onClick={()=>setLens(x.key)}>{x.name}</button>)}
   </div>
  </div>
  <figcaption>{observable.some(x=>x.present)?observable.filter(x=>x.present).map(x=>x.name).join(" · "):"Pas d’habitants visibles dans ce bac pour l’instant."} <span>Le dessin représente la vie enregistrée dans ce bac. L’animation ne fait pas avancer la partie.</span></figcaption>
 </figure>;
}
