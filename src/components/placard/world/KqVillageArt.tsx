import Image from "next/image";
import styles from "./KqVillageArt.module.css";

type VillageArtKind = "mailbox" | "menu-compass" | "camera-compass";

/** The same hit targets and labels work with or without these decorative images. */
export function KqVillageArt({ kind, className = "" }: { kind: VillageArtKind; className?: string }) {
  return <span className={`${styles.art} ${className}`} aria-hidden="true">
    <Image src={`/placard/ui/village/${kind}-v1.webp`} alt="" width={96} height={96} unoptimized />
  </span>;
}
