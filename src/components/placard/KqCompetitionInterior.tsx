import type { ReactNode } from "react";
import styles from "./KqCompetition.module.css";

/** Illustrated backdrop only. The original, interactive dice stay separate from the artwork. */
export function KqCompetitionInterior({ children, phase }: { children?: ReactNode; phase: "entrance" | "play" }) {
  return <div className={styles.interior} data-competition-interior={phase}>
    <div aria-hidden="true" className={styles.painting} />
    <div className={styles.floor}>{children}</div>
  </div>;
}

const stops = ["Germer", "Enraciner", "Grandir", "Fleurir", "Récolter", "Sécher"];

export function KqCompetitionSteps({ active, complete }: { active: number; complete: boolean }) {
  return <ol className={styles.steps} aria-label="Progression des six étapes">
    {stops.map((label, index) => {
      const current = !complete && index === active;
      const done = complete || index < active;
      return <li key={label} aria-current={current ? "step" : undefined} data-done={done || undefined}>
        <b aria-label={done ? `Étape ${index + 1} terminée` : `Étape ${index + 1}`}>{done ? "✓" : index + 1}</b><span>{label}</span>
      </li>;
    })}
  </ol>;
}
