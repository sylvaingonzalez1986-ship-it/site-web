"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { KqLoicTable } from "./KqLoicTable";
import { KqCompetitionHall } from "./KqCompetitionHall";
import { KqChapterHeading } from "./KqChapterHeading";
import { KqEmblem } from "./KqEmblem";
import "./kq-estran.css";
import "./kq-competition-cards.css";
import styles from "./KqCompetition.module.css";

const championship = "/kanab-quest/arene-v9/index.html";
const standings = championship + "?vue=classement";

function OpenChampionshipBoard({ shortcut, onBack }: { shortcut: boolean; onBack: () => void }) {
  // The shortcut already added a history entry. Avoid reopening it on Back.
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => { if (event.persisted) onBack(); };
    window.addEventListener("pageshow", restore);
    if (shortcut) window.location.replace(standings);
    else window.location.assign(standings);
    return () => window.removeEventListener("pageshow", restore);
  }, [shortcut, onBack]);
  return <section className={styles.sheet} data-loic-arena-board>
    <h3>Classement des duels</h3>
    <p role="status">Ouverture du championnat…</p>
    <a href={standings}>Accéder au tableau des duels</a>
  </section>;
}

// Les résultats historiques de l'ancienne Table restent enregistrés côté serveur.
// Aucun écran ni appel à l'ancienne API depuis l'Arène actuelle.
export function KqCompetition({ onReturn, initialTab = "play", initialTutorial = false, tutorialOwnerId }: {
  onReturn?: () => void;
  initialTab?: "play" | "duels";
  initialTutorial?: boolean;
  tutorialOwnerId?: string;
  onTutorialPracticeComplete?: (attemptId: string, source: "example" | "practice") => void;
}) {
  const [showLoicV9, setShowLoicV9] = useState(false);
  const arena = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<"hall" | "modes" | "duels">(initialTab === "duels" ? "duels" : "hall");
  const modeHeading = useRef<HTMLHeadingElement>(null);
  const hallReturn = useRef<"competition-table" | "competition-board">("competition-table");
  const returning = useRef(false);
  const returnToHall = useCallback(() => {
    returning.current = true;
    setTab("hall");
  }, []);
  useEffect(() => {
    if (tab === "modes") modeHeading.current?.focus();
    if (tab === "hall" && returning.current) {
      returning.current = false;
      document.querySelector<HTMLElement>(`[data-arena-station="${hallReturn.current}"]`)?.focus();
    }
  }, [tab]);
  if (initialTutorial || showLoicV9) return <KqLoicTable owner={tutorialOwnerId} onBack={showLoicV9 ? () => setShowLoicV9(false) : undefined} />;

  return <section ref={arena} className={styles.arena} data-kq-skin="estran" data-kq-competition data-competition-ready="true" data-competition-in-play="false" aria-label="Arène des cartes et des dés">
    <KqChapterHeading title="L’Arène" level={onReturn ? 2 : 1} compact actions={onReturn && <button type="button" onClick={onReturn}>Retour au quartier</button>}>
      <p>Joue tes six étapes à la table. Retrouve tes duels et tes replays sur le tableau.</p>
    </KqChapterHeading>
    {tab === "duels" ? <OpenChampionshipBoard shortcut={initialTab === "duels"} onBack={returnToHall} />
      : tab === "hall" ? <KqCompetitionHall onChoose={station => {
          hallReturn.current = station;
          setTab(station === "competition-table" ? "modes" : "duels");
        }} />
      : <>
        <nav className={styles.nav} data-kq-palette="choices" aria-label="Dans l’Arène">
          <button type="button" onClick={returnToHall}>Retour à l’intérieur</button>
        </nav>
        <section className={styles.tableMenu} aria-labelledby="competition-modes-heading" data-loic-arena-modes>
          <div className={styles.tableBanner} data-arena-table-art>
            <h3 ref={modeHeading} tabIndex={-1} id="competition-modes-heading">Table de dés</h3>
          </div>
          <div className={styles.matchChoices}>
            <div className={styles.matchDay}>
              <p id="kq-day-note"><strong>Duel en ligne · avant 21 h, heure de Paris</strong><span>Joue tes six étapes. Le jeu compare ensuite ton résultat à celui des autres joueurs ayant terminé.</span></p>
              <button type="button" className={styles.primary} aria-describedby="kq-day-note" onClick={() => window.location.assign(championship)}>
                <KqEmblem kind="dice" className={styles.matchStamp} /> <span>Partie du jour</span>
              </button>
            </div>
            <div className={styles.matchSecondary} data-kq-palette="families">
              <div><button type="button" aria-describedby="kq-board-note" onClick={() => setTab("duels")}>
                <KqEmblem kind="arena" className={styles.matchStamp} /> <span>Classement des duels</span>
              </button><p id="kq-board-note">Scores, division et replays.</p></div>
              <div><button type="button" aria-describedby="kq-cards-note" onClick={() => window.location.assign("/kanab-quest/bottes-v10/index.html")}>
                <KqEmblem kind="award" className={styles.matchStamp} /> <span>Mes cartes</span>
              </button><p id="kq-cards-note">Ta collection de Bottes.</p></div>
              <div><button type="button" aria-describedby="kq-duo-note" onClick={() => window.location.assign(championship + "?vue=duel-local")}>
                <KqEmblem kind="staff" className={styles.matchStamp} /> <span>Duel à deux</span>
              </button><p id="kq-duo-note">Sur le même appareil, hors classement.</p></div>
              <div><button type="button" aria-describedby="kq-training-note" onClick={() => window.location.assign(championship + "?vue=entrainement")}>
                <KqEmblem kind="dice" className={styles.matchStamp} /> <span>Entraînement</span>
              </button><p id="kq-training-note">Contre l’ordinateur, hors classement.</p></div>
            </div>
            <details className={styles.tableRules}>
              <summary>Comment fonctionne le championnat ?</summary>
              <p>Après le séchage, ta partie du jour affronte automatiquement celles des autres joueurs ayant terminé avant la clôture. Le tableau affiche tes scores du jour, ta semaine sur 500 points, les replays et ta division.</p>
              <p>Le championnat des dés est indépendant du Général, des lots et des stocks de ta ferme. L’entraînement ne modifie pas ta partie classée.</p>
            </details>
          </div>
        </section>
      </>}
    {tab !== "duels" && <nav className={`${styles.nav} ${styles.activeGuide}`} aria-label="Guide">
      <button type="button" onClick={() => setShowLoicV9(true)}>Entraînement guidé avec Loïc</button>
    </nav>}
  </section>;
}
