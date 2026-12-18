import { formatKqDryingGrams, getKqDryingInventory, type KqDryingInventoryLine } from "@/lib/kq-drying-inventory";
import type { KqStorageStockBreakdown } from "@/lib/kanab-quest-storage-breakdown";
import { KqProgressMeter } from "./KqVisuals";
import styles from "./KqDryingInventorySummary.module.css";

export function KqDryingInventorySummary({ lines, completeRead, installedDryGrams, storage }: {
  lines: readonly KqDryingInventoryLine[]; completeRead: boolean; installedDryGrams?: number;
  storage?: KqStorageStockBreakdown;
}) {
  const inventory = getKqDryingInventory(lines, completeRead, installedDryGrams, storage);
  const knownCount = (value: number) => completeRead ? String(value) : value ? `${value} relevé(s)` : "Indisponible";
  const weightNote = (group: typeof inventory.drying, kind: string) => group.grams === undefined
    ? group.count ? `Sec ${kind} : indisponible` : undefined
    : `${group.partial ? "Sous-total · " : ""}${formatKqDryingGrams(group.grams)} sec ${kind}`;
  return <section className={styles.summary} aria-label="Quantités au séchoir" data-drying-inventory>
    <dl className={styles.numbers}>
      <div><dt>En séchage</dt><dd>{knownCount(inventory.drying.count)} <small>lots</small> <small>{weightNote(inventory.drying, "attendu")}</small></dd></div>
      <div><dt>Prêts au séchoir</dt><dd>{knownCount(inventory.ready.count)} <small>lots sur support</small> <small>{weightNote(inventory.ready, "confirmé")}</small></dd></div>
      <div><dt>Au Stockage</dt><dd>{formatKqDryingGrams(inventory.stockGrams)} <small>équiv. fleur sèche, hors stock de l’équipe</small></dd></div>
    </dl>
    <div className={styles.capacity} data-drying-capacity-summary>
      {inventory.occupiedDryGrams !== undefined && installedDryGrams !== undefined && installedDryGrams > 0
        ? <KqProgressMeter label={inventory.partial ? "Réservation relevée · partielle" : "Supports occupés"}
            value={inventory.occupiedDryGrams} max={installedDryGrams}
            valueLabel={`${formatKqDryingGrams(inventory.occupiedDryGrams)} / ${formatKqDryingGrams(installedDryGrams)} équiv. sec`} />
        : <p>Occupation : {formatKqDryingGrams(inventory.occupiedDryGrams)} · capacité installée : {formatKqDryingGrams(installedDryGrams)} équiv. sec</p>}
      <small>Capacité libre : {formatKqDryingGrams(inventory.freeDryGrams)}{inventory.freeDryGrams !== undefined ? " équiv. sec" : ""}</small>
    </div>
    <details className={styles.detail}><summary>Détail du séchage</summary>
      <p>Le frais est simulé pour les fleurs du lot, sans tiges ni grandes feuilles. Les supports comptent en équivalent sec. Un lot prêt reste au séchoir jusqu’à son transfert effectif. La progression suit le temps et l’humidité affichée mesure l’air, pas l’eau des fleurs.</p>
    </details>
  </section>;
}
