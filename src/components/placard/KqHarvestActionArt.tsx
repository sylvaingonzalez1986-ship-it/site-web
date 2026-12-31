import Image from "next/image";
import { KQ_STORAGE_CONTAINER_ARTWORK } from "@/lib/kanab-quest-storage-artwork";
import { KqGestureArt } from "./KqGestureArt";
import { KqPrintedArt } from "./KqPrintedArt";
import styles from "./KqHarvestActionArt.module.css";

const gestures = { storage: "ranger", trim: "taille", market: "vendre", jury: "jury" } as const;
type Gesture = keyof typeof gestures | "drying" | "curing" | "arena" | "harvest";

/** The same visual cue follows the action from the list to the selected lot. */
export function KqHarvestActionArt({ gesture }: { gesture: Gesture }) {
  return <span className={styles.art} aria-hidden="true" data-harvest-art={gesture}>
    {gesture === "arena" || gesture === "harvest" ? <KqPrintedArt kind={gesture} variant="destination" />
      : gesture === "drying" || gesture === "curing"
        ? <Image src={gesture === "drying" ? "/placard/equipment-sylvain-v1/drying-1.webp" : KQ_STORAGE_CONTAINER_ARTWORK["GLASS-3L"].src}
            width={76} height={76} sizes="76px" alt="" />
        : <KqGestureArt kind={gestures[gesture]} size={76} />}
  </span>;
}
