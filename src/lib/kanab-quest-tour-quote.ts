import { KQ_STAFF_CITIES } from "./kanab-quest-prospecting";

/** Game balance values, based on the private trial, not live itineraries or tariffs. */
const routes: Record<string, readonly [roundTripKm: number, oneWayMinutes: number]> = {
  rennes: [28, 30], fougeres: [64, 45], vitre: [70, 45], "saint-malo": [134, 60],
  dinan: [118, 60], redon: [144, 75], "saint-brieuc": [214, 90], pontivy: [246, 105],
  vannes: [230, 105], lorient: [302, 120], lannion: [332, 135], quimper: [440, 165],
  morlaix: [380, 150], brest: [486, 180], nantes: [230, 105], angers: [320, 150], caen: [410, 195],
};

export const KQ_TOUR_HOTELS = {
  budget: { label: "Économique", cents: 4500, points: 0 },
  comfort: { label: "Confort", cents: 6500, points: 5 },
  premium: { label: "Haut de gamme", cents: 9500, points: 8 },
} as const;
export type KqTourHotel = keyof typeof KQ_TOUR_HOTELS;
export const KQ_TOUR_RULES = {
  kilometerCents: 22, lunchCents: 1200, dinnerCents: 1800,
  dayMinutes: 480, mealThresholdMinutes: 240, lunchBreakMinutes: 30,
  appointmentMinutes: 120, localDriveMinutes: 15, localDriveKm: 4, maxChance: 90,
} as const;

export type KqTourStep = { label: string; minutes: number; appointment?: number; kind?: "outbound" | "return" | "meal" | "appointment" };
/** Display and reserve the meal at the same point in the itinerary. */
export function kqTourStepsWithBreak(steps: readonly KqTourStep[], breakMinutes: number) {
  const timeline = [...steps];
  if (!breakMinutes) return timeline;
  let elapsed = 0;
  let distance = Infinity;
  let after = 0;
  for (let index = 0; index < timeline.length - 1; index++) {
    elapsed += timeline[index].minutes;
    if (Math.abs(elapsed - 210) < distance) {
      distance = Math.abs(elapsed - 210);
      after = index + 1;
    }
  }
  timeline.splice(after || 1, 0, { label: "Pause repas", kind: "meal", minutes: breakMinutes });
  return timeline;
}

const lunchBreak = (minutes: number) => minutes >= KQ_TOUR_RULES.mealThresholdMinutes ? KQ_TOUR_RULES.lunchBreakMinutes : 0;

export function quoteKqTour(input: { cityId: string; hotel: KqTourHotel; appointments: number; budgetCents: number; baseChance: number; worker?: "player" | "staff" }) {
  const { cityId, hotel, appointments, budgetCents, baseChance } = input;
  const city = KQ_STAFF_CITIES.find(row => row.id === cityId);
  if (!city || !Object.hasOwn(routes, cityId) || !Object.hasOwn(KQ_TOUR_HOTELS, hotel)
    || !Number.isInteger(appointments) || appointments < 1 || appointments > 3
    || !Number.isSafeInteger(budgetCents) || budgetCents < 0
    || !Number.isInteger(baseChance) || baseChance < 0 || baseChance > KQ_TOUR_RULES.maxChance) {
    throw new RangeError("Réglage de tournée invalide.");
  }
  const r = KQ_TOUR_RULES, dayMinutes = input.worker === "staff" ? 420 : r.dayMinutes, [roundTripKm, oneWayMinutes] = routes[cityId];
  const steps: KqTourStep[] = [{ label: "Trajet aller", kind: "outbound", minutes: oneWayMinutes }];
  for (let appointment = 1; appointment <= appointments; appointment++) {
    // Keep the transfer with its destination, even when the meeting moves to tomorrow.
    const arrivalMinutes = appointment > 1 ? r.localDriveMinutes : 0;
    steps.push({ label: `Rendez-vous ${appointment}${arrivalMinutes ? " avec déplacement local" : ""}`, kind: "appointment", minutes: r.appointmentMinutes + arrivalMinutes, appointment });
  }
  steps.push({ label: "Trajet retour", kind: "return", minutes: oneWayMinutes });
  const days: { minutes: number; steps: KqTourStep[] }[] = [{ minutes: 0, steps: [] }];
  for (const step of steps) {
    let day = days[days.length - 1];
    const combined = day.minutes + step.minutes;
    if (combined + lunchBreak(combined) > dayMinutes) {
      day = { minutes: 0, steps: [] };
      days.push(day);
    }
    day.minutes += step.minutes;
    day.steps.push(step);
  }
  const nights = days.length - 1;
  const km = roundTripKm + r.localDriveKm * (appointments - 1);
  const transportCents = km * r.kilometerCents;
  const mealCents = days.filter(day => lunchBreak(day.minutes) > 0).length * r.lunchCents + nights * r.dinnerCents;
  const hotelCents = nights * KQ_TOUR_HOTELS[hotel].cents;
  const totalCents = transportCents + mealCents + hotelCents;
  const schedule = days.map((day, index) => {
    const breakMinutes = lunchBreak(day.minutes);
    return {
      minutes: day.minutes + breakMinutes, breakMinutes, steps: day.steps,
      appointments: day.steps.flatMap(step => step.appointment === undefined ? [] : [{
        number: step.appointment,
        chance: Math.min(r.maxChance, baseChance + (index > 0 ? KQ_TOUR_HOTELS[hotel].points : 0)),
      }]),
    };
  });
  return { city, hotel: nights ? hotel : null, nights, km, driveMinutes: oneWayMinutes * 2 + r.localDriveMinutes * (appointments - 1),
    schedule, transportCents, mealCents, hotelCents, totalCents, missingCents: Math.max(0, totalCents - budgetCents) };
}

/** Controlled draws for the quote/validation sandbox. Does not alter a game account. */
export function simulateKqTourAppointments(quote: ReturnType<typeof quoteKqTour>, rolls: readonly number[]) {
  const visits = quote.schedule.flatMap(day => day.appointments);
  if (quote.missingCents || rolls.length !== visits.length || rolls.some(roll => !Number.isFinite(roll) || roll < 0 || roll >= 100)) {
    throw new RangeError("Simulation de tournée invalide.");
  }
  return visits.map((visit, index) => ({ ...visit, success: rolls[index] < visit.chance }));
}
