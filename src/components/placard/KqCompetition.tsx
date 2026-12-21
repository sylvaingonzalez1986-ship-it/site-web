"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { KqLoicTable } from "./KqLoicTable";
import { KqCompetitionHall } from "./KqCompetitionHall";
import { KqCompetitionBotteCarousel } from "./KqCompetitionBotteCarousel";
import { KqCompetitionDuelReveal } from "./KqCompetitionDuelReveal";
import { KqCompetitionCardArt } from "./KqCompetitionCardArt";
import { KqChapterHeading } from "./KqChapterHeading";
import { KqEmblem } from "./KqEmblem";
import { KqTutorialHand } from "./KqTutorialHand";
import { KqGameLoading } from "./KqGameLoading";
import { KQ_COMPETITION_API, KQ_COMPETITION_DECK_LIMIT, type CompetitionAction, type CompetitionBoard, type CompetitionDuel, type CompetitionEntry, type CompetitionMode } from "@/lib/kq-competition-contract";
import { KqGameDie } from "./KqGameDie";
import "./kq-estran.css";
import "./kq-competition-cards.css";
import { KQ_CARD_ILLUSTRATIONS } from "@/lib/kanab-quest-artwork";
import { KqCompetitionInterior, KqCompetitionSteps } from "./KqCompetitionInterior";
import styles from "./KqCompetition.module.css";
import { getLoicDiceProof, getLoicDiceStep } from "./kq-competition-loic";
import { canReplaceLoicDiceExample, readLoicDiceExample, restoreLoicDiceExample, serializeLoicDiceExample, startLoicDiceExample, stepLoicDiceExample, type LoicDiceExample, type TrialSize } from "./kq-competition-loic-example";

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

const modes = { practice: "Entraînement", ranked: "Duel classé" } as const;
const buddyRanks = ["Commun", "Argent", "Or", "Épique", "Légendaire"] as const;
const stats: Record<string, string> = { appearance: "Aspect", aroma: "Arôme", vigor: "Vigueur", mastery: "Maîtrise", regularity: "Régularité", cannabinoids: "Cannabinoïdes" };
const outcomes: Record<string, string> = { success: "Réussite", critical: "Réussite critique", fragile: "Fragile", failure: "Échec" };
const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris" });
const scoreFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
const describeNumber = (n: number) => scoreFormat.format(n);

function EntryStatus({ entry }: { entry: CompetitionEntry }) {
  const labels = {
    registered: "Inscription reçue. Duels possibles après la clôture si un autre joueur s’inscrit.",
    alone: "Sans adversaire. Tu étais seul à la clôture.",
    calculating: "En calcul. Les duels compteront quand toute la journée sera résolue.",
    complete: "Résultat disponible.",
  };
  return <p>{entry.day} · <strong>{entry.duels} duel{entry.duels === 1 ? " compté" : "s comptés"}</strong> · {labels[entry.status]}</p>;
}

function trialKey(owner: string | undefined, size: TrialSize) {
  if (!owner) return null;
  const slot = size ? `v2:${size}` : "v1";
  return `kq:loic-dice-example:${slot}:${encodeURIComponent(owner)}`;
}

function PracticeHands({ blocked, onChoose }: { blocked: boolean; onChoose: (size: 2 | 6) => void }) {
  return <div className={styles.practiceHands}>
    <strong>Essai gratuit avec Loïc</strong>
    <p>Buddie et cartes prêtés pour six étapes. Ta collection, ta partie et ton classement restent intacts.</p>
    <div className={styles.nav}>
      {([2, 6] as const).map(size =>
        <button key={size} type="button" disabled={blocked} data-practice-hand={size} onClick={() => onChoose(size)}>
          Essayer {size} cartes
        </button>)}
    </div>
    <small>Les essais en cours se reprennent ici si le stockage est autorisé.</small>
  </div>;
}

function BotteIllustration({ code }: { code: string }) {
  const src = KQ_CARD_ILLUSTRATIONS[code];
  // Asset is a known project illustration; the card name and current rules are HTML.
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className={styles.botteArtwork} data-competition-card-art={code} src={src} alt="" width={320} height={180} loading="lazy" decoding="async" /> : <KqCompetitionCardArt code={code} />;
}

function Dice({ dice, validated }: { dice: [number, number, number]; validated: boolean }) {
  return <div className={styles.dice} role="img" aria-label={`Dés : ${dice.join(", ")}`} data-dice-source="kq-game-die">
    {dice.map((value, index) => <KqGameDie key={index} value={value} index={index} validated={validated} />)}
  </div>;
}

export function KqCompetition({ onReturn, initialTab = "play", initialTutorial = false, tutorialOwnerId, onTutorialPracticeComplete }: {
  onReturn?: () => void;
  initialTab?: "play" | "duels";
  initialTutorial?: boolean;
  tutorialOwnerId?: string;
  onTutorialPracticeComplete?: (attemptId: string, source: "example" | "practice") => void;
}) {
  const [tutorial, setTutorial] = useState(initialTutorial);
  const [showLoicV9, setShowLoicV9] = useState(false);
  // Only the archived Table still depends on its former API.
  const [legacy, setLegacy] = useState(false);
  const arena = useRef<HTMLElement>(null);
  const helpButton = useRef<HTMLButtonElement>(null);
  const [pointedControl, setPointedControl] = useState<HTMLButtonElement | null>(null);
  const reportedPractice = useRef<string | null>(null);
  const [board, setBoard] = useState<CompetitionBoard | null>(null);
  const [mode, setMode] = useState<CompetitionMode>("practice");
  const [tab, setTab] = useState<"hall" | "modes" | "play" | "duels">(initialTab === "duels" ? "duels" : initialTutorial ? "modes" : "hall");
  const modeHeading = useRef<HTMLHeadingElement>(null);
  const handDetails = useRef<HTMLDetailsElement>(null);
  const preparation = useRef<HTMLElement>(null);
  const hallReturn = useRef<"competition-table" | "competition-board">("competition-table");
  const returning = useRef(false);
  const [buddie, setBuddie] = useState("");
  const [buddyIndex, setBuddyIndex] = useState(0);
  const [selectedDuel, setSelectedDuel] = useState<CompetitionDuel | null>(null);
  const duelOpener = useRef<number | null>(null);
  const duelsHeading = useRef<HTMLHeadingElement>(null);
  const buddyTouch = useRef<{x:number;y:number} | undefined>(undefined);
  const [deck, setDeck] = useState<string[]>([]);
  const [newAttempt, setNewAttempt] = useState(false);
  const [exampleSession, setExampleSession] = useState<{ ownerId?: string; value: LoicDiceExample } | null>(null);
  const example = exampleSession?.ownerId === tutorialOwnerId ? exampleSession?.value : undefined;
  const exampleKey = trialKey(tutorialOwnerId, example?.size ?? 0);
  useEffect(() => {
    if (!example || !exampleKey) return;
    try {
      if (canReplaceLoicDiceExample(localStorage.getItem(exampleKey), example.size)) localStorage.setItem(exampleKey, serializeLoicDiceExample(example));
    } catch { /* The example still works without storage. */ }
  }, [example, exampleKey]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [unknown, setUnknown] = useState(false);
  const pending = useRef<CompetitionAction | null>(null);
  const inFlight = useRef(false);

  const refresh = useCallback(async (signal?: AbortSignal, initial = false) => {
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort, { once: true });
    const timer = window.setTimeout(abort, 15_000);
    try {
      const response = await fetch(KQ_COMPETITION_API, { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error();
      const next = await response.json() as CompetitionBoard;
      if (signal?.aborted) return;
      setBoard(next);
      setProblem("");
      if (initial && !initialTutorial && next.ranked && !next.ranked.expired) setMode("ranked");
    } catch {
      if (!signal?.aborted) setProblem("Impossible de lire l’Arène. Réessaie.");
    } finally {
      window.clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
    }
  }, [initialTutorial]);

  useEffect(() => {
    if (!legacy) return;
    const controller = new AbortController();
    void refresh(controller.signal, true);
    return () => controller.abort();
  }, [legacy, refresh]);

  async function send(command: CompetitionAction) {
    if (inFlight.current || (command.action === "start" && command.mode === "ranked")) return;
    inFlight.current = true;
    pending.current = command;
    setBusy(true);
    setProblem("");
    setUnknown(false);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch(KQ_COMPETITION_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(command),
        signal: controller.signal,
      });
      if (response.status >= 500) throw new Error();
      const next = await response.json();
      pending.current = null;
      if (!response.ok) {
        setProblem(typeof next.error === "string" ? next.error : "Action refusée. Actualise la partie.");
        return;
      }
      setBoard(next as CompetitionBoard);
      if (command.action === "start") setNewAttempt(false);
    } catch {
      setUnknown(true);
      setProblem("La réponse n’est pas arrivée. Vérifie la même action sans la rejouer.");
    } finally {
      window.clearTimeout(timer);
      inFlight.current = false;
      setBusy(false);
    }
  }

  const isExample = mode === "practice" && !!example;
  const attempt = board && isExample ? readLoicDiceExample(example, { day:board.day, closesAt:board.closesAt }) : board?.[mode];
  const entry = board?.entries?.find(item => item.day === attempt?.day);
  const preview = attempt?.situation?.preview;
  const playable = attempt?.cards.filter(card => card.allowed && !card.used).length ?? 0;
  const hand = board?.cards.filter(card => deck.includes(card.code)) ?? [];
  const blocked = busy || unknown;
  const choosing = !attempt || newAttempt;
  const chosenBuddy = board?.buddies.find(item => item.code === buddie);
  const visibleBuddy = board?.buddies[buddyIndex % (board.buddies.length || 1)];
  const changeBuddy = (delta: number) => {
    const count = board?.buddies.length ?? 0;
    if(count > 1) setBuddyIndex(index=>(index+delta+count)%count);
  };
  const showDuels = () => {
    hallReturn.current = "competition-board";
    setSelectedDuel(null);
    setTab("duels");
    if (!unknown) void refresh();
    requestAnimationFrame(()=>duelsHeading.current?.focus());
  };
  const showModes = () => {
    hallReturn.current = "competition-table";
    setTab("modes");
  };
  const returnToHall = useCallback(() => {
    setSelectedDuel(null);
    setLegacy(false);
    setTutorial(false);
    returning.current = true;
    setTab("hall");
  }, []);
  const openLegacy = (guide: boolean) => {
    hallReturn.current = "competition-table";
    setMode("practice");
    setTutorial(guide);
    setLegacy(true);
    setSelectedDuel(null);
    setTab(guide ? "modes" : "duels");
  };
  useEffect(() => {
    if (tab === "modes") modeHeading.current?.focus();
    if (tab === "play") preparation.current?.focus();
    if (tab === "hall" && returning.current) {
      returning.current = false;
      document.querySelector<HTMLElement>(`[data-arena-station="${hallReturn.current}"]`)?.focus();
    }
  }, [tab]);
  const chooseMode = (next: CompetitionMode) => {
    setExampleSession(null);
    if (next !== mode) {
      setMode(next); setBuddie(""); setBuddyIndex(0); setNewAttempt(false);
    }
    setTab("play");
  };
  const playableBuddy = !!chosenBuddy && (mode === "practice" || chosenBuddy.available);
  const beginExample = (size: TrialSize, resume = true) => {
    let saved: LoicDiceExample | null = null;
    const slot = trialKey(tutorialOwnerId, size);
    if (resume && slot) {
      try { saved = restoreLoicDiceExample(localStorage.getItem(slot)); } catch { /* The lesson still works in memory. */ }
    }
    const value = saved?.size === size && saved.state.phase !== "complete"
      ? saved : startLoicDiceExample(crypto.randomUUID(), new Date().toISOString(), size);
    setExampleSession({ ownerId:tutorialOwnerId, value });
    setNewAttempt(false);
    setMode("practice");
    setTab("play");
    requestAnimationFrame(() => preparation.current?.focus());
  };
  const exitExample = () => {
    setExampleSession(null);
    setNewAttempt(false);
    requestAnimationFrame(() => preparation.current?.focus());
  };
  const act = (action: "roll" | "resolve" | "next" | "submit" | "stabilize" | "card", code?: string) => {
    if (!attempt) return;
    if (isExample) {
      if (action === "submit" || (action === "card" && !code)) return;
      setExampleSession(current => current && current.ownerId === tutorialOwnerId && current.value === example
        ? { ...current, value:stepLoicDiceExample(current.value, code ?? action) } : current);
      if (action === "card") {
        // The played card loses its button. Return to the updated dice and next decision.
        const target = attempt.phase === "rolled" ? "resolve" : "roll";
        requestAnimationFrame(() => preparation.current?.querySelector<HTMLButtonElement>(`[data-loic-dice-control="${target}"]`)?.focus());
      }
      return;
    }
    const receipt = { attemptId: attempt.id, revision: attempt.revision, key: crypto.randomUUID() };
    if (action === "card") {
      if (code) void send({ ...receipt, action, code });
    } else void send({ ...receipt, action });
  };

  const proof = getLoicDiceProof(attempt);
  const lesson = legacy && board && tutorial ? getLoicDiceStep({
    tab, mode, attempt, choosing, busy, unknown,
    canChooseBuddie: board.buddies.some(item => mode === "practice" || item.available),
    visibleBuddyAvailable: !!visibleBuddy && (mode === "practice" || visibleBuddy.available),
    hasBuddie: playableBuddy,
    canStartExample:mode === "practice" && board.buddies.length === 0,
    isExample,
    practiceContext: mode === "practice",
  }) : undefined;
  const targetSelector = lesson?.target === "table" ? '[data-arena-station="competition-table"]'
    : lesson?.target ? `[data-loic-dice-control="${lesson.target}"]` : undefined;
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const control = targetSelector ? arena.current?.querySelector<HTMLButtonElement>(targetSelector) : null;
      setPointedControl(control && !control.matches(":disabled") ? control : null);
    });
    return () => cancelAnimationFrame(frame);
  }, [targetSelector, visibleBuddy?.code]);
  const showGuide = () => {
    setTutorial(true);
    requestAnimationFrame(() => arena.current?.querySelector<HTMLElement>("[data-loic-dice-guide] h3")?.focus({ preventScroll:true }));
  };
  useEffect(() => {
    const id = proof.practiceAttemptId;
    if (legacy && tutorial && tab === "play" && !choosing && id && onTutorialPracticeComplete && reportedPractice.current !== id) {
      reportedPractice.current = id;
      onTutorialPracticeComplete(id, isExample ? "example" : "practice");
    }
  }, [legacy, tutorial, tab, choosing, isExample, proof.practiceAttemptId, onTutorialPracticeComplete]);

  if (initialTutorial || showLoicV9) return <KqLoicTable owner={tutorialOwnerId} onBack={showLoicV9 ? () => setShowLoicV9(false) : undefined} />;

  if (!legacy) return <section ref={arena} className={styles.arena} data-kq-skin="estran" data-kq-competition data-competition-ready="true" data-competition-in-play="false" aria-label="Arène des cartes et des dés">
    <KqChapterHeading title="L’Arène" level={onReturn ? 2 : 1} compact actions={onReturn && <button type="button" onClick={onReturn}>Retour au quartier</button>}>
      <p>Joue tes six étapes à la table. Retrouve tes duels et tes replays sur le tableau.</p>
    </KqChapterHeading>
    {tab === "duels" ? <OpenChampionshipBoard shortcut={initialTab === "duels"} onBack={returnToHall} />
      : tab === "hall" ? <KqCompetitionHall onChoose={station => {
          hallReturn.current = station;
          setTab(station === "competition-table" ? "modes" : "duels");
        }} />
      : <>
        <nav className={styles.nav} aria-label="Dans l’Arène">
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
            <div className={styles.matchSecondary}>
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
    {tab !== "duels" && <nav className={styles.nav} aria-label="Guide et historique">
      <button type="button" onClick={() => setShowLoicV9(true)}>Entraînement guidé avec Loïc</button>
      <button type="button" onClick={() => openLegacy(false)}>Historique de l’ancienne table</button>
    </nav>}
  </section>;

  return <section ref={arena} className={styles.arena} data-loic-dice-current={lesson?.target} data-kq-skin="estran" data-kq-competition data-competition-ready={Boolean(board)} data-competition-in-play={!!attempt && !choosing} aria-label="Compétition de cartes et de dés">
    <KqChapterHeading title={tutorial ? "Entraînement de Loïc" : "Ancienne table de dés"} level={onReturn ? 2 : 1} compact actions={<button type="button" onClick={returnToHall}>Retour à l’arène</button>}>
      <p>Les résultats de cette table restent séparés du championnat actuel.</p>
    </KqChapterHeading>
    {board && !tutorial && <button ref={helpButton} type="button" className={styles.guideOpen} onClick={showGuide}>Aide de Loïc pour la Table</button>}
    {lesson && <aside className={styles.loicDiceGuide} data-loic-dice-guide aria-labelledby="loic-dice-lesson">
      <h3 id="loic-dice-lesson" tabIndex={-1}>Loïc · {lesson.title}</h3>
      <p role="status">{lesson.instruction}</p>
      {tab === "play" && !choosing && attempt && <p className={styles.lessonProof} data-loic-dice-attempt={attempt.id}>
        {mode === "practice" && proof.practiceAttemptId ? "Essayé · " : ""}{proof.resolved}/6 étapes {isExample ? "essayées" : "confirmées"}
      </p>}
      <div className={styles.nav}>
        {targetSelector && <button type="button" className={styles.primary} onClick={() => {
          const control = arena.current?.querySelector<HTMLButtonElement>(targetSelector);
          if (!control || control.matches(":disabled") || !control.getClientRects().length) return;
          control.scrollIntoView({ block:"center" });
          control.focus({ preventScroll:true });
        }}>Me montrer</button>}
        <button type="button" onClick={() => {
          setTutorial(false);
          requestAnimationFrame(() => helpButton.current?.focus({ preventScroll:true }));
        }}>Mettre l’aide en pause</button>
      </div>
      {lesson.detail && <details><summary>Pourquoi ?</summary><p>{lesson.detail}</p></details>}
    </aside>}
    {pointedControl && targetSelector && pointedControl.matches(targetSelector) && <KqTutorialHand target={pointedControl} />}
    {problem && <div className={styles.notice} role="alert">{problem}{" "}
      {unknown ? <button type="button" data-loic-dice-control="check" disabled={busy} onClick={() => pending.current && void send(pending.current)}>Vérifier cette action</button>
        : <button type="button" disabled={busy} onClick={() => void refresh()}>Actualiser</button>}
    </div>}
    {!board ? (!problem && <KqGameLoading>Ouverture de l’Arène…</KqGameLoading>) : <>
      {tab !== "hall" && <nav className={styles.nav} aria-label="Dans l’Arène">
        <button type="button" onClick={() => window.location.assign(standings)}>Classement des duels actuel</button>
        {tab === "play" && <button type="button" onClick={showModes}>Changer de mode</button>}
        {tab === "play" && isExample && <button type="button" onClick={exitExample}>Quitter l’essai</button>}
      </nav>}
      {tab === "hall" ? <KqCompetitionHall onChoose={station => station === "competition-table" ? showModes() : showDuels()} />
        : tab === "modes" ? <section className={styles.sheet} aria-labelledby="competition-modes-heading" data-loic-arena-modes>
          <h3 ref={modeHeading} tabIndex={-1} id="competition-modes-heading">Table de dés</h3>
          <div className={styles.modes}>
            <div><button type="button" className={styles.primary} aria-describedby="kq-practice-note" data-loic-dice-control="practice" disabled={blocked} onClick={() => chooseMode("practice")}>Entraînement</button>
              <p id="kq-practice-note">{board.practice && !board.practice.expired && board.practice.phase !== "complete" ? "Reprends ta tentative en cours, hors classement." : "Joue seul, sans effet sur le classement."}</p></div>
            {board.ranked && !board.ranked.expired && !board.ranked.submitted &&
              <div><button type="button" disabled={blocked} onClick={() => chooseMode("ranked")}>Reprendre mon ancienne partie</button>
                <p>Seul l’ancien tableau recevra ce résultat.</p></div>}
          </div>
          <PracticeHands blocked={blocked} onChoose={beginExample} />
          <details><summary>Et pour le Général ou les missions de duel ?</summary>
            <p>La Table de dés ne fait avancer ni le Général ni les missions de duel. Dans Jury &amp; duels, chaque Fleur avec un verdict compte une fois pour les missions, même en entraînement. Seuls les duels classés contre un humain contribuent aux points de duel du Général.</p>
          </details>
        </section> : tab === "duels" ? <section className={styles.sheet} data-loic-arena-board>
        {selectedDuel ? <KqCompetitionDuelReveal duel={selectedDuel} onBack={()=>{
          setSelectedDuel(null);
          requestAnimationFrame(()=>duelOpener.current === null ? duelsHeading.current?.focus() : document.getElementById(`competition-duel-open-${duelOpener.current}`)?.focus());
        }} /> : <>
        <h3 ref={duelsHeading} tabIndex={-1}>Historique des sept dernières journées closes</h3>
        <p>Ces résultats appartiennent à l’ancienne table de dés.</p>
        <details><summary>Comment se décide le rang ?</summary>
          <p>Le jury compare cinq axes. Deux manches gagnées sur trois donnent la victoire, quelle que soit la moyenne sur 10. Le classement cumule les victoires, puis départage au taux de victoire. Les jours de forte affluence offrent davantage de duels et de victoires possibles.</p>
        </details>

        {board.rankingCalculating && <p role="status">Classement provisoire. Calcul en cours, seules les journées entièrement résolues comptent.</p>}
        {board.ranking.length ? <table className={styles.table}>{board.rankingCalculating && <caption>Rangs provisoires</caption>}<thead><tr><th scope="col">Rang</th><th scope="col">Joueur</th><th scope="col">Victoires</th><th scope="col">Duels</th></tr></thead><tbody>
          {board.ranking.map((row, i) => <tr key={i}><td>{row.rank}</td><th scope="row">{row.player}{row.own && " (toi)"}</th><td>{row.wins}</td><td>{row.duels}</td></tr>)}
        </tbody></table> : !board.rankingCalculating && <p>Le classement apparaîtra après les premiers duels.</p>}
        <h3>Mes confrontations</h3>
        {!!board.entries?.length && <div aria-live="polite">
          {board.entries.map(item => <EntryStatus key={item.day} entry={item} />)}
        </div>}
        {(board.rankingCalculating || board.entries?.some(item => item.status === "registered")) &&
          <button type="button" onClick={() => void refresh()}>Actualiser le classement</button>}
        <p>Prochaine clôture · {dateFormat.format(new Date(board.closesAt))} (Paris).</p>
        {board.duels.length === 30 && <p>Les 30 derniers duels sont affichés.</p>}
        {board.duels.length ? <ul className={styles.results}>{board.duels.map((duel, i) => <li key={i}>
          <p>{duel.day} · {duel.won ? "Victoire" : "Défaite"} contre {duel.opponent}{duel.rounds.length > 0 && duel.rounds.every(round => round.won !== undefined) && ` · ${duel.roundsWon}/${duel.rounds.length} manches`}</p>
          <button id={`competition-duel-open-${i}`} type="button" aria-label={`Voir le duel contre ${duel.opponent} du ${duel.day}`} onClick={()=>{duelOpener.current=i;setSelectedDuel(duel);}}>Voir le duel</button>
        </li>)}</ul> : <p>Aucun duel résolu pour le moment.</p>}

        </>}
      </section> : <>
        {choosing ? <section ref={preparation} tabIndex={-1} aria-label="Préparer ma partie" className={styles.sheet}>
          <h3>Préparer ma partie</h3>
          <p>{mode === "ranked" ? `Une tentative classée par cycle. Inscris ton score avant le ${dateFormat.format(new Date(board.closesAt))} (Paris).` : "En entraînement, tous tes Buddies sont disponibles et la rotation reste inchangée."}</p>
          {mode === "ranked" && <p>Commencer engage la variété, même si tu abandonnes ou si tu n’inscris pas ton score. Pour la reprendre, joue deux autres variétés en classé.</p>}
          {mode === "practice" && (!board.buddies.length || !board.cards.length) && <PracticeHands blocked={blocked} onChoose={beginExample} />}
          {mode === "ranked" && board.buddies.length > 0 && <p>
            <strong>Disponibles · {board.buddies.filter(item => item.available).length}/{board.buddies.length}</strong>
            {board.buddies.length < 3 ? " · Il faut trois variétés pour enchaîner les cycles sans blocage." :
              board.buddies.length === 3 ? " · Avec quatre variétés, tu gardes au moins deux choix à chaque cycle." : ""}
          </p>}
          <fieldset disabled={blocked}><legend>1. Choisir un Buddie</legend>
            {!board.buddies.length && <p>Aucun Buddie disponible dans ta collection.</p>}
            {visibleBuddy && <section className={styles.buddyCarousel} aria-roledescription="carrousel" aria-label="Buddies" tabIndex={0}
              onKeyDown={event=>{if(event.key==="ArrowLeft"||event.key==="ArrowRight"){event.preventDefault();changeBuddy(event.key==="ArrowLeft"?-1:1);}}}>
              <div className={styles.buddyCard} aria-live="polite" onTouchStart={event=>{
                const point=event.touches[0];buddyTouch.current=event.touches.length===1 && point?{x:point.clientX,y:point.clientY}:undefined;
              }} onTouchCancel={()=>{buddyTouch.current=undefined;}} onTouchEnd={event=>{
                const start=buddyTouch.current,end=event.changedTouches[0];buddyTouch.current=undefined;
                if(start && end && Math.abs(end.clientX-start.x)>45 && Math.abs(end.clientX-start.x)>Math.abs(end.clientY-start.y)*1.3) changeBuddy(end.clientX<start.x?1:-1);
              }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- same collection art */}
                {visibleBuddy.imageUrl && <img src={visibleBuddy.imageUrl} alt="" decoding="async" />}
                <div><small>{(buddyIndex % board.buddies.length)+1} / {board.buddies.length}</small><h3>{visibleBuddy.name}</h3>
                <p>{buddyRanks[visibleBuddy.advantage] ?? visibleBuddy.rarity} · {visibleBuddy.advantage ? `+${visibleBuddy.advantage} XP au départ` : "Sans bonus XP"}</p></div>
              </div>
              <div className={styles.nav}>
                <button type="button" disabled={board.buddies.length<2} onClick={()=>changeBuddy(-1)}>‹ Précédent</button>
                <button type="button" data-loic-dice-control={mode === "ranked" && !visibleBuddy.available ? "buddie" : undefined} disabled={board.buddies.length<2} onClick={()=>changeBuddy(1)}>Suivant ›</button>
              </div>
              <button type="button" data-loic-dice-control={mode === "practice" || visibleBuddy.available ? "buddie" : undefined} aria-pressed={buddie===visibleBuddy.code} disabled={mode==="ranked" && !visibleBuddy.available}
                onClick={()=>setBuddie(visibleBuddy.code)}>{buddie===visibleBuddy.code?"Buddie choisi":"Choisir ce Buddie"}</button>
              {mode==="ranked" && !visibleBuddy.available && <p>Indisponible en classé. {visibleBuddy.rotationRemaining === 1 ? "Joue encore une autre variété en classé pour le retrouver." : "Joue deux autres variétés différentes en classé pour le retrouver."}</p>}
            </section>}
          </fieldset>
          <fieldset disabled={blocked}><legend>2. Préparer la main ({deck.length}/{KQ_COMPETITION_DECK_LIMIT})</legend>
            <p>Une seule copie par carte. Les cartes restent dans ta collection après la partie. Tu peux aussi jouer sans carte.</p>
            <details open={!board.cards.length}><summary>Comment obtenir mes premières cartes ?</summary>
              <p>Dans Missions, récolte 5 Buddies différents pour gagner « Deuxième chance », puis 10 pour la « Loupe à trichomes ». Les auxiliaires restent en réserve.</p>
            </details>
            <details><summary>Comment les cartes influencent-elles la note ?</summary>
              <p>Une carte jouée ajoute 2 points au calcul de Maîtrise, dans la limite de 99, même si sa protection ne sert pas. Le poids simulé de la récolte n’entre pas dans la note de la Table.</p>
            </details>
            {!!board.cards.length && <KqCompetitionBotteCarousel mode="deck" cards={board.cards} deck={deck}
              limit={KQ_COMPETITION_DECK_LIMIT} blocked={blocked} art={card=><BotteIllustration code={card.code}/>}
              onToggle={code=>setDeck(previous=>previous.includes(code)?previous.filter(item=>item!==code)
                :previous.length<KQ_COMPETITION_DECK_LIMIT?[...previous,code]:previous)} />}
          </fieldset>
          <div aria-live="polite">
            {chosenBuddy && <p><strong>{chosenBuddy.name}</strong> · {hand.length ? `${hand.length} carte${hand.length === 1 ? "" : "s"} en main` : "Sans carte"}</p>}
            {hand.length > 0 && <ul aria-label="Ma sélection">{hand.map(card => <li key={card.code}>{card.name} · {card.xp} XP · {card.timing}</li>)}</ul>}
          </div>
          {tutorial && mode === "practice" && !board.buddies.length && <div>
            <p>Exemple local avec un Buddie prêté. Rien n’est ajouté à ta partie ou au classement.</p>
            <button type="button" data-loic-dice-control="example" onClick={() => beginExample(0)} disabled={blocked}>Essayer ou reprendre avec un Buddie prêté</button>
          </div>}
          <button type="button" data-loic-dice-control="start" className={styles.primary} disabled={blocked || !playableBuddy || mode === "ranked"}
            onClick={() => void send({ action: "start", mode, buddieCode: buddie, deck, key: crypto.randomUUID() })}>Commencer {mode === "ranked" ? "ma tentative classée" : "l’entraînement"}</button>
        </section> : attempt && <section ref={preparation} tabIndex={-1} className={styles.sheet} aria-label="Partie actuelle" aria-busy={busy}>
          {isExample && <p><strong>Exemple local</strong>{example.size > 0 && ` · ${example.size} cartes prêtées`} · rien n’est inscrit en jeu.</p>}
          <div className={styles.progress} role="status">
            <strong>{attempt.phase === "complete" ? "Bilan de partie" : `Étape ${attempt.stageIndex + 1}/6 · ${attempt.stage}`}</strong>
            <span>{attempt.buddieName}{attempt.buddieAdvantage > 0 ? ` · +${attempt.buddieAdvantage} XP au départ` : ""}</span>
            <span>{attempt.xp} XP · Qualité {attempt.quality} · Pression {attempt.pressure}</span>
          </div>
          <KqCompetitionSteps active={attempt.stageIndex} complete={attempt.phase === "complete"} />
          {attempt.expired && attempt.phase !== "complete" ? <p>Ce cycle est clos. Une tentative incomplète ne participe pas aux duels.</p> : attempt.phase === "complete" ? <>
            {attempt.result ? <>
              <h3>Score : {describeNumber(attempt.result.score)}/10</h3>
              <dl className={styles.scores}>{Object.entries(attempt.result.stats).map(([name, value]) => value === undefined ? null : <div key={name}><dt>{stats[name] ?? name}</dt><dd>{describeNumber(value)}/100</dd></div>)}</dl>
            </> : <p>Aucun score admissible pour cette tentative.</p>}
            {mode === "ranked" ? attempt.submitted ? <>{entry ? <EntryStatus entry={entry} /> : <p>Score inscrit pour la journée du {attempt.day}. Consulte le tableau pour voir les duels enregistrés.</p>}<button type="button" className={styles.primary} data-loic-dice-control="ranking" onClick={showDuels}>Voir mes duels</button></>
              : attempt.expired ? <p>Le cycle est clos. Ce score ne sera pas inscrit.</p>
              : attempt.result && <button className={styles.primary} type="button" disabled={blocked || !board.rankedOpen} onClick={() => act("submit")}>Inscrire ce score au duel</button>
              : <div className={styles.nav}><button type="button" className={styles.primary} disabled={blocked} onClick={() => { if (isExample) beginExample(example.size, false); else { setNewAttempt(true); setBuddie(""); } }}>{isExample ? "Recommencer l’exemple" : "Nouvel entraînement"}</button>
                <button type="button" data-loic-dice-control="ranking" disabled={blocked} onClick={showDuels}>Voir l’historique de la Table</button></div>}
          </> : <>
            {attempt.situation && (() => {
              const { situation } = attempt;
              const art = situation.verdict?.artwork ?? situation.artwork;
              return <article className={styles.situationCard} data-competition-situation={situation.code || undefined}>
                {/* The original situation art gives context; the live target and outcome stay readable as text. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {art && <img className={styles.situationArtwork} data-competition-situation-art src={art.src} alt={art.alt} width={480} height={480} decoding="async" />}
                <div>
                  <h3>{situation.verdict?.label ?? situation.name}</h3>
                  <p>{situation.verdict?.trait ?? situation.story}</p>
                  {!situation.verdict && <p className={styles.target}><strong>Réussites requises : {situation.target}</strong></p>}
                </div>
              </article>;
            })()}
            <KqCompetitionInterior phase="play">
              {attempt.dice ? <Dice dice={attempt.dice} validated={attempt.phase === "resolved"} /> : <span className={styles.tableState}>{busy ? "Lancer en cours…" : "Dés prêts à lancer"}</span>}
            </KqCompetitionInterior>
            {attempt.dice && <ul className={styles.diceKey} aria-label="Lecture des dés"><li><b>1</b> Danger</li><li><b>2–3</b> Neutre</li><li><b>4–6</b> Réussite</li></ul>}
            {attempt.phase === "rolled" && preview && <p role="status" aria-atomic="true">
              {preview.total} sur {preview.target} · {preview.dangers} danger{preview.dangers === 1 ? " actif" : "s actifs"} · <strong>{outcomes[preview.outcome]} si tu valides</strong>
            </p>}
            {isExample && example.size > 0 && (attempt.phase === "prepare" || attempt.phase === "rolled") && <p role="status">
              {playable > 0
                ? "Joue une carte ou garde tes XP pour la suite."
                : attempt.stageIndex === 0 ? "Le premier verdict te donnera de l’XP pour la suite." : "Aucune carte jouable pour l’instant."}
            </p>}
            <div className={styles.nav}>
              {isExample && playable > 0 && <button type="button" onClick={() => {
                if (!handDetails.current) return;
                handDetails.current.open = true;
                const carousel = handDetails.current.querySelector<HTMLElement>("[data-botte-carousel]");
                carousel?.focus({ preventScroll: true });
                carousel?.scrollIntoView({ block: "start" });
              }}>Voir ma main · {playable} carte{playable === 1 ? "" : "s"} jouable{playable === 1 ? "" : "s"}</button>}
              {attempt.phase === "prepare" && <>
                <button type="button" className={styles.primary} data-loic-dice-control="roll" disabled={blocked} onClick={() => act("roll")}>Lancer les dés</button>
                {(!isExample || example.size > 0) && attempt.stabilize && <div>
                  <button type="button" disabled={blocked || !attempt.stabilize.allowed} onClick={() => act("stabilize")}>Stabiliser · 2 XP</button>
                  <small>{attempt.stabilize.reason}</small>
                </div>}
              </>}
              {attempt.phase === "rolled" && <button type="button" className={styles.primary} data-loic-dice-control="resolve" disabled={blocked} onClick={() => act("resolve")}>Valider les dés</button>}
              {attempt.phase === "resolved" && <button type="button" className={styles.primary} data-loic-dice-control="next" disabled={blocked} onClick={() => act("next")}>{attempt.stageIndex === 5 ? "Voir mon score" : "Étape suivante"}</button>}
            </div>
          </>}
          {!!attempt.notices.length && <ul aria-live="polite">{attempt.notices.map((notice, i) => <li key={i}>{notice}</li>)}</ul>}
          {!!attempt.cards.length && <details ref={handDetails} open={attempt.phase === "prepare" || attempt.phase === "rolled"}><summary>Ma main{!attempt.expired && (attempt.phase === "prepare" || attempt.phase === "rolled") && (playable ? ` · ${playable} jouable${playable > 1 ? "s" : ""}` : " · aucune carte jouable")}</summary>
            <KqCompetitionBotteCarousel key={attempt.id+":"+attempt.stageIndex+":"+attempt.phase} mode="hand" cards={attempt.cards} showPlayableFirst={isExample}
              blocked={blocked || attempt.expired} art={card=><BotteIllustration code={card.code}/>}
              onPlay={code=>act("card", code)} />
          </details>}
          {!!attempt.history.length && <details open={attempt.phase === "resolved" || attempt.phase === "complete"}><summary>Résultats des étapes ({attempt.history.length}/6)</summary>
            <ol className={styles.results}>{attempt.history.map((entry, i) => <li key={i}><strong>{entry.stage} · {outcomes[entry.outcome] ?? entry.outcome}</strong><span>{entry.trait} · Dés {entry.dice?.join(" · ")}{entry.qualityDelta !== undefined ? ` · Qualité ${entry.qualityDelta >= 0 ? "+" : ""}${entry.qualityDelta}` : ""}{entry.xpGain ? ` · +${entry.xpGain} XP` : ""}</span></li>)}</ol>
          </details>}
        </section>}
      </>}
    </>}
    {busy && <p role="status">Action en cours…</p>}
  </section>;
}
