import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { KQ_DEFAULT_DRYING_CLIMATE, projectKqDryingClimate } from "@/lib/kanab-quest-drying-climate";
import { KqDryingClimateControls } from "./KqDryingClimateControls";
import { kqDeadlineLabel, kqMonthPreview, staffClockPreview } from "./kq-duration-label";

const now = Date.UTC(2026, 11, 12);
const iso = (hours: number) => new Date(now + hours * 3_600_000).toISOString();
describe("new periods relative to the snapshot clock", () => {
  it.each([
    [undefined, "4 h réelles", "120 h réelles", 120],
    [iso(0), "1 h 20 réelles", "40 h réelles", 40],
    [iso(1), "2 h réelles", "40 h 40 réelles", 40 + 2/3],
  ] as const)("staff estimate for cutover %s", (cutover, day, month, hours) => {
    expect(kqMonthPreview(now, cutover)).toMatchObject({ duration: month, endsAt: Date.parse(iso(hours)) });
    expect(staffClockPreview(iso(0), cutover)).toEqual({ day, month, firstPayrollAt: iso(hours) });
  });
  const load = { capacityGrams: 500, estimatedDryGrams: 250, roomM3: 10 };
  const draft = { ...KQ_DEFAULT_DRYING_CLIMATE, heat: true, temperatureC: 22 };
  const render = (cutoverAt?: string) => renderToStaticMarkup(createElement(KqDryingClimateControls, {
    ...load, draft, initial: KQ_DEFAULT_DRYING_CLIMATE, installed: { ...draft, heat:false, temperatureC:18 },
    clock: { serverTime: now, cutoverAt }, hasRack: true, disabled: false, onChange: vi.fn(),
  }));
  it.each([undefined, iso(-1), iso(1)])("shows both settings, not a rescheduled lot: %s", cutover => {
    const html = render(cutover);
    const minutes = projectKqDryingClimate(draft, load).baseMinutes;
    const wait = cutover ? (cutover === iso(1) ? 60 + (minutes-60)/3 : minutes/3) : minutes;
    expect(html).toContain(`j de jeu<small> ≈ ${Math.floor(wait/60)} h`);
    expect(html).toMatch(/Réglage enregistré : <strong>[^<]+ j de jeu ≈ [^<]+ réelles/);
    expect(html).toContain("Les lots déjà au séchage gardent leur échéance.");
  });
});

it("uses the supplied time instead of a fixed delay for climate and quota",()=>{
  for (const delay of [8,24,40,120]) expect(kqDeadlineLabel(iso(delay),now)).toContain("dans "+delay+" h");
  expect(kqDeadlineLabel(iso(8),now + 10 * 3600000)).toContain("à actualiser");
  expect(kqDeadlineLabel(null,now)).toContain("à confirmer");
});

it("keeps an invalid cutover unknown", () => expect(kqMonthPreview(now, "invalid")).toBeNull());
