import { describe, expect, it } from "vitest";
import { buildingForActivity, buildingRoomHref, normalizeKqVillageLocation, isKqResidentOverviewNavigation } from "./kanab-quest-world-mode";

describe("village links", () => {
  it("opens the six isometric rooms and keeps activity bookmarks precise", () => {
    for (const view of ["treasury", "staff", "market", "social", "missions", "arena", "shop"]) {
      const id = buildingForActivity(view)!;
      const { search } = new URL(buildingRoomHref(id), "https://example.test");
      expect(normalizeKqVillageLocation(search)).toBe(`?view=hub&room=${id}`);
      expect(normalizeKqVillageLocation(`${search}&world=2d`)).toBe(`${search}&world=3d`);
      expect(normalizeKqVillageLocation(`?view=${view}&room=${id}&section=test`)).toBe(`?view=${view}&section=test`);
    }
    expect(buildingForActivity("game")).toBeUndefined();
    expect(normalizeKqVillageLocation("?view=hub&room=unknown")).toBe("?view=hub");
  });
  it.each(["drying", "storage"] as const)("keeps %s distinct from the main warehouse", kind => {
    expect(normalizeKqVillageLocation(`?view=hub&room=${kind}`)).toBe(`?view=hub&room=${kind}`);
    expect(normalizeKqVillageLocation(`?room=${kind}`)).toBe(`?view=workshop&section=${kind}`);
    expect(buildingForActivity("workshop")).toBeUndefined();
  });
  it("resumes old room bookmarks at their activity", () => {
    const destinations = { warehouse: "workshop", bank: "treasury", office: "staff", market: "market", missions: "missions", arena: "arena", collection: "competition", shop: "shop" };
    for (const [room, view] of Object.entries(destinations)) {
      expect(normalizeKqVillageLocation(`?world=3d&room=${room}`)).toBe(`?world=3d&view=${view}`);
    }
    expect(normalizeKqVillageLocation("?world=3d&room=warehouse&view=game&zone=zone-a&run=run-a")).toBe("?world=3d&view=game&zone=zone-a&run=run-a");
    expect(normalizeKqVillageLocation("?room=bank&world=2d&view=treasury&pole=bank")).toBe("?world=3d&view=treasury&pole=bank");
    expect(normalizeKqVillageLocation("?world=3d&room=__proto__")).toBe("?world=3d");
    expect(normalizeKqVillageLocation("?room=unknown")).toBe("");
  });

  it("routes the retired room to the Dice Table without swallowing an explicit Encyclopedia bookmark", () => {
    expect(normalizeKqVillageLocation("?view=hub&room=collection")).toBe("?view=hub");
    expect(normalizeKqVillageLocation("?room=collection")).toBe("?view=competition");
    const lesson = normalizeKqVillageLocation("?view=school&section=learn&module=atelier&from=hub&room=collection");
    expect(lesson).toBe("?view=school&section=learn&module=atelier&from=hub");
    expect(normalizeKqVillageLocation(lesson)).toBe(lesson);
  });
  it("opens bookmarked accounts in Personnel and returns to the new office", () => {
    const query = normalizeKqVillageLocation("?view=treasury&pole=accounting&fromRoom=bank&guide=1");
    expect(Object.fromEntries(new URLSearchParams(query))).toEqual({ view: "staff", section: "accounting", fromRoom: "office", guide: "1" });
    expect(normalizeKqVillageLocation(query)).toBe(query);
    expect(normalizeKqVillageLocation("?room=bank&pole=accounting")).toBe("?view=staff&section=accounting");
  });

  it.each([
    ["?view=social&discussion=fil", "?view=social"],
    ["?view=school&section=learn&discussion=ancien&module=atelier&passage=exercice", "?view=school&section=learn&module=atelier&passage=exercice"],
    ["?view=hub&room=market&discussion=fil", "?view=hub&room=market"],
  ])("removes the retired discussion from %s and keeps the destination", (search, destination) => {
    expect(normalizeKqVillageLocation(search)).toBe(destination);
  });

  it.each(["world=2d", "world=3d&world=2d", "world=2d&world=3d", "world=", "world=unknown"])("replaces %s with a single 3D world and preserves activity context", world => {
    const params = new URLSearchParams(normalizeKqVillageLocation(`?view=game&${world}&zone=a%2Bb&zone=c`));
    expect(params.getAll("world")).toEqual(["3d"]);
    expect(params.get("view")).toBe("game");
    expect(params.getAll("zone")).toEqual(["a+b", "c"]);
  });

  it.each(["", "?view=game&zone=a%20b", "?view=hub&world=3d"])("preserves an ordinary village URL %j", search => {
    expect(normalizeKqVillageLocation(search)).toBe(search);
  });
});


describe("ancienne fiche ordinateur", () => {
  it.each(["workshop", "shop"])("ouvre Développer depuis %s et garde le lot", view => {
    const params = new URLSearchParams(normalizeKqVillageLocation(`?view=${view}&catalog=equipment&equipment=COMPUTER&from=market&fromSection=sales&fromFlower=flower-a&fromLot=lot-b`));
    expect(Object.fromEntries(params)).toEqual({ view: "market", section: "management", business: "site", computerReturn: "sales", flower: "flower-a", lot: "lot-b" });
  });
  it("laisse les vraies machines dans leur atelier", () => {
    const url = "?view=workshop&catalog=equipment&equipment=SIFT-TRAY&from=market";
    expect(normalizeKqVillageLocation(url)).toBe(url);
  });
});

it("only treats an already-resident hub overview as local navigation",()=>{
  expect(isKqResidentOverviewNavigation("?view=hub&world=3d","hub",true)).toBe(true);
  expect(isKqResidentOverviewNavigation("?world=3d","hub",true)).toBe(true);
  expect(isKqResidentOverviewNavigation("?view=hub&room=market","hub",true)).toBe(false);
  expect(isKqResidentOverviewNavigation("?support=1","hub",true)).toBe(false);
  expect(isKqResidentOverviewNavigation("?view=workshop","hub",true)).toBe(false);
  expect(isKqResidentOverviewNavigation("?view=hub","competition",false)).toBe(false);
  expect(isKqResidentOverviewNavigation("?view=hub","hub",false)).toBe(false);
});
