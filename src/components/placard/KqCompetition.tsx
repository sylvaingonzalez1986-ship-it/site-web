"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { KqLoicTable } from "./KqLoicTable";
import { KqChapterHeading } from "./KqChapterHeading";
import Image from "next/image";
import { type ArenaDaily, type ArenaClosedResult, arenaDailyLabel, arenaResultHref } from "@/lib/kq-arena-daily";
import { useKqLanguage } from "./KqLanguage";
import { navigateWithDraftGuard } from "@/lib/navigation-guard";
import { navigateAfterOverlays } from "@/lib/overlay-history";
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

function leaveFor(url:string){navigateWithDraftGuard(()=>navigateAfterOverlays(()=>window.location.assign(url)));}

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
export function KqCompetition({ onReturn, initialTab = "play", initialTutorial = false, tutorialOwnerId, daily = {kind:"unavailable"}, previousResult, closedResult, weekDays, onRetryDaily }: {
  onReturn?: () => void;
  daily?: ArenaDaily;
  previousResult?: string | null;
  closedResult?: ArenaClosedResult | null;
  weekDays?: number | null;
  onRetryDaily?: () => void;
  initialTab?: "play" | "duels";
  initialTutorial?: boolean;
  tutorialOwnerId?: string;
  onTutorialPracticeComplete?: (attemptId: string, source: "example" | "practice") => void;
}) {
  const {t,lang}=useKqLanguage();
  const tabId=useId();
  const [section,setSection]=useState<"today"|"season"|"cards">("today");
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

  const day = daily.kind === "open" || daily.kind === "deposited" ? daily.day : null;
  const date = day ? new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR", {day:"numeric",month:"long",timeZone:"UTC"}).format(new Date(day+"T12:00:00Z")) : null;
  const previousDate=previousResult?new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "fr-FR",{day:"numeric",month:"long",timeZone:"UTC"}).format(new Date(previousResult+"T12:00:00Z")):null;
  const dailyAction = daily.kind === "deposited" ? "Voir mes duels" : daily.kind === "open" ? "Jouer ou reprendre" : "Ouvrir le championnat";
  const sections=[{id:"today",label:"Aujourd’hui"},{id:"season",label:"Saison"},{id:"cards",label:"Cartes"}] as const;
  return <section ref={arena} className={styles.arena} data-kq-skin="estran" data-kq-competition data-competition-ready="true" data-competition-in-play="false" data-arena-daily-state={daily.kind} aria-label={t("Arène des cartes et des dés")}>
    <KqChapterHeading title={t("L’Arène")} level={onReturn ? 2 : 1} compact actions={onReturn && <button type="button" aria-label={t("Retour au quartier")} onClick={onReturn}>‹ {t("Quartier")}</button>}>
      <p>{t("Six étapes, tes cartes et ton Buddie.")}</p>
    </KqChapterHeading>
    {tab === "duels" ? <OpenChampionshipBoard shortcut={initialTab === "duels"} onBack={returnToModes} /> : <>
      <nav className={styles.dailyTabs} role="tablist" aria-label={t("Rubriques de l’Arène")} data-kq-palette="choices">
        {sections.map((entry,index)=><button key={entry.id} type="button" role="tab" id={`${tabId}-${entry.id}`} aria-controls={`${tabId}-panel`} aria-selected={section===entry.id} tabIndex={section===entry.id?0:-1} onClick={()=>setSection(entry.id)} onKeyDown={event=>{const direction=event.key==="ArrowRight"?1:event.key==="ArrowLeft"?-1:0;if(direction){event.preventDefault();const next=sections[(index+direction+sections.length)%sections.length].id;setSection(next);document.getElementById(`${tabId}-${next}`)?.focus();}}}>{t(entry.label)}</button>)}
      </nav>
      <div id={`${tabId}-panel`} role="tabpanel" aria-labelledby={`${tabId}-${section}`}>
      {section === "today" ? <section className={styles.tableMenu} aria-label={t("Partie du jour")} data-loic-arena-modes>
        <div className={styles.dailyHero}>
          <div className={styles.dailyHeroArt} aria-hidden="true"><MenuIllustration kind="daily" /></div>
          <div className={styles.dailyHeroCopy}>
            <p className={styles.dailyKicker}>{t("Championnat quotidien")}</p>
            <h3>{daily.kind === "deposited" ? t("Partie enregistrée") : t("L’Arène du jour")}</h3>
            <p className={styles.dailyStatus} role="status" data-arena-daily-label>{t(arenaDailyLabel(daily))}{date && <span> · {date}</span>}</p>
            <p id="kq-day-note">{daily.kind === "deposited" ? t("Tu peux quitter le jeu. Retrouve les duels et le classement dans le championnat.") : daily.kind === "open" ? t("Termine avant 21 h (Paris). Reprends ta partie si elle est en cours.") : daily.kind === "loading" ? t("Lecture de ta partie…") : t("L’état de ta partie n’a pas pu être confirmé. Le championnat reste accessible.")}</p>
          </div>
          <button type="button" className={styles.primary} data-arena-station="competition-table" data-sylvain-target="arena-table" aria-describedby="kq-day-note" onClick={()=>leaveFor(daily.kind === "deposited"?championship+"?vue=duels":championship)}><span>{t(dailyAction)} →</span></button>
          {daily.kind === "unavailable" && onRetryDaily && <button type="button" data-arena-daily-retry onClick={onRetryDaily}>{t("Réessayer")}</button>}
        </div>
        <div className={styles.weekSummary} data-arena-week><div><strong>{t("Ta semaine")}</strong>{weekDays!=null?<><div className={styles.weekBar} role="progressbar" aria-label={t("Journées déposées sur les 7 dernières journées closes")} aria-valuenow={weekDays} aria-valuemax={7} aria-valuemin={0}>{Array.from({length:7},(_,i)=><span key={i} data-filled={i<weekDays||undefined}/>)}</div><small>{weekDays} / 7 · {t("Journées déposées sur les 7 dernières journées closes")}</small></>:<small>{t("Progression à vérifier")}</small>}</div><button type="button" onClick={()=>leaveFor(championship+"?vue=semaine")}>{t("Voir ma semaine")}</button></div>
        {previousDate && <div className={styles.previousResult} data-arena-result="available"><div><strong>{closedResult?.rank===null?(lang==="en"?"Entry closed":"Dépôt clos"):t("Résultats disponibles")} · {previousDate}</strong>{closedResult&&<p>{closedResult.rank===null?(lang==="en"?"No ranked duel":"Aucune confrontation classée"):"#"+closedResult.rank+" · "+closedResult.points.toLocaleString(lang==="en"?"en-GB":"fr-FR")+" pts"}</p>}</div><button type="button" onClick={()=>leaveFor(arenaResultHref(previousResult!))}>{closedResult?.rank===null?(lang==="en"?"Details":"Détails"):t("Voir mes résultats")}</button></div>}
        <h3 className={styles.modeHeading}>{t("Jouer autrement")}</h3>
        <div className={styles.matchSecondary} data-kq-palette="families">
          <div><button type="button" data-arena-daily-challenge onClick={()=>leaveFor(championship+"?vue=defi")}><MenuIllustration kind="daily"/><span>{t("Défi solo")}</span></button><p>{t("Sans effet sur le championnat.")}</p></div>
          <div><button type="button" data-arena-training onClick={()=>leaveFor(championship+"?vue=entrainement")}><MenuIllustration kind="training"/><span>{t("Entraînement")}</span></button><p>{t("Contre l’ordinateur, hors classement.")}</p></div>
          <div><button type="button" onClick={()=>leaveFor(championship+"?vue=duel-local")}><MenuIllustration kind="duel"/><span>{t("Duel à deux")}</span></button><p>{t("Sur le même appareil, hors classement.")}</p></div>
          <div><button ref={guideButton} type="button" onClick={()=>setShowLoicV9(true)}><MenuIllustration kind="guide"/><span>{t("Entraînement guidé avec Loïc")}</span></button><p>{t("Apprendre à jouer")}</p></div>
        </div>
        <button type="button" className={styles.dailyBoard} data-arena-station="competition-board" data-sylvain-target="arena-board" onClick={()=>navigateWithDraftGuard(()=>setTab("duels"))}><MenuIllustration kind="ranking"/><span>{t("Classement des duels")}</span></button>
        <details className={styles.tableRules}><summary>{t("Comment fonctionne le championnat ?")}</summary><p>{t("Après le séchage, ta partie du jour affronte automatiquement celles des autres joueurs ayant terminé avant la clôture. Le tableau affiche tes scores du jour, ta semaine sur 500 points, les replays et ta division.")}</p><p>{t("Le championnat des dés est indépendant du Général, des lots et des stocks de ta ferme. L’entraînement ne modifie pas ta partie classée.")}</p></details>
      </section> : section === "season" ? <section className={styles.tableMenu} data-arena-season aria-label={t("Saison")}>
        <h3>{t("Le championnat")}</h3><p>{t("Scores, division et replays.")}</p>
        <div className={styles.matchSecondary} data-kq-palette="families">
          <div><button type="button" data-arena-season-ranking onClick={()=>leaveFor(standings)}><MenuIllustration kind="ranking"/><span>{t("Classement des duels")}</span></button></div>
          <div><button type="button" onClick={()=>leaveFor(championship+"?vue=duels")}><MenuIllustration kind="duel"/><span>{t("Mes duels")}</span></button></div>
          <div><button type="button" onClick={()=>leaveFor(championship+"?vue=semaine")}><MenuIllustration kind="ranking"/><span>{t("Cette semaine")}</span></button></div>
          <div><button type="button" onClick={()=>leaveFor(championship+"?vue=division")}><MenuIllustration kind="ranking"/><span>{t("Ma division")}</span></button></div>
        </div>
      </section>:<section className={styles.tableMenu} data-arena-cards aria-label={t("Mes cartes")}>
        <h3>{t("Mes cartes")}</h3><p>{t("Packs et album de l’Arène.")}</p>
        <div className={styles.matchSecondary} data-kq-palette="families"><div><button type="button" onClick={()=>leaveFor("/kanab-quest/bottes-v10/index.html")}><KqPrintedArt kind="buddies-pack" className={`${styles.matchStamp} ${styles.cardStamp}`} sizes="40px"/><span>{t("Mes packs")}</span></button></div><div><button type="button" onClick={()=>leaveFor("/kanab-quest/bottes-v10/index.html?vue=album")}><KqPrintedArt kind="buddies-cards" className={`${styles.matchStamp} ${styles.cardStamp}`} sizes="40px"/><span>{t("Mon album")}</span></button></div></div>
      </section>}
      </div>
    </>}
  </section>;
}
