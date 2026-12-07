import { describe, expect, it } from "vitest";
import { getAdminOrderPatch } from "./admin-order-edit";

describe("admin order edits", () => {
  const saved = { status: "processing", trackingNumber: "EXISTING" } as const;

  it("does not resend unchanged fields", () => {
    expect(getAdminOrderPatch(saved, {})).toEqual({});
    expect(getAdminOrderPatch(saved, { status: "processing", trackingNumber: " EXISTING " })).toEqual({});
  });

  it("updates status without replacing a tracking number", () => {
    expect(getAdminOrderPatch(saved, { status: "shipped" })).toEqual({ status: "shipped" });
  });

  it("updates or clears tracking without resending the status", () => {
    expect(getAdminOrderPatch(saved, { trackingNumber: "  NEW  " })).toEqual({ trackingNumber: "NEW" });
    expect(getAdminOrderPatch(saved, { trackingNumber: "" })).toEqual({ trackingNumber: "" });
  });
});
