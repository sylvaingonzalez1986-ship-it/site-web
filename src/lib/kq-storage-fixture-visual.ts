import { getKqWarehouseDevice } from "./kanab-quest-warehouse-catalog";

/** Approximate visual scale in metres, not capacities, reservations or inventory.
 * One representative fixture per installed post, including multi-cell posts. */
export const KQ_STORAGE_FIXTURE_VISUAL = {
  compactShelf: { kind: "shelf", label: "Étagère à bocaux", width: .80, depth: .38, height: 1.24, levels: [.23, .62, 1.01], jarsPerLevel: 3 },
  tallShelf: { kind: "shelf", label: "Rayonnage à bocaux", width: .86, depth: .44, height: 1.74, levels: [.27, .69, 1.11, 1.53], jarsPerLevel: 4 },
  // CurTec emboîtable 7260: Ø374 × 770 mm, tapered white HDPE, blue lid and dark handles.
  drums: { kind: "drums", label: "Fûts de stockage", diameter: .374, height: .770, lidHeight: .057, centres: [[-.24,-.24], [.24,-.24], [-.24,.24], [.24,.24]] },
  jar: { diameter: .115, height: .17 },
} as const;

export function getKqStorageFixtureVisual(code: string) {
  switch (getKqWarehouseDevice(code)?.zoneLayout?.art) {
    case "jars": return KQ_STORAGE_FIXTURE_VISUAL.compactShelf;
    case "shelf": return KQ_STORAGE_FIXTURE_VISUAL.tallShelf;
    case "drum": return KQ_STORAGE_FIXTURE_VISUAL.drums;
    default: return null;
  }
}
