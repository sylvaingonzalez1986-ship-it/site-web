import { describe, expect, it } from "vitest";
import { getKqTourBudgetAlternative, limitKqTourEnvelope, type KqTourSelection } from "./kanab-quest-tour-budget";
import { kqTourStepsWithBreak, quoteKqTour } from "./kanab-quest-tour-quote";

const caen = { cityId: "caen", appointments: 3, hotel: "comfort" } satisfies KqTourSelection;
const preview = (settings: KqTourSelection) => quoteKqTour({ ...settings, budgetCents: 25_000, baseChance: 40 });

describe("Tour envelope", () => {
  it("limits the useful envelope by funds without rounding the exact wallet", () => {
    expect(limitKqTourEnvelope(3_095, 8_000)).toEqual({ maxCents: 3_095, envelopeCents: 3_095 });
    expect(limitKqTourEnvelope(99_000, null)).toEqual({ maxCents: 50_000, envelopeCents: 25_000 });
    expect(limitKqTourEnvelope(0, 0)).toEqual({ maxCents: 0, envelopeCents: 0 });
  });
  it("prefers preserving the meetings with a less expensive hotel", () => {
    const quote = preview(caen);
    expect(quote.totalCents).toBe(19_896);
    const alt = getKqTourBudgetAlternative(caen, quote, 18_000, preview);
    expect(alt?.selection).toEqual({ ...caen, hotel: "budget" });
    expect(alt?.quote.totalCents).toBe(17_896);
    expect(alt?.reason).toBe("hotel");
    expect(getKqTourBudgetAlternative(caen, quote, quote.totalCents, preview)).toBeNull();
  });
  it("skips a plan that is blocked by availability and never invents an affordable trip", () => {
    const quote = preview(caen);
    const alternate = getKqTourBudgetAlternative(caen, quote, 4_000, settings => settings.cityId === "rennes" ? preview(settings) : null);
    expect(alternate?.selection.cityId).toBe("rennes");
    expect(alternate?.quote.totalCents).toBeLessThanOrEqual(4_000);
    expect(getKqTourBudgetAlternative(caen, quote, 1, preview)).toBeNull();
  });
  it("reduces the number of meetings before changing the city", () => {
    const rennes = { cityId: "rennes", appointments: 2, hotel: "budget" } satisfies KqTourSelection;
    const alternate = getKqTourBudgetAlternative(rennes, preview(rennes), 700, preview);
    expect(alternate?.selection).toEqual({ ...rennes, appointments: 1 });
    expect(alternate?.quote.totalCents).toBe(616);
  });
  it("reflects the player's and staff member's different day lengths under the same envelope", () => {
    const input = { cityId: "rennes", appointments: 3, hotel: "budget", budgetCents: 2_000, baseChance: 28 } as const;
    expect(quoteKqTour(input)).toMatchObject({ totalCents: 1_992, nights: 0, missingCents: 0 });
    expect(quoteKqTour({ ...input, worker: "staff" })).toMatchObject({ totalCents: 8_292, nights: 1, missingCents: 6_292 });
    expect(quoteKqTour({ ...input, worker: "staff", appointments: 2 })).toMatchObject({ totalCents: 1_904, nights: 0, missingCents: 0 });
  });
  it("charges both nights for a staff tour while only the second day has boosted meetings", () => {
    const input = { ...caen, budgetCents: 30_000, baseChance: 40, worker: "staff" } as const;
    expect(quoteKqTour({ ...input, hotel: "budget" }).totalCents).toBe(24_196);
    const quote = quoteKqTour(input);
    expect(quote).toMatchObject({ totalCents: 28_196, hotelCents: 13_000, nights: 2 });
    expect(quote.schedule.map(day => day.appointments.map(appointment => appointment.chance))).toEqual([[40],[45,45],[]]);
    expect(quote.schedule[2].steps.map(step => step.kind)).toEqual(["return"]);
  });
  it("shows Rennes's meal inline, not after the return, with all minutes represented", () => {
    const q = preview({ cityId: "rennes", appointments: 2, hotel: "budget" });
    const [day] = q.schedule;
    expect(q.totalCents).toBe(1_904);
    const steps = kqTourStepsWithBreak(day.steps, day.breakMinutes);
    expect(steps.map(step => step.kind)).toEqual(["outbound", "appointment", "meal", "appointment", "return"]);
    expect(steps.reduce((total, step) => total + step.minutes, 0)).toBe(345);
  });
});
