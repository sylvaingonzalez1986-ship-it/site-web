"use client";

import { KqEstranSeal } from "./KqEstran";
import { ArrowRight, LibraryBig, Trophy } from "lucide-react";
import styles from "./KqSchoolHome.module.css";

export const schoolDestinations = [
  { id: "learn", title: "Encyclopédie", action: "Encyclopédie", detail: "Réviser avec les fiches du chanvre", icon: LibraryBig },
  { id: "ranking", title: "Archives du QuizShow", action: "Voir le palmarès du QuizShow", detail: "Anciens résultats, distincts des duels de l’Arène", icon: Trophy },
] as const;

export function KqSchoolHome({ onChoose }: {
  onChoose: (section: "tournament" | "learn" | "ranking") => void;
}) {
  const destination = ({ id, action, detail }: typeof schoolDestinations[number]) =>
    <button type="button" className={styles.sign} onClick={() => onChoose(id)} data-school-destination={id} data-sylvain-target={id === "ranking" ? "school-ranking" : "encyclopedia"}>
      <KqEstranSeal size={32} mark={id === "learn" ? "book" : "ranking"} />
      <span><strong>{action}</strong><small data-game-caption>{detail}</small></span>
      <ArrowRight size={19} className={styles.direction} aria-hidden />
    </button>;
  return <nav className={styles.home} data-kq-palette="choices" aria-label="Les espaces de l’École" data-school-home>
    <div className={styles.signs} data-kq-palette="choices">
      {destination(schoolDestinations[0])}
      <a className={styles.sign} href="?view=competition">
        <KqEstranSeal size={32} mark="ranking" />
        <span><strong>Aller à l’Arène</strong><small>La Table de dés et les duels</small></span>
        <ArrowRight size={19} className={styles.direction} aria-hidden />
      </a>
    </div>
    <details className={styles.archives}>
      <summary>Archives du QuizShow</summary>
      {destination(schoolDestinations[1])}
    </details>
  </nav>;
}
