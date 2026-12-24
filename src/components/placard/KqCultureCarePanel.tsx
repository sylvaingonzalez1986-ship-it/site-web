"use client";

import Image from "next/image";
import { ArrowDownRight, ArrowUpRight, Bug, Check, ChevronDown, Clock3, FlaskConical, Flower2, Heart, Leaf, Minus, PackageOpen, RefreshCw, ShieldCheck, Sprout, Sun, TriangleAlert, Wheat } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { canPerformKqBasicCare, getKqCareProblem, getKqCareProduct, getKqCannabinoidReport, KQ_CARE_SEVERITY_LABELS, KQ_CARE_TREND_LABELS } from "@/lib/kanab-quest-care";
import { applyKqRemoteCare, getKqRemoteCareShop } from "@/lib/kanab-quest-api";
import { applyKqLocalCare, getKqLocalCareSnapshot, loadKqLocalCare, type KqCareStorage } from "@/lib/kanab-quest-care-local";
import { createClientRequestKey } from "@/lib/client-request-key";
import { getKqCareProductArtwork } from "@/lib/kanab-quest-care-artwork";
import { careApplicationKey, getKqCareProblemPlants, type KqCareSector } from "@/lib/kanab-quest-care-spatial";
import { getKqCarePresentation } from "@/lib/kanab-quest-care-presentation";
import { getKqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import { getKqCareActionAvailability, getKqCareAvailabilityScope, getKqCareSectorLabel, getKqCareZoneStock, parseKqCareReserveSnapshot, type KqCareAvailabilityNotice, type KqCareReserveSnapshot } from "@/lib/kanab-quest-care-reserve";
import { getKqStageDisplayName, hasKqFirstCultureRescue, KQ_STAGES, type KqGameState } from "@/lib/kanab-quest-game";
import { KqCareShop } from "./KqCareShop";
import { KqCareFieldGuide } from "./KqCareFieldGuide";
import { KqLivingIncidentPanel, type KqCareObservationContext } from "./KqLivingIncidentPanel";
import { KqCareConfirmation } from "./KqCareConfirmation";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import { KqCannabinoidReport } from "./KqCannabinoidReport";
import { KqHelpDashboard, KqHelpGrid, KqHelpNote, KqHelpSteps } from "./KqHelpDashboard";
import { KqBarChart } from "./KqVisuals";
import { KqActionBadge } from "./KqActionBadge";
import styles from "./KqCultureCare.module.css";

const formatCash = (cents: number) => (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
type CareSection = "overview" | "intervention" | "quality";

export function KqCultureCarePanel({ state, request, storage, runId, disabled, compact = false, initiallyExpanded = false, active = true, presentation: layout = "disclosure", onStateChange, onBusyChange, onOpenHarvest, onAvailabilityChange, onChooseCareSector, onMaintenance }: {
  state: KqGameState; request: typeof fetch; storage?: KqCareStorage; runId?: string | null; disabled?: boolean; compact?: boolean; initiallyExpanded?: boolean; active?: boolean; presentation?: "disclosure" | "carousel" | "followup";
  onStateChange: (state: KqGameState) => void; onBusyChange: (busy: boolean) => void; onOpenHarvest?: () => void;
  onAvailabilityChange?: (availability: KqCareAvailabilityNotice) => void;
  onChooseCareSector?: (code: string, eligible: KqCareSector[], submit: (cell: KqCareSector) => Promise<void>) => void;
  onMaintenance?: () => void;
}) {
  const carousel = layout === "carousel";
  const followup = layout === "followup";
  const InterventionSection = followup ? "details" : "div";
  const api = useKqTutorialApi();
  const [expanded, setExpanded] = useState(carousel || followup || initiallyExpanded);
  const [careSection, setCareSection] = useState<CareSection>("overview");
  const [shopOpen, setShopOpen] = useState(false);
  const [observationContext, setObservationContext] = useState<(KqCareObservationContext & { scope: string }) | null>(null);
  const [shopVisited, setShopVisited] = useState(false);
  const [basicConfirmation, setBasicConfirmation] = useState<{ scope: string; cents: number } | null>(null);
  const [feedback, setFeedback] = useState<{ turn: string; text: string; productCode?: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [shopPending, setShopPending] = useState(false);
  const [reserve, setReserve] = useState<{ scope: string; snapshot: KqCareReserveSnapshot } | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(true);
  const [shopRecovery, setShopRecovery] = useState(false);
  const [balanceError, setBalanceError] = useState("");
  const availabilityScope = getKqCareAvailabilityScope(state, runId);
  const carePlan = state.warehouse?.sourceState ?? state.campaign?.members[0]?.warehouse.sourceState;
  const liveScope = useRef(availabilityScope);
  liveScope.current = availabilityScope;
  const balance = reserve?.scope === availabilityScope ? reserve.snapshot : null;
  const balanceGeneration = useRef(0);
  const contentId = useId();
  const reserveId = useId();
  const selectedObservation = observationContext?.scope === availabilityScope
    && state.incidentView?.observations.some(entry => entry.id === observationContext.id && entry.stage !== "controlled") ? observationContext : null;
  const basicCareDescriptionId = useId();
  const basicCareChoiceId = useId();
  const basicCareStage = state.stageIndex + Number(state.phase === "resolved");
  const basicCareStageLabel = KQ_STAGES[basicCareStage] ? getKqStageDisplayName(KQ_STAGES[basicCareStage]) : "Séchage";
  const busy = useRef({ care: false, shop: false });
  const lock = useRef(false);
  const receipt = useRef<{ action: string; key: string; basicPriceCents?: number } | null>(null);
  const basicAction = `${state.seed}:${state.stageIndex}:${state.phase}:basic`;
  const turn = JSON.stringify([state.campaign?.leaderRunId ?? runId, state.seed, state.startedAt, state.stageIndex, state.phase]);
  const notice = feedback?.turn === turn ? feedback.text : "";
  const refreshBalance = useCallback(async () => {
    if (availabilityScope !== liveScope.current) return;
    const generation = ++balanceGeneration.current;
    setBalanceLoading(true);
    setReserve(null);
    setBalanceError("");
    try {
      const result = storage ? getKqLocalCareSnapshot(storage, state) : await getKqRemoteCareShop(request, state.campaign?.leaderRunId ?? runId ?? undefined, expanded && active ? undefined : "availability");
      const snapshot = parseKqCareReserveSnapshot(result);
      if (!snapshot) throw new Error("Réserve incomplète. Actualise pour vérifier les stocks et la trésorerie.");
      if (generation !== balanceGeneration.current || availabilityScope !== liveScope.current) return;
      setReserve({ scope: availabilityScope, snapshot });
      setBalanceError("");
    } catch (error) {
      if (generation === balanceGeneration.current) setBalanceError(error instanceof Error ? error.message : "Trésorerie indisponible. Actualise le suivi.");
    } finally {
      if (generation === balanceGeneration.current) setBalanceLoading(false);
    }
  }, [request, storage, state, runId, availabilityScope, expanded, active]);
  useEffect(() => {
    if (state.care && (carousel || expanded && active)) void refreshBalance();
    return () => { balanceGeneration.current += 1; };
  }, [refreshBalance, carousel, expanded, active, state.care]);
  const updateCash = (cashCents: number) => {
    setReserve(current => current ? { ...current, snapshot: { ...current.snapshot, cashCents } } : null);
    setBalanceError("");
  };
  const setCareBusy = (value: boolean) => {
    busy.current.care = value;
    setPending(value);
    onBusyChange(busy.current.care || busy.current.shop);
  };
  const setShopBusy = (value: boolean) => {
    if (value) balanceGeneration.current += 1;
    busy.current.shop = value;
    setShopPending(value);
    onBusyChange(busy.current.care || busy.current.shop);
  };
  const apply = async (productCode?: string, target?: KqCareSector) => {
    if (liveScope.current !== availabilityScope) throw new Error("La culture a changé. Choisis à nouveau ton intervention.");
    if (lock.current) throw new Error("Une intervention est en cours.");
    lock.current = true; setCareBusy(true); setFeedback(null);
    try {
      const action = `${state.seed}:${state.stageIndex}:${state.phase}:${productCode ?? "basic"}` + (target ? JSON.stringify(target) : "");
      const retry = receipt.current?.action === action;
      if (productCode && target && !retry && balance && getKqCareZoneStock(balance, productCode, target.zoneId) < 1) {
        throw new Error("Aucune charge disponible dans cette zone pour cette culture.");
      }
      if (!productCode && !retry) {
        if (!quotedPriceReady || basicPrice === null || !balance) throw new Error("Tarif d’entretien indisponible. Actualise le suivi avant de payer.");
        if (balance.cashCents < basicPrice) throw new Error(`Trésorerie insuffisante : il faut ${formatCash(basicPrice)} pour cet entretien.`);
      }
      if (receipt.current?.action !== action) receipt.current = { action, key: createClientRequestKey(), ...(!productCode && basicPrice !== null ? { basicPriceCents: basicPrice } : {}) };
      balanceGeneration.current += 1;
      let next: KqGameState;
      let chargedCents = 0;
      let replayed = false;
      let remaining: number | undefined;
      if (storage) {
        const previousCash = loadKqLocalCare(storage).cashCents;
        next = applyKqLocalCare(storage, state, productCode, target);
        const currentCash = loadKqLocalCare(storage).cashCents;
        chargedCents = Math.max(0, previousCash - currentCash);
        replayed = !productCode && chargedCents === 0;
        if (productCode) remaining = getKqLocalCareSnapshot(storage, next).inventory.find(row => row.productCode === productCode)?.quantity;
        updateCash(currentCash);
      }
      else {
        const actionRunId = state.campaign?.leaderRunId ?? runId;
        if (!actionRunId) throw new Error("Reprends une culture officielle pour intervenir.");
        const result = await applyKqRemoteCare(actionRunId, { ...(productCode ? { productCode, ...(target && {target}) } : { action: "basic" as const, basicPriceCents: receipt.current.basicPriceCents! }), requestKey: receipt.current.key }, request);
        next = result.state;
        chargedCents = result.chargedCents ?? 0;
        replayed = result.replayed;
        if (productCode && Array.isArray(result.inventory)) remaining = result.inventory.find(row => row.productCode === productCode)?.quantity ?? 0;
        if (Number.isSafeInteger(result.cashCents)) updateCash(result.cashCents);
        if (productCode) api.notify("kq:preparations-updated", { cashCents: result.cashCents });
      }
      receipt.current = null;
      if (liveScope.current !== availabilityScope) return;
      onStateChange(next);
      if (!productCode && next.care?.lastBasicCareStage !== state.care?.lastBasicCareStage) onMaintenance?.();
      const payment = chargedCents > 0 ? replayed ? `Paiement de ${formatCash(chargedCents)} déjà enregistré, aucun nouveau débit.` : `${formatCash(chargedCents)} débités de ta trésorerie.` : "Aucun nouveau débit.";
      if (!productCode) setFeedback({ turn, text: `${payment} Entretien activé pour l’étape « ${basicCareStageLabel} ». La santé sera évaluée à sa validation.` });
      else {
        const unit = target ? "charge" : "passage";
        const applied = replayed ? "Intervention déjà enregistrée" : target ? "1 charge consommée pour 1 m²" : "1 passage consommé";
        const stock = remaining === undefined ? "" : ` Stock restant pour la culture : ${remaining} ${unit}${remaining > 1 ? "s" : ""}.`;
        setFeedback({ turn, productCode, text: `${getKqCareProduct(productCode)?.name} · ${applied}${target ? ` · ${getKqCareSectorLabel(state, target)}` : ""}.${stock} ${state.incidentVersion === 1 ? "Observe l’évolution au fil du temps de jeu." : "Effet au prochain bilan, à la validation de l’opération."}` });
      }
    } catch (error) {
      if (error instanceof Error && error.message === "Le prix ou la surface a changé. Actualise le suivi avant de confirmer.") receipt.current = null;
      if (!productCode) setFeedback({ turn, text: error instanceof Error ? error.message : "Intervention indisponible." });
      void refreshBalance(); throw error;
    }
    finally { lock.current = false; setCareBusy(false); }
  };
  const actions = getKqCareActionAvailability(!disabled && !pending && !shopPending && !shopRecovery
    && !balanceLoading && !balanceError && !receipt.current ? balance : null, state);
  const availableCount = actions?.total ?? null;
  useEffect(() => {
    onAvailabilityChange?.({ scope: availabilityScope, count: availableCount });
  }, [onAvailabilityChange, availabilityScope, availableCount]);
  if (!state.care) return carousel ? <p>Cette culture conserve ses règles d’origine, sans suivi de vitalité.</p> : null;
  const care = state.care;
  const permission = canPerformKqBasicCare(state);
  const completed = state.phase === "complete";
  const problems = care.problems.slice().sort((left, right) => right.severity - left.severity || Number(right.trend === "worsening") - Number(left.trend === "worsening"));
  const primaryProblem = problems[0];
  const investigation = care.investigationVersion === 1 || state.incidentVersion === 1;
  const liveView = state.incidentView;
  const liveCount = liveView?.observations.filter(o => o.stage !== "controlled").length ?? 0;
  const critical = care.vitality <= 30 || primaryProblem?.severity === 3 || !!liveView?.observations.some(o => o.stage === "lasting");
  const busyNow = pending || shopPending;
  const presentation = getKqCarePresentation(state);
  const postHarvest = presentation.condition === "harvested";
  const dead = !!state.cultureDead;
  const hasOwnQuality = !followup && !dead && !state.campaign;
  const careSections: readonly CareSection[] = hasOwnQuality ? ["overview", "intervention", "quality"] : ["overview", "intervention"];
  const visibleSection = careSections.includes(careSection) ? careSection : "overview";
  const result = presentation.latestResult;
  const lastStage = state.history.at(-1)?.stage;
  const lastHealthCheck = lastStage && care.history.findLast(event => event.kind === "resolution" && event.stageIndex === KQ_STAGES.indexOf(lastStage));
  const basicCareWindow = state.rulesVersion === 3 && basicCareStage < 5 && !completed && !dead;
  const basicCareQueued = basicCareWindow && care.lastBasicCareStage === basicCareStage;
  const retryBasic = receipt.current?.action === basicAction;
  const basicPrice = balance?.basicCarePriceCents ?? null;
  const quotedPriceReady = basicPrice !== null && Number.isSafeInteger(basicPrice) && basicPrice > 0 && !balanceError && !balanceLoading;
  const insufficientCash = !!balance && basicPrice !== null && balance.cashCents < basicPrice;
  const livingDiagnosis = state.incidentVersion === 1;
  const confirmedBasicQuote = basicConfirmation && basicConfirmation.scope === turn && basicConfirmation.cents === basicPrice
    && permission.allowed && quotedPriceReady && !insufficientCash ? basicConfirmation : null;
  const zoneId = state.warehouse?.version === 2 ? state.warehouse.zoneId : undefined;
  const currentZone = zoneId && carePlan ? getKqZoneIdentity(carePlan, zoneId)?.label : undefined;
  const showHealthyCareChoice = basicCareWindow && permission.allowed && !retryBasic && quotedPriceReady && !insufficientCash
    && care.vitality >= 90 && problems.length === 0 && liveCount === 0;
  return <section className={styles.panel} aria-label="Suivi vivant de la culture" data-culture-care data-presentation={layout} data-compact={compact || undefined} data-expanded={expanded} data-critical={critical || undefined} data-condition={presentation.condition} aria-busy={busyNow}
    data-sylvain-target={!followup ? "care" : undefined} tabIndex={-1}>
    {!followup && <div className={styles.summary}>
      <div className={styles.portrait}>
        <Image src={presentation.artwork.src} alt={presentation.artwork.alt} width={240} height={240} sizes="(max-width: 600px) 80px, 120px" data-care-portrait />
        <span className={styles.portraitName}>Loïc</span>
      </div>
      <div className={styles.summaryMain}>
        <div className={styles.summaryHeading}><div><small className={styles.eyebrow} data-care-stage><span>{String(presentation.stageIndex + 1).padStart(2, "0")} / 06</span> {presentation.stageLabel}</small><h2>{completed || postHarvest ? "Bilan de santé" : state.campaign ? "Santé commune" : "Santé de la culture"}</h2></div></div>
        <div className={styles.healthLine}><span className={styles.condition} data-care-condition>{dead ? <TriangleAlert size={13} aria-hidden="true" /> : postHarvest ? <PackageOpen size={13} aria-hidden="true" /> : critical ? <TriangleAlert size={13} aria-hidden="true" /> : <Leaf size={13} aria-hidden="true" />}{presentation.conditionLabel}</span><strong className={styles.vitality} data-danger={care.vitality <= 30 || undefined}><Heart size={16} aria-hidden="true" />{care.vitality}<span>/100</span></strong></div>
        <div className={styles.meter} role="meter" aria-label={postHarvest ? "Santé conservée à la récolte" : "Vitalité de la culture"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={care.vitality} aria-valuetext={`${care.vitality} sur 100 · ${presentation.conditionLabel}`}><span style={{ width: `${care.vitality}%` }} data-danger={care.vitality <= 30 || undefined} /></div>
        <div className={styles.summaryStatus}>
          <span className={styles.healthStatus} data-alert={!!primaryProblem || liveCount > 0 || care.vitality <= 30 || undefined} data-care-alert aria-live="polite">{primaryProblem || liveCount > 0 || care.vitality <= 30 ? <TriangleAlert size={14} aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}<span>{dead ? "Culture arrêtée · aucun lot récolté" : postHarvest ? "Suivi de la plante terminé · bilan conservé" : <>{care.vitality <= 30 ? "Vitalité critique · " : ""}{primaryProblem ? `${problems.length} ${problems.length > 1 ? "problèmes" : "problème"} · ${investigation ? "à examiner" : getKqCareProblem(primaryProblem.code)?.name ?? primaryProblem.code}${primaryProblem.severity === 3 ? " · critique" : ""}` : liveCount ? `${liveCount} signe${liveCount > 1 ? "s" : ""} à examiner` : "Aucun problème actif"}</>}</span></span>
          {!dead && !postHarvest && care.interventions.length ? <span className={styles.interventionCount}><Clock3 size={13} aria-hidden="true" />{care.interventions.length} {care.interventions.length > 1 ? "interventions en cours" : "intervention en cours"}</span> : null}
          {basicCareQueued ? <span className={styles.interventionCount} data-care-waiting><Clock3 size={13} aria-hidden="true" />Entretien prévu au bilan · {basicCareStageLabel}</span> : null}
        </div>
      </div>
      {!carousel ? <button className={styles.toggle} type="button" aria-expanded={expanded} aria-controls={contentId} disabled={busyNow} onClick={() => { if (!busy.current.care && !busy.current.shop) { setExpanded(!expanded); if (expanded) setShopOpen(false); } }} data-care-toggle><span>{expanded ? "Replier" : compact ? "Soins et suivi" : "Voir le suivi"}</span><ChevronDown size={18} aria-hidden="true" /></button> : null}
    </div>}
    <div id={contentId} hidden={!expanded} data-care-content>
      {expanded ? <div className={styles.content}>
        {carousel ? <div className={styles.sectionNav}>
        <div className={styles.sectionTabs} data-sections={careSections.length} role="tablist" data-kq-palette="choices" aria-label="Suivi de la santé">
          {careSections.map((section, index, sections) => <button key={section} type="button" role="tab" id={`${contentId}-tab-${section}`} aria-controls={`${contentId}-${section}`} aria-selected={visibleSection === section} tabIndex={visibleSection === section ? 0 : -1} data-care-section={section} disabled={busyNow} onClick={() => setCareSection(section)} onKeyDown={event => {
            const next = event.key === "ArrowRight" ? (index + 1) % sections.length : event.key === "ArrowLeft" ? (index + sections.length - 1) % sections.length : event.key === "Home" ? 0 : event.key === "End" ? sections.length - 1 : null;
            if (next === null) return;
            event.preventDefault();
            setCareSection(sections[next]);
            document.getElementById(`${contentId}-tab-${sections[next]}`)?.focus();
          }}><span>{section === "overview" ? "Suivi" : section === "intervention" ? "Intervenir" : "Qualité"}</span>{section === "intervention" ? <KqActionBadge count={availableCount} /> : null}</button>)}
        </div>
        {state.campaign && !dead && onOpenHarvest ? <button type="button" className={styles.qualityLink} data-care-quality-link disabled={busyNow} onClick={onOpenHarvest}>Qualité des variétés <ArrowUpRight size={17} aria-hidden="true" /></button> : null}
        </div> : null}
        <div id={`${contentId}-overview`} data-care-overview role={carousel ? "tabpanel" : undefined} aria-labelledby={carousel ? `${contentId}-tab-overview` : undefined} hidden={carousel && visibleSection !== "overview"} inert={carousel && visibleSection !== "overview"}>
        {!followup && <div className={styles.stageContext}>
          <div className={styles.stageNote}>{dead ? <TriangleAlert size={20} aria-hidden="true" /> : postHarvest ? <PackageOpen size={20} aria-hidden="true" /> : <Sprout size={20} aria-hidden="true" />}<p>{presentation.stageCaption}</p></div>
          <ol className={styles.stageTrack} aria-label="Progression de la culture">{KQ_STAGES.map((stage, index) => <li key={stage} aria-current={index === presentation.stageIndex ? "step" : undefined} data-reached={index < presentation.stageIndex || undefined} title={getKqStageDisplayName(stage)}><span aria-hidden="true">{index < presentation.stageIndex ? <Check size={12} /> : index + 1}</span><span>{getKqStageDisplayName(stage)}</span></li>)}</ol>
          {result ? <div className={styles.lastResult} data-care-result data-outcome={result.outcome}><span><small>Dernière opération · {result.stageLabel}</small><b>{result.label}</b></span>{typeof result.vitalityDelta === "number" ? <strong data-negative={result.vitalityDelta < 0 || undefined}><Heart size={14} aria-hidden="true" />{result.vitalityDelta === 0 ? "Santé stable" : `${result.vitalityDelta > 0 ? "+" : ""}${result.vitalityDelta} santé`}</strong> : null}</div> : null}
          {lastHealthCheck ? <details className={styles.basicCareDetails} data-care-last-check><summary>Lire le bilan de santé</summary><p>{lastHealthCheck.message}</p></details> : null}
        </div>}
        {liveView ? <KqLivingIncidentPanel key={`${runId}:${state.startedAt}`} view={liveView} canAct={!completed && !postHarvest && !dead && !!runId}
          labelZone={currentZone ?? state.varietyName} labelSector={sector => getKqCareSectorLabel(state, sector)}
          busy={busyNow || !!disabled} onProducts={context => {
            setObservationContext({ ...context, scope: availabilityScope });
            if (carousel) setCareSection("intervention");
            const details = document.getElementById(`${contentId}-intervention`);
            if (details instanceof HTMLDetailsElement) details.open = true;
            setShopVisited(true); setShopOpen(true);
            requestAnimationFrame(() => document.getElementById(`${reserveId}-toggle`)?.focus());
          }} onAct={async (id, action) => {
            if (lock.current || liveScope.current !== availabilityScope) throw new Error("Cette culture a changé ou un soin est déjà en cours.");
            lock.current = true;
            setCareBusy(true);
            try {
              const result = await request(`/api/arena/placard/runs/${encodeURIComponent(runId ?? "")}/incidents`, {
                method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }),
              });
              const payload = await result.json() as { state?: KqGameState; error?: string };
              if (!result.ok || !payload.state) throw new Error(payload.error ?? "Le suivi est indisponible.");
              if (liveScope.current === availabilityScope) onStateChange(payload.state);
              return payload.state;
            } finally { lock.current = false; setCareBusy(false); }
          }} /> : null}
        {!liveView ? <div className={styles.sectionHeading}><h3>{postHarvest ? "Observations à la récolte" : completed || dead ? "Dernières observations" : "À surveiller"}</h3><span>{completed || dead || postHarvest ? "Bilan conservé" : "Observation gratuite"}</span></div> : null}
        {!liveView ? <div className={styles.problems}>{problems.length ? problems.map(problem => {
          const definition = getKqCareProblem(problem.code);
          const plants = getKqCareProblemPlants(state, problem);
          const hiddenDiagnosis = investigation && (state.phase === "prepare" || state.phase === "rolled" || problem.appearedAt > (state.history.length - 1));
          const ProblemIcon = hiddenDiagnosis ? Leaf : definition?.family === "pest" ? Bug : definition?.family === "disease" ? Heart : definition?.family === "nutrition" ? Leaf : Sun;
          const TrendIcon = problem.trend === "worsening" ? ArrowUpRight : problem.trend === "recovering" ? ArrowDownRight : Minus;
          return <article key={problem.code} data-severity={problem.severity}>
            <div className={styles.problemType}>
              <ProblemIcon size={16} aria-hidden="true" />
              <span>{hiddenDiagnosis ? "Observation" : definition?.family === "pest" ? "Parasites" : definition?.family === "disease" ? "Maladie" : definition?.family === "nutrition" ? "Nutrition" : "Stress"}</span>
              <span className={styles.severityPips} aria-label={`Gravité ${problem.severity} sur 3`}>{[1, 2, 3].map(level => <i key={level} data-filled={level <= problem.severity || undefined} />)}</span>
            </div>
            <div className={styles.problemHeading}><h4>{hiddenDiagnosis ? "Des signes à examiner" : definition?.name ?? problem.code}</h4><span>{KQ_CARE_SEVERITY_LABELS[problem.severity]}</span></div>
            {hiddenDiagnosis ? <details className={styles.basicCareDetails}><summary>Examiner les signes</summary><p>{definition?.symptoms[problem.variant]}</p>{problem.variant === 0 && problem.trend === "worsening" ? <p>{definition?.symptoms[1]}</p> : null}</details> : <p>{definition?.symptoms[problem.variant]}</p>}
            {!!plants.length && <p>{plants.length} plant{plants.length > 1 ? "s" : ""} atteint{plants.length > 1 ? "s" : ""} sur le plan.{!hiddenDiagnosis && (definition?.family === "pest" || definition?.family === "disease") && " Au bilan, le foyer peut gagner un plant voisin."}{!hiddenDiagnosis && definition?.family === "pest" && " Si les auxiliaires couvrent tous les contacts possibles, le risque de propagation est d’au plus 1 sur 10."}</p>}
            {!!plants.length && <p data-care-problem-location>{[...new Set(plants.map(plant => getKqCareSectorLabel(state, plant)))].join(" / ")}</p>}
            <div className={styles.problemFoot}>
              <small>{hiddenDiagnosis ? "Diagnostic à établir" : problem.status === "suspected" ? "Hypothèse à suivre" : definition?.family === "pest" ? "Foyer observé" : "Trouble confirmé"}</small>
              <strong data-trend={problem.trend}><TrendIcon size={14} aria-hidden="true" />{KQ_CARE_TREND_LABELS[problem.trend]}</strong>
            </div>
          </article>;
        }) : <p className={styles.calm}><ShieldCheck size={22} aria-hidden="true" />{dead ? "Le suivi est clos. Retrouve les événements dans le journal." : postHarvest ? "Les observations sur la plante sont closes. Les événements restent dans le journal." : "Aucun problème actif observé."}</p>}</div> : null}
        {(!liveView && investigation && primaryProblem) || (!completed && !postHarvest && !dead && (!liveView || !liveCount || !runId)) ? <KqCareFieldGuide /> : null}
        {(carousel || followup) && !liveView && primaryProblem && basicCareWindow ? <button type="button" className={styles.qualityLink} data-care-open-products
          disabled={busyNow} onClick={() => {
            setCareSection("intervention");
            const details = document.getElementById(`${contentId}-intervention`);
            if (details instanceof HTMLDetailsElement) details.open = true;
            setShopVisited(true); setShopOpen(true);
            requestAnimationFrame(() => document.getElementById(`${reserveId}-toggle`)?.focus());
          }}>{investigation ? "Choisir un soin dans ma réserve" : "Voir les soins compatibles en stock"} <ArrowUpRight size={15} aria-hidden="true" /></button> : null}
        {state.firstCultureRescue && !completed ? <p className={styles.rescue}>{!hasKqFirstCultureRescue(state) ? "Le secours de première culture a été utilisé." : "Première culture : un secours gratuit peut éviter une chute à 0."}</p> : null}
        {!dead && !postHarvest && care.interventions.length ? <div className={styles.ongoing}><h3>Interventions en cours</h3><ul className={styles.interventions}>{care.interventions.map(item => {
          const product = getKqCareProduct(item.productCode);
          const artwork = getKqCareProductArtwork(item.productCode);
          const firstCheck = product?.kind === "input" ? "Apport effectué" : product?.pbi?.reductions[0] ? "Prédation au prochain bilan" : "Installation en cours";
          const zone = item.target && carePlan ? getKqZoneIdentity(carePlan, item.target.zoneId)?.label : undefined;
          return <li key={careApplicationKey(item)}>{artwork ? <Image src={artwork.src} alt="" width={52} height={52} sizes="52px" /> : <ShieldCheck size={24} aria-hidden="true" />}<div><b>{product?.name ?? item.productCode}</b><span>{livingDiagnosis ? "Effet à vérifier au fil du temps de jeu" : item.status === "installing" && investigation ? "Effet à vérifier au prochain bilan" : item.status === "installing" ? firstCheck : "Action suivie"}{item.target ? ` · ${zone ?? item.target.zoneId}, case ${item.target.x + 1}, ${item.target.y + 1}` : ""}</span>{!livingDiagnosis ? <small><Clock3 size={12} aria-hidden="true" />{item.remainingSteps} {item.remainingSteps > 1 ? "bilans restants" : "bilan restant"}</small> : null}</div></li>;
        })}</ul></div> : null}
        </div>
        <InterventionSection {...(followup ? { className: styles.followupIntervention } : {})}
          id={`${contentId}-intervention`} role={carousel ? "tabpanel" : undefined} aria-labelledby={carousel ? `${contentId}-tab-intervention` : undefined} hidden={carousel && visibleSection !== "intervention"} inert={carousel && visibleSection !== "intervention"}>
        {followup && <summary>Soins et entretien</summary>}
        {!completed && !dead ? <div className={styles.careActions}>
          {notice && (!shopOpen || !feedback?.productCode) ? <p role="status" className={styles.notice} data-care-feedback>{notice}</p> : null}
          <button className={styles.reserveToggle} id={`${reserveId}-toggle`} type="button" aria-expanded={shopOpen} aria-controls={reserveId} onClick={() => { if (!busy.current.care && !busy.current.shop) { setShopVisited(true); setShopOpen(!shopOpen); } }} disabled={busyNow} data-care-reserve-toggle><PackageOpen size={24} aria-hidden="true" /><span><b>Produits de soin <KqActionBadge count={actions?.products} label={actions?.products === 1 ? "produit utilisable" : "produits utilisables"} /></b><small>{shopOpen ? "Replier les produits" : "Choisir un produit et consulter ma réserve"}</small></span><ChevronDown size={18} aria-hidden="true" /></button>
          <div id={reserveId} hidden={!shopOpen}>{shopVisited ? <div className={styles.reserve}>{selectedObservation && <aside aria-label="Observation retenue" data-care-observation-context>
            <p><strong>{state.varietyName} · {selectedObservation.target}</strong>{selectedObservation.sign && <> · {selectedObservation.sign}</>}</p>
            {selectedObservation.hypothesis && <p>Ta piste, à confirmer : {selectedObservation.hypothesis}</p>}
            <button type="button" className={styles.basicCare} disabled={busyNow} onClick={() => {
              if (carousel) setCareSection("overview");
              setShopOpen(false);
              requestAnimationFrame(() => document.getElementById(selectedObservation.focusId)?.focus());
            }}>Revenir à l’observation</button>
          </aside>}<KqCareShop blindDiagnosis={investigation || livingDiagnosis} request={request} storage={storage} state={state} runId={runId} reserveState={{ snapshot: balance, loading: balanceLoading, error: balanceError, recovering: !!receipt.current || shopRecovery, refresh: refreshBalance }} applicationNotice={notice && feedback?.productCode ? { code: feedback.productCode, text: notice } : undefined} onRecoveryChange={setShopRecovery} disabled={disabled || pending} onApply={apply} onChooseSector={onChooseCareSector && ((code, eligible) => onChooseCareSector(code, eligible, target => apply(code, target)))} onBusyChange={setShopBusy} /></div> : null}</div>
          <div className={styles.basicCareSection} data-care-basic-section>
            {showHealthyCareChoice ? <p id={basicCareChoiceId} className={styles.careChoice} data-care-choice><Leaf size={18} aria-hidden="true" /><span><strong>Tu peux continuer sans entretien.</strong> Santé {care.vitality}/100, aucun problème actif. Tu gardes les {formatCash(basicPrice!)} de cet entretien.</span></p> : null}
            <div className={styles.actions}>
              <button className={styles.basicCare} type="button" data-care-basic data-queued={basicCareQueued || undefined} disabled={disabled || busyNow || !permission.allowed || (!retryBasic && (!quotedPriceReady || insufficientCash))} aria-describedby={[showHealthyCareChoice ? basicCareChoiceId : null, basicCareDescriptionId].filter(Boolean).join(" ")} onClick={() => {
                  if (livingDiagnosis && !retryBasic && basicPrice !== null) setBasicConfirmation({ scope: turn, cents: basicPrice });
                  else void apply().catch(() => undefined);
                }}>
                {basicCareQueued ? <Check size={15} aria-hidden="true" /> : <Heart size={15} aria-hidden="true" />}
                {pending ? "Enregistrement…" : basicCareQueued ? "Entretien activé" : retryBasic ? "Vérifier l’entretien" : "Payer l’entretien"}{!basicCareQueued ? <span>{retryBasic ? "Sans double débit" : quotedPriceReady ? formatCash(basicPrice!) : "Tarif à vérifier"}</span> : null}
              </button>
              {basicCareWindow ? <small><b>{basicCareStageLabel}</b> · {basicCareQueued ? "Prévu pour ce bilan" : "Une fois pour ce bilan"}</small> : null}
            </div>
            <KqCareConfirmation choice={confirmedBasicQuote ? { title: "Confirmer l’entretien", target: `${balance?.areaM2?.toLocaleString("fr-FR") ?? "Surface active"}${balance?.areaM2 ? " m²" : ""} · ${basicCareStageLabel}`,
              cost: formatCash(confirmedBasicQuote.cents), timing: "Évalué à la validation de cette étape", limits: "Aucune charge de produit. L’entretien ne répare pas les pertes définitives." } : null}
              busy={busyNow || !!disabled} onCancel={() => setBasicConfirmation(null)} onConfirm={() => {
                if (!confirmedBasicQuote || busyNow || disabled) return;
                setBasicConfirmation(null); void apply().catch(() => undefined);
              }} />
            {basicCareWindow ? <div className={styles.careBalance}><span data-care-cash data-cash-cents={balance?.cashCents}>{storage ? "Budget de simulation" : "Trésorerie"} : <b>{balance ? formatCash(balance.cashCents) : "Chargement…"}</b></span><button type="button" onClick={() => void refreshBalance()} disabled={busyNow} aria-label="Actualiser la trésorerie"><RefreshCw size={14} aria-hidden="true" /></button></div> : null}
            {basicCareWindow && !basicCareQueued ? <p className={styles.paymentHint} role="status">{retryBasic ? "Une demande a déjà été envoyée. Vérifie son résultat : elle ne sera pas facturée deux fois." : balanceError || (balance && !quotedPriceReady ? "L’entretien payant est momentanément indisponible. Actualise le suivi pour consulter le tarif." : insufficientCash ? `Trésorerie insuffisante : il manque ${formatCash(basicPrice! - balance!.cashCents)}.` : balance?.areaM2 ? `Tarif pour ${balance.areaM2.toLocaleString("fr-FR")} m². Chaque entretien est payé séparément.` : "Chaque entretien est payé séparément. Aucun renouvellement automatique.")}</p> : null}
            <p id={basicCareDescriptionId} className={styles.basicCareEffect}>{basicCareWindow ? <>Ton personnage balaie les allées de {state.warehouse || state.campaign ? "l’entrepôt" : "la tente"}. Le prochain bilan compte <strong>+3 santé</strong> et <strong>jusqu’à 2 dégâts en moins par problème persistant</strong>.</> : permission.reason}</p>
            {basicCareWindow ? <details className={styles.basicCareDetails}>
              <summary>Comprendre l’entretien</summary>
              <KqHelpDashboard>
                <KqHelpGrid art="help-care" items={[
                  { label: "Une activation", value: quotedPriceReady ? formatCash(basicPrice!) : "À vérifier", detail: balance?.areaM2 ? `Pour ${balance.areaM2.toLocaleString("fr-FR")} m² cultivés.` : "Argent de jeu · un seul prélèvement.", art: "help-accounts" },
                  { label: "Si acheté aux cinq étapes", value: quotedPriceReady ? formatCash(basicPrice! * 5) : "À vérifier", detail: "Coût total possible, sans achat automatique.", art: "help-plan" },
                  { label: "Nettoyage", value: "0 charge de produit", detail: "Ton personnage balaie les allées." },
                ]} />
                <KqHelpSteps art="help-care" steps={[
                  { label: "Activer l’entretien", detail: "Prochain bilan : +3 santé dans le calcul, plafond 100." },
                  { label: "Valider l’opération", detail: investigation ? "L’entretien aide à limiter les dégâts. Il ne valide pas le diagnostic et ne corrige pas un soin inadapté." : "Échec : pas d’aggravation due à l’échec. Réussite : aide de −1 gravité, sans cumul avec cet effet d’une opération adaptée.", art: "help-culture" },
                ]} />
                <KqHelpNote>Les dégâts peuvent encore réduire la santé. Aucune perte passée réparée, aucun bonus direct de terpènes ou cannabinoïdes, aucune note du jury ni aucun prix de vente garanti.</KqHelpNote>
                <KqBarChart title="Exemple de jeu · 50 santé, pucerons gravité 2, opération échouée sans autre aide" items={[
                  { label: "Sans entretien · foyer aggravé", value: 28, displayValue: "28 /100 santé", tone: "red" },
                  { label: "Avec entretien · gravité 2 conservée", value: 33, displayValue: "33 /100 santé", tone: "teal" },
                ]} />
              </KqHelpDashboard>
            </details> : null}
          </div>
        </div> : null}
        {completed || dead ? <p>Le suivi est terminé. Les interventions sont conservées dans le journal.</p> : null}
        </InterventionSection>
        {hasOwnQuality ? <div id={`${contentId}-quality`} role={carousel ? "tabpanel" : undefined} aria-labelledby={carousel ? `${contentId}-tab-quality` : undefined} hidden={carousel && visibleSection !== "quality"} inert={carousel && visibleSection !== "quality"}>
        {!dead && !state.campaign ? <div className={styles.quality}><h3>{completed ? "Qualité obtenue" : "Qualité en développement"}</h3><div className={styles.metrics}><div><Flower2 size={18} aria-hidden="true" /><span>Arômes · terpènes</span><b>{care.terpenes}<small>/99</small></b><span className={styles.statTrack} aria-hidden="true"><i style={{ width: `${care.terpenes / 99 * 100}%` }} /></span></div><div><FlaskConical size={18} aria-hidden="true" /><span>Potentiel cannabinoïde</span><b>{care.cannabinoidExpression}<small>/99</small></b><span className={styles.statTrack} aria-hidden="true"><i style={{ width: `${care.cannabinoidExpression / 99 * 100}%` }} /></span></div><div><Wheat size={18} aria-hidden="true" /><span>Soutien de production</span><b>+{care.yieldBonusPercent}<small>%</small></b><small>Bonus accumulé</small></div><div data-loss={care.yieldLossPercent > 0 || undefined}><PackageOpen size={18} aria-hidden="true" /><span>Pertes enregistrées</span><b>−{care.yieldLossPercent}<small>%</small></b><small>Déjà subies</small></div></div><p className={styles.hint}>Le potentiel cannabinoïde est un indice de jeu : il suit ce que ta variété a développé puis conservé. Les taux de CBD, CBG et THC sont affichés séparément en %.</p><KqCannabinoidReport report={getKqCannabinoidReport(state)} provisional={!completed} /></div> : null}
        </div> : null}
        {care.history.length ? <details hidden={carousel && visibleSection !== "overview"} inert={carousel && visibleSection !== "overview"} className={styles.journal}><summary>Journal du suivi <span>· {care.history.length} observations et bilans</span></summary><ol>{care.history.slice().reverse().map((event, index) => <li key={`${care.history.length - index}`}><b>Étape {event.stageIndex + 1}</b> · {event.message}{event.vitalityDelta ? <span> Santé {event.vitalityDelta > 0 ? "+" : ""}{event.vitalityDelta}.</span> : null}{event.terpenesDelta ? <span> Terpènes {event.terpenesDelta > 0 ? "+" : ""}{event.terpenesDelta}.</span> : null}</li>)}</ol></details> : null}
      </div> : null}
    </div>
  </section>;
}
