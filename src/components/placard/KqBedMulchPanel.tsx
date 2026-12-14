"use client";
import {useId,useState} from "react";
import {Droplets,Layers3,Leaf,Clock3} from "lucide-react";
import {KQ_MULCH_LABELS,KQ_MULCH_DESCRIPTIONS,getKqMulchQuote,formatKqMulchTime,type KqMulchCode,type KqMulchOrigin,type KqMulchOption} from "@/lib/kq-bed-mulch";
import {KQ_MULCH_COURSE,KQ_MULCH_SOURCES} from "@/lib/kq-mulch-course";
import {formatKqCash} from "@/lib/kanab-quest-equipment";
import type {KqLivingBed,KqMediumSnapshot,KqMediumCommand} from "@/lib/kq-medium-recipes";
import {getKqBedNitrogenReading} from "@/lib/kq-bed-nitrogen-reading";
import {describeKqMulchActivity} from "@/lib/kq-bed-observed-population";
import {KqContextCourse} from "./KqContextCourse";
import styles from "./KqBedMulchPanel.module.css";
import board from "./KqWarehousePilotage.module.css";

type Living=NonNullable<KqMediumSnapshot["livingSoil"]>;
const labels={stock:"Poser depuis le stock",buy:"Acheter",collect:"Récupérer"};
const date=(value:string)=>new Date(value).toLocaleString("fr-FR",{timeZone:"Europe/Paris",dateStyle:"short",timeStyle:"short"});
const nutrientNames=[["n","Azote"],["p","Phosphore"],["k","Potassium"]] as const;
function Nutrients({values}:{values:NonNullable<KqMulchOption["nutrients"]>}){
 return <span>{nutrientNames.map(([key,label])=>`${label} ${values[key]}`).join(" · ")}</span>;
}
export function KqBedMulchPanel({bed,living,zoneId,running,busy,cash,choose,refresh,embedded=false}:{
 bed:KqLivingBed; living:Living; zoneId:string;running:boolean;busy:boolean; cash:number; embedded?:boolean;
 choose:(command:KqMediumCommand,label:string,result:string)=>void; refresh:()=>void;
}){
 const options=living.mulchOptions;
 const [picked,setPicked]=useState<KqMulchCode>("residues");
 const [storing,setStore]=useState(false);
 const store=storing&&!running;
 const group=useId();
 if(!options)return null;
 const layer=bed.mulch;
 const decomposers=bed.colonies?.decomposers;
 const woodlice=bed.colonies?.woodlice;
 const covered=!!layer||bed.covered;
 const nutrients=bed.mulchNutrients;
 const nitrogen=getKqBedNitrogenReading(bed.nitrogen);
 const reactive=nutrients?.layer?.reactive;
 const habitat=bed.colonies?.habitat;
 const canChangeLive=!!living.mulchDuringCulture&&habitat?.active===true&&!(bed.covered&&!bed.mulch);
 const locked=running&&!canChangeLive;
 const mulchActivity=describeKqMulchActivity(habitat,nutrients?.layer?.decomposedPercent);
 const woodliceObserved=bed.colonies?.observation?.woodlice;
 const showWoodlice=woodliceObserved?woodliceObserved==="tracked":!!woodlice&&woodlice.points>0;
 const current=layer?KQ_MULCH_LABELS[layer.code]:bed.covered?"Couvert de résidus":"Sol nu";
 const label=KQ_MULCH_LABELS[picked];
 const rule=options[picked];
 const workLeft=living.mulchWorkMinutes??0;
 const removeMinutes=Math.ceil(bed.area/2)*30;
 const actions=(Object.keys(labels) as KqMulchOrigin[]).flatMap(origin=>{
  const q=getKqMulchQuote(rule,bed.area,origin,store);
  if(!q)return [];
  const free=living.mulchStock?.[picked]??0;
  const blocked=q.minutes>workLeft?"Temps insuffisant":q.cents>cash?"Budget insuffisant":origin==="stock"&&free<bed.area?"Stock insuffisant":null;
  const action=store?"bed-mulch-store":"bed-mulch";
  const title=origin==="stock"?labels.stock:store?`${labels[origin]} pour la réserve`:`${labels[origin]} et poser`;
  return [<button key={origin} type="button" className={board.control} data-mulch-origin={origin}
   disabled={busy||locked||!!blocked} onClick={()=>choose({action,zoneId,expectedRevision:bed.revision,material:picked,origin,
    expectedCents:q.cents,expectedMinutes:q.minutes},`${title} : ${label.toLocaleLowerCase("fr-FR")} pour ${bed.area} m² ? ${formatKqCash(q.cents)} de jeu · ${formatKqMulchTime(q.minutes)} de travail.`,
    store?`${bed.area} m² de couverture ajoutés à la réserve.`:`${label} : paillage posé sur ce bac.`)}>
   <strong>{title}</strong><small>{blocked??`${formatKqCash(q.cents)} · ${formatKqMulchTime(q.minutes)}`}</small>
  </button>];
 });
 const Container=embedded?"div":"details";
 return <Container className={styles.mulch} data-bed-mulch data-embedded={embedded||undefined}>
  {!embedded&&<summary><Layers3 size={19} aria-hidden="true"/><strong>Paillage</strong><span>{current}{layer&&!layer.active?" · à retirer":""}</span></summary>}
  <div className={styles.inner}>
   {covered&&<p data-mulch-current><strong>{current}</strong>{layer?.active?` · utile jusqu’au ${date(layer.until)} (Paris)`:layer?" · la protection est terminée.":""}</p>}
   <figure className={styles.cut} data-layer={layer?.code??(bed.covered?"residues":!store?picked:undefined)} data-preview={!covered||undefined} aria-label={covered?`Paillage en place : ${current}`:`Aperçu de ${label}`}>
    <div aria-hidden="true"/>
    {layer?.active&&showWoodlice&&<svg aria-hidden="true" className={styles.woodlice} viewBox="0 0 32 22" fill="none">
      <path d="M5 11c0-5 5-8 12-8s11 3 11 8-4 8-11 8S5 16 5 11Z" fill="#534534" stroke="#f6e5bc" strokeWidth="1.5"/>
      <path d="m6 8-4-3m4 8-4 3M11 5q-4 6 0 12m4-13q-4 7 0 14m4-14q-4 7 0 14m4-13q-4 6 0 12" stroke="#f6e5bc" strokeWidth="1.2" strokeLinecap="round"/>
    </svg>}
    {layer?.active&&decomposers&&decomposers.fungi!=="absent"&&<svg aria-hidden="true" className={styles.hyphae} data-activity={decomposers.fungi} viewBox="0 0 60 33" fill="none">
      <path d="M4 28 17 20l5-12m-5 12 12 3 11-11 6-7m-6 7 11 2 6-3m-28 12 9 6m-20-10-8-7m30 0-5-8m3 25 8-9 10 4" stroke="#f6e5bc" strokeWidth="1.4" strokeLinecap="round"/>
    </svg>}
    {!covered&&<figcaption>Aperçu · {label}</figcaption>}
   </figure>
   <div className={styles.ledger}><span><Leaf size={17} aria-hidden="true"/> Matière restituée (jeu) <b>{bed.mulchMatter??0}/4</b></span><span><Clock3 size={17} aria-hidden="true"/> Temps disponible <b>{formatKqMulchTime(workLeft)}</b></span></div>
   {reactive&&<small data-mulch-activity>{mulchActivity} La durée de protection ne change pas.</small>}
   {!reactive&&layer?.active&&decomposers?.breakdownUntil&&decomposers.breakdownMode&&<small data-mulch-breakdown>
    Retour de matière prévu le {date(decomposers.breakdownUntil)} (Paris) · {decomposers.breakdownMode==="both"?"champignons + cloportes":"champignons"}.
    La durée de protection ne change pas.
   </small>}
   {(nutrients||nitrogen)&&<details data-mulch-nutrients>
    <summary data-sylvain-target="mulch">{nitrogen?`Azote disponible : ${nitrogen.available} pts`:nutrients?.layer?`Paillage décomposé à ${nutrients.layer.decomposedPercent} %`:layer?.code==="jute"?"Toile de jute · aucun apport":"Nutriments du paillage"}</summary>
    {nitrogen&&<section aria-label="Bilan d’azote" data-bed-nitrogen-ledger>
     <dl className={styles.nitrogen}>
      <div><dt>Libérés par les nouveaux paillages</dt><dd data-nitrogen-released>{nitrogen.released} pts</dd></div>
      <div><dt>Disponibles dans le bac</dt><dd data-nitrogen-available>{nitrogen.available} pts</dd></div>
      <div><dt>Absorbés par les cultures</dt><dd data-nitrogen-absorbed>{nitrogen.absorbed} pts</dd></div>
     </dl>
     {nitrogen.lastSaved&&<p data-nitrogen-result><strong>Dernière culture : 1 point de réserve préservé.</strong></p>}
     {!nitrogen.tracking&&layer&&<p>{layer.code==="residues"?"Les résidus servent déjà au recyclage : ils ne remplissent pas ce stock une deuxième fois.":layer.code==="jute"?"La toile de jute ne fournit pas d’azote.": "Ce couvert ancien ne remplit pas le nouveau stock. L’azote déjà disponible reste dans le bac."}</p>}
     <p>{nitrogen.remaining===0?"Le stock d’azote est suffisant pour un prélèvement.":`Il manque ${nitrogen.remaining} pt${nitrogen.remaining===1?"":"s"} d’azote pour un prélèvement.`}</p>
     <small>À la récolte, la plante peut utiliser {nitrogen.threshold} points d’azote à la place d’un point de réserve si la réserve est à 1 ou 2 sur 4 et si le bac a eu au moins 8 relevés favorables pendant la culture. Le bilan est enregistré au transfert vers le séchoir. Ce sont des points de jeu, pas une mesure réelle ni un soin contre une carence.</small>
    </section>}
    {nutrients?.layer&&<><progress max={100} value={nutrients.layer.decomposedPercent} aria-label="Décomposition du paillage"/><p>Restitué par ce couvert : <Nutrients values={nutrients.layer.released}/></p>
     <p>Reste à libérer : <Nutrients values={nutrients.layer.remaining}/></p></>}
    {nutrients&&<><p>Restitution historique : <Nutrients values={nutrients.returned}/>.</p>
     <small>{nitrogen?"Le phosphore et le potassium restent des repères. La restitution historique ne vaut pas stock disponible.":"Ces indices ne mesurent pas l’absorption par la plante."}</small></>}
   </details>}
   {locked?<p>Sur ce bac, le paillage se change entre deux cultures.</p>:<>
   {covered&&<><button type="button" className={board.control} data-mulch-remove disabled={busy||workLeft<removeMinutes}
     onClick={()=>choose({action:"bed-mulch-remove",zoneId,expectedRevision:bed.revision,expectedCents:0,expectedMinutes:removeMinutes},
       `Retirer le paillage ? 0 € · ${formatKqMulchTime(removeMinutes)}. La matière déjà transformée reste au sol ; rien ne revient en stock.`,"Paillage retiré. Le sol et la matière déjà restituée restent dans le bac.")}>
     Retirer le paillage · {formatKqMulchTime(removeMinutes)}</button>
     {workLeft<removeMinutes&&<small>Pas assez de temps de travail pour retirer ce paillage.</small>}</>}
   {(!covered||store)&&<fieldset disabled={busy} className={styles.picker}><legend>{store?"Mettre en réserve":"Comparer les couverts"}</legend>
    {(Object.keys(KQ_MULCH_LABELS) as KqMulchCode[]).map(code=><label key={code} className={styles.chip}>
      <input type="radio" name={group} value={code} checked={code===picked} onChange={()=>setPicked(code)}/>
      <i className={styles.swatch} data-swatch={code} aria-hidden="true"/><span>{KQ_MULCH_LABELS[code]}</span>
    </label>)}
   </fieldset>}
   {(!covered||store)&&<section className={styles.choice} aria-label={label}>
    <p>{KQ_MULCH_DESCRIPTIONS[picked]}</p>
    <div className={styles.stats}><span><Droplets size={16} aria-hidden="true"/> Dessèchement <b>jusqu’à −{rule.slow} %</b></span><span><Clock3 size={16} aria-hidden="true"/> Jusqu’à <b>{rule.days} j de jeu</b></span></div>
    {rule.nutrients&&<small>{picked==="jute"?"Aucun apport nutritif":"Apport potentiel (points de jeu) : "}{picked!=="jute"&&<Nutrients values={rule.nutrients}/>}</small>}
    <small>En réserve : {living.mulchStock?.[picked]??0} m² de couverture · Bac de {bed.area} m²</small>
    {bed.careDue&&!store?<p>Remets d’abord le bac en état.</p>:<div className={styles.actions}>{actions.length?actions:<p>Les résidus se récupèrent après récolte.</p>}</div>}
   </section>}
   {!running&&<label className={styles.store}><input type="checkbox" checked={store} disabled={busy} onChange={event=>setStore(event.target.checked)}/> Mettre en réserve sans poser</label>}
   </>}
   <div className={styles.help}><KqContextCourse article={KQ_MULCH_COURSE} sources={KQ_MULCH_SOURCES} cues={[]} disabled={busy}
     opening="Voir le cours sur les paillis" returnLabel="Retour au paillage"/>
    <button type="button" className={board.control} disabled={busy} onClick={refresh}>Actualiser le bac</button></div>
  </div>
 </Container>;
}
