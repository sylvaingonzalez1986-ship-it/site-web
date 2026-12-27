export const BUILDING_VIEWS = {
  drying: "workshop", storage: "workshop", bank: "treasury", office: "staff", market: "market", missions: "missions", arena: "arena", shop: "shop",
} as const;

export type IsometricBuilding = keyof typeof BUILDING_VIEWS;

export function isIsometricBuilding(id: string | null): id is IsometricBuilding {
  return id !== null && Object.hasOwn(BUILDING_VIEWS, id);
}

export const POST_HARVEST_ROOMS = { drying: "Le Séchoir", storage: "Le Stockage" } as const;

export function isPostHarvestRoom(id: string | null | undefined): id is keyof typeof POST_HARVEST_ROOMS {
  return typeof id === "string" && Object.hasOwn(POST_HARVEST_ROOMS, id);
}

export function buildingForActivity(view: string): IsometricBuilding | undefined {
  if (view === "social") return "market";
  return (Object.keys(BUILDING_VIEWS) as IsometricBuilding[]).find(id => !isPostHarvestRoom(id) && BUILDING_VIEWS[id] === view);
}

export function buildingRoomHref(id: IsometricBuilding) {
  return `/arene/placard?view=hub&room=${id}`;
}

/** Opening the overview of a resident hub is a local panel transition, even
 * when legacy "?view=hub" is canonicalized. Rooms and other activities still
 * use ordinary navigation feedback. */
export function isKqResidentOverviewNavigation(search: string, nextView: string, showOverview: boolean): boolean {
  const params = new URLSearchParams(search);
  const current = params.get("view");
  return showOverview && nextView === "hub" && (current === null || current === "hub")
    && !params.has("room") && !params.has("support");
}

/** Resume bookmarked rooms and activities in the 3D village. */
export function normalizeKqVillageLocation(search: string): string {
  const params = new URLSearchParams(search);
  const worlds = params.getAll("world");
  const legacyWorld = worlds.length > 1 || (worlds.length === 1 && worlds[0] !== "3d");
  const movedAccounts = params.get("view") === "treasury" && params.get("pole") === "accounting";
  const retiredDiscussion = params.has("discussion");
  const movedComputer = params.get("equipment") === "COMPUTER" &&
    (params.get("view") === "workshop" || params.get("view") === "shop" && params.get("catalog") === "equipment");
  if (!legacyWorld && !params.has("room") && !movedAccounts && !retiredDiscussion && !movedComputer) return search;
  if (movedComputer) {
    params.set("view", "market");
    params.set("section", "management");
    params.set("business", "site");
    for (const key of ["equipment", "catalog", "workshop"]) params.delete(key);
    if (params.get("from") === "market") {
      const returnSection = params.get("fromSection");
      if (returnSection === "sales" || returnSection === "dashboard") params.set("computerReturn", returnSection);
      for (const [source, target] of [["fromFlower", "flower"], ["fromLot", "lot"], ["fromListing", "listing"]]) {
        const value = params.get(source);
        if (value) params.set(target, value);
      }
      for (const key of ["from", "fromSection", "fromFlower", "fromLot", "fromListing", "fromBusiness"]) params.delete(key);
    }
  }
  params.delete("discussion");
  if (legacyWorld) params.set("world", "3d");
  const room = params.get("room");
  if (params.get("view") === "hub" && isIsometricBuilding(room)) {
    if (!legacyWorld && !retiredDiscussion && params.getAll("room").length === 1) return search;
    params.set("room", room);
  } else {
    const view = isIsometricBuilding(room) ? BUILDING_VIEWS[room] : room === "warehouse" ? "workshop" : room === "collection" ? "competition" : undefined;
    params.delete("room");
    if (!params.has("view") && view) {
      params.set("view", view);
      if (isPostHarvestRoom(room)) params.set("section", room);
    }
  }
  if (params.get("view") === "treasury" && params.get("pole") === "accounting") {
    params.set("view", "staff");
    params.set("section", "accounting");
    params.delete("pole");
    if (params.get("fromRoom") === "bank") params.set("fromRoom", "office");
  }
  const next = params.toString();
  return next ? `?${next}` : "";
}
