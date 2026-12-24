import type {KqNutritionForecast} from "@/lib/kq-bed-nutrition-forecast";
import {KQ_DIAL_MINERALS as minerals,type KqDialReadings} from "@/lib/kq-bed-nutrient-dial";
import type {ResourcePoints} from "@/lib/kq-bed-resources";
import css from "./KqBedNutritionPanel.module.css";

function Row({label,values,missing=false}:{label:string;values:ResourcePoints|null;missing?:boolean}){
 return <tr><th scope="row">{label}</th>{minerals.map(({id})=>
  <td key={id} data-gap={missing&&!!values?.[id]||undefined}>{values?.[id]??"—"}</td>)}</tr>;
}

export function KqBedNutritionForecast({forecast,readings,report,blocked,pending}:{
 forecast:KqNutritionForecast;readings:KqDialReadings;report:boolean;blocked:boolean;pending:boolean;
}){
 if(!forecast)return null;
 if(forecast.state==="finished")return <div className={css.forecast} data-nutrition-forecast="finished">
  <strong>Dernier bilan passé</strong>
  {report&&<span>Aucun autre prélèvement avant récolte. Prépare le cycle suivant.</span>}
 </div>;
 if(forecast.state==="pending")return <div className={css.forecast} data-nutrition-forecast="pending">
  <strong>Bilan en attente</strong>{report&&<span>Termine l’étape en cours puis vérifie le relevé avant tout apport.</span>}
 </div>;
 const f=forecast;
 const missing=minerals.filter(({id})=>!!f.gap?.[id]).map(({id,symbol})=>f.gap![id]+" "+symbol);
 const note=blocked?"Vérifie l’eau et l’air avant tout apport.":pending?"Vérifie la mission en cours avant de commander.":
   !f.gap?"Stock à vérifier dans Sol.":missing.length?null:"Stock suffisant si les conditions restent stables.";
 return <div className={css.forecast} data-nutrition-forecast="next">
  <strong><span data-forecast-stage>{f.name} · {f.delayed?"dès ":""}</span>J{f.day}</strong>
  {note&&<span>{report?note:blocked?"Eau et air à vérifier":pending?"Mission en cours":!f.gap?"Stock à vérifier":f.compost==="due"?"Compost inclus · stock suffisant":"Stock prévu suffisant"}</span>}
  {!report&&!blocked&&!pending&&missing.length>0&&<span data-forecast-gap>Manque prévu · {missing.join(" · ")}</span>}
  {!report&&f.compost==="late"&&<span data-forecast-stage>Compost prévu trop tard</span>}
  {report&&<>
   <table aria-label="Prévision en points de jeu">
    <thead><tr><th scope="col">Points</th>{minerals.map(({id,symbol,name})=>
     <th scope="col" key={id} aria-label={name}>{symbol}</th>)}</tr></thead>
    <tbody>
     {f.sampledDay!==null&&<tr><th scope="row">Pris J{f.sampledDay}</th>
      {minerals.map(({id})=><td key={id}>{readings[id]?.taken??"—"}</td>)}</tr>}
     <Row label="Stock" values={f.stock}/>
     {f.incoming&&<Row label="+ Compost" values={f.incoming}/>}
     <Row label={"Besoin J"+f.day} values={f.demand}/>
     <Row label="Manque prévu" values={f.gap} missing/>
    </tbody>
   </table>
   {f.compost==="late"&&<span>Le lombricompost arrivera après ce bilan.</span>}
   {f.releasing&&<span>Seule la part déjà libérée des dépôts est comptée.</span>}
   {f.living&&<span>Les compagnes peuvent encore puiser dans ce stock.</span>}
   <details><summary>Comment lire la prévision ?</summary>
    <p>Estimation pour le {new Date(f.opensAt).toLocaleString("fr-FR",{timeZone:"Europe/Paris",dateStyle:"short",timeStyle:"short"})} (Paris).
     {f.delayed?" Termine l’étape en cours pour ouvrir la suivante.":""} Un geste de taille peut modifier les besoins.</p>
    <p>{f.simulated?"Feuillage projeté":f.coefficient===1000?"Barème du stade":"Dernier feuillage mesuré"} · {Math.round(f.coefficient/10)} % du témoin.
     {f.stock&&f.surface!==undefined?" Stock incluant "+f.surface+" N de surface.":""} Les livraisons futures et les libérations incertaines sont exclues.</p>
    <p>Ces chiffres supposent un accès suffisant à l’eau et à l’air. Une commande ne nourrit la plante qu’après distribution.</p>
   </details>
  </>}
 </div>;
}
