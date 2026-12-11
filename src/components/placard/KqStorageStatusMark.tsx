import type { KqStorageCellStatus } from "@/lib/kq-storage-cell-view";
import styles from "./KqWarehousePostHarvest.module.css";

const shape: Record<KqStorageCellStatus, string> = {
  empty: "M-2.7 0H2.7",
  curing: "M0-3.1V0L2 1.4",
  ready: "M-2.8 0l1.8 1.9 3.8-4",
  mixed: "M-2.8-1.6H2.8m-5.6 3.2H2.8",
  unknown: "M-1.8-1.3a1.8 1.8 0 1 1 3.5.4C1.5.1 0 .45 0 1.4m0 1.3h.05",
};

export function KqStorageStatusGlyph({ status }: { status: KqStorageCellStatus }) {
  return <g className={styles.storageStatusGlyph} data-state={status} aria-hidden="true">
    <circle r="5.1" />
    <path d={shape[status]} />
  </g>;
}
