"use client";

import { KqGestureArt } from "./KqGestureArt";
import { missionArt, missionCue } from "./kq-mission-cue";
import { KqGameLoading } from "./KqGameLoading";
import Link from "@/components/navigation/NavigationLink";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, Coins, Gift, LockKeyhole, RefreshCw, Sparkles, Trophy, Users } from "lucide-react";
import { KQ_MISSION_COPY, KQ_MISSION_DIFFICULTIES, getKqMissionContinuation, getKqMissionRewardLabel, isKqMissionCode, type KqMission, type KqMissionClaim, type KqMissionCode, type KqMissionDestination, type KqMissionReward, type KqMissionSnapshot, type KqMissionTrack } from "@/lib/kanab-quest-missions";
import { isKqMissionProgression, type KqLevelReward, type KqLevelRewardCode } from "@/lib/kanab-quest-mission-progression";
import { CommunityMissionWelcome, CommunityMissionsBoard } from "@/components/missions/CommunityMissionsBoard";
import styles from "./KqMissionCenter.module.css";
import retro from "../contest/ArenaRetro.module.css";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import { KqSupportPackOpening, requestKqSupportPackOpening, type KqOpenedSupportCard } from "./KqSupportPackOpening";
import { KqAllocationBar, KqProgressMeter } from "./KqVisuals";
import { KqHelpDashboard, KqHelpGrid, KqHelpNote, KqHelpSteps } from "./KqHelpDashboard";
import { KqChapterHeading } from "./KqChapterHeading";
import { KqMissionFocusNotice, KqMissionPinButton, useKqPinnedMissionCode } from "./KqPinnedMission";
import { getKqMissionOverview, getKqMissionSpotlight, isKqMissionRewardUnavailable as isRewardUnavailable } from "@/lib/kanab-quest-mission-overview";
import { KqMissionRewardArtwork as RewardArtwork } from "./KqMissionRewardArtwork";
import { KqMissionProgression } from "./KqMissionProgression";

const TRACK_TITLES: Record<KqMissionTrack, string> = {
  culture: "Culture & Buddies",
  quality: "Qualité & savoir-faire",
  preparation: "Stockage & transformation",
  online: "Vente en ligne",
  shops: "Boutiques partenaires",
  trim: "Trim",
  staff: "Personnel",
  social: "Réseaux",
  collection: "Collection",
  jury: "Jury des lots",
  finance: "Finances",
  prospecting: "Prospection",
};
type RewardCode = KqMissionCode | KqLevelRewardCode;
type MissionReceipt = KqMissionClaim & { code: RewardCode };
type MissionPack = { entitlementId: string; cardCount: number; code: RewardCode };

// Older already-earned packs retain their original reward when the catalog evolves.
function missionReward(mission: { reward?: KqMissionReward; cardCount: number }): KqMissionReward {
  return mission.reward ?? { kind: "pack", cardCount: mission.cardCount };
}

export function KqMissionCenter({ embedded = false, onOpen, initialSection = "challenges", initialTrack = "all", focusInitialTrack = false }: { embedded?: boolean; onOpen: (view: KqMissionDestination, missionCode?: KqMissionCode) => void; initialSection?: "community" | "challenges"; initialTrack?: KqMissionTrack | "all"; focusInitialTrack?: boolean }) {
  const api = useKqTutorialApi();
  const rewardLabel = (reward: KqMissionReward) => api.isTutorial && reward.kind === "pack"
    ? `Pack de ${reward.cardCount} cartes`
    : getKqMissionRewardLabel(reward);
  const pinnedCode = useKqPinnedMissionCode();
  const [section, setSection] = useState(initialSection);
  const [selectedTrack, setSelectedTrack] = useState<KqMissionTrack | "all" | "ready" | "focus">(initialTrack === "all" && !api.isTutorial ? "focus" : initialTrack);
  const [data, setData] = useState<KqMissionSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [signedOut, setSignedOut] = useState(false);
  const [reward, setReward] = useState<MissionReceipt | null>(null);
  const [activePack, setActivePack] = useState<MissionPack | null>(null);
  const [packCards, setPackCards] = useState<KqOpenedSupportCard[]>([]);
  const [packError, setPackError] = useState("");
  const [opening, setOpening] = useState(false);
  const [openedEntitlements, setOpenedEntitlements] = useState<string[]>([]);
  const openingLock = useRef(false);
  const claiming = useRef(false);
  const mounted = useRef(false);
  const receiptHeading = useRef<HTMLHeadingElement>(null);
  const [choosingTrack, setChoosingTrack] = useState(false);
  const trackTrigger = useRef<HTMLButtonElement>(null);
  const pickerHeading = useRef<HTMLHeadingElement>(null);
  const tracksRef = useRef<HTMLDivElement>(null);
  const entryHeading = useRef<HTMLHeadingElement>(null);
  const entryFocused = useRef(false);
  const requestVersion = useRef(0);
  const invalidateRequests = useCallback(() => { requestVersion.current++; }, []);

  const refresh = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoading(true);
    try {
      const response = await api.request("/api/arena/placard/missions", { cache: "no-store", signal: AbortSignal.timeout(10_000) });
      const payload = await response.json();
      if (version !== requestVersion.current) return;
      setSignedOut(response.status === 401);
      if (!response.ok) throw new Error(payload.error || "Impossible de charger tes missions.");
      setData(payload); setError("");
    } catch (failure) {
      if (version === requestVersion.current) setError(failure instanceof Error ? failure.message : "Connexion interrompue. Réessaie.");
    } finally { if (version === requestVersion.current) setLoading(false); }
  }, [api]);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    const update = () => { if (!claiming.current && !openingLock.current) void refresh(); };
    const unsubscribe = api.subscribe(["focus", "kq:market-updated", "kq:boosters-updated", "kq:storage-updated", "arena:progress-updated", "kq:staff-updated", "kq:social-updated", "kq:collection-updated", "kq:treasury-updated"], update);
    const onReturn = (event: PageTransitionEvent) => { if (event.persisted) update(); };
    if (!api.isTutorial) window.addEventListener("pageshow", onReturn);
    return () => {
      window.removeEventListener("pageshow", onReturn);
      mounted.current = false;
      invalidateRequests();
      unsubscribe();
    };
  }, [refresh, invalidateRequests, api]);

  useEffect(() => {
    if (reward) receiptHeading.current?.focus();
  }, [reward]);

  useEffect(() => {
    if (!focusInitialTrack || entryFocused.current || loading || !data || !entryHeading.current) return;
    entryFocused.current = true;
    entryHeading.current.focus({ preventScroll: true });
    entryHeading.current.scrollIntoView({ block: "start", behavior: "instant" });
  }, [data, focusInitialTrack, loading]);

  async function claim(mission: KqMission | KqLevelReward) {
    if (claiming.current || openingLock.current || loading || error || ("unlocked" in mission && !mission.unlocked) || !mission.claimable || isRewardUnavailable(mission, data?.collectionActive === true)) return;
    claiming.current = true; setBusy(mission.code); setError(""); setReward(null);
    try {
      const response = await api.request("/api/arena/placard/missions", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: mission.code }),
        signal: AbortSignal.timeout(15_000),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Impossible de récupérer cette récompense.");
      const receivedReward = missionReward(payload);
      api.notify("kq:missions-updated");
      if (receivedReward.kind === "cash") {
        api.notify("kq:equipment-updated");
        api.notify("kq:treasury-updated");
      } else if (receivedReward.kind === "card" || receivedReward.kind === "buddie") api.notify("kq:collection-updated");
      else api.notify("kq:boosters-updated");
      // A successful claim still refreshes the parent collection if its dialog
      // was closed while the server confirmed the reward.
      if (!mounted.current) return;
      setReward({ ...payload, reward: receivedReward, code: mission.code });
      await refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Connexion interrompue. Tu peux réessayer sans perdre ta récompense.");
    } finally { claiming.current = false; setBusy(null); }
  }

  async function openPack(pack: MissionPack) {
    if (openingLock.current || openedEntitlements.includes(pack.entitlementId)) return;
    if (!api.isTutorial) {
      window.location.assign(`/kanab-quest/bottes-v10/index.html#lot=${encodeURIComponent(pack.entitlementId)}`);
      return;
    }
    openingLock.current = true;
    setActivePack(pack); setOpening(true); setPackCards([]); setPackError("");
    try {
      const cards = await requestKqSupportPackOpening(api.request, pack.entitlementId);
      setPackCards(cards);
      setOpenedEntitlements(current => [...current, pack.entitlementId]);
      setData(current => current ? { ...current, missions: current.missions.map(mission => mission.entitlementId === pack.entitlementId ? { ...mission, packAvailable: false } : mission) } : current);
    } catch (failure) {
      setPackError(failure instanceof Error && failure.name !== "TimeoutError" ? failure.message : "Connexion interrompue. Actualise tes missions avant de réessayer.");
    } finally {
      // Reconcile after an ambiguous response too: the server may have opened
      // the pack even if its response did not reach this browser.
      await refresh();
      api.notify("kq:collection-updated");
      api.notify("kq:boosters-updated");
      openingLock.current = false; setOpening(false);
    }
  }

  const packIsOpened = (entitlementId: string) => openedEntitlements.includes(entitlementId) || [...(data?.missions ?? []), ...(data?.progression?.rewards ?? [])].some(mission => mission.entitlementId === entitlementId && mission.packAvailable === false);
  const returnFromPack = (pack: MissionPack) => {
    setActivePack(null);
    // Existing packs need the same next-objective receipt as newly won packs.
    // Closing the reveal never claims another reward or skips its explanation.
    setReward(current => current?.code === pack.code ? current : {
      ...pack, reward: { kind: "pack", cardCount: pack.cardCount }, replayed: true,
    });
    requestAnimationFrame(() => receiptHeading.current?.focus());
  };

  const chooseAnotherTrack = () => {
    setChoosingTrack(true);
    requestAnimationFrame(() => pickerHeading.current?.focus());
  };
  const cancelTrackChoice = () => {
    setChoosingTrack(false);
    requestAnimationFrame(() => trackTrigger.current?.focus());
  };
  const showTrack = (track: typeof selectedTrack) => {
    setSelectedTrack(track);
    setReward(null);
    setChoosingTrack(false);
    requestAnimationFrame(() => {
      const first = tracksRef.current?.querySelector("h2") ?? trackTrigger.current;
      first?.focus({ preventScroll: true });
      first?.scrollIntoView({ block: "center", behavior: "instant" });
    });
  };

  const overview = data ? getKqMissionOverview(data) : null;
  const claimed = overview?.claimed ?? 0;
  const ready = overview?.ready ?? 0;
  const unavailable = overview?.unavailable ?? 0;
  const total = overview?.total ?? 0;
  const spotlight = overview ? getKqMissionSpotlight(overview, pinnedCode) : null;
  const focused = selectedTrack === "focus" && spotlight !== null;
  const visibleTracks = focused ? [spotlight] : overview?.tracks.filter(item => selectedTrack === "all" || selectedTrack === "focus" || (selectedTrack === "ready" ? item.state === "ready" : item.track === selectedTrack)) ?? [];
  const progression = isKqMissionProgression(data?.progression) ? data.progression : null;
  const levelRewardsReady = progression?.rewards.filter(item => item.claimable && !item.claimed && !isRewardUnavailable(item, data?.collectionActive === true)).length ?? 0;
  const availableMissions = [...(data?.missions ?? []), ...(progression?.rewards ?? [])].filter((mission) => mission.packAvailable && mission.entitlementId && !openedEntitlements.includes(mission.entitlementId));
  // An entitlement may contain two packs. Count rewards, not unopened packs.
  const availableLabel = availableMissions.length === 1 ? "Voir ma récompense" : `Voir mes ${availableMissions.length} récompenses`;
  const nextPack = availableMissions[0];
  const receivedReward = reward ? missionReward(reward) : null;
  const rewardOpened = reward?.entitlementId ? packIsOpened(reward.entitlementId) : false;
  const receiptPack = receivedReward?.kind === "pack" && reward?.entitlementId ? { entitlementId: reward.entitlementId, cardCount: reward.cardCount, code: reward.code } : null;
  const continuation = reward && isKqMissionCode(reward.code) && !loading && !error ? getKqMissionContinuation(data, reward.code) : { status: "pending" as const };
  const nextMission = continuation.status === "next" ? continuation.mission : null;
  const continuationVisible = !!nextMission && (!receiptPack || rewardOpened);
  const nextCopy = nextMission ? KQ_MISSION_COPY[nextMission.code] : null;
  const nextRewardUnavailable = nextMission ? isRewardUnavailable(nextMission, data?.collectionActive === true) : false;
  const rewardTitle = reward && receivedReward ? receivedReward.kind === "cash"
    ? `${rewardLabel(receivedReward)} ${reward.replayed ? "déjà crédités" : "crédités"} !`
    : receivedReward.kind === "card" || receivedReward.kind === "buddie"
      ? `${receivedReward.name ?? rewardLabel(receivedReward)} ${reward.replayed ? "a déjà été reçu" : "rejoint ta collection"} !`
      : api.isTutorial
        ? rewardOpened ? "Ton pack est ouvert." : reward.replayed ? "Ton pack est déjà récupéré." : `Bravo ! Un pack de ${reward.cardCount} cartes gagné.`
        : rewardOpened ? "Récompense ouverte." : reward.replayed ? "Récompense déjà récupérée." : `Bravo ! ${rewardLabel(receivedReward)} à ouvrir.`
    : "";

  const trackControls = <>
    {overview ? <p className={styles.summary} data-mission-summary>{claimed} / {total} étapes accomplies{ready > 0 ? <> · <strong>{ready} récompense{ready > 1 ? "s" : ""} prête{ready > 1 ? "s" : ""}</strong></> : null}{unavailable > 0 ? <> · {unavailable} récompense{unavailable > 1 ? "s" : ""} temporairement indisponible{unavailable > 1 ? "s" : ""}</> : null}{error ? " · Dernier état connu" : null}</p> : null}
    <div className={styles.toolbar}>
      {overview && total > 0 && <button className={styles.chooseTrack} ref={trackTrigger}
        type="button" data-mission-choose disabled={busy !== null || opening}
        onClick={chooseAnotherTrack}>Choisir un défi <ArrowRight size={18} aria-hidden="true" /></button>}
      {!error && <button type="button" aria-label={loading ? "Actualisation des objectifs" : "Actualiser les objectifs"} disabled={loading || busy !== null || opening} onClick={() => void refresh()}><RefreshCw size={18} aria-hidden="true" /></button>}
    </div>
  </>;

  const trackPicker = <section className={styles.picker} data-mission-picker aria-label="Choisir un défi"
    onKeyDown={event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); cancelTrackChoice(); }
    }}>
    <header>
      <h2 tabIndex={-1} ref={pickerHeading}>Choisir un défi</h2>
      <button type="button" onClick={cancelTrackChoice}>Retour</button>
    </header>
    <div className={styles.quickChoices}>
      {!api.isTutorial && <button type="button" data-mission-filter="focus" aria-pressed={selectedTrack === "focus"} onClick={() => showTrack("focus")}>À faire maintenant</button>}
      <button type="button" data-mission-filter="ready" aria-pressed={selectedTrack === "ready"} onClick={() => showTrack("ready")}>Récompenses prêtes ({ready})</button>
      <button type="button" data-mission-filter="all" aria-pressed={selectedTrack === "all"} onClick={() => showTrack("all")}>Tous les parcours</button>
    </div>
    <div className={styles.choices}>
      {overview?.tracks.map(({ track, current, state }) => (
        <button type="button" data-mission-filter={track} key={track} aria-pressed={selectedTrack === track} onClick={() => showTrack(track)}>
          <KqGestureArt kind={missionArt[track]} size={44} />
          <span><strong>{TRACK_TITLES[track]}</strong>
            <small>{current ? KQ_MISSION_COPY[current.code].title : "Parcours terminé"}</small>
            {state === "ready" && <small>Récompense prête</small>}
            {state === "unavailable" && <small>Récompense indisponible</small>}
            {state === "locked" && <small>Étape verrouillée</small>}
          </span>
          {selectedTrack === track ? <Check size={18} aria-label="Parcours affiché" /> : <ArrowRight size={18} aria-hidden="true" />}
        </button>
      ))}
    </div>
  </section>;

  return <main className={styles.center} data-sylvain-target="missions" data-embedded={embedded || undefined}
    data-sylvain-seen={!api.isTutorial && section === "challenges" && overview && !loading && !error && total > 0 ? "missions" : undefined} tabIndex={-1}>
    {!embedded && section === "challenges" && <KqChapterHeading title="Mes missions" level={1} compact />}
    <nav className={styles.sections} data-kq-palette="choices" aria-label="Parcours des missions"><button className={retro.sectionSign} type="button" aria-pressed={section === "challenges"} onClick={() => { setChoosingTrack(false); setSection("challenges"); }}><Trophy size={18} aria-hidden="true" />Mes défis</button><button className={retro.sectionSign} type="button" aria-pressed={section === "community"} onClick={() => { setChoosingTrack(false); setSection("community"); }}><Users size={18} aria-hidden="true" />Communauté</button></nav>
    {section === "community" ? <>{!embedded && <CommunityMissionWelcome />}<CommunityMissionsBoard /></> : choosingTrack ? trackPicker : <>
    {error ? <div className={styles.error} role="alert"><p>{error}</p>{signedOut ? <Link href="/compte/connexion?next=%2Farene%2Fplacard%3Fview%3Dmissions">Me connecter</Link> : <button type="button" disabled={loading || busy !== null} onClick={() => void refresh()}>Réessayer</button>}</div> : null}
    {nextPack?.entitlementId && !(receiptPack && !rewardOpened) ? <div className={styles.packs} data-mission-packs><button type="button" disabled={opening || busy !== null || loading || !!error} onClick={() => void openPack({ entitlementId: nextPack.entitlementId!, cardCount: nextPack.cardCount, code: nextPack.code })}><Gift size={19} aria-hidden="true" />{api.isTutorial ? "Ouvrir mon pack" : availableLabel + " de cartes"}<ArrowRight size={18} aria-hidden="true" /></button></div> : null}
    {reward && receivedReward ? <section className={styles.receipt} aria-label="Ta récompense et la suite" data-mission-receipt data-receipt-fresh={reward.replayed === false || undefined}>
      <div role="status"><h2 ref={receiptHeading} tabIndex={-1}>{rewardTitle}</h2><p>{receivedReward.kind === "cash" ? "Ta trésorerie du jeu est à jour." : receivedReward.kind === "buddie" ? "Ton Buddie est disponible dans ta collection." : receivedReward.kind === "card" ? "Ta carte rare est disponible dans ta collection." : rewardOpened ? "Tes cartes ont rejoint ta collection." : api.isTutorial ? "Ton pack est prêt à ouvrir." : "Retrouve ta récompense dans les packs de l’Arène."}</p>{!reward.replayed && (reward.xpAwarded ?? 0) > 0 ? <strong>+{reward.xpAwarded} XP</strong> : null}</div>
      {receiptPack && !rewardOpened ? <button type="button" disabled={opening || busy !== null} onClick={() => void openPack(receiptPack)}>{api.isTutorial ? "Ouvrir mon pack" : "Voir mes packs"}<ArrowRight size={18} aria-hidden="true" /></button> : <div className={styles.continuation} data-mission-continuation>
        {!isKqMissionCode(reward.code) ? <><button type="button" onClick={() => showTrack(api.isTutorial ? "all" : "focus")}>Retrouver mes défis<ArrowRight size={18} aria-hidden="true" /></button></> : nextMission && nextCopy ? <>
          <div className={styles.continuationHeading}><small>Ton prochain objectif · {TRACK_TITLES[nextMission.track]}</small><h3>{nextCopy.title}</h3><p>{api.isTutorial ? nextCopy.description : missionCue(nextMission)}</p></div>
          <KqProgressMeter label={nextCopy.progressLabel} value={nextMission.progress} max={nextMission.target}
            valueLabel={`${nextMission.progress.toLocaleString("fr-FR")} / ${nextMission.target.toLocaleString("fr-FR")}`}
            tone={nextMission.claimable ? "gold" : "teal"} />
          <p className={styles.continuationReward}><Gift size={17} aria-hidden="true" /><span>{nextMission.claimable ? "Objectif atteint · " : "À gagner · "}<strong>{rewardLabel(missionReward(nextMission))}</strong></span></p>
          {nextMission.claimable ? <button type="button" disabled={nextRewardUnavailable || busy !== null || opening || loading || !!error} onClick={() => void claim(nextMission)}>Récupérer cette récompense<ArrowRight size={18} aria-hidden="true" /></button>
            : <button type="button" disabled={busy !== null || opening} onClick={() => onOpen(nextCopy.destination, nextMission.code)}>{nextMission.track === "jury" && !api.isTutorial ? "Voir les lots à noter" : nextCopy.action}<ArrowRight size={18} aria-hidden="true" /></button>}
          <KqMissionPinButton mission={nextMission} disabled={busy !== null || opening || loading || !!error} />
          {nextMission.claimable && nextRewardUnavailable ? <p className={styles.unavailable}>Récompense temporairement indisponible. Ton objectif reste enregistré.</p> : null}
        </> : continuation.status === "complete" ? <>
          <h3>{TRACK_TITLES[continuation.track]} : parcours terminé !</h3>
          <button type="button" onClick={chooseAnotherTrack}>Choisir un autre défi<ArrowRight size={18} aria-hidden="true" /></button>
        </> : <><p role="status">{loading ? "Actualisation de ton prochain objectif…" : "Ta récompense est acquise. Actualise pour retrouver la suite de ton parcours."}</p>
          <button type="button" disabled={loading || busy !== null || opening} onClick={() => void refresh()}><RefreshCw size={17} aria-hidden="true" />Actualiser mes objectifs</button></>}
      </div>}
    </section> : null}
    {!focused ? trackControls : null}
    {loading && !data ? <KqGameLoading className={styles.loading}>On retrouve ta progression…</KqGameLoading> : null}
    {data ? <>
      {!data.collectionActive ? <p className={styles.error}>Les cartes et packs Botte du Chanvrier sont momentanément indisponibles. Tu peux toujours récupérer l’argent du jeu ; toute ta progression est conservée.</p> : null}
      {total === 0 ? <p className={styles.empty} data-mission-empty>Aucun défi disponible. Actualise tes objectifs.</p> : visibleTracks.length === 0 ? <div className={styles.empty} data-mission-empty-filter><p>{selectedTrack === "ready" ? "Aucune récompense prête à récupérer." : "Aucun défi disponible dans ce parcours."}</p><button type="button" onClick={() => showTrack("all")}>Voir tous les parcours</button></div> : null}
      {focused && !(continuationVisible && nextMission.code === spotlight.current?.code) ? <p className={styles.spotlightLabel} data-mission-spotlight>{error ? "Dernier défi connu" : spotlight.state === "ready" ? "Récompense à récupérer" : spotlight.current?.code === pinnedCode ? "Ton objectif épinglé" : null}</p> : null}
      <div ref={tracksRef} className={styles.tracks} data-mission-focused={focused || undefined}>
        {visibleTracks.map(({ track, missions, current, state }) => {
          if (continuationVisible && current?.code === nextMission.code) return null;
          const title = TRACK_TITLES[track];
          const copy = current ? KQ_MISSION_COPY[current.code] : null;
          const currentReward = current ? missionReward(current) : null;
          const rewardUnavailable = current ? isRewardUnavailable(current, data.collectionActive) : false;
          return <section key={track} className={styles.track} aria-label={title} data-mission-track={track} data-ready={state === "ready" || undefined}>
            <div className={styles.trackHeading}>{title}
              <span className={styles.moorings} aria-hidden="true">
                {missions.map(mission => <i key={mission.code} data-state={mission.claimed ? "claimed" : mission.claimable ? "ready" : mission.code === current?.code ? "current" : "waiting"}/>)}
              </span>
            </div>
            <div className={styles.body}>
              {current && copy && currentReward ? <>
                <div className={styles.objective}>
                  <KqGestureArt kind={missionArt[track]} size={60} />
                  <div><div className={styles.stepHeading}><span className={styles.eyebrow}>Étape {current.step} / {missions.length}</span><span className={styles.difficulty} data-level={copy.difficulty}>{typeof current.xp === "number" ? `+${current.xp} XP` : KQ_MISSION_DIFFICULTIES[copy.difficulty]}</span></div>
                <h2 ref={track === initialTrack ? entryHeading : undefined} tabIndex={-1}>{copy.title}</h2></div>
                </div>
                {(api.isTutorial || (!current.claimable && state !== "locked")) &&
                  <p className={styles.description}>{api.isTutorial ? copy.description : missionCue(current)}</p>}
                {state === "locked" ? <p className={styles.unavailable}>Étape verrouillée. Récupère la récompense précédente pour la débloquer.</p> : current.claimable ? <span className={styles.reached}><Check size={16} aria-hidden="true" />{rewardUnavailable ? "Objectif atteint · récompense indisponible" : "Objectif atteint"}</span> : null}
                {state === "locked" ? null : current.claimable ? <button type="button" data-mission-claim={current.code} className={styles.claim} disabled={rewardUnavailable || busy !== null || loading || opening || !!error} onClick={() => void claim(current)}><Gift size={18} aria-hidden="true" />{busy === current.code ? "Récupération…" : currentReward.kind === "pack" ? !api.isTutorial && currentReward.cardCount > 5 ? "Récupérer mes 2 packs" : "Récupérer mon pack" : currentReward.kind === "card" ? "Récupérer ma carte" : "Récupérer ma récompense"}</button>
                  : <button type="button" className={styles.action} disabled={busy !== null || opening || loading || !!error} onClick={() => onOpen(copy.destination, current.code)}>{track === "jury" && !api.isTutorial ? "Voir les lots à noter" : copy.action}<ArrowRight size={18} aria-hidden="true" /></button>}
                <div className={styles.missionMeter}><KqProgressMeter label={copy.progressLabel} value={current.progress} max={current.target}
                  valueLabel={`${current.progress.toLocaleString("fr-FR")} / ${current.target.toLocaleString("fr-FR")}`}
                  tone={current.claimable ? "gold" : "teal"} /></div>
                <div className={styles.reward} data-kind={currentReward.kind}><RewardArtwork reward={currentReward} /><span><small>{current.claimable ? "Récompense" : "À gagner"}</small><strong>{rewardLabel(currentReward)}</strong></span></div>
                <KqMissionPinButton mission={current} disabled={busy !== null || opening || loading || !!error} />
                {current.claimable && rewardUnavailable ? <p className={styles.unavailable}>Récompense temporairement indisponible. Ton objectif reste enregistré.</p> : null}
              </> : <div className={styles.complete}><Trophy size={38} aria-hidden="true" /><h2 ref={track === initialTrack ? entryHeading : undefined} tabIndex={-1}>Parcours terminé !</h2><p>Tu as remporté toutes les récompenses de ce parcours.</p></div>}
              <details className={styles.journey}><summary>Étapes et récompenses · {missions.filter(mission => mission.claimed).length}/{missions.length}<ChevronDown size={18} aria-hidden="true" /></summary><ol>{missions.map(mission => {
                const missionCopy = KQ_MISSION_COPY[mission.code];
                return <li key={mission.code} aria-current={mission.code === current?.code ? "step" : undefined} data-complete={mission.claimed || undefined}>
                  {mission.claimed ? <Check size={16} aria-label="Accomplie" /> : mission.unlocked ? <span>{mission.step}</span> : <LockKeyhole size={16} aria-label="À débloquer" />}
                  <div><strong>{missionCopy.title}</strong><small>{KQ_MISSION_DIFFICULTIES[missionCopy.difficulty]} · Étape {mission.step}</small><p>{missionCopy.description}</p><small className={styles.journeyReward}>{rewardLabel(missionReward(mission))}</small><small className={styles.journeyStatus}>{mission.claimed ? "Récompense récupérée" : mission.claimable ? "À récupérer" : mission.unlocked ? `${mission.progress} / ${mission.target} · En cours` : "Récupère la récompense précédente pour débloquer cette étape"}</small></div>
                </li>;
              })}</ol></details>
            </div>
          </section>;
        })}
      </div>
      {focused ? trackControls : null}
      <KqMissionFocusNotice />
      {progression ? <details data-mission-level-details className={styles.levelDetails} open={levelRewardsReady > 0 || undefined}>
        <summary>Niveau {progression.level}{levelRewardsReady ? ` · ${levelRewardsReady} récompense${levelRewardsReady > 1 ? "s" : ""} à récupérer` : " · Expérience et récompenses"}<ChevronDown size={18} aria-hidden="true" /></summary>
        <KqMissionProgression progression={progression} disabled={loading || busy !== null || opening || !!error}
      stale={!!error} busy={busy} onClaim={item => void claim(item)}
      onOpenPack={item => { if (item.entitlementId) void openPack({ entitlementId: item.entitlementId, cardCount: item.cardCount, code: item.code }); }} />
      </details> : data && !api.isTutorial ? <p className={styles.unavailable} data-progression-unavailable>Niveau et XP indisponibles. Tes défis restent accessibles.</p> : null}
      <footer className={styles.footer}>
        <details data-mission-overview><summary>Bilan des défis<ChevronDown size={18} aria-hidden="true" /></summary>
          <section className={styles.overview} aria-label="Progression de tes défis">
            <KqAllocationBar label={`${claimed} / ${total} étapes accomplies`} items={[
              { label: "Accomplies", value: claimed, displayValue: String(claimed), tone: "teal" },
              { label: "À récupérer", value: ready, displayValue: String(ready), tone: "gold" },
              ...(unavailable > 0 ? [{ label: "Récompenses indisponibles", value: unavailable, displayValue: String(unavailable), tone: "red" as const }] : []),
              { label: "À accomplir", value: total - claimed - ready - unavailable, displayValue: String(total - claimed - ready - unavailable), tone: "ink" },
            ]} />
          </section>
          <ul className={styles.rewardLegend} aria-label="Types de récompenses"><li><Coins size={16} aria-hidden="true" />Argent du jeu</li><li><Sparkles size={16} aria-hidden="true" />Cartes rares garanties</li><li><Gift size={16} aria-hidden="true" />Packs Botte du Chanvrier</li></ul>
        </details>
        <details><summary>Comment progressent mes missions ?<ChevronDown size={18} aria-hidden="true" /></summary><KqHelpDashboard>
          <KqHelpSteps steps={[
            { label: "Accomplir", detail: "Une mission active par parcours, sans délai.", art: "help-plan" },
            { label: "Récupérer", detail: "Une récompense par compte, puis mission suivante.", art: "help-quality" },
            { label: "Utiliser les gains", detail: "Argent → trésorerie ; cartes → collection ; packs → ici ou boutique.", art: "collection" },
          ]} />
          <KqHelpGrid items={[
            { label: "Cultures et actions", value: "Historique conservé", detail: "Les activités avant le déblocage comptent aussi.", art: "help-culture" },
            { label: "Buddies différents", value: "Variétés récoltées", art: "harvest" },
            { label: "Clients et boutiques", value: "Nombre à maintenir", detail: "Jusqu’à la récupération du gain.", art: "help-travel" },
            { label: "Défis d’arômes", value: "2 arômes sur la même fleur", detail: "Nouvelle vente en ligne, conforme aux tendances du moment.", art: "help-quality" },
            { label: "Dernier défi d’arômes", value: "3 périodes distinctes", art: "help-time" },
          ]} />
          <KqHelpNote>Les défis d’arômes comptent les ventes depuis leur ajout au jeu. Tes packs déjà gagnés restent disponibles.</KqHelpNote>
        </KqHelpDashboard></details>
      </footer>
    </> : null}
    </>}
    {activePack ? <KqSupportPackOpening confirmed={true} cards={packCards} cardCount={activePack.cardCount} busy={opening || loading && !packCards.length}
      busyLabel={opening ? "Ouverture de ton pack…" : "Vérification du statut de ce pack…"}
      error={packIsOpened(activePack.entitlementId) && !packCards.length ? "Ce pack a déjà été ouvert. Ses cartes sont dans ta collection." : packError}
      canRetry={!opening && !loading && !packIsOpened(activePack.entitlementId)}
      onRetry={() => { if (error) void refresh(); else void openPack(activePack); }} retryLabel={error ? "Actualiser le statut" : "Réessayer l’ouverture"}
      onClose={() => { if (!openingLock.current || packCards.length) setActivePack(null); }} onContinue={() => returnFromPack(activePack)} continueLabel={api.isTutorial ? "Retour aux missions" : "Voir mon prochain objectif"} /> : null}
  </main>;
}
