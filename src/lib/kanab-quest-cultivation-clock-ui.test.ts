import { describe, expect, it } from "vitest";
import { getKqBuddieCultivationProfile, getKqCultivationClock, getKqCultivationSelection } from "./kanab-quest-buddie-cultivation";
import { getKqFarmDate } from "./kanab-quest-farm-calendar";
import { accelerateKqCultureCycle, createKqCultureCycle } from "./kanab-quest-culture-cycle";

const hour = 3_600_000;
const origin = "2026-12-18T00:00:00.000Z";
const start = Date.parse(origin);
const now = start + 296 * hour;
const profile = getKqBuddieCultivationProfile("HH2026-002", 2);

describe("Calendrier et durée affichée au semis", () => {
  it.each([
    { title: "sauvegarde historique", offset: null, day: 75, realHours: 384 },
    { title: "accélération déjà active", offset: -296, day: 223, realHours: 128 },
    { title: "accélération pendant la partie", offset: -80, day: 115, realHours: 128 },
    { title: "semis au changement de vitesse", offset: 0, day: 75, realHours: 128 },
    { title: "accélération douze heures après le semis", offset: 12, day: 75, realHours: 136 },
    { title: "accélération après la récolte", offset: 400, day: 75, realHours: 384 },
  ])("$title", ({ offset, day, realHours }) => {
    const cutoverAt = offset === null ? null : new Date(now + offset * hour).toISOString();
    const clock = getKqCultivationClock(now, cutoverAt)!;
    const date = getKqFarmDate(origin, clock.nowMs, clock.cutoverMs);
    expect(date.day).toBe(day);
    const selection = getKqCultivationSelection(profile, { mode: "indoor", plantedOn: date.isoDate, clock });
    expect(selection.durationDays).toBe(96);
    expect(selection.realHours).toBe(realHours);
    const cycle = createKqCultureCycle({
      profile, businessStartedAt: origin, plantedAt: now, mode: "indoor", controlledLighting: true,
      accelerated: offset !== null && offset <= 0, worldCutoverMs: clock.cutoverMs,
    });
    const updated = offset !== null && offset > 0 ? accelerateKqCultureCycle(cycle, now + offset * hour) : cycle;
    const harvest = Date.parse(updated.events.find(item => item.kind === "harvest")!.opensAt);
    expect(harvest).toBe(now + selection.realHours * hour);
    expect(getKqFarmDate(origin, harvest, clock.cutoverMs).day).toBe(day + selection.durationDays);
  });

  it("ignore une horloge illisible et préserve le profil de référence sans date serveur", () => {
    expect(getKqCultivationClock(now, "date invalide")).toBeUndefined();
    expect(getKqCultivationClock(Number.NaN, origin)).toBeUndefined();
    expect(getKqCultivationSelection(profile, { mode: "indoor", plantedOn: "2024-01-01" }).realHours).toBe(384);
  });
});
