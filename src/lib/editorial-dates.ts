// Dates de relecture attestées : ne pas les actualiser à chaque build.
export const CBD_BRETON_LAST_REVIEWED = "2026-12-06";
export const CBD_NATUREL_LAST_REVIEWED = "2026-11-19";
export const CBD_LAB_ANALYSIS_LAST_REVIEWED = "2026-08-22";

export function formatEditorialDate(date: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}
