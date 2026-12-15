"use client";

import { KqEstranSeal } from "./KqEstran";
import { ArrowRight, LibraryBig, Trophy } from "lucide-react";
import styles from "./KqSchoolHome.module.css";

export const schoolDestinations = [
  { id: "learn", title: "Encyclopédie", action: "Réviser", detail: "Lire les fiches de l’encyclopédie", icon: LibraryBig },
  { id: "ranking", title: "Archives du QuizShow", action: "Voir le palmarès du QuizShow", detail: "Anciens résultats, distincts des duels de l’Arène", icon: Trophy },
] as const;

export function KqSchoolHome({ onChoose }: {
  onChoose: (section: "tournament" | "learn" | "ranking") => void;
}) {
  return <nav className={styles.home} aria-label="Les espaces de l’École" data-school-home>
    <div className={styles.signs}>
      {schoolDestinations.map(({ id, action, detail }) =>
        <button key={id} type="button" className={styles.sign} onClick={() => onChoose(id)} data-school-destination={id} data-sylvain-target={id === "ranking" ? "school-ranking" : "encyclopedia"}>
          <KqEstranSeal size={32} mark={id === "learn" ? "book" : "ranking"} />
          <span><strong>{action}</strong><small data-game-caption>{detail}</small></span>
          <ArrowRight size={19} className={styles.direction} aria-hidden />
        </button>
      )}
    </div>
    <a className={styles.sign} href="?view=competition">
      <KqEstranSeal size={32} mark="ranking" />
      <span><strong>Aller à l’Arène</strong><small>Les parties de cartes et de dés et leurs duels</small></span>
    </a>
  </nav>;
}
