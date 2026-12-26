import { KQ_BRITTANY_CITY_POINTS } from "../data/kq-brittany-map";
import type { KqStaffTask } from "./kanab-quest-staff-types";
import type { KqTourStep } from "./kanab-quest-tour-quote";

export type KqTourPhase = "before" | "outbound" | "appointment" | "meal" | "hotel" | "return" | "arrived" | "local";
type Point = { x: number; y: number };
export const KQ_TOUR_HOME: Point = { x: 630, y: 198 };

const additionalCentres: Record<string, readonly [longitude: number, latitude: number]> = {
  fougeres: [-1.20, 48.35], vitre: [-1.21, 48.12], redon: [-2.08, 47.65],
  pontivy: [-2.97, 48.07], morlaix: [-3.83, 48.58], dinan: [-2.04, 48.45],
  nantes: [-1.55, 47.22], angers: [-0.56, 47.47], caen: [-0.37, 49.18],
};
/** Schematic using commune centres, consistent with the IGN map projection, not navigation. */
export function kqTourMapPoint(cityId: string): Point | null {
  if (Object.hasOwn(KQ_BRITTANY_CITY_POINTS, cityId)) {
    const { x, y } = KQ_BRITTANY_CITY_POINTS[cityId];
    return { x, y };
  }
  if (!Object.hasOwn(additionalCentres, cityId)) return null;
  const [lon, lat] = additionalCentres[cityId];
  return { x: 604.3 + (lon + 1.6884) * 161.05, y: 210.8 - (lat - 48.1159) * 240.95 };
}
export function kqTourMapRoute(cityId: string) {
  const end = kqTourMapPoint(cityId);
  if (!end) return null;
  const start = KQ_TOUR_HOME;
  const bend = Math.min(37, Math.max(4, Math.abs(end.x - start.x) / 8));
  return { start, end, control: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 + bend } };
}
export function kqTourMapViewport(cityId: string) {
  const end = kqTourMapPoint(cityId);
  const minY = end && end.y < 0 ? Math.floor(end.y - 100) : 0;
  return { minY, width: Math.max(770, Math.ceil((end?.x ?? 0) + 70)),
    height: Math.max(445, Math.ceil((end?.y ?? 0) + 45)) - minY };
}
export function kqTourMapPosition(route: NonNullable<ReturnType<typeof kqTourMapRoute>>, progress: number): Point {
  const t = Math.max(0, Math.min(1, progress)), p = 1 - t;
  return { x: p * p * route.start.x + 2 * p * t * route.control.x + t * t * route.end.x,
    y: p * p * route.start.y + 2 * p * t * route.control.y + t * t * route.end.y };
}

export function groupKqTours(tasks: readonly KqStaffTask[]) {
  const byId = new Map<string, KqStaffTask[]>();
  for (const task of tasks) if (task.tour) {
    const group = byId.get(task.tour.id) ?? [];
    group.push(task); byId.set(task.tour.id, group);
  }
  return [...byId].map(([id, legs]) => ({ id, legs: legs.sort((a, b) => a.tour!.part - b.tour!.part) }))
    .sort((a, b) => Date.parse(b.legs[0].startedAt) - Date.parse(a.legs[0].startedAt) || a.id.localeCompare(b.id));
}

function stepKind(step: KqTourStep): KqTourPhase {
  // A reserved tour may already have the original step labels in its snapshot.
  if (step.kind) return step.kind;
  if (step.appointment !== undefined) return "appointment";
  if (step.label === "Trajet aller") return "outbound";
  if (step.label === "Trajet retour") return "return";
  if (step.label === "Pause repas") return "meal";
  return "local";
}

export function projectKqTourMap(legs: readonly KqStaffTask[], clock: number) {
  const first = legs[0], last = legs[legs.length - 1];
  if (!first?.tour || !last?.tour || !first.cityId || !Number.isFinite(clock)) return null;
  const doneAt = Date.parse(last.completesAt);
  if (!Number.isFinite(doneAt)) return null;
  const view = (phase: KqTourPhase, label: string, progress: number, day: number, until: string | null, appointment?: number) =>
    ({ phase, label, progress, day, until, appointment, parts: first.tour!.parts,
      cityId: first.cityId!, employeeId: first.employeeId, hotel: first.tour!.hotel, doneAt });
  for (let index = 0; index < legs.length; index++) {
    const leg = legs[index];
    if (!leg.tour) continue;
    if (clock < Date.parse(leg.startedAt)) return index === 0 && leg.tour.part === 1
      ? view("before", "Départ prévu", 0, leg.tour.part, leg.startedAt)
      : view("hotel", "Nuit à l’hôtel", 1, Math.max(1, leg.tour.part - 1), leg.startedAt);
    for (const step of leg.tour.steps) {
      const start = Date.parse(step.startedAt), end = Date.parse(step.completesAt);
      if (start > clock || end <= clock || end <= start) continue;
      const phase = stepKind(step), fraction = (clock - start) / (end - start);
      return view(phase, phase === "appointment" ? `Rendez-vous ${step.appointment}` : step.label,
        phase === "outbound" ? fraction : phase === "return" ? 1 - fraction : 1,
        leg.tour.part, step.completesAt, step.appointment);
    }
  }
  return view("arrived", last.status === "completed" ? "De retour à la ferme" : "Retour prévu à la ferme", 0, last.tour.part, null);
}

/** Frame both endpoints at a readable scale, including short local journeys.
 * The curve is schematic, not GPS: the crop never changes its geometry. */
export function kqTourMapFrame(cityId:string) {
  const route=kqTourMapRoute(cityId);
  if(!route) return {minX:0,minY:0,width:770,height:445};
  const points=[route.start,route.control,route.end];
  const minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x));
  const minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y));
  const height=Math.max(140,maxY-minY+100,(maxX-minX+100)/1.8);
  const width=height*1.8;
  return {minX:(minX+maxX-width)/2,minY:(minY+maxY-height)/2,width,height};
}
