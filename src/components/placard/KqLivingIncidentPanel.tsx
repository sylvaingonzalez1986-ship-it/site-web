"use client";
import { useState } from "react";
import type { KqGameState } from "@/lib/kanab-quest-game";
import type { KqIncidentView } from "@/lib/kanab-quest-incident-run";
import { KqCareFieldGuide } from "./KqCareFieldGuide";
import styles from "./KqCultureCare.module.css";

const trend = { new: "Nouveaux signes", worsening: "S’aggrave", stable: "Stable", improving: "S’améliore", controlled: "Maîtrisé" };
const stage = { early: "Début", established: "Installé", advanced: "Avancé", lasting: "Dégâts persistants", controlled: "Maîtrisé" };
const feedback = { pending: "Effet en attente", effective: "Effet observé sur le foyer",
  unmatched: "Aucune amélioration liée à ce geste", contained: "Mesure de protection enregistrée" };

export function KqLivingIncidentPanel({ view, canAct, busy, onAct, onProducts }: {
  view: KqIncidentView;
  canAct: boolean;
  busy: boolean;
  onAct: (id: string, action: "inspect" | "isolate") => Promise<KqGameState>;
  onProducts: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const act = async (id: string, action: "inspect" | "isolate") => {
    if (pending || busy) return;
    if (action === "isolate" && !window.confirm("Isoler temporairement cette zone ? Aucun produit ni argent ne sera utilisé.")) return;
    setPending(true); setMessage("");
    try {
      await onAct(id, action);
      setMessage(action === "inspect" ? "Indice ajouté à ton observation." : "Isolement temporaire en place.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Actualise le suivi."); }
    finally { setPending(false); }
  };
  const observations = [...view.observations].reverse();
  return <section data-living-incidents tabIndex={-1} aria-label="Enquêtes de culture" className={styles.livingIncidents} aria-busy={pending}>
    <h3>Enquêtes de culture</h3>
    {view.catchup ? <p data-incident-catchup><strong>Depuis le dernier suivi :</strong> {view.catchup.days} j de jeu écoulés
      {view.catchup.newObservations ? ` · ${view.catchup.newObservations} nouvelle${view.catchup.newObservations > 1 ? "s observations" : " observation"}` : " · aucun nouveau signe"}.</p> : null}
    {observations.length === 0 ? <p>Aucun signe inhabituel observé.</p> : <div className={styles.problems}>
      {observations.map(entry => <article key={entry.id} data-incident-observation data-stage={entry.stage}>
        <h4>{trend[entry.trend]}</h4>
        <p><strong>{stage[entry.stage]}</strong> · {entry.sector ? `Case ${entry.sector.x + 1}, ${entry.sector.y + 1} · ` : ""}observé {entry.appearedDay === view.day
          ? "aujourd’hui" : `il y a ${view.day - entry.appearedDay} j de jeu`}</p>
        <ul>{entry.symptoms.map(text => <li key={text}>{text}</li>)}</ul>
        {entry.permanent.yieldLoss || entry.permanent.qualityLoss || entry.permanent.terpeneLoss
          ? <p>Une partie du potentiel est définitivement perdue.</p> : null}
        {entry.recoverableStress > 0 && entry.stage !== "controlled" ? <p>Stress en cours, encore réversible.</p> : null}
        {entry.awaitingEffect ? <p>Soin appliqué · effet à vérifier.</p> : null}
        {entry.isolationUntil !== undefined ? <p>Isolement temporaire en cours.</p> : null}
        {canAct && entry.stage !== "controlled" ? <div className={styles.actions}>
          {entry.observedDay === undefined ? <button className={styles.basicCare} data-incident-inspect disabled={pending || busy} type="button" onClick={() => void act(entry.id, "inspect")}>Examiner de plus près</button> : null}
          {entry.isolationUntil === undefined ? <button className={styles.basicCare} disabled={pending || busy} type="button" onClick={() => void act(entry.id, "isolate")}>Isoler temporairement</button> : null}
        </div> : null}
      </article>)}
    </div>}
    {message ? <p role="status">{message}</p> : null}
    {observations.length && canAct ? <>
      <KqCareFieldGuide />
      <button className={styles.qualityLink} type="button" onClick={onProducts} disabled={pending || busy}>Choisir un soin dans ma réserve</button>
    </> : null}
    {view.recent.length ? <details className={styles.basicCareDetails}>
      <summary>Dernières interventions ({view.recent.length})</summary>
      <ul>{view.recent.map((entry, i) => <li key={i}>Jour {entry.day} · {feedback[entry.status]}</li>)}</ul>
    </details> : null}
    {view.impact.yieldLoss || view.impact.qualityLoss || view.impact.terpeneLoss ? <p data-incident-losses>
      <strong>Pertes persistantes :</strong>{" "}
      {[view.impact.yieldLoss ? `rendement −${view.impact.yieldLoss} %` : "",
        view.impact.qualityLoss ? `qualité −${view.impact.qualityLoss} pts` : "",
        view.impact.terpeneLoss ? `arômes −${view.impact.terpeneLoss} pts` : ""].filter(Boolean).join(" · ")}.
    </p> : null}
  </section>;
}
