// Display only: no commercial or game-clock rules are changed.
type Period = { serverNow: string; startsAt: string; endsAt: string };
type Timing = { state: "unknown"; label: string } | { state: "active" | "expired"; label: string; deadline: string; current: number };
const paris = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
export function getDemandTiming(period: Period, now?: number): Timing {
  const starts = Date.parse(period.startsAt), ends = Date.parse(period.endsAt), server = Date.parse(period.serverNow);
  const current = Math.max(server, Number.isFinite(now) ? now! : server);
  if (![starts, ends, server, current].every(Number.isFinite) || ends <= starts || current < starts) return { state: "unknown", label: "Échéance à confirmer" };
  const deadline = paris.format(ends);
  if (current >= ends) return { state: "expired", label: "Période terminée", deadline, current };
  const minutes = Math.ceil((ends - current) / 60000);
  const hours = Math.floor(minutes / 60);
  return { state: "active", label: hours ? `${hours} h${minutes % 60 ? ` ${minutes % 60} min` : ""} restantes` : `${minutes} min restantes`, deadline, current };
}
