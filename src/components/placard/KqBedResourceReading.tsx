import {isKqBedFoodWeb} from "@/lib/kq-bed-food-web";
import {getKqBedNitrogenReading} from "@/lib/kq-bed-nitrogen-reading";
import {isKqBedResources} from "@/lib/kq-bed-resources";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";
import css from "./KqBedResourceReading.module.css";

type Bed = Pick<KqLivingBed, "resources" | "nitrogen" | "colonies" | "mycorrhiza" | "cultureObservation">;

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

export function KqBedResourceReading({bed, panel}: {bed: Bed; panel: "reserve" | "life"}) {
  if (panel === "life") {
    const web = bed.colonies?.habitat?.foodWeb;
    if (web === undefined) return null;
    if (!isKqBedFoodWeb(web)) return <p>Bilan du carbone indisponible.</p>;
    const fungi = web.fungi.reduce((a,b) => a+b, 0);
    const pools = [
      ["Matière organique", web.organic], ["Sol", web.soil], ["Champignons actifs", fungi],
      ["Champignons en dormance", web.dormant], ["Faune du sol", web.fauna], ["Résidus", web.residues],
      ["Plante hôte", web.host], ["Mycorhizes", web.symbiosis], ["Respiration", web.respired],
      ["Sorties", web.exports], ["Total avec le stock initial", web.inputs],
    ] as const;
    return <details className={css.reading} data-bed-food-web>
      <summary>Matière organique · {web.organic} C/m²</summary>
      <p>Le jeu suit le carbone en unités C par m². Les collemboles peuvent manger les filaments des champignons.</p>
      <dl>
        {pools.map(([name,value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
      </dl>
      <p>Champignons de la surface au fond · {web.fungi.join(" / ")} C/m²</p>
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
  return <details className={css.reading} data-bed-resources>
    <summary>{r.projected ? "Disponible" : "Dernier relevé"} · {n} N · {p} P · {k} K · {mg} Mg</summary>
    <p>Azote de surface à part · {surface ? `${surface.available} N` : "non relevé"}</p>
    <p>Les stocks restent dans le bac entre deux cultures. La réserve lente se libère par étapes.</p>
    <table>
      <caption>Points de jeu pour la surface cultivée</caption>
      <thead><tr><th scope="col">Bilan</th><th scope="col">N</th><th scope="col">P</th><th scope="col">K</th><th scope="col">Mg</th></tr></thead>
      <tbody>{accounts.map(([key,label]) => <tr key={key}>
        <th scope="row">{label}</th>{elements.map(i => <td key={i}>{r[key][i]}</td>)}
      </tr>)}
        <tr><th scope="row">Entretien</th><td>{r.savedN}</td><td>0</td><td>0</td><td>0</td></tr>
      </tbody>
    </table>
    {r.savedN>0 && <p>L’entretien consomme 12 N chaque fois que le bac conserve un niveau de réserve en fin de culture.</p>}
    {kqBedRootTransfer(bed,true) &&
      <p>Phosphore prélevé grâce aux mycorhizes sur cette culture · {r.mycoTakenP} P</p>}
    {r.legacy && <p>Ce bilan commence à la reprise de la sauvegarde.</p>}
  </details>;
}
