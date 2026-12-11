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

/** Resume bookmarked rooms and activities in the 3D village. */
export function normalizeKqVillageLocation(search: string): string {
  const params = new URLSearchParams(search);
  const worlds = params.getAll("world");
  const legacyWorld = worlds.length > 1 || (worlds.length === 1 && worlds[0] !== "3d");
  const movedAccounts = params.get("view") === "treasury" && params.get("pole") === "accounting";
  const retiredDiscussion = params.has("discussion");
  if (!legacyWorld && !params.has("room") && !movedAccounts && !retiredDiscussion) return search;
  params.delete("discussion");
  if (legacyWorld) params.set("world", "3d");
  const room = params.get("room");
  if (params.get("view") === "hub" && isIsometricBuilding(room)) {
    if (!legacyWorld && !retiredDiscussion && params.getAll("room").length === 1) return search;
    params.set("room", room);
  } else {
    const view = isIsometricBuilding(room) ? BUILDING_VIEWS[room] : room === "warehouse" ? "workshop" : room === "collection" ? "school" : undefined;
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
