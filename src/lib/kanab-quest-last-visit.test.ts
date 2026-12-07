import { describe, expect, it } from "vitest";
import { getKqVisitChange, projectKqVisitProgress, readKqEarlierVisit } from "./kanab-quest-last-visit";
import { getKqHubFinanceAttention } from "./kanab-quest-hub-finance";

import type { KqStorageSnapshot } from "./kanab-quest-api";
import type { KqVillageCultureActivity } from "./kanab-quest-village-activity";

const start = { at: "2026-11-22T10:00:00Z", cashCents: 21326, readyLotCount: 0 };
const dueAt = "2026-11-27T10:00:00Z";
const clean = { invoices: [], outstandingCents: 0, overdueCents: 0 };
describe("retour de partie", () => {
  it.each([["2026-11-23T10:00:00Z", 0, null], ["2026-11-29T10:00:00Z", 2360, "invoice-overdue"]])(
    "uses the same stored visit and the due amount settled by the server at %s", (at, overdueCents, expected) => {
      expect(readKqEarlierVisit(JSON.stringify(start), { ...start, at: String(at) })).toEqual(start);
      const finance = getKqHubFinanceAttention({ business: { serverNow: at, lab: clean,
        suppliers: { invoices: [{ id: "first-supplies", remainingCents: 2360, dueAt }], outstandingCents: 2360, overdueCents } } });
      expect(finance.complete).toBe(true);
      expect(finance.notice?.id ?? null).toBe(expected);
      if (expected) expect(finance.notice?.options).toEqual({ staffSection: "accounting" });
    });
  it("leaves an absent, malformed, future or same-visit checkpoint unknown", () => {
    for (const raw of [null, "{}", "invalid", JSON.stringify(start), JSON.stringify({ ...start, at: "2027-01-01T10:00:00Z" })])
      expect(readKqEarlierVisit(raw, start)).toBeNull();
  });
});

describe("changement confirmé au retour", () => {
  const runId = "11111111-1111-4111-8111-111111111111";
  const flowerId = "22222222-2222-4222-8222-222222222222";
  const otherFlower = "33333333-3333-4333-8333-333333333333";
  const lot = (id: string, stage: "curing" | "ready", flowerStatus = "available", readyAt = "2026-11-23T09:00:00Z") =>
    ({ flowerId: id, varietyName: "Lot témoin", flowerStatus, projection: { stage, readyAt } }) as KqStorageSnapshot["lots"][number];
  const waiting = { kind: "waiting", runId, until: "2026-11-23T09:00:00Z", waitingFor: "dice" } as const;
  const confirmed = { kind: "ready", runId, confirmedDice: true } as const;
  const previous = { ...start, progress: projectKqVisitProgress(start.at, waiting, [lot(flowerId, "curing")]) };
  const cur = (at: string, culture: KqVillageCultureActivity | null, lots: KqStorageSnapshot["lots"] = []) =>
    ({ ...start, at, progress: projectKqVisitProgress(at, culture, lots) });

  it.each([24, 72])("opens the same culture, or the exact matured lot, after %d real hours", hours => {
    const at = new Date(Date.parse(start.at) + hours * 3600000).toISOString();
    const checkpoint = readKqEarlierVisit(JSON.stringify(previous), { at });
    const lots = [lot(otherFlower, "ready"), lot(flowerId, "ready")];
    expect(getKqVisitChange(checkpoint, cur(at, confirmed, lots), lots)).toEqual({ kind: "culture", runId });
    expect(getKqVisitChange(checkpoint, cur(at, null, lots), lots)).toEqual({ kind: "affinage", flowerId, varietyName: "Lot témoin" });
  });

  it("does not mistake the clock, a different run, a missing lot or an already queued lot for progress", () => {
    const at = "2026-11-23T10:00:00Z";
    for (const activity of [waiting, { ...waiting, kind: "checking" } as const, { kind: "ready", runId } as const, { ...confirmed, runId: otherFlower }]) {
      const lots = [lot(otherFlower, "ready"), lot(flowerId, "ready", "queued")];
      expect(getKqVisitChange(previous, cur(at, activity, lots), lots)).toBeNull();
    }
    const future = [lot(flowerId, "ready", "available", "2026-11-24T10:00:00Z")];
    expect(getKqVisitChange(previous, cur(at, null, future), future)).toBeNull();
    expect(getKqVisitChange(null, cur(at, confirmed), [])).toBeNull();
    expect(getKqVisitChange(previous, { ...cur(at, null), cashCents: start.cashCents - 500 }, [])).toEqual({ kind: "caisse", deltaCents: -500 });
  });

  it("accepts older checkpoints without inventing a change and ignores malformed identifiers", () => {
    const at = "2026-11-23T10:00:00Z";
    const current = cur(at, confirmed, [lot(flowerId, "ready")]);
    expect(getKqVisitChange(readKqEarlierVisit(JSON.stringify(start), current), current, [lot(flowerId, "ready")])).toBeNull();
    const raw = JSON.stringify({ ...previous, progress: { culture: { ...waiting, runId: "../../../" }, lots: { "__proto__": "curing", bad: "ready", [flowerId]: "bogus" } } });
    expect(readKqEarlierVisit(raw, current)?.progress).toEqual({ culture: null, lots: {} });
  });
});
