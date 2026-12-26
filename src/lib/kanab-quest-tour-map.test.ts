import { describe, expect, it } from "vitest";
import { applyKqStaffCommand, advanceKqStaff, type KqStaffRawSnapshot } from "./kanab-quest-staff";
import { KQ_STAFF_CITIES } from "./kanab-quest-prospecting";
import { groupKqTours, kqTourMapPosition, kqTourMapRoute, kqTourMapViewport, kqTourMapFrame, projectKqTourMap } from "./kanab-quest-tour-map";

const start = "2026-12-01T08:00:00.000Z";
function reserved() {
  const snapshot: KqStaffRawSnapshot = { state: null, revision: 0, serverNow: start, cashCents: 50000, context: {
    businessStartedAt: start, reputation: 1850, instagramFollowers: 0, shopPartners: 0,
    activeRuns: [], processingBatches: [], supplierInvoices: [], tourBookingVersion: 1, staffBenefitsVersion: 1,
  } };
  const booking = applyKqStaffCommand(snapshot, { action: "book-tour", employeeId: null, hotel: "comfort", cityId: "caen", appointments: 3, expectedDay: 1, expectedCostCents: 19896 }, "tour-test");
  const route = groupKqTours(booking.state.tasks)[0];
  return { snapshot: { ...snapshot, state: booking.state }, route };
}
const at = (stamp: string) => Date.parse(stamp);
const midpoint = (step: { startedAt: string; completesAt: string }) => (at(step.startedAt) + at(step.completesAt)) / 2;

describe("suivi cartographique des tournées", () => {
  it("suit le trajet, le premier rendez-vous, l’hôtel, le dernier rendez-vous et le retour", () => {
    const { route } = reserved();
    const [day1, day2] = route.legs;
    const steps1 = day1.tour!.steps, steps2 = day2.tour!.steps;
    expect(projectKqTourMap(route.legs, at(day1.startedAt) - 1)).toMatchObject({ phase: "before", progress: 0 });
    expect(projectKqTourMap(route.legs, midpoint(steps1[0]))).toMatchObject({ phase: "outbound", progress: .5, day: 1 });
    expect(projectKqTourMap(route.legs, midpoint(steps1.find(step => step.appointment === 1)!))).toMatchObject({ phase: "appointment", appointment: 1, progress: 1 });
    expect(projectKqTourMap(route.legs, midpoint(steps1.find(step => step.kind === "meal")!))).toMatchObject({ phase: "meal", progress: 1 });
    expect(projectKqTourMap(route.legs, at(day1.completesAt))).toMatchObject({ phase: "hotel", hotel: "comfort", day: 1, until: day2.startedAt, progress: 1 });
    expect(projectKqTourMap(route.legs, at(day2.startedAt))).toMatchObject({ phase: "appointment", appointment: 3, day: 2, progress: 1 });
    expect(projectKqTourMap(route.legs, midpoint(steps2.at(-1)!))).toMatchObject({ phase: "return", progress: .5 });
    expect(projectKqTourMap(route.legs, at(day2.completesAt))).toMatchObject({ phase: "arrived", progress: 0, label: "Retour prévu à la ferme" });
  });

  it("actualise une sauvegarde relue sans modifier la tournée ni recréer un départ", () => {
    const { snapshot, route } = reserved();
    const [first, last] = route.legs;
    const duringNight = { ...snapshot, serverNow: first.completesAt };
    const stored = JSON.parse(JSON.stringify(advanceKqStaff(duringNight).state));
    const clock = at(duringNight.serverNow), reread = groupKqTours(stored.tasks)[0];
    expect(projectKqTourMap(reread.legs, clock)).toEqual(projectKqTourMap(route.legs, clock));
    const returning = midpoint(last.tour!.steps.at(-1)!);
    expect(projectKqTourMap(reread.legs, returning)).toEqual(projectKqTourMap(route.legs, returning));
    expect(reread.legs.length).toBe(2);
    const settled = advanceKqStaff({ ...snapshot, state: stored, serverNow: last.completesAt });
    expect(projectKqTourMap(groupKqTours(settled.state.tasks)[0].legs, at(last.completesAt))?.label).toBe("De retour à la ferme");
  });

  it("retrouve les phases des anciennes étapes même sans leur type explicite", () => {
    const { route } = reserved();
    for (const leg of route.legs) for (const step of leg.tour!.steps) delete step.kind;
    expect(projectKqTourMap(route.legs, midpoint(route.legs[0].tour!.steps[0]))?.phase).toBe("outbound");
    expect(projectKqTourMap(route.legs, midpoint(route.legs[1].tour!.steps.at(-1)!))?.phase).toBe("return");
  });

  it("distingue deux voyageurs et garde toutes les destinations dans la carte", () => {
    const { route } = reserved();
    const other = structuredClone(route.legs[0]);
    other.tour!.id = "autre"; other.cityId = "rennes"; other.employeeId = "staff";
    const groups = groupKqTours([route.legs[1], other, route.legs[0]]);
    expect(groups.find(group => group.id === "autre")?.legs).toHaveLength(1);
    expect(groups.find(group => group.id === route.id)?.legs.map(leg => leg.day)).toEqual([1, 2]);
    for (const city of KQ_STAFF_CITIES) {
      const curve = kqTourMapRoute(city.id)!;
      expect(kqTourMapPosition(curve, -1)).toEqual(curve.start);
      expect(kqTourMapPosition(curve, 2)).toEqual(curve.end);
      const frame = kqTourMapViewport(city.id);
      expect(curve.end.x).toBeLessThan(frame.width);
      expect(curve.end.y).toBeGreaterThan(frame.minY);
      expect(curve.end.y).toBeLessThan(frame.minY + frame.height);
      const crop=kqTourMapFrame(city.id);
      for(const point of [curve.start,curve.control,curve.end]){expect(point.x).toBeGreaterThan(crop.minX);expect(point.x).toBeLessThan(crop.minX+crop.width);expect(point.y).toBeGreaterThan(crop.minY);expect(point.y).toBeLessThan(crop.minY+crop.height);}
    }
    expect(kqTourMapRoute("inconnue")).toBeNull();
  });
});
