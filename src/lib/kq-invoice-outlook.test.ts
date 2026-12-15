import { describe, expect, it } from "vitest";
import { getKqInvoiceOutlook } from "./kq-invoice-outlook";

const hour = 3600000, now = Date.parse("2026-12-15T00:00:00Z");
const row = (id: string, delta: number, remainingCents: number) => ({
  id, dueAt: new Date(now + delta).toISOString(), remainingCents,
});
const empty = { outstandingCents: 0, invoices: [] };

describe("dated enterprise invoices", () => {
  it("uses the game day during and after the speed change, not the device day", () => {
    const old = row("old", -hour, 10), atBoundary = row("at", 12 * hour, 100),
      later = row("later", 15 * hour, 200);
    const bill = { outstandingCents: 310, invoices: [later, old, atBoundary] };
    expect(getKqInvoiceOutlook(now, now + 4 * hour, bill, empty)).toMatchObject({
      overdueCents: 10, nextCents: 100, next: [{ id: "at" }], undatedCents: 0,
    });
    expect(getKqInvoiceOutlook(now, now, bill, empty).nextCents).toBe(0);
    expect(getKqInvoiceOutlook(now, undefined, bill, empty).nextCents).toBe(300);
  });
  it("excludes paid rows and does not invent a date when part of an aggregate is unavailable", () => {
    const lab = { outstandingCents: 500, invoices: [row("paid", hour, 0), row("given", hour, 200)] };
    const suppliers = { outstandingCents: 150, invoices: [row("same", 0, 150)] };
    expect(getKqInvoiceOutlook(now, undefined, lab, suppliers)).toMatchObject({
      nextCents: 200, next: [{ kind: "lab", id: "given" }], overdueCents: 150, undatedCents: 300,
    });
  });
});
