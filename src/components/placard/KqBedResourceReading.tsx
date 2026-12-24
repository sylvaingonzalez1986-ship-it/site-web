import {isKqBedFoodWeb} from "@/lib/kq-bed-food-web";
import {getKqBedNitrogenReading} from "@/lib/kq-bed-nitrogen-reading";
import {isKqBedResources,type KqBedResources} from "@/lib/kq-bed-resources";
import {KQ_DIAL_MINERALS,KQ_DIAL_STATUS} from "@/lib/kq-bed-nutrient-dial";
import type {KqDialReadings} from "@/lib/kq-bed-nutrient-dial";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import css from "./KqBedResourceReading.module.css";

type Bed = Pick<KqLivingBed, "resources" | "nitrogen" | "colonies" | "mycorrhiza" | "cultureObservation" | "recyclingV3">;

export function kqBedRootTransfer({resources, mycorrhiza, cultureObservation}: Bed, running: boolean) {
  if (!running || !mycorrhiza || mycorrhiza.state === "ended" || !isKqBedResources(resources)) return;
  if (cultureObservation && cultureObservation.runId !== mycorrhiza.runId) return;
  return {run: mycorrhiza.runId, points: resources.mycoTakenP};
}

const accounts = [
  ["available", "Disponible"], ["slow", "Réserve lente"], ["plant", "Dans la plante"],
  ["exports", "Sorties"], ["opening", "Au départ"], ["inputs", "Entrées"],
] as const;
const elements = ["n", "p", "k", "mg"] as const;

const flowLabels = [
  ["available", "Disponible"], ["slow", "Réserve lente"], ["plant", "Plante"],
  ["companion", "Compagnes (cumul)"], ["locked", "Entretien"], ["exports", "Sorties nettes"],
] as const;

/** A balance, not a diagnosis: display the same exclusive accounts the server
 * validates. A missing companion ledger isn't converted into live tissue. */
export function KqBedResourceFlow({resources:r,readings={}}:{resources:KqBedResources;readings?:KqDialReadings}) {
  const statuses=KQ_DIAL_MINERALS.map(m=>readings[m.id]?.status);
  const shortage=statuses.some(x=>x==="short"||x==="deficient");
  const covered=statuses.some(x=>x==="covered"||x==="recovering");
  const different=shortage&&covered;
  return <section className={css.flow} data-bed-resource-flow aria-label="Trajet des points enregistrés">
    <h4>Où sont les ressources ?</h4>
    <small>Solde {r.projected?"actualisé":"au dernier relevé"} · points de jeu</small>
    {different&&<p data-bed-different-needs>Au dernier bilan, certains besoins sont couverts et d’autres non.</p>}
    <div className={css.flowRows}>{KQ_DIAL_MINERALS.map(({id,symbol,name})=>{
      const total=r.opening[id]+r.inputs[id];
      const quantities={available:r.available[id],slow:r.slow[id],plant:r.plant[id],companion:r.companionUptake?.[id]??0,locked:id==="n"?r.savedN:0,exports:r.exports[id]};
      const status=readings[id]?.status;
      const description=flowLabels.filter(([key])=>key!=="companion"||r.companionUptake!==undefined).map(([key,label])=>`${label} ${quantities[key]}`).join(" · ");
      return <div key={id} className={css.flowRow} data-flow-element={id}>
        <div className={css.flowHead}><b>{symbol}</b><span>{r.available[id]} disponible{r.available[id]===1?"":"s"}</span>{status&&<small data-status={status}>{KQ_DIAL_STATUS[status]}</small>}</div>
        <div role="img" aria-label={`${name} : ${description}. Total comptable ${total}.`} className={css.flowBar}>
          {total>0&&flowLabels.map(([key])=>quantities[key]>0?<i key={key} data-flow-account={key} style={{width:`${quantities[key]/total*100}%`}}/>:null)}
        </div>
        <div className={css.flowNumbers}><span>Réserve : {r.slow[id]}</span><span>Sorties : {r.exports[id]}</span><span>Total : {total}</span></div>
      </div>;
    })}</div>
    <ul className={css.flowLegend} aria-label="Légende des comptes">{flowLabels.filter(([key])=>key!=="companion"||r.companionUptake!==undefined).map(([key,label])=><li key={key}><i data-flow-account={key} aria-hidden="true"/>{label}</li>)}</ul>
    {r.companionUptake===undefined&&<small>Prélèvement des compagnes non suivi sur ce bilan.</small>}
    <small>Une différence de stock ne constitue pas un diagnostic. Les sorties comprennent les résidus déjà comptabilisés.</small>
  </section>;
}

export function KqBedResourceReading({bed, panel, magnesium,readings}: {bed: Bed; panel: "reserve" | "life"; magnesium?: KqDialReadings["mg"];readings?:KqDialReadings}) {
  if (panel === "life") {
    const web = bed.colonies?.habitat?.foodWeb;
    if (web === undefined) return null;
    if (!isKqBedFoodWeb(web)) return <p>Bilan du carbone indisponible.</p>;
    const fungi = web.fungi.reduce((a,b) => a+b, 0);
    const pools = [
      ...(web.bacteria?[["Bactéries",web.bacteria.reduce((a,b)=>a+b,0)] as const]:[]),
      ["Matière organique", web.organic], ["Sol", web.soil], ["Champignons actifs", fungi],
      ["Champignons en dormance", web.dormant], ["Faune du sol", web.fauna], ["Résidus", web.residues],
      ["Plante hôte", web.host], ["Mycorhizes", web.symbiosis], ["Respiration", web.respired],
      ["Sorties", web.exports], ["Total avec le stock initial", web.inputs],
    ] as const;
    return <details className={css.reading} data-bed-food-web>
      <summary>Matière organique · {web.organic} C/m²</summary>
      <p>Le jeu suit le carbone en unités C par m².</p>
      {web.feeding&&<p>L’indice compare la respiration {web.bacteria?"des bactéries et des champignons":"des champignons"} au maximum simulé par couche. Le total tient compte de la capacité de chaque couche.</p>}
      <dl>
        {pools.map(([name,value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
      </dl>
      <p>Champignons de la surface au fond · {web.fungi.join(" / ")} C/m²</p>
      {Number.isSafeInteger(web.feeding?.recycled)&&<p>Résidus recyclés au dernier relevé · {web.feeding?.recycled} C/m²</p>}
      <p>Les transferts cumulés sont déjà comptés dans le bilan.</p>
      <dl>
        <div><dt>Champignons consommés</dt><dd>{web.grazed} C/m²</dd></div>
        <div><dt>Déjections</dt><dd>{web.droppings} C/m²</dd></div>
        <div><dt>Faune morte</dt><dd>{web.deaths} C/m²</dd></div>
      </dl>
    </details>;
  }
  const r = bed.resources;
  if (r === undefined) return null;
  if (!isKqBedResources(r)) return <p>Stocks minéraux indisponibles.</p>;
  const surface = getKqBedNitrogenReading(bed.nitrogen);
  const {n,p,k,mg} = r.available;
  return <section className={css.reading} data-bed-resources>
    <strong>{r.projected ? "Disponible" : "Dernier relevé"} · {n} N · {p} P · {k} K · {mg} Mg</strong>
    <KqBedResourceFlow resources={r} readings={readings}/>
    <details data-bed-magnesium-sources>
      <summary>Magnésium · d’où vient-il ?</summary>
      <dl>
        <div><dt>{r.projected ? "Disponible" : "Disponible au dernier relevé"}</dt><dd>{mg} pts</dd></div>
        <div><dt>En réserve lente</dt><dd>{r.slow.mg} pts</dd></div>
        {magnesium && <div><dt>Absorption au relevé de la plante</dt><dd>{KQ_DIAL_STATUS[magnesium.status]}</dd></div>}
        <div><dt>Dernière entrée de Mg</dt><dd>Provenance non journalisée</dd></div>
      </dl>
      {magnesium && magnesium.credited > 0 && <p>Au relevé de la plante : +{magnesium.credited} pts de complément reconnus. Ce relevé ne date pas la dernière entrée du bac.</p>}
      <p>Le substrat fournit le stock de départ. Après une culture terminée, une part de la réserve lente peut devenir disponible : le bac ne gagne pas de Mg.</p>
      <p>Le lombricompost acheté, une fois mûr, et le complément livré sont les seuls apports extérieurs de Mg suivis. Le paillage générique, les vers et les résidus sans reçu ne créent pas de Mg.</p>
    </details>
    <p>Azote de surface à part · {surface ? `${surface.available} N` : "non relevé"}</p>
    <details><summary>Voir le détail du bilan</summary>
    <table>
      <caption>Points de jeu pour la surface cultivée</caption>
      <thead><tr><th scope="col">Bilan</th><th scope="col">N</th><th scope="col">P</th><th scope="col">K</th><th scope="col">Mg</th></tr></thead>
      <tbody>{accounts.map(([key,label]) => <tr key={key}>
        <th scope="row">{key==="exports"&&bed.recyclingV3?"Sorties / résidus non restitués":label}</th>{elements.map(i => <td key={i}>{r[key][i]}</td>)}
      </tr>)}
        {r.companionUptake&&<tr><th scope="row">Prélevé par les compagnes (cumul)</th>
          {elements.map(i=><td key={i}>{r.companionUptake?.[i]}</td>)}</tr>}
        {bed.recyclingV3&&<>
          <tr><th scope="row">Résidus à traiter (inclus dans sorties)</th>{elements.map(i=><td key={i}>{bed.recyclingV3?.pending[i]}</td>)}</tr>
          <tr><th scope="row">Restitué par résidus (cumul)</th>{elements.map(i=><td key={i}>{bed.recyclingV3?.released[i]}</td>)}</tr>
        </>}
        <tr><th scope="row">Entretien</th><td>{r.savedN}</td><td>0</td><td>0</td><td>0</td></tr>
      </tbody>
    </table></details>
    {bed.recyclingV3?.nextAt&&<p data-bed-recycling-next>Prochain contrôle : <time dateTime={bed.recyclingV3.nextAt}>{new Date(bed.recyclingV3.nextAt).toLocaleString("fr-FR")}</time>. Restitution selon l’eau et l’air, pas de crédit garanti.</p>}
    {r.savedN>0 && <p>L’entretien consomme 12 N chaque fois que le bac conserve un niveau de réserve en fin de culture.</p>}
    {kqBedRootTransfer(bed,true) &&
      <p>Phosphore prélevé grâce aux mycorhizes sur cette culture · {r.mycoTakenP} P</p>}
    {r.legacy && <p>Ce bilan commence à la reprise de la sauvegarde.</p>}
  </section>;
}
