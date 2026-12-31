"use client";

import { KqLoadingContent } from "./KqGameLoading";

import { getKqTrimStorageReturn } from "@/lib/kanab-quest-jury-readiness";
import "./kq-typography.css";
import "./kq-estran.css";

import dynamic from "next/dynamic";
import { KqEstranArt } from "./KqPrintedArt";
import { KqCut } from "./KqEmblem";
import { useRouter } from "@/components/navigation/NavigationFeedback";
import { navigateWithDraftGuard } from "@/lib/navigation-guard";
import { hasOverlayHistory, navigateAfterOverlays } from "@/lib/overlay-history";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { KqTourReturn, useKqTourReturnSeen } from "./KqTourReturn";
import { getKqTourReturn } from "@/lib/kanab-quest-tour-return";
import type { KqStaffSnapshot } from "@/lib/kanab-quest-staff-types";
import { KqBuildingTutorial } from "./KqBuildingTutorial";
import { tutorialForLocation } from "@/lib/kq-building-tutorial";
import { KqVillageProgression } from "./KqVillageProgression";
import { KqRank } from "../contest/KqRank";
import type { KqWorldLifeSnapshot } from "@/lib/kq-world-life";
import { KqPlacardLobby } from "./KqPlacardLobby";
import type { PlacardNavKey } from "./KqPlacardNavigation";
import { useKqWorldResume } from "./useKqWorldResume";
import { useGameViewport } from "@/hooks/useGameViewport";
import { useKqPress } from "./useKqPress";
import { useGamePanelScroll } from "@/hooks/useGamePanelScroll";
import { BUILDING_VIEWS, buildingForActivity, buildingRoomHref, isPostHarvestRoom, POST_HARVEST_ROOMS, isIsometricBuilding, normalizeKqVillageLocation, isKqResidentOverviewNavigation } from "@/lib/kanab-quest-world-mode";
import { ArenaJourneyEntry } from "../contest/ArenaJourneyEntry";
import retro from "../contest/ArenaRetro.module.css";
import styles from "./PlacardPlayerShell.module.css";
import mobile from "./KqMobileLayout.module.css";
import { KQ_BANK_DESK_LABELS, isKqBankDesk, type KqBankDesk } from "@/lib/kanab-quest-bank-navigation";
import type { KqMarketSection } from "./KqMarketHub";
import { isKqMarketSection, resolveKqMarketSection } from "./kq-commerce-workspace";
import type { KqOnlineBusinessTab } from "./KqOnlineBusiness";
import { kqPreparationStorage, readKqPreparationDraft, writeKqPreparationDraft } from "@/lib/kanab-quest-preparation-draft";
import type { KqPreparationSelection } from "@/lib/kanab-quest-preparation-selection";
import { getKqMissionTarget } from "@/lib/kanab-quest-pinned-mission";
import { KqMissionFocusProvider, KqPinnedMission } from "./KqPinnedMission";
import { KQ_MISSION_DEFINITIONS, KQ_MISSION_TRACKS, type KqMissionTrack } from "@/lib/kanab-quest-missions";
import { KqStaffRecoveryProvider } from "./KqStaffRecoveryContext";
import { useKqArenaDaily } from "./useKqArenaDaily";
import type { DailyTourAction } from "@/lib/kq-daily-tour";
import { arenaResultHref } from "@/lib/kq-arena-daily";
import { clearFirstMinuteGuideForView } from "@/lib/kq-first-minutes";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import type { FarmGuideDestination } from "@/lib/kanab-quest-guide-navigation";
import { KqPlayerWorkAvailabilityContext, useKqPlayerWorkAvailability } from "./KqPlayerActionTime";
import type { KqPlayerWorkAvailability } from "@/lib/kanab-quest-player-work";
import { resolveKqSchoolSection, type KqSchoolSection as SchoolSection } from "@/lib/kanab-quest-school-navigation";
import { normalizeKqWarehouseCultureLocation } from "@/lib/kq-warehouse-culture-location";
import { normalizeKqJuryLocation } from "@/lib/kq-jury-location";
import { getKqWarehouseShopTarget } from "@/lib/kanab-quest-warehouse-shop-target";

const NAVIGATION_FEEDBACK_MS = 420;

function PlacardViewLoading() {
  return (
    <div className={styles.loadingView} role="status">
      <span className={styles.statusSign}>
        <KqLoadingContent>Chargement…</KqLoadingContent>
      </span>
    </div>
  );
}

const KanabQuestDicePrototype = dynamic(
  () => import("./KanabQuestDicePrototype").then((module) => module.KanabQuestDicePrototype),
  { loading: PlacardViewLoading },
);
const KqSupportBoosterShop = dynamic(
  () => import("./KqSupportBoosterShop").then((module) => module.KqSupportBoosterShop),
  { loading: PlacardViewLoading },
);
const KqMarketDesk = dynamic(
  () => import("./KqMarketDesk").then((module) => module.KqMarketDesk),
  { loading: PlacardViewLoading },
);
const KqSocialNetworks = dynamic(
  () => import("./KqSocialNetworks").then((module) => module.KqSocialNetworks),
  { loading: PlacardViewLoading },
);
const KqTreasuryBank = dynamic(
  () => import("./KqTreasuryBank").then((module) => module.KqTreasuryBank),
  { loading: PlacardViewLoading },
);
const KqStaffDesk = dynamic(() => import("./KqStaffDesk").then(module => module.KqStaffDesk), { loading: PlacardViewLoading });
const KqQuarterTeamAccess = dynamic(() => import("./KqQuarterTeamAccess").then(module => module.KqQuarterTeamAccess));
const KqMissionCenter = dynamic(
  () => import("./KqMissionCenter").then((module) => module.KqMissionCenter),
  { loading: PlacardViewLoading },
);
const KqBotteCollection = dynamic(() => import("./KqBotteCollection").then((module) => module.KqBotteCollection), { ssr: false, loading: PlacardViewLoading });
const KqCompetition = dynamic(() => import("./KqCompetition").then(module => module.KqCompetition), { loading: PlacardViewLoading });
const KqSchool = dynamic(() => import("./KqSchool").then(module => module.KqSchool), { loading: PlacardViewLoading });
const KqWarehouseEntry = dynamic(() => import("./KqWarehouseEntry").then((module) => module.KqWarehouseEntry), { loading: PlacardViewLoading });
const KqPlacardHud = dynamic(() => import("./KqPlacardHud").then((module) => module.KqPlacardHud), { loading: PlacardViewLoading });

const KqHarvests = dynamic(() => import("./KqHarvests").then(module => module.KqHarvests), { loading: PlacardViewLoading });
const KqFarmGuide = dynamic(() => import("./KqFarmGuide").then(module => module.KqFarmGuide), { ssr: false, loading: PlacardViewLoading });
const KqFinancialSupport = dynamic(() => import("./KqFinancialSupport").then(module => module.KqFinancialSupport), { loading: PlacardViewLoading });
const VillageWorld = dynamic(() => import("./world/VillagePrototype").then(module => module.VillagePrototype), {
  ssr: false,
  loading: () => <div className={styles.worldLoading} role="status"><span className={styles.statusSign}><KqLoadingContent>Chargement du quartier…</KqLoadingContent></span></div>,
});
const BuildingRoom = dynamic(() => import("./world/BuildingRoom"), { loading: PlacardViewLoading });

type PlacardView = "harvests" | "hub" | "shop" | "school" | "competition" | "game" | "arena" | "market" | "social" | "treasury" | "staff" | "missions" | "workshop";
type CardSection = "botte" | "buddies";
type PlacardNavigationOptions = { focusBed?: boolean; harvestFilter?: "all" | "todo" | "jury"; missionTrack?: KqMissionTrack; competitionSection?: "duels"; employeeId?: string; equipmentCode?: string; catalog?: boolean; shopSection?: CardSection; cardsTab?: "packs" | "collection"; buddyCode?: string; schoolModule?: string; schoolSection?: SchoolSection; schoolPassage?: string; from?: PlacardView; fromMarketSection?: KqMarketSection; fromSection?: KqMarketSection | "storage" | "processing" | "accounting" | "active"; fromFlowerId?: string; fromLotId?: string; fromListingId?: string; fromBusinessView?: KqOnlineBusinessTab; fromGame?: "missions"; bankDesk?: KqBankDesk; staffSection?: "accounting" | "team"; marketSection?: KqMarketSection; computerReturn?: "sales" | "dashboard"; businessView?: KqOnlineBusinessTab; warehouseSection?: "storage" | "processing" | "irrigation" | "drying" | "equipment"; configureStorage?: boolean; capacityForDryingLot?: string; harvestSection?: "storage"; flowerId?: string; lotId?: string; listingId?: string; contactId?: string; tourId?: string; zoneId?: string; runId?: string; campaign?: boolean; chooseVariety?: boolean; focusCare?: boolean; focusCycle?: boolean };
const LOCATION_EVENT = "kq:placard-location";

function isPlacardView(value: string | null): value is PlacardView {
  return value === "harvests" || value === "hub" || value === "shop" || value === "school" || value === "competition" || value === "game" || value === "arena" || value === "market" || value === "social" || value === "treasury" || value === "staff" || value === "missions" || value === "workshop";
}

function businessTab(value: string | null): KqOnlineBusinessTab {
  return value === "brand" || value === "merch" || value === "marketing" ? value : "site";
}

function sourceSection(value: string | null): KqMarketSection | "storage" | "processing" | undefined {
  return isKqMarketSection(value) || value === "storage" || value === "processing" ? value : undefined;
}

const getPlacardLocation = () => window.location.search;

function subscribePlacardLocation(onStoreChange: () => void) {
  window.addEventListener("popstate", onStoreChange);
  window.addEventListener(LOCATION_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("popstate", onStoreChange);
    window.removeEventListener(LOCATION_EVENT, onStoreChange);
  };
}

const PLACARD_VIEW_LABELS: Record<PlacardView, string> = {
  harvests: "de tes récoltes",
  workshop: "de l’Entrepôt",
  hub: "de Kanab Quest",
  shop: "de la Capitainerie",
  school: "de l’École",
  competition: "de l’Arène",
  game: "de la Culture",
  arena: "du Jury et des duels",
  market: "du Commerce",
  social: "de tes réseaux",
  treasury: "de la Banque",
  staff: "du Personnel",
  missions: "des Missions",
};

const PLACARD_RETURN_LABELS: Record<PlacardView, { label: string; accessibleLabel: string }> = {
  hub: { label: "Quartier", accessibleLabel: "Retour au quartier" },
  workshop: { label: "Entrepôt", accessibleLabel: "Retour à l’entrepôt" },
  game: { label: "Culture", accessibleLabel: "Retour à la culture" },
  harvests: { label: "Récoltes", accessibleLabel: "Retour à mes récoltes" },
  arena: { label: "Jury & duels", accessibleLabel: "Retour au jury et aux duels" },
  market: { label: "Commerce", accessibleLabel: "Retour à mon commerce" },
  social: { label: "Réseaux", accessibleLabel: "Retour à mes réseaux" },
  treasury: { label: "Banque", accessibleLabel: "Retour à la banque" },
  staff: { label: "Personnel", accessibleLabel: "Retour au personnel" },
  missions: { label: "Missions", accessibleLabel: "Retour aux missions" },
  shop: { label: "Capitainerie", accessibleLabel: "Retour à la Capitainerie" },
  school: { label: "École", accessibleLabel: "Retour à l’École" },
  competition: { label: "Arène", accessibleLabel: "Retour à l’Arène" },
};

type PlayerShellProps = { draftOwnerId?: string; connectionKey?: string | null; gameGeneration?: string; initialGuideOpen?: boolean };

export function PlacardPlayerShell({ draftOwnerId, connectionKey, gameGeneration, initialGuideOpen = false }: PlayerShellProps = {}) {
  return <KqMissionFocusProvider key={draftOwnerId ?? "guest"} ownerId={draftOwnerId}><KqStaffRecoveryProvider ownerId={draftOwnerId}><PlacardPlayerShellContent draftOwnerId={draftOwnerId} connectionKey={connectionKey} gameGeneration={gameGeneration} initialGuideOpen={initialGuideOpen} /></KqStaffRecoveryProvider></KqMissionFocusProvider>;
}

function PlacardPlayerShellContent({ draftOwnerId, connectionKey, gameGeneration, initialGuideOpen = false }: PlayerShellProps) {
  const router = useRouter();
  const { isTutorial } = useKqTutorialApi();
  const [worldLife, setWorldLife] = useState<KqWorldLifeSnapshot | null>(null);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const { dismissed: resumeDismissed, dismiss: dismissResume } = useKqWorldResume(draftOwnerId, connectionKey);
  const [objectiveHost, setObjectiveHost] = useState<HTMLDivElement | null>(null);
  const [tourSnapshot, setTourSnapshot] = useState<KqStaffSnapshot | null>(null);
  const { seenAt, markSeen } = useKqTourReturnSeen(draftOwnerId);
  const tourReturn = useMemo(() => tourSnapshot ? getKqTourReturn(tourSnapshot) : null, [tourSnapshot]);
  const [guideShown, setGuideShown] = useState<boolean | null>(null);
  const [headingHelp, setHeadingHelp] = useState<HTMLSpanElement | null>(null);
  const [roomGuideTools, setRoomGuideTools] = useState<HTMLSpanElement | null>(null);
  const location = useSyncExternalStore(subscribePlacardLocation, getPlacardLocation, () => "");
  const villageLocation = normalizeKqVillageLocation(location);
  const activityLocation = isTutorial ? villageLocation : normalizeKqJuryLocation(normalizeKqWarehouseCultureLocation(villageLocation));
  const params = useMemo(() => new URLSearchParams(activityLocation), [activityLocation]);
  const panelRef = useGamePanelScroll(activityLocation);
  useEffect(() => {
    if (activityLocation === location || window.location.search !== location) return;
    const url = new URL(window.location.href);
    url.search = activityLocation;
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    window.dispatchEvent(new Event(LOCATION_EVENT));
  }, [activityLocation, location]);
  const guideSection = params.get("section") ?? undefined;
  const guidedVisit = params.get("guide") === "1";
  const [allowShopWelcome, setAllowShopWelcome] = useState(false);
  const updateGuideActive = useCallback((active: boolean, started: boolean, _completed: boolean, shown: boolean) => {
    setGuideShown(shown);
    setAllowShopWelcome(!active && !started);
    if (!active && new URLSearchParams(window.location.search).get("guide") === "1") {
      const url = new URL(window.location.href);
      url.searchParams.delete("guide");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      window.dispatchEvent(new Event(LOCATION_EVENT));
    }
  }, []);
  const requestedView = !isTutorial && params.get("view") === "workshop" && params.get("culture") === "1" ? "game" : params.get("view");
  const roomId = params.get("room");
  const room = requestedView === "hub" && isIsometricBuilding(roomId) ? roomId : null;
  const fromRoomId = params.get("fromRoom");
  const fromRoom = isIsometricBuilding(fromRoomId) ? fromRoomId : null;
  const requestedTreasuryPole = params.get("pole");
  const legacyStaffTrim = requestedView === "staff" && params.get("staff") === "trim";
  const requestedWorkshopTab = legacyStaffTrim || params.get("workshop") !== "machines" ? "trim" : "machines";
  const legacyManagement = requestedView === "treasury" && requestedTreasuryPole === "management";
  const legacyEquipmentShop = requestedView === "shop" && params.get("catalog") === "equipment";
  const legacySocial = requestedView === "market" && params.get("section") === "social";
  const legacyCollection = requestedView === "collection";
  const view = useMemo<PlacardView>(() => {
    if (legacyStaffTrim || legacyEquipmentShop) return "workshop";
    if (legacySocial) return "social";
    if (legacyManagement) return "market";
    if (legacyCollection) return "shop";
    return isPlacardView(requestedView) ? requestedView : "hub";
  }, [legacyStaffTrim, legacyEquipmentShop, legacySocial, legacyManagement, legacyCollection, requestedView]);
  const supportOpen = !isTutorial && view === "hub" && !room && params.get("support") === "1";
  const arenaDaily = useKqArenaDaily(draftOwnerId, !isTutorial && ((view === "hub" && !room && !supportOpen && guideShown === false) || (view === "competition" && guideSection !== "duels" && params.get("guide") !== "loic-dice")), gameGeneration, view === "competition");
  const quarterReturnHref = useMemo(() => {
    const query = new URLSearchParams(activityLocation);
    query.delete("support");
    query.delete("supportReturn");
    const search = query.toString();
    return search ? `/arene/placard?${search}` : "/arene/placard";
  }, [activityLocation]);
  const supportPaymentReturnHref = `${quarterReturnHref}${quarterReturnHref.includes("?") ? "&" : "?"}supportReturn=1`;
  const bankDesk = isKqBankDesk(guideSection) ? guideSection : "loans";
  const activityRoom = buildingForActivity(view);
  const staffSection = guideSection === "team" || guideSection === "candidates" || guideSection === "accounting" ? guideSection : "overview";
  const requestedMissionTrack = params.get("missionTrack");
  const missionTrack = !isTutorial ? KQ_MISSION_TRACKS.find(track => track === requestedMissionTrack) : undefined;
  const missionSection = guideSection === "community" ? "community" : "challenges";
  const marketSection = !isTutorial && view === "market" && !legacyManagement && !params.has("section") && !params.has("listing")
    ? "sales" : resolveKqMarketSection({ section: params.get("section"), hasListing: params.has("listing"), hasLot: params.has("flower") || params.has("lot"), legacyManagement });
  const managementView = businessTab(params.get("business"));
  const collectionOpen = view === "shop" && (legacyCollection || params.get("tab") === "collection");
  const [progressOpen, setProgressOpen] = useState(false);
  const [preparation, setPreparation] = useState<KqPreparationSelection | null>(() => readKqPreparationDraft(kqPreparationStorage(), draftOwnerId));
  const [pendingView, setPendingView] = useState<PlacardView | null>(null);
  const navigationTimerRef = useRef<number | null>(null);
  const dailyTourScrollReset = useRef(false);
  const [workAvailability, setWorkAvailability] = useState<KqPlayerWorkAvailability>({ status: "loading" });
  const actionWorkAvailability = useKqPlayerWorkAvailability(!room && (view === "market" || view === "social" || view === "harvests" || view === "workshop") ? `${view}:${draftOwnerId}` : null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const requestedFlowerId = params.get("flower") ?? undefined;
  const requestedEmployeeId = params.get("employee") ?? undefined;
  const requestedLotId = params.get("lot") ?? undefined;
  const requestedListingId = params.get("listing") ?? undefined;
  const requestedTourId = params.get("tour") ?? undefined;
  const requestedContactId = params.get("contact") ?? undefined;
  const requestedZoneId = params.get("zone") ?? undefined;
  const requestedRunId = params.get("run") ?? undefined;
  const cultureSection = guideSection === "active" || guideSection === "prepare" ? guideSection : undefined;
  const [cultureFocus, setCultureFocus] = useState<{ runId: string; action: "culture" | "pilotage" }>();
  const rememberCultureFocus = (runId: string | undefined, action: "culture" | "pilotage") => {
    if (!runId) return;
    const target = { runId, action };
    setCultureFocus(target);
    window.history.replaceState({ ...window.history.state, cultureFocus: { ...target, search: window.location.search } }, "");
  };
  const requestedCampaign = params.get("campaign") === "1";
  const chooseVariety = params.get("focus") === "variety";
  const harvestSection = params.get("section") === "storage" ? "storage" : "overview";
  const harvestFilter = params.get("filter") === "jury" ? "jury" : params.get("filter") === "todo" ? "todo" : "all";
  const updateHarvestFilter = useCallback((filter: "all" | "todo" | "jury") => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("view") !== "harvests") return;
    if (filter === "all") url.searchParams.delete("filter");
    else url.searchParams.set("filter", filter);
    if (url.search === window.location.search) return;
    window.history.replaceState({ ...window.history.state }, "", url.pathname + url.search + url.hash);
    window.dispatchEvent(new Event(LOCATION_EVENT));
  }, []);
  const requestedEquipmentCode = params.get("equipment");
  const requestedEquipment = getKqWarehouseShopTarget(requestedEquipmentCode);
  const requestedWarehouseSection = params.get("section");
  const requestedIrrigation = ["irrigation", "inputs", "nutrition", "water"].includes(requestedWarehouseSection ?? "")
    || requestedEquipmentCode?.startsWith("SIM-WATER-")
    || requestedEquipment?.kind === "catalog" && (requestedEquipment.department === "water" || requestedEquipment.department === "nutrition");
  const warehouseSection = legacyStaffTrim || requestedWarehouseSection === "processing" || requestedEquipment?.kind === "workshop" ? "processing"
    : requestedIrrigation ? "irrigation" : requestedWarehouseSection === "drying" ? "drying" : !legacyEquipmentShop && requestedWarehouseSection === "storage" ? "storage" : "equipment";
  const autoOpenEquipmentCatalog = view === "workshop" && warehouseSection !== "irrigation" && params.get("catalog") === "equipment";
  const autoOpenStorageEquipment = view === "workshop" && warehouseSection === "storage" && (params.get("configure") === "storage" || !!requestedZoneId);
  const shopSection: CardSection = params.get("section") === "buddies" ? "buddies" : "botte";
  const buddyCode = params.get("buddy") ?? undefined;
  const schoolModule = params.get(view === "school" ? "module" : "schoolModule") ?? undefined;
  const schoolPassage = params.get(view === "school" ? "passage" : "schoolPassage") ?? undefined;
  const requestedSchoolSection = params.get(view === "school" ? "section" : "schoolSection");
  const schoolSection = resolveKqSchoolSection(requestedSchoolSection, schoolModule, schoolPassage);
  const from = params.get("from");
  const libraryOnly = view === "school" && from === "hub";
  const fromGame = params.get("fromGame") === "missions" ? "missions" : undefined;
  const fromSection = params.get("fromSection");
  const fromFlowerId = params.get("fromFlower") ?? undefined;
  const fromLotId = params.get("fromLot") ?? undefined;
  const fromListingId = params.get("fromListing") ?? undefined;
  const fromBusinessView = params.has("fromBusiness") ? businessTab(params.get("fromBusiness")) : undefined;
  const shopReturnView: PlacardView = from === "market" && params.get("fromSection") === "social" ? "social" : isPlacardView(from) && from !== "shop" ? from : "hub";
  const returnMarketSection = params.get("fromSection");
  const shopReturnMarketSection: KqMarketSection = isKqMarketSection(returnMarketSection) ? returnMarketSection : "overview";

  const surfaceRef = useGameViewport<HTMLDivElement>(`${view}:${guideSection ?? ""}`, { restoreOnBack: true });
  useKqPress(surfaceRef);

  const openView = useCallback((nextView: PlacardView, options: PlacardNavigationOptions & { cultureSection?: "active" | "prepare" } = {}, showOverview = false, resetDailyTour = false) => {
    navigateWithDraftGuard(() => navigateAfterOverlays(() => {
    if (nextView === "shop" && options.catalog) nextView = "workshop";
    const url = new URL(window.location.href);
    // Preserve the work plan actor in the existing history entry, as well as
    // the destination URL. Browser Back and the in-game return then agree.
    if (nextView === "workshop" && options.from === "staff" && options.employeeId && url.searchParams.get("view") === "staff") {
      const previous = new URL(url.href);
      previous.searchParams.set("section", "team");
      previous.searchParams.set("employee", options.employeeId);
      window.history.replaceState({ ...window.history.state }, "", previous.pathname + previous.search + previous.hash);
    }
    const residentOverview = isKqResidentOverviewNavigation(url.search, nextView, showOverview);
    clearFirstMinuteGuideForView(url.searchParams,nextView);
    // Set this only once the guarded local Tour opening is accepted.
    if (residentOverview && resetDailyTour) {
      if (panelRef.current && !panelRef.current.hidden) panelRef.current.scrollTop = 0;
      else dailyTourScrollReset.current = true;
    }
    // A round trip through storage, drying or sales belongs to the filtered list.
    // A fresh menu entry never inherits another activity’s filter.
    const priorFilter = url.searchParams.get("filter");
    const carryFilter = options.from === "harvests" || nextView === "harvests" &&
      (url.searchParams.get("from") === "harvests" || url.searchParams.get("view") === "harvests");
    const nextFilter = options.harvestFilter ?? (carryFilter ? priorFilter : null);
    const priorTrack = options.missionTrack ?? KQ_MISSION_TRACKS.find(track => track === url.searchParams.get("missionTrack"));
    if (!isTutorial && options.from === "missions" && options.missionTrack && url.searchParams.get("view") === "missions") {
      const previous = new URL(url.href);
      previous.searchParams.set("missionTrack", options.missionTrack);
      window.history.replaceState({ ...window.history.state }, "", previous.pathname + previous.search + previous.hash);
    }
    if (nextView !== url.searchParams.get("view")) url.searchParams.delete("fromRoom");
    for (const key of ["view", "filter", "missionTrack", "culture", "support", "supportReturn", "catalog", "configure", "equipment", "from", "fromSection", "fromFlower", "fromLot", "fromListing", "fromBusiness", "fromGame", "pole", "staff", "workshop", "employee", "section", "business", "computerReturn", "flower", "capacityFor", "lot", "listing", "contact", "tour", "zone", "run", "campaign", "focus", "tab", "buddy", "module", "schoolModule", "schoolSection", "passage", "schoolPassage"]) url.searchParams.delete(key);
    url.searchParams.delete("room");
    if (nextView !== "hub") url.searchParams.set("view", nextView);
    if (nextView === "treasury") {
      url.searchParams.set("pole", "bank");
      url.searchParams.set("section", options.bankDesk ?? "loans");
    }
    if (nextView === "missions" && options.missionTrack) url.searchParams.set("missionTrack", options.missionTrack);
    // Preserve the requested mission across its own action/return flow; a fresh
    // entry from the Quarter never inherits an unrelated track.
    if (!isTutorial && nextView !== "missions" && nextView !== "hub" && priorTrack && (options.from === "missions" || options.fromGame === "missions" || !!options.from)) url.searchParams.set("missionTrack", priorTrack);
    if (nextView === "competition" && options.competitionSection) url.searchParams.set("section", options.competitionSection);
    if (nextView === "staff" && options.staffSection) {
      url.searchParams.set("section", options.staffSection);
      if (options.staffSection === "team" && options.employeeId) url.searchParams.set("employee", options.employeeId);
    }
    if (nextView === "market" && options.marketSection) url.searchParams.set("section", options.marketSection);
    if (nextView === "market" && options.marketSection === "management" && options.computerReturn) url.searchParams.set("computerReturn", options.computerReturn);
    if (nextView === "market" && options.businessView) url.searchParams.set("business", options.businessView);
    if (nextView === "workshop" && options.warehouseSection) url.searchParams.set("section", options.warehouseSection);
    if (nextView === "workshop" && options.employeeId) { url.searchParams.set("employee", options.employeeId); url.searchParams.set("workshop", "trim"); }
    if (nextView === "workshop" && options.warehouseSection === "storage" && options.configureStorage) url.searchParams.set("configure", "storage");
    if (nextView === "workshop" && options.warehouseSection === "storage" && options.capacityForDryingLot) url.searchParams.set("capacityFor", options.capacityForDryingLot);
    if (nextView === "shop" && options.shopSection === "buddies") url.searchParams.set("section", "buddies");
    if (nextView === "shop" && options.cardsTab === "collection") url.searchParams.set("tab", "collection");
    if (options.buddyCode && (nextView === "shop" || nextView === "school")) url.searchParams.set("buddy", options.buddyCode);
    if (nextView === "school") {
      if (options.schoolModule) url.searchParams.set("module", options.schoolModule);
      if (options.schoolSection) url.searchParams.set("section", options.schoolSection);
      if (options.schoolPassage) url.searchParams.set("passage", options.schoolPassage);
    }
    if (nextView === "shop" && options.from === "school") {
      if (options.schoolModule) url.searchParams.set("schoolModule", options.schoolModule);
      if (options.schoolSection) url.searchParams.set("schoolSection", options.schoolSection);
      if (options.schoolPassage) url.searchParams.set("schoolPassage", options.schoolPassage);
    }
    if (nextFilter === "jury" || nextFilter === "todo") url.searchParams.set("filter", nextFilter);
    if (nextView === "harvests" && options.harvestSection) url.searchParams.set("section", options.harvestSection);
    if (options.flowerId && (nextView === "arena" || nextView === "market" || nextView === "harvests" || nextView === "workshop")) url.searchParams.set("flower", options.flowerId);
    if (options.lotId && nextView === "market") url.searchParams.set("lot", options.lotId);
    if (options.tourId && nextView === "market" && options.marketSection === "prospecting") url.searchParams.set("tour", options.tourId);
    if (options.contactId && nextView === "market") url.searchParams.set("contact", options.contactId);
    if (options.listingId && nextView === "market") url.searchParams.set("listing", options.listingId);
    if (options.zoneId && (nextView === "game" || nextView === "workshop" || (nextView === "shop" && options.from === "game"))) url.searchParams.set("zone", options.zoneId);
    if (options.runId && (nextView === "game" || ((nextView === "shop" || nextView === "workshop") && options.from === "game"))) url.searchParams.set("run", options.runId);
    if (options.campaign && (nextView === "game" || ((nextView === "workshop" || nextView === "shop") && options.from === "game"))) url.searchParams.set("campaign", "1");
    if ((nextView === "workshop" || nextView === "game") && options.focusBed) url.searchParams.set("focus", "bed");
    if (nextView === "game" && options.focusCycle) url.searchParams.set("focus", "cycle");
    if (nextView === "game" && options.focusCare) url.searchParams.set("focus", "care");
    if (nextView === "game" && options.chooseVariety) url.searchParams.set("focus", "variety");
    if (nextView === "game" && options.cultureSection) url.searchParams.set("section", options.cultureSection);
    if (options.catalog && nextView === "workshop") url.searchParams.set("catalog", "equipment");
    if (options.equipmentCode) url.searchParams.set("equipment", options.equipmentCode);
    if (options.from && options.from !== nextView && (["shop", "school", "workshop", "market", "arena", "harvests", "game"].includes(nextView) || options.from === "missions" && ["staff", "social", "treasury"].includes(nextView))) {
      url.searchParams.set("from", options.from);
      const sourceSection = options.fromSection ?? options.fromMarketSection;
      if (sourceSection) url.searchParams.set("fromSection", sourceSection);
      if (options.fromFlowerId) url.searchParams.set("fromFlower", options.fromFlowerId);
      if (options.fromLotId) url.searchParams.set("fromLot", options.fromLotId);
      if (options.fromListingId) url.searchParams.set("fromListing", options.fromListingId);
      if (options.fromBusinessView) url.searchParams.set("fromBusiness", options.fromBusinessView);
      if ((nextView === "workshop" || nextView === "shop") && options.from === "game" && options.fromGame === "missions") url.searchParams.set("fromGame", "missions");
    }
    if (!isTutorial) url.search = normalizeKqJuryLocation(normalizeKqWarehouseCultureLocation(url.search));
    if (url.search === window.location.search) {
      if (nextView === "hub") setOverviewOpen(showOverview);
      if (residentOverview) {
        if (navigationTimerRef.current !== null) window.clearTimeout(navigationTimerRef.current);
        navigationTimerRef.current = null;
        setPendingView(null);
      }
      return;
    }
    if (navigationTimerRef.current !== null) window.clearTimeout(navigationTimerRef.current);
    navigationTimerRef.current = null;
    setProgressOpen(false);
    setOverviewOpen(showOverview);
    setPendingView(residentOverview ? null : !isTutorial && nextView === "game" ? "workshop" : !isTutorial && nextView === "arena" ? "harvests" : nextView);
    window.dispatchEvent(new Event("game:navigate"));
    window.history.pushState({ ...window.history.state }, "", url.pathname + url.search + url.hash);
    window.dispatchEvent(new Event(LOCATION_EVENT));
    if (!residentOverview) navigationTimerRef.current = window.setTimeout(() => {
      setPendingView(null);
      navigationTimerRef.current = null;
    }, NAVIGATION_FEEDBACK_MS);
    }));
  }, [isTutorial, panelRef]);

  const rememberPreparation = useCallback((next: KqPreparationSelection) => {
    setPreparation(current => current?.heritageCode === next.heritageCode && current.deckCodes.length === next.deckCodes.length
      && current.deckCodes.every((code, index) => code === next.deckCodes[index]) ? current : { deckCodes: [...next.deckCodes], heritageCode: next.heritageCode });
    writeKqPreparationDraft(kqPreparationStorage(), draftOwnerId, next);
  }, [draftOwnerId, setPreparation]);
  const consumePreparation = useCallback(() => {
    setPreparation(null);
    writeKqPreparationDraft(kqPreparationStorage(), draftOwnerId, null);
  }, [draftOwnerId, setPreparation]);
  const openWarehouseFromCulture = (zoneId?: string) => openView("workshop", {
    zoneId, ...(view === "game" && !requestedRunId && preparation ? { from: "game", campaign: requestedCampaign, fromGame: from === "missions" ? "missions" : undefined } : {}),
  });
  const openWarehouseCulture = useCallback((href: string) => {
    const target = new URL(href, window.location.origin);
    if (target.origin !== window.location.origin || target.searchParams.get("view") !== "game") return;
    openView("game", { zoneId: target.searchParams.get("zone") ?? undefined,
      runId: target.searchParams.get("run") ?? undefined, campaign: target.searchParams.get("campaign") === "1",
      chooseVariety: target.searchParams.get("focus") === "variety", focusCare: target.searchParams.get("focus") === "care", focusCycle: target.searchParams.get("focus") === "cycle",
      from: target.searchParams.get("focus") === "care" ? "workshop" : from === "game" ? fromGame : undefined });
  }, [openView, from, fromGame]);

  const openEquipmentCatalog = useCallback((equipmentCode?: string, flowerId?: string, lotId?: string) => {
    if (equipmentCode === "COMPUTER") {
      openView("market", {
        marketSection: "management", businessView: "site",
        computerReturn: view === "market" && (marketSection === "sales" || marketSection === "dashboard") ? marketSection : undefined,
        flowerId: flowerId ?? requestedFlowerId ?? fromFlowerId, lotId: lotId ?? requestedLotId, listingId: requestedListingId, contactId: requestedContactId,
        from: view === "market" ? isPlacardView(from) ? from : undefined : view,
        fromSection: view === "market" ? sourceSection(fromSection) : view === "workshop" && warehouseSection === "processing" ? "processing" : undefined,
        fromFlowerId, fromLotId, fromListingId, fromBusinessView,
      });
      return;
    }
    openView("workshop", {
      catalog: true, equipmentCode, flowerId: flowerId ?? requestedFlowerId ?? fromFlowerId,
      from: view === "workshop" ? isPlacardView(from) ? from : undefined : view,
      fromSection: view === "workshop" ? fromSection === "storage" || fromSection === "accounting" ? fromSection : from === "market" ? shopReturnMarketSection : undefined
        : view === "market" ? marketSection : view === "staff" && staffSection === "accounting" ? "accounting" : view === "harvests" && harvestSection === "storage" ? "storage" : undefined,
      fromFlowerId: view === "workshop" ? fromFlowerId : flowerId ?? requestedFlowerId,
      fromLotId: view === "workshop" ? fromLotId : requestedLotId,
      fromListingId: view === "workshop" ? fromListingId : requestedListingId,
      fromBusinessView: view === "workshop" ? fromBusinessView : view === "market" ? managementView : undefined,
      fromGame: view === "workshop" ? fromGame : undefined,
    });
  }, [openView, view, from, fromSection, shopReturnMarketSection, marketSection, harvestSection, staffSection, fromFlowerId, fromLotId, fromListingId, fromBusinessView, requestedFlowerId, requestedLotId, requestedListingId, requestedContactId, managementView, fromGame, warehouseSection]);
  const openPacks = (section: CardSection = "botte", cardsTab: "packs" | "collection" = "packs") => {
    const fromCulture = view === "game" || (view === "shop" && shopReturnView === "game");
    openView("shop", { shopSection: section, cardsTab, schoolModule, schoolSection, schoolPassage, from: view === "shop" ? shopReturnView : view,
      ...(fromCulture ? { zoneId: requestedZoneId, runId: requestedRunId, campaign: requestedCampaign,
        fromGame: view === "shop" ? fromGame : from === "missions" ? "missions" : undefined } : {}),
      fromSection: view === "shop" ? sourceSection(fromSection) : view === "market" ? marketSection
        : (view === "harvests" && harvestSection === "storage") || (view === "workshop" && warehouseSection === "storage") ? "storage" : undefined,
      fromFlowerId: view === "shop" ? fromFlowerId : requestedFlowerId, fromLotId: view === "shop" ? fromLotId : requestedLotId,
      fromListingId: view === "shop" ? fromListingId : requestedListingId, fromBusinessView: view === "shop" ? fromBusinessView : view === "market" ? managementView : undefined });
  };
  const openCollection = (section: CardSection = "botte") => openPacks(section, "collection");

  useEffect(() => () => {
    if (navigationTimerRef.current !== null) window.clearTimeout(navigationTimerRef.current);
  }, []);

  useEffect(() => {
    if (!legacyStaffTrim) return;
    const url = new URL(window.location.href);
    url.searchParams.set("view", "workshop");
    url.searchParams.set("section", "processing");
    url.searchParams.set("workshop", "trim");
    url.searchParams.delete("staff");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    window.dispatchEvent(new Event(LOCATION_EVENT));
  }, [legacyStaffTrim]);

  useEffect(() => {
    if (!legacyManagement) return;
    const url = new URL(window.location.href);
    url.searchParams.set("view", "market");
    url.searchParams.set("section", "management");
    url.searchParams.delete("pole");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    window.dispatchEvent(new Event(LOCATION_EVENT));
  }, [legacyManagement]);

  useEffect(() => {
    if (!legacySocial) return;
    const url = new URL(window.location.href);
    url.searchParams.set("view", "social");
    url.searchParams.delete("section");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    window.dispatchEvent(new Event(LOCATION_EVENT));
  }, [legacySocial]);

  useEffect(() => {
    if (!legacyEquipmentShop) return;
    const url = new URL(window.location.href);
    url.searchParams.set("view", "workshop");
    for (const key of ["section", "from", "fromSection"]) url.searchParams.delete(key);
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    window.dispatchEvent(new Event(LOCATION_EVENT));
  }, [legacyEquipmentShop]);

  useEffect(() => {
    const closeTransientUi = (event: PopStateEvent) => {
      const target = event.state?.cultureFocus;
      if (target?.search === window.location.search && typeof target.runId === "string"
        && (target.action === "culture" || target.action === "pilotage")) setCultureFocus(target);
      setProgressOpen(false);
      setPendingView(null);
    };
    window.addEventListener("popstate", closeTransientUi);
    return () => window.removeEventListener("popstate", closeTransientUi);
  }, []);

  useEffect(() => {
    const previousScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, []);

  const navigationFeedback = pendingView ? (
    <div
      className={styles.navigationFeedback}
      data-kq-navigation-feedback
      role="status"
      aria-live="polite"
    >
      <span className={styles.statusSign}>
        <KqLoadingContent>Ouverture {PLACARD_VIEW_LABELS[pendingView]}…</KqLoadingContent>
      </span>
    </div>
  ) : null;

  const menuView = room ? BUILDING_VIEWS[room] : view;
  const activeNav: PlacardNavKey = !isTutorial && menuView === "game" ? "workshop" : menuView;
  const menuLocation = isPostHarvestRoom(room) ? POST_HARVEST_ROOMS[room] : menuView === "arena" ? "Jury" : libraryOnly ? "Encyclopédie" : supportOpen ? "Producteurs"
    : collectionOpen ? "Collection" : overviewOpen && view === "hub" && !room ? "Ma partie"
      : !room && menuView === "workshop" ? ({ processing: "L’Atelier", storage: "Le Stockage", drying: "Le Séchoir", irrigation: undefined, equipment: undefined, none: undefined } as const)[warehouseSection ?? "none"] : undefined;
  const unifiedCulture = !isTutorial && view === "game";
  const warehouseView = view === "workshop" || unifiedCulture;
  const lotFlow = !isTutorial && !room && !supportOpen && (view === "harvests" || view === "market");
  const currentTitle =
    view === "hub" ? "Mon quartier" : view === "harvests" ? "Mes récoltes" : view === "workshop" ? (warehouseSection === "processing" ? "L’Atelier" : warehouseSection === "storage" ? "Le Stockage" : warehouseSection === "drying" ? "Le Séchoir" : "L’Entrepôt") : view === "shop" ? collectionOpen ? "Collection" : fromRoom === "shop" ? "Packs" : "Capitainerie" : view === "school" ? (libraryOnly ? "Encyclopédie" : "École") : view === "competition" ? "Arène" : view === "game" ? unifiedCulture ? "L’Entrepôt" : requestedRunId ? "Culture" : "Mes cultures" : view === "market" ? lotFlow ? "Commerce" : "Mon commerce" : view === "social" ? "Mes réseaux" : view === "staff" ? "Équipe" : view === "treasury" ? KQ_BANK_DESK_LABELS[bankDesk] : view === "missions" ? "Mes missions" : "Jury";

  const trimStorageReturn = getKqTrimStorageReturn(params);
  const returnToCulture = (view === "workshop" || view === "shop") && from === "game";
  const returnToPreparation = returnToCulture && !requestedRunId && !!preparation;
  const contextualReturn = (["shop", "school", "workshop", "market", "arena", "harvests", "game"].includes(view) || from === "missions" && ["staff", "social", "treasury"].includes(view)) && isPlacardView(from) && from !== view ? from : null;
  const returnToSchoolHome = view === "school" && schoolSection !== "home" && !contextualReturn;
  const fromCultureDirectory = view === "workshop" && from === "game" && fromSection === "active";
  const returnToCultures = fromCultureDirectory || (view === "game" && !!requestedRunId && (cultureSection === "active" || !contextualReturn && !fromRoom));
  const returnSection = params.get("computerReturn");
  const computerReturn = view === "market" && marketSection === "management" && (returnSection === "sales" || returnSection === "dashboard") ? returnSection : undefined;
  const returnView: PlacardView = computerReturn ? "market" : trimStorageReturn ? "workshop" : returnToPreparation || returnToCultures ? "game" : contextualReturn ?? (returnToSchoolHome ? "school" : view === "game" ? "workshop" : view === "arena" ? "harvests"
      : view === "shop" ? shopReturnView : "hub");
  const returnLabel = computerReturn ? { label: computerReturn === "sales" ? "Retour à la vente" : "Retour aux annonces", accessibleLabel: computerReturn === "sales" ? "Retour à la vente" : "Retour aux annonces" } : trimStorageReturn ? { label: "Stockage", accessibleLabel: "Revenir au lot dans le Stockage" } : returnToCultures ? { label: "Mes cultures", accessibleLabel: "Revenir aux cultures en cours" } : returnToPreparation ? { label: "Préparation", accessibleLabel: "Revenir à ma préparation" }
    : returnToSchoolHome ? { label: "La salle", accessibleLabel: "Revenir à l’École" } : PLACARD_RETURN_LABELS[returnView];
  const returnToParent = () => {
    if (computerReturn) {
      openView("market", { ...marketContext, marketSection: computerReturn });
    } else if (trimStorageReturn) openView("workshop", { warehouseSection: "storage", flowerId: trimStorageReturn.flowerId });
    else if (returnToCultures) {
      setCultureFocus(requestedRunId ? { runId: requestedRunId, action: fromCultureDirectory ? "pilotage" : "culture" } : undefined);
      openView("game", { cultureSection: "active", from: fromCultureDirectory ? fromGame : contextualReturn ?? undefined });
    } else if (fromRoom) openWorldHref(buildingRoomHref(fromRoom));
    else if (returnToSchoolHome) openView("school");
    else if (view === "game" && !contextualReturn) openView("workshop", { zoneId: requestedZoneId });
    else openView(returnView, returnToCulture ? { zoneId: requestedZoneId, runId: requestedRunId, campaign: requestedCampaign, cultureSection: returnToPreparation ? "prepare" : undefined, from: fromGame }
      : returnView === "market" ? { marketSection: shopReturnMarketSection, businessView: fromBusinessView, flowerId: fromFlowerId, lotId: fromLotId, listingId: fromListingId }
        : returnView === "harvests" ? { flowerId: fromFlowerId ?? requestedFlowerId, harvestSection: fromSection === "storage" ? "storage" : undefined }
          : returnView === "workshop" ? { flowerId: fromFlowerId, zoneId: view === "game" && params.get("focus") === "care" ? requestedZoneId : undefined, warehouseSection: fromSection === "storage" ? "storage" : fromSection === "processing" ? "processing" : undefined }
            : returnView === "staff" && fromSection === "accounting" ? { staffSection: "accounting" }
              : returnView === "staff" && view === "workshop" && requestedEmployeeId ? { staffSection: "team", employeeId: requestedEmployeeId }
            : returnView === "missions" ? { missionTrack }
            : returnView === "arena" ? { flowerId: fromFlowerId ?? requestedFlowerId }
              : returnView === "school" ? { schoolModule, schoolSection, schoolPassage }
                : returnView === "shop" ? { cardsTab: "collection", shopSection: "buddies", buddyCode } : {});
  };

  const navigate = (key: PlacardNavKey) => {
    if (key === "collection") openCollection();
    else if (key === "shop") { if (isTutorial) openPacks(); else openWorldHref(buildingRoomHref("shop")); }
    else if (key === "treasury") openWorldHref(buildingRoomHref("bank"));
    else openView(key);
  };

  const guideNavigate = (destination: FarmGuideDestination & { flowerId?: string }) => {
    if (destination.view === "hub") { openView("hub", {}, true); return; }
    if (destination.href) {
      const target = new URL(destination.href, window.location.origin);
      if (target.origin === window.location.origin && target.pathname === "/arene/placard") openWorldHref(target.href);
      else navigateWithDraftGuard(() => window.location.assign(destination.href!));
      return;
    }
    if (["notebook", "profile", "ranking"].includes(destination.view)) return;
    if (destination.view === "collection") { openCollection("buddies"); return; }
    openView(destination.view as PlacardView, {
      ...(destination.view === "workshop" && destination.section === "equipment" && !isTutorial ? { focusBed: true } : {}),
      ...(destination.view === "school" ? { schoolSection: destination.section as SchoolSection | undefined } : {}),
      ...(destination.flowerId ? { flowerId: destination.flowerId } : {}),
      ...(destination.view === "market" ? { marketSection: sourceSection(destination.section ?? null) as KqMarketSection | undefined } : {}),
      ...(destination.view === "harvests" ? { harvestSection: "storage" as const } : {}),
      ...(destination.view === "workshop" && (destination.section === "processing" || destination.section === "drying" || destination.section === "storage") ? { warehouseSection: destination.section } : {}),
      ...(destination.view === "treasury" && isKqBankDesk(destination.section) ? { bankDesk: destination.section } : {}),
      ...(destination.view === "staff" && destination.section === "accounting" ? { staffSection: "accounting" as const } : {}),
    });
  };

  const marketContext: PlacardNavigationOptions = {
    marketSection, computerReturn, businessView: managementView, flowerId: requestedFlowerId, lotId: requestedLotId, listingId: requestedListingId, contactId: requestedContactId,
    from: isPlacardView(from) ? from : undefined, fromSection: sourceSection(fromSection),
    fromFlowerId, fromLotId, fromListingId, fromBusinessView,
  };

  // A local Tour opening must start at its introduction even when the URL
  // and resident panel are unchanged. Other overview/Back scroll semantics
  // remain untouched.
  useLayoutEffect(() => {
    if (dailyTourScrollReset.current && view === "hub" && overviewOpen && !room && !supportOpen && panelRef.current) {
      dailyTourScrollReset.current = false;
      panelRef.current.scrollTop = 0;
    }
  }, [view, overviewOpen, room, supportOpen, panelRef]);

  useEffect(() => {
    if (supportOpen) {
      headingRef.current?.focus({ preventScroll: true });
      return;
    }
    if (view === "competition") {
      panelRef.current?.querySelector<HTMLElement>('[data-placard-stage="competition"]')?.focus({ preventScroll: true });
      return;
    }
    if (view === "hub") {
      if (!overviewOpen) return;
      // The return button unmounts; resume before the recommendation, even while it loads.
      surfaceRef.current?.querySelector<HTMLElement>('[data-placard-lobby][tabindex="-1"]')?.focus({ preventScroll: true });
    } else if (!(requestedFlowerId && (view === "harvests" || (view === "workshop" && warehouseSection === "storage")))) {
      // The unified warehouse owns its heading. Keep the activity focusable while it loads.
      const target = warehouseView && !isTutorial
        ? panelRef.current?.querySelector<HTMLElement>("[data-warehouse-v4] [data-kq-chapter] h1")
          ?? panelRef.current?.querySelector<HTMLElement>('[data-placard-stage="workshop"]')
        : headingRef.current;
      target?.focus({ preventScroll: true });
    }
  }, [view, bankDesk, harvestSection, requestedFlowerId, warehouseSection, warehouseView, isTutorial, surfaceRef, overviewOpen, supportOpen, panelRef]);

  const panelOpen = !!room || view !== "hub" || overviewOpen || supportOpen;
  const openWorldHref = useCallback((href: string) => {
    const target = new URL(href, window.location.origin);
    if (target.origin !== window.location.origin || target.pathname !== "/arene/placard") return;
    navigateWithDraftGuard(() => navigateAfterOverlays(() => {
      target.searchParams.set("world", "3d");
      target.search = normalizeKqVillageLocation(target.search);
      if (!isTutorial) target.search = normalizeKqJuryLocation(normalizeKqWarehouseCultureLocation(target.search));
      if (target.pathname === window.location.pathname && target.search === window.location.search && target.hash === window.location.hash) return;
      setOverviewOpen(false);
      window.dispatchEvent(new Event("game:navigate"));
      window.history.pushState({ ...window.history.state }, "", target.pathname + target.search + target.hash);
      window.dispatchEvent(new Event(LOCATION_EVENT));
    }));
  }, [isTutorial]);
  const openSupport = () => {
    if (isTutorial) return;
    const url = new URL(quarterReturnHref, window.location.origin);
    url.searchParams.set("support", "1");
    openWorldHref(url.href);
  };
  const closeWorldActivity = () => {
    if (supportOpen) openWorldHref(quarterReturnHref);
    else if (view === "treasury") openWorldHref(buildingRoomHref("bank"));
    else if (view !== "hub" || room) openView("hub");
    else navigateWithDraftGuard(() => setOverviewOpen(false));
  };
  const guide = <KqFarmGuide key={`${draftOwnerId ?? "guest"}:${isTutorial ? "essai" : "partie"}`} ownerId={draftOwnerId} practiceOnly={isTutorial} initialOpen={initialGuideOpen || guidedVisit}
    destination={{ view: collectionOpen ? "collection" : view, section: view === "school" ? schoolSection : view === "workshop" ? warehouseSection : view === "market" ? marketSection : view === "competition" && params.get("guide") === "loic-dice" ? "loic-dice" : view === "shop" && params.get("guide") === "first-packs" ? "first-packs" : guideSection, pole: view === "treasury" ? "bank" : undefined }}
    onNavigate={guideNavigate} onActiveChange={updateGuideActive} />;
  const showTourReturn = !panelOpen && guideShown === false && !isTutorial && !!draftOwnerId && !!tourReturn && tourReturn.at > seenAt;
  const openDailyTour = useCallback(() => openView("hub", {}, true, true), [openView]);
  const autoOpenDailyTour = useCallback(() => {
    // Check the live URL, not a possibly stale render, before an unsolicited
    // opening. Manual navigation always retains precedence.
    if (!isKqResidentOverviewNavigation(window.location.search, "hub", true) || navigationTimerRef.current !== null
      || hasOverlayHistory() || document.querySelector("[data-activity-open=true], dialog[open]")) return false;
    openDailyTour();
    return true;
  }, [openDailyTour]);
  const closeDailyTour = () => { dismissResume(); closeWorldActivity(); };
  const openDailyAction = (action: DailyTourAction) => {
    dismissResume();
    if (action.kind === "culture") openView("game", { runId: action.culture.runId, zoneId: action.culture.zoneId, focusCycle: true });
    else if (action.kind === "lot") {
      if (action.exposed || action.matured) openView("harvests", { harvestSection: "storage", flowerId: action.flowerId });
      else openView("market", { marketSection: "sales" });
    }
    else if(action.result) navigateWithDraftGuard(()=>navigateAfterOverlays(()=>window.location.assign(arenaResultHref(action.result!.day))));
    else openView("competition");
  };
  const buildingLesson = supportOpen ? null : tutorialForLocation({ view: warehouseView ? "workshop" : view, room, warehouse: warehouseSection, school: schoolSection, harvest: harvestSection });
  function renderWarehouseCulture(selection: { zoneId?: string; runId?: string; focusCare?: boolean; focusVariety?: boolean }, controls: { close: () => void; openCare?: () => void; openHealth?: () => void; healthInBed?: boolean; openEquipment?: () => void; onBusyChange?: (busy: boolean) => void }) {
    const { zoneId, runId } = selection;
    return <KanabQuestDicePrototype viewMode="game" apiScope="player" showWarehouseNavigation={false}
      inWarehouseZone={!!zoneId} onZoneActionBusy={controls.onBusyChange} onOpenZoneHealth={controls.openHealth} healthInBed={controls.healthInBed}
      initialZoneId={zoneId} initialRunId={runId} initialCampaign={unifiedCulture ? requestedCampaign : !runId}
      chooseVariety={selection.focusVariety || unifiedCulture && chooseVariety} focusCare={selection.focusCare || unifiedCulture && params.get("focus") === "care"} focusCycle={unifiedCulture && params.get("focus") === "cycle"}
      cultureSection={!runId && unifiedCulture ? cultureSection : undefined}
      initialPreparation={!runId ? preparation ?? undefined : undefined} onPreparationChange={!runId ? rememberPreparation : undefined}
      onPreparationConsumed={consumePreparation}
      onOpenRun={next => openView("game", { ...next, cultureSection: next.runId ? "active" : "prepare", from: contextualReturn ?? undefined })}
      onCultureSection={section => section === "active" ? controls.close() : openView("game", { campaign: true, cultureSection: "prepare", from: contextualReturn ?? undefined })}
      onOpenWarehouse={!runId && controls.openEquipment ? controls.openEquipment : controls.close} onOpenBuddiePacks={() => openView("shop", { shopSection: "buddies", from: "game", zoneId, runId, campaign: true })}
      onOpenPilotage={controls.openCare ?? (next => openView("workshop", { ...next, warehouseSection: "irrigation", from: "game", fromSection: "active" }))}
      onOpenCultureStation={(station, targetZone) => {
        if (station === "irrigation" && controls.openCare) return controls.openCare();
        if (station === "equipment" && controls.openEquipment) return controls.openEquipment();
        openView("workshop", { zoneId: targetZone ?? zoneId, runId, from: "game",
          warehouseSection: station === "irrigation" ? "irrigation" : station === "postHarvest" ? "drying" : undefined, catalog: station === "equipment" });
      }}
      onOpenMissionDestination={(destination, code) => {
        const target = code ? getKqMissionTarget(code, isTutorial) : { view: destination };
        if (target.view === "collection") openCollection("buddies");
        else openView(target.view, { ...target.options, from: "game" });
      }}
      onOpenStorage={flowerId => openView("workshop", { warehouseSection: "storage", flowerId, zoneId, runId, from: "game", fromFlowerId: flowerId })}
      onOpenDrying={flowerId => openView("workshop", { warehouseSection: "drying", flowerId, zoneId, runId, from: "game", fromFlowerId: flowerId })}
      onOpenTrim={flowerId => openView("workshop", { warehouseSection: "processing", flowerId, zoneId, runId, from: "game", fromFlowerId: flowerId })}
      onOpenArena={() => openView("arena")} onOpenMarket={flowerId => openView("market", { flowerId, marketSection: flowerId ? "sales" : undefined })}
      onOpenGame={() => openView("game", { zoneId, runId })} />;
  }

  const content = <>
      {navigationFeedback}
      <section ref={panelRef} data-lot-flow={lotFlow || undefined} className={`${styles.content} ${styles.worldPanel} ${mobile.scrollPanel}`} id="placard-content" hidden={!panelOpen} data-village-activity-panel={panelOpen || undefined} data-producer-support-panel={supportOpen || undefined} data-warehouse-activity-panel={warehouseView && !room && !supportOpen || undefined}>
        {buildingLesson && guideShown === false && panelOpen && <KqBuildingTutorial key={`building-guide:${buildingLesson}`} lesson={buildingLesson} ownerId={draftOwnerId} startCollapsed room={!!room} reopenHost={room ? null : warehouseView ? roomGuideTools : headingHelp} onNavigate={openWorldHref} />}
        {supportOpen ? <>
          <header className={`${styles.sectionHeader} ${mobile.flowHeader}`}>
            <h1 ref={headingRef} tabIndex={-1}>Soutenir les producteurs</h1>
          </header>
          <div className={styles.viewStage} data-placard-stage="support"><KqFinancialSupport gameReturnHref={supportPaymentReturnHref} /></div>
        </> : room ? <BuildingRoom key={room} id={room} onNavigate={openWorldHref} /> : <>
        {view === "hub" ? <h1 ref={headingRef} tabIndex={-1} className="sr-only">Ma partie</h1>
          : warehouseView ? (isTutorial && <h1 className="sr-only" ref={headingRef} tabIndex={-1}>{currentTitle}</h1>) : view === "competition" ? null : <header className={`${styles.sectionHeader} ${mobile.flowHeader}`} data-kq-section-header>
          {view === "treasury" && returnView !== "missions" ? <a className={styles.roomLink} href={buildingRoomHref("bank")}><KqCut kind="back" />Retour à la banque</a>
            : fromRoom === "bank" && view === "staff" ? <a className={styles.roomLink} href={buildingRoomHref("bank")}><KqCut kind="back" />Retour à la banque</a>
            : fromRoom === "shop" && view === "shop" ? <a className={styles.roomLink} href={buildingRoomHref("shop")} aria-label="Retour à la Capitainerie"><KqCut kind="back" />Retour</a>
            : fromRoom && !returnToCultures && !computerReturn ? <a className={styles.roomLink} href={buildingRoomHref(fromRoom)} aria-label={lotFlow ? "Retour au bâtiment" : "Entrer dans le bâtiment"}><KqCut kind="back" />{lotFlow ? "Retour" : "Entrer"}</a>
            : returnView === "hub" && !isTutorial && !lotFlow ? null : <button type="button" data-placard-back={returnView} data-school-home-return={returnToSchoolHome || undefined} aria-label={returnLabel.accessibleLabel} onClick={returnToParent}><KqCut kind="back" />{returnLabel.label}</button>}
          <h1 ref={headingRef} tabIndex={-1}>{currentTitle}</h1>
          {!lotFlow && view !== "treasury" && activityRoom && activityRoom !== fromRoom && !computerReturn && <a className={styles.roomLink} href={buildingRoomHref(activityRoom)}>Entrer</a>}
          <span ref={setHeadingHelp} className={styles.headingHelp} />
        </header>}
        {view === "hub" ? <ArenaJourneyEntry /> : null}
        <div className={styles.viewStage} tabIndex={view === "competition" || (warehouseView && !isTutorial) ? -1 : undefined} key={warehouseView ? "workshop" : view} data-placard-stage={warehouseView ? "workshop" : view}>
        {view === "hub" ? (
          <KqPlacardLobby onWorldLife={setWorldLife} onOpen={openView} workAvailability={workAvailability} objectiveHost={!panelOpen && guideShown === false && !resumeDismissed && !showTourReturn ? objectiveHost : null} onFollowObjective={dismissResume} visitOwnerId={panelOpen ? draftOwnerId : undefined}
            dailyOwnerId={!isTutorial && !room && !supportOpen ? draftOwnerId : undefined} dailyArena={arenaDaily.daily} dailyClosure={arenaDaily.latestClosure} dailyResultsStatus={arenaDaily.resultsStatus} onRetryResults={arenaDaily.retry} onPlayArena={()=>openView("competition")} gameGeneration={gameGeneration}
            dailyAutoHost={!panelOpen && !pendingView && guideShown === false && !showTourReturn && !isTutorial && draftOwnerId ? objectiveHost : null}
            onOpenTour={openDailyTour} onAutoOpenTour={autoOpenDailyTour} onCloseTour={closeDailyTour} onDailyAction={openDailyAction}
            onPersonalMission={track => openView("missions", {missionTrack:track})} onPersonalArena={complete => openView("competition", {competitionSection:complete ? "duels" : undefined})}
            teamPanel={panelOpen ? <KqQuarterTeamAccess onAvailabilityChange={setWorkAvailability} /> : undefined}>
            <KqPinnedMission onChoose={missionTrack => openView("missions", { missionTrack })} onContinue={code => { const target = getKqMissionTarget(code, isTutorial); if (target.view === "collection") { openCollection("buddies"); return; } openView(target.view, target.options); }} />
            {panelOpen && draftOwnerId && <KqVillageProgression owner={draftOwnerId} onDuel={() => openView("competition")} onShop={openEquipmentCatalog} />}
          </KqPlacardLobby>
        ) : view === "harvests" ? (
          <KqHarvests embedded section={harvestSection} initialFilter={harvestFilter} onFilterChange={updateHarvestFilter} draftOwnerId={draftOwnerId} initialFlowerId={requestedFlowerId} onOpenCulture={openWarehouseCulture} onSectionChange={(section, flowerId) => openView("harvests", { harvestSection: section === "storage" ? "storage" : undefined, flowerId,
            from: isPlacardView(from) ? from : undefined, fromSection: sourceSection(fromSection), fromFlowerId, fromLotId, fromListingId, fromBusinessView })}
            onOpenArena={flowerId => openView("arena", { flowerId, from: "harvests", fromSection: harvestSection === "storage" ? "storage" : undefined, fromFlowerId: flowerId })}
            onOpenMarket={(flowerId, marketSection = "sales") => openView("market", { flowerId, marketSection, from: "harvests", fromSection: harvestSection === "storage" ? "storage" : undefined, fromFlowerId: flowerId })}
            onOpenDrying={flowerId => openView("workshop", { warehouseSection: "drying", flowerId, from: "harvests", fromSection: harvestSection === "storage" ? "storage" : undefined, fromFlowerId: flowerId })}
            onOpenWarehouse={flowerId => openView("workshop", { warehouseSection: "storage", configureStorage: true, flowerId, from: "harvests", fromSection: harvestSection === "storage" ? "storage" : undefined, fromFlowerId: flowerId })} onOpenGame={() => openView("game")} />
        ) : view === "shop" ? (
          <>
          {isTutorial && <nav className={styles.cardsTabs} data-kq-palette="choices" aria-label="Capitainerie">
            <button type="button" data-cards-tab="packs" aria-current={!collectionOpen ? "page" : undefined} onClick={() => openPacks(shopSection)}>Packs</button>
            <button type="button" data-cards-tab="collection" aria-current={collectionOpen ? "page" : undefined} onClick={() => openCollection(shopSection)}>Mes cartes</button>
          </nav>}
          {collectionOpen ? <KqBotteCollection key={buddyCode ?? "album"} embedded initialSection={shopSection} initialBuddyCode={buddyCode}
            onClose={returnToParent} onOpenShop={openPacks} onSectionChange={openCollection}
            onCloseBuddy={from === "school" ? returnToParent : undefined}
            onLearnWithBuddy={(code, moduleId, passageId) => openView("school", { schoolSection: "learn", schoolModule: moduleId, schoolPassage: passageId, buddyCode: code, from: "shop" })} /> : <KqSupportBoosterShop
            autoOpen embedded autoClaimWelcome={allowShopWelcome}
            initialSection={shopSection} onSectionChange={section => openPacks(section)} onOpenCollection={openCollection}
            onExit={returnToParent}
          />}
          </>
        ) : view === "competition" ? (
          <KqCompetition key={params.get("guide") === "loic-dice" ? "loic-dice" : guideSection ?? "play"} initialTutorial={params.get("guide") === "loic-dice"} tutorialOwnerId={draftOwnerId} daily={arenaDaily.daily} home={arenaDaily.home} boardStatus={arenaDaily.resultsStatus} onRetryDaily={arenaDaily.retry} onReturn={isTutorial ? undefined : closeWorldActivity} onTutorialPracticeComplete={attemptId => {
            if (!draftOwnerId || !attemptId) return;
            try { window.localStorage.setItem(`kq:loic:dice:proof:v1:${encodeURIComponent(draftOwnerId)}`, attemptId); } catch { /* The game result remains available. */ }
          }} initialTab={guideSection === "duels" ? "duels" : "play"} />
        ) : view === "school" ? (
          <KqSchool libraryOnly={libraryOnly} initialSection={schoolSection} initialModuleId={schoolModule} initialPassageId={schoolPassage} hasHallReturn={returnToSchoolHome && !fromRoom}
            onSectionChange={(section, moduleId, passageId?: string) => openView("school", { schoolSection: section, schoolModule: moduleId, schoolPassage: passageId, buddyCode, from: libraryOnly ? "hub" : from === "shop" ? "shop" : undefined })}
            onOpenBuddy={(code, moduleId, passageId?: string) => openView("shop", { cardsTab: "collection", shopSection: "buddies", buddyCode: code, schoolModule: moduleId, schoolSection, schoolPassage: passageId ?? schoolPassage, from: "school" })}
            onExit={() => navigateWithDraftGuard(() => navigateAfterOverlays(() => router.push("/arene")))} />
        ) : warehouseView ? (
          <KqWarehouseEntry key={`${unifiedCulture ? [requestedRunId, requestedCampaign, cultureSection, params.get("focus")].join(":") : params.get("focus") === "bed" ? "bed" : "plan"}:${warehouseSection}:${requestedWorkshopTab}:${requestedEmployeeId ?? ""}:${requestedZoneId ?? ""}:${requestedFlowerId ?? ""}:${autoOpenEquipmentCatalog}:${autoOpenStorageEquipment}:${requestedEquipmentCode ?? ""}`} embedded workspaceNavigation roomEquipmentTrial={!isTutorial} draftOwnerId={draftOwnerId} initialCareOverview={fromCultureDirectory} initialCultureOpen={unifiedCulture && (!!requestedZoneId || !!requestedRunId || requestedCampaign || chooseVariety || cultureSection === "prepare")}
            initialFreeBed={!isTutorial && params.get("focus") === "bed"}
            initialCultureRunId={unifiedCulture ? requestedRunId : undefined} initialCultureCare={unifiedCulture && params.get("focus") === "care"} onCloseCulture={() => openView("workshop", { from: contextualReturn === "workshop" ? undefined : contextualReturn ?? undefined })}
            renderZoneCulture={isTutorial ? undefined : renderWarehouseCulture} initialZoneId={requestedZoneId} initialFlowerId={requestedFlowerId} capacityForDryingLot={params.get("capacityFor") ?? undefined} initialShopOpen={autoOpenEquipmentCatalog} initialStorageEquipmentOpen={autoOpenStorageEquipment} initialEquipmentCode={requestedEquipmentCode} initialSection={warehouseSection} initialWorkshopTab={requestedWorkshopTab} initialEmployeeId={requestedEmployeeId} onClose={returnToParent} onOpenShop={openEquipmentCatalog} onOpenCulture={openWarehouseCulture}
            onReturnToVillage={isTutorial ? closeWorldActivity : undefined}
            onOpenPostHarvest={(kind, flowerId, equipmentCode, capacityForDryingLot) => openView("workshop", {
              warehouseSection: kind, flowerId, equipmentCode, capacityForDryingLot, catalog: equipmentCode ? true : undefined,
              ...(from === "harvests" ? { from, fromSection: sourceSection(fromSection), fromFlowerId: flowerId ?? capacityForDryingLot ?? fromFlowerId } : {}),
            })}
            onGuideTools={setRoomGuideTools}
            onOpenWarehouse={() => openView("workshop", { warehouseSection: "equipment" })}
            contextNavigation={fromRoom ? <a href={buildingRoomHref(fromRoom)} aria-label={isPostHarvestRoom(fromRoom) ? `Retour · ${POST_HARVEST_ROOMS[fromRoom]}` : "Entrer dans le bâtiment"}>{isPostHarvestRoom(fromRoom) ? "Retour à la salle" : "Entrer"}</a>
                : returnView !== "hub" && returnView !== "workshop" && !unifiedCulture ? <button type="button" data-placard-back={returnView} aria-label={returnLabel.accessibleLabel} onClick={returnToParent}><KqCut kind="back" size={15} />{returnLabel.label}</button> : null}
            onOpenMarket={(flowerId, marketSection = "sales") => openView("market", { marketSection, flowerId, from: "workshop", fromFlowerId: flowerId, fromSection: warehouseSection === "storage" ? "storage" : warehouseSection === "processing" ? "processing" : undefined })}
            onOpenHarvests={flowerId => trimStorageReturn?.flowerId === flowerId ? returnToParent() : openView("harvests", { harvestSection: flowerId && warehouseSection === "processing" ? undefined : "storage", flowerId })} onOpenStaff={() => openView("staff")} />
        ) : view === "missions" ? (
          <>
            <KqMissionCenter embedded key={missionTrack ?? missionSection} initialTrack={missionTrack ?? "all"} focusInitialTrack={!!missionTrack} initialSection={missionSection} onOpen={(next, code) => { const target = code ? getKqMissionTarget(code, isTutorial) : { view: next }; const track = code ? KQ_MISSION_DEFINITIONS.find(item => item.code === code)?.track : missionTrack; if (target.view === "collection") { openView("shop", { shopSection: "buddies", cardsTab: "collection", from: "missions", missionTrack: track }); return; } openView(target.view, { ...target.options, from: "missions", missionTrack: track }); }} />
            <details className={styles.progress} open={progressOpen} onToggle={event => setProgressOpen(event.currentTarget.open)}>
              <summary>Mes objectifs d’atelier <span>Investissements, filières et réputation</span></summary>
              {progressOpen ? <KqPlacardHud mode="progression" onOpenShop={openEquipmentCatalog} onOpenGame={() => openView("game")} onOpenStorage={() => openView("workshop", { warehouseSection: "storage" })} onOpenArena={() => openView("arena")} onOpenMarket={() => openView("market")} /> : null}
            </details>
          </>
        ) : view === "treasury" ? (
          <KqTreasuryBank desk={bankDesk} onOpenCulture={() => openView("game", { from: "treasury" })} />
        ) : view === "staff" ? (
          <KqStaffDesk embedded key={requestedEmployeeId ?? "staff"} initialTab={staffSection} initialEmployeeId={staffSection === "team" ? requestedEmployeeId : undefined} onAccountingChange={open => openView("staff", { staffSection: open ? "accounting" : undefined, from: contextualReturn === "missions" ? "missions" : undefined, missionTrack })} onOpenShop={openEquipmentCatalog} onOpenTrim={employeeId => openView("workshop", { warehouseSection: "processing", employeeId, from: "staff" })} />
        ) : view === "market" ? (
          <KqMarketDesk embedded onOpenContact={contactId => openView("market", { ...marketContext, marketSection: "sales", contactId, lotId: undefined, flowerId: undefined })} section={marketSection} managementView={managementView} initialFlowerId={requestedFlowerId} initialLotId={requestedLotId} initialListingId={requestedListingId} initialContactId={requestedContactId} initialTourId={requestedTourId}
            onSectionChange={(next, listingId, businessView) => openView("market", { ...marketContext, marketSection: next,
              listingId: next === "dashboard" ? listingId : requestedListingId, businessView: businessView ?? managementView })}
            onManagementViewChange={businessView => openView("market", { ...marketContext, marketSection: "management", businessView })}
            onLotSelectionChange={(lotId, flowerId) => openView("market", { ...marketContext, marketSection: "sales", lotId, flowerId })}
            onOpenShop={openEquipmentCatalog} onOpenTreasury={() => openView("staff", { staffSection: "accounting" })}
            onOpenStorage={(flowerId, lotId) => openView("harvests", { harvestSection: "storage", flowerId: flowerId ?? requestedFlowerId,
              from: "market", fromSection: marketSection, fromBusinessView: managementView,
              fromFlowerId: flowerId ?? requestedFlowerId, fromLotId: lotId ?? requestedLotId, fromListingId: requestedListingId })}
            onOpenCulture={() => openView("game")} />
        ) : view === "social" ? (
          <div className={styles.socialPage}><KqSocialNetworks /></div>
        ) : (
          <>{view === "arena" && !isTutorial && !draftOwnerId && <KqRank />}
          <KanabQuestDicePrototype key={view} apiScope="player" viewMode={view === "arena" ? "arena" : "game"} showWarehouseNavigation={false} initialFlowerId={requestedFlowerId}
            onOpenMissionDestination={(destination, code) => { const target = code ? getKqMissionTarget(code, isTutorial) : { view: destination }; if (target.view === "collection") { openCollection("buddies"); return; } openView(target.view, { ...target.options, from: view }); }}
            initialZoneId={requestedZoneId} initialRunId={requestedRunId} initialCampaign={requestedCampaign} chooseVariety={chooseVariety} focusCare={params.get("focus") === "care"} focusCycle={params.get("focus") === "cycle"}
            cultureSection={cultureSection} focusedRunId={cultureFocus?.runId} focusedAction={cultureFocus?.action}
            onCultureSection={section => {
              setCultureFocus(undefined);
              openView("game", { cultureSection: section, from: contextualReturn ?? undefined });
            }}
            initialPreparation={view === "game" && !requestedRunId ? preparation ?? undefined : undefined}
            onPreparationChange={view === "game" && !requestedRunId ? rememberPreparation : undefined}
            onPreparationConsumed={view === "game" ? consumePreparation : undefined}
            onOpenBuddiePacks={() => openPacks("buddies")}
            onOpenRun={selection => {
              rememberCultureFocus(selection.runId, "culture");
              openView("game", { ...selection, cultureSection: selection.runId ? "active" : "prepare", from: view === "game" ? contextualReturn ?? undefined : undefined });
            }} onOpenWarehouse={openWarehouseFromCulture}
            onOpenPilotage={selection => {
              rememberCultureFocus(selection.runId, "pilotage");
              openView("workshop", { ...selection, warehouseSection: "irrigation", from: "game", fromSection: "active",
                fromGame: from === "missions" ? "missions" : undefined });
            }}
            onOpenCultureStation={(station, zoneId) => openView("workshop", { zoneId, runId: requestedRunId, from: "game",
              warehouseSection: station === "irrigation" ? "irrigation" : station === "postHarvest" ? "drying" : undefined, catalog: station === "equipment" })}
            onOpenStorage={flowerId => openView("workshop", { warehouseSection: "storage", flowerId, from: view, fromFlowerId: flowerId })}
            onOpenDrying={flowerId => openView("workshop", { warehouseSection: "drying", flowerId, from: "game", fromFlowerId: flowerId })}
            onOpenTrim={flowerId => openView("workshop", { warehouseSection: "processing", flowerId, from: view, fromFlowerId: flowerId })}
            onOpenArena={() => openView("arena")} onOpenMarket={flowerId => openView("market", { flowerId, marketSection: flowerId ? "sales" : undefined, from: view === "arena" ? "arena" : "harvests", fromFlowerId: flowerId })} onOpenGame={() => openView("game", { zoneId: requestedZoneId, runId: requestedRunId, from: view === "game" ? contextualReturn ?? undefined : undefined })} /></>
        )}
        </div>
        </>}
      </section>
  </>;
  return (
    <KqEstranArt>
    <KqPlayerWorkAvailabilityContext.Provider value={actionWorkAvailability}>
    <div ref={surfaceRef} className={`${retro.gameSurface} ${styles.worldShell} ${mobile.scope}`} data-placard-view={warehouseView ? "workshop" : view} data-placard-world="3d" data-kq-skin="estran" onClickCapture={event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
      if (!link || link.getAttribute("href")?.startsWith("#") || link.hasAttribute("download") || link.target && link.target !== "_self") return;
      if (link.closest("[data-playable-lesson], [data-releve-native-culture], [data-releve-production], [data-arena-journey-ui]")) return;
      // The reader saves the selected entry and scroll position in its own click handler.
      if (link.matches("[data-reference-entry], [data-reference-read], [data-reference-topic]") || link.closest("[data-cannabis-article]")) return;
      const target = new URL(link.href, window.location.href);
      if (target.origin !== window.location.origin || target.pathname !== "/arene/placard") return;
      if (link.closest("[data-world-objective]")) dismissResume();
      event.preventDefault(); event.stopPropagation(); openWorldHref(link.href);
    }}>
      <a className={styles.skipLink} href="#placard-content" onClick={!panelOpen ? () => setOverviewOpen(true) : undefined}>Aller à l’activité</a>
      {guide}
      <VillageWorld worldLife={!isTutorial && view === "hub" && !room && !supportOpen && draftOwnerId && worldLife?.scope === JSON.stringify([draftOwnerId, gameGeneration ?? "initial"]) ? worldLife : null} unifiedWarehouse={!isTutorial} arenaDaily={!isTutorial && draftOwnerId ? arenaDaily.daily : undefined} activeNav={activeNav} locationLabel={menuLocation}
        onNavigate={key => { if (key !== "hub" || view !== "hub" || room) navigate(key); else if (supportOpen) closeWorldActivity(); else setOverviewOpen(false); }}
        onNavigateHref={openWorldHref} onOpenSupport={openSupport} supportOpen={supportOpen} restoreSupportView={params.get("supportReturn") === "1"}
        competitionControl={!isTutorial && draftOwnerId ? <KqRank shortLabel className={retro.sectionSign} onDuel={() => openView("competition")} onCompetition={() => openView("competition", { competitionSection: "duels" })} /> : null}
        lotFlow={lotFlow} activityOpen={panelOpen} showActivityReturn={view === "competition" || !computerReturn && (!!room || view === "hub" || !warehouseView && (returnView !== "hub" || !!fromRoom))} onOpenOverview={() => openView("hub", {}, true)} onCloseActivity={closeWorldActivity} onObjectiveHost={setObjectiveHost}>
        {content}
        {view === "hub" && !panelOpen ? <KqQuarterTeamAccess onAvailabilityChange={setWorkAvailability} onTourSnapshot={setTourSnapshot} /> : null}
        {showTourReturn && tourReturn && objectiveHost ? <KqTourReturn entry={tourReturn} host={objectiveHost}
          onDismiss={() => { markSeen(tourReturn.at); dismissResume(); window.requestAnimationFrame(() => surfaceRef.current?.querySelector<HTMLButtonElement>("[data-village-objective-trigger]")?.focus()); }}
          onOpen={() => { markSeen(tourReturn.at); dismissResume(); openView("market", { marketSection: "prospecting", tourId: tourReturn.id }); }} /> : null}
      </VillageWorld>
    </div>
    </KqPlayerWorkAvailabilityContext.Provider>
    </KqEstranArt>
  );
}
