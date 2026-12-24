"use client";
import {useEffect,useId,useState,type ReactNode} from "react";
import {Droplets,Layers3,Leaf,Clock3} from "lucide-react";
import {KQ_MULCH_LABELS,KQ_MIX_PAIRS,getKqMulchMixQuote,type KqMulchMixPart,KQ_MULCH_DESCRIPTIONS,KQ_MULCH_ECOLOGY,getKqTerralbaSurface,getKqMulchCultureDays,getKqMulchQuote,formatKqMulchTime,type KqMulchCode,type KqMulchOrigin,type KqMulchOption} from "@/lib/kq-bed-mulch";
import {getKqBedLitterActivity} from "@/lib/kq-bed-litter-activity";
import {KQ_MULCH_COURSE,KQ_MULCH_SOURCES} from "@/lib/kq-mulch-course";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import type {KqLivingBed,KqMediumSnapshot,KqMediumCommand} from "@/lib/kq-medium-recipes";
import {getKqBedNitrogenReading} from "@/lib/kq-bed-nitrogen-reading";
import {describeKqMulchActivity} from "@/lib/kq-bed-observed-population";
import {KqProgressMeter} from "./KqVisuals";
import {KqContextCourse} from "./KqContextCourse";
import {KqBedDecisionBudget} from "./KqBedDecisionBudget";
import {getKqDecisionStockAfter} from "@/lib/kq-bed-decision-budget";
import styles from "./KqBedMulchPanel.module.css";
import board from "./KqWarehousePilotage.module.css";

type Living=NonNullable<KqMediumSnapshot["livingSoil"]>;
const labels={stock:"Déposer du stock",buy:"Acheter",collect:"Récupérer"};
const date=(value:string)=>new Date(value).toLocaleString("fr-FR",{timeZone:"Europe/Paris",dateStyle:"short",timeStyle:"short"});
const nutrientNames=[["n","Azote"],["p","Phosphore"],["k","Potassium"]] as const;
const nutrientUse={n:"Feuilles et tiges",p:"Racines et énergie",k:"Gestion de l’eau"} as const;
const uptakeNote="Libérés dans le sol. Les racines en absorbent selon leurs besoins et l’état du bac.";
function NutrientBreakdown({values,label}:{values:NonNullable<KqMulchOption["nutrients"]>;label:string}){
 return <dl className={styles.elements} aria-label={label}>
  {nutrientNames.map(([key,name])=><div key={key} data-element={key}>
   <dt><i className={styles.nutrientPhoto} data-nutrient-photo={key} aria-hidden="true"/><abbr title={name} aria-label={name}>{key.toUpperCase()}</abbr><span>{nutrientUse[key]}</span></dt>
   <dd aria-label={`${values[key]} points de jeu`}>{values[key]}</dd>
  </div>)}
 </dl>;
}
function DecompositionHelp(){
 return <p>Les vers et les cloportes fragmentent les restes. Les déjections des vers, appelées turricules, rendent de la matière au sol. Les champignons et les bactéries la transforment et libèrent des nutriments.</p>;
}
const materialLabels:Record<KqMulchCode,string>={residues:"Résidus",leaves:"Feuilles",straw:"Paille",chips:"Broyat",jute:"Jute",
 "kitchen-compost":"Compost de cuisine","garden-greens":"Fanes du jardin","coffee-compost":"Marc composté",
 "terralba-alfalfa":"Luzerne","terralba-nettle":"Ortie","terralba-horsetail":"Prêle","terralba-comfrey":"Consoude"};
const newOrganics:readonly KqMulchCode[]=["kitchen-compost","garden-greens","coffee-compost"];

function Nutrients({values}:{values:NonNullable<KqMulchOption["nutrients"]>}){
 return <span>{nutrientNames.map(([key,label])=>`${label} ${values[key]}`).join(" · ")}</span>;
}
function MaterialEcology({material}:{material:KqMulchCode}){
 const entry=KQ_MULCH_ECOLOGY[material];
 return <div data-material-ecology={material} className={styles.ecology}>
  <p><b>Qui le transforme ?</b> {entry.workers}</p>
  <p><b>Ce qui revient au sol.</b> {entry.returnToSoil}</p>
 </div>;
}
const surface=(value:number)=>value.toLocaleString("fr-FR",{maximumFractionDigits:2})+" m²";
const topUpReasons={
 mixed:"Un mélange est une seule couche. Retire-la avant d’en poser une nouvelle.",
 full:"Paillage plein. Attends que la décomposition libère de la place, puis actualise le bac.",
 limit:"Tu as déjà ajouté l’équivalent d’une couche. C’est la limite pour cette pose.",
 expired:"La protection est terminée. Retire le paillage pour poser une nouvelle couche.",
 care:"Remets d’abord le bac en état.",
};
type MulchProps={
 bed:KqLivingBed; living:Living; zoneId:string;running:boolean;busy:boolean; cash:number; embedded?:boolean;
 choose:(command:KqMediumCommand,label:string,result:string)=>void; refresh:()=>void;
 onPreview?:(cover:KqMulchCode|null)=>void; onSeeCutaway?:()=>void;
 topUpConfirmation?:ReactNode;
};

function MulchTopUp({bed,living,zoneId,busy,cash,choose,locked,confirmation}:Pick<MulchProps,
 "bed"|"living"|"zoneId"|"busy"|"cash"|"choose">&{locked:boolean;confirmation?:ReactNode}){
 const hint=useId();
 const layer=bed.mulch;
 const quote=bed.mulchTopUp;
 const reason=locked?"Sur ce bac, le paillage se change entre deux cultures."
  :bed.careDue?topUpReasons.care:layer?.code==="jute"?"La toile de jute ne se décompose pas dans le jeu."
  :layer&&!layer.active?topUpReasons.expired
  :!layer||!bed.mulchNutrients?.layer?.reactive?"La décomposition de ce couvert ancien ne permet pas de calculer un complément."
  :!quote?"Complément indisponible sur ce relevé. Actualise le bac."
  :"reason" in quote?topUpReasons[quote.reason]:null;
 if(reason||!layer||!quote||!("offers" in quote)){
  return <div className={styles.topUp}>
   <button type="button" className={board.control} data-mulch-topup disabled aria-describedby={hint}>Compléter le paillage</button>
   <small id={hint}>{reason}</small>
   {confirmation}
  </div>;
 }
 const label=KQ_MULCH_LABELS[layer.code];
 const stock=living.mulchStock?living.mulchStock[layer.code]??0:null;
 const spare=quote.units-quote.quantity;
 const order:KqMulchOrigin[]=stock!==null&&stock>=quote.quantity?["stock","buy","collect"]:["buy","collect","stock"];
 const quantity=`${quote.percent} % d’une couche (${surface(quote.quantity)} de couverture)`;
 return <div className={styles.topUp}>
  <details key={bed.revision}>
   <summary data-mulch-topup aria-disabled={busy} onClick={event=>{if(busy)event.preventDefault();}}>
    Compléter le paillage <span>+{quote.percent} %</span>
   </summary>
   <div className={styles.sources}>
    <p id={hint}>Ajouter <b>{quantity}</b> par-dessus le reste. Aucun nutriment immédiat.</p>
    {order.map(origin=>{
     const offer=quote.offers[origin];
     if(!offer)return null;
     const {minutes,cents}=offer;
     const blocked=origin==="stock"&&stock===null?"Stock inconnu"
      :origin==="stock"&&stock!==null&&stock<quote.quantity?"Stock insuffisant"
      :living.mulchWorkMinutes===undefined?"Temps de travail inconnu"
      :minutes>living.mulchWorkMinutes?"Temps insuffisant":cents>cash?"Budget insuffisant":null;
     const title=origin==="stock"?"Prendre en réserve":`${labels[origin]} ${surface(quote.units)}`;
     const inventory=origin==="stock"?(stock===null?"":`${surface(stock)} en réserve`):spare>0?`${surface(spare)} à garder en réserve`:"";
     const price=`${formatKqCash(cents)} · ${formatKqMulchTime(minutes)}`;
     return <button key={origin} type="button" className={board.control} aria-describedby={hint} data-mulch-topup-origin={origin}
       disabled={busy||!!blocked} onClick={event=>{
        event.currentTarget.focus({preventScroll:true});
        choose({action:"bed-mulch-topup",zoneId,expectedRevision:bed.revision,expectedSince:layer.since,
         expectedArea:bed.area,expectedPercent:quote.percent,material:layer.code,origin,expectedCents:cents,expectedMinutes:minutes},
         `${title} · ${price}. Ajouter ${quantity} en ${label.toLocaleLowerCase("fr-FR")} ? ${origin!=="stock"&&inventory?inventory+". ":""}Protection jusqu’au ${date(layer.until)} (Paris). Aucun nutriment immédiat.`,
         `Paillage complété · ${label} · +${quote.percent} % d’une couche. ${price}.`);
       }}>
      <strong>{title}</strong><span>{price}</span>
      {inventory&&<small>{inventory}</small>}{blocked&&<small>{blocked}</small>}
     </button>;
    })}
   </div>
  </details>
  {confirmation}
 </div>;
}

export function KqBedMulchPanel({bed,living,zoneId,running,busy,cash,choose,refresh,onPreview,onSeeCutaway,embedded=false,topUpConfirmation}:MulchProps){
 const options=living.mulchOptions;
 const litterActivity=getKqBedLitterActivity(bed);
 const mixing=litterActivity.actors.some(actor=>actor.kind==="worms");
 const initial=bed.mulchNutrients?.layer?.decomposedPercent;
 const remaining=bed.mulchTopUp?.remainingPercent??(initial==null?null:100-initial);
 const fragmentLabel=remaining===0?"Couvert transformé."
  :litterActivity.woodlouseState==="fragment"?(mixing?"Cloportes : fragmentation relevée · Vers : brassage illustré.":"Cloportes : fragmentation relevée.")
  :litterActivity.woodlouseState==="refuge"?(mixing?"Brassage illustré · Cloportes à l’abri.":"Cloportes à l’abri.")
  :mixing?"Vers de surface : brassage illustré.":"Fragmentation par les cloportes non relevée.";
 const availableCodes=(Object.keys(KQ_MULCH_LABELS) as KqMulchCode[]).filter(code=>options?.[code]);
 const buyableTerralba=availableCodes.filter(code=>{
  const reference=getKqTerralbaSurface(code);
  return !!reference&&reference.cents===options?.[code]?.priceCents;
 });
 const [selected,setPicked]=useState<KqMulchCode>(()=>
  (["leaves","residues","straw","chips"] as const).find(code=>(living.mulchStock?.[code]??0)>=bed.area)??"leaves");
 const shownCodes=availableCodes.filter(code=>!getKqTerralbaSurface(code)||buyableTerralba.includes(code)||(living.mulchStock?.[code]??0)>=bed.area);
 const picked=shownCodes.includes(selected)?selected:shownCodes[0]??"leaves";
 const reference=getKqTerralbaSurface(picked);
 const offersOrganics=availableCodes.some(code=>newOrganics.includes(code));
 const [storing,setStore]=useState(false);
 const store=storing&&!running;
 const group=useId();
 const layer=bed.mulch;
 const decomposers=bed.colonies?.decomposers;
 const covered=!!layer||bed.covered;
 const nutrients=bed.mulchNutrients;
 const nitrogen=getKqBedNitrogenReading(bed.nitrogen);
 const reactive=nutrients?.layer?.reactive;
 const habitat=bed.colonies?.habitat;
 const airLimited=habitat&&(habitat.airNow||habitat.airIndex!=null&&habitat.airIndex<30);
 const wet=habitat&&(habitat.waterExact??habitat.water??0)>=90;
 const canChangeLive=!!living.mulchDuringCulture&&habitat?.active===true&&!(bed.covered&&!bed.mulch);
 const locked=running&&!canChangeLive;
 const mulchActivity=describeKqMulchActivity(habitat,remaining===null?undefined:100-remaining);
 const current=layer?.mix?`${layer.mix.pct} % ${materialLabels[layer.mix.a]} · ${100-layer.mix.pct} % ${materialLabels[layer.mix.b]}`:layer?KQ_MULCH_LABELS[layer.code]:bed.covered?"Couvert de résidus":"Sol nu";
 const label=KQ_MULCH_LABELS[picked];
 const preview=options&&!covered&&!store&&!locked?picked:null;
 useEffect(()=>{onPreview?.(preview);return()=>onPreview?.(null);},[onPreview,preview]);
 if(!options||!shownCodes.length)return null;
 const rule=options[picked];
 const protection=getKqMulchCultureDays(rule,!store&&bed.colonies?.mulchFast);
 const potential=rule?.nutrients;
 const completeNpk=!!potential&&(["n","p","k"] as const).every(k=>Number.isSafeInteger(potential[k])&&potential[k]>=0);
 const organic=picked!=="jute";
 const workLeft=living.mulchWorkMinutes??0;
 const removeMinutes=Math.ceil(bed.area/2)*30;
 const actions=(Object.keys(labels) as KqMulchOrigin[]).flatMap(origin=>{
  if(origin==="buy"&&reference&&!buyableTerralba.includes(picked))return [];
  const q=getKqMulchQuote(rule,bed.area,origin,store);
  if(!q)return [];
  const free=living.mulchStock?.[picked]??0;
  const stockAfter=getKqDecisionStockAfter(living.mulchStock===undefined?null:free,origin==="stock"?bed.area:0,store?bed.area:0);
  const blocked=q.minutes>workLeft?"Temps insuffisant":q.cents>cash?"Budget insuffisant":origin==="stock"&&free<bed.area?"Stock insuffisant":null;
  const action=store?"bed-mulch-store":"bed-mulch";
  const title=origin==="stock"?labels.stock:store?`${labels[origin]} pour la réserve`:`${labels[origin]} et poser`;
  return [<button key={origin} type="button" className={board.control} data-mulch-origin={origin}
   disabled={busy||locked||!!blocked} onClick={()=>choose({action,zoneId,expectedRevision:bed.revision,material:picked,origin,
    expectedCents:q.cents,expectedMinutes:q.minutes},`${title} : ${label.toLocaleLowerCase("fr-FR")} pour ${bed.area} m² ? ${formatKqCash(q.cents)} de jeu · ${formatKqMulchTime(q.minutes)} de travail.${store?" Aucun nutriment libéré avant la pose.":organic&&completeNpk&&potential?
    ` Pour cette couche, au maximum N ${potential.n}, P ${potential.p}, K ${potential.k} (points de jeu), au fil de sa transformation. Magnésium non mesuré.`:!organic?" La toile protège le sol, sans apport simulé.":""}`,
    store?`${bed.area} m² de couverture ajoutés à la réserve.`:`${label} : paillage posé sur ce bac.`)}>
   <strong>{title}</strong><small>{blocked??`${formatKqCash(q.cents)} · ${formatKqMulchTime(q.minutes)}`}</small>
   {!blocked&&stockAfter!==null&&<small data-mulch-origin-stock-after>Réserve après : {surface(stockAfter)}</small>}
  </button>];
 });
 const materialChip=(code:KqMulchCode,priced=false)=><label key={code} className={styles.chip}>
  <input type="radio" name={group} value={code} checked={code===picked} aria-label={KQ_MULCH_LABELS[code]} onChange={()=>setPicked(code)}/>
  <i className={styles.swatch} data-swatch={code} aria-hidden="true"/><span aria-hidden="true">{materialLabels[code]}</span>
  {priced&&options[code].priceCents!==null&&<small>{formatKqCash(options[code].priceCents)}<span className={styles.srPack}> le sachet de 100 g</span></small>}
 </label>;
 const Container=embedded?"div":"details";
 return <Container className={styles.mulch} tabIndex={embedded?-1:undefined} data-bed-mulch data-embedded={embedded||undefined}>
  {!embedded&&<summary><Layers3 size={19} aria-hidden="true"/><strong>Paillage</strong><span>{current}{layer&&!layer.active?" · à retirer":""}</span></summary>}
  <div className={styles.inner}>
   {!covered&&!store&&!locked&&(airLimited||wet?
    <p data-mulch-caution>{!habitat?.active&&"Dernier relevé · "}<strong>{airLimited?"Air insuffisant.":"Excès d’eau."}</strong> Le paillage retient l’eau. Vérifie l’aération avant de couvrir le bac.</p>
    :embedded?<p>Le paillage retient l’eau. La matière organique libère ses nutriments progressivement.</p>:null)}
   {covered&&<>
    <div data-mulch-current tabIndex={-1} className={styles.remainder}>
     {remaining!==null?<KqProgressMeter label={current} value={remaining} max={100} valueLabel={`${remaining} % restants`} tone="gold"/>:<strong>{current}</strong>}
    </div>
    {!store&&<MulchTopUp bed={bed} living={living} zoneId={zoneId} busy={busy} cash={cash} choose={choose}
      locked={locked} confirmation={topUpConfirmation}/>}
    {bed.mulchTopUp&&!layer?.mix&&layer?.active&&<small>Même matière uniquement. {bed.mulchTopUp.addedPercent>0
     ?`Déjà ajouté · ${bed.mulchTopUp.addedPercent} % sur 100 % possibles par pose.`
     :"Les compléments sont limités à une couche au total par pose."}</small>}
    {layer?.active&&<small>Protection jusqu’au {date(layer.until)} (Paris).{bed.mulchTopUp&&!layer.mix&&" La date reste la même après un complément."}</small>}
    {!locked&&<> <button type="button" className={board.control} data-mulch-remove disabled={busy||workLeft<removeMinutes}
     onClick={()=>choose({action:"bed-mulch-remove",zoneId,expectedRevision:bed.revision,expectedCents:0,expectedMinutes:removeMinutes},
       `Retirer le paillage ? 0 € · ${formatKqMulchTime(removeMinutes)}. La matière déjà transformée reste au sol. Rien ne revient en stock.`,"Paillage retiré. Le sol et la matière déjà restituée restent dans le bac.")}>
     Retirer le paillage · {formatKqMulchTime(removeMinutes)}</button>
     {workLeft<removeMinutes&&<small>Pas assez de temps de travail pour retirer ce paillage.</small>}</>}
    <div className={styles.ledger}>
     {bed.mulchMatter!==undefined&&<span><Leaf size={17} aria-hidden="true"/> Matière restituée (jeu) <b>{bed.mulchMatter}/4</b></span>}
     {living.mulchWorkMinutes!==undefined&&<span><Clock3 size={17} aria-hidden="true"/> Temps disponible <b>{formatKqMulchTime(workLeft)}</b></span>}
    </div>
   </>}
   {!covered&&locked&&<p>Sur ce bac, le paillage se change entre deux cultures.</p>}
   {reactive&&<small data-mulch-activity>{mulchActivity}</small>}
   {!reactive&&layer?.active&&decomposers?.breakdownUntil&&decomposers.breakdownMode&&<small data-mulch-breakdown>
    Retour de matière prévu le {date(decomposers.breakdownUntil)} (Paris) · {decomposers.breakdownMode==="both"?"champignons + cloportes":"champignons"}.
    La durée de protection ne change pas.
   </small>}
   {nutrients?.layer&&<div data-mulch-progress>
    <label htmlFor={group+"-decay"}>{bed.mulchTopUp?.addedPercent?"Décomposition de la couche initiale":"Décomposition"} · {nutrients.layer.decomposedPercent} %</label>
    <progress id={group+"-decay"} max={100} value={nutrients.layer.decomposedPercent}/>
    {layer&&layer.code!=="jute"&&<strong data-litter-activity={litterActivity.woodlouseState}>{fragmentLabel}</strong>}
    <small>Libérés par ce paillage · points de jeu</small>
    <NutrientBreakdown values={nutrients.layer.released} label="Nutriments déjà libérés dans le sol"/>
    <small data-mulch-uptake-note>{uptakeNote}</small>
    {layer&&layer.code!=="jute"&&<ol className={styles.ecologyFlow} aria-label="Du dépôt aux racines" data-mulch-ecosystem>
     <li><b>Minéraliser</b><span>{habitat?.dryNow?"Le dépôt est trop sec : la transformation ralentit.":"Champignons et microbes libèrent peu à peu les nutriments."}</span></li>
     <li><b>Prélever</b><span>Les racines prélèvent ce qui devient accessible. Vérifie le bilan Nutrition.</span></li>
    </ol>}
   </div>}
   {(nutrients||nitrogen)&&<details data-mulch-nutrients>
    <summary data-sylvain-target="mulch">{nitrogen?`Azote disponible : ${nitrogen.available} pts`:nutrients?.layer&&!bed.mulchTopUp?.addedPercent?`Paillage décomposé à ${nutrients.layer.decomposedPercent} %`:layer?.code==="jute"?"Toile de jute · aucun apport":"Nutriments du paillage"}</summary>
    {nitrogen&&<section aria-label="Bilan d’azote" data-bed-nitrogen-ledger>
     <dl className={styles.nitrogen}>
      <div><dt>Libérés dans le sol vivant</dt><dd data-nitrogen-released>{nitrogen.released} pts</dd></div>
      <div><dt>Disponibles dans le bac</dt><dd data-nitrogen-available>{nitrogen.available} pts</dd></div>
      <div><dt>Absorbés par les cultures</dt><dd data-nitrogen-absorbed>{nitrogen.absorbed} pts</dd></div>
     </dl>
     {nitrogen.lastSaved&&<p data-nitrogen-result><strong>Dernière culture : 1 point de réserve préservé.</strong></p>}
     {!nitrogen.tracking&&layer&&<p>{layer.code==="residues"?"Les résidus servent déjà au recyclage : ils ne remplissent pas ce stock une deuxième fois.":layer.code==="jute"?"La toile de jute ne fournit pas d’azote.": "Ce couvert ancien ne remplit pas le nouveau stock. L’azote déjà disponible reste dans le bac."}</p>}
     <p>{nitrogen.remaining===0?"Stock suffisant pour la substitution à la récolte.":`Il manque ${nitrogen.remaining} pt${nitrogen.remaining===1?"":"s"} d’azote pour la substitution à la récolte.`}</p>
     <small>À la récolte, la plante peut utiliser sur le stock restant {nitrogen.threshold} points d’azote à la place d’un point de réserve si la réserve est à 1 ou 2 sur 4 et si le bac a eu au moins 8 relevés favorables pendant la culture. Le bilan est enregistré au transfert vers le séchoir. Les points déjà absorbés pendant la culture ne comptent pas deux fois. Ce sont des points de jeu.</small>
    </section>}
    {nutrients?.layer&&<><p>Reste à libérer : <Nutrients values={nutrients.layer.remaining}/></p>{layer&&<MaterialEcology material={layer.code}/>} {layer?.mix&&<MaterialEcology material={layer.mix.b}/>}<DecompositionHelp/></>}
    {nutrients&&<><p>Restitution au sol : <Nutrients values={nutrients.returned}/>.</p>
     <small>{nitrogen?"La restitution historique est distincte du prélèvement. Les bilans de culture compatibles comptent le phosphore et le potassium prélevés aux racines.":"Ces indices ne mesurent pas l’absorption par la plante."}</small></>}
   </details>}
   {!locked&&<>
   {!covered&&!store&&!bed.careDue&&living.mulchMixAvailable&&<MulchMixPicker bed={bed} living={living} zoneId={zoneId} cash={cash} busy={busy} choose={choose}/>}
   {(!covered||store)&&<fieldset disabled={busy} className={styles.picker}><legend>{store?"Mettre en réserve":"Choisir la matière"}</legend>
    {[{name:"Apports de surface",codes:shownCodes.filter(code=>newOrganics.includes(code)||!!getKqTerralbaSurface(code))},
      {name:"Paillages",codes:shownCodes.filter(code=>!newOrganics.includes(code)&&!getKqTerralbaSurface(code))}].filter(section=>section.codes.length).map(section=>
      <div key={section.name} role="group" aria-label={section.name} className={styles.materialGroup}>
       {offersOrganics&&<strong>{section.name}</strong>}
       {section.codes.map(code=>materialChip(code,buyableTerralba.includes(code)))}
      </div>)}
   </fieldset>}
   {preview&&onSeeCutaway&&<button type="button" className={board.control} data-mulch-see-cutaway onClick={onSeeCutaway}>Voir l’aperçu sur la coupe</button>}
   {(!covered||store)&&<section className={styles.choice} aria-label={label}>
    <header key={picked} className={styles.materialHead}>
     <span className={styles.swatch} data-swatch={picked} aria-hidden="true"/>
     <div><h4>{label}</h4>
      {reference&&<p data-surface-format>{reference.pack} · {!buyableTerralba.includes(picked)?"stock utilisable · achat indisponible":`${formatKqCash(reference.cents)} le sachet`}</p>}
      <div className={styles.stats}>
       <span title="Dessèchement"><Droplets size={15} aria-hidden="true"/><b aria-label={`Dessèchement jusqu’à moins ${rule.slow} %`}>−{rule.slow} %</b></span>
       <span title="Durée maximale de protection"><Clock3 size={15} aria-hidden="true"/><b aria-label={`Protection jusqu’à ${protection} jours de culture`}>{protection} j de culture max.</b></span>
      </div>
     </div>
    </header>
    <div className={styles.potential} data-mulch-potential>
     {!organic?<p><b>Aucun apport nutritif</b> · protège seulement.</p>:
       <><p><b>Libération max.</b> <span>1 couche · {bed.area} m²</span></p>
        {completeNpk&&potential?<NutrientBreakdown values={potential} label="Plafond en points de jeu"/>:<small>Potentiel nutritif non relevé.</small>}
        <small>Points de jeu · Mg non mesuré</small>
        <small data-mulch-potential-note>{picked==="residues"?"L’azote des résidus est recyclé à part. Il ne s’ajoute pas au stock d’azote de surface.":"Se libère en se décomposant. Le prochain relevé peut compter le phosphore et le potassium si les racines y ont accès."}</small></>}
    </div>
    {bed.careDue&&!store?<p>Remets d’abord le bac en état.</p>:<div className={styles.actions}>{actions.length?actions:<p>Les résidus se récupèrent après récolte.</p>}</div>}
    <details className={styles.materialDetails}>
     <summary>À savoir</summary>
     <p>{KQ_MULCH_DESCRIPTIONS[picked]}</p>
     <MaterialEcology material={picked}/>
     {organic&&<DecompositionHelp/>}
     {reference&&<p>Le jeu compte un sachet par m². Ce n’est pas un dosage réel.</p>}
     <small>Stock : {surface(living.mulchStock?.[picked]??0)} de couverture · Travail restant : {formatKqMulchTime(workLeft)}</small>
    </details>
   </section>}
   {!running&&<label className={styles.store}><input type="checkbox" checked={store} disabled={busy} onChange={event=>setStore(event.target.checked)}/> Mettre en réserve sans poser</label>}
   </>}
   <div className={styles.help}><KqContextCourse article={KQ_MULCH_COURSE} sources={KQ_MULCH_SOURCES} cues={[]} disabled={busy}
     opening="Voir le cours sur les paillis" returnLabel="Retour au paillage"/>
    <button type="button" className={board.control} disabled={busy} onClick={refresh}>Actualiser le bac</button></div>
  </div>
 </Container>;
}


function MulchMixPicker({bed,living,zoneId,cash,busy,choose}:Pick<MulchProps,"bed"|"living"|"zoneId"|"cash"|"busy"|"choose">){
 const [pair,pickPair]=useState(0);
 const [pct,pickPct]=useState<25|50|75>(50);
 const [aOrigin,pickAOrigin]=useState<KqMulchOrigin>("buy"),[bOrigin,pickBOrigin]=useState<KqMulchOrigin>("buy");
 const [a,b]=KQ_MIX_PAIRS[pair];
 const parts:[KqMulchMixPart,KqMulchMixPart]=[{material:a,percent:pct,origin:aOrigin},
  {material:b,percent:(100-pct) as 25|50|75,origin:bOrigin}];
 const options:Partial<Record<KqMulchCode,KqMulchOption>>=living.mulchOptions??{};
 const quote=getKqMulchMixQuote(options,bed.area,parts);
 const blocked=!quote?"Choisis des sources disponibles":living.mulchWorkMinutes===undefined||quote.minutes>living.mulchWorkMinutes?"Temps insuffisant":
  quote.cents>cash?"Budget insuffisant":parts.some(p=>p.origin==="stock"&&(living.mulchStock?.[p.material]??0)<bed.area*p.percent/100)?"Stock insuffisant":null;
 const source=(part:KqMulchMixPart,change:(origin:KqMulchOrigin)=>void)=><label>{materialLabels[part.material]} · {part.percent} % ({surface(bed.area*part.percent/100)})
  <select value={part.origin} disabled={busy} onChange={event=>change(event.target.value as KqMulchOrigin)}>
   <option value="buy" disabled={options[part.material]?.priceCents==null}>Acheter</option>
   <option value="collect" disabled={options[part.material]?.collectMinutes==null}>Collecter</option>
   <option value="stock">Stock ({surface(living.mulchStock?.[part.material]??0)})</option>
  </select></label>;
 const label=parts.map(p=>`${p.percent} % ${materialLabels[p.material]}`).join(" + ");
 const maxNutrients=options[a]?.nutrients&&options[b]?.nutrients
  ?Object.fromEntries((["n","p","k"] as const).map(k=>[k,Math.floor((pct*options[a]!.nutrients![k]+(100-pct)*options[b]!.nutrients![k])/100)])) as NonNullable<KqMulchOption["nutrients"]>:null;
 return <details data-mulch-mix className={styles.choice}><summary>Créer un mélange · 100 % de la surface</summary>
  <div className={styles.picker}>
   <fieldset disabled={busy}><legend>Deux matières</legend>
    {KQ_MIX_PAIRS.map(([x,y],i)=><button type="button" className={board.control} aria-pressed={i===pair} onClick={()=>pickPair(i)} key={x+y}>{materialLabels[x]} + {materialLabels[y]}</button>)}
   </fieldset>
   <fieldset disabled={busy}><legend>Parts · 100 %</legend>
    {([25,50,75] as const).map(p=><button type="button" className={board.control} aria-pressed={pct===p} onClick={()=>pickPct(p)} key={p}>{p} / {100-p}</button>)}
   </fieldset>
   {source(parts[0],pickAOrigin)}{source(parts[1],pickBOrigin)}
   {maxNutrients&&<NutrientBreakdown label="Libération maximale du mélange · points de jeu" values={maxNutrients}/>}
   <small>Une seule couche. Les matières sont payées par unité entière ; les restes vont en réserve. La libération dépend de la décomposition.</small>
   {quote&&<p>{formatKqCash(quote.cents)} · {formatKqMulchTime(quote.minutes)}<br/>{Object.entries(quote.spare).filter(([,n])=>n>0).map(([m,n])=>`${materialLabels[m as KqMulchCode]} : ${surface(n)} restant en stock`).join(" · ")}</p>}
   {quote&&!blocked&&<><KqBedDecisionBudget cash={cash} work={living.mulchWorkMinutes} cents={quote.cents} minutes={quote.minutes}/>
    {living.mulchStock&&<small data-mulch-mixture-stock-after>Réserve après : {parts.map(p=>{
      const after=getKqDecisionStockAfter(living.mulchStock?.[p.material]??0,quote.stockNeeded[p.material]??0,quote.spare[p.material]??0);
      return `${materialLabels[p.material]} ${after===null?"non relevée":surface(after)}`;
     }).join(" · ")}</small>}</>}
   <button type="button" className={board.control} disabled={busy||!!blocked||!quote} onClick={()=>quote&&choose({
    action:"bed-mulch-mix",zoneId,expectedRevision:bed.revision,parts,expectedCents:quote.cents,expectedMinutes:quote.minutes
   },`Poser une couche : ${label} ? ${formatKqCash(quote.cents)} · ${formatKqMulchTime(quote.minutes)}.`,`Mélange posé : ${label}.`)}>{blocked??"Poser le mélange"}</button>
  </div>
 </details>;
}
