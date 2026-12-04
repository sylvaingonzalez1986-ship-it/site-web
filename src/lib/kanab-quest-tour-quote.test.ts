import { describe, expect, it } from "vitest";
import { KQ_STAFF_CITIES } from "./kanab-quest-prospecting";
import { KQ_TOUR_HOTELS, KQ_TOUR_RULES, quoteKqTour, simulateKqTourAppointments, type KqTourHotel } from "./kanab-quest-tour-quote";

const quote = (hotel: KqTourHotel = "budget", overrides: Partial<Parameters<typeof quoteKqTour>[0]> = {}) =>
  quoteKqTour({ cityId: "caen", appointments: 3, baseChance: 40, budgetCents: 30_000, hotel, ...overrides });
const chances = (tour: ReturnType<typeof quoteKqTour>) => tour.schedule.map(day => day.appointments.map(visit => visit.chance));

describe("devis de tournée", () => {
  it("distingue la journée locale et le séjour, avec des montants en centimes", () => {
    const local = quote("premium", { cityId: "rennes", appointments: 1 });
    expect(local).toMatchObject({ km: 28, driveMinutes: 60, nights: 0, hotel: null, totalCents: 616, mealCents: 0 });
    expect(chances(local)).toEqual([[40]]);
    const distant = quote();
    expect(distant).toMatchObject({ km: 418, driveMinutes: 420, nights: 1, totalCents: 17_896, transportCents: 9196, mealCents: 4200, hotelCents: 4500 });
    expect(distant.schedule.map(day => day.minutes)).toEqual([480, 360]);
  });

  it("améliore seulement les rendez-vous après la nuit, avec le même tirage", () => {
    const budget = quote(), confort = quote("comfort"), premium = quote("premium");
    expect([budget.totalCents, confort.totalCents, premium.totalCents]).toEqual([17_896, 19_896, 22_896]);
    expect(chances(budget)).toEqual([[40, 40], [40]]);
    expect(chances(confort)).toEqual([[40, 40], [45]]);
    expect(chances(premium)).toEqual([[40, 40], [48]]);
    const results = [budget, confort, premium].map(choice => simulateKqTourAppointments(choice, [43, 40, 46]).map(visit => visit.success));
    expect(results).toEqual([[false, false, false], [false, false, false], [false, false, true]]);
    expect(simulateKqTourAppointments(premium, [98, 97, 99]).every(visit => !visit.success)).toBe(true);
    expect(chances(quote("premium", { baseChance: 88 }))).toEqual([[88, 88], [90]]);
  });

  it("n'invente aucun bonus si la nuit précède uniquement le trajet de retour", () => {
    const returnOnly = quote("premium", { appointments: 1 });
    expect(returnOnly.nights).toBe(1);
    expect(chances(returnOnly)).toEqual([[40], []]);
  });

  it("distingue budget exactement suffisant et devis non finançable", () => {
    const affordable = quote("budget", { budgetCents: 17_896 });
    expect(affordable.missingCents).toBe(0);
    const blocked = quote("premium", { budgetCents: 17_896 });
    expect(blocked.missingCents).toBe(5000);
    expect(() => simulateKqTourAppointments(blocked, [0, 0, 0])).toThrow();
    expect(() => simulateKqTourAppointments(affordable, [0, -1, 0])).toThrow();
    expect(() => quote("budget", { cityId: "__proto__" })).toThrow();
    expect(() => quote("budget", { appointments: 0 })).toThrow();
  });

  it.each(KQ_STAFF_CITIES)("planifie $name sans dépasser la durée d'une journée ni facturer d'hôtel inutile", city => {
    for (const appointments of [1, 2, 3]) for (const hotel of Object.keys(KQ_TOUR_HOTELS) as KqTourHotel[]) {
      const tour = quote(hotel, { cityId: city.id, appointments });
      expect(tour.schedule.length).toBeLessThanOrEqual(2);
      expect(tour.schedule.every(day => day.minutes <= KQ_TOUR_RULES.dayMinutes)).toBe(true);
      expect(tour.schedule.flatMap(day => day.appointments).map(visit => visit.number)).toEqual(Array.from({ length: appointments }, (_, i) => i + 1));
      expect(tour.hotelCents).toBe(tour.nights * KQ_TOUR_HOTELS[hotel].cents);
      expect(tour.schedule[0].appointments.every(visit => visit.chance === 40)).toBe(true);
    }
  });
});
