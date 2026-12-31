"use client";
import { useKqLanguage } from "@/components/placard/KqLanguage";
import { KqGameLoading } from "./KqGameLoading";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowRight, BatteryCharging, BookOpen, Brain, Check, Clock3, Handshake, Instagram, RefreshCw, ShieldAlert, Sparkles, Users } from "lucide-react";
import { AppDialog } from "@/components/ui/AppDialog";
import { KQ_SOCIAL_ACCOUNT_CHANGED, KQ_SOCIAL_OWNER_HEADER } from "@/lib/kq-social-account";
import { createClientRequestKey } from "@/lib/client-request-key";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { getKqSocialChoicePreview, getKqSocialFame, getKqSponsorOffers, getKqSponsorPostPreview, isKqSocialSnapshot, KQ_SOCIAL_SCENARIOS, KQ_SOCIAL_SPONSOR_REGISTRY, KQ_SOCIAL_TAG_LABELS, type KqSocialChoice, type KqSocialChoicePreview, type KqSocialCommand, type KqSocialHistoryEntry, type KqSocialPlatform, type KqSocialSnapshot, type KqSocialSponsorOffer, type KqSocialTag } from "@/lib/kanab-quest-social";
import { getKqSocialAdventure } from "@/lib/kanab-quest-social-adventure";
import { KqBarChart, KqProgressMeter } from "./KqVisuals";
import { getKqSocialFeed } from "@/lib/kanab-quest-social-feed";
import { Illustration, KqSocialDraft, KqSocialFeed, KqSocialPublishedPost } from "./KqSocialFeed";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import { KqFilThread } from "./KqFilThread";
import { getKqSocialPublicationDay } from "@/lib/kanab-quest-social-daily";
import { hasKqFilPost, kqFilText, kqFilTopics, KQ_FIL_POST_ENERGY } from "@/lib/kq-social-unified";
import { resolveKqFilPostArtwork } from "@/lib/kq-social-post-art";
import { useKqSocialKeyboard } from "./useKqSocialKeyboard";
import { useKqSocialPlayer } from "./useKqSocialPlayer";
import { useKqPlayerActionTime } from "./KqPlayerActionTime";
import { KqHelpDashboard, KqHelpGrid, KqHelpNote } from "./KqHelpDashboard";
import { KqDeskStamp, KqHarbourPrint } from "./KqEstranOfficeArt";
import styles from "./KqSocialNetworks.module.css";

type DraftInFlight = { key: string; raw: string; text: string };
type Pending = { owner: string | null; draft?: DraftInFlight; command: KqSocialCommand; title: string; description: string; facts: string[]; risk: string; attempted: boolean };
const number = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${number(Math.abs(n))}`;
const networkName = (p: KqSocialPlatform) => p === "instagram" ? "Instagram" : "X";
const date = (v: string) => new Date(v).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const intentions = { reach: "Se faire voir", craft: "Soigner le fond", care: "Garder le lien" } as const;
const formatDescriptions: Record<KqSocialTag, string> = { visual: "Une mise en scène soignée qui montre le produit et annonce le partenariat.", craft: "Un essai à l’atelier, avec ses qualités, ses limites et la mention du partenariat.", dialogue: "Des réponses aux questions du public, en annonçant clairement le partenariat.", community: "Un rendez-vous avec ta communauté où le soutien du sponsor est annoncé." };
function remaining(until: string | null, now: number) {
  const seconds = until ? Math.max(0, Math.ceil((Date.parse(until) - now) / 1000)) : 0;
  return !seconds ? "" : seconds >= 3600 ? `${Math.floor(seconds / 3600)} h ${Math.ceil(seconds % 3600 / 60)} min` : `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, "0")} s`;
}
function Changes({ entry }: { entry: KqSocialHistoryEntry }) {
  const items = [{ label: "Abonnés", value: entry.followersDelta, suffix: "" }, { label: "Confiance", value: entry.trustDelta, suffix: " pts" }, { label: "Pression des haters", value: entry.hatersDelta, suffix: " pts" }, { label: "Alertes", value: entry.moderationDelta, suffix: "" }, { label: "Mental", value: entry.energyDelta, suffix: " pts" }].filter((i): i is { label: string; value: number; suffix: string } => typeof i.value === "number" && i.value !== 0);
  return <dl className={styles.changes}>{items.map(i => <div key={i.label}><dt>{i.label}</dt><dd>{signed(i.value)}{i.suffix}</dd></div>)}{entry.rewardCents ? <div><dt>Honoraires versés</dt><dd>+{formatKqCash(entry.rewardCents)}</dd></div> : null}</dl>;
}
function Forecast({ preview }: { preview: KqSocialChoicePreview }) {
  return <details className={styles.forecast}><summary>Comprendre les enjeux</summary><KqHelpGrid items={[
    { art: "help-social" as const, label: "Audience estimée", value: `${signed(preview.followersMin)} à ${signed(preview.followersMax)} abonnés`, detail: "Résultat connu après ton choix." },
  ]} />{preview.reasons.length ? <ul>{preview.reasons.map((reason, i) => <li key={i}>{reason}</li>)}</ul> : null}</details>;
}
function SponsorPricing({ pricing, signedContract = false }: { pricing: NonNullable<KqSocialSponsorOffer["pricing"]>; signedContract?: boolean }) {
  return <div className={styles.sponsorPricing} data-social-pricing={signedContract ? "signed" : "current"}>
    <details className={styles.forecast}><summary>{signedContract ? "Voir le calcul convenu" : "Comment cette prime est calculée"}</summary>
      <KqHelpDashboard><KqHelpGrid items={[
        { art: "help-social" as const, label: signedContract ? "Audience à la signature" : "Audience sur ce réseau", value: `${number(pricing.followers)} abonnés` },
        { art: "help-rest" as const, label: "Pression des haters", value: `${pricing.haters} / 100` },
      ]} /><KqBarChart title={signedContract ? "Calcul convenu à la signature" : "Composition de la prime"} items={[
        { label: "Base de la proposition", value: pricing.baseCents, displayValue: formatKqCash(pricing.baseCents), tone: "teal" },
        { label: "Bonus d’audience", value: pricing.audienceBonusCents, displayValue: `+${formatKqCash(pricing.audienceBonusCents)}`, tone: "gold" },
        { label: "Réduction liée aux haters", value: -pricing.hatersPenaltyCents, displayValue: `${pricing.hatersPenaltyCents > 0 ? "−" : ""}${formatKqCash(pricing.hatersPenaltyCents)}`, tone: "red" },
        ...(pricing.roundingCents > 0 ? [{ label: "Arrondi aux 5 € inférieurs", value: -pricing.roundingCents, displayValue: `−${formatKqCash(pricing.roundingCents)}`, tone: "ink" as const }] : []),
      ]} />{signedContract ? <KqHelpNote>Honoraires figés à la signature, quels que soient ensuite abonnés, confiance et haters.</KqHelpNote> : <KqHelpGrid items={[
        { art: "help-social" as const, label: "Abonnés", value: "Prime augmentée", detail: "Jusqu’au plafond de la marque." },
        { art: "help-rest" as const, label: "Haters", value: "Prime réduite" },
        { art: "help-quality" as const, label: "Confiance", value: "Condition d’accès" },
      ]} />}</KqHelpDashboard>
    </details>
  </div>;
}
function JournalDetail({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{label}</summary>{open && children}
  </details>;
}
type Props = { embeddedView?: "story" | "sponsors"; onOpenEmbeddedSponsors?: () => void; busy?: boolean; initialTutorialResultId?: string; onTutorialResultRead?: (entryId: string) => Promise<void>; onTutorialPartnershipRead?: (sponsorId: string) => Promise<void> };
export function KqSocialNetworks({ busy: parentBusy = false, initialTutorialResultId, onTutorialResultRead, onTutorialPartnershipRead, embeddedView, onOpenEmbeddedSponsors }: Props) {
  const api = useKqTutorialApi(), id = useId(), timeKind = api.isTutorial ? "fictives" : "réelles";
  const filPostTime = useKqPlayerActionTime("social", "fil-publish");
  const sponsorTime = useKqPlayerActionTime("social", "sponsor-post");
  const player = useKqSocialPlayer();
  const owner = useRef<string | null>(null);
  const [accountIssue, setAccountIssue] = useState<"changed" | "unverified" | null>(null);
  useKqLanguage("social");
  const [snapshot, setSnapshot] = useState<KqSocialSnapshot | null>(null);
  const socialRef = useRef<HTMLElement>(null);
  useKqSocialKeyboard(socialRef, !!snapshot);
  const [platform, setPlatform] = useState<KqSocialPlatform>("instagram");
  const [subjectSelection, setSubjectSelection] = useState<{ sceneId: string; subjectId: string } | null>(null);
  const [filTopicId, setFilTopicId] = useState("");
  const [filDrafts, setFilDrafts] = useState<ReadonlyMap<string, string>>(() => new Map());
  const [localView, setLocalView] = useState<"story" | "sponsors" | "report">("story");
  const view = embeddedView === "sponsors" ? "sponsors" : embeddedView === "story" && localView === "sponsors" ? "story" : localView;
  function setView(next: "story" | "sponsors" | "report") {
    if (embeddedView && next === "sponsors") { onOpenEmbeddedSponsors?.(); return; }
    setLocalView(next);
  }
  const [composerOpen, setComposerOpen] = useState(false);
  const initialPlatformSet = useRef(false);
  const composerRef = useRef<HTMLDivElement>(null);
  const writeRef = useRef<HTMLButtonElement>(null);
  const [loading, setLoading] = useState(true), [refreshing, setRefreshing] = useState(false), [mutating, setMutating] = useState(false);
  const [loadError, setLoadError] = useState(""), [actionError, setActionError] = useState(""), [notice, setNotice] = useState("");
  const [pending, setPending] = useState<Pending | null>(null), [confirmationOpen, setConfirmationOpen] = useState(false);
  const [spotlightId, setSpotlightId] = useState<string | null>(api.isTutorial ? initialTutorialResultId ?? null : null), [now, setNow] = useState(0);
  const [reading, setReading] = useState(false), [publicationNow, setPublicationNow] = useState(0);
  const resultRef = useRef<HTMLElement>(null), sceneRef = useRef<HTMLElement>(null), sponsorsRef = useRef<HTMLButtonElement>(null);
  const clock = useRef<{ server: number; publication: number; received: number } | null>(null), requestNumber = useRef(0);
  const refreshedBoundaries = useRef(new Set<string>()), inFlight = useRef(false), mounted = useRef(true);
  const acceptSnapshot = useCallback((data: KqSocialSnapshot) => {
    clock.current = { server: Date.parse(data.serverNow), publication: Date.parse(data.publicationNow ?? data.serverNow), received: performance.now() };
    setNow(clock.current.server); setPublicationNow(clock.current.publication);
    if (!initialPlatformSet.current) {
      initialPlatformSet.current = true;
      if (!api.isTutorial && data.filEnabled) {
        const lastPlatform = data.history.find(entry => entry.filIntegrated && entry.action === "publish" && entry.platform)?.platform;
        if (lastPlatform) setPlatform(lastPlatform);
      }
    }
    setSnapshot(current => current && current.revision > data.revision ? current : data);
  }, [api.isTutorial]);
  const verifyOwner = useCallback((response: Response) => {
    if (api.isTutorial) return;
    const received = response.headers.get(KQ_SOCIAL_OWNER_HEADER)?.toLowerCase();
    if (!received) {
      setAccountIssue("unverified");
      throw new Error("Compte non confirmé. Actualise le fil sans fermer ton brouillon.");
    }
    if (owner.current && owner.current !== received) {
      setAccountIssue("changed");
      throw new Error("Le compte a changé. Reconnecte-toi au compte de ce fil.");
    }
    owner.current = received;
    setAccountIssue(null);
  }, [api.isTutorial]);
  const load = useCallback(async () => {
    if (inFlight.current) return;
    const sequence = ++requestNumber.current; setRefreshing(true);
    try {
      const response = await api.request("/api/arena/placard/social", { cache: "no-store", ...(owner.current ? { headers: { [KQ_SOCIAL_OWNER_HEADER]: owner.current } } : {}) });
      const data: unknown = await response.json();
      if (!response.ok) {
        if (mounted.current && sequence === requestNumber.current && data && typeof data === "object" && "code" in data && data.code === KQ_SOCIAL_ACCOUNT_CHANGED) setAccountIssue("changed");
        throw new Error(data && typeof data === "object" && "error" in data && typeof data.error === "string" ? data.error : "Ton fil ne répond pas. Réessaie.");
      }
      if (!isKqSocialSnapshot(data)) throw new Error(data && typeof data === "object" && "version" in data && data.version === 1 ? "La nouvelle aventure attend la mise à jour du jeu. Tes abonnés sont conservés. Réessaie dans un moment." : "Les données de tes réseaux sont incomplètes. Réessaie.");
      if (mounted.current && sequence === requestNumber.current) { verifyOwner(response); acceptSnapshot(data); setLoadError(""); }
    } catch (error) { if (mounted.current && sequence === requestNumber.current) setLoadError(error instanceof Error ? error.message : "Impossible de charger tes réseaux."); }
    finally { if (mounted.current && sequence === requestNumber.current) { setLoading(false); setRefreshing(false); } }
  }, [api, acceptSnapshot, verifyOwner]);
  async function retryFilReaction(postId: string): Promise<string> {
    if (inFlight.current) return "Une action est déjà en cours.";
    if (!api.isTutorial && (!owner.current || accountIssue)) return "Actualise le fil avec le bon compte pour relancer.";
    inFlight.current = true;
    ++requestNumber.current;
    setMutating(true);
    try {
      const response = await api.request("/api/arena/placard/social", {
        method: "POST", headers: { "Content-Type": "application/json", ...(owner.current ? { [KQ_SOCIAL_OWNER_HEADER]: owner.current } : {}) },
        body: JSON.stringify({ action: "retry-fil-reaction", postId }),
      });
      const data = await response.json();
      if (mounted.current && data?.code === KQ_SOCIAL_ACCOUNT_CHANGED) setAccountIssue("changed");
      if (!response.ok || !isKqSocialSnapshot(data)) return "La discussion est indisponible. Ton post reste publié.";
      if (mounted.current) verifyOwner(response);
      if (mounted.current) acceptSnapshot(data);
      if (data.filReactions?.some(reaction => reaction.entryId === postId)) return "";
      const result = "filRetryOutcome" in data ? data.filRetryOutcome : undefined;
      if (result === "quota") return "Les réactions ont atteint leur limite du jour. Ton post reste publié.";
      if (result === "cooldown") return "Une relance a déjà été demandée. Réessaie dans quelques minutes.";
      if (result === "pending") return "Patiente encore un instant avant de relancer.";
      if (result === "quiet") return "Aucune réaction pertinente pour l’instant. Ton post reste publié.";
      return "Aucune réaction n’a pu être affichée. Ton post reste publié.";
    } catch {
      return "La discussion est indisponible. Ton post reste publié.";
    } finally {
      inFlight.current = false;
      if (mounted.current) { setMutating(false); void load(); }
    }
  }
  useEffect(() => {
    mounted.current = true; void load();
    const tick = window.setInterval(() => {
      if (!document.hidden && clock.current) {
        const elapsed = Math.max(0, performance.now() - clock.current.received);
        setPublicationNow(clock.current.publication + elapsed);
        if (!api.isTutorial) setNow(clock.current.server + elapsed);
      }
    }, 1000);
    const refresh = api.isTutorial ? null : window.setInterval(() => { if (!document.hidden) void load(); }, 300000);
    const resume = () => { if (!document.hidden) void load(); }; document.addEventListener("visibilitychange", resume);
    const unsubscribe = api.subscribe(["kq:social-updated"], () => void load());
    return () => { mounted.current = false; if (tick !== null) window.clearInterval(tick); if (refresh !== null) window.clearInterval(refresh); document.removeEventListener("visibilitychange", resume); unsubscribe(); };
  }, [api, load]);
  useEffect(() => {
    if (!snapshot || refreshing || inFlight.current) return;
    const boundaries = [
      ...[snapshot.platforms.instagram.nextPostAt, snapshot.platforms.x.nextPostAt].map(at => ({ at, now: publicationNow, start: snapshot.publicationNow ?? snapshot.serverNow, kind: "publication" })),
      ...(!api.isTutorial ? [snapshot.recoverReadyAt, snapshot.energy < 100 ? new Date(Date.parse(snapshot.energyUpdatedAt) + 300000).toISOString() : null].map(at => ({ at, now, start: snapshot.serverNow, kind: "mental" })) : []),
    ];
    const crossed = boundaries.filter(boundary => boundary.at && Date.parse(boundary.at) <= boundary.now && Date.parse(boundary.at) > Date.parse(boundary.start) && !refreshedBoundaries.current.has(`${boundary.kind}:${boundary.at}`));
    if (crossed.length) { crossed.forEach(boundary => refreshedBoundaries.current.add(`${boundary.kind}:${boundary.at}`)); void load(); }
  }, [snapshot, now, publicationNow, refreshing, load, api.isTutorial]);
  useEffect(() => { if (api.isTutorial && spotlightId) resultRef.current?.focus(); }, [api.isTutorial, spotlightId]);
  const closeConfirmation = () => { setConfirmationOpen(false); if (!pending?.attempted) setPending(null); };
  async function readTutorial(callback: () => Promise<void>, after?: () => void) {
    if (reading) return;
    setReading(true); setActionError('');
    try { await callback(); after?.(); }
    catch (error) { setActionError(error instanceof Error ? error.message : 'La lecture n’a pas été enregistrée. Réessaie.'); }
    finally { setReading(false); }
  }
  function continueResult() {
    const close = () => { setSpotlightId(null); requestAnimationFrame(() => { if (view === 'sponsors') sponsorsRef.current?.focus(); else sceneRef.current?.focus(); }); };
    if (api.isTutorial && onTutorialResultRead && spotlight?.narrativeVersion === 3 && spotlight.subject && (spotlight.action ?? "publish") === "publish") void readTutorial(() => onTutorialResultRead(spotlight.id), close);
    else close();
  }
  async function execute(action: Pending) {
    if (inFlight.current || parentBusy) return;
    if (!api.isTutorial && (!action.owner || action.owner !== owner.current || accountIssue)) return;
    inFlight.current = true; requestNumber.current++; setMutating(true); setRefreshing(false); setActionError(""); setNotice(""); setPending({ ...action, attempted: true });
    let receivedSnapshot = false;
    try {
      const response = await api.request("/api/arena/placard/social", { method: "POST", headers: { "Content-Type": "application/json", ...(action.owner ? { [KQ_SOCIAL_OWNER_HEADER]: action.owner } : {}) }, body: JSON.stringify(action.command) });
      const data: unknown = await response.json();
      if (!response.ok) {
        if (response.status === 409 && data !== null && typeof data === "object" && "code" in data && data.code === KQ_SOCIAL_ACCOUNT_CHANGED) {
          if (mounted.current) { setAccountIssue("changed"); setConfirmationOpen(false); }
          throw new Error("Le compte a changé. Ton brouillon et ton action restent sur ce fil.");
        }
        if (mounted.current && response.status >= 400 && response.status < 500) { setPending(null); setConfirmationOpen(false); }
        throw new Error(data && typeof data === "object" && "error" in data && typeof data.error === "string" ? data.error : "Le résultat n’a pas pu être confirmé. Vérifie la même action.");
      }
      if (!isKqSocialSnapshot(data)) throw new Error("Le résultat n’a pas pu être confirmé. Vérifie la même action.");
      if (mounted.current) verifyOwner(response);
      const result = data.history.find(entry => entry.id === action.command.requestKey);
      // A 2xx snapshot alone does not confirm this command. A request-bound
      // receipt (or an explicit replay with a journal entry already evicted)
      // is needed before closing the draft or announcing success.
      if (!result && data.replayed !== true) throw new Error("Le résultat n’a pas pu être confirmé. Vérifie la même action.");
      receivedSnapshot = true;
      if (mounted.current) {
        acceptSnapshot(data); setLoadError(""); setPending(null); setConfirmationOpen(false);
        const sentDraft = action.draft;
        if (sentDraft && result?.filIntegrated && result.action === "publish" && result.filText === sentDraft.text) {
          setFilDrafts(current => {
            if (current.get(sentDraft.key) !== sentDraft.raw) return current;
            const next = new Map(current);
            next.delete(sentDraft.key);
            return next;
          });
        }
        if (!api.isTutorial && result?.action === "publish") {
          setComposerOpen(false);
          if (result.platform) setPlatform(result.platform);
        }
        if (result) setSpotlightId(result.id); else setNotice("Le serveur confirme que cette action était déjà enregistrée.");
      }
      api.notify("kq:commerce-updated"); api.notify("kq:social-updated"); if (action.command.action === "sponsor-claim") api.notify("kq:treasury-updated");
    } catch (error) { if (mounted.current) setActionError(error instanceof Error ? error.message : "Ton choix n’a pas pu être confirmé."); }
    finally { inFlight.current = false; if (mounted.current) { setMutating(false); if (!receivedSnapshot) void load(); } }
  }
  const hasFilSpotlight = !!(snapshot?.filEnabled && spotlightId && snapshot.history.some(e => e.id === spotlightId && e.filIntegrated));
  useEffect(() => {
    if (!hasFilSpotlight) return;
    const pend = [2500, 6500, 12500, 19000].map(wait=>window.setTimeout(()=>void load(),wait));
    return () => pend.forEach(timer=>window.clearTimeout(timer));
  }, [spotlightId, hasFilSpotlight, load]);
  if (!snapshot) return <section className={styles.social} aria-label="Réseaux sociaux" aria-busy={loading} data-social-networks><header className={styles.header}><div><h3>Dans le fil.</h3></div></header>{loading ? <KqGameLoading>Ton fil se prépare…</KqGameLoading> : <div className={styles.error} role="alert"><p>{loadError}</p><button type="button" className={styles.secondary} disabled={refreshing} onClick={() => void load()}><RefreshCw size={16} aria-hidden="true" />{refreshing ? "Chargement…" : "Réessayer"}</button></div>}</section>;
  const availableAdventure = getKqSocialAdventure(snapshot, platform);
  const adventure = subjectSelection?.sceneId === availableAdventure.scene.id && availableAdventure.subjects.some(subject => subject.id === subjectSelection.subjectId)
    ? getKqSocialAdventure(snapshot, platform, subjectSelection.subjectId) : availableAdventure;
  const state = snapshot.platforms[platform], scenario = adventure.scene, fame = getKqSocialFame(snapshot.socialFollowers);
  // The snapshot keeps only the last 20 journal events, not lifetime totals.
  const recentPosts = snapshot.history.filter(entry => entry.platform === platform && entry.action === "publish").length;
  const recentReplies = snapshot.history.filter(entry => entry.platform === platform && entry.action === "reply").length;

  const feed = getKqSocialFeed(scenario, state.memory, player);
  const postWait = remaining(state.nextPostAt, publicationNow), recoverWait = remaining(snapshot.recoverReadyAt, now);
  const disabled = parentBusy || mutating || refreshing || reading || !!pending || !!accountIssue;
  const offers = getKqSponsorOffers(snapshot), availableOffers = offers.filter(o => o.status === "available").length;
  const availableProposals = offers.filter(offer => offer.status === "available");
  const lockedProposals = offers.filter(offer => offer.status === "locked");
  const pastProposals = offers.filter(offer => offer.status === "completed" || offer.status === "declined");
  const tutorialOfferId = (availableProposals[0] ?? lockedProposals[0] ?? pastProposals[0])?.sponsor.id;
  const active = snapshot.sponsors.active, sponsor = active ? KQ_SOCIAL_SPONSOR_REGISTRY.find(s => s.id === active.sponsorId) : undefined;
  const partnershipReady = !!(active && sponsor && sponsor.requiredTags.every(tag => active.progressTags.includes(tag)));
  const sponsorWait = active ? remaining(snapshot.platforms[active.platform].nextPostAt, publicationNow) : "";
  const spotlight = snapshot.history.find(entry => entry.id === spotlightId);
  const filEnabled = snapshot.filEnabled === true && !api.isTutorial;
  const filTopics = filEnabled ? kqFilTopics(snapshot.filSeen) : [];
  const filTopic = filTopics.find(topic=>topic.id===filTopicId);
  // A daily topic is the same on either network; authored scenes are not.
  // Bind their drafts to the specific scene and lot rather than a variety name.
  const sceneDraftKey = JSON.stringify([platform, scenario.id, adventure.subject?.id ?? null]);
  const topicDraftKey = (topicId: string) => JSON.stringify(["topic", topicId]);
  const draftKey = filTopic ? topicDraftKey(filTopic.id) : sceneDraftKey;
  const filDraft = filDrafts.get(draftKey) ?? "";
  const setFilDraft = (text: string) => setFilDrafts(current => {
    const next = new Map(current);
    if (text) next.set(draftKey, text);
    else next.delete(draftKey);
    return next;
  });
  const caption = kqFilText(filDraft);
  const draftSceneId = filTopic?.id ?? scenario.id;
  const draftArtwork = platform === "instagram" && (filTopic || caption)
    ? resolveKqFilPostArtwork(draftSceneId, caption ?? undefined) : undefined;
  const needsDraftArt = platform === "instagram" && !!caption && !draftArtwork;
  const draftMedia = draftArtwork ? <div className={styles.filArtwork}><Illustration scenarioId={draftSceneId} image="still-life" imageAlt={draftArtwork.alt}
    artwork={draftArtwork} player={player} compact /></div> : null;
  const missingMedia = needsDraftArt ? <p role="status">Pas encore d’illustration pour ce texte. {filTopic ? "Tu peux garder ce brouillon et le publier sur X, ou choisir un texte illustré." : "Choisis un texte illustré ou ouvre un sujet sur X."}</p> : null;
  const filLocked = filEnabled && hasKqFilPost(snapshot,getKqSocialPublicationDay(publicationNow || Date.parse(snapshot.serverNow)));
  const recentFil = filEnabled ? snapshot.history.find(e=>e.filIntegrated && e.platform===platform && e.action==="publish") : undefined;
  const filBlocked = disabled || filLocked || !!postWait || snapshot.energy<KQ_FIL_POST_ENERGY;
  const lastFilPlatform = filEnabled ? snapshot.history.find(e => e.filIntegrated && e.platform && e.action === "publish")?.platform : null;
  const showComposer = filEnabled && composerOpen && !filLocked && !postWait;
  const showScenario = !filEnabled || showComposer || Boolean(feed.thread);
  const selectPlatform = (value: KqSocialPlatform) => { setPlatform(value); };
  function openComposer() {
    if (composerOpen) { setComposerOpen(false); writeRef.current?.focus(); return; }
    setComposerOpen(true);
    requestAnimationFrame(() => composerRef.current?.focus());
  }
  const followup = scenario.followups?.some(item => state.memory[item.fromScenarioId] === item.fromChoiceId);
  const baseCommand = () => ({ modelVersion: 2 as const, requestKey: createClientRequestKey(), expectedRevision: snapshot.revision });
  const openSponsors = () => { setView("sponsors"); if (!embeddedView) sponsorsRef.current?.focus(); };
  function start(command: KqSocialCommand, title: string, description = "", facts: string[] = [], risk = "", confirm = false) {
    if (disabled || inFlight.current) return;
    const sentText = command.action === "fil-publish" ? command.text : command.action === "choose" ? command.filText : undefined;
    const draft = sentText && sentText === caption ? { key: draftKey, raw: filDraft, text: sentText } : undefined;
    const action: Pending = { owner: owner.current, command, title, description, facts, risk, attempted: false, draft };
    setActionError(""); setNotice("");
    if (confirm) { setPending(action); setConfirmationOpen(true); } else void execute(action);
  }
  function choose(choice: KqSocialChoice, filText?: string) {
    if (((choice.action ?? "publish") === "publish" && (postWait || filLocked)) || !snapshot || !adventure.subject) return;
    if (snapshot.energy + getKqSocialChoicePreview(snapshot, platform, choice).energy < 0) return;
    start({ ...baseCommand(), action: "choose", platform, scenarioId: scenario.id, choiceId: choice.id,
      narrativeVersion: 3, subjectId: adventure.subject.id, contextKey: adventure.contextKey, ...(filText ? { filText } : {}) }, choice.label);
  }
  function acceptOffer(offer: KqSocialSponsorOffer) {
    if (!offer.eligible || offer.rewardCents === null) return;
    const def = offer.sponsor;
    start({ ...baseCommand(), action: "sponsor-accept", sponsorId: def.id, expectedRewardCents: offer.rewardCents }, `Travailler avec ${def.name}`, def.brief,
      [`${formatKqCash(offer.rewardCents)} à réclamer après les deux contenus. Ce montant sera fixé à la signature, même si tes statistiques changent ensuite.`, `${networkName(def.platform)} : ${def.requiredTags.map(tag => def.deliverables?.[tag]?.title ?? KQ_SOCIAL_TAG_LABELS[tag]).join(" + ")}.`, `À livrer dans tes ${def.publicationBudget} prochaines publications sur ce réseau. Les publications ordinaires comptent aussi.`, "Chaque contenu porte la mention de partenariat et utilise ton post du jour sur ce réseau. Aucun délai hors connexion.", "Si les deux contenus ne sont pas livrés dans les quatre publications, le partenariat se clôt sans honoraires et sans dette."], def.tradeoff, true);
  }
  function sponsorPost(tag: KqSocialTag) {
    if (!snapshot || !active || sponsorWait || partnershipReady || active.progressTags.includes(tag)) return;
    if (snapshot.energy + getKqSponsorPostPreview(snapshot, tag).energy < 0) return;
    start({ ...baseCommand(), action: "sponsor-post", tag }, KQ_SOCIAL_TAG_LABELS[tag]);
  }
  const renderOffer = (offer: KqSocialSponsorOffer, index: number) => <article key={offer.sponsor.id} className={styles.offer} data-status={offer.status} data-social-offer={offer.sponsor.id}><header className={styles.offerHeading}><span className={styles.brandLogo} aria-hidden="true">{offer.sponsor.name.slice(0, 1)}</span><div><h5>{offer.sponsor.name}</h5>{offer.sponsor.sector ? <span className={styles.sponsorSector}>{offer.sponsor.sector}</span> : null}<small>{offer.sponsor.contact} · {networkName(offer.sponsor.platform)}</small></div></header><p>{offer.sponsor.brief}</p>{offer.rewardCents !== null ? <div className={styles.offerFee}><strong data-social-offer-amount={offer.rewardCents}>{formatKqCash(offer.rewardCents)}</strong><span>{offer.status === "completed" ? "Honoraires versés" : offer.status === "locked" ? "Proposition sous conditions" : "Offre actuelle · après livraison"}</span></div> : null}{offer.pricing && (offer.status === "available" || offer.status === "locked") ? <SponsorPricing pricing={offer.pricing} /> : null}<ul className={styles.requirements}><li><Users size={14} aria-hidden="true" />{number(offer.sponsor.minimumFollowers)} abonnés et {offer.sponsor.minimumTrust} / 100 de confiance sur {networkName(offer.sponsor.platform)}</li><li><BookOpen size={14} aria-hidden="true" />{offer.sponsor.requiredTags.map(tag => offer.sponsor.deliverables?.[tag]?.title ?? KQ_SOCIAL_TAG_LABELS[tag]).join(" + ")}</li><li><Clock3 size={14} aria-hidden="true" />Deux contenus parmi tes {offer.sponsor.publicationBudget} prochaines publications sur ce réseau</li></ul><p>{offer.sponsor.tradeoff}</p>{offer.blockers.length && offer.status !== "completed" && offer.status !== "declined" ? <ul className={styles.blockers}>{offer.blockers.map((b, i) => <li key={i}>{b}</li>)}</ul> : null}{offer.status === "completed" ? <span className={styles.offerState}><Check size={15} aria-hidden="true" />Partenariat terminé et payé</span> : offer.status === "declined" ? <span className={styles.offerState}>Proposition close</span> : <div className={styles.offerActions}><button type="button" className={styles.primary} disabled={disabled || !offer.eligible} onClick={() => acceptOffer(offer)} data-social-sponsor-accept={offer.sponsor.id}>{offer.eligible ? "Étudier la proposition" : "Conditions à remplir"}</button><button type="button" className={styles.textButton} disabled={disabled || !offer.eligible} onClick={() => start({ ...baseCommand(), action: "sponsor-decline", sponsorId: offer.sponsor.id }, "Décliner cette proposition ?", `Tu réponds à ${offer.sponsor.name} que tu ne souhaites pas cette collaboration.`, ["Aucun coût et aucun changement de tes abonnés.", "Cette proposition sera définitivement close et ne reviendra pas."], "Tu pourras toujours étudier les autres marques.", true)} data-social-sponsor-decline={offer.sponsor.id}>Décliner définitivement</button></div>}{api.isTutorial && onTutorialPartnershipRead && index === 0 ? <button type="button" className={styles.secondary} data-releve-guide="read-social-partnerships" disabled={disabled} onClick={() => void readTutorial(() => onTutorialPartnershipRead(offer.sponsor.id))}>J’ai lu ces conditions · essai</button> : null}</article>;
  const contractCard = active && sponsor ? <section className={`${styles.railCard} ${styles.contract}`} aria-label="Partenariat en cours" data-social-active-summary><span className={styles.eyebrow}><Handshake size={15} aria-hidden="true" />Ton engagement</span><h4>{sponsor.name}</h4>{sponsor.sector ? <small>{sponsor.sector}</small> : null}<KqProgressMeter label="Contenus livrés" value={active.progressTags.length} max={sponsor.requiredTags.length} valueLabel={`${active.progressTags.length} / ${sponsor.requiredTags.length}`} tone="teal" /><div className={styles.contractValue}><strong data-social-signed-amount={active.rewardCents}>{formatKqCash(active.rewardCents)}</strong><small>Montant fixé à la signature</small><small>{partnershipReady ? "Honoraires à réclamer" : "Honoraires après livraison"}</small></div><span className={styles.contractStatus}>{partnershipReady ? "Tes deux contenus sont validés." : `${active.publicationsLeft} publications restantes sur ${networkName(active.platform)} pour remplir l’engagement.`}</span><button type="button" className={styles.primary} onClick={openSponsors}>{partnershipReady ? "Réclamer mes honoraires" : "Voir mon engagement"}<ArrowRight size={15} aria-hidden="true" /></button></section> : null;
  return <section ref={socialRef} className={styles.social} aria-label="Réseaux sociaux" data-social-networks data-sylvain-target="networks"
    data-sylvain-seen={!api.isTutorial && !loadError && !refreshing ? "networks" : undefined} tabIndex={-1}>
    {api.isTutorial && <header className={styles.header}><div><h3>Dans le fil.</h3></div><span className={styles.fame}><Sparkles size={15} aria-hidden="true" />{fame.label}</span></header>}
    {(api.isTutorial || view === "report") && <div className={styles.overview}><div className={styles.audience}><div className={styles.metric}><strong>{number(snapshot.socialFollowers)}</strong><span>abonnés sur tes réseaux</span></div><small>+{number(snapshot.additionalVisitsPerDay)} visites potentielles / jour{snapshot.siteActive ? " vers ta boutique" : " · site suspendu"}</small></div><div className={styles.energy}><KqProgressMeter label="Énergie mentale" value={snapshot.energy} max={100} valueLabel={`${snapshot.energy} / 100`} tone={snapshot.energy < 25 ? "red" : "teal"} /><div className={styles.energyActions}><button type="button" className={styles.textButton} disabled={disabled || !!recoverWait || snapshot.energy >= 100} onClick={() => start({ ...baseCommand(), action: "recover" }, "Faire une pause")} data-social-recover><BatteryCharging size={15} aria-hidden="true" />{snapshot.energy >= 100 ? "Mental au maximum" : `Pause · +${Math.min(30, 100 - snapshot.energy)} pts`}</button><small>{recoverWait ? `Pause dans ${recoverWait}` : `+1 pt / 5 min ${timeKind}`}</small></div></div></div>}
    {accountIssue ? <div className={styles.error} role="alert" data-social-account-notice><p>{accountIssue === "changed"
      ? "Le compte a changé. Reconnecte-toi au compte de ce fil et actualise. Ton brouillon reste ici."
      : "Le compte n’est pas confirmé. Actualise le fil pour reprendre ton brouillon."}</p><button type="button" className={styles.secondary} disabled={mutating || refreshing} onClick={() => void load()}>Actualiser le compte</button></div> : null}
    {loadError && !accountIssue ? <div className={styles.error} role="alert"><p>{loadError} Les dernières données confirmées restent affichées.</p><button type="button" className={styles.secondary} disabled={mutating || refreshing} onClick={() => void load()}>{refreshing ? "Actualisation…" : "Actualiser"}</button></div> : null}
    {snapshot.culture?.source === "unknown" && view === "story" && showScenario ? <div className={styles.notice} role="status"><p>Le suivi de ta culture ne s’est pas chargé. Les sujets de métier restent disponibles ; les nouvelles de tes plantes reviendront après actualisation.</p><button type="button" className={styles.secondary} disabled={mutating || refreshing} onClick={() => void load()}>Actualiser la culture</button></div> : null}
    {notice ? <p className={styles.notice} role="status"><Check size={17} aria-hidden="true" />{notice}</p> : null}
    {actionError && !confirmationOpen ? <p className={styles.error} role="alert">{actionError}</p> : null}
    {pending && !confirmationOpen ? <div className={styles.notice}><p>{mutating ? "Ton choix est en cours d’enregistrement." : "Le résultat reste à vérifier. Reprendre cette action ne la compte pas une seconde fois."}</p><button type="button" className={styles.secondary} disabled={mutating || parentBusy || !!accountIssue} onClick={() => void execute(pending)} data-social-retry>{mutating ? "Enregistrement…" : "Vérifier le résultat"}</button></div> : null}
    {embeddedView !== "sponsors" ? <div className={styles.modes} data-compact={!api.isTutorial || undefined} role="group" data-kq-palette="choices" aria-label="Explorer les réseaux">
      <button type="button" aria-pressed={view === "story"} onClick={() => setView("story")} data-social-view="story"><KqDeskStamp kind="story" size={23} />{api.isTutorial ? "L’aventure" : "Fil"}</button>
      {!embeddedView ? <button type="button" ref={sponsorsRef} aria-pressed={view === "sponsors"} onClick={() => setView("sponsors")} data-social-view="sponsors"><KqDeskStamp kind="sponsors" size={23} />Partenariats{availableOffers || active ? <span className={styles.modeCount} data-kq-palette-badge>{availableOffers + (active ? 1 : 0)}</span> : null}</button> : null}
      {!api.isTutorial && <button type="button" aria-pressed={view === "report"} onClick={() => setView("report")} data-social-view="report"><KqDeskStamp kind="overview" size={23} />Bilan</button>}
    </div> : null}
    {api.isTutorial && spotlight ? <section ref={resultRef} tabIndex={-1} className={styles.result} aria-label="Conséquences de ton choix" data-social-result data-social-result-id={spotlight.id} data-social-result-platform={spotlight.platform ?? undefined}><div className={styles.resultHeader}><Check size={18} aria-hidden="true" />Ce que ton choix a changé</div><p>{spotlight.outcome}</p><Changes entry={spotlight} />{!spotlight.filIntegrated ? <KqSocialPublishedPost entry={spotlight} player={player} /> : null}{spotlight.reasons?.length ? <ul className={styles.reasons}>{spotlight.reasons.map((reason, i) => <li key={i}>{reason}</li>)}</ul> : null}<div className={styles.resultActions}><small>Résultat enregistré · {date(spotlight.createdAt)}</small><button type="button" className={styles.secondary} disabled={reading || parentBusy} data-social-result-continue onClick={continueResult}>Continuer<ArrowRight size={15} aria-hidden="true" /></button></div></section> : null}
    {!api.isTutorial && view !== "story" && spotlight && !spotlight.filIntegrated &&
      <div className={styles.shortResult} role="status" data-social-result><span>{spotlight.outcome}</span><Changes entry={spotlight} /></div>}
    {view === "story" ? <>
      <div className={styles.feedToolbar}>
        <div className={styles.networkTabs} data-compact={!api.isTutorial || undefined} role="group" aria-label="Choisir ton réseau">{(["instagram", "x"] as const).map(network =>
          <button type="button" key={network} aria-pressed={platform === network} onClick={() => selectPlatform(network)} data-platform={network}>
            <span className={styles.networkIcon} aria-hidden="true">{network === "instagram" ? <Instagram size={18} /> : "𝕏"}</span>
            <span className={styles.networkData}><strong>{networkName(network)}</strong>{api.isTutorial && <small>{number(snapshot.platforms[network].followers)} abonnés</small>}</span>
          </button>)}</div>
        {!api.isTutorial && <div className={styles.quickMental}>
          <span><i className={styles.reserve} aria-hidden="true"><i style={{width: snapshot.energy + "%"}} /></i>Mental <strong>{snapshot.energy}/100</strong></span>
          {!recoverWait && snapshot.energy < 100 && <button type="button" data-social-quick-pause disabled={disabled}
            onClick={() => start({ ...baseCommand(), action: "recover" }, "Faire une pause")}>Pause +{Math.min(30, 100 - snapshot.energy)}</button>}
        </div>}
      </div>
      {filEnabled && <div className={styles.feedAction} data-harbour={!showScenario && !recentFil && !spotlight || undefined}>
        {!showScenario && !recentFil && !spotlight && <>
          <KqHarbourPrint className={styles.harbour} />
          <strong className={styles.dateline}>{filLocked || postWait ? "Le fil de " + networkName(platform) : "Quoi de neuf à la ferme ?"}</strong>
        </>}
        {filLocked || postWait ? <span>Post du jour déjà publié.{!recentFil || !lastFilPlatform || lastFilPlatform === platform ? "" : ` Sur ${networkName(lastFilPlatform)}.`}</span>
          : <button type="button" ref={writeRef} data-social-compose className={showComposer ? styles.secondary : styles.primary} aria-expanded={showComposer} aria-controls={showComposer ? `${id}-composer` : undefined} onClick={openComposer}>{!showComposer && <KqDeskStamp kind="signal" size={23} />}{showComposer ? "Fermer le brouillon" : "Préparer un post"}</button>}
        {filLocked && !recentFil && lastFilPlatform && lastFilPlatform !== platform && <button type="button" className={styles.secondary} onClick={() => selectPlatform(lastFilPlatform)}>Voir mon post sur {networkName(lastFilPlatform)}</button>}
      </div>}
      {!api.isTutorial && <dl className={styles.miniMetrics} data-social-mini-stats aria-label={`Repères sur ${networkName(platform)}`}
        aria-describedby={`${id}-metric-period`}>
        <div><dt>Abonnés</dt><dd data-social-metric="followers">{number(state.followers)}</dd></div>
        <div><dt>Posts récents</dt><dd data-social-metric="posts">{number(recentPosts)}</dd></div>
        <div><dt>Réponses récentes</dt><dd data-social-metric="replies">{number(recentReplies)}</dd></div>
      </dl>}
      {!api.isTutorial && <span id={`${id}-metric-period`} className={styles.metricExplanation}>Posts et réponses envoyées parmi les événements récents du journal.</span>}
      <div className={api.isTutorial ? styles.layout : undefined}><div className={styles.main}><section ref={sceneRef} tabIndex={-1} className={styles.scene} data-network={platform} aria-label={networkName(platform)} data-social-scene={scenario.id}>
        {recentFil ? <KqFilThread key={recentFil.id} root={recentFil} snapshot={snapshot} player={player} busy={disabled} receipt={spotlight}
          retryNow={now} onRetry={retryFilReaction}
          onReply={(rootId,text)=>start({...baseCommand(),action:"fil-reply",rootId,text},"Répondre")} /> : null}
        {!api.isTutorial && spotlight && (!spotlight.platform || spotlight.platform === platform)
          && (!spotlight.filIntegrated || (spotlight.id !== recentFil?.id && spotlight.filRootId !== recentFil?.id))
          && <div className={styles.shortResult} role="status" data-social-result><span>{spotlight.outcome}</span><Changes entry={spotlight} /></div>}
        {showScenario && <div id={`${id}-composer`} ref={composerRef} tabIndex={-1} className={styles.composerArea}>
        {showComposer ? <fieldset className={styles.subjects} disabled={disabled}><legend>Sujets du jour · un seul post</legend>
          <button type="button" className={styles.secondary} aria-pressed={!filTopic} onClick={()=>setFilTopicId("")}>{scenario.title}{filDrafts.get(sceneDraftKey)?.trim() ? " · Brouillon" : ""}</button>
          {filTopics.map(topic=><button type="button" key={topic.id} className={styles.secondary} aria-pressed={filTopicId===topic.id} onClick={()=>setFilTopicId(topic.id)}>{topic.title}{filDrafts.get(topicDraftKey(topic.id))?.trim() ? " · Brouillon" : ""}</button>)}
        </fieldset> : null}
        {filTopic && showComposer ? <>
          <header className={styles.sceneHeading}><div className={styles.speaker}><span>{filTopic.axis}</span><h4 id={`${id}-story`}>{filTopic.title}</h4></div></header>
          <div className={styles.sceneContext}><p>{filTopic.scene}</p>
          <div className={styles.subjects}>{filTopic.options.map((option,i)=><button type="button" key={option} className={styles.secondary} disabled={filBlocked} onClick={()=>setFilDraft(option)}>Texte {i+1}</button>)}</div>
          <form className={styles.filComposer} onSubmit={e=>{e.preventDefault(); const text=kqFilText(filDraft);
            if(!filBlocked&&text&&!needsDraftArt) start({...baseCommand(),action:"fil-publish",platform,topicId:filTopic.id,text},"Publier");}}>
            <label>Ton post<textarea maxLength={420} value={filDraft} onChange={e=>setFilDraft(e.target.value)} disabled={filBlocked} placeholder="Choisis un texte ou écris le tien."/></label>
            {draftMedia}{missingMedia}<button type="submit" className={styles.primary} disabled={filBlocked || !caption || needsDraftArt}>Publier sur {networkName(platform)} · {KQ_FIL_POST_ENERGY} pts de mental</button><small>{filPostTime.label}</small>
          </form></div>
        </> : <>
        <header className={styles.sceneHeading}><div className={styles.speaker}><span>{scenario.arc}{followup ? " · la suite de tes choix" : ""}</span><h4 id={`${id}-story`}>{scenario.title}</h4></div><div className={styles.episode} aria-label={`Épisode ${scenario.episode} sur 3`}>{[1, 2, 3].map(e => <span key={e} data-current={e === scenario.episode} data-done={e < scenario.episode} aria-hidden="true">{e < scenario.episode ? <Check size={12} /> : e}</span>)}</div></header>
        {adventure.subjects.length > 1 ? <fieldset className={styles.subjects} disabled={disabled} data-social-subjects><legend>Quelle culture veux-tu raconter ?</legend>{adventure.subjects.map(subject => <button key={subject.id} data-social-subject={subject.id} type="button" className={styles.secondary} aria-pressed={adventure.subject?.id === subject.id} onClick={() => setSubjectSelection({ sceneId: scenario.id, subjectId: subject.id })}>{subject.variety}{subject.zone ? ` · ${subject.zone}` : ""}{subject.stage ? ` · ${subject.stage}` : ""}{subject.harvestedAt ? ` · Récolte du ${date(subject.harvestedAt)}` : ""}</button>)}</fieldset> : null}
        <div className={styles.sceneContext} data-social-context><h5>La situation</h5>{adventure.subject?.variety ? <strong>{adventure.subject.variety}{adventure.subject.zone ? ` · ${adventure.subject.zone}` : ""}</strong> : null}<div className={styles.prose}>{scenario.body.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</div><span className={styles.audienceHint}><Users size={14} aria-hidden="true" />{scenario.audience}</span></div>
        <p className={styles.cooldown} role="status" data-social-cooldown={postWait || undefined}><Clock3 size={16} aria-hidden="true" />{postWait ? `Post du jour déjà publié sur ${networkName(platform)}. Prochain post à minuit, heure de Paris (dans ${postWait}). Tu peux encore répondre aux commentaires.` : `Ton post du jour est disponible sur ${networkName(platform)}. Plusieurs réponses aux commentaires sont possibles dans la journée.`}</p>
        <KqSocialFeed player={player} platform={platform} scenarioId={scenario.id} media={feed} textOnly={filEnabled && (platform === "x" || !!caption)}>{(filEnabled && !feed.thread ? scenario.choices.slice(0,2) : scenario.choices).map(choice => {
          const preview = getKqSocialChoicePreview(snapshot, platform, choice), tooTired = snapshot.energy + preview.energy < 0;
          const action = choice.action ?? "publish";
          const waitingToPublish = action === "publish" && (!!postWait || filLocked || (filEnabled && !showComposer));
          if (filEnabled && !showComposer && action === "publish") return null;
          const reason = !adventure.subject ? "Choisis la culture à raconter avant de publier."
            : waitingToPublish ? "Prochain sujet à minuit, heure de Paris."
            : tooTired ? `Il manque ${Math.abs(snapshot.energy + preview.energy)} points d’énergie mentale.`
            : action === "ignore" ? "Aucun message publié. Le commentaire reste visible."
            : action === "reply" ? "Ta réponse restera sous ce post. Elle ne compte pas comme une publication de partenariat."
            : active?.platform === platform && !partnershipReady ? `Compte dans les ${active.publicationsLeft} publications restantes de ton partenariat.`
            : "Ce brouillon sera publié seulement si tu le choisis.";
          return <KqSocialDraft player={player} key={`${scenario.id}-${choice.id}`} platform={platform} text={feed.choicePosts[choice.id]} choice={choice} cost={Math.abs(preview.energy)} disabled={disabled || waitingToPublish || tooTired || !adventure.subject} reason={reason} replyTo={feed.thread?.comments.find(comment => comment.id === feed.thread?.targetCommentId)?.author.handle} onPublish={() => choose(choice)}><Forecast preview={preview} /></KqSocialDraft>;
        })}{showComposer && !feed.thread && scenario.choices[0] ? <form className={styles.filComposer} onSubmit={e=>{e.preventDefault();const text=kqFilText(filDraft); if(text&&!filBlocked&&!needsDraftArt) choose(scenario.choices[0],text);}}>
          <label>Écrire mon propre texte<textarea maxLength={420} value={filDraft} onChange={e=>setFilDraft(e.target.value)} disabled={filBlocked}/></label>
          {draftMedia}{missingMedia}<button type="submit" className={styles.primary} disabled={filBlocked || !caption || needsDraftArt}>Publier mon texte sur {networkName(platform)} · {Math.abs(getKqSocialChoicePreview(snapshot, platform, scenario.choices[0]).energy)} pts de mental</button>
        </form> : null}</KqSocialFeed></>}

        </div>}
      </section></div>{api.isTutorial && <aside className={styles.rail} aria-label="Ta communauté et tes engagements">{contractCard}
        <section className={styles.railCard} aria-label={`État de ton compte ${networkName(platform)}`}><div className={styles.profileTop}><strong>{networkName(platform)}</strong><span>{number(state.followers)} abonnés</span></div><KqProgressMeter label="Confiance" value={state.trust} max={100} valueLabel={`${state.trust} / 100`} tone="teal" /><KqProgressMeter label="Pression des haters" value={state.haters} max={100} valueLabel={`${state.haters} / 100`} tone={state.haters >= 40 ? "red" : "gold"} />{platform === "instagram" ? <span className={styles.moderation}><ShieldAlert size={15} aria-hidden="true" /><span>{state.moderation} / 5 alertes de modération{state.moderation >= 3 ? " · visibilité réduite" : ""}</span></span> : null}<p>{platform === "instagram" ? "Les publications sur le cannabis risquent la modération du jeu." : "La polémique accroît la pression et coûte davantage de mental."}</p>{state.intentStreak >= 2 ? <p>Tu as choisi « {intentions[state.lastIntent ?? "care"]} » {state.intentStreak} fois de suite. Ton public remarque la répétition.</p> : null}</section>
        {!active ? <section className={styles.railCard}><span className={styles.eyebrow}><Handshake size={15} aria-hidden="true" />Partenariats</span><p>{availableOffers ? `${availableOffers} proposition${availableOffers > 1 ? "s" : ""} correspond${availableOffers > 1 ? "ent" : ""} à ta communauté.` : "Construis une audience et sa confiance pour intéresser les premières marques."}</p><button type="button" className={styles.textButton} onClick={openSponsors}>Voir les partenariats<ArrowRight size={14} aria-hidden="true" /></button></section> : null}
      </aside>}</div>
    </> : view === "sponsors" ? <>
      <header className={styles.sponsorsHeading}><div><h4>{embeddedView === "sponsors" ? (active ? "Partenariats · Mon engagement" : "Partenariats · Propositions disponibles") : (active ? "Mon partenariat" : "Propositions disponibles")}</h4>{!active ? <p>{availableOffers} proposition{availableOffers > 1 ? "s" : ""} disponible{availableOffers > 1 ? "s" : ""} · un seul engagement à la fois.</p> : null}</div></header>
      {active && sponsor ? <section className={styles.activeSponsor} aria-label="Livrer le partenariat" data-social-partnership><div><span className={styles.eyebrow}><Handshake size={15} aria-hidden="true" />Engagement en cours · {networkName(active.platform)}</span><h4>{sponsor.name}</h4>{sponsor.sector ? <p className={styles.sponsorSector}>{sponsor.sector}</p> : null}<div className={styles.contractValue}><strong data-social-signed-amount={active.rewardCents}>{formatKqCash(active.rewardCents)}</strong><small>Montant fixé à la signature</small><small>{partnershipReady ? "Prêts à être versés" : "À réclamer après les deux contenus"}</small></div><KqProgressMeter label="Contenus livrés" value={active.progressTags.length} max={sponsor.requiredTags.length} valueLabel={`${active.progressTags.length} / ${sponsor.requiredTags.length}`} /><p>{partnershipReady ? "L’engagement est rempli. Tu peux réclamer tes honoraires." : `${active.publicationsLeft} publications restantes sur ${networkName(active.platform)}. Une publication ordinaire consomme aussi une place.`}</p>{!partnershipReady ? <><p>{sponsor.tradeoff}</p><div className={styles.sponsorDisclosure}>Mention de partenariat toujours affichée. Aucun délai hors connexion. Un engagement non livré ne paie pas et ne crée aucune dette.</div></> : null}</div><div className={styles.formats}>
        {partnershipReady ? <div className={styles.format}><strong>Les deux contenus sont validés.</strong><button type="button" className={styles.primary} disabled={disabled} onClick={() => start({ ...baseCommand(), action: "sponsor-claim" }, "Réclamer mes honoraires")} data-social-sponsor-claim>Recevoir {formatKqCash(active.rewardCents)}<ArrowRight size={15} aria-hidden="true" /></button></div> : [...sponsor.requiredTags].sort((a, b) => Number(active.progressTags.includes(a)) - Number(active.progressTags.includes(b))).map(tag => {
          const complete = active.progressTags.includes(tag), preview = getKqSponsorPostPreview(snapshot, tag), tooTired = snapshot.energy + preview.energy < 0;
          return <article key={tag} className={styles.format}><strong>{sponsor.deliverables?.[tag]?.title ?? KQ_SOCIAL_TAG_LABELS[tag]}</strong><small>{sponsor.deliverables?.[tag]?.description ?? formatDescriptions[tag]}</small>{complete ? <span className={styles.done}><Check size={15} aria-hidden="true" />Contenu livré</span> : <><small><Brain size={13} aria-hidden="true" /> Coût : {Math.abs(preview.energy)} points d’énergie mentale.</small>{tooTired ? <small>Il manque {Math.abs(snapshot.energy + preview.energy)} points.</small> : null}<small>{sponsorWait ? `Prochain post à minuit, heure de Paris, dans ${sponsorWait}.` : "Ce partenariat utilisera ton post du jour sur ce réseau."}</small><small data-player-action-time="sponsor-post" data-player-action-hours={sponsorTime.hours ?? undefined}>{sponsorTime.label}</small><button type="button" className={styles.primary} disabled={disabled || !!sponsorWait || tooTired || active.publicationsLeft <= 0} onClick={() => sponsorPost(tag)} data-social-sponsored-post={tag}>Publier avec la mention partenariat</button><Forecast preview={preview} /></>}</article>;
        })}
      </div><details className={styles.partnershipDetails} data-social-contract-details><summary>Brief, calcul et gestion du partenariat</summary><KqHelpNote art="help-social">{sponsor.brief}</KqHelpNote>{partnershipReady ? <><KqHelpNote>{sponsor.tradeoff}</KqHelpNote><KqHelpGrid items={[
  { art: "help-social" as const, label: "Publication", value: "Partenariat affiché", detail: "Aucun délai hors connexion." },
  { art: "help-accounts" as const, label: "Engagement non livré", value: "Ni paiement ni dette" },
]} /></> : null}{active.pricing ? <SponsorPricing pricing={active.pricing} signedContract /> : null}<button type="button" className={styles.textButton} disabled={disabled} onClick={() => start({ ...baseCommand(), action: "sponsor-cancel" }, "Arrêter ce partenariat", `Tu mets fin à la collaboration avec ${sponsor.name}.`, ["Aucune dette ni pénalité financière.", "Les contenus déjà publiés restent dans ton histoire."], `${formatKqCash(active.rewardCents)} d’honoraires ne seront pas versés.`, true)} data-social-sponsor-cancel>Arrêter le partenariat</button></details></section> : null}
      {availableProposals.length ? <div className={styles.offerGrid} data-social-available-offers>{availableProposals.map(offer => renderOffer(offer, offer.sponsor.id === tutorialOfferId ? 0 : 1))}</div> : !active ? <p className={styles.partnershipEmpty}>Aucune proposition disponible pour le moment. Consulte les conditions des autres marques ci-dessous.</p> : null}
      {lockedProposals.length ? <details className={styles.partnershipDetails} data-social-locked-offers open={api.isTutorial && !!onTutorialPartnershipRead && !availableProposals.length ? true : undefined}><summary>Autres propositions · {lockedProposals.length} sous conditions</summary><div className={styles.offerGrid}>{lockedProposals.map(offer => renderOffer(offer, offer.sponsor.id === tutorialOfferId ? 0 : 1))}</div></details> : null}
      <details className={styles.partnershipDetails} data-social-past-offers><summary>Historique des partenariats · {formatKqCash(snapshot.sponsors.earnedCents)} versés</summary>{pastProposals.length ? <div className={styles.offerGrid}>{pastProposals.map(offer => renderOffer(offer, offer.sponsor.id === tutorialOfferId ? 0 : 1))}</div> : <p>Aucun partenariat clos pour le moment.</p>}</details>

    </> : null}
    {(api.isTutorial || view === "report") && <div className={styles.report}>
    {!api.isTutorial && <>
      <p className={styles.journalScope}>Le journal conserve les 20 derniers événements. Les compteurs de posts et de réponses portent sur ce journal.</p>
      <header className={styles.header}><h3>Bilan des réseaux</h3><span className={styles.fame}><Sparkles size={15} aria-hidden="true" />{fame.label}</span></header>
      <div className={styles.reportAccounts} role="group" aria-label="Compte à examiner">{(["instagram", "x"] as const).map(network => <button type="button" key={network} className={styles.secondary} aria-pressed={platform === network} onClick={() => selectPlatform(network)}>{networkName(network)}</button>)}</div>
      <section className={styles.railCard} aria-label={`État de ton compte ${networkName(platform)}`}><div className={styles.profileTop}><strong>{networkName(platform)}</strong><span>{number(state.followers)} abonnés</span></div><KqProgressMeter label="Confiance" value={state.trust} max={100} valueLabel={`${state.trust} / 100`} tone="teal" /><KqProgressMeter label="Pression des haters" value={state.haters} max={100} valueLabel={`${state.haters} / 100`} tone={state.haters >= 40 ? "red" : "gold"} />{platform === "instagram" ? <span className={styles.moderation}><ShieldAlert size={15} aria-hidden="true" /><span>{state.moderation} / 5 alertes de modération{state.moderation >= 3 ? " · visibilité réduite" : ""}</span></span> : null}<p>{platform === "instagram" ? "Les publications sur le cannabis risquent la modération du jeu." : "La polémique accroît la pression et coûte davantage de mental."}</p>{state.intentStreak >= 2 ? <p>Tu as choisi « {intentions[state.lastIntent ?? "care"]} » {state.intentStreak} fois de suite. Ton public remarque la répétition.</p> : null}</section>
    </>}
    <details className={styles.details}><summary>Ton audience et ses effets</summary><div className={styles.audienceDetails}><KqBarChart title="Abonnés par réseau" items={[{ label: "Instagram", value: snapshot.platforms.instagram.followers, displayValue: `${number(snapshot.platforms.instagram.followers)} abonnés`, tone: "gold" }, { label: "X", value: snapshot.platforms.x.followers, displayValue: `${number(snapshot.platforms.x.followers)} abonnés`, tone: "teal" }]} /><div>{fame.nextGoal ? <KqProgressMeter label="Prochain palier de notoriété" value={snapshot.socialFollowers} max={fame.nextGoal} valueLabel={`${number(snapshot.socialFollowers)} / ${number(fame.nextGoal)} abonnés`} tone="gold" /> : <p>Dernier palier de notoriété atteint.</p>}<KqHelpGrid items={[
  { art: "help-social" as const, label: "Audience totale de la boutique", value: `${number(snapshot.audienceFollowers)} abonnés` },
  { art: "commerce" as const, label: "Visites potentielles des réseaux", value: `+${number(snapshot.additionalVisitsPerDay)} / jour`, detail: "Ventes selon les stocks, les prix et le site." },
]} /></div></div></details>
    <details className={styles.details} data-social-journal><summary>Ton journal · {snapshot.history.length} événement{snapshot.history.length > 1 ? "s" : ""}</summary>{snapshot.history.length ? <ol className={styles.journal}>{snapshot.history.map(entry => <li key={entry.id}><div className={styles.historyTop}><span>{entry.platform ? networkName(entry.platform) : "Dans les coulisses"}</span><time dateTime={entry.createdAt}>{date(entry.createdAt)}</time></div><p>{entry.outcome}</p><Changes entry={entry} />{entry.filIntegrated && entry.action==="publish" ? <JournalDetail label="Revoir la discussion"><KqFilThread root={entry} snapshot={snapshot} player={player} busy={disabled} /></JournalDetail> : entry.scenarioId.includes("-debate-") ? <JournalDetail label={entry.action === "reply" || entry.action === "ignore" ? "Revoir la discussion" : "Revoir la publication"}><KqSocialPublishedPost entry={entry} player={player} /></JournalDetail> : null}{entry.reasons?.length ? <ul className={styles.reasons}>{entry.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul> : null}</li>)}</ol> : <p className={styles.empty}>Ton premier choix ouvrira ce journal.</p>}</details>
    <details className={styles.details}><summary>Comment se joue cette aventure</summary><KqHelpDashboard><KqHelpGrid items={[
      { art: "social" as const, label: "Histoires en 3 épisodes", value: KQ_SOCIAL_SCENARIOS.filter(scene => scene.episode === 1).length, detail: `${KQ_SOCIAL_SCENARIOS.length} situations : ${KQ_SOCIAL_SCENARIOS.filter(scene => scene.platform === "instagram").length} Instagram et ${KQ_SOCIAL_SCENARIOS.filter(scene => scene.platform === "x").length} X.` },
      { art: "help-plan" as const, label: "Par situation", value: "3 choix", detail: "La suite change selon le choix. Contenu, confiance, modération et habitudes comptent. Estimation avant ; résultat au journal." },
      { art: "help-time" as const, label: "Posts / jour réel", value: filEnabled ? "Un sujet sur Instagram ou X" : "1 Instagram + 1 X", detail: "Recharge à minuit, heure de Paris." },
      { art: "help-social" as const, label: "Réponses aux commentaires", value: "Selon ton mental", detail: "Plusieurs par jour. Ignorer préserve le post du jour." },
      { art: "help-rest" as const, label: "Mental", value: "+1 point / 5 min", detail: `Pause : jusqu’à +30 points toutes les 4 h. Durées ${timeKind}.` },
      { art: "help-rest" as const, label: "Pression des haters", value: "−2 points / heure", detail: `Heure ${api.isTutorial ? "fictive" : "réelle"} ; indice sur 100, pas un nombre de personnes.` },
    ]} />{api.isTutorial ? <KqHelpNote>Avancer le temps fictif de l’essai ne débloque pas un autre post.</KqHelpNote> : null}{filEnabled ? <KqHelpNote>Le texte nécessaire à la réponse est traité par un service d’IA. N’y mets pas de données personnelles. Les échanges restent dans le journal de ta partie.</KqHelpNote> : null}<KqHelpNote>Réseaux et marques simulés. Aucun compte externe connecté, aucune publication sur les vrais réseaux.</KqHelpNote></KqHelpDashboard></details>
    </div>}
    <AppDialog open={confirmationOpen && !!pending} onClose={closeConfirmation} title="Confirmer ta décision" className={styles.dialog} bodyClassName={styles.dialogBody} dialogProps={{ "data-social-confirm": true }} footer={<div className={styles.dialogActions}><button type="button" className={styles.secondary} onClick={closeConfirmation}>{pending?.attempted ? "Fermer" : "Revenir"}</button><button type="button" className={styles.primary} disabled={mutating || parentBusy || !!accountIssue} onClick={() => { if (pending) void execute(pending); }} data-social-confirm-action>{mutating ? "Enregistrement…" : pending?.attempted ? "Vérifier le résultat" : "Confirmer"}</button></div>}>
      {pending ? <><h4>{pending.title}</h4><p>{pending.description}</p>{pending.facts.length ? <ul>{pending.facts.map((f, i) => <li key={i}>{f}</li>)}</ul> : null}{pending.risk ? <p className={styles.confirmRisk}>{pending.risk}</p> : null}{pending.attempted && !mutating ? <p>Le résultat reste à vérifier. Réessayer vérifie la même action.</p> : null}{actionError ? <p className={styles.error} role="alert">{actionError}</p> : null}{mutating ? <p role="status">Tu peux fermer cette fenêtre ; l’enregistrement continue.</p> : null}</> : null}
    </AppDialog>
  </section>;
}


