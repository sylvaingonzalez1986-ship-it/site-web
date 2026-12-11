"use client";
import {useEffect,useId,useRef,useState} from "react";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import type {KqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import {kqBedVisualGrowth} from "@/lib/kq-bed-visual-growth";
import {KqBedPlantLayer,KqBedRootLayer} from "./KqBedPlantLayers";
import {KQ_MULCH_LABELS,type KqMulchCode} from "@/lib/kq-bed-mulch";
import {KqBedFaunaDefinitions,KqBedSpecimenMacro,KqBedSpringtail,KqBedWoodlouse} from "./KqBedFaunaArtwork";
import styles from "./KqLivingBedControls.module.css";

const lanes=[
 "M320 459Q285 406 356 383T420 332Q409 289 439 259",
 "M646 490Q728 456 681 425T651 367Q704 305 681 266",
 "M537 499Q453 458 484 421T519 359Q473 327 510 262",
 "M740 458Q781 396 750 367T716 324Q742 292 765 266",
];
const gallery="M558 498C527 471 547 447 527 410S536 350 524 329S524 294 516 266M398 469C426 444 414 406 433 391S443 337 459 322M528 410Q569 411 592 388T645 375";
const litterFilaments=[
  'M248 285q48 19 76 8t67 6 67-8','M324 293q-20-18-8-28m13 29q25 18 42 21m24-15 9-17 28-10',
  'M693 279q-41 31-97 22t-47 16','M595 302q18 14 33 12m4-16q19 1 36 16m-30-21 7-14'
 ];
function KqLitterFilaments(){
 const trunks=useRef<Array<SVGPathElement|null>>([]);
 const [threads,setThreads]=useState<Array<{d:string;width:number}>>([]);
 useEffect(()=>{
  let seed=520;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const geometry=trunks.current.flatMap(path=>{
   if(!path)return [];
   const length=path.getTotalLength();
   return Array.from({length:16},(_,n)=>{
    const i=n+1,{x,y}=path.getPointAtLength(length*i/19);
    const dx=(-16+rand()*32)*.9,dy=(3+rand()*15)*(i%2?1:-1);
    const d=`M${x} ${y}q${dx*.4} ${dy*.45} ${dx} ${dy}m${-dx*.32} ${-dy*.32}q${dx*.35} ${-dy*.3} ${dx*.61} ${-dy*.44}`;
    return {d,width:.48+rand()*.45};
   });
  });
  setThreads(geometry);
 },[]);
 return <g strokeLinecap="round" strokeLinejoin="round">
  {litterFilaments.map((d,i)=><path key={d} d={d} ref={node=>{trunks.current[i]=node;}} strokeWidth="1.26"/>)}
  {threads.map(({d,width},i)=><path key={i} d={d} strokeWidth={width} opacity=".58" data-litter-thread=""/>)}
 </g>;
}
const atlas:Record<KqMulchCode,readonly [number,number]>={residues:[0,0],leaves:[1,0],straw:[2,0],chips:[0,1],jute:[1,1]};
// Same body proportions as the approved aquarium: ~2.6 mm and ~15.5 mm in a metre-wide bed.
const springScale=2.6*.79/30,woodScale=15.5*.79/32;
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
 const sceneTop=frame&&frame.phase>=2 ? Math.min(0,Math.floor(223-(frame.phase>=3?382:356)*(.12+.88*frame.shoot)-26)) : 0;
 const [macro,setMacro]=useState(false);
 const specimenMacro=macro&&(lens==="spring"||lens==="wood")?lens:null;
 const photoMacro=macro&&(lens==="spring"||lens==="wood"||lens==="fungi")?lens:null;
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
  <svg ref={svg} viewBox={macro?(lens==="wood"?"580 268 230 160":lens==="spring"?"265 270 310 204":lens==="fungi"?"240 269 510 309":lens==="air"?"390 249 280 269":"254 235 520 293"):`0 ${sceneTop} 1000 ${667-sceneTop}`} role="img" aria-label="Bac en bois vu en coupe, habitants de la sauvegarde" className={styles.aquariumArt}>
   <defs>
    <clipPath id={id}><path d="M118 266Q480 259 881 268L881 530H117Z"/></clipPath><clipPath id={id+"cover"}><path d="M169 137L854 123L919 196L875 258L113 257L86 217Z"/></clipPath>
    <radialGradient id={id+"worm"}><stop stopColor="#f8b395"/><stop offset="1" stopColor="#ad6051"/></radialGradient>
   </defs>
   {(spring>0||wood>0)&&<KqBedFaunaDefinitions prefix={id}/>}
   <image href="/placard/sol-vivant/bac-vivant-v1.webp" width="1000" height="667"/>
   {mulchTexture&&<g data-live-mulch={cover} clipPath={`url(#${id}cover)`} opacity={bed.mulch?.active===false?.65:.93}>
    <svg x="85" y="121" width="835" height="140" viewBox={`${mulchTexture[0]*100} ${mulchTexture[1]*100} 100 100`} preserveAspectRatio="none">
     <image href="/placard/soil/paillage-atlas-v1.webp" width="300" height="200" preserveAspectRatio="none"/>
    </svg>
   </g>}
   <g clipPath={`url(#${id})`}>
    {frame&&<KqBedRootLayer frame={frame}/>}
    {hasFungi&&<g data-live-fungi={fungi} fill="none" stroke="#e6d5aa" opacity={focus("fungi")*(fungi==="active"?.95:.48)}>
     <KqLitterFilaments/></g>}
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
    {spring>0&&<g data-live-springtails opacity={focus("spring")}>
     {Array.from({length:spring},(_,i)=><g key={i} transform={`translate(${280+i*37} ${300+i%3*13})`}>
      <g transform={`scale(${springScale})`}><KqBedSpringtail prefix={id}/></g>
      <animateTransform attributeName="transform" additive="sum" type="translate" values="0 0;0 0;8 -12;20 -2;28 0;0 0" keyTimes="0;.48;.55;.62;.76;1" dur={`${4.1+i*.7}s`} repeatCount="indefinite"/>
     </g>)}
    </g>}
    {wood>0&&<g data-live-woodlice opacity={focus("wood")}>
     {Array.from({length:wood},(_,i)=><g key={i} transform={`translate(${612+i*31} ${294+i%2*20})`}>
      <g transform={`scale(${woodScale})`}><KqBedWoodlouse prefix={id}/></g>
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
  {photoMacro&&<div className={styles.aquariumSpecimen}>
   <div className={styles.aquariumPhoto} data-macro-photo={photoMacro} aria-hidden="true"/>
   {specimenMacro&&<KqBedSpecimenMacro kind={specimenMacro}/>}
   <span><strong>{photoMacro==="wood"?"Cloporte":photoMacro==="spring"?"Collembole":"Mycélium de litière"}</strong><br/>Détail agrandi · illustration</span>
  </div>}
  <figcaption>{frame&&<strong>{frame.label} · </strong>}{cover&&<strong>{KQ_MULCH_LABELS[cover]}{bed.mulch?.active===false?" · à retirer":""} · </strong>}{lens==="all"?(observable.some(x=>x.present)?observable.filter(x=>x.present).map(x=>x.name).join(" · "):"Pas d’habitants visibles dans ce bac pour l’instant."):<span>{descriptions[lens]}</span>} {!worms&&<span>Pas encore de vers. Tu peux en introduire dans « Paillage et vie du bac ».</span>} <span>Animation illustrative : les populations suivent la sauvegarde, pas l’animation.</span></figcaption>
 </figure>;
}
