"use client";
import {useEffect,useId,useRef,useState} from "react";
import {KQ_BED_WORM_GUILDS,KQ_BED_WORM_LABELS,type KqBedArthropodKind,type KqBedWorm,type KqBedWormGuild,type KqLivingBed} from "@/lib/kq-medium-recipes";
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
const galleryLayers=[
 {key:"top",path:"M516 266C525 279 512 299 520 309S516 324 524 332"},
 {key:"mid",path:"M524 332Q536 347 524 367T527 410"},
 {key:"deep",path:"M527 410C548 449 526 472 558 498"},
] as const;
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
function Earthworm({id,index,layer,guild,connected,specimen,onInspect,selected}:{
 id:string;index:number;layer?:number;guild?:KqBedWormGuild;connected?:boolean;
 specimen?:KqBedWorm;onInspect?:()=>void;selected?:boolean;
}) {
 const x=294+(index%6)*84, y=302+(layer??0)*79+(index%2)*14;
 const path=guild==="anecic"&&connected ? "M516 270Q506 302 524 332T527 410Q548 450 551 482" :
   layer===undefined?lanes[index]:`M${x-46} ${y+13}Q${x-25} ${y-15} ${x} ${y}T${x+46} ${y-5}`;
 const color=guild==="endogeic"?"#c8b095":guild==="anecic"?"#b79674":`url(#${id}worm)`;
 const sizeBase=guild==="epigeic"?.63:guild==="anecic"?1.24:.91;
 const strokes=[
  ["#2f1918",9.4],["#a94336",7.1],[color,5.9],["#ffc795",1.3]
 ] as const;
 const wave="M-21 2Q-10-9 4 0T25 0;M-17 1Q-9 11 2 0T22-1;M-21 2Q-10-9 4 0T25 0";
 const size=sizeBase*(specimen?.stage==="juvenile"?.58:1)+(index%4)*.047;
 return <g onClick={onInspect} onKeyDown={onInspect?(event)=>{
   if(event.key==="Enter"||event.key===" "){event.preventDefault();onInspect();}
  }:undefined} role={onInspect?"button":undefined} tabIndex={onInspect?0:undefined}
  aria-label={specimen&&guild?`${KQ_BED_WORM_LABELS[guild].name}, ver ${specimen.id}`:undefined}
  aria-pressed={onInspect?selected:undefined} data-worm-id={specimen?.id}>
  {onInspect&&<circle r="50" fill="#fff5da" fillOpacity={selected?.12:0} stroke="#f4d184" strokeWidth="2"
   strokeOpacity={selected?1:0} pointerEvents="all"/>}
  <g transform={`scale(${size})`}>
   {strokes.map(([color,width],i)=><path key={color} fill="none" strokeLinecap="round" stroke={color} strokeWidth={width}
      transform={i===3?"translate(0 -1.6)":undefined} d="M-21 2Q-10-9 4 0T25 0">
      <animate attributeName="d" values={wave} begin={`-${index*.7}s`} dur={`${2.5+.31*index}s`} repeatCount="indefinite"/>
   </path>)}
   <path d="M-21 2Q-10-9 4 0T25 0" fill="none" stroke="#632724" strokeWidth="6.4" strokeDasharray=".75 2.4" opacity=".65">
     <animate attributeName="d" values={wave} begin={`-${index*.7}s`} dur={`${2.5+.31*index}s`} repeatCount="indefinite"/>
   </path>
   <ellipse cx="2" rx="4" ry="3.9" fill="#ec9375" stroke="#98463b" strokeWidth=".7"/>
  </g>
  <animateMotion path={path} begin={`-${index*5.1+2.3}s`} dur={`${21+index*4}s`} repeatCount="indefinite" rotate="auto"
    keyPoints=".06;.21;.77;.98;.98;.75;.13;.06" keyTimes="0;.14;.36;.46;.56;.73;.92;1" calcMode="linear"/>
 </g>;
}
// Same body proportions as the approved aquarium: ~2.6 mm and ~15.5 mm in a metre-wide bed.
const springScale=2.6*.79/30,woodScale=15.5*.79/32;
const faunaCard={
 springtails:{name:"Collembole",role:"Participe à la transformation de la matière organique fine."},
 woodlice:{name:"Cloporte",role:"Fragmente la litière, ce qui facilite sa décomposition."},
};
const nearby=(points:number|undefined,cap:number)=>typeof points==="number"&&points>0?Math.min(cap,Math.max(1,Math.ceil(points))):0;
// Thin out visual specimens while keeping their depth distribution. One
// icon is not one real specimen, and a tiny population may not be drawn.
function representativeLayer(points:readonly number[]|undefined,i:number,visible:number) {
 if(!points || visible<1)return undefined;
 const total=points[0]+points[1]+points[2];
 if(!total)return undefined;
 const quantile=(i+.5)*total/visible;
 return quantile<points[0]?0:quantile<points[0]+points[1]?1:2;
}
export function KqBedAquarium({bed,running,stage,cycle,serverNow,compact=false}:{bed:KqLivingBed;running:boolean;stage?:string;cycle?:KqCultureCycle;serverNow?:number;compact?:boolean}){
 const svg=useRef<SVGSVGElement>(null),id=useId();
 const [playing,setPlaying]=useState(false);
 const [selection,setLens]=useState<"all"|"worms"|"spring"|"wood"|"fungi"|"air"|"roots">("all");
 const pockets=bed.colonies?.habitat?.samples ? bed.colonies.habitat.pockets : undefined;
 const currentWorms=bed.colonies?.worms.points??(bed.worms?1:0);
 const wormLayers=pockets?.wormLayers;
 const life=bed.colonies?.habitat?.wormLife;
 const [inspection,setInspection]=useState<{guild:KqBedWormGuild;id:number}|null>(null);
 const selectedWorm=inspection&&life?.[inspection.guild]?.animals.find(w=>w.id===inspection.id);
 const lifeWorms=life?KQ_BED_WORM_GUILDS.flatMap(guild=>(life[guild]?.animals??[])
  .map((specimen,index)=>({guild,specimen,index}))):null;
 const guildWorms=wormLayers&&bed.colonies?.wormGuilds ? KQ_BED_WORM_GUILDS.flatMap((guild,i)=>{
  if(!bed.colonies?.wormGuilds?.[guild])return [];
  const layer=representativeLayer(wormLayers[guild],0,1);
  return layer===undefined?[]:[{guild,layer,index:i}];
 }):null;
 const arthropods=bed.colonies?.habitat?.arthropodLife;
 const [faunaInspection,setFaunaInspection]=useState<{kind:KqBedArthropodKind;id:number}|null>(null);
 const selectedFauna=faunaInspection&&arthropods?.[faunaInspection.kind]?.animals.find(a=>a.id===faunaInspection.id);
 const selectFauna=(kind:KqBedArthropodKind,id:number)=>{setFaunaInspection({kind,id});setInspection(null);};
 const currentSpring=bed.colonies?.springtails.points??(bed.springtails?1:0);
 const currentWood=bed.colonies?.woodlice?.points??0;
 // An observation can lag behind a manual relocation. Never show a colony
 // that the authoritative current total says has already left the bed.
 const worms=lifeWorms?.length??guildWorms?.length??nearby(currentWorms===0?0:pockets?.worms.reduce((a,b)=>a+b)||currentWorms,4);
 const spring=arthropods?.springtails?.animals.length??nearby(currentSpring===0?0:pockets?.springtails.reduce((a,b)=>a+b)||currentSpring,8);
 const wood=arthropods?.woodlice?.animals.length??nearby(currentWood===0?0:pockets?.woodlice.reduce((a,b)=>a+b)||currentWood,5);
 const fungi=bed.colonies?.decomposers?.fungi;
 const mycelium=bed.colonies?.habitat?.mycelium;
 const hasFungi=mycelium?mycelium.some(Boolean):!!fungi&&fungi!=="absent";
 const cover=bed.mulch?.code??(bed.covered?"residues":null);
 const mulchWork=bed.mulchNutrients?.layer;
 const decomposed=bed.mulchTopUp?100-bed.mulchTopUp.remainingPercent:mulchWork?.reactive?mulchWork.decomposedPercent:undefined;

 const frame=kqBedVisualGrowth(running,cycle,serverNow,stage);
 const sceneTop=frame&&frame.phase>=2 ? Math.min(0,Math.floor(223-(frame.phase>=3?382:356)*(.12+.88*frame.shoot)-26)) : 0;
 const galleryState=bed.colonies?.habitat?.galleries;
 const hasGallery=galleryState?galleryLayers.some(layer=>galleryState[layer.key]>0):worms>0;
 const observable=[{key:"roots",name:"Racines",present:!!frame&&frame.primary>0},{key:"worms",name:"Vers",present:worms>0},{key:"spring",name:"Collemboles",present:spring>0},{key:"wood",name:"Cloportes",present:wood>0},{key:"fungi",name:"Champignons",present:hasFungi},{key:"air",name:"Galeries",present:hasGallery}] as const;
 const [closeUp,setMacro]=useState(false);
 const lens=observable.some(x=>x.key===selection&&x.present)?selection:"all";
 const macro=closeUp&&lens!=="all";
 // A stable 44 px control for touch, instead of asking players to hit
 // moving silhouettes. It opens the same detail card as tapping an animal.
 const inspectionTargets=lens==="worms"?(lifeWorms??[]).map(({guild,specimen})=>({
  key:`${guild}:${specimen.id}`,label:`${KQ_BED_WORM_LABELS[guild].name} · nº ${specimen.id}`,
  select:()=>{setInspection({guild,id:specimen.id});setFaunaInspection(null);},
 })):lens==="spring"||lens==="wood"?(()=>{
  const kind=lens==="spring"?"springtails":"woodlice";
  return (arthropods?.[kind]?.animals??[]).map(animal=>({
   key:`${kind}:${animal.id}`,label:`${faunaCard[kind].name} · nº ${animal.id}`,select:()=>selectFauna(kind,animal.id),
  }));
 })():[];
 const chosenTarget=inspection?`${inspection.guild}:${inspection.id}`:faunaInspection?`${faunaInspection.kind}:${faunaInspection.id}`:"";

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
  <svg ref={svg} viewBox={macro?(lens==="roots"?"340 250 338 291":lens==="wood"?(pockets?"586 255 220 278":"580 268 230 160"):lens==="spring"?(pockets?"260 255 320 278":"265 270 310 204"):lens==="fungi"?"240 269 510 309":lens==="air"?"390 249 280 269":"254 235 520 293"):`0 ${sceneTop} 1000 ${623-sceneTop}`} role={lifeWorms?.length||arthropods?.springtails?.animals.length||arthropods?.woodlice?.animals.length?"group":"img"} aria-label="Bac en bois vu en coupe, habitants de la sauvegarde" className={styles.aquariumArt}>
   <defs>
    <clipPath id={id}><path d="M118 266Q480 259 881 268L881 530H117Z"/></clipPath><clipPath id={id+"cover"}><path d="M169 137L854 123L919 196L875 258L113 257L86 217Z"/></clipPath>
    {pockets && <linearGradient id={id+"moisture"} x1="0" x2="0" y1="0" y2="1">
     {pockets.water.map((value,i)=><stop key={i} offset={["0","0.5","1"][i]} stopColor="#171c19" stopOpacity={value*.002}/>)}
    </linearGradient>}
    <radialGradient id={id+"worm"}><stop stopColor="#ffceb2"/><stop offset="1" stopColor="#cd6253"/></radialGradient>
   </defs>
   {(spring>0||wood>0)&&<KqBedFaunaDefinitions prefix={id}/>}
   <KqBedBackdrop id={id} top={sceneTop}/>
   {cover&&<KqBedLitter id={id} cover={cover} faded={bed.mulch?.active===false} decomposed={decomposed}/>}
   <g clipPath={`url(#${id})`}>
    <KqBedMinerals mix={bed.mix?.dosage}/>
    {pockets && <rect aria-hidden="true" data-pocket-water={pockets.water.join(",")} x="115" y="264"
     width="770" height="266" fill={`url(#${id}moisture)`}/>}
    {frame&&frame.phase>0&&<path d="M502 263L503 270" stroke="#d7bb8a" strokeWidth="3" />}
    {frame&&<g opacity={lens==="all"||lens==="roots"?1:.32}><KqBedRootLayer frame={frame}/></g>}
    {hasFungi&&<g data-live-fungi={fungi} fill="none" stroke="#e6d5aa" opacity={focus("fungi")*(fungi==="active"?.95:.48)}>
     {mycelium?mycelium.map((depth,layer)=>depth>0?<g key={layer}
       data-mycelium-layer={layer} data-mycelium-colonized={depth}
       transform={`translate(${layer*23} ${layer*76})`} opacity={.2+.8*depth/24}>
       {litterFilaments.map((shape,i)=><path key={shape} d={shape} pathLength={24}
        strokeDasharray={`${Math.max(1,depth-i*2)} 24`} strokeWidth={1.15}/>)}
      </g>:null):<KqLitterFilaments/>}</g>}
    {galleryState&&hasGallery&&<g data-live-galleries="tracked" opacity={lens==="air"?1:lens==="all"?.77:focus("worms")}>
     {galleryLayers.filter(layer=>galleryState[layer.key]>0).map(layer=>{
      const amount=galleryState[layer.key];
      const path=layer.key==="mid"&&wormLayers?.endogeic.some(Boolean)&&!wormLayers.anecic.some(Boolean)
       ?"M272 367Q335 338 387 365T507 362Q563 339 637 369":layer.path;
      return <path key={layer.key} d={path} data-gallery-layer={layer.key} data-gallery-depth={amount}
       pathLength="24" fill="none" stroke="#291c10" strokeWidth={8+amount/6}
       strokeDasharray={`${amount} 24`} strokeLinecap="round"/>;
     })}
    </g>}
    {worms>0&&<g data-live-worms opacity={lens==="air"?1:focus("worms")}>
     {!galleryState&&<g data-live-galleries opacity={lens==="air"?1:.74}>
      <path d={gallery} fill="none" stroke="#21150f" opacity=".72" strokeWidth="17" strokeLinecap="round"/>
      <path d={gallery} fill="none" stroke="#bd915f" strokeWidth="1.8" strokeDasharray="3 7"/>
      <g fill="#bef0e1" stroke="#31594e" strokeWidth="1" opacity={lens==="air"?1:.4}>
       {[0,1,2].map((n)=><circle key={n} r={3.5-n*.55} cx="0" cy="0"><animateMotion path="M516 266C524 294 512 309 524 329S507 374 527 410S527 471 558 498" begin={`${n*1.9}s`} dur="7.5s" repeatCount="indefinite"/></circle>)}
      </g>
     </g>}
     {[[573,493],[561,487],[528,278],[649,385]].map(([x,y],i)=><ellipse key={x} cx={x} cy={y} rx={4.5-i*.45} ry={2.9-i*.24} fill="#b68e64" stroke="#302218" strokeWidth=".7" data-live-cast />)}
     {!life&&bed.colonies?.worms?.status==="steady"&&<g data-live-cocoon aria-hidden="true" fill="#bc8750" stroke="#674622" strokeWidth=".8">
       <path d="M398 362q-4-4-1-8 3-4 7-1 5 4 0 8l-3 3z"/>
       <path d="M468 389q-4-4-1-8 3-4 7-1 5 4 0 8l-3 3z"/>
     </g>}
     {lifeWorms ? lifeWorms.map(({guild,specimen,index})=>
      <g key={`${guild}:${specimen.id}`} data-worm-guild={guild} data-fauna-layer={specimen.layer}>
       <Earthworm id={id} index={index} layer={specimen.layer} guild={guild} specimen={specimen}
        connected={index===0&&!!galleryState?.deep} onInspect={()=>{setInspection({guild,id:specimen.id});setFaunaInspection(null);}}
        selected={inspection?.guild===guild&&inspection.id===specimen.id}/>
      </g>) : guildWorms ? guildWorms.map(({guild,index,layer})=>
      <g key={guild} data-worm-guild={guild} data-fauna-layer={layer} aria-label={KQ_BED_WORM_LABELS[guild].name}>
       <Earthworm id={id} index={index} layer={layer} guild={guild} connected={!!galleryState?.deep}/>
      </g>) : Array.from({length:worms},(_,i)=>{
      const layer=representativeLayer(pockets?.worms,i,worms);
      return <g key={i} data-fauna-layer={layer} opacity={lens==="air"?.27:1}>
       <Earthworm id={id} index={i} layer={layer}/>
      </g>;
     })}
    </g>}
    {(["springtails","woodlice"] as const).map(kind=>{
     const springKind=kind==="springtails", count=springKind?spring:wood;
     const tracked=arthropods?.[kind]?.animals;
     if(!count)return null;
     return <g key={kind} data-live-springtails={springKind||undefined} data-live-woodlice={!springKind||undefined}
      opacity={focus(springKind?"spring":"wood")}>
      {Array.from({length:count},(_,i)=>{
       const animal=tracked?.[i];
       const layer=animal?.layer??representativeLayer(pockets?.[kind],i,count);
       const selected=!!animal&&faunaInspection?.kind===kind&&faunaInspection.id===animal.id;
       const resting=animal?.activity==="refuge";
       const scale=(springKind?springScale:woodScale)*(animal?.stage==="juvenile"?.58:1);
       return <g key={animal?.id??i} data-fauna-layer={layer} transform={`translate(${springKind?280+i*37:612+i*31} ${layer===undefined?300+i%3*13:294+layer*81+i%3*9})`}
        data-arthropod-id={animal?.id} onClick={animal?()=>selectFauna(kind,animal.id):undefined}
        role={animal?"button":undefined} tabIndex={animal?0:undefined} aria-pressed={animal?selected:undefined}
        aria-label={animal?`${faunaCard[kind].name} nº ${animal.id}`:undefined}
        onKeyDown={animal?event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();selectFauna(kind,animal.id);}}:undefined}>
        {animal&&<circle r="19" fill="#ffe2a3" fillOpacity={selected?.24:0} stroke="#ffe2a3" strokeOpacity={selected?1:0} pointerEvents="all"/>}
        <g transform={`scale(${scale})`}>{springKind?<KqBedSpringtail prefix={id}/>:<KqBedWoodlouse prefix={id}/>}</g>
        {!resting&&(springKind?<animateTransform attributeName="transform" additive="sum" type="translate"
         values="0 0;0 0;8 -12;20 -2;28 0;0 0" keyTimes="0;.48;.55;.62;.76;1"
         dur={`${4.1+i*.7}s`} repeatCount="indefinite"/>:<animateTransform attributeName="transform" additive="sum"
         type="translate" values="0 0;15 4;26 -2;0 0" dur={`${13+i*2}s`} repeatCount="indefinite"/>)}
       </g>;
      })}
     </g>;
    })}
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
   {!!inspectionTargets.length&&<select className={styles.aquariumAnimalSelect} aria-label="Choisir un habitant de la coupe"
    value={inspectionTargets.some(a=>a.key===chosenTarget)?chosenTarget:""}
    onChange={event=>{
     const chosen=inspectionTargets.find(a=>a.key===event.target.value);
     if(chosen)chosen.select();
     else{setInspection(null);setFaunaInspection(null);}
    }}>
    <option value="">Choisir un habitant</option>
    {inspectionTargets.map(animal=><option key={animal.key} value={animal.key}>{animal.label}</option>)}
   </select>}
   {lens!=="all"&&<button type="button" aria-pressed={macro} onClick={()=>setMacro(v=>!v)}>{macro?"Retour au bac":"Voir de près"}</button>}
  </div>
  {photoMacro&&<div className={styles.aquariumSpecimen}>
   <div className={styles.aquariumPhoto} data-macro-photo={photoMacro} aria-hidden="true"/>
   {specimenMacro&&<KqBedSpecimenMacro kind={specimenMacro}/>}
   <span><strong>{photoMacro==="wood"?"Cloporte":photoMacro==="spring"?"Collembole":"Mycélium de litière"}</strong><br/>Détail agrandi · illustration</span>
  </div>}
  </Observer>
  {inspection&&<section aria-label="Fiche du ver" className={styles.aquariumInspection} aria-live="polite">
   <div><strong>{KQ_BED_WORM_LABELS[inspection.guild].name} · nº {inspection.id}</strong>
    <button type="button" onClick={()=>setInspection(null)}>Fermer la fiche</button></div>
   {selectedWorm?<><p>{selectedWorm.stage==="adult"?"Adulte":"Juvénile"} · {Math.floor(selectedWorm.age/4)} j {selectedWorm.age%4*6} h de jeu · Santé {selectedWorm.health}/100</p>
    <p>{KQ_BED_WORM_LABELS[inspection.guild].role}</p></>:<p>Ce ver ne figure plus parmi les individus vivants.</p>}
  </section>}
  {faunaInspection&&<section aria-label="Fiche de l’habitant" className={styles.aquariumInspection} aria-live="polite">
   <div><strong>{faunaCard[faunaInspection.kind].name} nº {faunaInspection.id}</strong>
    <button type="button" onClick={()=>setFaunaInspection(null)}>Fermer la fiche</button></div>
   {selectedFauna?<><p>{selectedFauna.stage==="adult"?"Adulte":"Juvénile"} · {Math.floor(selectedFauna.age/4)} j {selectedFauna.age%4*6} h de jeu · Santé {selectedFauna.health}/100</p>
    <p>{selectedFauna.activity==="refuge"?"À l’abri dans le sol.":selectedFauna.activity==="fragment"?"Fragmente la litière.":"Explore la matière organique."}</p>
    <p>{faunaCard[faunaInspection.kind].role}</p></>:<p>Cet habitant ne figure plus parmi les individus vivants.</p>}
  </section>}
  <figcaption aria-live="polite">
   {lens==="worms"&&guildWorms?.length ? <span>{guildWorms.map(({guild})=>KQ_BED_WORM_LABELS[guild].name).join(" · ")}. </span>:null}
   {frame&&<strong>{frame.label} · </strong>}{cover&&<strong>{KQ_MULCH_LABELS[cover]}{bed.mulch?.active===false?" · à retirer":""} · </strong>}
   {descriptions[lens]}
   {["all","roots","worms","air"].includes(lens)&&(airCaption||galleryCaption)&&<span>{airCaption} {galleryCaption}</span>}
   {lens==="all"&&!observable.some(x=>x.key!=="roots"&&x.present)&&<span>Pas d’habitants visibles pour l’instant.</span>}
   {!worms&&!bed.careDue&&<span>{life?"Aucun ver vivant au dernier relevé.":"Pour introduire des vers, ouvre « Populations »."}</span>}
  </figcaption>
 </figure>;
}
