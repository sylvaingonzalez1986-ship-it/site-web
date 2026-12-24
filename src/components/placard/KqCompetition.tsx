"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { KqLoicTable } from "./KqLoicTable";
import { KqChapterHeading } from "./KqChapterHeading";
import Image from "next/image";
import { KqPrintedArt } from "./KqPrintedArt";
import "./kq-estran.css";
import "./kq-competition-cards.css";
import styles from "./KqCompetition.module.css";

const championship = "/kanab-quest/arene-v9/index.html";
const standings = championship + "?vue=classement";
const menuArt = { daily: "daily", ranking: "ranking", duel: "duel", training: "training", guide: "guide" } as const;
function MenuIllustration({ kind }: { kind: keyof typeof menuArt }) {
  return <Image className={styles.matchStamp} src={`/placard/ui/competition/menu-v1/${menuArt[kind]}.webp`}
    width={48} height={48} alt="" aria-hidden="true" unoptimized draggable={false}/>;
}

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
  const [tab, setTab] = useState<"modes" | "duels">(initialTab === "duels" ? "duels" : "modes");
  const guideButton = useRef<HTMLButtonElement>(null);
  const returning = useRef(false);
  const returningGuide = useRef(false);
  const returnToModes = useCallback(() => {
    returning.current = true;
    setTab("modes");
  }, []);
  const closeGuide = useCallback(() => {
    returningGuide.current = true;
    setShowLoicV9(false);
  }, []);
  useEffect(() => {
    if (tab === "modes" && returning.current) {
      returning.current = false;
      arena.current?.querySelector<HTMLElement>('[data-arena-station="competition-board"]')?.focus();
    }
    if (!showLoicV9 && returningGuide.current) {
      returningGuide.current = false;
      guideButton.current?.focus();
    }
  }, [tab, showLoicV9]);
  if (initialTutorial || showLoicV9) return <KqLoicTable owner={tutorialOwnerId} onBack={showLoicV9 ? closeGuide : undefined} />;

  return <section ref={arena} className={styles.arena} data-kq-skin="estran" data-kq-competition data-competition-ready="true" data-competition-in-play="false" aria-label="Arène des cartes et des dés">
    <KqChapterHeading title="L’Arène" level={onReturn ? 2 : 1} compact actions={onReturn && <button type="button" onClick={onReturn}>Retour au quartier</button>}>
      <p>Six étapes, tes cartes et ton Buddie. Choisis comment jouer.</p>
    </KqChapterHeading>
    {tab === "duels" ? <OpenChampionshipBoard shortcut={initialTab === "duels"} onBack={returnToModes} />
      : <section className={styles.tableMenu} aria-labelledby="competition-modes-heading" data-loic-arena-modes>
          <h3 className={styles.modeHeading} id="competition-modes-heading">Choisir un mode</h3>
          <div className={styles.matchChoices}>
            <div className={styles.matchDay}>
              <p id="kq-day-note"><strong>Championnat quotidien</strong><span>Termine avant 21 h (Paris) pour affronter les autres joueurs.</span></p>
              <button type="button" className={styles.primary} data-arena-station="competition-table" data-sylvain-target="arena-table" aria-describedby="kq-day-note" onClick={() => window.location.assign(championship)}>
                <MenuIllustration kind="daily" /> <span>Partie du jour</span>
              </button>
            </div>
            <div className={styles.matchSecondary} data-kq-palette="families">
              <div><button type="button" data-arena-station="competition-board" data-sylvain-target="arena-board" aria-describedby="kq-board-note" onClick={() => setTab("duels")}>
                <MenuIllustration kind="ranking" /> <span>Classement des duels</span>
              </button><p id="kq-board-note">Scores, division et replays.</p></div>
              <div><button type="button" className={styles.cardsButton} aria-describedby="kq-cards-note" onClick={() => window.location.assign("/kanab-quest/bottes-v10/index.html")}>
                <KqPrintedArt kind="buddies-cards" className={`${styles.matchStamp} ${styles.cardStamp}`} sizes="40px" /> <span>Mes cartes</span>
              </button><p id="kq-cards-note">Packs et album de l’Arène.</p></div>
              <div><button type="button" aria-describedby="kq-duo-note" onClick={() => window.location.assign(championship + "?vue=duel-local")}>
                <MenuIllustration kind="duel" /> <span>Duel à deux</span>
              </button><p id="kq-duo-note">Sur le même appareil, hors classement.</p></div>
              <div><button type="button" data-arena-training aria-describedby="kq-training-note" onClick={() => window.location.assign(championship + "?vue=entrainement")}>
                <MenuIllustration kind="training" /> <span>Entraînement</span>
              </button><p id="kq-training-note">Contre l’ordinateur, hors classement.</p></div>
            </div>
          </div>
        </section>}
    {tab !== "duels" && <>
      <nav className={`${styles.nav} ${styles.activeGuide}`} aria-label="Guide">
        <button ref={guideButton} type="button" onClick={() => setShowLoicV9(true)}><MenuIllustration kind="guide" /> <span>Entraînement guidé avec Loïc</span></button>
      </nav>
      <details className={styles.tableRules}>
        <summary>Comment fonctionne le championnat ?</summary>
        <p>Après le séchage, ta partie du jour affronte automatiquement celles des autres joueurs ayant terminé avant la clôture. Le tableau affiche tes scores du jour, ta semaine sur 500 points, les replays et ta division.</p>
        <p>Le championnat des dés est indépendant du Général, des lots et des stocks de ta ferme. L’entraînement ne modifie pas ta partie classée.</p>
      </details>
    </>}
  </section>;
}
