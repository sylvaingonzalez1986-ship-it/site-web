import Image from "next/image";
import type { ReactNode } from "react";
import styles from "./ContestTastingBook.module.css";

/** One face for the real cover and its decorative preview in Le Marché. */
export function ContestNotebookCoverFace({ decorative = false, children }: {
  decorative?: boolean;
  children?: ReactNode;
}) {
  return (
    <span className={styles.coverBorder}>
      <span className={styles.coverEmblem}>
        <Image src="/contest/mascot/tasting/tasting-start.png"
          alt={decorative ? "" : "La mascotte avec son carnet"} width={390} height={463}
          sizes={decorative ? "110px" : "(max-width: 600px) 140px, 190px"} preload={!decorative} />
      </span>
      <span className={styles.coverTitle}>Mon carnet<span>de dégustation</span></span>
      {children}
    </span>
  );
}

export function ContestNotebookCoverPreview() {
  return <div className={styles.coverPreview} aria-hidden="true"><ContestNotebookCoverFace decorative /></div>;
}
