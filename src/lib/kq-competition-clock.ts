const paris = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });
function parts(date: Date) {
  const values = Object.fromEntries(paris.formatToParts(date).map(p => [p.type, Number(p.value)]));
  return values as Record<"year" | "month" | "day" | "hour", number>;
}

export function competitionClosesAt(dayKey: string) {
  const local = Date.parse(dayKey + "T00:00:00Z");
  const summer = new Date(local + 19 * 3600000);
  return (parts(summer).hour === 21 ? summer : new Date(local + 20 * 3600000)).toISOString();
}

export function competitionClock(at = new Date()) {
  const { year, month, day, hour } = parts(at);
  const local = Date.UTC(year, month - 1, day + (hour >= 21 ? 1 : 0));
  const dayKey = new Date(local).toISOString().slice(0, 10);
  // Paris is UTC+1 or UTC+2 at 21:00, even on the two days clocks change.
  const closesAt = competitionClosesAt(dayKey);
  const rankingFrom = new Date(local - 6 * 86400000).toISOString().slice(0, 10);
  return { day: dayKey, closesAt, rankingFrom };
}
