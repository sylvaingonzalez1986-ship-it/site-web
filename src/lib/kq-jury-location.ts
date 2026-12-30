/** Legacy flower-duel destinations become a per-lot jury entry.
 * The competition route is the separate cards-and-dice Arena. */
export function normalizeKqJuryLocation(search: string): string {
  const params = new URLSearchParams(search);
  if (params.get("view") !== "arena" && !(params.get("view") === "hub" && params.get("room") === "arena")) return search;
  const flower = params.get("flower") ?? params.get("fromFlower");
  params.set("view", "harvests");
  for (const key of ["room", "section", "fromRoom", "from", "fromSection", "fromFlower", "battle", "rival", "duel"]) params.delete(key);
  if (flower) {
    params.set("flower", flower);
    params.set("section", "storage");
    params.delete("filter");
  } else params.set("filter", "jury");
  return `?${params.toString()}`;
}
