"use client";
import {useId,useState,useRef,type ReactNode} from "react";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import {describeKqCompanionNeed,describeKqCompanionWater,kqBedPlantX,kqBedPlantPositionLabel,KQ_BED_PLANT_ANCHORS,KQ_BED_COMPANION_HINTS,KQ_BED_COMPANION_NAMES,KQ_BED_COMPANION_POSITION,KQ_BED_COMPANION_STAGES,isKqBedCompanionSpecies,type KqBedPlacement,type KqBedCompanion,type KqBedCompanionContainer,type KqBedCompanionOptions,type KqBedCompanionSpecies} from "@/lib/kq-bed-companions";
import type {KqLivingBed,KqMediumCommand} from "@/lib/kq-medium-recipes";
import type {KqCutawayTools} from "./KqBedEcosystem";
import {ChevronRight,Droplet,Leaf,LockKeyhole,MapPin,Plus,Recycle,Scissors,Sprout} from "lucide-react";
import {CompanionPortrait} from "./KqBedCompanionPortrait";
import {KqProgressMeter} from "./KqVisuals";
import ui from "./KqBedCompanions.module.css";

function Reading({kind,label,value,threshold}:{
 kind:"water"|"cover"|"biomass";label:string;value:number|null;threshold?:number;
}){
 const Icon=kind==="water"?Droplet:kind==="cover"?Leaf:Sprout;
 return <div className={ui.reading} data-reading={kind}>
  <Icon size={16} aria-hidden="true"/>
  {value===null?<span className={ui.missing}>Eau non relevée</span>:
    <KqProgressMeter label={label} value={value} max={100} valueLabel={value+"/100"}/>}
  {value!==null&&threshold!=null&&<span className={ui.tick} aria-hidden="true"><i style={{left:threshold+"%"}}/></span>}
 </div>;
}

function PlantRow({plant:p,disabled,act,confirmation}:{
 plant:KqBedCompanion;disabled:boolean;confirmation?:ReactNode;
 act:(plant:KqBedCompanion,action:"bed-companion-prune"|"bed-companion-remove"|"bed-companion-water")=>void;
}){
 const prefix=useId();
 const [details,setDetails]=useState(false);
 const living=p.stage!=="senescent",pot=p.container==="pot",clover=p.species==="white-clover";
 const need=describeKqCompanionNeed(p);
 const name=KQ_BED_COMPANION_NAMES[p.species],position=kqBedPlantPositionLabel(p);
 const pruneId=`${prefix}-prune-${p.id}`,waterId=`${prefix}-water-${p.id}`;
 const canCut=p.biomass>=35,canWater=p.water!==null&&p.water<65;
 const container=clover?"Couvert vivant":pot?"Pot séparé":"Bac partagé";
 return <li data-bed-companion={p.id} className={ui.plant}>
  <div className={ui.profile}>
   <div className={ui.specimen}>
    <CompanionPortrait species={p.species} stage={p.stage}/>
    <div className={ui.locator} aria-hidden="true">
     <i style={{left:kqBedPlantX(p)/10+"%"}}><MapPin size={19}/></i>
    </div>
   </div>
   <div className={ui.stats}>
    <button className={ui.name} type="button" aria-expanded={details} aria-controls={prefix+"-details"}
      onClick={()=>setDetails(!details)} disabled={disabled}>
     <span><b id={prefix+"-name"}>{name}</b>
      <span className={ui.stage}>{KQ_BED_COMPANION_STAGES[p.stage]}<span className={ui.only}> · {container} · {position}</span></span>
     </span>
     <ChevronRight size={20} aria-hidden="true"/>
    </button>
    <Reading kind="water" label="Eau" value={p.water} threshold={pot&&living?65:undefined}/>
    <Reading kind="cover" label="Couvert" value={p.cover}/>
    <Reading kind="biomass" label="Biomasse" value={p.biomass} threshold={living?35:undefined}/>
   </div>
  </div>
  <div id={prefix+"-details"} className={ui.details} hidden={!details}>
   <span>{container} · {position}</span>
   <span>{describeKqCompanionWater(p)} · <span>Couvert : {p.cover}/100</span></span>
   {living&&<span id={pruneId}>Biomasse {p.biomass}/100 · taille possible dès 35.</span>}
   {living&&pot&&<span id={waterId}>{p.water===null?"Arrosage indisponible sans relevé d’eau.":"Arrosage possible sous 65/100 d’eau."}</span>}
  </div>
  {p.shadedByStraw&&<p className={ui.alert} data-bed-clover-shade>La paille fraîche ralentit sa levée.</p>}
  {need&&<p className={ui.alert} data-bed-companion-need>{need}</p>}
  <div className={ui.actions} role="group" aria-labelledby={prefix+"-name"}>
   {pot&&living&&<button type="button" className={ui.sign} data-primary={canWater||undefined}
    onClick={()=>act(p,"bed-companion-water")} aria-describedby={waterId} disabled={disabled||!canWater}>Arroser le pot
    <Droplet size={18} aria-hidden="true"/>{!canWater&&<span>{p.water===null?"Eau non relevée":"Eau < 65"}</span>}
   </button>}
   {living&&<button type="button" className={ui.sign} data-primary={!pot||!canWater||undefined}
    onClick={()=>act(p,"bed-companion-prune")} aria-describedby={pruneId} disabled={disabled||!canCut}>{clover?"Couper et laisser":"Tailler"}
    {canCut?<Scissors size={19} aria-hidden="true"/>:<><LockKeyhole size={16} aria-hidden="true"/><span>Biomasse ≥ 35</span></>}
   </button>}
   <button type="button" className={ui.sign} disabled={disabled} onClick={()=>act(p,"bed-companion-remove")}>Retirer</button>
  </div>
  {confirmation}
 </li>;
}

export function KqBedCompanions({bed,zoneId,options,cash,disabled,choose,confirmation,pendingId,onObserve,placementTools}:{
 bed:KqLivingBed;zoneId:string;options:KqBedCompanionOptions;cash:number;disabled:boolean;
 choose:(cmd:KqMediumCommand,label:string,result:string)=>void;confirmation?:ReactNode;pendingId?:string;onObserve?:()=>void;placementTools?:KqCutawayTools;
}){

 const choices=(Object.keys(KQ_BED_COMPANION_NAMES) as KqBedCompanionSpecies[]).filter(key=>options.prices[key]!==undefined);
 const [requested,setSpecies]=useState<KqBedCompanionSpecies>("basil");
 const species=choices.includes(requested)?requested:choices[0]??"basil";
 const [container,setContainer]=useState<KqBedCompanionContainer>("bed");
 const [preferred,setPosition]=useState<number|null>(null);
 const [pickedSite,setPickedSite]=useState<{site:KqBedPlacement;revision:number}>();
 const siteButton=useRef<HTMLButtonElement>(null);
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
 return <section aria-label="Plantes compagnes" data-bed-companions className={ui.panel}>
  {plants.length>0?<ul className={ui.list}>
   {plants.map(p=><PlantRow key={p.id} plant={p} act={act} disabled={disabled} confirmation={p.id===pendingId?confirmation:null}/>)}
  </ul>:<p className={ui.empty}>Aucune compagne dans ce bac.</p>}
  {plants.length>0&&onObserve&&<button type="button" onClick={onObserve} className={ui.sign} disabled={disabled}>Retrouver les plantes dans la coupe</button>}
  <details key={plants.length} className={ui.sowing} data-companion-sowing open={plants.length===0&&placementTools?true:undefined}
   onToggle={e=>{if(e.currentTarget.open&&plants.length)e.currentTarget.scrollIntoView({block:"nearest"});}}>
   <summary className={ui.sign} aria-disabled={!!confirmation} onClick={e=>{if(confirmation)e.preventDefault();}}><Plus aria-hidden="true" size={21}/>{options.prices["white-clover"]===undefined?"Planter une compagne":"Planter ou semer un couvert"}</summary>
   <div className={ui.species}>
    {choices.map(key=><button type="button" key={key} disabled={disabled} aria-pressed={species===key}
     aria-label={KQ_BED_COMPANION_NAMES[key]} title={KQ_BED_COMPANION_NAMES[key]} onClick={()=>setSpecies(key)}>
     <CompanionPortrait species={key} stage="flowering"/>
    </button>)}
   </div>
   <div className={ui.fields}>
    <label>Plante<select value={species} disabled={disabled} onChange={e=>{if(isKqBedCompanionSpecies(e.target.value))setSpecies(e.target.value);}}>{choices.map(id=><option key={id} value={id}>{KQ_BED_COMPANION_NAMES[id]}{id==="white-clover"?" · couvert vivant":""}</option>)}</select></label>
    {!clover&&<label>Contenant<select value={container} disabled={disabled} onChange={e=>setContainer(e.target.value==="pot"?"pot":"bed")}><option value="bed">Bac partagé</option><option value="pot">Pot séparé</option></select></label>}
    {!placementTools&&<label>Emplacement<select value={position} disabled={disabled||position<0} onChange={e=>setPosition(Number(e.target.value))}>{available.length?available.map(p=><option key={p.i} value={p.i}>{p.label}</option>):<option value={-1}>Aucune place libre</option>}</select></label>}
   </div>
   <details className={ui.help} key={species+"-"+chosenContainer} open={clover&&bed.mulch?.code==="straw"&&bed.mulch.active||!placementTools||undefined}><summary>En savoir plus</summary>
   {clover?<p data-bed-clover-info>{KQ_BED_COMPANION_HINTS[species]} {bed.mulch?.code==="straw"&&bed.mulch.active?"La paille fraîche ralentit la levée.":""}</p>:
   <p>{chosenContainer==="pot"?"Réserve d’eau séparée à arroser à la main.":`La compagne puise dans l’eau du bac. ${species==="basil"||species==="marigold"?"Au milieu après 12 jours de jeu.":"En surface, même une fois installée."} Son prélèvement diminue après l’installation.`} {KQ_BED_COMPANION_HINTS[species]}</p>}
   </details>
   {placementTools&&<div className={ui.placement}>
    {placement&&<span data-bed-chosen-site>{Math.round(placement.x/10)} % depuis la gauche</span>}
    <button ref={siteButton} className={ui.sign} type="button" disabled={disabled||position<0||full} data-bed-pick-plant-site
     onClick={()=>placementTools.locate(true,site=>{
      setPickedSite({site,revision:bed.revision});
      requestAnimationFrame(()=>{
       siteButton.current?.focus({preventScroll:true});
       siteButton.current?.closest("details")?.scrollIntoView({block:"nearest"});
      });
     })}>{placement?"Changer l’endroit":"Choisir sur la coupe"}</button>
   </div>}
   {reason&&<p className={ui.alert} role="status">{reason}</p>}
   <button type="button" className={ui.sign} data-bed-companion-plant data-primary disabled={disabled||!!reason||!!placementTools&&!placement} onClick={()=>{
    choose({action:"bed-companion-plant",zoneId,expectedRevision:bed.revision,species,container:chosenContainer,position,expectedPriceCents:price,...(placement?{placement}:{})},
      `${clover?"Semer":"Planter"} : ${KQ_BED_COMPANION_NAMES[species]} (${kqBedPlantPositionLabel({position,placement}).toLowerCase()}, ${chosenContainer==="pot"?"pot séparé":"bac partagé"}) ? ${formatKqCash(price)} de jeu.`,clover?"Trèfle semé dans la coupe.":"Plante installée. Retrouve-la dans la coupe.");
   }}>{clover?"Semer":"Planter"}{unitPrice!==undefined&&` · ${formatKqCash(price)}`}</button>
  </details>
  {bed.companionLitter&&<details className={ui.residues}>
   <summary><Recycle size={18} aria-hidden="true"/>Résidus<ChevronRight size={17} aria-hidden="true"/></summary>
   <p className={ui.litter} data-bed-companion-litter>Matière des compagnes : {bed.companionLitter.fresh} fraîche{bed.companionLitter.fragments!==undefined&&` · ${bed.companionLitter.fragments} fragmentée`} · {bed.companionLitter.processed} transformée (points de jeu).{(bed.companionLitter.nitrogenCredited??0)>0&&<small> · {bed.companionLitter.nitrogenCredited} {bed.companionLitter.nitrogenCredited===1?"point d’azote déjà restitué":"points d’azote déjà restitués"}.</small>}</p>
  </details>}
  {!plants.some(p=>p.id===pendingId)&&confirmation}
 </section>;
}
