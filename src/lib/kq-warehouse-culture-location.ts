/** Legacy player links open a zone or session inside the warehouse, never a second room. */
export function normalizeKqWarehouseCultureLocation(search: string): string {
  const params = new URLSearchParams(search);
  if (params.get("view") !== "game") return search;
  const opensCulture = ["zone", "run", "campaign", "focus"].some(key => Boolean(params.get(key)))
    || params.get("section") === "prepare";
  params.set("view", "workshop");
  if (opensCulture) params.set("culture", "1");
  else if (params.get("section") === "active") params.delete("section");
  return `?${params.toString()}`;
}
