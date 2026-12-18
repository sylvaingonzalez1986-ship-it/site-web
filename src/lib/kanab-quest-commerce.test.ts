import { describe, expect, it } from "vitest";
import { quoteKqCommerce, getKqCommerceReplenishment, getKqCommerceCapacity, getKqCommerceStockQuality, getKqShopBudget, getKqShopNetworkBonus, type KqCommerceState, type KqCommerceStock, type KqCommerceOffer } from "./kanab-quest-commerce";
import { createKqStorageLot, KQ_CURING_DURATION_MS, planKqStorageAllocation, projectKqStorageLot } from "./kanab-quest-storage";
import { createKqCareState } from "./kanab-quest-care";
import { getKqSaleVatCents, KQ_GAME_DAY_MS, KQ_LAB_ANALYSIS_CENTS } from "./kanab-quest-business";
import { quoteKqEnergy } from "./kanab-quest-energy";
import { KQ_STARTING_EQUIPMENT_CODES } from "./kanab-quest-equipment";
const stock: KqCommerceStock = { id: "stock", flowerId: "flower", name: "Test", route: "raw", batchRoute: "raw", juryScore: 9, initialUnits: 1200, remainingUnits: 1200, equivalentUnits: 1200, originalUnits: 1200, baseUnitCents: 180, repExact: 0, repRounded: 0, professionalUnits: 0, counted: false };
const state: KqCommerceState = { revision: 0, cashCents: 100000, reputation: 1500, clients: 100, computerOwned: true, internetRenew: true,
  campaign: { id: "cycle", revision: 0, reputation: 1500, clientsStart: 100, event: "normal", internetPaid: true, directUsed: 0, shopUsed: 0, goodUnits: 0, disappointmentUnits: 0 }, stocks: [stock], receipts: [], marketVolumes: {}, ownVolumes: {}, routeSales: {} };
function consume(s: KqCommerceState, item: KqCommerceStock, q: KqCommerceOffer) {
  item.remainingUnits -= q.units; item.repExact = q.repExactAfter; item.repRounded = q.repRoundedAfter; item.payoutExact = q.payoutExactAfter; item.payoutRounded = q.payoutRoundedAfter;
  s.clients = q.clientsAfter; s.shopPartners=q.shopPartnersAfter; s.shopRecruitment=q.shopRecruitmentAfter; s.shopChurn=q.shopChurnAfter;
  if (s.campaign) { s.campaign.directUsed += q.directCost; s.campaign.shopUsed += q.shopCost; s.campaign.shopGoodUnits=q.shopGoodUnitsAfter; s.campaign.shopBadUnits=q.shopBadUnitsAfter; s.campaign.goodUnits = q.goodUnitsAfter; s.campaign.disappointmentUnits = q.disappointmentAfter; }
}
describe("Three sales channels", () => {
  it("applies the raw flower boundary before quoting and never promises a spent quota",()=>{
    const current = { ...state, online: {version:1} as KqCommerceState["online"] };
    const accepted = {...stock,juryScore:6.50}, rejected = {...stock,juryScore:6.49};
    expect(quoteKqCommerce(current,accepted,"cbd-shop","advised",1000).payoutCents).toBe(30000);
    expect(quoteKqCommerce(current,accepted,"wholesale","advised",1000).payoutCents).toBe(21000);
    expect(quoteKqCommerce(current,rejected,"cbd-shop").reason).toMatch(/refuse/);
    expect(quoteKqCommerce(current,rejected,"wholesale","advised",1000).payoutCents).toBeLessThanOrEqual(3000);
    const exhausted = quoteKqCommerce({...current,wholesale:{remainingEquivalentUnits:0,capacityEquivalentUnits:1000,resetsAt:null}},accepted,"wholesale");
    expect(exhausted.units).toBe(0);
    expect(exhausted.reason).toMatch(/épuisée/);
    expect(exhausted.reason).not.toContain("24 h");
  });
  it.each([20, 21, 100, 101, 1000])("keeps volume growth and periodic recruitment beyond %i partners, with bounded prices", (partners) => {
    const established = { ...state, shopPartners: partners, campaign: { ...state.campaign!, shopPartnersStart: partners } };
    const units = 1_000_000;
    const large = { ...stock, initialUnits: units, remainingUnits: units, equivalentUnits: units, originalUnits: units };
    expect(getKqShopBudget(partners)).toBe(4000 + partners * 250);
    expect(getKqShopBudget(partners, "restock")).toBe((4000 + partners * 250) * 1.25);
    expect(getKqShopBudget(partners, "promotion")).toBe((4000 + partners * 250) * .75);
    expect(getKqShopNetworkBonus(partners)).toBe(4);
    const first = quoteKqCommerce(established, large, "cbd-shop", "advised", 2000);
    expect(first).toMatchObject({ maxUnits: 4000 + partners * 250, shopPartnersAfter: partners + 1, shopPricePercent: 59 });
    consume(established, large, first);
    const second = quoteKqCommerce(established, large, "cbd-shop");
    expect(second.shopPartnersAfter).toBe(partners + 1);
    expect(second.shopPricePercent).toBe(59);
    const neutral = { ...established, campaign: { ...state.campaign!, shopPartnersStart: partners + 1 } };
    expect(quoteKqCommerce(neutral, { ...large, juryScore: 7 }, "cbd-shop").shopPartnersAfter).toBe(partners + 1);
    for (const channel of ["online", "wholesale"] as const) {
      expect(quoteKqCommerce(established, large, channel).shopPartnersAfter).toBe(partners + 1);
    }
  });

  it("preserves merchant carry, split delivery equivalence and demand debt above 100 partners", () => {
    const established: KqCommerceState = { ...state, strength: "merchant", shopPartners: 125,
      campaign: { ...state.campaign!, shopPartnersStart: 125, shopRecruitmentStart: 4000.1 },
      demand: { onlineDebt: 0, shopDebt: .5, updatedAt: "2026-11-07T12:00:00.000Z", serverNow: "2026-11-07T12:00:00.000Z", growthResetsAt: "2026-11-08T12:00:00.000Z" } };
    const large = { ...stock, initialUnits: 10000, remainingUnits: 10000, equivalentUnits: 10000, originalUnits: 10000 };
    const whole = quoteKqCommerce(established, large, "cbd-shop", "advised", 3000);
    expect(whole).toMatchObject({ shopPartnersAfter: 127, shopRecruitmentAfter: 1000.1 });
    expect(quoteKqCommerce(established, { ...large, remainingUnits: 100000 }, "cbd-shop").maxUnits).toBe(Math.floor((4000 + 125 * 250) * 1.5 * .5));
    const split = structuredClone(established), item = structuredClone(large);
    let income = 0;
    for (let i = 0; i < 30; i++) {
      const offer = quoteKqCommerce(split, item, "cbd-shop", "advised", 100);
      income += offer.payoutCents; consume(split, item, offer);
    }
    expect(split.shopPartners).toBe(whole.shopPartnersAfter);
    expect(split.shopRecruitment).toBe(whole.shopRecruitmentAfter);
    expect(income).toBe(whole.payoutCents);
    expect(established.demand!.shopDebt).toBe(.5);
  });

  it("does not turn an unprotected surplus into retail stock by waiting for maturity", () => {
    const origin = Date.parse("2026-10-10T12:00:00.000Z");
    const lot = createKqStorageLot({ flowerId: stock.flowerId, harvestedAt: new Date(origin).toISOString(),
      capacity: planKqStorageAllocation({ totalUnits: stock.remainingUnits, ownedContainers: { "GLASS-1L": 2 }, nowMs: origin }),
      baseline: { varietyCode: "TEST", juryScore: stock.juryScore, aroma: 90, care: createKqCareState() } });
    const item = { ...stock, storage: projectKqStorageLot(lot, origin + KQ_CURING_DURATION_MS) };
    for (const route of ["raw", "dry-sift", "rosin-trial"] as const) {
      for (const channel of ["online", "cbd-shop"] as const) {
        expect(quoteKqCommerce(state, { ...item, route }, channel)).toMatchObject({ maxUnits: 0, reason: expect.stringContaining("contenants") });
      }
      expect(quoteKqCommerce(state, { ...item, route }, "wholesale")).toMatchObject({ maxUnits: 1200, reason: null });
    }
  });

  it("reserves immature lots for wholesalers, including splits and transformations", () => {
    const origin = Date.parse("2026-10-10T12:00:00.000Z");
    const lot = createKqStorageLot({ flowerId: stock.flowerId, harvestedAt: new Date(origin).toISOString(),
      baseline: { varietyCode: "TEST", juryScore: stock.juryScore, aroma: 90, care: createKqCareState() } });
    const item = { ...stock, storage: projectKqStorageLot(lot, origin + KQ_CURING_DURATION_MS - 1) };
    for (const route of ["raw", "dry-sift", "rosin-trial"] as const) {
      const batch = { ...item, id: `split-${route}`, route };
      for (const channel of ["online", "cbd-shop"] as const) expect(quoteKqCommerce(state, batch, channel)).toMatchObject({ maxUnits: 0, reason: expect.stringContaining("Curing") });
      expect(quoteKqCommerce(state, batch, "wholesale")).toMatchObject({ maxUnits: 1200, reason: null, reputationDelta: 0 });
    }
    const ready = { ...item, storage: projectKqStorageLot(lot, origin + KQ_CURING_DURATION_MS) };
    expect(quoteKqCommerce(state, ready, "online").maxUnits).toBeGreaterThan(0);
    expect(quoteKqCommerce(state, ready, "cbd-shop").maxUnits).toBeGreaterThan(0);
  });

  it("uses current conservation quality for commercial gates, prices and reputation, preserving the verdict", () => {
    const origin = Date.parse("2026-10-10T12:00:00.000Z");
    const lot = createKqStorageLot({ flowerId: stock.flowerId, harvestedAt: new Date(origin).toISOString(),
      baseline: { varietyCode: "TEST", juryScore: 9, aroma: 90, care: createKqCareState() } });
    const storage = projectKqStorageLot(lot, origin + 60 * KQ_GAME_DAY_MS);
    const original = { ...stock, juryScore: 6.6, storage };
    expect(getKqCommerceStockQuality(original)).toBe(6.4);
    expect(quoteKqCommerce(state, original, "cbd-shop").maxUnits).toBe(0);
    expect(quoteKqCommerce(state, { ...original, juryScore: 5.9 }, "online").maxUnits).toBe(0);
    const kept = { ...stock, juryScore: 9, storage };
    expect(quoteKqCommerce(state, kept, "online")).toEqual(quoteKqCommerce(state, { ...stock, juryScore: 8.8 }, "online"));
    expect(original.juryScore).toBe(6.6);
    expect(storage.conditionScore).toBe(8.8);
  });

  it.each([
    ["raw", 6.3, 7], ["raw", 8.5, 9.2], ["dry-sift", 8.5, 9.2], ["rosin-trial", 9.4, 10],
  ] as const)("includes drying and curing gains in %s offers with verdict %s", (route, juryScore, quality) => {
    const origin = Date.parse("2026-10-10T12:00:00.000Z");
    const lot = createKqStorageLot({ flowerId: stock.flowerId, harvestedAt: new Date(origin).toISOString(),
      baseline: { varietyCode: "TEST", juryScore, aroma: 90, care: createKqCareState() },
      postHarvest: { dryingQualityBonus: .4, storageQualityBonus: .2, climateQualityBonus: .1,
        aromaRateFactor: 100, chemistryRateFactor: 100 } });
    const storage = projectKqStorageLot(lot, origin + KQ_CURING_DURATION_MS, juryScore);
    const item = { ...stock, route, juryScore, storage };
    expect(storage.conditionScore).toBe(quality);
    expect(getKqCommerceStockQuality(item)).toBe(quality);
    for (const channel of ["cbd-shop", "wholesale"] as const) {
      expect(quoteKqCommerce(state, item, channel)).toEqual(
        quoteKqCommerce(state, { ...stock, route, juryScore: quality }, channel));
    }
    expect(item.juryScore).toBe(juryScore);
    expect(lot.baseline.juryScore).toBe(juryScore);
  });

  it("keeps historical scores without storage and clamps quality to the commercial scale", () => {
    expect(getKqCommerceStockQuality({ juryScore: 8.5 })).toBe(8.5);
    expect(getKqCommerceStockQuality({ juryScore: 11 })).toBe(10);
    expect(getKqCommerceStockQuality({ juryScore: -1 })).toBe(0);
  });

  it("keeps fractional shop progress at database precision after crossing a partner threshold", () => {
    const large = { ...stock, initialUnits: 10000, remainingUnits: 10000, equivalentUnits: 10000, originalUnits: 10000 };
    for (const strength of [undefined, "merchant"] as const) {
      const fractional = { ...state, strength, shopPartners: 8, campaign: { ...state.campaign!, shopPartnersStart: 8, shopRecruitmentStart: 1000.1, shopChurnStart: 2000.1 } };
      const good = quoteKqCommerce(fractional, large, "cbd-shop");
      expect(good.shopRecruitmentAfter).toBe(strength === "merchant" ? 4000.1 : 1000.1);
      expect(good.shopPartnersAfter).toBe(9);
      const bad = quoteKqCommerce(fractional, { ...large, juryScore: 6.5 }, "cbd-shop");
      expect(bad.shopChurnAfter).toBe(2000.1);
      expect(bad.shopPartnersAfter).toBe(6);
      expect(JSON.parse(JSON.stringify(good)).shopRecruitmentAfter).toBe(strength === "merchant" ? 4000.1 : 1000.1);
    }
  });

  it("distinguishes satisfaction from actual customer gains and losses", () => {
    expect(quoteKqCommerce(state, stock, "online", "advised", 200)).toMatchObject({ satisfaction: "satisfied", clientsBefore: 100, clientsAfter: 100 });
    expect(quoteKqCommerce(state, stock, "online")).toMatchObject({ satisfaction: "satisfied", clientsBefore: 100, clientsAfter: 103 });
    expect(quoteKqCommerce(state, { ...stock, juryScore: 7.5 }, "online")).toMatchObject({ satisfaction: "neutral", clientsAfter: 100 });
    expect(quoteKqCommerce(state, { ...stock, juryScore: 6 }, "online")).toMatchObject({ satisfaction: "disappointed", clientsBefore: 100, clientsAfter: 89 });
    expect(quoteKqCommerce(state, stock, "cbd-shop")).toMatchObject({ satisfaction: "satisfied", clientsAfter: 100 });
    expect(quoteKqCommerce(state, { ...stock, juryScore: 6.5 }, "cbd-shop")).toMatchObject({ satisfaction: "disappointed", clientsAfter: 100 });
    expect(quoteKqCommerce(state, { ...stock, juryScore: 0 }, "wholesale")).toMatchObject({ satisfaction: "not-applicable", clientsAfter: 100 });
  });
  it("prices shop quality and the frozen partner network without outranking direct sales", () => {
    const expected = [[6.5,40],[7,45],[8,50],[9,55]];
    for (const [juryScore,percent] of expected) {
      expect(quoteKqCommerce(state,{...stock,juryScore},"cbd-shop").shopPricePercent).toBe(percent);
      const established={...state,shopPartners:20,campaign:{...state.campaign!,shopPartnersStart:20}};
      const shop=quoteKqCommerce(established,{...stock,juryScore},"cbd-shop");
      expect(shop.shopPricePercent).toBe(percent+4);
      expect(shop.unitCents).toBeLessThan(quoteKqCommerce(established,{...stock,juryScore},"online","discovery").unitCents);
    }
    expect(quoteKqCommerce(state,{...stock,route:"dry-sift",juryScore:8.5},"cbd-shop").shopPricePercent).toBe(45);
    expect(quoteKqCommerce(state,{...stock,route:"dry-sift",juryScore:9},"cbd-shop").shopPricePercent).toBe(50);
    expect(quoteKqCommerce(state,{...stock,route:"dry-sift",juryScore:9.5},"cbd-shop").shopPricePercent).toBe(55);
  });
  it("carries small deliveries across cycles, caps recruitment and keeps prospecting possible", () => {
    const first=quoteKqCommerce(state,stock,"cbd-shop");
    expect(first).toMatchObject({shopPartnersAfter:0,shopRecruitmentAfter:4800});
    const next={...state,shopRecruitment:4800,campaign:{...state.campaign!,shopRecruitmentStart:4800}};
    expect(quoteKqCommerce(next,stock,"cbd-shop")).toMatchObject({shopPartnersAfter:1,shopRecruitmentAfter:3600});
    const large={...stock,initialUnits:10000,remainingUnits:10000,equivalentUnits:10000,originalUnits:10000};
    const full=quoteKqCommerce(state,large,"cbd-shop");
    expect(full.maxUnits).toBe(4000);expect(full.shopPartnersAfter).toBe(1);
    const established={...state,shopPartners:20,campaign:{...state.campaign!,shopPartnersStart:20}};
    expect(quoteKqCommerce(established,large,"cbd-shop")).toMatchObject({maxUnits:9000,shopPartnersAfter:21});
    expect(quoteKqCommerce(established,{...large,juryScore:6.5},"cbd-shop").shopPartnersAfter).toBe(15);
  });
  it("does not lose a whole partner for a tiny bad sale or increase prices by splitting a lot", () => {
    const established={...state,shopPartners:4,campaign:{...state.campaign!,shopPartnersStart:4}};
    const bad={...stock,juryScore:6.5};
    expect(quoteKqCommerce(established,bad,"cbd-shop","advised",1).shopPartnersAfter).toBe(4);
    const whole=quoteKqCommerce(established,bad,"cbd-shop");
    const s=structuredClone(established), item=structuredClone(bad);let income=0;
    for(let i=0;i<1200;i++){const q=quoteKqCommerce(s,item,"cbd-shop","advised",1);income+=q.payoutCents;consume(s,item,q);}
    expect(s.shopPartners).toBe(whole.shopPartnersAfter);expect(s.shopChurn).toBe(whole.shopChurnAfter);expect(income).toBe(whole.payoutCents);
    expect(quoteKqCommerce(s,stock,"cbd-shop").shopPricePercent).toBe(57);
    for(const channel of ["online","wholesale"] as const)expect(quoteKqCommerce(s,stock,channel).shopPartnersAfter).toBe(s.shopPartners);
  });
  it("has distinct professional tariffs independent of reputation and the chosen online price", () => {
    expect(quoteKqCommerce(state, stock, "cbd-shop").unitCents).toBe(99);
    expect(quoteKqCommerce(state, stock, "wholesale").unitCents).toBe(68.4);
    expect(quoteKqCommerce({ ...state, reputation: 0 }, stock, "cbd-shop", "premium").unitCents).toBe(99);
    expect(quoteKqCommerce({ ...state, reputation: 3000 }, stock, "wholesale", "premium").unitCents).toBe(68.4);
  });
  it("requires both the computer and a paid cycle online, with no such barrier for wholesalers", () => {
    expect(quoteKqCommerce({ ...state, computerOwned: false }, stock, "online").maxUnits).toBe(0);
    expect(quoteKqCommerce({ ...state, campaign: { ...state.campaign!, internetPaid: false } }, stock, "online").maxUnits).toBe(0);
    expect(quoteKqCommerce({ ...state, computerOwned: false, campaign: null }, stock, "wholesale").maxUnits).toBe(1200);
  });
  it("preserves the lower clearance price for poor raw flowers without reputation", () => {
    const bad = { ...stock, juryScore: 0 };
    expect(quoteKqCommerce(state, bad, "online").maxUnits).toBe(0);
    expect(quoteKqCommerce(state, bad, "cbd-shop").maxUnits).toBe(0);
    expect(quoteKqCommerce(state, bad, "wholesale")).toMatchObject({ maxUnits: 1200, unitCents: 54, reputationDelta: 0 });
    expect(quoteKqCommerce(state, { ...stock, juryScore: 6.5 }, "cbd-shop").unitCents).toBe(72);
  });
  it("covers a 100 g starter session at commercial flower quality while keeping retail more rewarding", () => {
    const cycleCost = KQ_LAB_ANALYSIS_CENTS + quoteKqEnergy([...KQ_STARTING_EQUIPMENT_CODES]).totalCents;
    for (const juryScore of [6.5, 7, 8, 9.2]) for (const [event, expectedUnitCents] of [["normal", 68.4], ["promotion", 63], ["restock", 70.2]] as const) {
      const account = { ...state, reputation: 0, clients: 0, campaign: { ...state.campaign!, event, reputation: 0, clientsStart: 0 } };
      const item = { ...stock, juryScore, initialUnits: 1000, remainingUnits: 1000, equivalentUnits: 1000, originalUnits: 1000 };
      const wholesale = quoteKqCommerce(account, item, "wholesale");
      const retail = quoteKqCommerce(account, item, "cbd-shop");
      expect(wholesale).toMatchObject({ reason: null, unitCents: expectedUnitCents, reputationDelta: 0, clientsAfter: 0 });
      expect(wholesale.payoutCents - getKqSaleVatCents(wholesale.payoutCents, 0) - cycleCost).toBeGreaterThan(0);
      expect(retail.payoutCents).toBeGreaterThan(wholesale.payoutCents);
    }
  });
  it("does not subsidize poor flowers, extracts or biomass, including a lot degraded below the threshold", () => {
    for (const [event, oldPercent] of [["normal", 30], ["promotion", 25], ["restock", 33]] as const) {
      const account = { ...state, campaign: { ...state.campaign!, event } };
      for (const item of [{ ...stock, juryScore: 6.49 }, { ...stock, route: "dry-sift" as const }, { ...stock, route: "rosin-trial" as const }]) {
        expect(quoteKqCommerce(account, item, "wholesale").unitCents).toBe(180 * oldPercent / 100);
      }
      expect(quoteKqCommerce(account, { ...stock, route: "biomass", baseUnitCents: 30 }, "wholesale").unitCents).toBe(30);
    }
    const origin = Date.parse("2026-10-10T12:00:00Z");
    const lot = createKqStorageLot({ flowerId: stock.flowerId, harvestedAt: new Date(origin).toISOString(),
      baseline: { varietyCode: "TEST", juryScore: 6.6, aroma: 90, care: createKqCareState() } });
    const storage = projectKqStorageLot(lot, origin + 60 * KQ_GAME_DAY_MS);
    expect(quoteKqCommerce(state, { ...stock, juryScore: 6.6, storage }, "wholesale").unitCents).toBe(54);
    const cycleCost = KQ_LAB_ANALYSIS_CENTS + quoteKqEnergy([...KQ_STARTING_EQUIPMENT_CODES]).totalCents;
    for (const [route, baseUnitCents] of [["raw", 180], ["biomass", 30]] as const) {
      const poor = { ...stock, route, baseUnitCents, juryScore: 3, initialUnits: 1000, remainingUnits: 1000, equivalentUnits: 1000, originalUnits: 1000 };
      const offer = quoteKqCommerce(state, poor, "wholesale");
      expect(offer.payoutCents - getKqSaleVatCents(offer.payoutCents, 0) - cycleCost).toBeLessThan(0);
    }
  });
  it("preserves premium prices at high reputation without guaranteeing all stock will sell", () => {
    const large = { ...stock, initialUnits: 10000, remainingUnits: 10000, equivalentUnits: 10000, originalUnits: 10000 };
    const normal = quoteKqCommerce(state, large, "online", "premium");
    const weakMarket = { ...state, campaign: { ...state.campaign!, event: "promotion" }, ownVolumes: { raw: 10000 } };
    const saturated = quoteKqCommerce(weakMarket, large, "online", "premium");
    expect(saturated.unitCents).toBe(normal.unitCents);
    expect(saturated.maxUnits).toBeLessThan(normal.maxUnits);
    expect(normal.maxUnits).toBeLessThan(large.remainingUnits);
  });
  it("keeps the online unit price above the shop even at a low tariff in the worst market", () => {
    const saturated = { ...state, reputation: 0, ownVolumes: { raw: 10000 }, campaign: { ...state.campaign!, event: "promotion" } };
    for (const juryScore of [6.5, 7, 8, 9]) {
      const item = { ...stock, juryScore };
      expect(quoteKqCommerce(saturated, item, "online", "discovery").unitCents).toBeGreaterThan(quoteKqCommerce(saturated, item, "cbd-shop").unitCents);
    }
  });
  it("shares demand across all lots and policies; another listing cannot reset the quota", () => {
    const s = structuredClone({ ...state, campaign: { ...state.campaign!, reputation: 0, clientsStart: 0 } });
    const item = structuredClone(stock);
    const first = quoteKqCommerce(s, item, "online");
    consume(s, item, first);
    expect(quoteKqCommerce(s, { ...stock, id: "second" }, "online", "discovery").maxUnits).toBe(0);
    expect(quoteKqCommerce(s, item, "cbd-shop").maxUnits).toBeGreaterThan(0);
    expect(getKqCommerceCapacity(1500).baseUnits).toBe(2000);
  });
  it("does not create extra reputation, income or clients when splitting a sale", () => {
    for (const strength of [undefined, "merchant"] as const) for (const channel of ["online", "cbd-shop", "wholesale"] as const) {
      const whole = quoteKqCommerce({ ...state, strength }, stock, channel, "advised", 300);
      const s = structuredClone({ ...state, strength }), item = structuredClone(stock);
      let money = 0, reputation = 0;
      for (let i = 0; i < 300; i++) { const q = quoteKqCommerce(s, item, channel, "advised", 1); money += q.payoutCents; reputation += q.reputationDelta; consume(s, item, q); }
      expect(money).toBe(whole.payoutCents); expect(reputation).toBe(whole.reputationDelta);
      expect(s.clients).toBe(whole.clientsAfter);
    }
  });
  it("sums fractional cents across different channels and prices", () => {
    const s = structuredClone(state), item = { ...stock, baseUnitCents: 177.777777 };
    let exact = 0, paid = 0;
    for (let i = 0; i < 80; i++) {
      const q = quoteKqCommerce(s, item, i % 2 ? "online" : "cbd-shop", i % 3 ? "premium" : "discovery", 1);
      exact += q.unitCents / 10; paid += q.payoutCents; consume(s, item, q);
    }
    expect(paid).toBe(Math.round(exact));
  });
  it("weights customer losses by actual online volume, caps losses and preserves clients offline", () => {
    const bad = { ...stock, juryScore: 6 };
    const one = quoteKqCommerce(state, bad, "online", "advised", 1);
    const many = quoteKqCommerce(state, bad, "online");
    expect(one.clientsAfter).toBe(100);
    expect(many.clientsAfter).toBeLessThan(100);
    expect(many.clientsAfter).toBeGreaterThanOrEqual(75);
    expect(quoteKqCommerce(state, bad, "wholesale").clientsAfter).toBe(100);
    const s = structuredClone(state), item = structuredClone(bad); const units = many.units;
    for (let i = 0; i < units; i++) consume(s, item, quoteKqCommerce(s, item, "online", "advised", 1));
    expect(s.clients).toBe(many.clientsAfter);
  });
  it("keeps a prospect market at zero clients and caps client growth per campaign", () => {
    const s = { ...state, clients: 0, campaign: { ...state.campaign!, clientsStart: 0 } };
    const q = quoteKqCommerce(s, stock, "online");
    expect(q.maxUnits).toBeGreaterThan(0); expect(q.clientsAfter).toBeLessThanOrEqual(5);
  });
  it("compares concentrates using their input allocation and keeps returned stock units integral", () => {
    const hash = { ...stock, route: "dry-sift" as const, initialUnits: 216, remainingUnits: 216, baseUnitCents: 1600 };
    const q = quoteKqCommerce(state, hash, "cbd-shop", "advised", 108);
    expect(q.equivalentSold).toBe(600); expect(q.shopCost).toBe(600);
    expect(q.units).toBe(108); expect(Number.isSafeInteger(q.payoutCents)).toBe(true);
  });
});


describe("real-time shared demand", () => {
  const noon = Date.parse("2026-09-15T12:00:00Z");
  const hour = 3600000;
  const initial = () => ({ ...structuredClone(state), reputation: 312, clients: 0,
    campaign: { ...structuredClone(state.campaign!), reputation: 312, clientsStart: 0 },
    demand: { serverNow: new Date(noon).toISOString(), updatedAt: new Date(noon).toISOString(), onlineDebt: 1, shopDebt: 1, growthResetsAt: new Date(noon + 24 * hour).toISOString() } });
  const large = { ...stock, initialUnits: 10000, remainingUnits: 10000, equivalentUnits: 10000, originalUnits: 10000 };
  it("refills online in four hours, shops in twelve, without completing a culture", () => {
    const account = initial();
    expect(quoteKqCommerce(account, large, "online").maxUnits).toBe(0);
    expect(quoteKqCommerce(account, large, "online", "advised", undefined, noon + hour).maxUnits).toBe(225);
    expect(quoteKqCommerce(account, large, "online", "advised", undefined, noon + 4 * hour).maxUnits).toBe(900);
    expect(quoteKqCommerce(account, large, "cbd-shop", "advised", undefined, noon + 6 * hour).maxUnits).toBe(2000);
    expect(quoteKqCommerce(account, large, "cbd-shop", "advised", undefined, noon + 12 * hour).maxUnits).toBe(4000);
  });
  it("caps offline accumulation, clamps backward time, and trusts the server timestamp by default", () => {
    const account = initial();
    expect(getKqCommerceReplenishment(account, "online", noon - hour)?.availableFraction).toBe(0);
    expect(getKqCommerceReplenishment(account, "online", noon + 240 * hour)?.availableFraction).toBe(1);
    account.demand.serverNow = new Date(noon + hour).toISOString();
    expect(getKqCommerceReplenishment(account, "online")?.remainingMs).toBe(3 * hour);
  });
  it("does not reset either balance when changing harvest or lot", () => {
    const account = initial();
    account.campaign.id = "another-harvest";
    account.campaign.directUsed = 0;
    for (const item of [large, { ...large, id: "another-lot", route: "dry-sift" as const }]) {
      expect(quoteKqCommerce(account, item, "online").units).toBe(0);
      expect(quoteKqCommerce(account, item, "cbd-shop").units).toBe(0);
    }
  });
  it("converts shared equivalent mass to transformed product units", () => {
    const account = initial();
    const hash = { ...large, route: "dry-sift" as const, initialUnits: 2000, remainingUnits: 2000 };
    expect(quoteKqCommerce(account, hash, "cbd-shop", "advised", undefined, noon + 6 * hour).units).toBe(400);
    expect(quoteKqCommerce(account, hash, "cbd-shop", "advised", undefined, noon + 6 * hour).shopCost).toBe(2000);
  });
  it("increases merchant throughput by 50% without changing refill duration", () => {
    const account = { ...initial(), strength: "merchant" as const };
    expect(quoteKqCommerce(account, large, "online", "advised", undefined, noon + hour).units).toBe(337);
    expect(getKqCommerceReplenishment(account, "online", noon + hour)?.remainingMs).toBe(3 * hour);
  });
  it("preserves quality refusals and immediate wholesale with empty demand", () => {
    const account = initial();
    const poor = { ...large, juryScore: 4 };
    expect(quoteKqCommerce(account, poor, "online", "advised", undefined, noon + 24 * hour).units).toBe(0);
    expect(quoteKqCommerce(account, poor, "cbd-shop", "advised", undefined, noon + 24 * hour).units).toBe(0);
    expect(quoteKqCommerce(account, poor, "wholesale").units).toBe(large.remainingUnits);
  });
  it("keeps price and sale rounding stable as time passes for a fixed quantity", () => {
    const account = initial();
    const early = quoteKqCommerce(account, large, "online", "premium", 50, noon + hour);
    const later = quoteKqCommerce(account, large, "online", "premium", 50, noon + 2 * hour);
    expect(later.payoutCents).toBe(early.payoutCents);
    expect(later.directCost).toBe(early.directCost);
    expect(later.maxUnits).toBeGreaterThan(early.maxUnits);
  });
  it("retains the recruitment ceiling when orders refill within the same growth period", () => {
    const account = initial(); account.campaign.goodUnits = 900; account.clients = 5;
    account.campaign.shopGoodUnits = 6000; account.shopPartners = 1;
    const online = quoteKqCommerce(account, large, "online", "advised", undefined, noon + 4 * hour);
    const shops = quoteKqCommerce(account, large, "cbd-shop", "advised", undefined, noon + 12 * hour);
    expect(online.clientsAfter).toBe(5); expect(shops.shopPartnersAfter).toBe(1);
  });
});
