"use client";
import { ArrowDownRight, ArrowUpRight, Check, Clock3, Eye, Minus, ShieldCheck, TriangleAlert } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import type { KqGameState } from "@/lib/kanab-quest-game";
import type { KqIncidentView } from "@/lib/kanab-quest-incident-run";
import { KqCareConfirmation } from "./KqCareConfirmation";
import { KqCareFieldGuide } from "./KqCareFieldGuide";
import styles from "./KqCultureCare.module.css";

const trend = { new: "Nouveaux signes", worsening: "S’aggrave", stable: "Stable", improving: "S’améliore", controlled: "Maîtrisé" };
const stage = { early: "Début", established: "Installé", advanced: "Avancé", lasting: "Dégâts persistants", controlled: "Maîtrisé" };
const stageSteps = { early: 1, established: 2, advanced: 3, lasting: 4, controlled: 0 };
const trendIcons = { new: Eye, worsening: ArrowUpRight, stable: Minus, improving: ArrowDownRight, controlled: Check };
const feedback: Record<KqIncidentView["recent"][number]["status"], string> = { pending: "Effet en attente", effective: "Le soin a freiné le problème",
  unmatched: "Aucune amélioration liée à ce geste", contained: "Mesure de protection enregistrée",
  cut_short: "Récolte avant l’effet : le soin n’a pas eu le temps d’agir" };
type Observation = KqIncidentView["observations"][number];
const dayLabel = (days: number) => `${days} jour${days > 1 ? "s" : ""} de jeu`;

// An isolation or a second treatment can be newer than the next pending review.
// The public log is capped: also consult the dates attached to the visible signs.
function incidentReadout(view: KqIncidentView) {
  const {impact,recent,observations}=view;
  const last=recent[0];
  const active=observations.filter(item=>item.stage!=="controlled").length;
  const losses=[impact.yieldLoss ? `rendement −${impact.yieldLoss} %` : "",
    impact.qualityLoss ? `qualité −${impact.qualityLoss} pts` : "",
    impact.cbdLoss ? `potentiel CBD −${impact.cbdLoss} pts` : "",
    impact.terpeneLoss ? `arômes −${impact.terpeneLoss} pts` : ""].filter(Boolean).join(" · ");
  const pendingDays = [
    ...recent.filter(item=>item.status==="pending").map(item=>item.dueDay),
    ...observations.filter(item=>item.awaitingEffect).map(item=>item.effectDueDay),
  ];
  const due = Math.min(...pendingDays.filter((day): day is number=>typeof day==="number"));
  const review = Number.isFinite(due)
    ? due>view.day ? `Bilan dans ${dayLabel(due-view.day)}` : "Bilan à actualiser"
    : pendingDays.length || view.pendingSectors.length ? "Échéance du soin à vérifier" : "";
  const controlled = !review && observations.length>0 && !active;
  return {last,active,losses,review,controlled};
}

export function KqIncidentOutcome({view}: {view:KqIncidentView}) {
  const {impact,observations}=view;
  const {last,active,losses,review,controlled}=incidentReadout(view);
  if(!last&&!observations.length&&!losses&&!impact.recoverableStress&&!review)return null;
  return <section className={styles.incidentOutcome} aria-label="Bilan du soin">
    <dl>
      <div><dt>Dernier geste</dt><dd data-incident-latest-effect>{last?feedback[last.status]:"Aucun soin"}
        </dd></div>
      <div><dt>Suivi actuel</dt><dd>{active?`${active} ${active===1?"signe actif":"signes actifs"}`:"Aucun signe actif"}
       {last?.status==="effective" && (active
         ? <small>Des signes restent actifs. Observe-les avant d’intervenir à nouveau.</small>
         : controlled ? <small>Le problème est maîtrisé. Surveille une éventuelle reprise.</small> : null)}
       {review&&<small>{review}</small>}
       {impact.recoverableStress>0&&<small>Stress réversible : {impact.recoverableStress} pts</small>}</dd></div>
      <div data-loss={!!losses||undefined}><dt>Pertes persistantes</dt><dd data-incident-losses={losses?true:undefined}>{losses||"Aucune perte constatée"}
       {losses&&<small>Non récupérables</small>}</dd></div>
    </dl>
  </section>;
}
export type KqCareObservationContext = { id: string; target: string; sign?: string; hypothesis?: string; focusId: string };

export type KqObservationActions = (context: {
  observation: Observation;
  openIsolation: () => void;
  blocked: boolean;
}) => ReactNode;

export type KqCareObservationSelection = { id?: string; onChange: (id: string) => void };

export function KqLivingIncidentPanel({ view, canAct, busy, onAct, onProducts, renderTreatment, renderObservationActions, labelSector, labelZone, observationSelection }: {
  view: KqIncidentView;
  canAct: boolean;
  busy: boolean;
  onAct: (id: string, action: "inspect" | "isolate") => Promise<KqGameState>;
  onProducts?: (context: KqCareObservationContext) => void;
  renderTreatment?: (observation: Observation, target: string, blocked: boolean) => ReactNode;
  renderObservationActions?: KqObservationActions;
  labelSector: (sector: NonNullable<Observation["sector"]>) => string;
  labelZone: string;
  observationSelection?: KqCareObservationSelection;
}) {
  const titleId = useId();
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [isolate, setIsolate] = useState<Observation | null>(null);
  const [dismissedRecap, setDismissedRecap] = useState("");
  const [localSelection, setLocalSelection] = useState<string>();
  const [hypotheses, setHypotheses] = useState<Partial<Record<string, string>>>({});
  const selectedId = observationSelection ? observationSelection.id : localSelection;
  const selectObservation = (id: string) => {
    if (pending || busy) return;
    if (observationSelection) observationSelection.onChange(id);
    else setLocalSelection(id);
  };
  const act = async (id: string, action: "inspect" | "isolate") => {
    if (lock.current || busy) return;
    lock.current = true;
    setPending(true);
    setMessage("");
    setIsolate(null);
    try {
      const state = await onAct(id, action);
      const inspected = action === "inspect" && state.incidentView?.observations.some(entry => entry.id === id && entry.observedDay !== undefined);
      setMessage(action === "inspect" ? (inspected ? "Indice ajouté à ton observation." : "Indice non confirmé. Réessaie l’examen.") : "Isolement temporaire en place.");
      requestAnimationFrame(() => {
        const title = document.getElementById(`${titleId}-observation-${id}`);
        const details = inspected ? title?.closest("[data-incident-observation]")?.querySelector<HTMLDetailsElement>("[data-incident-signs]") : undefined;
        if (details) details.open = true;
        title?.focus({ preventScroll: true });
        if (inspected) title?.scrollIntoView?.({ block: "nearest", behavior: "instant" });
      });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Actualise le suivi.");
    } finally { lock.current = false; setPending(false); }
  };
  const observations = view.observations;
  // Keep the first default focus stable when new observations arrive.
  const active = observations.filter(entry => entry.stage !== "controlled");
  const selected = selectedId ? active.find(entry => entry.id === selectedId) : active[0];
  const selectionOutdated = !!selectedId && !selected && active.length > 0;
  const resolved = observations.filter(entry => entry.stage === "controlled").reverse();
  const quickActions=Boolean(renderObservationActions||renderTreatment);
  const {last,review,controlled,losses}=incidentReadout(view);
  const showFollowup=quickActions && Boolean(last||review||losses);
  const currentHypothesis = selected ? hypotheses[selected.id] : undefined;
  const recapKey = view.catchup ? `${view.day}:${view.catchup.days}` : "";
  const quote = isolate && active.find(entry => entry.id === isolate.id && entry.isolationUntil === undefined);
  const location = (entry: Observation) => entry.sector ? labelSector(entry.sector) : labelZone;
  const due = (day: number) => day > view.day ? `Bilan prévu dans ${dayLabel(day - view.day)}.` : "Bilan à vérifier lors de l’actualisation.";

  function renderObservation(entry: Observation) {
    const Trend = trendIcons[entry.trend];
    return <article key={entry.id} data-incident-observation data-stage={entry.stage} data-incident-inspected={entry.observedDay !== undefined || undefined}>
      <div className={styles.incidentTrend}>
        <Trend size={17} aria-hidden="true" />
        <h4 id={`${titleId}-observation-${entry.id}`} tabIndex={-1}>{trend[entry.trend]}</h4>
      </div>
      <p><strong>{stage[entry.stage]}</strong> · {location(entry)} · {entry.appearedDay >= view.day ? "observé aujourd’hui" : `observé il y a ${dayLabel(view.day - entry.appearedDay)}`}</p>
      {stageSteps[entry.stage] > 0 ? <span className={styles.incidentStageTrack} aria-hidden="true">
        {[1, 2, 3, 4].map(step => <i key={step} data-filled={step <= stageSteps[entry.stage] || undefined} />)}
      </span> : null}
      {quickActions ? <details className={styles.basicCareDetails} data-incident-signs>
        <summary data-sylvain-target={entry.stage !== "controlled" && entry.symptoms.length ? "care-signs" : undefined}>Voir les signes observés</summary>
        <ul>{entry.symptoms.map(text => <li key={text}>{text}</li>)}</ul>
      </details> : <ul>{entry.symptoms.map(text => <li key={text}>{text}</li>)}</ul>}
      {canAct && entry.id === selected?.id && renderObservationActions?.({ observation: entry,
        openIsolation: () => { if (!pending && !busy && entry.stage !== "controlled" && entry.isolationUntil === undefined) setIsolate(entry); },
        blocked: pending || busy })}

      <div className={styles.incidentLimits}>
        {entry.permanent.yieldLoss || entry.permanent.qualityLoss || entry.permanent.cbdLoss || entry.permanent.terpeneLoss
          ? <span><TriangleAlert size={15} aria-hidden="true" />Une partie du potentiel est définitivement perdue.</span> : null}
        {entry.recoverableStress > 0 ? <span><ShieldCheck size={15} aria-hidden="true" />{entry.stage === "controlled" ? "Stress résiduel, encore réversible." : "Stress en cours, encore réversible."}</span> : null}
        {entry.awaitingEffect ? <span data-incident-pending><Clock3 size={15} aria-hidden="true" />Soin appliqué. {entry.effectDueDay === undefined ? "Effet à vérifier." : due(entry.effectDueDay)}</span> : null}
        {entry.isolationUntil !== undefined ? <span><ShieldCheck size={15} aria-hidden="true" />Zone isolée temporairement.</span> : null}
      </div>
      {canAct && entry.stage !== "controlled" ? <div className={styles.actions}>
        {entry.observedDay === undefined ? <button className={styles.basicCare} data-incident-inspect disabled={pending || busy} type="button" onClick={() => void act(entry.id, "inspect")}>Examiner de plus près</button> : null}
        {!renderObservationActions && entry.isolationUntil === undefined ? <button className={styles.basicCare} disabled={pending || busy} type="button" onClick={() => setIsolate(entry)}>Isoler temporairement</button> : null}
      </div> : null}
      {canAct && renderTreatment && entry.id === selected?.id && (entry.sector &&
        active.some(other => other.id !== entry.id && other.sector?.zoneId === entry.sector?.zoneId
          && other.sector?.x === entry.sector?.x && other.sector?.y === entry.sector?.y)
          ? <p>Plusieurs foyers occupent cette case. Les produits ciblent la case, pas un foyer en particulier.</p> : null)}
      {canAct && renderTreatment && entry.id === selected?.id && renderTreatment(entry, location(entry), pending || busy)}
    </article>;
  }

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
    {showFollowup && <p role="status" data-incident-followup className={styles.incidentFollowup}>
      {last&&<strong>{feedback[last.status]}. </strong>}
      {active.length>0 ? "Menace toujours présente. " : controlled ? "Le problème est maîtrisé. " : ""}
      {review ? `${review}. ` : active.length>0 && canAct ? "Relis les signes avant d’agir. " : ""}
      {losses&&<span>Pertes définitives : {losses}.</span>}
    </p>}
    {!quickActions && <KqIncidentOutcome view={view} />}
    {(selected || selectionOutdated) && <div className={styles.incidentSearch} data-incident-focus>
      {active.length > 1 || selectionOutdated ? <label>
        <span>Foyer suivi</span>
        <select className={styles.guideSearch} value={selected?.id ?? ""} disabled={pending || busy}
          onChange={event => selectObservation(event.target.value)}>
          {selectionOutdated && <option value="" disabled>Choisir un foyer</option>}
          {active.map((entry, index) => <option key={entry.id} value={entry.id}>Foyer {index + 1} · {location(entry)}</option>)}
        </select>
      </label> : selected ? <p><strong>Foyer suivi :</strong> {location(selected)}</p> : null}
      {selectionOutdated && <p role="status">Le foyer précédent n’est plus actif. Choisis un foyer avant d’agir.</p>}
    </div>}
    {!observations.length ? <p>Aucun signe inhabituel observé.</p> : selected
      ? <div className={styles.problems}>{renderObservation(selected)}</div>
      : <div className={styles.problems}>{resolved.map(renderObservation)}</div>}
    {selected && resolved.length > 0 && <details className={styles.basicCareDetails}>
      <summary>Foyers maîtrisés ({resolved.length})</summary>
      <div className={styles.problems}>{resolved.map(renderObservation)}</div>
    </details>}
    {quickActions && <details className={styles.basicCareDetails}>
      <summary>Bilan du bac</summary><KqIncidentOutcome view={view} />
    </details>}
    <p role="status">{message}</p>
    {selected && canAct ? <>
      <KqCareFieldGuide returnLabel="Retour à l’enquête" onSelectHypothesis={title => {
        setHypotheses(current => ({ ...current, [selected.id]: title }));
      }} />
      {currentHypothesis ? <p className={styles.incidentHypothesis}><span><strong>Ma piste :</strong> {currentHypothesis} <small>· {location(selected)}</small></span><button className={styles.basicCare} type="button" onClick={() => {
        setHypotheses(current => ({ ...current, [selected.id]: undefined }));
      }}>Effacer la piste</button></p> : null}
      {!renderTreatment && onProducts && <button className={styles.qualityLink} data-incident-open-reserve type="button" onClick={() => onProducts({
        id: selected.id, target: location(selected), sign: selected.symptoms[0],
        hypothesis: currentHypothesis, focusId: `${titleId}-observation-${selected.id}`,
      })} disabled={pending || busy}>Choisir un soin dans ma réserve</button>}
    </> : null}
    {view.recent.length ? <details className={styles.basicCareDetails}>
      <summary>Dernières interventions ({view.recent.length})</summary>
      <ul>{view.recent.map((entry, i) => <li key={i}>
        Jour {entry.day} · {entry.sector ? `${labelSector(entry.sector)} · ` : ""}{feedback[entry.status]}
        {entry.status === "pending" && entry.dueDay !== undefined ? ` · ${due(entry.dueDay)}` : ""}
      </li>)}</ul>
    </details> : null}
    {active.length > 0 ? <p className={styles.incidentClock}>Le temps de jeu avance même hors connexion. Observer ou actualiser n’ajoute pas de dégâts.</p> : null}
    <KqCareConfirmation choice={quote ? { title: "Isoler temporairement", target: labelZone, cost: "0 € · aucun produit",
      timing: "Protection dès la confirmation, jusqu’à 4 jours de jeu", limits: "Peut protéger les cultures voisines. Ne soigne pas la zone et ne répare pas les pertes." } : null}
      busy={pending || busy} onCancel={() => setIsolate(null)} onConfirm={() => { if (quote) void act(quote.id, "isolate"); }} />
  </section>;
}
