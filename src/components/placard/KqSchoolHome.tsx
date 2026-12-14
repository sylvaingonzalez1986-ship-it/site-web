"use client";

import { KqEstranSeal } from "./KqEstran";
import { ArrowRight, BellRing, LibraryBig, Pause, Play, Trophy } from "lucide-react";
import { useState } from "react";
import type { QuizzShowDestination } from "./world/quizzshow-renderer";
import { KqQuizzShowScene } from "./KqQuizzShowScene";
import styles from "./KqSchoolHome.module.css";

export const schoolDestinations = [
  { id: "tournament", title: "Tournoi", action: "Voir le tournoi", detail: "Participer ou reprendre ta partie", icon: BellRing },
  { id: "learn", title: "Encyclopédie", action: "Réviser", detail: "Lire les fiches de l’encyclopédie", icon: LibraryBig },
  { id: "ranking", title: "Classement", action: "Voir le classement", detail: "Scores et palmarès", icon: Trophy },
] as const;

export function KqSchoolHome({ onChoose }: {
  onChoose: (section: "tournament" | "learn" | "ranking") => void;
}) {
  const [focus, setFocus] = useState<QuizzShowDestination | null>(null);
  const [paused, setPaused] = useState(false);
  return <nav className={styles.home} aria-label="Les espaces de QuizzShow" data-school-home>
    <div className={styles.signs}>
      {schoolDestinations.map(({ id, action, detail }) =>
        <button key={id} type="button" className={styles.sign} onClick={() => onChoose(id)} data-school-destination={id} data-sylvain-target={id==="ranking"?"school-ranking":id==="learn"?"encyclopedia":id==="tournament"?"quiz":undefined}
          onFocus={() => setFocus(id)} onBlur={() => setFocus(null)} onPointerEnter={() => setFocus(id)}
          onPointerLeave={event => { if (!event.currentTarget.matches(":focus-visible")) setFocus(null); }}>
          <KqEstranSeal size={32} mark={id === "learn" ? "book" : id === "ranking" ? "ranking" : "bell"} />
          <span><strong>{action}</strong><small data-game-caption>{detail}</small></span>
          <ArrowRight size={19} className={styles.direction} aria-hidden />
        </button>
      )}
    </div>
    <KqQuizzShowScene mode="hall" onChoose={onChoose} focus={focus} motion={!paused} />
    <button type="button" className={`${styles.sign} ${styles.motion}`} aria-pressed={paused} onClick={() => setPaused(value => !value)}>
      {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />} Pause des animations
    </button>
  </nav>;
}
