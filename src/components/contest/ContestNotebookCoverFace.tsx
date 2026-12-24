import { ContestNotebookIllustration } from "./ContestNotebookIllustration";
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
        <ContestNotebookIllustration decorative={decorative} />
      </span>
      <span className={styles.coverTitle}>Mon carnet<span>de dégustation</span></span>
      {children}
    </span>
  );
}

export function ContestNotebookCoverPreview() {
  return <div className={styles.coverPreview} aria-hidden="true"><ContestNotebookCoverFace decorative /></div>;
}
