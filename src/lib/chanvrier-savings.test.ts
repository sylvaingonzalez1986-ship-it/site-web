import { describe, expect, it } from "vitest";
import { parseSavingsAmount, parseSavingsCommand, previewSavingsDeposit } from "./chanvrier-savings";
const valid = { action: "deposit", amountCents: 10000, requestKey: "d5ec9e72-3d9a-4b54-8e39-02b0053d0e79" };
describe("savings transfers", () => {
  it("accepts only positive integer cents and a retry identifier", () => {
    expect(parseSavingsCommand({ ...valid, userId: "victim", rate: 100 })).toEqual(valid);
    for (const amountCents of [0, -1, .5, NaN, Infinity, 2000000001, "100"]) expect(parseSavingsCommand({ ...valid, amountCents })).toBeNull();
    for (const change of [{ action: "interest" }, { requestKey: "x" }, { requestKey: null }]) expect(parseSavingsCommand({ ...valid, ...change })).toBeNull();
  });
  it("parses French decimal input without accepting exponent or fractional cents", () => {
    expect(parseSavingsAmount(" 123,45 ")).toBe(12345);
    expect(parseSavingsAmount("0.29")).toBe(29);
    for (const text of ["", "0", "-2", "1,001", "1e3", "NaN", "20 000", "20000001"]) expect(parseSavingsAmount(text)).toBeNull();
  });
});

describe("projection du dépôt sans opération", () => {
  const snapshot = Object.freeze({ cashCents: 1_000_000, balanceCents: 0, ratePercent: 5, periodHours: 24,
    nextInterestAt: null, interestCreditedCents: 0, maxBalanceCents: 2_000_000_000, replayed: false });
  it.each([[800_000, 325_679], [1_000_000, 407_099], [19, 0], [20, 7]])("matches the seven-day SQL control for %i cents", (amount, interest) => {
    expect(previewSavingsDeposit(snapshot, amount)).toEqual({ cashAfter: 1_000_000 - amount, balanceAfter: amount, interestWeek: interest, otherDeposits: false });
  });
  it("limits the projection to the remaining room without compounding an earlier deposit", () => {
    expect(previewSavingsDeposit({ ...snapshot, balanceCents: 1_999_999_899 }, 100))
      .toMatchObject({ interestWeek: 1, otherDeposits: true });
    expect(previewSavingsDeposit({ ...snapshot, balanceCents: 1_999_999_899 }, 102)).toBeNull();
    for (const n of [null, 0, -1, 0.1, 1_000_001, NaN]) expect(previewSavingsDeposit(snapshot, n)).toBeNull();
  });
});
