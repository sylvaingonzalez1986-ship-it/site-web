"use client";
import { ArrowDownRight, ArrowUpRight, Check, Clock3, Eye, Minus, ShieldCheck, TriangleAlert } from "lucide-react";
import { useId, useRef, useState } from "react";
import type { KqGameState } from "@/lib/kanab-quest-game";
import type { KqIncidentView } from "@/lib/kanab-quest-incident-run";
import { KqCareConfirmation } from "./KqCareConfirmation";
import { KqCareFieldGuide } from "./KqCareFieldGuide";
import styles from "./KqCultureCare.module.css";

const trend = { new: "Nouveaux signes", worsening: "S’aggrave", stable: "Stable", improving: "S’améliore", controlled: "Maîtrisé" };
const stage = { early: "Début", established: "Installé", advanced: "Avancé", lasting: "Dégâts persistants", controlled: "Maîtrisé" };
const stageSteps = { early: 1, established: 2, advanced: 3, lasting: 4, controlled: 0 };
const trendIcons = { new: Eye, worsening: ArrowUpRight, stable: Minus, improving: ArrowDownRight, controlled: Check };
const feedback: Record<string, string> = { pending: "Effet en attente", effective: "Amélioration liée à ce geste",
  unmatched: "Aucune amélioration liée à ce geste", contained: "Mesure de protection enregistrée",
  cut_short: "Récolte avant l’effet : le soin n’a pas eu le temps d’agir" };
type Observation = KqIncidentView["observations"][number];
const dayLabel = (days: number) => `${days} jour${days > 1 ? "s" : ""} de jeu`;

export function KqLivingIncidentPanel({ view, canAct, busy, onAct, onProducts, labelSector, labelZone }: {
  view: KqIncidentView;
  canAct: boolean;
  busy: boolean;
  onAct: (id: string, action: "inspect" | "isolate") => Promise<KqGameState>;
  onProducts: () => void;
  labelSector: (sector: NonNullable<Observation["sector"]>) => string;
  labelZone: string;
}) {
  const titleId = useId();
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [isolate, setIsolate] = useState<Observation | null>(null);
  const [dismissedRecap, setDismissedRecap] = useState("");
  const [hypothesisTarget, setHypothesisTarget] = useState("");
  const [hypothesis, setHypothesis] = useState<{ incidentId: string; title: string } | null>(null);
  const act = async (id: string, action: "inspect" | "isolate") => {
    if (lock.current || busy) return;
    lock.current = true;
    setPending(true);
    setMessage("");
    setIsolate(null);
    try {
      await onAct(id, action);
      setMessage(action === "inspect" ? "Indice ajouté à ton observation." : "Isolement temporaire en place.");
      requestAnimationFrame(() => document.getElementById(`${titleId}-observation-${id}`)?.focus({ preventScroll: true }));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Actualise le suivi.");
    } finally { lock.current = false; setPending(false); }
  };
  const observations = [...view.observations].reverse().sort((a, b) => Number(a.stage === "controlled") - Number(b.stage === "controlled"));
  const active = observations.filter(entry => entry.stage !== "controlled");
  const incidentForGuide = active.find(entry => entry.id === hypothesisTarget) ?? active[0];
  const currentHypothesis = incidentForGuide?.id === hypothesis?.incidentId ? hypothesis : null;
  const recapKey = view.catchup ? `${view.day}:${view.catchup.days}` : "";
  const quote = isolate && active.find(entry => entry.id === isolate.id && entry.isolationUntil === undefined);
  const location = (entry: Observation) => entry.sector ? labelSector(entry.sector) : labelZone;
  const due = (day: number) => day > view.day ? `Bilan prévu dans ${dayLabel(day - view.day)}.` : "Bilan à vérifier lors de l’actualisation.";

  return <section data-living-incidents tabIndex={-1} aria-labelledby={titleId} className={styles.livingIncidents} aria-busy={pending}>
    <div className={styles.incidentHeader}>
      <h3 id={titleId} tabIndex={-1} data-incident-title>Enquêtes de culture</h3>
      <span>{active.length ? `${active.length} observation${active.length > 1 ? "s" : ""} active${active.length > 1 ? "s" : ""}` : "Aucun signe actif"}</span>
    </div>
    {view.catchup && recapKey !== dismissedRecap ? <div data-incident-catchup className={styles.incidentRecap}>
      <p><strong>Depuis le dernier suivi :</strong> {dayLabel(view.catchup.days)} écoulé{view.catchup.days > 1 ? "s" : ""}
      {view.catchup.newObservations ? ` · ${view.catchup.newObservations} nouvelle${view.catchup.newObservations > 1 ? "s observations" : " observation"}` : " · aucun nouveau signe"}.</p>
      <button className={styles.basicCare} type="button" onClick={() => {
        setDismissedRecap(recapKey);
        document.getElementById(titleId)?.focus({ preventScroll: true });
      }}>Masquer le récapitulatif</button>
    </div> : null}
    {observations.length === 0 ? <p>Aucun signe inhabituel observé.</p> : <div className={styles.problems}>
      {observations.map(entry => {
        const Trend = trendIcons[entry.trend];
        return <article key={entry.id} data-incident-observation data-stage={entry.stage}>
          <div className={styles.incidentTrend}>
            <Trend size={17} aria-hidden="true" />
            <h4 id={`${titleId}-observation-${entry.id}`} tabIndex={-1}>{trend[entry.trend]}</h4>
          </div>
          <p><strong>{stage[entry.stage]}</strong> · {location(entry)} · {entry.appearedDay >= view.day ? "observé aujourd’hui" : `observé il y a ${dayLabel(view.day - entry.appearedDay)}`}</p>
          {stageSteps[entry.stage] > 0 ? <span className={styles.incidentStageTrack} aria-hidden="true">
            {[1, 2, 3, 4].map(step => <i key={step} data-filled={step <= stageSteps[entry.stage] || undefined} />)}
          </span> : null}
          <ul>{entry.symptoms.map(text => <li key={text}>{text}</li>)}</ul>
          <div className={styles.incidentLimits}>
            {entry.permanent.yieldLoss || entry.permanent.qualityLoss || entry.permanent.cbdLoss || entry.permanent.terpeneLoss
              ? <span><TriangleAlert size={15} aria-hidden="true" />Une partie du potentiel est définitivement perdue.</span> : null}
            {entry.recoverableStress > 0 ? <span><ShieldCheck size={15} aria-hidden="true" />{entry.stage === "controlled" ? "Stress résiduel, encore réversible." : "Stress en cours, encore réversible."}</span> : null}
            {entry.awaitingEffect ? <span data-incident-pending><Clock3 size={15} aria-hidden="true" />Soin appliqué. {entry.effectDueDay === undefined ? "Effet à vérifier." : due(entry.effectDueDay)}</span> : null}
            {entry.isolationUntil !== undefined ? <span><ShieldCheck size={15} aria-hidden="true" />Zone isolée temporairement.</span> : null}
          </div>
          {canAct && entry.stage !== "controlled" ? <div className={styles.actions}>
            {entry.observedDay === undefined ? <button className={styles.basicCare} data-incident-inspect disabled={pending || busy} type="button" onClick={() => { setHypothesisTarget(entry.id); void act(entry.id, "inspect"); }}>Examiner de plus près</button> : null}
            {entry.isolationUntil === undefined ? <button className={styles.basicCare} disabled={pending || busy} type="button" onClick={() => setIsolate(entry)}>Isoler temporairement</button> : null}
          </div> : null}
        </article>;
      })}
    </div>}
    <p role="status">{message}</p>
    {active.length > 0 && canAct ? <>
      {active.length > 1 ? <label className={styles.incidentSearch}>Observation à comparer
        <select className={styles.guideSearch} value={incidentForGuide.id} onChange={event => setHypothesisTarget(event.target.value)}>
          {active.map((entry, index) => <option key={entry.id} value={entry.id}>Observation {index + 1} · {location(entry)}</option>)}
        </select>
      </label> : null}
      <KqCareFieldGuide onSelectHypothesis={title => setHypothesis({ incidentId: incidentForGuide.id, title })} />
      {currentHypothesis ? <p className={styles.incidentHypothesis}><span><strong>Ma piste :</strong> {currentHypothesis.title} <small>· {location(incidentForGuide)}</small></span><button className={styles.basicCare} type="button" onClick={() => setHypothesis(null)}>Effacer la piste</button></p> : null}
      <button className={styles.qualityLink} data-incident-open-reserve type="button" onClick={onProducts} disabled={pending || busy}>Choisir un soin dans ma réserve</button>
    </> : null}
    {view.recent[0] ? <p data-incident-latest-effect className={styles.incidentClock}>
      <strong>Dernier geste :</strong> {feedback[view.recent[0].status]}.
      {view.recent[0].status === "pending" && view.recent[0].dueDay !== undefined ? ` ${due(view.recent[0].dueDay)}` : ""}
    </p> : null}
    {view.recent.length ? <details className={styles.basicCareDetails}>
      <summary>Dernières interventions ({view.recent.length})</summary>
      <ul>{view.recent.map((entry, i) => <li key={i}>
        Jour {entry.day} · {entry.sector ? `${labelSector(entry.sector)} · ` : ""}{feedback[entry.status]}
        {entry.status === "pending" && entry.dueDay !== undefined ? ` · ${due(entry.dueDay)}` : ""}
      </li>)}</ul>
    </details> : null}
    {view.impact.yieldLoss || view.impact.qualityLoss || view.impact.cbdLoss || view.impact.terpeneLoss ? <p data-incident-losses>
      <strong>Pertes persistantes :</strong>{" "}
      {[view.impact.yieldLoss ? `rendement −${view.impact.yieldLoss} %` : "",
        view.impact.qualityLoss ? `qualité −${view.impact.qualityLoss} pts` : "",
        view.impact.cbdLoss ? `potentiel CBD −${view.impact.cbdLoss} pts` : "",
        view.impact.terpeneLoss ? `arômes −${view.impact.terpeneLoss} pts` : ""].filter(Boolean).join(" · ")}.
    </p> : null}
    {active.length > 0 ? <p className={styles.incidentClock}>Le temps de jeu avance même hors connexion. Observer ou actualiser n’ajoute pas de dégâts.</p> : null}
    <KqCareConfirmation choice={quote ? { title: "Isoler temporairement", target: labelZone, cost: "0 € · aucun produit",
      timing: "Protection dès la confirmation, jusqu’à 4 jours de jeu", limits: "Peut protéger les cultures voisines. Ne soigne pas la zone et ne répare pas les pertes." } : null}
      busy={pending || busy} onCancel={() => setIsolate(null)} onConfirm={() => { if (quote) void act(quote.id, "isolate"); }} />
  </section>;
}
