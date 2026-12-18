"use client";
import {useId,useState,type ReactNode} from "react";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import {describeKqCompanionNeed,describeKqCompanionWater,kqBedPlantX,kqBedPlantPositionLabel,KQ_BED_PLANT_ANCHORS,KQ_BED_COMPANION_HINTS,KQ_BED_COMPANION_NAMES,KQ_BED_COMPANION_POSITION,KQ_BED_COMPANION_STAGES,isKqBedCompanionSpecies,type KqBedPlacement,type KqBedCompanion,type KqBedCompanionContainer,type KqBedCompanionOptions,type KqBedCompanionSpecies} from "@/lib/kq-bed-companions";
import type {KqLivingBed,KqMediumCommand} from "@/lib/kq-medium-recipes";
import type {KqCutawayTools} from "./KqBedEcosystem";
import board from "./KqWarehousePilotage.module.css";
import css from "./KqLivingBedControls.module.css";

export function KqBedCompanions({bed,zoneId,options,cash,disabled,choose,confirmation,onObserve,placementTools}:{
 bed:KqLivingBed;zoneId:string;options:KqBedCompanionOptions;cash:number;disabled:boolean;
 choose:(cmd:KqMediumCommand,label:string,result:string)=>void;confirmation?:ReactNode;onObserve?:()=>void;placementTools?:KqCutawayTools;
}){
 const prefix=useId();
 const [species,setSpecies]=useState<KqBedCompanionSpecies>("basil");
 const [container,setContainer]=useState<KqBedCompanionContainer>("bed");
 const [preferred,setPosition]=useState<number|null>(null);
 const [pickedSite,setPickedSite]=useState<{site:KqBedPlacement;revision:number}>();
 const placement=pickedSite?.revision===bed.revision?pickedSite.site:undefined;
 const plants=bed.companions??[];
 const available=KQ_BED_COMPANION_POSITION.map((label,i)=>({label,i})).filter(({i})=>!plants.some(p=>p.position===i||!placementTools&&Math.abs(kqBedPlantX(p)-KQ_BED_PLANT_ANCHORS[i])<84));
 const position=available.some(p=>p.i===preferred)?preferred??0:available[0]?.i??-1;
 const clover=species==="white-clover";
 const chosenContainer=clover?"bed":container;
 const unitPrice=options.prices[species];
 const price=(unitPrice??0)+(chosenContainer==="pot"?options.potCents:0);
 const full=chosenContainer==="bed"&&plants.filter(p=>p.container==="bed").length>=Math.min(4,bed.area*2);
 const tooClose=placement&&plants.some(p=>Math.abs(kqBedPlantX(p)-placement.x)<84);
 const reason=unitPrice===undefined?"Cette plante n’est pas disponible.":position<0?"Plus d’emplacement libre.":full?clover?"Plus de place dans le bac.":"Plus de place pour les racines communes. Choisis un pot séparé.":cash<price?"Trésorerie insuffisante.":tooClose?"Ce point est trop près d’une autre compagne. Choisis un nouvel emplacement.":null;
 function act(p:KqBedCompanion,action:"bed-companion-prune"|"bed-companion-remove"|"bed-companion-water"){
  const name=`${KQ_BED_COMPANION_NAMES[p.species]} (${kqBedPlantPositionLabel(p).toLowerCase()}, ${p.container==="pot"?"pot séparé":"bac partagé"})`;
  const clip=action==="bed-companion-remove"?p.biomass:Math.min(22,Math.floor(p.biomass/3));
  const label=action==="bed-companion-water"?`Arroser le pot de ${name} ? 0 € · réserve du pot seulement.`:
   action==="bed-companion-prune"?`Tailler ${name} ? 0 € · environ ${clip} points de matière végétale resteront sur le bac.`:
   `Retirer ${name} ? 0 € · environ ${clip} points de matière végétale resteront sur le bac et l’emplacement sera libéré.`;
  choose({action,zoneId,expectedRevision:bed.revision,companionId:p.id},label,
    action==="bed-companion-water"?"Réserve du pot rechargée.":action==="bed-companion-prune"?"Taille enregistrée.":"Emplacement libéré.");
 }
 return <section aria-label="Plantes compagnes" data-bed-companions className={css.companions}>
  {plants.length>0?<ul>
   {plants.map(p=><li key={p.id} data-bed-companion={p.id}>
    <strong>{KQ_BED_COMPANION_NAMES[p.species]}</strong>
    <p>{KQ_BED_COMPANION_STAGES[p.stage]} · {p.species==="white-clover"?"Couvert vivant":p.container==="pot"?"Pot séparé":"Bac partagé"} · {kqBedPlantPositionLabel(p)}</p>
    <p>{describeKqCompanionWater(p)} · Couvert : {p.cover}/100</p>
    {p.shadedByStraw&&<p data-bed-clover-shade>La paille fraîche ralentit sa levée.</p>}
    {describeKqCompanionNeed(p)&&<p data-bed-companion-need>{describeKqCompanionNeed(p)}</p>}
    {p.stage!=="senescent"&&<>
     <p id={`${prefix}-prune-${p.id}`}>Biomasse {p.biomass}/100 · taille possible dès 35.</p>
     {p.container==="pot"&&<p id={`${prefix}-water-${p.id}`}>{p.water===null?"Arrosage indisponible sans relevé d’eau.":"Arrosage possible sous 65/100 d’eau."}</p>}
    </>}
    <div className={css.bedActions}>
     {p.container==="pot"&&p.stage!=="senescent"&&<button type="button" className={board.control} aria-describedby={`${prefix}-water-${p.id}`} disabled={disabled||p.water===null||p.water>=65} onClick={()=>act(p,"bed-companion-water")}>Arroser le pot</button>}
     {p.stage!=="senescent"&&<button type="button" className={board.control} aria-describedby={`${prefix}-prune-${p.id}`} disabled={disabled||p.biomass<35} onClick={()=>act(p,"bed-companion-prune")}>{p.species==="white-clover"?"Couper et laisser":"Tailler"}</button>}
     <button type="button" className={board.control} disabled={disabled} onClick={()=>act(p,"bed-companion-remove")}>Retirer</button>
    </div>
   </li>)}
  </ul>:<p>Aucune compagne dans ce bac.</p>}
  {bed.companionLitter&&<p data-bed-companion-litter>Matière des compagnes : {bed.companionLitter.fresh} fraîche{bed.companionLitter.fragments!==undefined&&` · ${bed.companionLitter.fragments} fragmentée`} · {bed.companionLitter.processed} transformée (points de jeu).{(bed.companionLitter.nitrogenCredited??0)>0&&<small> · {bed.companionLitter.nitrogenCredited} {bed.companionLitter.nitrogenCredited===1?"point d’azote déjà restitué":"points d’azote déjà restitués"}.</small>}</p>}
  {plants.length>0&&onObserve&&<button type="button" onClick={onObserve} className={board.control} disabled={disabled}>Retrouver les plantes dans la coupe</button>}
  <details open={placementTools?true:undefined}>
   <summary>{options.prices["white-clover"]===undefined?"Planter une compagne":"Planter ou semer un couvert"}</summary>
   <div className={css.companionFields}>
    <label>Plante<select value={species} disabled={disabled} onChange={e=>{if(isKqBedCompanionSpecies(e.target.value))setSpecies(e.target.value);}}>{Object.entries(KQ_BED_COMPANION_NAMES).filter(([id])=>isKqBedCompanionSpecies(id)&&options.prices[id]!==undefined).map(([id,name])=><option key={id} value={id}>{name}{id==="white-clover"?" · couvert vivant":""}</option>)}</select></label>
    {!clover&&<label>Contenant<select value={container} disabled={disabled} onChange={e=>setContainer(e.target.value==="pot"?"pot":"bed")}><option value="bed">Bac partagé</option><option value="pot">Pot séparé</option></select></label>}
    {!placementTools&&<label>Emplacement<select value={position} disabled={disabled||position<0} onChange={e=>setPosition(Number(e.target.value))}>{available.length?available.map(p=><option key={p.i} value={p.i}>{p.label}</option>):<option value={-1}>Aucune place libre</option>}</select></label>}
   </div>
   {clover?<p data-bed-clover-info>{KQ_BED_COMPANION_HINTS[species]} {bed.mulch?.code==="straw"&&bed.mulch.active?"La paille fraîche ralentit la levée.":""}</p>:
   <p>{chosenContainer==="pot"?"Réserve d’eau séparée à arroser à la main.":`La compagne puise dans l’eau du bac. ${species==="basil"||species==="marigold"?"Au milieu après 12 jours de jeu.":"En surface, même une fois installée."} Son prélèvement diminue après l’installation.`} {KQ_BED_COMPANION_HINTS[species]}</p>}
   {placementTools&&<div className={css.bedActions}>
    {placement&&<span data-bed-chosen-site>{Math.round(placement.x/10)} % depuis la gauche</span>}
    <button className={board.control} type="button" disabled={disabled||position<0||full} data-bed-pick-plant-site
     onClick={()=>placementTools.locate(true,site=>setPickedSite({site,revision:bed.revision}))}>{placement?"Changer l’endroit":"Choisir sur la coupe"}</button>
   </div>}
   {reason&&<p>{reason}</p>}
   <button type="button" className={board.control} data-bed-companion-plant disabled={disabled||!!reason||!!placementTools&&!placement} onClick={()=>{
    choose({action:"bed-companion-plant",zoneId,expectedRevision:bed.revision,species,container:chosenContainer,position,expectedPriceCents:price,...(placement?{placement}:{})},
      `${clover?"Semer":"Planter"} : ${KQ_BED_COMPANION_NAMES[species]} (${kqBedPlantPositionLabel({position,placement}).toLowerCase()}, ${chosenContainer==="pot"?"pot séparé":"bac partagé"}) ? ${formatKqCash(price)} de jeu.`,clover?"Trèfle semé dans la coupe.":"Plante installée. Retrouve-la dans la coupe.");
   }}>{clover?"Semer":"Planter"}{unitPrice!==undefined&&` · ${formatKqCash(price)}`}</button>
  </details>
  {confirmation}
 </section>;
}
