"use client";
import {useEffect,useId,useRef,useState} from "react";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import type {KqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import {kqBedVisualGrowth} from "@/lib/kq-bed-visual-growth";
import {KqBedPlantLayer,KqBedRootLayer} from "./KqBedPlantLayers";
import {KQ_MULCH_DESCRIPTIONS,KQ_MULCH_LABELS} from "@/lib/kq-bed-mulch";
import {KqBedFaunaDefinitions,KqBedSpecimenMacro,KqBedSpringtail,KqBedWoodlouse} from "./KqBedFaunaArtwork";
import {KqBedBackdrop,KqBedLitter,KqBedMinerals} from "./KqBedDiorama";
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
// A short, tapered animal bends with each contraction; its journey remains illustrative.
function Earthworm({id,index}:{id:string;index:number}) {
 const strokes=[
  ["#2f1918",9.4],["#a94336",7.1],[`url(#${id}worm)`,5.9],["#ffc795",1.3]
 ] as const;
 const wave="M-21 2Q-10-9 4 0T25 0;M-17 1Q-9 11 2 0T22-1;M-21 2Q-10-9 4 0T25 0";
 return <g>
  <g transform={`scale(${.91+index*.047})`}>
   {strokes.map(([color,width],i)=><path key={color} fill="none" strokeLinecap="round" stroke={color} strokeWidth={width}
      transform={i===3?"translate(0 -1.6)":undefined} d="M-21 2Q-10-9 4 0T25 0">
      <animate attributeName="d" values={wave} begin={`-${index*.7}s`} dur={`${2.5+.31*index}s`} repeatCount="indefinite"/>
   </path>)}
   <path d="M-21 2Q-10-9 4 0T25 0" fill="none" stroke="#632724" strokeWidth="6.4" strokeDasharray=".75 2.4" opacity=".65">
     <animate attributeName="d" values={wave} begin={`-${index*.7}s`} dur={`${2.5+.31*index}s`} repeatCount="indefinite"/>
   </path>
   <ellipse cx="2" rx="4" ry="3.9" fill="#ec9375" stroke="#98463b" strokeWidth=".7"/>
  </g>
  <animateMotion path={lanes[index]} begin={`-${index*5.1+2.3}s`} dur={`${21+index*4}s`} repeatCount="indefinite" rotate="auto"
    keyPoints=".06;.21;.77;.98;.98;.75;.13;.06" keyTimes="0;.14;.36;.46;.56;.73;.92;1" calcMode="linear"/>
 </g>;
}
// Same body proportions as the approved aquarium: ~2.6 mm and ~15.5 mm in a metre-wide bed.
const springScale=2.6*.79/30,woodScale=15.5*.79/32;
const nearby=(points:number|undefined,cap:number)=>typeof points==="number"&&points>0?Math.min(cap,Math.max(1,Math.ceil(points))):0;
export function KqBedAquarium({bed,running,stage,cycle,serverNow,compact=false}:{bed:KqLivingBed;running:boolean;stage?:string;cycle?:KqCultureCycle;serverNow?:number;compact?:boolean}){
 const svg=useRef<SVGSVGElement>(null),id=useId();
 const [playing,setPlaying]=useState(false);
 const [selection,setLens]=useState<"all"|"worms"|"spring"|"wood"|"fungi"|"air"|"roots">("all");
 const worms=bed.colonies ? nearby(bed.colonies.worms.points,4) : (bed.worms?1:0);
 const spring=bed.colonies ? nearby(bed.colonies.springtails.points,8) : (bed.springtails?1:0);
 const wood=nearby(bed.colonies?.woodlice?.points,5);
 const fungi=bed.colonies?.decomposers?.fungi;
 const hasFungi=!!fungi&&fungi!=="absent";
 const cover=bed.mulch?.code??(bed.covered?"residues":null);

 const frame=kqBedVisualGrowth(running,cycle,serverNow,stage);
 const sceneTop=frame&&frame.phase>=2 ? Math.min(0,Math.floor(223-(frame.phase>=3?382:356)*(.12+.88*frame.shoot)-26)) : 0;
 const observable=[{key:"roots",name:"Racines",present:!!frame&&frame.primary>0},{key:"worms",name:"Vers",present:worms>0},{key:"spring",name:"Collemboles",present:spring>0},{key:"wood",name:"Cloportes",present:wood>0},{key:"fungi",name:"Champignons",present:hasFungi},{key:"air",name:"Galeries",present:worms>0}] as const;
 const [closeUp,setMacro]=useState(false);
 const lens=observable.some(x=>x.key===selection&&x.present)?selection:"all";
 const macro=closeUp&&lens!=="all";
 const specimenMacro=macro&&(lens==="spring"||lens==="wood")?lens:null;
 const photoMacro=macro&&(lens==="spring"||lens==="wood"||lens==="fungi")?lens:null;
 useEffect(()=>{
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  const sync=()=>setPlaying(!media.matches);sync();media.addEventListener("change",sync);
  return ()=>media.removeEventListener("change",sync);
 },[]);
 useEffect(()=>{
  const el=svg.current;
  if(!el)return;
  let visible=typeof IntersectionObserver==="undefined";
  const update=()=>{
    if(playing&&visible&&!document.hidden)el.unpauseAnimations?.();
    else el.pauseAnimations?.();
  };
  const observer=visible?null:new IntersectionObserver(entries=>{
   visible=entries[entries.length-1]?.isIntersecting??false;
   update();
  });
  update();
  observer?.observe(el);
  document.addEventListener("visibilitychange",update);
  return ()=>{observer?.disconnect();document.removeEventListener("visibilitychange",update);};
 },[playing,macro]);
 const focus=(id:string)=>lens==="all"||lens===id?1:.18;
 const habitat=bed.colonies?.habitat;
 // The server index already includes the gallery bonus. Never infer air from the SVG.
 const air=habitat?.active ? habitat.airIndex : null;
 const bonus=habitat?.active && worms ? habitat.wormAirBonus : null;
 const airCaption=air!=null ? `Air aux racines : ${air}/100${habitat?.airNow?" · manque d’air":""}.` : "";
 const galleryCaption=bonus==null ? "" : bonus>0 ? `Bonus des galeries : +${bonus} pts.` : "Galeries : pas de bonus d’air pour l’instant.";
 const mulchCaption=bed.mulch?.active ? KQ_MULCH_DESCRIPTIONS[bed.mulch.code] : bed.mulch ? "Protection terminée." : "";
 const descriptions:Record<typeof selection,string>={
  all:mulchCaption || "Mouvements illustrés, sans avancer le temps de jeu.",
  roots:"Le tracé illustre le stade de la plante, pas la longueur réelle des racines.",
  worms:"Les vers creusent des galeries. Les petits amas illustrent leurs déjections.",
  spring:"Les collemboles sont minuscules : utilise « Voir de près » pour distinguer leurs sauts.",
  wood:"Les cloportes fragmentent la litière. Ils restent surtout près de la surface.",
  fungi:"Les filaments représentent le mycélium. Leur présence suit l’activité affichée par le bac.",
  air:"Les galeries facilitent la circulation de l’air ; elles ne produisent pas d’oxygène.",
 };

 const Observer=compact?"details":"div";
 return <figure className={styles.aquarium} data-compact={compact||undefined} data-bed-aquarium data-observing={lens} data-macro={macro||undefined} aria-label="Coupe animée du bac">
  <div className={styles.aquariumStage}>
  <svg ref={svg} viewBox={macro?(lens==="roots"?"340 250 338 291":lens==="wood"?"580 268 230 160":lens==="spring"?"265 270 310 204":lens==="fungi"?"240 269 510 309":lens==="air"?"390 249 280 269":"254 235 520 293"):`0 ${sceneTop} 1000 ${623-sceneTop}`} role="img" aria-label="Bac en bois vu en coupe, habitants de la sauvegarde" className={styles.aquariumArt}>
   <defs>
    <clipPath id={id}><path d="M118 266Q480 259 881 268L881 530H117Z"/></clipPath><clipPath id={id+"cover"}><path d="M169 137L854 123L919 196L875 258L113 257L86 217Z"/></clipPath>
    <radialGradient id={id+"worm"}><stop stopColor="#ffceb2"/><stop offset="1" stopColor="#cd6253"/></radialGradient>
   </defs>
   {(spring>0||wood>0)&&<KqBedFaunaDefinitions prefix={id}/>}
   <KqBedBackdrop id={id} top={sceneTop}/>
   {cover&&<KqBedLitter id={id} cover={cover} faded={bed.mulch?.active===false}/>}
   <g clipPath={`url(#${id})`}>
    <KqBedMinerals mix={bed.mix?.dosage}/>
    {frame&&frame.phase>0&&<path d="M502 263L503 270" stroke="#d7bb8a" strokeWidth="3" />}
    {frame&&<g opacity={lens==="all"||lens==="roots"?1:.32}><KqBedRootLayer frame={frame}/></g>}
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
      <Earthworm id={id} index={i}/>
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
   {frame&&frame.phase>0&&<ellipse cx="502" cy={frame.phase===1?238:223} rx={10+frame.shoot*40} ry={5+frame.shoot*5} fill="#120f09" opacity=".42"/>}
   {frame&&<KqBedPlantLayer frame={frame}/>}
   {!macro&&bed.area===1&&<g aria-hidden="true" fill="#fff1ce" stroke="#fff1ce" transform="translate(799 548)"><rect x="-21" y="-10" width="124" height="41" rx="4" fill="#182920" stroke="#b48548"/><g><path d="M0-5v10M0 0h79m0-5v10" fill="none" strokeWidth="2"/><text x="39.5" y="20" textAnchor="middle" stroke="none" fontSize="21">10 cm</text></g></g>}
  </svg>
  </div>
  <Observer className={styles.aquariumObserver} onToggle={compact?(event)=>{if(event.target instanceof HTMLDetailsElement&&!event.target.open){setLens("all");setMacro(false);}}:undefined}>
  {compact&&<summary>Observer à la loupe</summary>}
  <div className={styles.aquariumTools}>
   <strong className={styles.aquariumTitle}>{macro?"À la loupe":"Vie du sol"}</strong>
   <button type="button" className={styles.aquariumPause} aria-label={playing?"Mettre en pause":"Animer la coupe"} onClick={()=>setPlaying(v=>!v)}>
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d={playing?"M5 3h5v18H5zM14 3h5v18h-5z":"M6 3l15 9-15 9Z"}/></svg>{playing?"Pause":"Animer"}
   </button>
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
  </Observer>
  <figcaption aria-live="polite">
   {frame&&<strong>{frame.label} · </strong>}{cover&&<strong>{KQ_MULCH_LABELS[cover]}{bed.mulch?.active===false?" · à retirer":""} · </strong>}
   {descriptions[lens]}
   {["all","roots","worms","air"].includes(lens)&&(airCaption||galleryCaption)&&<span>{airCaption} {galleryCaption}</span>}
   {lens==="all"&&!observable.some(x=>x.key!=="roots"&&x.present)&&<span>Pas d’habitants visibles pour l’instant.</span>}
   {!worms&&!bed.careDue&&<span>Pour introduire des vers, ouvre « Populations ».</span>}
  </figcaption>
 </figure>;
}
