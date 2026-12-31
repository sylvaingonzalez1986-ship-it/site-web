import { describe, expect, it } from "vitest";
import { getSingleFreeBed, getKqSoldLotBed, getKqWarehouseBedDestination } from "./kq-warehouse-bed-destination";
import { KQ_WOOD_BED_CODE } from "./kq-wood-bed";

describe("unique warehouse bed entry", () => {
  const wood = [KQ_WOOD_BED_CODE];
  it("goes straight to preparing or reading the soil of a free wooden bed", () => {
    expect(getKqWarehouseBedDestination(wood, undefined, false)).toBe("soil");
  });
  it("opens care for either support while the crop is growing", () => {
    expect(getKqWarehouseBedDestination(wood, { stageIndex: 2 }, false)).toBe("care");
    expect(getKqWarehouseBedDestination(["SIM-SUBSTRATE-02"], { stageIndex: 2 }, false)).toBe("care");
  });
  it("requires true space release, not merely a late stage", () => {
    expect(getKqWarehouseBedDestination(wood, { stageIndex: 5 }, false)).toBe("zone");
    expect(getKqWarehouseBedDestination(wood, { stageIndex: 5, bedReleasedForDrying: true }, false)).toBe("soil");
  });
  it("leaves a reserved wooden bed or old support to its existing zone actions", () => {
    expect(getKqWarehouseBedDestination(wood, undefined, true)).toBe("zone");
    expect(getKqWarehouseBedDestination(["SIM-SUBSTRATE-03"], undefined, false)).toBe("zone");
    expect(getKqWarehouseBedDestination(undefined, undefined, false)).toBe("zone");
  });
});

describe("return from the sold lot to its original bed", () => {
  const state = { zones: [{ id: "est", optionCodes: [KQ_WOOD_BED_CODE] }, { id: "ouest", optionCodes: ["SIM-SUBSTRATE-02"] }] };
  it("links only the matching harvest to its installed wooden bed", () => {
    expect(getKqSoldLotBed("a", { state, completedRuns: [{ zoneId: "est", flowerId: "a" }] })).toBe("est");
    expect(getKqSoldLotBed("b", { state, completedRuns: [{ zoneId: "est", flowerId: "a" }] })).toBeNull();
    expect(getKqSoldLotBed("a", { state, completedRuns: [{ zoneId: "ouest", flowerId: "a" }] })).toBeNull();
    expect(getKqSoldLotBed("a", { state, completedRuns: [{ zoneId: "supprime", flowerId: "a" }] })).toBeNull();
  });
  it("does not guess if the matching harvest is ambiguous", () => {
    expect(getKqSoldLotBed("a", { state, completedRuns: [{ zoneId: "est", flowerId: "a" }, { zoneId: "ouest", flowerId: "a" }] })).toBeNull();
  });
});

it("opens a named free bed only when there is no other valid choice", () => {
  const bed = { id: "A", active: true, optionCodes: [KQ_WOOD_BED_CODE] };
  const b = { ...bed, id: "B" };
  const enabled = (z: typeof bed) => z.active;
  expect(getSingleFreeBed([bed], [], enabled)).toBe(bed);
  expect(getSingleFreeBed([bed, b], [], enabled)).toBeUndefined();
  expect(getSingleFreeBed([bed, b], ["A"], enabled)).toBe(b);
  expect(getSingleFreeBed([bed, { ...b, active: false }], ["A"], enabled)).toBeUndefined();
  expect(getSingleFreeBed([{ ...bed, optionCodes: [] }], [], enabled)).toBeUndefined();
});
