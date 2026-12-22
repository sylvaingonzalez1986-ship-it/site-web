import { describe, expect, it } from "vitest";
import { KQ_GAME_DAY_MS } from "@/lib/kanab-quest-business";
import { getVillageCalendar, getVillageCalendarPreview, getVillageNextMinuteAt } from "./village-calendar";

const startedAt = "2026-10-10T12:00:00.000Z";
const origin = Date.parse(startedAt);

describe("village calendar", () => {
  it("uses the saved origin and rolls over at four hours and real month boundaries", () => {
    expect(getVillageCalendar(startedAt, origin - 1)).toMatchObject({ day: 1, month: 1, dayOfMonth: 1, minuteOfDay: 0, progress: 0 });
    expect(getVillageCalendar(startedAt, origin + 30 * KQ_GAME_DAY_MS - 1)).toMatchObject({ day: 30, month: 1, dayOfMonth: 30, minuteOfDay: 1439 });
    expect(getVillageCalendar(startedAt, origin + 31 * KQ_GAME_DAY_MS)).toMatchObject({ day: 32, month: 2, dayOfMonth: 1, minuteOfDay: 0, progress: 0 });
    expect(getVillageCalendar(startedAt, origin + 59 * KQ_GAME_DAY_MS)).toMatchObject({ year: 2024, month: 2, dayOfMonth: 29 });
    expect(getVillageCalendar(startedAt, origin + 366 * KQ_GAME_DAY_MS)).toMatchObject({ year: 2025, month: 1, dayOfMonth: 1 });
    expect(getVillageCalendar(startedAt, origin + 425 * KQ_GAME_DAY_MS)).toMatchObject({ year: 2025, month: 3, dayOfMonth: 1 });
    expect(getVillageCalendar(startedAt, origin + 731 * KQ_GAME_DAY_MS)).toMatchObject({ year: 2026, month: 1, dayOfMonth: 1 });
  });

  it.each([[0, "winter"], [60, "spring"], [152, "summer"], [244, "autumn"], [335, "winter"], [366, "winter"]])("uses elapsed day %i for %s", (elapsed, season) => {
    expect(getVillageCalendar(startedAt, origin + elapsed * KQ_GAME_DAY_MS)?.season).toBe(season);
  });

  it.each([[0, "night"], [299, "night"], [300, "dawn"], [479, "dawn"], [480, "day"], [1079, "day"], [1080, "dusk"], [1259, "dusk"], [1260, "night"], [1439, "night"]])("uses minute %i for %s", (minute, phase) => {
    const current = getVillageCalendar(startedAt, origin + minute * 10_000);
    expect(current).toMatchObject({ minuteOfDay: minute, phase });
  });

  it("uses the accelerated farm clock at dawn, night and day rollover", () => {
    const cut = origin - 1;
    expect(getVillageCalendar(startedAt, origin + 999_999, cut)).toMatchObject({ day: 1, minuteOfDay: 299, phase: "night" });
    expect(getVillageCalendar(startedAt, origin + 1_000_000, cut)).toMatchObject({ minuteOfDay: 300, phase: "dawn" });
    expect(getVillageCalendar(startedAt, origin + 4_199_999, cut)).toMatchObject({ minuteOfDay: 1259, phase: "dusk" });
    expect(getVillageCalendar(startedAt, origin + 4_200_000, cut)).toMatchObject({ minuteOfDay: 1260, phase: "night" });
    expect(getVillageCalendar(startedAt, origin + 4_500_000, cut)).toMatchObject({ minuteOfDay: 1350, phase: "night" });
    expect(getVillageCalendar(startedAt, origin + 4_800_000, cut)).toMatchObject({ day: 2, minuteOfDay: 0 });
  });
  it("keeps the previous progress across the cutover and schedules the next game minute", () => {
    const cut = origin + 90 * 60_000;
    expect(getVillageCalendar(startedAt, cut, cut)).toMatchObject({ day: 1, minuteOfDay: 540 });
    expect(getVillageCalendar(startedAt, cut - 1, cut)).toMatchObject({ minuteOfDay: 539 });
    expect(getVillageNextMinuteAt(startedAt, cut - 1, cut)).toBe(cut);
    expect(getVillageNextMinuteAt(startedAt, cut, cut)).toBe(cut + 3334);
    expect(getVillageCalendar(startedAt, cut + 40 * 60_000 - 1, cut)).toMatchObject({ minuteOfDay: 1259 });
    expect(getVillageCalendar(startedAt, cut + 40 * 60_000, cut)).toMatchObject({ minuteOfDay: 1260, phase: "night" });
  });

  it("keeps missing or invalid clocks unknown", () => {
    expect(getVillageCalendar("", origin)).toBeNull();
    expect(getVillageCalendar(startedAt, NaN)).toBeNull();
  });

  it("limits the development preview to valid whole days and minutes", () => {
    expect(getVillageCalendarPreview("?villageDay=92&villageMinute=720")).toMatchObject({ day: 92, month: 4, dayOfMonth: 1, minuteOfDay: 720, progress: 0.5, season: "spring" });
    for (const invalid of ["", "?villageDay=1", "?villageDay=0&villageMinute=0", "?villageDay=2&villageMinute=1440", "?villageDay=2&villageMinute=1.1"])
      expect(getVillageCalendarPreview(invalid)).toBeNull();
  });
});
