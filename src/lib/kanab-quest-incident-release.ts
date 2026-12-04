/** Production enables new zoned games. Preview and local runs require an explicit opt-in. */
export function kqLivingIncidentsEnabled(override: string | undefined, vercelEnvironment: string | undefined) {
  return override === "1" || (override === undefined && vercelEnvironment === "production");
}
