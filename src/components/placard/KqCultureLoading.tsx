"use client";

import { useEffect, useState } from "react";
import styles from "./KqCultureLoading.module.css";

const LONG_WAIT_MS = 8_000;

export function KqCultureLoading({ detail }: { detail: string }) {
  const [longWait, setLongWait] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => setLongWait(true), LONG_WAIT_MS);
    return () => window.clearTimeout(timeout);
  }, []);

  return <div className={styles.loader} data-culture-loader>
    <div className={styles.illustration} data-culture-sprout aria-hidden="true">
      <span className={`${styles.pose} ${styles.seed}`} />
      <span className={`${styles.pose} ${styles.shoot}`} />
      <span className={`${styles.pose} ${styles.leaves}`} />
      <span className={`${styles.pose} ${styles.plant}`} data-culture-sprout-stem />
      <i className={styles.glint} />
    </div>
    <h2>Ouverture de la culture…</h2>
    <p role="status">{longWait ? "Ça prend plus de temps que prévu. Tu peux revenir à Mes cultures." : detail}</p>
  </div>;
}
