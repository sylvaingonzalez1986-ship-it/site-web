"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { KqLoicTable } from "./KqLoicTable";
import { KqChapterHeading } from "./KqChapterHeading";
import Image from "next/image";
import { type ArenaDaily, arenaResultHref } from "@/lib/kq-arena-daily";
import { useKqLanguage } from "./KqLanguage";
import { navigateWithDraftGuard } from "@/lib/navigation-guard";
import { navigateAfterOverlays } from "@/lib/overlay-history";
import { KqGestureArt } from "./KqGestureArt";
import { KqProgressMeter } from "./KqVisuals";
import type { ArenaHomeBoard, ArenaHomeRank } from "@/lib/kq-arena-home";
import "./kq-estran.css";
import "./kq-competition-cards.css";
import styles from "./KqCompetition.module.css";

const championship = "/kanab-quest/arene-v9/index.html";
const standings = championship + "?vue=semaine";
const menuArt = { daily: "daily", duel: "duel", training: "training", guide: "guide" } as const;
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
export function KqCompetition({ onReturn, initialTab = "play", initialTutorial = false, tutorialOwnerId, daily = {kind:"unavailable"}, home, boardStatus, onRetryDaily }: {
  onReturn?: () => void;
  daily?: ArenaDaily;
  home?: ArenaHomeBoard | null;
  boardStatus?: "loading" | "confirmed" | "unavailable";
  onRetryDaily?: () => void;
  initialTab?: "play" | "duels";
  initialTutorial?: boolean;
  tutorialOwnerId?: string;
  onTutorialPracticeComplete?: (attemptId: string, source: "example" | "practice") => void;
}) {
  const {t,lang}=useKqLanguage();
  const en=lang==="en", phrase=(fr:string,english:string)=>en?english:fr;
  const [showLoicV9, setShowLoicV9] = useState(false);
  const arena = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<"modes" | "duels">(initialTab === "duels" ? "duels" : "modes");
  const guideButton = useRef<HTMLButtonElement>(null);
  const returning = useRef(false);
  const returningGuide = useRef(false);
  const returnToModes = useCallback(() => { returning.current = true; setTab("modes"); }, []);
  const closeGuide = useCallback(() => { returningGuide.current = true; setShowLoicV9(false); }, []);
  useEffect(() => {
    if (tab === "modes" && returning.current) {
      returning.current = false;
      arena.current?.querySelector<HTMLElement>('[data-arena-station="competition-board"]')?.focus();
    }
    if (!showLoicV9 && returningGuide.current) { returningGuide.current = false; guideButton.current?.focus(); }
  }, [tab, showLoicV9]);
  if (initialTutorial || showLoicV9) return <KqLoicTable owner={tutorialOwnerId} onBack={showLoicV9 ? closeGuide : undefined} />;

  const day=daily.kind==="open"||daily.kind==="deposited"?daily.day:null;
  const confirmed=home?.closed.liveDay===day?home:null;
  const weekly: ArenaHomeRank=confirmed?.weekly??{kind:"unavailable"};
  const today=confirmed?.today;
  const play=confirmed?.play??"unknown";
  const first=play==="new";
  const loading=daily.kind==="loading"||boardStatus==="loading";
  const date=(value:string,short=false)=>new Intl.DateTimeFormat(en?"en-GB":"fr-FR",{day:"numeric",month:short?"short":"long",timeZone:"UTC"}).format(new Date(value+"T12:00:00Z"));
  const number=(value:number)=>value.toLocaleString(en?"en-GB":"fr-FR");
  const stateText=weekly.kind==="ranked"?phrase(`#${weekly.rank} sur ${weekly.count}`,`#${weekly.rank} of ${weekly.count}`):weekly.kind==="protected"?phrase("Résultat masqué","Result hidden"):weekly.kind==="unranked"?phrase("Pas encore classé","Not ranked yet"):loading?phrase("Lecture du classement…","Reading standings…"):phrase("Classement indisponible","Standings unavailable");
  const latest = confirmed?.closed.latestDay;
  const previousLabel = latest && (latest.rank !== null
    ? `#${latest.rank} · ${number(latest.points)} pts`
    : latest.protected ? phrase("À découvrir", "To discover") : phrase("Dépôt clos", "Entry closed"));
  const completed = play === "resume" ? confirmed?.completedSteps : undefined;
  const deadline = phrase("À finir avant 21 h (Paris)", "Finish before 9 pm (Paris)");
  let action=phrase("Vérifier ma partie","Check my game"), href:string|null=null, title="", detail="";
  if(play==="ready"||first){
    href=championship+"?vue=preparation"; action=first?phrase("Préparer ma partie","Prepare my game"):phrase("Jouer la partie du jour","Play today's game");
    detail=deadline;
  }else if(play==="resume"){
    href=championship+"?vue=reprise";action=phrase("Reprendre ma partie","Resume my game");
    detail=deadline;
  }else if(play==="deposited"){
    href=championship+"?vue=duels";action=phrase("Voir mes duels","See my duels");
    title=phrase("Partie enregistrée","Game recorded");
    detail=today?.kind==="ranked"?phrase(`#${today.rank} sur ${today.count} · ${number(today.points)} / 100 pts · provisoire`,`#${today.rank} of ${today.count} · ${number(today.points)} / 100 pts · provisional`):today?.kind==="unranked"?phrase("En attente du premier adversaire","Waiting for the first opponent"):today?.kind==="protected"?phrase("Résultat du jour masqué","Today's result is hidden"):phrase("Relevé des duels à vérifier","Check duel results");
  }else detail=loading?phrase("Lecture de ta partie…","Reading your game…"):phrase("État de la partie non confirmé","Game status unconfirmed");
  return <section ref={arena} className={styles.arena+" "+styles.singleArena} data-kq-skin="estran" data-kq-competition data-competition-ready="true" data-competition-in-play="false" data-arena-daily-state={daily.kind} aria-label={t("Arène des cartes et des dés")}>
    <KqChapterHeading title={t("L’Arène")} level={onReturn ? 2 : 1} compact actions={onReturn && <button type="button" aria-label={t("Retour au quartier")} onClick={onReturn}>‹ {t("Quartier")}</button>} />
    {tab==="duels"?<OpenChampionshipBoard shortcut={initialTab==="duels"} onBack={returnToModes}/>:<section className={styles.uniqueMenu} data-loic-arena-modes aria-label={t("Partie du jour")}>
      <div className={styles.uniqueBanner} data-arena-scene-state={play} aria-hidden="true" />
      <div className={styles.uniqueAction} data-arena-daily-label>
        <button type="button" className={styles.primary} data-arena-station="competition-table" data-sylvain-target="arena-table"
          aria-describedby="kq-day-note" data-arena-daily-retry={!loading && !href || undefined} disabled={loading || (!href && !onRetryDaily)}
          onClick={()=>href?leaveFor(href):onRetryDaily?.()}>
          {href && (play === "deposited" ? <MenuIllustration kind="duel" /> :
            <KqGestureArt kind="des" className={styles.matchStamp} />)}
          {action}
        </button>
        <div id="kq-day-note" className={styles.dayNote} role="status">
          {completed !== undefined && <KqProgressMeter label={phrase("Étapes enregistrées", "Stages saved")} value={completed} max={6} />}
          {title && <strong>{title}</strong>}
          <span>{detail}</span>
        </div>
      </div>
      <div className={styles.uniquePair}>
        <button type="button" className={styles.rankButton} data-arena-station="competition-board" data-sylvain-target="arena-board"
          data-arena-week data-week-state={weekly.kind} aria-live="polite" aria-atomic="true" onClick={()=>navigateWithDraftGuard(()=>setTab("duels"))}>
          <KqGestureArt kind="trophee" className={styles.matchStamp} />
          <span className={styles.uniqueRank}>
            <span>{phrase("Classement sur 7 jours","7-day standings")}</span>
            <strong>{stateText}</strong>
            <span className={styles.rankRule}>{phrase("5 meilleurs scores retenus","Best 5 scores count")}</span>
            {weekly.kind === "protected" && <span>{phrase("Duel du ","Duel of ")}{date(weekly.days[0])}</span>}
            {weekly.kind === "unranked" && <span>{weekly.count} {weekly.count === 1 ? phrase("joueur classé", "ranked player") : phrase("joueurs classés", "ranked players")}</span>}
            {weekly.kind === "ranked" && <span>{number(weekly.points)} / 500 pts</span>}
          </span>
        </button>
        <button type="button" className={styles.cardsButton} onClick={()=>leaveFor(championship+"?vue=cartes")}>
          <KqGestureArt kind="cartes" size={72} className={styles.matchStamp} />{phrase("Mon jeu de duel","My duel deck")}
        </button>
      </div>
      {latest && <button type="button" className={styles.previousResultLink} data-arena-result="available"
        aria-label={`${phrase("Résultat du ", "Result of ")}${date(latest.day)} · ${previousLabel}`}
        onClick={()=>leaveFor(arenaResultHref(latest.day))}>
        <MenuIllustration kind="duel" />
        <span>{phrase("Résultat du ", "Result of ")}{date(latest.day,true)}</span><strong>{previousLabel}</strong>
      </button>}
      {first&&<button ref={guideButton} type="button" className={styles.firstGuide} onClick={()=>setShowLoicV9(true)}><MenuIllustration kind="guide"/>{phrase("Apprendre avec Loïc","Learn with Loïc")}</button>}
      <nav className={styles.crossLinks} aria-label={phrase("Progression commune au Quartier et à l’Arène","Shared Quarter and Arena progress")}>
        <button type="button" data-arena-buddy-collection onClick={()=>leaveFor("/arene/placard?view=shop&tab=collection&section=buddies&from=competition")}><KqGestureArt kind="cartes" className={styles.matchStamp} />{phrase("Mes Buddies","My Buddies")} <span aria-hidden="true">›</span></button>
        <button type="button" data-arena-collection-missions onClick={()=>leaveFor("/arene/placard?view=missions&missionTrack=collection")}><KqGestureArt kind="trophee" className={styles.matchStamp} />{phrase("Défis de collection","Collection challenges")} <span aria-hidden="true">›</span></button>
      </nav>
      <details className={styles.otherModes}><summary data-arena-other-modes>{phrase("Jouer autrement","Other ways to play")}</summary><div className={styles.matchSecondary} data-kq-palette="families">
        <div><button type="button" data-arena-training onClick={()=>leaveFor(championship+"?vue=entrainement")}><MenuIllustration kind="training"/>{phrase("Contre l’ordinateur","Against the computer")}</button></div>
        <div><button type="button" onClick={()=>leaveFor(championship+"?vue=duel-local")}><MenuIllustration kind="duel"/>{t("Duel à deux")}</button></div>
        <div><button type="button" data-arena-daily-challenge onClick={()=>leaveFor(championship+"?vue=defi")}><MenuIllustration kind="daily"/>{t("Défi solo")}</button></div>
        {!first&&<div><button ref={guideButton} type="button" onClick={()=>setShowLoicV9(true)}><MenuIllustration kind="guide"/>{phrase("Apprendre avec Loïc","Learn with Loïc")}</button></div>}
      </div></details>
    </section>}
  </section>;
}
