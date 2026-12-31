import { describe, it, expect } from "vitest";
import {getDemandTiming} from "./kq-commerce-demand-timing";
describe("commercial demand deadline display", () => {
  const startsAt="2026-12-30T12:00:00Z", serverNow="2026-12-31T11:00:00Z";
  const recent={ startsAt, serverNow, endsAt:"2026-12-31T12:00:00Z" };
  it("uses the supplied period end, even after a shorter real-time period", () => {
    expect(getDemandTiming(recent)).toMatchObject({state:"active",label:"1 h restantes",deadline:expect.stringContaining("13:00")});
  });
  it("uses a legacy period end without assuming its length", () => {
    expect(getDemandTiming({...recent,endsAt:"2027-01-02T12:00:00Z"})).toMatchObject({state:"active",label:"49 h restantes"});
  });
  it("never moves the clock backwards from the server snapshot",()=>{
    expect(getDemandTiming(recent,Date.parse(startsAt))).toMatchObject({state:"active",label:"1 h restantes"});
  });
  it("shows expired and unknown independently",()=>{
    expect(getDemandTiming(recent,Date.parse(recent.endsAt))).toMatchObject({state:"expired"});
    expect(getDemandTiming({...recent,endsAt:"invalid"})).toEqual({state:"unknown",label:"Échéance à confirmer"});
    expect(getDemandTiming({...recent,startsAt:"2027-01-01T10:00:00Z"})).toMatchObject({state:"unknown"});
    expect(getDemandTiming({...recent,serverNow:"invalid"})).toMatchObject({state:"unknown"});
  });
});
