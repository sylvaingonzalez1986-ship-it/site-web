export const KQ_MAINTENANCE_TITLE = "Kanab Quest est en maintenance";
export const KQ_MAINTENANCE_MESSAGE = "Le jeu s’améliore. On revient très vite !";

/** Temporary release switch: set KQ_GAME_MAINTENANCE=false when the tested game reopens. */
export function isKqMaintenanceEnabled(): boolean {
  return process.env.KQ_GAME_MAINTENANCE?.trim().toLowerCase() !== "false";
}

export function isKqMaintenancePlayEntry(params: { mode?: string; vue?: string }): boolean {
  return (params.vue ?? params.mode) === "jouer";
}
