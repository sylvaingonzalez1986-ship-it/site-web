"use client";
import { ArrowDownRight, ArrowUpRight, Check, Clock3, Eye, Minus, ShieldCheck, TriangleAlert } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { KqGameState } from "@/lib/kanab-quest-game";
import type { KqIncidentView } from "@/lib/kanab-quest-incident-run";
import { KqCareConfirmation } from "./KqCareConfirmation";
import { KqCareFieldGuide } from "./KqCareFieldGuide";
import { KqIncidentObservationVisual } from "./KqIncidentObservationVisual";
import { KqProgressMeter } from "./KqVisuals";
import styles from "./KqCultureCare.module.css";

const trend = { new: "Nouveaux signes", worsening: "S’aggrave", stable: "Évolution stable", improving: "S’améliore", controlled: "Maîtrisé" };
const stage = { early: "Début", established: "Installé", advanced: "Avancé", lasting: "Dégâts persistants", controlled: "Maîtrisé" };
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

function releaseAlert(entry?: Observation) {
  if(!entry||entry.stage==="controlled"||entry.awaitingEffect||!entry.afterRelease)return null;
  return entry.afterRelease==="rising"
    ? "Le foyer progresse après le lâcher. Examine les signes maintenant."
    : "Le foyer reste actif. Vérifie son évolution au prochain jour de jeu.";
}

export function KqIncidentOutcome({view}: {view:KqIncidentView}) {
  const {impact,observations}=view;
  const {last,active,losses,review,controlled}=incidentReadout(view);
  const alert = releaseAlert(observations.find(item=>item.afterRelease==="rising" && releaseAlert(item)))
    ?? releaseAlert(observations.find(releaseAlert));
  if(!last&&!observations.length&&!losses&&!impact.recoverableStress&&!review)return null;
  return <section className={styles.incidentOutcome} aria-label="Bilan du soin">
    <dl>
      <div><dt>Dernier geste</dt><dd data-incident-latest-effect>{last?feedback[last.status]:"Aucun soin"}
        </dd></div>
      <div><dt>Suivi actuel</dt><dd>{active?`${active} ${active===1?"signe actif":"signes actifs"}`:"Aucun signe actif"}
       {alert && <small role="status" data-release-watch>{alert}</small>}
       {!alert && last?.status==="effective" && (active
         ? <small>Des signes restent actifs. Observe-les avant d’intervenir à nouveau.</small>
         : controlled ? <small>Le problème est maîtrisé. Surveille une éventuelle reprise.</small> : null)}
       {review&&<small>{review}</small>}
       {impact.recoverableStress>0&&<small>Stress réversible : {impact.recoverableStress} pts</small>}</dd></div>
      <div data-loss={!!losses||undefined}><dt>Pertes persistantes</dt><dd data-incident-losses={losses?true:undefined}>{losses||"Aucune perte constatée"}
       {losses&&<small>Non récupérables</small>}</dd></div>
    </dl>
  </section>;
}
function IncidentImpact({ losses, stress }: { losses: Observation["permanent"]; stress: number }) {
  const { yieldLoss, qualityLoss, cbdLoss, terpeneLoss } = losses;
  const points = [qualityLoss ? `Qualité −${qualityLoss} pts` : "",
    cbdLoss ? `Potentiel CBD −${cbdLoss} pts` : "",
    terpeneLoss ? `Arômes −${terpeneLoss} pts` : ""].filter(Boolean).join(" · ");
  return <>
      <span><ShieldCheck size={17} aria-hidden="true" />Stress réversible <strong>{stress} pts</strong></span>
      {yieldLoss || points ? <div className={styles.permanentLoss}>
        <strong><TriangleAlert size={17} aria-hidden="true" />Pertes irréversibles</strong>
        {yieldLoss > 0 && <KqProgressMeter label="Rendement perdu" value={yieldLoss} max={100} valueLabel={`−${yieldLoss} %`} tone="red" />}
        {points && <span>{points}</span>}
      </div> : <span>Aucune perte irréversible</span>}
  </>;
}

export type KqCareObservationContext = { id: string; target: string; sign?: string; hypothesis?: string; focusId: string };

export type KqObservationActions = (context: {
  observation: Observation;
  openIsolation: () => void;
  blocked: boolean;
}) => ReactNode;

export type KqCareObservationSelection = { id?: string; onChange: (id: string) => void };

export function KqLivingIncidentPanel({ view, canAct, busy, onAct, onProducts, renderTreatment, renderReserve, renderObservationActions, labelSector, labelZone, observationSelection }: {
  view: KqIncidentView;
  canAct: boolean;
  busy: boolean;
  onAct: (id: string, action: "inspect" | "isolate") => Promise<KqGameState>;
  onProducts?: (context: KqCareObservationContext) => void;
  renderTreatment?: (observation: Observation, target: string, blocked: boolean) => ReactNode;
  renderObservationActions?: KqObservationActions;
  renderReserve?: (selected?: Observation) => ReactNode;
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
  const [localSelection, setLocalSelection] = useState(() => view.observations.find(entry => entry.stage !== "controlled")?.id);
  const [hypotheses, setHypotheses] = useState<Partial<Record<string, string>>>({});
  const selectedId = observationSelection?.id ?? localSelection;
  const selectObservation = (id: string) => {
    if (pending || busy) return;
    setMessage("");
    setIsolate(null);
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
  const active = observations.filter(entry => entry.stage !== "controlled");
  const selected = selectedId ? active.find(entry => entry.id === selectedId) : active[0];
  // Keep the first viewed target across navigation, even before a manual change.
  const selectedKey = selected?.id;
  useEffect(() => {
    if (observationSelection && !observationSelection.id && selectedKey) observationSelection.onChange(selectedKey);
  }, [observationSelection, selectedKey]);
  const selectionOutdated = !!selectedId && !selected && active.length > 0;
  const resolved = observations.filter(entry => entry.stage === "controlled").reverse();
  const {last,review,losses}=incidentReadout(view);
  const currentHypothesis = selected ? hypotheses[selected.id] : undefined;
  const recapKey = view.catchup ? `${view.day}:${view.catchup.days}` : "";
  const quote = canAct && isolate && selected?.id === isolate.id && selected.isolationUntil === undefined ? selected : null;
  const location = (entry: Observation) => entry.sector ? labelSector(entry.sector) : labelZone;
  const due = (day: number) => day > view.day ? `Bilan prévu dans ${dayLabel(day - view.day)}.` : "Bilan à vérifier lors de l’actualisation.";

  function renderObservation(entry: Observation) {
    const Trend = trendIcons[entry.trend];
    const current = entry.id === selected?.id;
    const sameSector = last?.sector && entry.sector && last.sector.zoneId === entry.sector.zoneId
      && last.sector.x === entry.sector.x && last.sector.y === entry.sector.y;
    return <article key={entry.id} className={styles.examination} data-incident-observation data-observation-id={entry.id}
      data-stage={entry.stage} data-incident-inspected={entry.observedDay !== undefined || undefined}>
      <h4 id={`${titleId}-observation-${entry.id}`} tabIndex={-1} className={styles.examinationTarget}>
        {current && active.length > 1 ? <span className={styles.targetForReader}>{location(entry)}</span> : location(entry)}
      </h4>
      {current && <KqIncidentObservationVisual symptoms={entry.symptoms} observationId={entry.id} disabled={pending || busy} />}
      <div className={styles.incidentLimits} data-incident-followup={current || undefined}>
        <div className={styles.incidentTrend}>
          <Trend size={18} aria-hidden="true" />
          <strong>{entry.stage === "controlled" ? stage.controlled : trend[entry.trend]}</strong>
          {current && <span>· {stage[entry.stage]}</span>}
          {current&&entry.intensity&&<span data-incident-intensity={entry.intensity}>· Signal {{limited:"léger",marked:"marqué",strong:"fort"}[entry.intensity]}</span>}
        </div>
        {current && releaseAlert(entry) && <span data-release-followup={entry.afterRelease}>
          <TriangleAlert size={17} aria-hidden="true" />{releaseAlert(entry)}
        </span>}
        <IncidentImpact losses={entry.permanent} stress={entry.recoverableStress} />
        {entry.awaitingEffect ? <span data-incident-pending><Clock3 size={17} aria-hidden="true" />Soin appliqué. {entry.effectDueDay === undefined ? "Effet à vérifier." : due(entry.effectDueDay)}</span> : null}
        {entry.isolationUntil !== undefined ? <span><ShieldCheck size={17} aria-hidden="true" />Zone isolée temporairement.</span> : null}
        {current && sameSector && last.status !== "pending" && last.status !== "contained" && <span>{last.status === "unmatched" ? "Dernier geste sans amélioration" : feedback[last.status]}</span>}
      </div>
      {canAct && current && renderObservationActions?.({ observation: entry,
        openIsolation: () => { if (!pending && !busy && entry.stage !== "controlled" && entry.isolationUntil === undefined) setIsolate(entry); },
        blocked: pending || busy })}

      {canAct && current && entry.observedDay === undefined && <button className={styles.basicCare} data-incident-inspect disabled={pending || busy} type="button" onClick={() => void act(entry.id, "inspect")}>Examiner de plus près</button>}
      {canAct && renderTreatment && current && (entry.sector &&
        active.some(other => other.id !== entry.id && other.sector?.zoneId === entry.sector?.zoneId
          && other.sector?.x === entry.sector?.x && other.sector?.y === entry.sector?.y)
          ? <p>Plusieurs foyers occupent cette case. Les produits ciblent la case, pas un foyer en particulier.</p> : null)}
      {canAct && renderTreatment && current && renderTreatment(entry, location(entry), pending || busy)}
      <details className={styles.examDetails} data-incident-signs={current || undefined}>
        <summary data-sylvain-target={current && entry.symptoms.length ? "care-signs" : undefined}>Tous les signes ({entry.symptoms.length})</summary>
        <ul>{entry.symptoms.map(text => <li key={text}>{text}</li>)}</ul>
        <p>{entry.appearedDay >= view.day ? "Premiers signes aujourd’hui" : `Premiers signes il y a ${dayLabel(view.day - entry.appearedDay)}`}</p>
      </details>
    </article>;
  }

  return <><section data-living-incidents tabIndex={-1} aria-labelledby={titleId} className={styles.livingIncidents} aria-busy={pending}>
    <h3 id={titleId} tabIndex={-1} data-incident-title>Examiner la plante</h3>
    {(active.length > 1 || selectionOutdated) && <div className={styles.incidentSearch} data-incident-focus>
      <label>
        <span>Foyer suivi</span>
        <select className={styles.guideSearch} value={selected?.id ?? ""} disabled={pending || busy}
          onChange={event => selectObservation(event.target.value)}>
          {selectionOutdated && <option value="" disabled>Choisir un foyer</option>}
          {active.map((entry, index) => <option key={entry.id} value={entry.id}>Foyer {index + 1} · {location(entry)}</option>)}
        </select>
      </label>
      {selectionOutdated && <p role="status">Le foyer précédent n’est plus actif. Choisis un foyer avant d’agir.</p>}
    </div>}
    {selected ? renderObservation(selected) : !active.length && <>
      <p>{resolved.length ? "Aucun signe actif" : "Aucun signe inhabituel observé."}</p>
      {(resolved.length > 0 || losses || review || view.impact.recoverableStress > 0) && <div className={styles.incidentLimits}>
        <IncidentImpact losses={view.impact} stress={view.impact.recoverableStress} />
        {review && <span>{review}</span>}
      </div>}
    </>}
    <p role="status">{message}</p>
    {selected && canAct ? <>
      <KqCareFieldGuide key={selected.id} compact returnLabel="Retour à la plante" onSelectHypothesis={title => {
        setHypotheses(current => ({ ...current, [selected.id]: title }));
      }} />
      {currentHypothesis ? <p className={styles.incidentHypothesis}><span><strong>Ma piste :</strong> {currentHypothesis} <small>· {location(selected)}</small></span><button className={styles.basicCare} type="button" onClick={() => {
        setHypotheses(current => ({ ...current, [selected.id]: undefined }));
      }}>Effacer la piste</button></p> : null}
      {!renderTreatment && onProducts && <button className={styles.qualityLink} data-incident-open-reserve type="button" onClick={() => onProducts({
        id: selected.id, target: location(selected), sign: selected.symptoms[0],
        hypothesis: currentHypothesis, focusId: `${titleId}-observation-${selected.id}`,
      })} disabled={pending || busy}>Choisir un soin dans ma réserve</button>}
      {!renderObservationActions && selected.isolationUntil === undefined && (renderReserve
        ? <button className={styles.bedIsolation} data-bed-isolate type="button" aria-haspopup="dialog"
            disabled={pending || busy} onClick={() => setIsolate(selected)}>
            <ShieldCheck size={18} aria-hidden="true" /> Isoler temporairement
          </button>
        : <details className={styles.examDetails} data-incident-other>
            <summary>Autres gestes</summary>
            <button className={styles.basicCare} disabled={pending || busy} type="button" onClick={() => setIsolate(selected)}>Isoler temporairement</button>
          </details>)}
    </> : null}
    {(observations.length > 0 || view.catchup || last || review || losses || view.impact.recoverableStress > 0) && <details className={styles.examDetails} data-incident-history>
      <summary>Historique et bilan</summary>
    {view.catchup && recapKey !== dismissedRecap ? <div data-incident-catchup className={styles.incidentRecap}>
      <p><strong>Depuis le dernier suivi :</strong> {dayLabel(view.catchup.days)} écoulé{view.catchup.days > 1 ? "s" : ""}
      {view.catchup.newObservations ? ` · ${view.catchup.newObservations} nouvelle${view.catchup.newObservations > 1 ? "s observations" : " observation"}` : " · aucun nouveau signe"}.</p>
      <button className={styles.basicCare} type="button" onClick={() => {
        setDismissedRecap(recapKey);
        document.getElementById(titleId)?.focus({ preventScroll: true });
      }}>Masquer le récapitulatif</button>
    </div> : null}
      <KqIncidentOutcome view={view} />
      {resolved.length > 0 && <details className={styles.examDetails}>
        <summary>Foyers maîtrisés ({resolved.length})</summary>
        {resolved.map(renderObservation)}
      </details>}
      {view.recent.length > 0 && <>
      <strong>Dernières interventions ({view.recent.length})</strong>
      <ul>{view.recent.map((entry, i) => <li key={i}>
        Jour {entry.day} · {entry.sector ? `${labelSector(entry.sector)} · ` : ""}{feedback[entry.status]}
        {entry.status === "pending" && entry.dueDay !== undefined ? ` · ${due(entry.dueDay)}` : ""}
      </li>)}</ul>
      </>}
    {active.length > 0 ? <p className={styles.incidentClock}>Le temps de jeu avance même hors connexion. Observer ou actualiser n’ajoute pas de dégâts.</p> : null}
    </details>}
    <KqCareConfirmation choice={quote ? { title: "Isoler temporairement", target: location(quote), cost: "0 € · aucun produit",
      timing: "Protection dès la confirmation, jusqu’à 4 jours de jeu", limits: "Peut protéger les cultures voisines. Ne soigne pas la zone et ne répare pas les pertes." } : null}
      busy={pending || busy} onCancel={() => setIsolate(null)} onConfirm={() => { if (quote) void act(quote.id, "isolate"); }} />
  </section>
  {renderReserve?.(canAct ? selected : undefined)}</>;
}
