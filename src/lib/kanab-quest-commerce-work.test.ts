import { describe, expect, it } from "vitest";
import { formatKqCommerceGameMinutes, formatKqCommerceWorkRemaining, getKqCommerceWorkOrders, getKqPackingGameMinutes } from "./kanab-quest-commerce-work";
import type { KqOnlineWorkOrder } from "./kanab-quest-online";
describe("server commerce work deadlines", () => {
  const now="2026-12-22T22:00:00Z";
  const order: KqOnlineWorkOrder = {id:"a",kind:"studio",startedAt:now,readyAt:"2026-12-22T22:26:40Z",target:"branding",level:1};
  it("uses the same game minutes at legacy and accelerated clocks",()=>{
    expect(getKqPackingGameMinutes(8)).toBe(70);
    expect(formatKqCommerceGameMinutes(70)).toBe("1 h 10 min de jeu");
    expect(formatKqCommerceGameMinutes(70.0002)).toBe("1 h 10 min de jeu"); // inverse clock rounds to milliseconds
    expect(formatKqCommerceWorkRemaining(order,now,now)).toBe("8 h de jeu restantes");
    expect(formatKqCommerceWorkRemaining({...order,readyAt:"2026-12-22T23:20:00Z"}, now)).toBe("8 h de jeu restantes");
  });
  it("does not imply a received good until server settles",()=>{
    expect(formatKqCommerceWorkRemaining(order,order.readyAt,now)).toMatch(/actualisation nécessaire/);
    expect(getKqCommerceWorkOrders({})).toEqual([]);
    expect(getKqCommerceWorkOrders({workOrders:[order]})).toEqual([order]);
  });
});
