import { CalendarClock, Check, Dices, Hourglass, Minus } from "lucide-react";
import { KQ_GAME_DAY_MS } from "@/lib/kanab-quest-business";
import { KQ_FAST_GAME_DAY_MS } from "@/lib/kanab-quest-game-clock";
import { KQ_CULTIVATION_EVENTS, type KqCultivationEventId } from "@/lib/kanab-quest-buddie-cultivation";
import { getKqCultureAgeDays, getKqCultureEventWindow, type KqCultureCycle, type KqCultureEventStatus } from "@/lib/kanab-quest-culture-cycle";
import { getKqFarmDate, KQ_MONTH_NAMES } from "@/lib/kanab-quest-farm-calendar";
import type { KqGameState } from "@/lib/kanab-quest-game";
import styles from "./KqCultureTimeline.module.css";

const shortLabels: Record<KqCultivationEventId, string> = {
  installation: "Install.", growth: "Croiss.", flowering: "Floraison", maturation: "Matur.", harvest: "Récolte",
};
const statuses: Record<KqCultureEventStatus, { label: string; icon: typeof Dices }> = {
  upcoming: { label: "À venir", icon: CalendarClock },
  available: { label: "Dés disponibles", icon: Dices },
  resolved: { label: "Joué", icon: Check },
  expired: { label: "Expiré", icon: Minus },
};
const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
export function getKqCultureEventLabel(id: KqCultivationEventId) {
  return KQ_CULTIVATION_EVENTS.find(event => event.id === id)?.label ?? id;
}
export function getKqNextConfirmedCultureEvent(cycle?: KqCultureCycle) {
  return cycle?.events.find(event => event.status === "available" || event.status === "upcoming");
}
export function getKqCultureScene(state: Pick<KqGameState, "cultureCycle" | "stageIndex" | "phase">, serverNowMs: number, deferred: boolean, farmObservation = false) {
  const { cultureCycle, stageIndex, phase } = state;
  const event = cultureCycle?.events[stageIndex];
  const decisionAvailable = event?.status === "available" && phase === "prepare";
  const harvestReady = stageIndex === 4 && phase === "resolved" && (event?.status === "resolved" || event?.status === "expired");
  // An already settled individual-farm milestone is a receipt, not a
  // pending action. The existing server clock opens the next milestone.
  const resultPresent = phase === "rolled" || (phase === "resolved" && event?.status === "resolved" && !farmObservation);
  const dryingReadyTime = Date.parse(cultureCycle?.dryingReadyAt ?? "");
  const drying = stageIndex === 5 && phase === "prepare" && dryingReadyTime > serverNowMs;
  const open = !cultureCycle || (stageIndex >= 5 && !drying) || ((decisionAvailable || resultPresent) && !deferred);
  return { decisionAvailable, harvestReady, dryingReadyTime, drying, open };
}

function getSimulatedDate(value: number, origin?: string | null, cutoverMs?: number) {
  if (!origin || !Number.isFinite(Date.parse(origin)) || !Number.isFinite(value)) return null;
  const date = getKqFarmDate(origin, value, cutoverMs);
  return `${date.dayOfMonth} ${KQ_MONTH_NAMES[date.month - 1]} ${date.year}`;
}

export function formatKqCultureRealDelay(ms: number) {
  const minutes = Math.max(0, Math.ceil(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  return [hours ? `${hours} h` : "", minutes % 60 ? `${minutes % 60} min` : ""].filter(Boolean).join(" ") || "immédiat";
}

const realOpeningDate = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris",
});

export function getKqDiceWaiting(cycle: KqCultureCycle | undefined, serverNowMs?: number) {
  const event = getKqNextConfirmedCultureEvent(cycle);
  if (!cycle || event?.status !== "upcoming") return null;
  const opens = getKqCultureEventWindow(cycle, cycle.events.indexOf(event)).opensAt;
  if (!Number.isFinite(opens)) return null;
  const wait = opens - (serverNowMs ?? Number.NaN);
  const checking = wait <= 0;
  return {
    opensAt: new Date(opens).toISOString(),
    date: realOpeningDate.format(opens),
    checking,
    delay: wait > 0 ? wait < 60_000 ? "moins d’une minute" : formatKqCultureRealDelay(wait) : null,
    stage: getKqCultureEventLabel(event.kind),
  };
}

export function KqCultureTimeline({ cycle, serverNowMs, businessStartedAt, cutoverMs, compact = false, waitingSummaryVisible = false, farmObservation = false }: {
  cycle: KqCultureCycle;
  serverNowMs: number;
  businessStartedAt?: string | null;
  cutoverMs?: number;
  compact?: boolean;
  waitingSummaryVisible?: boolean;
  farmObservation?: boolean;
}) {
  const next = getKqNextConfirmedCultureEvent(cycle);
  const ageDays = getKqCultureAgeDays(cycle, serverNowMs);
  const dayMs = cycle.spedUpAt ? KQ_FAST_GAME_DAY_MS : KQ_GAME_DAY_MS;
  const expiredCount = cycle.events.filter(event => event.status === "expired").length;
  const plantedDate = getSimulatedDate(Date.parse(cycle.plantedAt), businessStartedAt, cutoverMs);
  const window = next && getKqCultureEventWindow(cycle, cycle.events.indexOf(next));
  const wait = window ? Math.max(0, window.opensAt - serverNowMs) : 0;
  const closesIn = window ? window.closesAt - serverNowMs : 0;
  // Calendar intervals are half-open, as in the warehouse agenda.
  const startsOn = next && window && getSimulatedDate(next.openedAt ? Date.parse(next.openedAt) : window.opensAt, businessStartedAt, cutoverMs);
  const endsOn = window && getSimulatedDate(window.closesAt - 1, businessStartedAt, cutoverMs);
  const nextLabel = next?.status === "available" ? farmObservation ? "à vérifier" : "dés disponibles" : wait === 0 ? "ouverture à confirmer"
    : wait < dayMs ? "dans moins d’un jour de jeu" : `dans ${Math.ceil(wait / dayMs)} j de jeu`;
  // The pending segment shows time elapsed to the next opening, not a crop score
  // or an entitlement to play. Only the server can mark a milestone available.
  function segmentFill(event: KqCultureCycle["events"][number], index: number) {
    if (event.status === "resolved" || event.status === "expired" || event.status === "available") return 100;
    if (next !== event) return 0;
    const start = Date.parse(cycle.events[index - 1]?.opensAt ?? cycle.plantedAt);
    const end = Date.parse(event.opensAt);
    if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(serverNowMs) || end <= start) return 0;
    return Math.max(0, Math.min(100, Math.round((serverNowMs - start) / (end - start) * 100)));
  }
  return <section className={styles.timeline} data-culture-timeline data-compact={compact || undefined} aria-label="Cycle de la culture">
    <div className={styles.status}>
      <strong>{cycle.harvestedAt ? "Récolte effectuée" : getKqCultureEventLabel(cycle.stage)}</strong>
      <span>{ageDays} j de jeu depuis le semis{plantedDate && !compact ? ` · ${plantedDate}` : ""}</span>
    </div>
    <ol className={styles.steps} aria-label="Jalons de la culture">
      {cycle.events.map((event, index) => {
        const status = farmObservation && event.status === "available" ? { label: "À vérifier", icon: CalendarClock } : farmObservation && event.status === "resolved" ? { label: "Bilan enregistré", icon: Check } : farmObservation && event.status === "expired" ? { label: "Non observé", icon: Minus } : statuses[event.status];
        const Icon = status.icon;
        const current = cycle.stage === event.kind;
        const fill = segmentFill(event, index);
        const label = event.kind === "flowering" ? "Floraison" : getKqCultureEventLabel(event.kind);
        return <li key={event.id} data-status={event.status} data-current={current || undefined} data-next={next === event || undefined} aria-current={current ? "step" : undefined} aria-label={`${label} · ${status.label}`}>
          <span className={styles.node} aria-hidden="true">{event.status === "upcoming" ? index + 1 : <Icon size={13} />}</span>
          <span className={styles.track} aria-hidden="true"><span data-fill={fill} style={{ width: `${fill}%` }} /></span>
          <span className={styles.longLabel} aria-hidden="true">{label}</span>
          <span className={styles.shortLabel} aria-hidden="true">{shortLabels[event.kind]}</span>
        </li>;
      })}
    </ol>
    {next ? <div className={styles.next} data-culture-next-event>
      <Hourglass size={15} aria-hidden="true" />
      <div>
        <strong>{getKqCultureEventLabel(next.kind)} · {nextLabel}</strong>
        {(next.status !== "upcoming" || !waitingSummaryVisible) && <p>{next.status === "upcoming" ? wait ? `${farmObservation ? "Prochaine étape" : "Prochain lancer"} dans ${wait < 60_000 ? "moins d’une minute" : formatKqCultureRealDelay(wait)} (temps réel).` : "Le délai estimé est écoulé. Vérification à la prochaine actualisation."
          : closesIn > 0 ? `Il reste ${formatKqCultureRealDelay(closesIn)} (temps réel).` : "Clôture à confirmer."}</p>}
        {startsOn && endsOn && <details className={styles.details}>
          <summary>Dates en jeu</summary>
          <p>{startsOn === endsOn ? `Le ${startsOn}.` : `Du ${startsOn} au ${endsOn}.`}</p>
        </details>}
      </div>
    </div> : null}
    {expiredCount > 0 && <p className={styles.absence}>{farmObservation ? `${number.format(expiredCount)} étape${expiredCount === 1 ? "" : "s"} non observée${expiredCount === 1 ? "" : "s"} · aucun bilan rétroactif` : `${number.format(expiredCount)} rendez-vous expiré${expiredCount === 1 ? "" : "s"} · résolution de base`}</p>}
  </section>;
}
