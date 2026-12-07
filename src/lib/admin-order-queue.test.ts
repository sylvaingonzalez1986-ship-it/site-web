import { describe, expect, it } from "vitest";
import { countAdminOrderQueues, getAdminOrderQueue } from "./admin-order-queue";

const paid = { status:"paid", paymentProvider:"viva", paymentState:"paid" } as const;

describe("admin work queues", () => {
  it("counts actionable orders without counting ordinary pending payments", () => {
    expect(countAdminOrderQueues([
      paid, { ...paid, status:"processing" }, { ...paid, status:"shipped" },
      { ...paid, status:"pending_payment",paymentState:"pending" }, { ...paid, status:"cancelled" },
      { ...paid, archivedAt:"2026-12-01" }, { ...paid, status:"processing", paymentState:"failed" },
    ])).toEqual({prepare:1,ship:1,"payment-review":0});
  });

  it("prioritises flagged reconciliation and does not also count it for shipping", () => {
    expect(countAdminOrderQueues([
      { ...paid, status:"processing",paymentReviewRequired:true },
      { ...paid, status:"cancelled",archivedAt:"2026-12-01",paymentReviewRequired:true },
    ])).toEqual({prepare:0,ship:0,"payment-review":2});
  });

  it("allows fulfilment for a reward without calling it a payment", () => {
    expect(getAdminOrderQueue({ ...paid,status:"new",paymentState:"not_configured",paymentProvider:"arena_reward" })).toEqual("prepare");
    expect(getAdminOrderQueue({ ...paid,status:"new",paymentState:"not_configured" })).toBeNull();
  });
});
