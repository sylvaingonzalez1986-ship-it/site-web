import { describe, expect, it } from "vitest";
import { findKqDryingTransferReceipt, getKqDryingBalance, getKqStaffPostHarvestStatus } from "./kq-postharvest-balance";
import type { KqDryingTransfer } from "./kanab-quest-api";

const readyAt = "2026-12-09T08:00:00Z";
const now = Date.parse(readyAt);
const lot: KqDryingTransfer = { flowerId: "one", varietyName: "Buddie", units: 670, readyAt };

describe("post-harvest balance", () => {
  it("keeps the same 67 g as storage moves from 50 g to 100 g free", () => {
    expect(getKqDryingBalance(lot, now, 500)).toMatchObject({
      kind: "blocked", quantity: "67 g", detail: expect.stringContaining("Il manque 17 g"),
      capacity: { availableUnits: 500, neededUnits: 670, available: "50 g", missingUnits: 170 },
    });
    expect(getKqDryingBalance(lot, now, 1000)).toMatchObject({ kind: "ready", quantity: "67 g" });
    expect(getKqDryingBalance(lot, now, 670)).toMatchObject({ kind: "ready", capacity: { missingUnits: 0 } });
    expect(getKqDryingBalance(lot, now, -100)).toMatchObject({ kind: "blocked", capacity: { availableUnits: 0, missingUnits: 670 } });
  });

  it("does not mistake an unknown capacity, a bad date, or a stale snapshot for a transfer", () => {
    expect(getKqDryingBalance(lot, now, undefined).kind).toBe("check");
    expect(getKqDryingBalance(lot, now, NaN).kind).toBe("check");
    expect(getKqDryingBalance(lot, now - 1, 1000).kind).toBe("drying");
    expect(getKqDryingBalance({ ...lot, readyAt: "" }, now, 1000).kind).toBe("check");
  });

  it("does not present a missing or invalid quantity as zero", () => {
    for (const units of [0, -670, 67.5, NaN, Infinity]) {
      expect(getKqDryingBalance({ ...lot, units }, now, 1000)).toMatchObject({
        kind: "check", quantity: "Quantité à confirmer",
      });
    }
  });

  it("shows staff drying, then confirmed trim/processing, without granting readiness on time alone", () => {
    const staff = { id: "staff", grams: 175, stage: "drying" as const, route: "dry-sift" as const, readyAt };
    expect(getKqStaffPostHarvestStatus(staff, now - 1000)).toMatchObject({
      label: "Séchage en cours", remaining: 1000, product: "Pour le tamisage", detail: "Ensuite : trim par l’équipe.",
    });
    expect(getKqStaffPostHarvestStatus(staff, now)).toMatchObject({ label: "Fin du séchage à confirmer", remaining: null });
    expect(getKqStaffPostHarvestStatus({ ...staff, stage: "trim" }, now)).toMatchObject({ label: "Trim à faire", detail: "Ensuite : tamisage." });
    const processing = { ...staff, stage: "processing" as const, workEndsAt: readyAt };
    expect(getKqStaffPostHarvestStatus(processing, now - 1)).toMatchObject({ label: "Tamisage en cours", product: "Pour le tamisage" });
    expect(getKqStaffPostHarvestStatus(processing, now)).toMatchObject({ label: "Tamisage : bilan à confirmer", remaining: null });
    expect(getKqStaffPostHarvestStatus({ ...staff, stage: "ready" }, now)).toMatchObject({ label: "Prêt pour la vente", product: "Hash tamisé" });
    expect(getKqStaffPostHarvestStatus({ ...staff, stage: "ready", route: "flower", workEndsAt: readyAt }, now - 1))
      .toMatchObject({ label: "Vente en cours", product: "Fleurs" });
  });
});

describe("drying transfer recovery", () => {
  const receipt = { flowerId: "one", units: 670, transferredAt: readyAt };
  const received = [{ flowerId: "one", dryingTransfer: receipt }];
  it("finds the receipt for the exact lot, including after reload", () => {
    expect(findKqDryingTransferReceipt(received, "one", 670)).toEqual(receipt);
    expect(findKqDryingTransferReceipt(received, "one")).toEqual(receipt);
    expect(findKqDryingTransferReceipt(received, "two")).toBeUndefined();
    expect(findKqDryingTransferReceipt(received)).toBeUndefined();
  });
  it("does not mistake presence in storage, an inconsistent receipt, or bad data for success", () => {
    expect(findKqDryingTransferReceipt([{ flowerId: "one" }], "one")).toBeUndefined();
    expect(findKqDryingTransferReceipt(received, "one", 500)).toBeUndefined();
    for (const invalid of [{ flowerId: "two" }, { units: 0 }, { units: 23.5 }, { transferredAt: "bad" }]) {
      expect(findKqDryingTransferReceipt([{ flowerId: "one", dryingTransfer: { ...receipt, ...invalid } }], "one")).toBeUndefined();
    }
  });
});
