import { describe, expect, it } from "vitest";
import { parseChanvrierProfile, getChanvrierStartingXp, CHANVRIER_STRENGTHS, CHANVRIER_APPEARANCE_OPTIONS, getChanvrierAppearance, getChanvrierColors } from "./arena-chanvrier";
import { CHANVRIER_BRETON_OUTFITS } from "./chanvrier-wardrobe-catalog";
import { startKqGame, KQ_BUDDIES } from "./kanab-quest-game";
import { getKqMachineCondition } from "./kanab-quest-maintenance";
import { quoteKqCommerce, type KqCommerceState, type KqCommerceStock } from "./kanab-quest-commerce";
const profile = { nickname: "Chanvrier29", gender: "female", skin: "brown", clothing: "teal", strength: "green-thumb" };
const stock: KqCommerceStock = { id: "stock", flowerId: "flower", name: "Lot", route: "raw", batchRoute: "raw", juryScore: 9, initialUnits: 10000, remainingUnits: 10000, equivalentUnits: 10000, originalUnits: 10000, baseUnitCents: 180, repExact: 0, repRounded: 0, professionalUnits: 0, counted: false };
const state: KqCommerceState = { revision: 0, cashCents: 100000, reputation: 200, clients: 20, computerOwned: true, internetRenew: true,
  campaign: { id: "cycle", revision: 0, reputation: 200, clientsStart: 20, event: "normal", internetPaid: true, directUsed: 0, shopUsed: 0, goodUnits: 0, disappointmentUnits: 0 }, stocks: [stock], receipts: [], marketVolumes: {}, ownVolumes: {}, routeSales: {} };
describe("chanvrier choices and benefits", () => {
  it("accepts only the four strengths and curated appearance, without trusting extra fields", () => {
    for (const choice of CHANVRIER_STRENGTHS) expect(parseChanvrierProfile({ ...profile, strength: choice.code, cash: 999999, userId: "someone" })).toEqual({ ...profile, strength: choice.code });
    for (const change of [{ nickname: "<script>" }, { nickname: "aa" }, { gender: "unknown" }, { strength: "all" }, { skin: "url(x)" }, { clothing: "red" }]) expect(parseChanvrierProfile({ ...profile, ...change })).toBeNull();
  });
  it("adds two XP to every Buddie rarity without changing its existing XP bonus", () => {
    for (const buddie of KQ_BUDDIES) {
      const normal = startKqGame(15, { varietyCode: buddie.code, startingXp: 1 });
      const boosted = startKqGame(15, { varietyCode: buddie.code, startingXp: 1 + getChanvrierStartingXp("green-thumb") });
      expect(boosted.xp).toBe(normal.xp + 2);
      expect(normal.xp).toBe(1 + buddie.advantageLevel);
    }
    expect(getChanvrierStartingXp("treasurer")).toBe(0);
  });
  it.each([6.50, 6.60, 7])("checks the merchant description against current raw offers at %s", juryScore => {
    const bulk = { ...stock, juryScore, initialUnits: 8000, remainingUnits: 8000, equivalentUnits: 8000, originalUnits: 8000 };
    const online = { version: 1 } as KqCommerceState["online"];
    for (const {code, description} of CHANVRIER_STRENGTHS) {
      const current = { ...state, strength: code, online };
      const shop = quoteKqCommerce(current, bulk, "cbd-shop", "advised", 1000);
      expect(shop.payoutCents).toBe(30000);
      expect(shop.maxUnits).toBe(code === "merchant" ? 6000 : 4000);
      expect(quoteKqCommerce(current,bulk,"wholesale","advised",1000).payoutCents).toBe(21000);
      const wholesale = { remainingEquivalentUnits:0, capacityEquivalentUnits:1000, resetsAt:null };
      expect(quoteKqCommerce({ ...current, wholesale },bulk,"wholesale").units).toBe(0);
      if (code === "merchant") {
        expect(description).toContain("300 € TTC");
        expect(description).toContain("quota");
      }
    }
  });
  it("retains the old price multiplier for legacy snapshots without online v1", () => {
    for (const channel of ["online", "cbd-shop"] as const) {
      const usual = quoteKqCommerce(state, stock, channel);
      const boosted = quoteKqCommerce({ ...state, strength: "merchant" }, stock, channel);
      expect(boosted.maxUnits).toBeGreaterThanOrEqual(Math.floor(usual.maxUnits * 1.5));
      expect(boosted.unitCents).toBeCloseTo(usual.unitCents * 1.5, 5);
      expect(quoteKqCommerce({ ...state, strength: "merchant" }, { ...stock, juryScore: 3 }, channel).maxUnits).toBe(0);
    }
    const wholesale = quoteKqCommerce(state, stock, "wholesale"); const boosted = quoteKqCommerce({ ...state, strength: "merchant" }, stock, "wholesale"); expect(boosted.maxUnits).toBe(wholesale.maxUnits); expect(boosted.payoutCents).toBe(wholesale.payoutCents * 1.5);
  });
  it("recruits 1.5 times as fast for an identical good delivery and does not protect bad quality", () => {
    const online = quoteKqCommerce(state, stock, "online", "advised", 360);
    const commercial = quoteKqCommerce({ ...state, strength: "merchant" }, stock, "online", "advised", 360);
    expect(commercial.clientsAfter - state.clients).toBe(1.5 * (online.clientsAfter - state.clients));
    expect(quoteKqCommerce({ ...state, strength: "merchant" }, stock, "cbd-shop").shopPartnersAfter).toBe(1);
    for (const strength of [undefined, "merchant"] as const) expect(quoteKqCommerce({ ...state, strength }, { ...stock, juryScore: 6 }, "online", "advised").clientsAfter).toBeLessThan(state.clients);
  });
  it("does not reward splitting good shop deliveries into many transactions", () => {
    const whole = quoteKqCommerce({ ...state, strength: "merchant" }, stock, "cbd-shop", "advised", 1000);
    const partial = structuredClone({ ...state, strength: "merchant" as const });
    let last = whole;
    for (let n = 0; n < 10; n++) {
      last = quoteKqCommerce(partial, stock, "cbd-shop", "advised", 100);
      partial.shopPartners = last.shopPartnersAfter; partial.shopRecruitment = last.shopRecruitmentAfter;
      partial.campaign!.shopGoodUnits = last.shopGoodUnitsAfter; partial.campaign!.shopUsed += last.shopCost;
    }
    expect(last.shopPartnersAfter).toBe(whole.shopPartnersAfter);
    expect(last.shopRecruitmentAfter).toBe(whole.shopRecruitmentAfter);
  });
});
describe("machine maintenance", () => {
  it("stops standard machines at 10 cycles and improved machines at 20", () => {
    expect(getKqMachineCondition("PRESS-0600", 1, 9)).toMatchObject({ remaining: 1, due: false });
    expect(getKqMachineCondition("PRESS-0600", 1, 10)).toMatchObject({ remaining: 0, due: true });
    expect(getKqMachineCondition("PRESS-0600", 5, 19)).toMatchObject({ remaining: 1, due: false });
    expect(getKqMachineCondition("PRESS-0600", 5, 20)).toMatchObject({ remaining: 0, due: true });
    expect(getKqMachineCondition("FREEZE-DRYER", 1, 19)?.interval).toBe(20);
    expect(getKqMachineCondition("LED-300", 1, 15)).toBeNull();
    expect(getKqMachineCondition("SIFT-TRAY", 1, 10)).toMatchObject({ due: true, interval: 10, repairCents: 20_000 });
  });
  it("makes the same repair free for the handyperson and keeps wear", () => {
    const normal = getKqMachineCondition("PRESS-0600", 1, 10, 3)!;
    const free = getKqMachineCondition("PRESS-0600", 1, 10, 3, "handyperson");
    expect(normal.repairCents).toBe(20_000);
    expect(free).toEqual({ ...normal, repairCents: 0 });
    expect(getKqMachineCondition("FREEZE-DRYER", 10, 20)?.repairCents).toBe(20000);
  });
});

describe("independent appearance choices", () => {
  it("persists stripes independently of accents and derives contrast for older profiles", () => {
    const appearance = { ...getChanvrierAppearance({ gender: "female" }), top: "mariniere", accessory: "neckerchief",
      dyes: { top: "#f5e3be", accent: "#B14B42" } } as const;
    const legacy = parseChanvrierProfile({ ...profile, appearance })!;
    expect(legacy.appearance?.dyes).toEqual({ top: "#f5e3be", accent: "#b14b42" });
    expect(getChanvrierColors(legacy)).toMatchObject({ stripe: "#204858", accent: "#b14b42" });

    const tinted = parseChanvrierProfile({ ...profile, appearance: { ...appearance, dyes: { ...appearance.dyes, stripe: "#D79B38" } } })!;
    expect(tinted.appearance?.dyes).toEqual({ top: "#f5e3be", accent: "#b14b42", stripe: "#d79b38" });
    expect(getChanvrierColors(tinted)).toMatchObject({ stripe: "#d79b38", accent: "#b14b42" });
    expect(parseChanvrierProfile({ ...profile, appearance: { ...appearance, dyes: { stripe: "yellow" } } })).toBeNull();
  });

  it("keeps dye zones and underlying pieces across a JSON round trip for each Breton outfit", () => {
    for (const kit of CHANVRIER_BRETON_OUTFITS) {
      const appearance = { ...getChanvrierAppearance({gender:"female"}), hair:"braids", ...kit.appearance,
        dyes:{ ...kit.appearance.dyes, eyes:"#1a8272", hair:"#684265" } };
      const saved = parseChanvrierProfile(JSON.parse(JSON.stringify({...profile, clothing:kit.clothing, appearance})))!;
      expect(saved.appearance).toEqual(appearance);
      expect(getChanvrierColors(saved)).toMatchObject(appearance.dyes);
      expect(saved.strength).toBe(profile.strength);
    }
  });

  it("rejects unsupported versions, incomplete v2 records and invalid dye parameters", () => {
    const base = getChanvrierAppearance({gender:"female"});
    for (const appearance of [{version:2}, {...base, version:3}, {...base,dyes:{top:"url(x)"}}, {...base,dyes:{wallet:"#ffffff"}}]) {
      expect(parseChanvrierProfile({...profile,appearance})).toBeNull();
    }
    expect(parseChanvrierProfile({...profile,appearance:{version:1, hair:"long"}})?.appearance).toEqual({...base,hair:"long"});
  });
  it("preserves old profiles and fills the new default appearance", () => {
    const legacy = parseChanvrierProfile(profile)!;
    expect(legacy).toEqual(profile);
    expect(getChanvrierAppearance(legacy)).toMatchObject({ hair: "bob", face: "oval", top: "overalls" });
  });
  it("round-trips every choice independently for both silhouettes", () => {
    for (const gender of ["male", "female"] as const) {
      const base = { ...profile, gender, appearance: getChanvrierAppearance({ gender }) };
      for (const [key, choices] of Object.entries(CHANVRIER_APPEARANCE_OPTIONS)) for (const choice of choices) {
        const input = { ...base, appearance: { ...base.appearance, [key]: choice.code } };
        expect(parseChanvrierProfile(input)).toEqual(input);
      }
    }
  });
  it("rejects malformed choices and strips untrusted appearance fields", () => {
    for (const appearance of [null, [], "x", { hair: "unknown" }, { top: null }, { eyes: 42 }, { hairColor: "url(x)" }]) {
      expect(parseChanvrierProfile({ ...profile, appearance })).toBeNull();
    }
    expect(parseChanvrierProfile({ ...profile, appearance: { hair: "afro", cash: 100000 } })?.appearance).toEqual({ ...getChanvrierAppearance({ gender: "female" }), hair: "afro" });
  });
});
