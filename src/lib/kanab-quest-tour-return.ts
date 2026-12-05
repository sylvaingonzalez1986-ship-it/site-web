import { KQ_STAFF_CITIES } from "./kanab-quest-prospecting";
import { groupKqTours } from "./kanab-quest-tour-map";
import type { KqStaffSnapshot } from "./kanab-quest-staff-types";

const RECENT_RETURN_MS = 7 * 24 * 60 * 60 * 1000;

type TourSnapshot = Pick<KqStaffSnapshot, "serverNow"> & {
  state: Pick<KqStaffSnapshot["state"], "tasks" | "employees">;
};

export function getKqTourReturn(snapshot: TourSnapshot) {
  const now = Date.parse(snapshot.serverNow);
  if (!Number.isFinite(now)) return null;
  let latest: { id: string; at: number; title: string; description: string } | null = null;
  for (const { id, legs } of groupKqTours(snapshot.state.tasks)) {
    const first = legs[0], last = legs.at(-1), totalParts = first.tour!.parts;
    // A settled appointment is not a return: every leg, including a return-only
    // day after a night away, must be present in the authoritative receipt.
    if (!last || first.kind !== "sales" || legs.length !== totalParts || legs.some((leg, index) =>
      leg.kind !== "sales" || leg.tour!.part !== index + 1 || leg.tour!.parts !== totalParts ||
      leg.employeeId !== first.employeeId || leg.cityId !== first.cityId || leg.status !== "completed" ||
      !Number.isSafeInteger(leg.result?.salesAttempts) || !Number.isSafeInteger(leg.result?.partnersGained) ||
      leg.result!.salesAttempts! < 0 || leg.result!.partnersGained! < 0 ||
      leg.result!.partnersGained! > leg.result!.salesAttempts!
    )) continue;
    const at = Date.parse(last.completesAt);
    if (!Number.isFinite(at) || at > now || now - at > RECENT_RETURN_MS || (latest && at <= latest.at)) continue;
    const city = KQ_STAFF_CITIES.find(row => row.id === first.cityId);
    if (!city) continue;
    const person = snapshot.state.employees.find(row => row.id === first.employeeId);
    const attempts = legs.reduce((sum, leg) => sum + leg.result!.salesAttempts!, 0);
    const contacts = legs.reduce((sum, leg) => sum + leg.result!.partnersGained!, 0);
    if (!attempts) continue;
    const title = first.employeeId === "player" ? `Te voilà de retour · ${city.name}` :
      person ? `${person.name} est de retour · ${city.name}` : `Tournée terminée · ${city.name}`;
    const result = contacts === 0 ? "Aucun nouveau contact" : contacts === 1 ? "1 nouveau contact" : `${contacts} nouveaux contacts`;
    latest = { id, at, title, description: `${result} · ${attempts} rendez-vous` };
  }
  return latest;
}
