import { describe, expect, it } from "vitest";
import type { KqStaffTask } from "./kanab-quest-staff-types";
import { getKqTourReturn } from "./kanab-quest-tour-return";

const now = "2026-12-05T12:00:00Z";
const first: KqStaffTask = {
  id: "leg-1", employeeId: "player", kind: "sales", skill: "sales", cityId: "rennes", hours: 2,
  startedAt: "2026-12-05T08:00:00Z", completesAt: "2026-12-05T09:00:00Z", day: 1,
  status: "completed", trainingCostCents: 0, skillLevel: 1,
  tour: { id: "tour-1", part: 1, parts: 2, hotel: "budget", steps: [], appointments: [] },
  result: { version: 1, salesAttempts: 2, partnersGained: 1 },
};
const last: KqStaffTask = {
  ...first, id: "leg-2", completesAt: "2026-12-05T11:00:00Z",
  tour: { ...first.tour!, part: 2 }, result: { version: 1, salesAttempts: 0, partnersGained: 0 },
};
const get = (tasks: KqStaffTask[], serverNow = now) => getKqTourReturn({ serverNow, state: { tasks, employees: [] } });
describe("tour return in the village", () => {
  it("uses the settled whole tour, including a return-only day", () => {
    expect(get([last, first])).toEqual({ id: "tour-1", at: Date.parse(last.completesAt),
      title: "Te voilà de retour · Rennes", description: "1 nouveau contact · 2 rendez-vous" });
  });
  it("never promises a contact from a missing result, timer or partial itinerary", () => {
    expect(get([first])).toBeNull();
    expect(get([first, { ...last, status: "running" }])).toBeNull();
    expect(get([first, { ...last, result: undefined }])).toBeNull();
    expect(get([first, last], "2026-12-05T10:59:59Z")).toBeNull();
    expect(get([first, { ...last, tour: { ...last.tour!, part: 1 } }])).toBeNull();
    expect(get([])).toBeNull();
  });
  it("shows a real zero-contact outcome without fabricating a contract", () => {
    expect(get([{ ...first, result: { ...first.result!, partnersGained: 0 } }, last])?.description)
      .toBe("Aucun nouveau contact · 2 rendez-vous");
  });
  it("shows only the latest recent receipt and ignores legacy tasks", () => {
    const older = { ...first, id: "older", completesAt: "2026-12-04T11:00:00Z", tour: { ...first.tour!, id: "old", parts: 1 } };
    expect(get([older, first, last])?.id).toBe("tour-1");
    expect(get([first, last], "2026-12-13T12:00:00Z")).toBeNull();
    expect(get([{ ...first, tour: undefined }])).toBeNull();
  });
});
