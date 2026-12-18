export const KQ_INITIAL_BETA_GENERATION = "beta-initial";
export const KQ_LIVING_BED_BETA_GENERATION = "beta-conduite-v1";
export const KQ_BETA_GENERATION_CHANGED = "La bêta a changé. Recharge le jeu pour reprendre avec la nouvelle version.";
const gameKey = /^(?:kq[:-]|arena-(?:releve-|journey-|learning-entry-)|lcb:(?:warehouse-draft|culture-preparation):|chanvrier-editor:v1:)/;

export function getKqBetaGenerationStorageKey(ownerId: string): string {
  return `quarter-beta-generation:${encodeURIComponent(ownerId)}`;
}

/** Dropping a game draft must never touch a different owner, the tasting
 *  notebook, the reset acknowledgement, auth, or shopping state. */
export function synchronizeKqBetaGeneration(
  ownerId: string, generation: string, stores: Iterable<Storage>,
) {
  const owner = encodeURIComponent(ownerId);
  const marker = getKqBetaGenerationStorageKey(ownerId);
  for (const storage of stores) {
    try {
      const previous = storage.getItem(marker);
      if (previous === generation) continue;
      const requiresPurge = generation === KQ_LIVING_BED_BETA_GENERATION || (previous !== null && generation !== KQ_INITIAL_BETA_GENERATION);
      if (requiresPurge) {
        for (let index = storage.length - 1; index >= 0; index--) {
          const key = storage.key(index);
          if (!key || !gameKey.test(key) || !key.split(":").some(part => part === owner || part === ownerId)) continue;
          storage.removeItem(key);
        }
      }
      storage.setItem(marker, generation);
    } catch { /* The server continues to be authoritative if storage is blocked. */ }
  }
}

export function quarterBetaStorage(): Storage[] {
  const stores: Storage[] = [];
  for (const name of ["localStorage", "sessionStorage"] as const) {
    try { stores.push(window[name]); } catch { /* Privacy settings. */ }
  }
  return stores;
}
