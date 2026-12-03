import { CalendarClock, Check, Dices, Hourglass, Minus } from "lucide-react";
import { KQ_GAME_DAY_MS } from "@/lib/kanab-quest-business";
import { KQ_CULTIVATION_EVENTS, type KqCultivationEventId } from "@/lib/kanab-quest-buddie-cultivation";
import type { KqCultureCycle, KqCultureEventStatus } from "@/lib/kanab-quest-culture-cycle";
import { getKqFarmDate, KQ_MONTH_NAMES } from "@/lib/kanab-quest-farm-calendar";
import type { KqGameState } from "@/lib/kanab-quest-game";
import { KqPrintedArt, type KqPrintedArtKind } from "./KqPrintedArt";
import styles from "./KqCultureTimeline.module.css";

const art: Record<KqCultivationEventId, KqPrintedArtKind> = {
  installation: "help-plan", growth: "help-culture", flowering: "culture",
  maturation: "help-quality", harvest: "harvest",
};
const shortLabels: Record<KqCultivationEventId, string> = {
  installation: "Install.", growth: "Croiss.", flowering: "Floraison", maturation: "Matur.", harvest: "Récolte",
};
const statuses: Record<KqCultureEventStatus, { label: string; icon: typeof Dices }> = {
  upcoming: { label: "À venir", icon: CalendarClock },
  available: { label: "Disponible", icon: Dices },
  resolved: { label: "Résolu", icon: Check },
  expired: { label: "Expiré", icon: Minus },
};
const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
export function getKqCultureEventLabel(id: KqCultivationEventId) {
  return KQ_CULTIVATION_EVENTS.find(event => event.id === id)?.label ?? id;
}
export function getKqNextConfirmedCultureEvent(cycle?: KqCultureCycle) {
  return cycle?.events.find(event => event.status === "available" || event.status === "upcoming");
}
export function getKqCultureScene(state: Pick<KqGameState, "cultureCycle" | "stageIndex" | "phase">, serverNowMs: number, deferred: boolean) {
  const { cultureCycle, stageIndex, phase } = state;
  const event = cultureCycle?.events[stageIndex];
  const decisionAvailable = event?.status === "available" && phase === "prepare";
  const harvestReady = stageIndex === 4 && phase === "resolved" && (event?.status === "resolved" || event?.status === "expired");
  const resultPresent = phase === "rolled" || (phase === "resolved" && event?.status === "resolved");
  const dryingReadyTime = Date.parse(cultureCycle?.dryingReadyAt ?? "");
  const drying = stageIndex === 5 && phase === "prepare" && dryingReadyTime > serverNowMs;
  const open = !cultureCycle || (stageIndex >= 5 && !drying) || ((decisionAvailable || resultPresent) && !deferred);
  return { decisionAvailable, harvestReady, dryingReadyTime, drying, open };
}

function getSimulatedDate(value: string, origin?: string | null) {
  if (!origin || !Number.isFinite(Date.parse(origin))) return null;
  const date = getKqFarmDate(origin, Date.parse(value));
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
  if (event?.status !== "upcoming") return null;
  const opens = Date.parse(event.opensAt);
  if (!Number.isFinite(opens)) return null;
  const wait = opens - (serverNowMs ?? Number.NaN);
  const checking = wait <= 0;
  return {
    opensAt: event.opensAt,
    date: realOpeningDate.format(opens),
    checking,
    delay: wait > 0 ? wait < 60_000 ? "moins d’une minute" : formatKqCultureRealDelay(wait) : null,
    stage: getKqCultureEventLabel(event.kind),
  };
}

export function KqCultureTimeline({ cycle, serverNowMs, businessStartedAt, compact = false }: {
  cycle: KqCultureCycle;
  serverNowMs: number;
  businessStartedAt?: string | null;
  compact?: boolean;
}) {
  const next = getKqNextConfirmedCultureEvent(cycle);
  const ageDays = Math.floor(Math.max(0, serverNowMs - Date.parse(cycle.plantedAt)) / KQ_GAME_DAY_MS);
  const expiredCount = cycle.events.filter(event => event.status === "expired").length;
  const plantedDate = getSimulatedDate(cycle.plantedAt, businessStartedAt);
  const wait = next ? Math.max(0, Date.parse(next.opensAt) - serverNowMs) : 0;
  const closesIn = next ? Date.parse(next.closesAt) - serverNowMs : 0;
  const nextLabel = next?.status === "available" ? "dés disponibles" : wait === 0 ? "ouverture à confirmer"
    : wait < KQ_GAME_DAY_MS ? "dans moins d’un jour de jeu" : `dans ${Math.ceil(wait / KQ_GAME_DAY_MS)} j de jeu`;
  return <section className={styles.timeline} data-culture-timeline data-compact={compact || undefined} aria-label="Cycle de la culture">
    <div className={styles.status}>
      <strong>{cycle.harvestedAt ? "Récolte effectuée" : getKqCultureEventLabel(cycle.stage)}</strong>
      <span>{ageDays} j depuis le semis{plantedDate && !compact ? ` · ${plantedDate}` : ""}</span>
    </div>
    <ol className={styles.steps} aria-label="Jalons de la culture">
      {cycle.events.map(event => {
        const status = statuses[event.status];
        const Icon = status.icon;
        const current = cycle.stage === event.kind;
        const label = event.kind === "flowering" ? "Floraison" : getKqCultureEventLabel(event.kind);
        return <li key={event.id} data-status={event.status} data-current={current || undefined} aria-current={current ? "step" : undefined} aria-label={`${label} · ${status.label}`}>
          <KqPrintedArt kind={art[event.kind]} className={styles.icon} sizes={compact ? "24px" : "40px"} />
          <span className={styles.longLabel} aria-hidden="true">{label}</span>
          <span className={styles.shortLabel} aria-hidden="true">{shortLabels[event.kind]}</span>
          <span className={styles.eventStatus} aria-hidden="true"><Icon size={14} /><span className={styles.longLabel}>{status.label}</span><span className={styles.shortLabel}>{event.status === "available" ? "Dispo" : status.label}</span></span>
        </li>;
      })}
    </ol>
    {next ? <details className={styles.details}>
      <summary><Hourglass size={15} aria-hidden="true" />{getKqCultureEventLabel(next.kind)} · {nextLabel}</summary>
      <p>{next.status === "upcoming" ? wait ? `Ouverture prévue dans ${formatKqCultureRealDelay(wait)} (temps réel).` : "Le délai estimé est écoulé. Vérification à la prochaine actualisation."
        : closesIn > 0 ? `Il reste ${formatKqCultureRealDelay(closesIn)} (temps réel).` : "Clôture à confirmer."}</p>
      {getSimulatedDate(next.opensAt, businessStartedAt) && <p>Fenêtre du {getSimulatedDate(next.opensAt, businessStartedAt)} au {getSimulatedDate(next.closesAt, businessStartedAt)}.</p>}
    </details> : null}
    {expiredCount > 0 && <p className={styles.absence}>{number.format(expiredCount)} rendez-vous expiré{expiredCount === 1 ? "" : "s"} · résolution de base</p>}
  </section>;
}
