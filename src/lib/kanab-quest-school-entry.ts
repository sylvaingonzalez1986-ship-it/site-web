import type { KqTournamentEvent } from "./kanab-quest-school-tournament";

type Entry = { kind: "open" | "checking" } | { kind: "closed"; opensAt: string | null };

export function getKqTournamentEntryState(event: KqTournamentEvent | undefined, serverNow: number): Entry {
  if (!event || !Number.isFinite(serverNow)) return { kind: "checking" };
  if (event.isOpen) return { kind: serverNow < Date.parse(event.closesAt) ? "open" : "checking" };
  const next = Date.parse(event.nextOpensAt);
  if (Number.isFinite(next) && next <= serverNow) return { kind: "checking" };
  return { kind: "closed", opensAt: Number.isFinite(next) ? event.nextOpensAt : null };
}

const opening = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris",
});
export const formatKqTournamentOpening = (value: string) => opening.format(Date.parse(value));
