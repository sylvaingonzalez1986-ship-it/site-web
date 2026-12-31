"use client";

import { KqLoadingContent } from "./KqGameLoading";
import { getKqRoomEquipmentOffer, projectKqRoomEquipment, validateKqRoomEquipment } from "@/lib/kq-warehouse-room-equipment";
import { kqWarehouseShopPlacement } from "@/lib/kq-warehouse-shop-placement";
import { KqZoneIncidentCare } from "./KqZoneIncidentCare";
import { KqPlacedDeviceSheet } from "./KqPlacedDeviceSheet";
import { KqEquipmentWearGauge } from "./KqEquipmentVitals";
import type { KqZoneEquipmentEffect } from "@/lib/kq-zone-equipment-effects";
import { KqZoneEquipmentEffects } from "./KqZoneEquipmentEffects";
import { KqBarChart } from "./KqVisuals";
import { KqHelpDashboard, KqHelpGrid } from "./KqHelpDashboard";
import type { KqHarvestMarketSection } from "@/lib/kanab-quest-harvests";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { getBuddieArtwork } from "@/lib/buddie-artwork";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BarChart3, Bell, Check, ChevronDown, CircleAlert, Droplets, Fan, FlaskConical, Gauge, LoaderCircle, Move, Package, Redo2, RefreshCw, RotateCw, Ruler, Save, Scissors, Settings2, ShoppingBag, Sprout, Trash2, Undo2, Wrench, X, Zap } from "lucide-react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { AppDialog, useDialogNavigation } from "@/components/ui/AppDialog";
import { navigateWithDraftGuard, registerNavigationGuard } from "@/lib/navigation-guard";
import { navigateAfterOverlays } from "@/lib/overlay-history";
import { readWarehouseDraft, writeWarehouseDraft, warehouseDraftStorage, type WarehouseDraft } from "@/lib/warehouse-draft";
import { getKqStorageCellView, getKqStorageLotLocations } from "@/lib/kq-storage-cell-view";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { getKqWarehouseDepartment, getKqWarehouseShopTarget, type KqWarehouseDepartment, type KqWarehouseShopZone } from "@/lib/kanab-quest-warehouse-shop-target";
import { measureKqGameMilestone } from "@/lib/kq-first-session-measurement";
import { createClientRequestKey } from "@/lib/client-request-key";
import { KQ_WAREHOUSE_CATALOG, getKqWarehouseDevice, type KqWarehouseDevice } from "@/lib/kanab-quest-warehouse-catalog";
import { getKqWarehouseAirCoverage, getKqWarehouseAirPlacements, type KqWarehouseAirMount, type KqWarehouseAirPlacement } from "@/lib/kanab-quest-warehouse-air";
import { adoptKqWarehouseStations, isKqWarehouseStationCode, getKqWarehouseStationCoverage, getKqWarehouseStationEntrance, KQ_WAREHOUSE_STATIONS, type KqWarehouseStationPlacement } from "@/lib/kanab-quest-warehouse-stations";
import { KQ_ENTRANCE_AIRLOCK_PREVENTION_PERCENT } from "@/lib/kanab-quest-warehouse-preparations";
import { getKqWarehouseOption, isKqWarehouseLegacyZoneOption, type KqWarehouseHandlingCartConversion } from "@/lib/kanab-quest-warehouse-options";
import { getKqWarehouseHandling, getKqWarehouseHandlingSaving, isKqWarehouseHandlingCode, KQ_WAREHOUSE_HANDLING, placeKqWarehouseHandling } from "@/lib/kanab-quest-warehouse-handling";
import { KqStaffPostHarvest } from "./KqStaffPostHarvest";
import type { KqDryingClimateSettings } from "@/lib/kanab-quest-drying-climate";
import { proposeKqPostHarvestPost } from "@/lib/kanab-quest-post-harvest-room";
import { validateKqWarehouseSpatialTransition } from "@/lib/kanab-quest-warehouse-spatial";
import { KQ_WAREHOUSE_UNLIT_CODE, isKqWarehouseZoneOperational, getKqWarehouseDimensions, getKqPostHarvestDimensions, KQ_DRYER_MAX_BAYS, getKqWarehousePlanQuote, getKqWarehouseStorageClimateQuote, getKqWarehouseSummary, getKqWarehouseZoneQuote, getKqWarehouseServiceZoneQuote, isKqWarehouseState, validateKqWarehouseState, type KqWarehouseState, type KqWarehouseZone, type KqWarehouseServiceZone, type KqWarehousePartition } from "@/lib/kanab-quest-warehouse";
import type { KqDryingTransfer, KqDryingTransferReceipt, KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { startArenaVisiblePolling } from "@/lib/arena-visible-polling";
import { getKqStorageRefreshDelay } from "@/lib/kanab-quest-storage-refresh";
import type { KqStorageClimateBilling } from "@/lib/kanab-quest-business";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import { KqCommerceDesk } from "./KqCommerceDesk";
import { KqWarehouseEntry } from "./KqWarehouseEntry";
import type { KqGrowRoomWarehouseEditor } from "./KqGrowRoom";
import { KqWarehouseCultureRoom } from "./KqWarehouseCultureRoom";
import { KqWarehouseCareOrders, type WarehouseCareTarget } from "./KqWarehouseCareOrders";
import { getKqSowingSoilStatus, KQ_MEDIUM_ROUTE, type KqMediumSnapshot } from "@/lib/kq-medium-recipes";
import { WAREHOUSE_FIRST_STEPS, type WarehouseFirstStep } from "@/lib/kq-warehouse-first-step";
import { getKqWarehouseBedDestination, getSingleFreeBed } from "@/lib/kq-warehouse-bed-destination";
import { KQ_WOOD_BED_CODE } from "@/lib/kq-wood-bed";
import { useWarehouseCareOrders } from "./useWarehouseCareOrders";
import type { KqGrowRoomEvent } from "./KqGrowRoomModel";
import { KqWarehouseCellMenu } from "./KqWarehouseCellMenu";
import type { KqContextAction, KqContextSelection } from "./KqContextArc";
import { KqWorkshopTrimDesk } from "./KqWorkshopTrimDesk";
import { KqDryingBalance } from "./KqDryingBalance";
import { postHarvestReference } from "@/lib/kq-postharvest-passport";
import { KqPostHarvestActionScene } from "./KqPostHarvestActionScene";
import { findKqDryingTransferReceipt } from "@/lib/kq-postharvest-balance";
import { readKqDryingTransferIntent, writeKqDryingTransferIntent, type KqDryingTransferIntent } from "@/lib/kq-drying-transfer-intent";
import { getKqDryerAppliance, getKqDryerAppliances, normalizeKqDryerSwitches } from "@/lib/kq-dryer-appliances";
import { draftKqDryerAppliance } from "@/lib/kq-dryer-installation";
import { getKqDryerRoomForecast } from "@/lib/kq-dryer-room-forecast";
import { KqActiveDryingLot } from "./KqActiveDryingLot";
import { KqDryingInventorySummary } from "./KqDryingInventorySummary";
import { getKqDryingRunProgress } from "@/lib/kq-drying-run-progress";
import { knownKqMass, uniqueKqActiveDryingLots, type KqDryingInventoryLine } from "@/lib/kq-drying-inventory";
import { KqPostHarvestRoomNav } from "./KqPostHarvestRoomNav";
import { isKqPostHarvestPositionsOnlyChange, previewKqPostHarvestObjectMove, type KqDryerCell } from "@/lib/kq-dryer-plan-placement";
import { KqFarmRoomSwitch, type KqFarmRoomId } from "./KqFarmRoomSwitch";
import { KqWarehousePostHarvest } from "./KqWarehousePostHarvest";
import { KqHarvestStorage } from "./KqHarvestStorage";
import { KqEquipmentCatalogModal } from "./KqEquipmentCatalogModal";
import { KqWarehouseCoverageDetails, type WarehouseCoverageSelection } from "./KqWarehouseCoverageDetails";
import { KqWarehouseCleaningPanel } from "./KqWarehouseSupplies";
import { useWarehousePreparations } from "./useWarehousePreparations";
import KqWarehouseSecurity from "./KqWarehouseSecurity";
import type { KqWarehouseSecuritySnapshot } from "@/lib/kanab-quest-warehouse-security";
import { getKqCultivationClock } from "@/lib/kanab-quest-buddie-cultivation";
import { getKqFarmDate } from "@/lib/kanab-quest-farm-calendar";
import { getKqBuddieSelectionContext } from "./KqBuddieCultivationStats";
import { KqFarmAgenda } from "./KqFarmAgenda";
import { warehouseCycleAlerts, type CycleAlert } from "./kq-warehouse-cycle-alerts";
import { KqWarehouseDiceQueue } from "./KqWarehouseDiceQueue";
import { KQ_GAME_DAY_MS } from "@/lib/kanab-quest-business";
import { KqChapterHeading } from "./KqChapterHeading";
import { KqProgressMeter } from "./KqVisuals";
import { KqSupportPotPreview } from "./KqSupportPotPreview";
import { KqLivingBedControls } from "./KqLivingBedControls";
import { KqTcoWorkbench } from "./KqTcoWorkbench";
import type { KqTcoPosition } from "@/lib/kq-tco-workbench";
import { WarehouseMetrics, WarehouseModules, WarehousePriorities, WarehouseProduction, WarehouseSurface, type KqWarehouseAlert, type KqWarehouseFloorModule, type KqWarehouseModule } from "./KqWarehousePilotage";
import { getKqWarehouseLightingCount } from "@/lib/kanab-quest-warehouse-fixtures";
import { KqWarehouseAirMountPicker } from "./KqWarehouseAirMountPicker";
import { KqWarehouseShop } from "./KqWarehouseShop";
import { getKqFirstHarvestPreparation, getKqFirstWarehousePlanOptions, proposeFirstWarehousePlan } from "@/lib/kanab-quest-warehouse-first-plan";
import { KqWarehousePlanQuote } from "./KqWarehousePlanQuote";
import { describeKqWarehouseAirMount, getKqWarehousePlanCultureBudget, getKqWarehousePlanPayment } from "@/lib/kanab-quest-warehouse-plan-review";
import { KqWarehouseCulture, KqZoneCareShortcut, KqZoneInstalledEquipment, warehouseCultureHref, warehouseCampaignHref, warehouseCultureStage, type KqWarehouseCultureSummary, type KqWarehouseBuddies } from "./KqWarehouseCulture";
import { KqWarehouseDashboard, type KqWarehouseDashboardTab } from "./KqWarehouseDashboard";
import { KqWarehouseBuddieDock } from "./KqWarehouseBuddieDock";
import { KqBuddieCarousel } from "./KqBuddieCarousel";
import { KqWarehouseZoneRemoval, type KqWarehouseRemovalAttempt, type KqWarehouseRemovalReceipt } from "./KqWarehouseZoneRemoval";
import { KQ_BUDDIES } from "@/lib/kanab-quest-game";
import { KqRoomEquipmentLifeCard } from "./KqRoomEquipmentLifeCard";
import type { RoomLifeAdapter, RoomLifeReport } from "@/lib/kq-room-life-contract";
import { getKqWarehouseMeteredLightingSlots, getKqWarehouseZoneCondition, reconcileKqWarehouseCondition, type KqWarehouseCondition } from "@/lib/kanab-quest-warehouse-condition";
import { getKqBuddieRotationRemaining } from "@/lib/kanab-quest-buddie-rotation";
import { getKqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import { isKqProductionReservation, type KqProductionReservation } from "@/lib/kanab-quest-production-reservation";
import styles from "./KqWarehouse.module.css";
import board from "./KqWarehousePilotage.module.css";
import postHarvestStyles from "./KqWarehousePostHarvest.module.css";

type Room = "culture" | "drying" | "processing" | "storage";
import type { KqPostHarvestService } from "@/lib/kq-postharvest-service";

export type KqWarehouseViewSnapshot = {
  cutoverAt?: string | null;
  businessStartedAt?: string | null;
  serverNow?: string;
  tcoPosition?: KqTcoPosition;
  postHarvestService?: KqPostHarvestService;
  state: KqWarehouseState;
  revision: number;
  cashCents: number;
  activeRun: boolean;
  activeRuns?: KqWarehouseCultureSummary[];
  completedRuns?: Array<{ runId: string; zoneId: string; buddieCode: string; flowerId?: string | null }>;
  legacyActiveRun?: boolean;
  migrationCreditCents?: number;
  stockGrams: number | null;
  storageReservedGrams?: number | null;
  reservedHarvestGrams?: number;
  storageCapacityGrams?: number | null;
  storageClimateBilling?: KqStorageClimateBilling;
  salesGramsPerDay: number | null;
  context?: { available: boolean };
  cultureEquipment?: KqWarehouseCondition;
  handlingCartConversion?: KqWarehouseHandlingCartConversion;
  productionReservation?: KqProductionReservation | null;
};
type Point = { x: number; y: number };
type FixtureTarget = { id: string; code: string; mount?: KqWarehouseAirMount; initialCell?: Point; fromZoneId?: string; moveFrom?: Point & { viewOnly: boolean } };
type ZoneKind = "culture" | "drying" | "storage";
type PlanZone = KqWarehouseZone | KqWarehouseServiceZone;
function hasOldBedSupport(zone: PlanZone) {
  return !("kind" in zone) && !zone.optionCodes?.includes("SIM-SUBSTRATE-01")
    && !!zone.optionCodes?.some(code => code === "SIM-SUBSTRATE-02" || code === "SIM-SUBSTRATE-03");
}
type CellBuild = { point: Point; id: string; before: KqWarehouseState; removing?: boolean };
type SceneTarget = { kind: "floor"; point: Point } | { kind: "zone" | "air" | "station" | "handling"; id: string };
type DraftHistory = { past: KqWarehouseState[]; present: KqWarehouseState | null; future: KqWarehouseState[] };
const ZONE_LABELS: Record<ZoneKind, string> = { culture: "Culture", drying: "Séchage", storage: "Stockage" };
const mass = (grams: number) => grams >= 1_000 ? `${(grams / 1_000).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} kg` : `${grams.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g`;
const decimal = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

function validateWarehouseDraft(next: KqWarehouseState, installed?: KqWarehouseState) {
  if (installed && (next.roomEquipment?.length || installed.roomEquipment?.length ||
    next.handlingPlacements?.length || installed.handlingPlacements?.length || next.stationPlacements?.some(item => item.code === "SIM-WATER-03") ||
    installed.stationPlacements?.some(item => item.code === "SIM-WATER-03"))) {
    return validateKqWarehouseSpatialTransition(installed, next);
  }
  return validateKqWarehouseState(next);
}

function ZoneDialogAction({ onClick, children, disabled, action, className, leave = false }: { onClick: () => void; children: ReactNode; disabled?: boolean; action: string; className: string; leave?: boolean }) {
  const navigate = useDialogNavigation();
  return <button type="button" className={className} disabled={disabled} data-warehouse-zone-action={action} onClick={() => leave ? navigate(onClick) : onClick()}>{children}</button>;
}

export function KqWarehouse({ embedded = false, workspaceNavigation = false, roomEquipmentTrial = true, roomLife, roomLinks, draftOwnerId, initialSection = "equipment", initialWorkshopTab = "trim", initialFlowerId, capacityForDryingLot, initialEmployeeId, initialEquipmentCode, initialZoneId, initialCareOverview = false, initialShopOpen = false, initialShopDepartment, initialStorageEquipmentOpen = false, draftStore, renderZoneHealth, renderZoneCulture, initialFreeBed, initialCultureOpen = false, initialCultureRunId, initialCultureCare = false, onCloseCulture, onOpenCulture, onOpenMarket, onOpenHarvests, onOpenStaff, onOpenPostHarvest, onClose, onReturnToVillage, contextNavigation, onGuideTools, onOpenWarehouse }: {
  embedded?: boolean; workspaceNavigation?: boolean; roomEquipmentTrial?: boolean; roomLife?: RoomLifeAdapter; roomLinks?: Partial<Record<KqFarmRoomId, string>>; draftOwnerId?: string; initialSection?: "equipment" | "storage" | "processing" | "irrigation" | "drying"; initialWorkshopTab?: "trim" | "machines"; initialFlowerId?: string; capacityForDryingLot?: string; initialEmployeeId?: string; initialEquipmentCode?: string | null; initialZoneId?: string | null; initialCareOverview?: boolean; initialShopOpen?: boolean; initialStorageEquipmentOpen?: boolean; onClose: () => void;
  draftStore?: { read: (revision: number) => KqWarehouseState | null; write: (state: KqWarehouseState) => void };
  initialShopDepartment?: KqWarehouseDepartment;
  renderZoneCulture?: (selection: { zoneId?: string; runId?: string; focusCare?: boolean; focusVariety?: boolean }, controls: { close: () => void; openCare?: () => void; openHealth?: () => void; healthInBed?: boolean; openEquipment?: () => void; onBusyChange?: (busy: boolean) => void }) => ReactNode;
  initialFreeBed?: boolean;
  initialCultureOpen?: boolean;
  initialCultureCare?: boolean;
  initialCultureRunId?: string;
  onCloseCulture?: () => void;
  renderZoneHealth?: (zoneId: string, refreshPlan: () => void) => ReactNode;
  onOpenCulture?: (href: string) => void;
  onOpenMarket?: (flowerId?: string, section?: KqHarvestMarketSection) => void;
  onOpenHarvests?: (flowerId?: string) => void;
  onOpenStaff?: () => void;
  onOpenPostHarvest?: (kind: "drying" | "storage", flowerId?: string, equipmentCode?: string, capacityFor?: string) => void;
  onReturnToVillage?: () => void;
  contextNavigation?: ReactNode;
  onGuideTools?: (node: HTMLSpanElement | null) => void;
  onOpenWarehouse?: () => void;
}) {
  const [roomLifeReports, setRoomLifeReports] = useState<Record<string, RoomLifeReport>>({});
  const recordRoomLife = useCallback((report: RoomLifeReport) => {
    setRoomLifeReports(prev => prev[report.assetId] && prev[report.assetId].revision > report.revision ? prev : { ...prev, [report.assetId]: report });
  }, []);
  const api = useKqTutorialApi();
  const router = useRouter();
  const id = useId().replaceAll(":", "");
  const initialTarget = getKqWarehouseShopTarget(initialEquipmentCode);
  // Old links to the whole input shelf now lead to the reserve. A specific product still opens its care sheet.
  const initialCare = initialSection === "irrigation" || (!initialShopOpen && initialShopDepartment === "water")
    || initialTarget?.kind === "catalog" && (initialTarget.department === "water" || initialTarget.department === "nutrition")
    || initialEquipmentCode?.startsWith("SIM-WATER-");
  const initialReserve = initialShopOpen && initialShopDepartment === "nutrition" && !initialEquipmentCode && !initialCare;
  const initialWorkshopCode = initialTarget?.kind === "workshop" ? initialTarget.code : undefined;
  const initialWorkshopShop = !!initialWorkshopCode;
  const initialDevice = initialEquipmentCode ? getKqWarehouseDevice(initialEquipmentCode) ?? KQ_WAREHOUSE_CATALOG.find(item => item.legacyCode === initialEquipmentCode) : undefined;
  const [room, setRoom] = useState<Room>(initialSection === "drying" ? "drying" : initialSection === "storage" ? "storage" : initialSection === "processing" || initialWorkshopShop ? "processing" : initialDevice?.kind === "drying" ? "drying" : initialDevice?.room ?? "culture");
  const [workshopTab, setWorkshopTab] = useState<"trim" | "extracts" | "machines">(initialWorkshopShop ? "machines" : initialWorkshopTab);
  const planFirst = workspaceNavigation && !api.isTutorial;
  const [floorModule, setFloorModule] = useState<KqWarehouseFloorModule>(initialCare && !planFirst ? "irrigation" : "production");
  const postHarvestView = initialSection === "drying" || initialSection === "storage" ? initialSection : null;
  const activeModule: KqWarehouseModule = room === "culture" ? floorModule : room;
  const [productionView, setProductionView] = useState<"priorities" | "surface" | "timeline" | "selection">(initialZoneId ? "selection" : "priorities");
  const [storageFlowerId, setStorageFlowerId] = useState(initialFlowerId);
  const [storageFocusRequest, setStorageFocusRequest] = useState(0);
  const [storageReturnCell, setStorageReturnCell] = useState<string>();
  const [locateStorageCell, setLocateStorageCell] = useState<{ id: string }>();
  const [securitySnapshot, setSecuritySnapshot] = useState<KqWarehouseSecuritySnapshot | null>(null);
  const [cameraId, setCameraId] = useState<string | null>(null);
  const [securityCoverage, setSecurityCoverage] = useState(false);
  const [securityBusy, setSecurityBusy] = useState(false);
  const page = useRef<HTMLElement>(null);
  const workshopActions = useRef<HTMLDivElement>(null);
  const focusedInitialEquipment = useRef(false);
  const focusedInitialZone = useRef(false);
  const requestedStorageFlower = useRef(initialFlowerId);
  useEffect(() => {
    if (requestedStorageFlower.current === initialFlowerId) return;
    requestedStorageFlower.current = initialFlowerId;
    if (initialSection !== "storage" || !initialFlowerId) return;
    const frame = requestAnimationFrame(() => { setRoom("storage"); setStorageFlowerId(initialFlowerId); setProtectionFlowerId(initialFlowerId); });
    return () => cancelAnimationFrame(frame);
  }, [initialFlowerId, initialSection]);
  const [storageEquipmentOpen, setStorageEquipmentOpen] = useState(() => Boolean(
    (initialSection === "storage" && initialStorageEquipmentOpen) || (initialDevice?.room === "storage" && initialDevice.kind !== "drying"),
  ));
  const [postHarvestShopOpen, setPostHarvestShopOpen] = useState(() => Boolean(postHarvestView === "storage" && storageEquipmentOpen
    || postHarvestView && initialShopOpen && initialDevice?.room === postHarvestView));
  const postHarvestShopVisible = !!postHarvestView && postHarvestShopOpen;
  const [protectionFlowerId, setProtectionFlowerId] = useState<string | null>(initialFlowerId ?? null);
  const storageProtectionTarget = useRef<HTMLElement>(null);
  const [snapshot, setSnapshot] = useState<KqWarehouseViewSnapshot | null>(null);
  const snapshotReady = Boolean(snapshot);
  useEffect(() => {
    if (!postHarvestShopVisible || !initialDevice || initialDevice.room !== postHarvestView || !initialEquipmentCode || !snapshotReady) return;
    const token = requestAnimationFrame(() => {
      const code = CSS.escape(initialEquipmentCode);
      const card = page.current?.querySelector<HTMLElement>(`[data-post-harvest-device="${code}"], [data-drying-appliance-product="${code}"]`);
      const control = card?.querySelector<HTMLButtonElement>("button:not(:disabled)");
      card?.scrollIntoView({ block:"center", behavior:"instant" });
      control?.focus({ preventScroll:true });
    });
    return () => cancelAnimationFrame(token);
  }, [initialDevice, initialEquipmentCode, postHarvestShopVisible, postHarvestView, snapshotReady]);


  const acceptWallet = useCallback((cashCents: number) => {
    if (Number.isSafeInteger(cashCents)) setSnapshot(current => current ? { ...current, cashCents } : current);
  }, []);
  const operationsAvailable = !postHarvestView && !!snapshot && (!api.isTutorial || ["cleaning", "irrigation"].includes(activeModule));
  const preparations = useWarehousePreparations(acceptWallet, operationsAvailable);
  const [draftState, setDraftState] = useState<DraftHistory>({ past: [], present: null, future: [] });
  const draft = draftState.present;
  const setDraft = useCallback((present: KqWarehouseState) => setDraftState({ past: [], present, future: [] }), []);
  function updateDraft(update: KqWarehouseState | ((current: KqWarehouseState) => KqWarehouseState | null)) {
    setDraftState(current => {
      if (!current.present) return current;
      const next = typeof update === "function" ? update(current.present) : update;
      if (!next || next === current.present || JSON.stringify(next) === JSON.stringify(current.present)) return current;
      return { past: [...current.past.slice(-29), current.present], present: next, future: [] };
    });
  }
  const [staleDraft, setStaleDraft] = useState<WarehouseDraft | null>(null);
  const [draftStored, setDraftStored] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const owner = !api.isTutorial && draftOwnerId ? postHarvestView ? `${draftOwnerId}:${postHarvestView}` : draftOwnerId : undefined;
  const loadedOwner = useRef(owner);
  const [storage, setStorage] = useState<KqStorageSnapshot | null>(null);
  const [storageError, setStorageError] = useState("");
  const storageZones = snapshot?.state.serviceZones;
  const storagePlanView = useMemo(() => postHarvestView === "storage" && !storageError && storage
    ? getKqStorageCellView(storageZones ?? [], storage)
    : undefined, [postHarvestView, storageError, storage, storageZones]);
  const lotLocations = storagePlanView?.hasInventory && storageFlowerId
    ? getKqStorageLotLocations(storagePlanView.cells, storageFlowerId)
    : [];
  const [storageBusy, setStorageBusy] = useState(false);
  const transferLock = useRef(false);
  const [transferBusy, setTransferBusy] = useState(false);
  const [confirmedTransfer, setTransferReceipt] = useState<KqDryingTransferReceipt | null>(null);
  const [uncertainTransfer, setUncertainTransfer] = useState<{ flowerId: string; units: number; before: KqStorageSnapshot } | null>(null);
  const [transferError, setTransferError] = useState("");
  const [transferErrorFlowerId, setTransferErrorFlowerId] = useState<string | null>(null);
  const transferHintOwner = api.isTutorial ? undefined : draftOwnerId;
  const [savedTransferHint, setSavedTransferHint] = useState<{ owner: string; intent: KqDryingTransferIntent | null } | null>(null);
  const ownTransferHint = savedTransferHint?.owner === transferHintOwner ? savedTransferHint?.intent : null;
  useEffect(() => {
    if (postHarvestView !== "drying" || !transferHintOwner) return;
    const frame = requestAnimationFrame(() => {
      try {
        setSavedTransferHint({ owner: transferHintOwner, intent: readKqDryingTransferIntent(window.sessionStorage, transferHintOwner) });
      } catch { /* The transfer itself works without browser storage. */ }
    });
    return () => cancelAnimationFrame(frame);
  }, [transferHintOwner, postHarvestView]);

  const saveTransferHint = (intent: KqDryingTransferIntent | null) => {
    if (!transferHintOwner) return;
    setSavedTransferHint({ owner: transferHintOwner, intent });
    try { writeKqDryingTransferIntent(window.sessionStorage, transferHintOwner, intent); } catch { /* Browser storage is optional. */ }
  };
  const [selectedId, setSelectedId] = useState<string | null>(initialZoneId ?? null);
  const [managing, setManaging] = useState<boolean | null>(null);
  const spacesOn = planFirst && !postHarvestView && room === "culture";
  const [roomEvent, setRoomEvent] = useState<KqGrowRoomEvent | null>(null);
  const [careTarget, setCareTarget] = useState<WarehouseCareTarget | null>(() => initialCare && (initialZoneId || initialTarget || initialEquipmentCode || initialShopDepartment) ? {
    key: 0, zoneId: initialZoneId ?? undefined, section: initialTarget?.kind === "catalog" && initialTarget.department === "nutrition" ? "restock" : initialZoneId && !initialEquipmentCode && initialCareOverview ? "object" : "manual",
    productCode: initialEquipmentCode ?? undefined,
  } : null);
  const [zoneHealth, setZoneHealth] = useState(false);
  const [careObservationByRun, setCareObservationByRun] = useState<Record<string, string>>({});
  const careDeskScroll = useRef(0);
  const [centralPlacement, setCentralPlacement] = useState(false);
  const [postHarvestPlacement, setPostHarvestPlacement] = useState<{ code: string; width: number; height: number } | null>(null);
  const [postHarvestPlacementError, setPostHarvestPlacementError] = useState("");
  const [zoneDialogId, setZoneDialogId] = useState<string | null>(null);
  const [zoneMenuId, setZoneMenuId] = useState<string | null>(null);
  const [zoneMenuPage, setZoneMenuPage] = useState<"actions" | "buddies" | "remove" | "culture" | "soil" | "care" | "effects">("actions");
  const [unscopedCulture, setUnscopedCulture] = useState(initialCultureOpen);
  const unifiedZone = !!renderZoneCulture && spacesOn;
  const [zoneActionBusy, setZoneActionBusy] = useState(false);
  const [focusCropHealth, setFocusCropHealth] = useState(false);
  const [focusCropVariety, setFocusCropVariety] = useState(false);
  const zoneCareReturn = useRef<"actions" | "culture" | "soil" | "effects">("culture");
  const [cellBuild, setCellBuild] = useState<CellBuild | null>(null);
  const [movingBuild, setMovingBuild] = useState<CellBuild | null>(null);
  const [fixtureTarget, setFixtureTarget] = useState<FixtureTarget | null>(null);
  const [roomEquipmentFocus, setRoomEquipmentFocus] = useState<string>();
  const [fixtureCell, setFixtureCell] = useState<Point | null>(null);
  const [wallAxis, setWallAxis] = useState<KqWarehousePartition["axis"] | null>(null);
  const [placementOrigin, setPlacementOrigin] = useState<Point | null>(null);
  const [sceneTarget, setSceneTarget] = useState<SceneTarget | null>(null);
  const [locateZone, setLocateZone] = useState<{ id: string; sequence: number } | null>(null);
  const [rotateZone, setRotateZone] = useState<{ id: string; sequence: number } | null>(null);
  const [fixtureToStore, setFixtureToStore] = useState<{ kind: "station" | "air" | "handling"; id: string } | null>(null);
  const [coverageSelection, setCoverageSelection] = useState<WarehouseCoverageSelection | null>(null);
  const stationTarget = fixtureTarget && isKqWarehouseStationCode(fixtureTarget.code) ? { ...fixtureTarget, code: fixtureTarget.code } : null;
  const handlingTarget: KqGrowRoomWarehouseEditor["handlingTarget"] = fixtureTarget && isKqWarehouseHandlingCode(fixtureTarget.code)
    ? { ...fixtureTarget, code: fixtureTarget.code } : undefined;
  const roomTarget = fixtureTarget ? getKqRoomEquipmentOffer(fixtureTarget.code) : undefined;
  const airTarget = stationTarget || handlingTarget || roomTarget ? null : fixtureTarget;
  const [showAirCoverage, setShowAirCoverage] = useState(false);
  const [selectedPartitionId, setSelectedPartitionId] = useState<string | null>(null);
  const [saveOutcome, setSaveOutcome] = useState<"idle" | "unknown" | "conflict">("idle");
  const saveOutcomeRef = useRef(saveOutcome);
  const [reloadPlanOpen, setReloadPlanOpen] = useState(false);
  const zoneOrigin = useRef<HTMLElement | null>(null);
  const [removalBusy, setRemovalBusy] = useState(false);
  const closeAfterRemoval = useRef(false);
  const removalAttempt = useRef<KqWarehouseRemovalAttempt | null>(null);
  const buddieSaveFocus = useRef<string | null>(null);
  const [buddies, setBuddies] = useState<KqWarehouseBuddies | null>(null);
  const [pickedBuddie, setPickedBuddie] = useState<string | null>(null);
  const [buddiesOpen, setBuddiesOpen] = useState(false);
  const [buddieDrop, setBuddieDrop] = useState<{ zoneId: string | null; allowed: boolean } | null>(null);
  const pickedBuddieRef = useRef<string | null>(null);
  const workspace = useRef<HTMLDivElement>(null);
  const placementPanel = useRef<HTMLElement>(null);
  const [error, setError] = useState("");
  const [planSaveError, setPlanSaveError] = useState<{ draft: KqWarehouseState; message: string } | null>(null);
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [placementCode, setPlacementCode] = useState<string | null>(null);
  const placementOption = placementCode ? getKqWarehouseOption(placementCode) : undefined;
  const placementDevice = placementCode ? getKqWarehouseDevice(placementCode) : undefined;
  const placingBed = !!placementCode && kqWarehouseShopPlacement(placementCode) === "bed";
  const placementName = placementOption?.description.split(". ")[0] ?? placementDevice?.name ?? "Paroi";
  const drawingKind: ZoneKind | null = placementOption || placementDevice?.kind === "lighting" ? "culture"
    : placementDevice?.kind === "drying" || placementDevice?.kind === "storage" ? placementDevice.kind : null;
  const existingZoneOnly = drawingKind === "culture" && !placingBed;
  const [dashboardOpen, setDashboardOpen] = useState(initialReserve);
  const [dashboardTab, setDashboardTab] = useState<KqWarehouseDashboardTab>(initialReserve ? "reserve" : "performance");
  const dashboard = useRef<HTMLDivElement>(null);
  const planReview = useRef<HTMLDivElement>(null);
  const firstInstallationAction = useRef<HTMLElement | null>(null);
  const focusedInstallationRevision = useRef<number | null>(null);
  const [firstBed, setFirstBed] = useState<{ id: string; step: "fill" | "ready" | "check" } | null>(null);
  const [firstInstallationRevision, setFirstInstallationRevision] = useState<number | null>(null);
  const [workshopShop, setWorkshopShop] = useState(initialShopOpen && initialWorkshopShop);
  const [resumeExtraction, setResumeExtraction] = useState(false);
  const [extractionLot, setExtractionLot] = useState({ flowerId: initialFlowerId, lotId: undefined as string | undefined });
  const [shopOpen, setShopOpen] = useState(initialShopOpen && !initialReserve && !initialCare && !initialWorkshopShop && initialTarget?.kind !== "storage-climate" && initialEquipmentCode !== "COMPUTER" && !postHarvestView);
  const pendingPotPlacement = useRef<{ zoneId: string; code: string } | null>(null);
  const [potTarget, setPotTarget] = useState<{ id: string; name: string } | null>(null);
  const [bedWaterReturnRevision, setBedWaterReturnRevision] = useState(0);
  const [resumeCutawayId, setResumeCutawayId] = useState<string | null>(null);
  const [bedCareSupport, setBedCareSupport] = useState<{key:string;installed:boolean}|null>(null);
  const [bedTarget, setBedTarget] = useState<{ id: string; name: string; direct?: "requested" | "opened" } | null>(null);
  const [shopVisit, setShopVisit] = useState<{ id: number; department: KqWarehouseDepartment; equipmentCode?: string | null; zone?: KqWarehouseShopZone }>({ id: 0, department: initialShopDepartment ?? getKqWarehouseDepartment(room), equipmentCode: initialShopOpen ? initialEquipmentCode : undefined });
  const [workshopEquipmentCode, setWorkshopEquipmentCode] = useState<string | undefined>(initialWorkshopCode);
  const [workshopBusy, setWorkshopBusy] = useState(false);
  const mutation = useRef(false);
  const readVersion = useRef(0);
  const mounted = useRef(true);
  const request = useRef<{ fingerprint: string; key: string; body: string } | null>(null);
  const close = useRef<HTMLButtonElement>(null);
  const savedNotice = useRef<HTMLParagraphElement>(null);
  const inspector = useRef<HTMLDivElement>(null);
  const context = useRef<HTMLElement>(null);
  useBodyScrollLock(!embedded);

  const load = useCallback(async (signal?: AbortSignal, background = false, authoritative = false) => {
    if (mutation.current || saveOutcomeRef.current === "unknown" || saveOutcomeRef.current !== "idle" && !authoritative) return false;
    const version = ++readVersion.current;
    if (!background) setLoading(true);
    try {
      const response = await api.request("/api/arena/placard/warehouse", { cache: "no-store", signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20_000)]) : AbortSignal.timeout(20_000) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "L’entrepôt est momentanément indisponible.");
      if (!body || !isKqWarehouseState(body.state) || !Number.isSafeInteger(body.revision) || !Number.isSafeInteger(body.cashCents) || body.productionReservation !== undefined && !isKqProductionReservation(body.productionReservation)) throw new Error("Les informations de l’entrepôt sont incomplètes.");
      if (!signal?.aborted && version === readVersion.current && mounted.current) {
        let saved: WarehouseDraft | null = null;
        if (owner && !authoritative) saved = readWarehouseDraft(warehouseDraftStorage(), owner);
        const restored = authoritative ? body.state : draftStore?.read(body.revision) ?? (saved && saved.revision === body.revision ? saved.state : body.state);
        setStaleDraft(saved && saved.revision !== body.revision ? saved : null);
        if (saved?.revision === body.revision) setNotice("Ton brouillon a été restauré. Enregistre pour appliquer les modifications.");
        loadedOwner.current = owner;
        setSnapshot(body); setDraft(restored); setSelectedId(current => [...restored.zones, ...(restored.serviceZones ?? [])].some((zone: PlanZone) => zone.id === current) ? current : api.isTutorial ? restored.zones[0]?.id ?? restored.serviceZones?.[0]?.id ?? null : null); setError("");
        if (authoritative) {
          request.current = null; saveOutcomeRef.current = "idle"; setSaveOutcome("idle");
          setCellBuild(null); setMovingBuild(null); setSelectedPartitionId(null); setPlacementCode(null); setFixtureTarget(null); setNotice("Plan enregistré rechargé.");
          if (owner) writeWarehouseDraft(warehouseDraftStorage(), owner, null);
        }
        return true;
      }
    } catch (reason) {
      if (!signal?.aborted && version === readVersion.current && mounted.current) setError(reason instanceof Error ? reason.message : "Lecture impossible.");
    } finally { if (!signal?.aborted && version === readVersion.current && mounted.current) setLoading(false); }
    return false;
  }, [api, owner, draftStore, setDraft]);

  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    void load(controller.signal);
    return () => { mounted.current = false; controller.abort(); readVersion.current += 1; };
  }, [load]);
  useEffect(() => {
    if (embedded) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    close.current?.focus({ preventScroll: true });
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, [embedded]);
  const acceptStorage = useCallback((value: KqStorageSnapshot) => {
    setStorage(value); setStorageError("");
  }, []);

  const { quote, issues } = useMemo(() => {
    const issues = draft ? validateWarehouseDraft(draft, snapshot?.state) : [];
    if (!draft || !snapshot || issues.length) return { quote: null, issues };
    try {
      return { quote: getKqWarehousePlanQuote(draft, snapshot.state), issues };
    } catch (error) {
      return { quote: null, issues: [error instanceof Error ? error.message : "Le devis du plan est indisponible."] };
    }
  }, [draft, snapshot]);
  const airPlan = useMemo(() => draft && !issues.length ? { ...draft, airPlacements: getKqWarehouseAirPlacements(draft) } : null, [draft, issues]);
  const airCoverage = useMemo(() => airPlan ? getKqWarehouseAirCoverage(airPlan) : undefined, [airPlan]);
  const stationCoverage = useMemo(() => draft && !issues.length ? getKqWarehouseStationCoverage(draft) : undefined, [draft, issues]);
  const preparingStation = !!stationTarget;
  const stationPlan = useMemo(() => draft && preparingStation && !issues.length ? adoptKqWarehouseStations(draft) : null, [draft, preparingStation, issues]);
  const previewCondition = useMemo(() => quote && snapshot?.cultureEquipment
    ? reconcileKqWarehouseCondition(snapshot.state, quote.nextState, snapshot.cultureEquipment, { requestKey: "preview", fundedFraction: 1 })
    : snapshot?.cultureEquipment, [quote, snapshot]);
  const summary = useMemo(() => quote ? getKqWarehouseSummary(quote.nextState, 2, 2, previewCondition, undefined, 1) : snapshot ? getKqWarehouseSummary(snapshot.state, 2, 2, previewCondition, undefined, 1) : null, [quote, snapshot, previewCondition]);
  const cultureBudget = useMemo(() => snapshot ? getKqWarehousePlanCultureBudget(quote?.nextState ?? snapshot.state, snapshot.productionReservation?.zoneId) : undefined, [quote, snapshot]);
  const installedCultureBudget = useMemo(() => snapshot && quote ? getKqWarehousePlanCultureBudget(snapshot.state, snapshot.productionReservation?.zoneId) : undefined, [quote, snapshot]);
  const installedSummary = useMemo(() => snapshot ? getKqWarehouseSummary(snapshot.state, 2, 2, snapshot.cultureEquipment, undefined, 1) : undefined, [snapshot]);
  const savedPlan = snapshot?.state;
  const installedAir = useMemo(() => savedPlan ? getKqWarehouseAirCoverage({ ...savedPlan, airPlacements: getKqWarehouseAirPlacements(savedPlan) }) : undefined, [savedPlan]);
  function openDashboard(tab: KqWarehouseDashboardTab) {
    setDashboardTab(tab);
    setDashboardOpen(true);
    requestAnimationFrame(() => {
      const target = dashboard.current?.querySelector<HTMLButtonElement>(`[data-warehouse-summary-tab="${tab}"]`);
      target?.focus({ preventScroll: true });
    });
  }
  function reviewPlan() {
    setShopOpen(false);
    setManaging(true);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const review = planReview.current;
      review?.scrollIntoView({ block: review.hasAttribute("data-warehouse-first-quote") ? "start" : "center", behavior: "instant" });
      review?.focus({ preventScroll: true });
    }));
  }
  const planZones = draft ? [...draft.zones, ...(draft.serviceZones ?? [])] : [];
  const placementTargets = drawingKind ? planZones.filter(zone => ("kind" in zone ? zone.kind : "culture") === drawingKind
    && !(placingBed && !("kind" in zone) && zone.optionCodes?.includes(placementCode))) : [];
  const dimensionState = draft ?? snapshot?.state;
  const dimensions = postHarvestView && dimensionState ? getKqPostHarvestDimensions(dimensionState, postHarvestView) : getKqWarehouseDimensions(dimensionState);
  const selected = planZones.find(zone => zone.id === selectedId);
  const menuZone = planZones.find(zone => zone.id === zoneMenuId);
  useEffect(() => {
    if (spacesOn || !initialZoneId || initialCare || initialShopOpen || initialSection === "storage" || room !== "culture" || !snapshot || selected?.id !== initialZoneId || focusedInitialZone.current) return;
    const frame = requestAnimationFrame(() => {
      const panel = inspector.current;
      if (!panel) return;
      focusedInitialZone.current = true;
      const action = panel.querySelector<HTMLElement>('[data-warehouse-zone-prepare]:not(:disabled), [data-warehouse-action="configure-selected"]:not(:disabled)') ?? panel;
      action.scrollIntoView({ block: "center", behavior: "instant" });
      action.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [spacesOn, initialZoneId, initialCare, initialShopOpen, initialSection, room, snapshot, selected?.id]);
  useEffect(() => {
    if (!postHarvestView || postHarvestShopVisible || !initialZoneId || !snapshot || focusedInitialZone.current) return;
    const frame = requestAnimationFrame(() => {
      const panel = page.current?.querySelector<HTMLElement>(`[data-post-harvest-zone="${CSS.escape(initialZoneId)}"]`);
      const action = panel?.querySelector<HTMLButtonElement>("button:not(:disabled)");
      if (!action) return;
      focusedInitialZone.current = true;
      panel?.scrollIntoView({ block: "center", behavior: "instant" });
      action.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [initialZoneId, postHarvestView, postHarvestShopVisible, snapshot]);
  const initialClimateCode = initialTarget?.kind === "storage-climate" ? initialTarget.code : undefined;
  useEffect(() => {
    if (!initialClimateCode || !snapshot || !(postHarvestView ? postHarvestShopVisible : storageEquipmentOpen) || room !== "storage" || focusedInitialEquipment.current) return;
    const frame = requestAnimationFrame(() => {
      const target = page.current?.querySelector<HTMLElement>(`[data-storage-climate-card="${CSS.escape(initialClimateCode)}"]`);
      if (!target) return;
      focusedInitialEquipment.current = true;
      target.tabIndex = -1;
      target.scrollIntoView({ block: "center", behavior: "instant" });
      target.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [initialClimateCode, snapshot, storageEquipmentOpen, postHarvestView, postHarvestShopVisible, room]);
  const selectedIdentity = draft && selected ? getKqZoneIdentity(draft, selected.id) : null;
  const selectedKind: ZoneKind = selected && "kind" in selected ? selected.kind : "culture";
  const zoneQuote = selected && !issues.length ? "kind" in selected ? getKqWarehouseServiceZoneQuote(selected) : getKqWarehouseZoneQuote(selected, 2, previewCondition, draft?.airPlacements ? airCoverage?.zones[selected.id] : undefined, stationCoverage?.zones[selected.id], 1) : null;
  const dirty = !!draft && !!snapshot && JSON.stringify(draft) !== JSON.stringify(snapshot.state);
  useEffect(() => {
    if (!buddieSaveFocus.current || pending || dirty) return;
    const zoneId = buddieSaveFocus.current;
    buddieSaveFocus.current = null;
    if (notice && zoneMenuPage === "buddies" && zoneMenuId === zoneId) {
      page.current?.querySelector<HTMLButtonElement>("[data-warehouse-zone-back]")?.focus();
    }
  }, [dirty, pending, notice, zoneMenuId, zoneMenuPage]);
  useEffect(() => { if (draft && snapshot) draftStore?.write(draft); }, [draft, snapshot, draftStore]);
  useEffect(() => {
    if (!owner || owner !== loadedOwner.current || !snapshot || !draft || staleDraft) return;
    let stored = false;
    stored = writeWarehouseDraft(warehouseDraftStorage(), owner, dirty ? { revision: snapshot.revision, state: draft } : null);
    const frame = requestAnimationFrame(() => setDraftStored(stored && dirty));
    return () => cancelAnimationFrame(frame);
  }, [owner, snapshot, draft, dirty, staleDraft]);
  useEffect(() => {
    if (!dirty || api.isTutorial) return;
    const unregister = registerNavigationGuard(action => setPendingLeave(() => action));
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    const interceptLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download") || link.getAttribute("href")?.startsWith("#")) return;
      const target = new URL(link.href, window.location.href);
      if (!/^https?:$/.test(target.protocol) || target.href === window.location.href) return;
      event.preventDefault(); event.stopPropagation();
      setPendingLeave(() => () => target.origin === window.location.origin ? router.push(`${target.pathname}${target.search}${target.hash}`) : window.location.assign(target.href));
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", interceptLink, true);
    return () => { unregister(); window.removeEventListener("beforeunload", beforeUnload); document.removeEventListener("click", interceptLink, true); };
  }, [dirty, api.isTutorial, router]);
  const zoneCultures = Array.isArray(snapshot?.activeRuns);
  const activeRuns = snapshot?.activeRuns ?? [];
  const careHealthRun = !api.isTutorial && careTarget?.zoneId ? activeRuns.find(run => run.zoneId === careTarget.zoneId && run.stageIndex < 5 && !run.campaignId) : undefined;
  const careRun = careTarget?.zoneId ? activeRuns.find(run => run.zoneId === careTarget.zoneId && run.stageIndex < 5) : undefined;
  const careBuddie = KQ_BUDDIES.find(item => item.code === careRun?.buddieCode)?.name;
  const careZone = snapshot && careTarget?.zoneId ? getKqZoneIdentity(snapshot.state, careTarget.zoneId)?.label : undefined;
  const carePortrait = careRun ? getBuddieArtwork(careRun.buddieCode) : "";
  const orders = useWarehouseCareOrders([owner, snapshot?.revision, ...activeRuns.map(run => run.runId)].join("/"), !!snapshot && !api.isTutorial && !postHarvestView, acceptWallet);
  const refreshCareAfterRepair = orders.request;
  const recordPumpLife = useCallback((report: RoomLifeReport) => {
    if (report.paidCents === undefined) return;
    acceptWallet(report.cashCents);
    void refreshCareAfterRepair();
  }, [acceptWallet,refreshCareAfterRepair]);
  const careNeeds = orders.error ? undefined : orders.state?.needs;
  const activeCare = !orders.error && orders.state?.missions.find(mission => (!mission.actorId || mission.actorId === "player") &&
    (mission.status === "working" || mission.status === "travel"));
  const careEvent: KqGrowRoomEvent | null = activeCare ? {
    id: activeCare.id, zoneId: activeCare.zoneId, viaSupply: true,
    gesture: activeCare.status === "travel" ? "inspect" : activeCare.kind === "water" ? "water" : "pour",
    carePhase: activeCare.status === "travel" ? "travel" : "working",
  } : null;
  const directPreparation = !api.isTutorial;
  const editing = dirty || (managing ?? (!postHarvestView && !directPreparation && (!zoneCultures || Boolean(initialZoneId || initialEquipmentCode) || !draft?.zones.some(zone => zone.buddieCode) && !activeRuns.length)));
  const firstInstallationConfirmed = directPreparation && firstInstallationRevision !== null
    && snapshot?.revision === firstInstallationRevision && !dirty && activeRuns.length === 0;
  useEffect(() => {
    if (!firstInstallationConfirmed || pending || focusedInstallationRevision.current === firstInstallationRevision) return;
    const frame = requestAnimationFrame(() => {
      firstInstallationAction.current?.focus();
      focusedInstallationRevision.current = firstInstallationRevision;
    });
    return () => cancelAnimationFrame(frame);
  }, [firstInstallationConfirmed, firstInstallationRevision, pending]);
  const showBuddieDock = !directPreparation && zoneCultures && room === "culture" && !editing && !shopOpen;
  const activeCampaign = activeRuns.find(run => run.campaignId);
  const reservation = snapshot?.productionReservation;
  const selectedProduction = reservation?.zoneId === selectedId ? reservation : null;
  const campaignZones = draft?.zones.filter(zone => isKqWarehouseZoneOperational(zone) && zone.buddieCode && zone.id !== reservation?.zoneId) ?? [];
  const campaignReady = !!campaignZones.length && !!buddies && !activeRuns.length
    && new Set(campaignZones.map(zone => zone.buddieCode)).size === campaignZones.length
    && campaignZones.every(zone => buddies.ownedBuddieCodes.includes(zone.buddieCode!)
      && !getKqBuddieRotationRemaining(zone.buddieCode!, buddies.buddieRotation?.recentBuddieCodes ?? []));
  const growingRuns = activeRuns.filter(run => !run.bedReleasedForDrying);
  const occupiedZoneIds = growingRuns.flatMap(run => run.zoneId ? [run.zoneId] : []);
  const lockedZoneIds = reservation ? [...occupiedZoneIds, reservation.zoneId] : occupiedZoneIds;
  const menuBedUpgrade = directPreparation && !!menuZone && hasOldBedSupport(menuZone) && !lockedZoneIds.includes(menuZone.id);
  const separateZoneSettings = unifiedZone && !api.isTutorial && !!menuZone && !("kind" in menuZone);
  const ZoneMenuTools = menuBedUpgrade ? "details" : "div";
  const supportZoneId = zoneMenuId ?? initialZoneId ?? (initialCultureRunId ? growingRuns.find(run=>run.runId===initialCultureRunId)?.zoneId : undefined) ?? selectedId;
  const supportRun = !api.isTutorial && unifiedZone && !postHarvestView && snapshot?.state.zones.some(
    zone => zone.id === supportZoneId && zone.optionCodes?.includes("SIM-SUBSTRATE-01"),
  ) ? growingRuns.find(run => run.zoneId === supportZoneId && run.stageIndex < 5 && !run.campaignId) : undefined;
  const supportKey = supportRun && supportZoneId ? `${owner ?? ""}/${supportZoneId}/${supportRun.runId}/${snapshot?.revision}` : undefined;
  const bedCareResolved = !!supportKey && bedCareSupport?.key === supportKey;
  const careInsideCutaway = bedCareResolved && bedCareSupport?.installed === true;
  useEffect(() => {
    if (!supportKey || !supportZoneId) return;
    const controller = new AbortController();
    const update = (installed:boolean) => {
      if (!controller.signal.aborted) setBedCareSupport({key:supportKey,installed});
    };
    void api.request(KQ_MEDIUM_ROUTE,{cache:"no-store",signal:AbortSignal.any([controller.signal,AbortSignal.timeout(6000)])})
      .then(async response => {
        if (!response.ok) return update(false);
        const medium = await response.json() as KqMediumSnapshot;
        update(!!medium.livingSoil?.beds[supportZoneId] && medium.zones?.some(zone => zone.id === supportZoneId && zone.running));
      }).catch(() => update(false));
    return () => controller.abort();
  },[api,supportKey,supportZoneId]);
  const selectedRun = growingRuns.find(run => run.zoneId === selectedId);
  const busyLocked = pending || removalBusy || loading || workshopBusy || storageBusy || securityBusy || !!preparations.irrigationPreparing || (!zoneCultures && !!snapshot?.activeRun) || !!snapshot?.legacyActiveRun;
  const saveLocked = busyLocked || !!removalAttempt.current || saveOutcome === "conflict";
  const removalLocked = busyLocked || saveOutcome !== "idle";
  const locked = removalLocked || !!removalAttempt.current;
  const selectedLocked = locked || !!selectedRun || !!selectedProduction;
  const reservedBefore = snapshot?.state.zones.find(zone => zone.id === reservation?.zoneId);
  const reservedDraft = draft?.zones.find(zone => zone.id === reservation?.zoneId);
  function serviceChanged(zoneId: string) {
    if (!quote) return false;
    const before = snapshot?.state.airService?.[zoneId];
    const after = quote.nextState.airService?.[zoneId];
    const beforeStation = snapshot?.state.stationService?.[zoneId];
    const afterStation = quote.nextState.stationService?.[zoneId];
    const oldRoom = snapshot?.state.roomEquipmentService?.[zoneId];
    const newRoom = quote.nextState.roomEquipmentService?.[zoneId];
    return (oldRoom?.climateM2 ?? 0) !== (newRoom?.climateM2 ?? 0)
      || (oldRoom?.controlM2 ?? 0) !== (newRoom?.controlM2 ?? 0)
      || (oldRoom?.yieldCellPoints ?? 0) !== (newRoom?.yieldCellPoints ?? 0)
      || (oldRoom?.qualityCellPoints ?? 0) !== (newRoom?.qualityCellPoints ?? 0)
      || (oldRoom?.cycleCostCents ?? 0) !== (newRoom?.cycleCostCents ?? 0)
      || (beforeStation?.waterAreaM2 ?? 0) !== (afterStation?.waterAreaM2 ?? 0)
      || before?.qualityPoints !== after?.qualityPoints || before?.coveredAreaM2 !== after?.coveredAreaM2
      || before?.powerMilliWatts !== after?.powerMilliWatts;
  }
  const affectsNextCycle = occupiedZoneIds.some(zoneId => {
    const before = snapshot?.state.zones.find(zone => zone.id === zoneId);
    const after = quote?.nextState.zones.find(zone => zone.id === zoneId);
    return !!before && !!after && (serviceChanged(zoneId)
      || (snapshot?.state.stationService?.[zoneId]?.hygieneAreaM2 ?? 0) !== (quote?.nextState.stationService?.[zoneId]?.hygieneAreaM2 ?? 0)
      || before.lightingCode !== after.lightingCode || before.airCode !== after.airCode
      || JSON.stringify(before.optionCodes ?? []) !== JSON.stringify(after.optionCodes ?? []));
  });
  const productionEquipmentChanged = !!reservedBefore && !!reservedDraft && (
    reservedBefore.lightingCode !== reservedDraft.lightingCode || reservedBefore.airCode !== reservedDraft.airCode || serviceChanged(reservedBefore.id)
    || [...(reservedBefore.optionCodes ?? [])].sort().join(",") !== [...(reservedDraft.optionCodes ?? [])].sort().join(","));
  const productionInstallationBlocked = productionEquipmentChanged && reservation?.equipmentEditable !== true;
  const payment = getKqWarehousePlanPayment(quote, snapshot?.cashCents ?? 0, snapshot?.migrationCreditCents ?? 0);
  const creditUsed = payment.creditUsedCents;
  const payable = payment.payableCents;
  const affordable = !!snapshot && payment.affordable;
  useEffect(() => {
    if (!zoneCultures || postHarvestView) return;
    const controller = new AbortController();
    void api.request("/api/arena/placard/collection", { cache: "no-store", signal: controller.signal }).then(async response => {
      const body = await response.json();
      if (!response.ok || !Array.isArray(body.ownedBuddieCodes)) throw new Error("Tes Buddies sont momentanément indisponibles.");
      if (!controller.signal.aborted) setBuddies(body);
    }).catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Lecture des Buddies impossible."); });
    return () => controller.abort();
  }, [api, zoneCultures, snapshot, postHarvestView]);
  useEffect(() => api.subscribe(["kq:equipment-updated", "kq:storage-updated", "kq:collection-updated"], () => {
    if (dirty || mutation.current) return;
    void load(undefined, true);
  }), [api, dirty, load]);
  const save = async () => {
    if (!snapshot || !draft || !quote || payable === null || !dirty || saveLocked || fixtureTarget || placementCode || movingBuild || !affordable || adoptionBlocked || productionInstallationBlocked || mutation.current) return false;
    const body = { expectedRevision: snapshot.revision, state: draft, expectedCostCents: quote.totalCostCents };
    const fingerprint = JSON.stringify(body);
    if (saveOutcome === "unknown" && request.current?.fingerprint !== fingerprint) return false;
    if (request.current?.fingerprint !== fingerprint) {
      const key = createClientRequestKey();
      request.current = { fingerprint, key, body: JSON.stringify({ ...body, requestKey: key }) };
    }
    const attempt = request.current;
    mutation.current = true; readVersion.current += 1; setPending(true); setError(""); setPlanSaveError(null); setNotice("");
    let rejected = false, conflict = false;
    try {
      const response = await api.request("/api/arena/placard/warehouse", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: attempt.body, signal: AbortSignal.timeout(20_000) });
      rejected = !response.ok && response.status >= 400 && response.status < 500 && response.status !== 408;
      const result = await response.json();
      conflict = response.status === 409 && result?.requiresPlanReload === true;
      if (!response.ok) throw new Error(result.error || "Cet aménagement n’a pas pu être enregistré.");
      if (!isKqWarehouseState(result.state) || !Number.isSafeInteger(result.revision) || result.revision <= snapshot.revision || !Number.isSafeInteger(result.cashCents) || result.cashCents < 0 || result.productionReservation !== undefined && !isKqProductionReservation(result.productionReservation)) throw new Error("Le reçu est incomplet. Réessaie la même confirmation pour vérifier son résultat.");
      if (mounted.current) {
        setSnapshot({ serverNow: snapshot.serverNow, businessStartedAt: snapshot.businessStartedAt, cutoverAt: snapshot.cutoverAt, ...result }); setDraft(result.state); setPlacementCode(null); setFixtureTarget(null); clearCoverage();
        const placed = pendingPotPlacement.current;
        pendingPotPlacement.current = null;
        if (placed && !api.isTutorial && !activeRuns.some(run => run.zoneId === placed.zoneId && run.stageIndex < 5)) {
          const zone = result.state.zones.find((item: KqWarehouseZone) => item.id === placed.zoneId && item.optionCodes?.includes(placed.code));
          const old = snapshot.state.zones.find(item => item.id === placed.zoneId);
          if (zone && !old?.optionCodes?.includes(placed.code)) {
            if (placed.code === "SIM-SUBSTRATE-01") {
              if (unifiedZone) {
                setManaging(false); setSelectedId(zone.id); setZoneMenuId(zone.id);
                setFocusCropHealth(false); setFocusCropVariety(false); setZoneMenuPage("soil");
              } else setBedTarget({ id: zone.id, name: zone.name });
            }
            else {
              setPotTarget({ id: zone.id, name: zone.name });
              openTargetedShop("substrate");
            }
          }
        }
        if (centralPlacement) { setCentralPlacement(false); setManaging(false); focusCare(); }
        if (directPreparation && !snapshot.state.zones.some(zone => zone.id !== reservation?.zoneId && isKqWarehouseZoneOperational(zone))
          && result.state.zones.some((zone: KqWarehouseZone) => zone.id !== result.productionReservation?.zoneId && isKqWarehouseZoneOperational(zone))) {
          const first = result.state.zones.find((zone: KqWarehouseZone) => zone.id !== result.productionReservation?.zoneId && isKqWarehouseZoneOperational(zone));
          // Adding lighting to an existing bed does not prove that the soil is empty.
          setFirstBed(first ? { id: first.id, step: snapshot.state.zones.some(zone => zone.id === first.id) ? "check" : "fill" } : null);
          setFirstInstallationRevision(result.revision);
          if (firstPurchase && result.receipt?.requestKey === attempt.key && result.receipt?.replayed === false) {
            measureKqGameMilestone("jeu_premier_plan_confirme", attempt.key);
          }
        }
        saveOutcomeRef.current = "idle"; setSaveOutcome("idle");
        const installedDryerEquipment = postHarvestView === "drying"
          ? (result.state.serviceZones as KqWarehouseServiceZone[] | undefined)?.filter(zone =>
            zone.kind === "drying" && !snapshot.state.serviceZones?.some(previous => previous.id === zone.id && previous.deviceCode === zone.deviceCode))
          : undefined;
        if (installedDryerEquipment?.length) {
          setPostHarvestShopOpen(false);
          const debit = payable > 0 ? ` · ${formatKqCash(payable)} prélevés` : "";
          const credit = creditUsed ? ` · ${formatKqCash(creditUsed)} de crédit utilisés` : "";
          const device = installedDryerEquipment.length === 1 ? getKqWarehouseDevice(installedDryerEquipment[0].deviceCode) : undefined;
          const name = device?.name ?? "Matériel";
          const next = installedDryerEquipment.some(zone => getKqDryerAppliance(zone.deviceCode)?.control === "exhaust")
            && !result.state.dryingClimate?.exhaust ? " Active l’extracteur dans Réglages du séchage." : "";
          setNotice(`${name} installé sur le plan${debit}${credit}.${next}`);
          requestAnimationFrame(() => requestAnimationFrame(() => {
            const receipt = savedNotice.current;
            receipt?.scrollIntoView({ block: "nearest", behavior: "instant" });
            receipt?.focus({ preventScroll: true });
          }));
        } else if (postHarvestView && isKqPostHarvestPositionsOnlyChange(snapshot.state, draft, postHarvestView)) {
          setNotice("Emplacements enregistrés · 0 €.");
          requestAnimationFrame(() => page.current?.querySelector<HTMLButtonElement>('[data-dryer-object-handle][data-dryer-last-moved]')?.focus({ preventScroll: true }));
        } else if (postHarvestView === "drying" && quote.dryerExtensionCostCents) {
          const { columns, rows } = getKqPostHarvestDimensions(result.state, "drying");
          const debit = payable > 0 ? `${formatKqCash(payable)} prélevés` : "aucun prélèvement";
          setNotice(`Séchoir agrandi : ${columns * rows} m² · ${debit}${creditUsed ? ` · ${formatKqCash(creditUsed)} de crédit utilisés` : ""}.`);
          requestAnimationFrame(() => requestAnimationFrame(() => {
            const receipt = savedNotice.current;
            receipt?.scrollIntoView({ block: "nearest", behavior: "instant" });
            receipt?.focus({ preventScroll: true });
          }));
        } else {
          setNotice((quote.totalCostCents > 0 ? `Aménagement installé. ${formatKqCash(payable)} prélevés${creditUsed ? ` et ${formatKqCash(creditUsed)} de crédit de reprise utilisés` : ""}.` : "Plan enregistré sans prélèvement.") + (affectsNextCycle ? " Bonus au prochain cycle." : ""));
        }
      }
      request.current = null;
      api.notify("kq:equipment-updated"); api.notify("kq:storage-updated");
      if (productionEquipmentChanged) api.notify("kq:staff-updated");
      if (owner && mounted.current) writeWarehouseDraft(warehouseDraftStorage(), owner, null);
      return true;
    } catch (reason) {
      if (mounted.current) {
        const outcome = conflict ? "conflict" : rejected ? "idle" : "unknown";
        saveOutcomeRef.current = outcome; setSaveOutcome(outcome);
        if (rejected && !conflict) request.current = null;
        setPlanSaveError({ draft, message: reason instanceof Error ? reason.message : "Enregistrement impossible." });
      }
      return false;
    }
    finally { mutation.current = false; if (mounted.current) setPending(false); }
  };

  function updateZone(patch: Partial<KqWarehouseZone & KqWarehouseServiceZone>) {
    if (!selected || locked || (selectedProduction || selectedRun) && Object.keys(patch).some(key => !["lightingCode", "airCode", "optionCodes"].includes(key))) return;
    updateDraft(current => "kind" in selected
      ? { ...current, ...(postHarvestView ? { postHarvestLayout: 1 as const } : {}), serviceZones: (current.serviceZones ?? []).map(zone => zone.id === selected.id ? { ...zone, ...patch } : zone) }
      : { ...current, zones: current.zones.map(zone => zone.id === selected.id ? { ...zone, ...patch } : zone) });
    setNotice("");
  }
  function transformZone(zoneId: string, patch: { x: number; y: number; width: number; height: number }): boolean {
    if (!draft || !editing || locked || lockedZoneIds.includes(zoneId) || !planZones.some(zone => zone.id === zoneId)) return false;
    const next = {
      ...draft,
      zones: draft.zones.map(zone => zone.id === zoneId ? { ...zone, ...patch } : zone),
      ...(draft.serviceZones === undefined ? {} : { serviceZones: draft.serviceZones.map(zone => zone.id === zoneId ? { ...zone, ...patch } : zone) }),
    };
    const validation = validateWarehouseDraft(next, snapshot?.state);
    if (validation.length) { setError(validation[0]); return false; }
    updateDraft(next); setSelectedId(zoneId); setError(""); setNotice("");
    return true;
  }
  function previewPartition(point: Point, newId = "aperçu-paroi") {
    if (!draft || (!movingBuild && placementCode !== "PARTITION")) return null;
    const wallId = movingBuild?.id ?? newId;
    const partitions = draft.partitions ?? [];
    const current = partitions.find(wall => wall.id === wallId);
    const wall: KqWarehousePartition = { id: wallId, ...point, axis: wallAxis ?? current?.axis ?? "x", length: current?.length ?? 1 };
    const state = { ...draft, partitions: current ? partitions.map(item => item.id === wallId ? wall : item) : [...partitions, wall] };
    return { wall, state, error: validateWarehouseDraft(state, snapshot?.state)[0] };
  }
  function placePartition(point: Point) {
    if (!draft || locked || !editing) return;
    const candidate = previewPartition(point, movingBuild?.id ?? createClientRequestKey());
    if (!candidate) return;
    if (candidate.error) { setError(candidate.error); return; }
    const wallId = candidate.wall.id;
    updateDraft(candidate.state); setSelectedId(null); setSelectedPartitionId(wallId); setPlacementCode(null);
    setCellBuild({ point, id: wallId, before: movingBuild?.before ?? draft });
    setMovingBuild(null); setFixtureCell(null); setWallAxis(null); setError(""); setNotice("");
  }
  function selectPartition(id: string) {
    if (!draft || locked || pickedBuddieRef.current || drawingKind) return;
    const wall = draft.partitions?.find(wall => wall.id === id);
    if (!wall) return;
    if (movingBuild) { setFixtureCell({ x: wall.x, y: wall.y }); return; }
    rememberZoneFocus();
    setManaging(true); setSelectedId(null); setSelectedPartitionId(id); setMovingBuild(null);
    setCellBuild({ point: { x: wall.x, y: wall.y }, id, before: draft }); setError(""); setNotice("");
  }
  function updatePartition(patch: Partial<Pick<KqWarehousePartition, "x" | "y" | "axis" | "length">>) {
    if (!draft || !cellBuild?.id || locked) return;
    if (patch.length !== undefined && (!Number.isSafeInteger(patch.length) || patch.length < 1)) return;
    const next = { ...draft, partitions: draft.partitions?.map(wall => wall.id === cellBuild.id ? { ...wall, ...patch } : wall) };
    const issue = validateWarehouseDraft(next, snapshot?.state)[0];
    if (issue) { setError(issue); return; }
    updateDraft(next); setError("");
  }
  function cancelCellBuild() {
    if (locked) return;
    const operation = cellBuild ?? movingBuild;
    if (operation?.before) setDraftState(current => {
      if (current.present === operation.before) return current;
      const index = current.past.lastIndexOf(operation.before);
      return { past: index < 0 ? current.past : current.past.slice(0, index), present: operation.before, future: [] };
    });
    setCellBuild(null); setMovingBuild(null); setFixtureCell(null); setWallAxis(null); setSelectedId(null); setSelectedPartitionId(null); setError(""); restoreZoneFocus();
  }
  function inspectCoverage(kind: WarehouseCoverageSelection["kind"], itemId: string, scroll = false) {
    setRoomEquipmentFocus(undefined);
    setSecurityCoverage(false);
    setCoverageSelection({ kind, id: itemId }); setShowAirCoverage(kind === "air");
    if (kind === "air" || kind === "station") {
      const station = draft?.stationPlacements?.find(item => item.id === itemId);
      setRoom("culture");
      setFloorModule(kind === "air" ? "ventilation" : station?.code === "SIM-HYGIENE-03" ? "cleaning" : "irrigation");
    }
    if (scroll) showDrawingPlan();
  }
  function inspectLighting(zoneId: string, index?: number) {
    setRoomEquipmentFocus(undefined);
    setSelectedId(zoneId);
    setCoverageSelection({ kind: "lighting", id: zoneId, index });
    setShowAirCoverage(false); setSecurityCoverage(false); setRoom("culture"); setFloorModule("production"); setProductionView("selection");
  }
  function finishPlacement(next: KqWarehouseState, zoneId: string) {
    const issue = validateWarehouseDraft(next, snapshot?.state)[0];
    if (issue) { setError(issue); return false; }
    if (snapshot && placementOption && isKqWarehouseLegacyZoneOption(placementOption.code)) {
      try { getKqWarehousePlanQuote(next, snapshot.state); }
      catch (reason) { setError(reason instanceof Error ? reason.message : "La réserve disponible ne couvre pas cette zone."); return false; }
    }
    updateDraft(next); setSelectedId(zoneId); setPlacementCode(null); setPlacementOrigin(null); setError("");
    if (placementOption?.family === "substrate" && next.zones.some(zone => zone.id === zoneId))
      pendingPotPlacement.current = { zoneId, code: placementOption.code };
    setNotice("Placement ajouté au devis.");
    if (placementDevice?.kind === "lighting") {
      inspectLighting(zoneId);
      showDrawingPlan();
    }
    else inspectCoverage("zone", zoneId);
    return true;
  }
  function withSelectedProduct(zone: KqWarehouseZone): KqWarehouseZone {
    if (placementOption) return { ...zone, optionCodes: [
      ...(zone.optionCodes ?? []).filter(code => getKqWarehouseOption(code)?.family !== placementOption.family),
      placementOption.code,
    ] };
    if (placementDevice?.kind === "lighting") return { ...zone, lightingCode: placementDevice.code,
      active: zone.lightingCode === KQ_WAREHOUSE_UNLIT_CODE || zone.active };
    return zone;
  }
  function equipTarget(zone: PlanZone) {
    if (!draft || !drawingKind || locked) return false;
    if ("kind" in zone) {
      if (reservation || zone.kind !== placementDevice?.kind) return false;
      return finishPlacement({ ...draft, serviceZones: draft.serviceZones?.map(item =>
        item.id === zone.id ? { ...item, deviceCode: placementDevice.code } : item) }, zone.id);
    }
    if (drawingKind !== "culture") return false;
    return finishPlacement({ ...draft, zones: draft.zones.map(item => item.id === zone.id ? withSelectedProduct(item) : item) }, zone.id);
  }
  function drawZone(start: Point, end: Point, kind: ZoneKind): boolean {
    if (!draft || locked || !editing || kind !== drawingKind || pickedBuddieRef.current) return false;
    const rectangle = { id: createClientRequestKey(), name: `${ZONE_LABELS[kind]} ${planZones.length + 1}`, x: Math.min(end.x, start.x), y: Math.min(end.y, start.y), width: Math.abs(end.x - start.x) + 1, height: Math.abs(end.y - start.y) + 1 };
    if (kind === "culture") {
      if (!placingBed) return false;
      const zone = withSelectedProduct({ ...rectangle, active: false, lightingCode: KQ_WAREHOUSE_UNLIT_CODE, airCode: "SIM-AIR-01" });
      return finishPlacement({ ...draft, airPlacements: getKqWarehouseAirPlacements(draft), zones: [...draft.zones, zone] }, zone.id);
    }
    if (reservation || placementDevice?.kind !== kind) return false;
    return finishPlacement({ ...draft, serviceZones: [...(draft.serviceZones ?? []), { ...rectangle, kind, deviceCode: placementDevice.code }] }, rectangle.id);
  }
  function showDrawingPlan() {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      workspace.current?.querySelector("[data-warehouse-iso-viewport]")?.scrollIntoView({ block: "center", behavior: "instant" });
      workspace.current?.querySelector<HTMLElement>("[data-warehouse-iso-map]")?.focus({ preventScroll: true });
    }));
  }
  function chooseProduct(code: string) {
    if (!draft || locked) return;
    const placement = kqWarehouseShopPlacement(code);
    if (placement === "unavailable") {
      setError("Cet équipement n’est plus disponible."); return;
    }
    if (code.startsWith("SIM-WATER-") || code.startsWith("SIM-NUTRI-")) {
      setShopOpen(false); openCare({ section: code.startsWith("SIM-NUTRI-") ? "restock" : "manual" }); return;
    }
    const device = getKqWarehouseDevice(code);
    setShopOpen(false); setZoneMenuId(null); setZoneDialogId(null); setCoverageSelection(null); setMovingBuild(null); setCellBuild(null);
    setSelectedPartitionId(null); setFixtureTarget(null); setFixtureCell(null); setWallAxis(null); setPlacementCode(null); setSceneTarget(null);
    setManaging(true); setBuddiesOpen(false); pickBuddie(null); setError(""); setNotice("");
    if (device?.kind === "climate" && device.room === "storage") {
      setRoom("storage"); setStorageEquipmentOpen(true);
      if (!draft.serviceZones?.some(zone => zone.kind === "storage")) {
        setError("Place d’abord un rangement pour climatiser le stockage."); return;
      }
      setStorageClimate(code); return;
    }
    if (roomEquipmentTrial && device && (device.kind === "drying" || device.kind === "storage") && !reservation && onOpenPostHarvest) {
      const destination = device.kind;
      navigateWithDraftGuard(() => onOpenPostHarvest(destination, undefined, code)); return;
    }
    setRoom("culture");
    if (placement === "room-equipment") {
      startFixture({ id: createClientRequestKey(), code, initialCell: placementOrigin ?? undefined }); return;
    }
    if (isKqWarehouseHandlingCode(code)) {
      const existing = draft.handlingPlacements?.find(item => item.code === code);
      startFixture({ id: code, code, initialCell: existing ?? placementOrigin ?? undefined }); return;
    }
    if (isKqWarehouseStationCode(code)) {
      startFixture({ id: createClientRequestKey(), code, initialCell: code === "SIM-HYGIENE-03" ? getKqWarehouseStationEntrance(dimensions) : placementOrigin ?? undefined });
      return;
    }
    if (device?.kind === "air") {
      if (!airPlan) { setError("Corrige le plan avant de placer un ventilateur."); return; }
      startFixture({ id: createClientRequestKey(), code, initialCell: placementOrigin ?? undefined }); return;
    }
    if (reservation && (device?.kind === "drying" || device?.kind === "storage")) {
      setError("Le séchage et le stockage sont réservés à la production commerciale."); return;
    }
    // A lamp or an old module from the reserve can only equip an existing culture.
    if (!draft.zones.length && (device?.kind === "lighting" || (getKqWarehouseOption(code) && placement !== "bed"))) {
      setError("Place d’abord un bac pour y installer ce matériel."); return;
    }
    setPlacementCode(code); setCoverageSelection(null); setShowAirCoverage(false);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const panel = placementPanel.current;
      if (!panel || panel.dataset.warehousePlacement !== code) return;
      if (placement !== "bed" && panel.querySelector("[data-warehouse-build-target]")) {
        panel.scrollIntoView({ block: "start", behavior: "instant" });
        panel.focus({ preventScroll: true });
      } else showDrawingPlan();
    }));
  }
  function placeDevice(device: KqWarehouseDevice) {
    if (!postHarvestView) { chooseProduct(device.code); return; }
    if (locked || reservation || device.kind !== postHarvestView || !device.zoneLayout) return;
    const appliance = getKqDryerAppliance(device.code);
    if (appliance) {
      if (!draft || postHarvestView !== "drying") return;
      const proposal = draftKqDryerAppliance(draft, device.code, createClientRequestKey());
      if (!proposal) { setError("Aucune case libre dans le Séchoir pour cet appareil, ou support de séchage manquant."); return; }
      updateDraft(proposal);
      setError(""); setNotice("Appareil ajouté au devis. Les prochaines récoltes utiliseront le nouveau réglage après confirmation.");
      reviewPlan(); return;
    }
    setPostHarvestPlacementError("");
    setPostHarvestPlacement({ code: device.code, width: 1, height: 1 });
  }
  function stagePostHarvestPlacement() {
    if (!draft || locked || reservation || !postHarvestView || !postHarvestPlacement) return;
    const { width, height, code } = postHarvestPlacement;
    if (![width, height].every(Number.isSafeInteger) || width < 1 || height < 1 || width > dimensions.columns || height > dimensions.rows) {
      setPostHarvestPlacementError("Choisis des dimensions entières et positives."); return;
    }
    const kind = postHarvestView;
    const id = createClientRequestKey();
    const count = (draft.serviceZones ?? []).filter(zone => zone.kind === kind).length;
    // Keep the historical save contract and validate candidate slots against its current layout.
    const next = proposeKqPostHarvestPost(draft, { id, kind, deviceCode: code, width, height, name: `${ZONE_LABELS[kind]} ${count + 1}` },
      candidate => validateWarehouseDraft(candidate, snapshot?.state));
    if (next) {
      updateDraft(next); setSelectedId(id); setPostHarvestPlacement(null); setError(""); setNotice("Poste ajouté au devis.");
      reviewPlan();
      return;
    }
    setPostHarvestPlacementError("Aucun emplacement disponible pour ce format. Essaie une surface plus petite.");
  }
  function startFixture(target: FixtureTarget) {
    clearCoverage();
    setFixtureTarget(target); setFixtureCell(target.initialCell ?? null); setWallAxis(null); setCoverageSelection(null); setSceneTarget(null);
    const roomDevice = getKqRoomEquipmentOffer(target.code);
    if (roomDevice) setSelectedId(null);
    const destinationModule = roomDevice ? "production" : target.code === "SIM-HYGIENE-03" ? "cleaning" : isKqWarehouseStationCode(target.code) ? "irrigation" : isKqWarehouseHandlingCode(target.code) ? "production" : "ventilation";
    setFloorModule(destinationModule); setShowAirCoverage(destinationModule === "ventilation"); setManaging(true); setPlacementCode(null);
    setMovingBuild(null); setSelectedPartitionId(null); setRoom("culture"); setSecurityCoverage(false); pickBuddie(null);
    setError(""); setNotice("");
    showDrawingPlan();
  }
  function previewAirPlacement(point: Point) {
    if (!airPlan || !airTarget) return null;
    const { id, code, mount } = airTarget;
    const previous = airPlan.airPlacements.find(item => item.id === id);
    const placement: KqWarehouseAirPlacement = { id, code, ...point, ...(mount ? { mount } : {}),
      ...(previous?.assetId ? { assetId: previous.assetId } : {}) };
    const placements = airPlan.airPlacements.some(item => item.id === id)
      ? airPlan.airPlacements.map(item => item.id === id ? placement : item) : [...airPlan.airPlacements, placement];
    const state = { ...airPlan, airPlacements: placements };
    return { placement, state, error: validateWarehouseDraft(state, snapshot?.state)[0] };
  }
  function previewStationPlacement(point: Point) {
    if (!stationPlan || !stationTarget) return null;
    const stations = stationPlan.stationPlacements ?? [];
    const before = stations.find(item => item.id === stationTarget.id);
    // Only legacy irrigation stations already on the plan may be moved.
    if (!before && stationTarget.code === "SIM-WATER-03") return null;
    const placement: KqWarehouseStationPlacement = before ? { ...before, ...point } : {
      id: stationTarget.id, code: stationTarget.code, ...point,
    };
    const stationPlacements = stations.some(item => item.id === placement.id)
      ? stations.map(item => item.id === placement.id ? placement : item) : [...stations, placement];
    const state = { ...stationPlan, stationPlacements };
    return { placement, state, error: validateWarehouseDraft(state, snapshot?.state)[0] };
  }
  function previewRoomPlacement(point: Point) {
    if (!draft || !fixtureTarget || !roomTarget) return null;
    const released = fixtureTarget.fromZoneId && snapshot?.cultureEquipment?.assets.find(a => a.zoneId === fixtureTarget.fromZoneId && a.code === fixtureTarget.code);
    const previousRoom = draft.roomEquipment?.find(item => item.id === fixtureTarget.id);
    const assetId = previousRoom?.assetId ?? (released && released.id || undefined);
    const placement = { id: fixtureTarget.id, code: fixtureTarget.code, ...point, ...(assetId === undefined ? {} : { assetId }) };
    const roomEquipment = [...(draft.roomEquipment ?? []).filter(item => item.id !== placement.id), placement];
    const previousZone = draft.zones.find(zone => zone.id === fixtureTarget.fromZoneId);
    if (fixtureTarget.fromZoneId && !previousZone?.optionCodes?.includes(placement.code)) {
      return { state: draft, placement, error: "L’ancien appareil n’est plus affecté à cette zone." };
    }
    const state = { ...draft, roomEquipment, ...(previousZone ? { zones: draft.zones.map(zone => zone.id === previousZone.id
      ? { ...zone, optionCodes: zone.optionCodes?.filter(code => code !== placement.code) } : zone) } : {}) };
    const error = validateKqRoomEquipment(state, dimensions, roomEquipment, snapshot?.tcoPosition ? [snapshot.tcoPosition] : []) ?? validateWarehouseDraft(state, snapshot?.state)[0];
    return { state, placement, error };
  }

  function previewHandlingPlacement(point: Point) {
    if (!draft || !handlingTarget) return null;
    const state = placeKqWarehouseHandling(draft, { code: handlingTarget.code, ...point });
    return { state, error: validateWarehouseDraft(state, snapshot?.state)[0] };
  }
  function cancelFixture() {
    setFixtureTarget(null); setFixtureCell(null); setWallAxis(null); setPlacementOrigin(null); setError("");
    if (centralPlacement) { setCentralPlacement(false); if (!dirty) setManaging(false); focusCare(); }
    else { if (fixtureTarget?.moveFrom?.viewOnly && !dirty) setManaging(false); restoreZoneFocus(); }
  }
  function placeFixture(point: Point) {
    if (locked || !fixtureTarget) return;
    const preview = roomTarget ? previewRoomPlacement(point) : handlingTarget ? previewHandlingPlacement(point) : stationTarget ? previewStationPlacement(point) : previewAirPlacement(point);
    if (!preview) return;
    if (preview.error) { setError(preview.error); return; }
    updateDraft(preview.state); setFixtureTarget(null); setFixtureCell(null); setPlacementOrigin(null); setError("");
    if (roomTarget) {
      setRoomEquipmentFocus(undefined);
      setNotice(fixtureTarget.moveFrom ? "Déplacement ajouté au devis." : `${roomTarget.name} · au devis`);
      reviewPlan(); return;
    }
    if (handlingTarget) {
      setNotice(`${KQ_WAREHOUSE_HANDLING[handlingTarget.code].name} · colonne ${point.x + 1}, ligne ${point.y + 1}.`);
      if (fixtureTarget.moveFrom) reviewPlan(); else restoreZoneFocus(); return;
    }
    if (stationTarget?.code === "SIM-HYGIENE-03") {
      inspectCoverage("station", fixtureTarget.id); setFloorModule("cleaning");
      setNotice("Sas placé à la porte sud dans le brouillon. Confirme le devis pour l’installer.");
      reviewPlan(); return;
    }
    if (stationTarget?.code === "SIM-WATER-03") {
      setCareTarget({ key: Date.now(), section: "network", stationId: fixtureTarget.id }); reviewPlan();
    } else {
      if (fixtureTarget.moveFrom) reviewPlan();
      else { inspectCoverage(stationTarget ? "station" : "air", fixtureTarget.id); restoreZoneFocus(); }
    }
    setNotice("Emplacement ajouté au devis.");
  }
  function removeFixture(kind: "station" | "air" | "handling", id: string) {
    if (!draft || locked) return;
    const next = kind === "station" ? { ...draft, stationPlacements: draft.stationPlacements?.filter(item => item.id !== id) }
      : kind === "handling" ? { ...draft, handlingPlacements: draft.handlingPlacements?.filter(item => item.code !== id) }
      : airPlan ? { ...airPlan, airPlacements: airPlan.airPlacements.filter(item => item.id !== id) } : null;
    if (!next) return;
    const problem = validateWarehouseDraft(next, snapshot?.state)[0];
    if (problem) { setError(problem); return; }
    updateDraft(next);
    setFixtureToStore(null); setFixtureTarget(null); setCoverageSelection(null); setError("");
    setNotice("Retrait dans le brouillon. Le matériel reviendra en réserve à l’enregistrement.");
  }
  function configureZone(zoneId: string) {
    if (locked || pickedBuddieRef.current || lockedZoneIds.includes(zoneId) || !planZones.some(zone => zone.id === zoneId)) return;
    setManaging(true); setSelectedId(zoneId); setSelectedPartitionId(null); setPlacementCode(null); setError(""); setZoneDialogId(zoneId);
  }
  function openZoneMenu(zoneId: string) {
    if (drawingKind || pickedBuddieRef.current || !planZones.some(zone => zone.id === zoneId)) return;
    if (movingBuild) { const zone = planZones.find(zone => zone.id === zoneId)!; setFixtureCell({ x: zone.x, y: zone.y }); return; }
    rememberZoneFocus(zoneId);
    clearCoverage();
    setFloorModule("production"); setProductionView("selection");
    setSelectedId(zoneId); setSelectedPartitionId(null); setZoneMenuId(zoneId); setFocusCropHealth(false); setFocusCropVariety(false);
    const zone = planZones.find(item => item.id === zoneId);
    setZoneMenuPage(unifiedZone && !editing && zone && !("kind" in zone)
      ? growingRuns.some(run => run.zoneId === zoneId) ? "culture" : zone.optionCodes?.includes("SIM-SUBSTRATE-01") ? "soil" : "actions"
      : "actions");
    setError("");
  }
  function rememberZoneFocus(zoneId?: string, directBed = false) {
    const trigger = document.activeElement;
    if (trigger instanceof HTMLElement && workspace.current?.contains(trigger)
      && (!zoneId || trigger.getAttribute("data-plan-crop-hit") === zoneId
        || trigger.getAttribute("data-warehouse-bed-link") === zoneId
        || (!directBed && (trigger.getAttribute("data-grow-pick") === zoneId || trigger.getAttribute("data-warehouse-zone-link") === zoneId)))) {
      zoneOrigin.current = trigger;
      return;
    }
    const zone = zoneId && CSS.escape(zoneId);
    zoneOrigin.current = zone ? workspace.current?.querySelector<HTMLElement>(`button[data-warehouse-bed-link="${zone}"]`)
      ?? page.current?.querySelector<HTMLElement>(`button[data-plan-crop-hit="${zone}"]`)
      ?? page.current?.querySelector<HTMLElement>(`button[data-grow-pick="${zone}"]`) ?? null : null;
  }
  function restoreZoneFocus() {
    requestAnimationFrame(() => {
      const origin = zoneOrigin.current;
      const target = origin?.isConnected && origin.getClientRects().length ? origin
        : workspace.current?.querySelector<HTMLElement>("[data-warehouse-iso-map]");
      target?.focus({ preventScroll: true });
    });
  }
  function closeZoneMenu() {
    if (removalBusy) { closeAfterRemoval.current = true; return; }
    if (careTarget?.zoneId === zoneMenuId) { setCareTarget(null); setZoneHealth(false); }
    setResumeCutawayId(null);
    setZoneMenuId(null); restoreZoneFocus();
    if (initialCultureOpen) onCloseCulture?.();
  }
  function quoteBedUpgrade(zone: PlanZone) {
    if (!draft || !snapshot || locked || dirty || workInProgress || !hasOldBedSupport(zone)
      || lockedZoneIds.includes(zone.id) || !snapshot.state.zones.some(item => item.id === zone.id && hasOldBedSupport(item))) return;
    const wood = "SIM-SUBSTRATE-01";
    const next = { ...draft, zones: draft.zones.map(item => item.id === zone.id
      ? { ...item, optionCodes: [ ...(item.optionCodes ?? []).filter(code => getKqWarehouseOption(code)?.family !== "substrate"), wood ] }
      : item) };
    const issue = validateWarehouseDraft(next, snapshot.state)[0];
    if (issue) { setError(issue); return; }
    try { getKqWarehousePlanQuote(next, snapshot.state); }
    catch (error) { setError(error instanceof Error ? error.message : "Impossible de préparer le devis du bac."); return; }
    rememberZoneFocus();
    setZoneMenuId(null);
    setSelectedId(zone.id);
    pendingPotPlacement.current = { zoneId: zone.id, code: wood };
    updateDraft(next);
    setNotice("Bac de sol vivant ajouté au devis. Rien n’est débité avant ta confirmation.");
    reviewPlan();
  }
  function furnishZone() {
    if (menuZone) openZoneEquipment(menuZone);
  }
  function openZoneEquipment(zone: PlanZone) {
    if (locked) return;
    const scoped = spacesOn ? { id: zone.id, label: (draft ? getKqZoneIdentity(draft, zone.id)?.label : undefined) ?? zone.name,
      kind: "kind" in zone ? zone.kind : "culture" as const } : undefined;
    setZoneMenuId(null); setSelectedId(zone.id); setPlacementCode(null); setCoverageSelection(null);
    if (!scoped) setManaging(true);
    setShopVisit(current => ({ id: current.id + 1, department: "kind" in zone ? zone.kind : "lighting", zone: scoped }));
    setShopOpen(true);
  }
  function showZoneBuddies() {
    if (!menuZone || "kind" in menuZone || selectedLocked) return;
    setZoneMenuPage("buddies"); setNotice("");
    requestAnimationFrame(() => page.current?.querySelector<HTMLButtonElement>("[data-warehouse-zone-buddies] [data-buddie-select]:not(:disabled)")?.focus({ preventScroll: true }));
  }
  function movePostHarvestObject(zoneId: string, cell: KqDryerCell) {
    if (!draft || locked || reservation || !postHarvestView) return false;
    const planZone = draft.serviceZones?.find(zone => zone.id === zoneId);
    if (!planZone || !snapshot?.state.serviceZones?.some(zone => zone.id === zoneId && zone.deviceCode === planZone.deviceCode)) return false;
    const candidate = previewKqPostHarvestObjectMove(draft, zoneId, cell, postHarvestView);
    if (!candidate || validateWarehouseDraft(candidate, snapshot?.state).length) return false;
    updateDraft(candidate);
    setError("");
    setNotice("");
    return true;
  }
  function editServiceZone(zoneId: string) {
    if (locked || reservation || !draft?.serviceZones?.some(zone => zone.id === zoneId && (!postHarvestView || zone.kind === postHarvestView))) return;
    setManaging(true); setRoom(postHarvestView ?? "culture"); setSelectedId(zoneId); setSelectedPartitionId(null); setPlacementCode(null); setError(""); setZoneDialogId(zoneId);
  }
  function upgradeServiceZone(zoneId: string, deviceCode: string) {
    const zone = draft?.serviceZones?.find(item => item.id === zoneId);
    const device = getKqWarehouseDevice(deviceCode);
    if (locked || reservation || !zone || !device?.zoneLayout || device.kind !== zone.kind || postHarvestView && postHarvestView !== zone.kind) return;
    updateDraft(current => ({ ...current, ...(postHarvestView ? { postHarvestLayout: 1 as const } : {}), serviceZones: current.serviceZones?.map(item => item.id === zoneId ? { ...item, deviceCode } : item) }));
    setError(""); setNotice("Amélioration ajoutée au devis. Installe-la pour l’appliquer.");
  }
  function expandDryer() {
    if (locked || reservation || postHarvestView !== "drying" || !draft?.floor || !snapshot?.state || draft.dryerBays !== snapshot.state.dryerBays || (draft.dryerBays ?? 0) >= KQ_DRYER_MAX_BAYS) return;
    updateDraft(current => ({ ...current, postHarvestLayout: 1, serviceZones: current.serviceZones ?? [], dryerBays: (current.dryerBays ?? 0) + 1 }));
    setError("");
    reviewPlan();
  }
  function setDryingClimate(settings: KqDryingClimateSettings) {
    if (locked || reservation || postHarvestView !== "drying" || !draft?.serviceZones?.some(zone => zone.kind === "drying")) return;
    updateDraft(current => ({ ...current, postHarvestLayout: 1, dryingClimate: settings }));
    setError(""); setNotice("Réglages prêts à enregistrer pour les prochaines récoltes.");
  }
  function setStorageClimate(code: string | null) {
    if (locked || code && (getKqWarehouseDevice(code)?.kind !== "climate" || getKqWarehouseDevice(code)?.room !== "storage")) return;
    updateDraft(current => {
      const next = { ...current, ...(postHarvestView && current.serviceZones !== undefined ? { postHarvestLayout: 1 as const } : {}) };
      if (code) next.storageClimateCode = code;
      else delete next.storageClimateCode;
      return next;
    });
    setError(""); setNotice(code ? "Climatisation ajoutée au devis. Enregistre pour l’appliquer à la conservation." : "Retrait ajouté au devis.");
    if (postHarvestView) reviewPlan();
  }
  async function confirmZone() {
    const zoneId = zoneDialogId;
    if (!zoneId || saveLocked || !!selectedProduction) return;
    if (!dirty || await save()) setZoneDialogId(current => current === zoneId ? null : current);
  }
  function removeSelectedZone() {
    if (!draft || !selected || selectedLocked) return;
    const next = "kind" in selected ? { ...draft, serviceZones: (draft.serviceZones ?? []).filter(zone => zone.id !== selected.id) } : { ...draft, zones: draft.zones.filter(zone => zone.id !== selected.id) };
    if ("kind" in selected && !next.serviceZones?.some(zone => zone.kind === "storage")) delete next.storageClimateCode;
    if ("kind" in selected && !next.serviceZones?.some(zone => zone.kind === "drying" && !getKqDryerAppliance(zone.deviceCode))) {
      delete next.dryingClimate;
      next.serviceZones = next.serviceZones?.filter(zone => !getKqDryerAppliance(zone.deviceCode));
    } else if (getKqDryerAppliance("deviceCode" in selected ? selected.deviceCode : null) && next.dryingClimate) {
      next.dryingClimate = normalizeKqDryerSwitches(next.dryingClimate, getKqDryerAppliances(next));
    }
    if (!("kind" in selected) && next.stationPlacements) next.stationPlacements = next.stationPlacements.map(item => item.zoneIds?.includes(selected.id)
      ? { ...item, zoneIds: item.zoneIds.filter(zoneId => zoneId !== selected.id) } : item);
    updateDraft(next);
    setPlacementCode(null); setError(""); setNotice("");
    setSelectedId(null); setZoneDialogId(null); setZoneMenuId(null);
    restoreZoneFocus();
  }
  function acceptZoneRemoval(value: KqWarehouseViewSnapshot, receipt: KqWarehouseRemovalReceipt) {
    setSnapshot(current => ({ serverNow: current?.serverNow, businessStartedAt: current?.businessStartedAt, cutoverAt: current?.cutoverAt, ...value })); setDraft(value.state); setSelectedId(null); setZoneMenuId(null); setZoneDialogId(null);
    setPlacementCode(null); setError(""); setStaleDraft(null);
    setNotice(`Zone supprimée. ${receipt.soldCount ? `${formatKqCash(receipt.resaleCents)} versés au portefeuille. ` : ""}${receipt.keptCount ? `${receipt.keptCount} élément${receipt.keptCount > 1 ? "s" : ""} conservé${receipt.keptCount > 1 ? "s" : ""} en réserve.` : ""}`);
    restoreZoneFocus();
    if (owner) writeWarehouseDraft(warehouseDraftStorage(), owner, null);
    api.notify("kq:equipment-updated"); api.notify("kq:storage-updated");
  }
  function changeRemovalBusy(value: boolean) {
    mutation.current = value;
    readVersion.current += 1;
    setRemovalBusy(value);
    if (!value && closeAfterRemoval.current) { closeAfterRemoval.current = false; setZoneMenuId(null); restoreZoneFocus(); }
  }
  function selectZone(zone?: PlanZone) {
    if (pickedBuddieRef.current) {
      assignBuddie(pickedBuddieRef.current, zone);
      return;
    }
    setSelectedId(zone?.id ?? null);
    setSelectedPartitionId(null);
    if (zone && (editing || api.isTutorial || unifiedZone && !("kind" in zone))) { openZoneMenu(zone.id); return; }
    setZoneMenuId(null);
    if (!editing) {
      clearCoverage(); setRoom(zone && "kind" in zone ? zone.kind : "culture"); setFloorModule("production");
      setProductionView(zone ? "selection" : "priorities");
    }
  }
  function pickBuddie(code: string | null) {
    if (code && (!showBuddieDock || !buddiesOpen)) return;
    pickedBuddieRef.current = code;
    setPickedBuddie(code);
    if (code) { setPlacementCode(null); setFixtureTarget(null); setCoverageSelection(null); }
    else setBuddieDrop(null);
  }
  function placementError(code: string, zone?: PlanZone, fromMenu = false): string {
    if ((fromMenu ? zoneMenuPage !== "buddies" || zoneMenuId !== zone?.id : !showBuddieDock || !buddiesOpen) || locked || mutation.current) return "Placement momentanément indisponible.";
    if (!buddies?.ownedBuddieCodes.includes(code)) return "Ce Buddie ne figure pas dans ta collection.";
    if (!buddies.buddieRotation) return "La disponibilité des Buddies doit être vérifiée.";
    if (activeRuns.some(run => run.buddieCode === code)) return "Ce Buddie est déjà en culture.";
    if (getKqBuddieRotationRemaining(code, buddies.buddieRotation?.recentBuddieCodes ?? [])) return "Ce Buddie est encore en rotation.";
    if (!zone || "kind" in zone) return "Dépose la carte dans une zone de culture.";
    if (zone.id === reservation?.zoneId) return "Cette zone est réservée à la production autonome.";
    if (draft?.zones.some(item => item.id === reservation?.zoneId && item.buddieCode === code)) return "Ce Buddie reste affecté à la zone réservée au personnel. Libère cette zone dans Personnel avant de le déplacer.";
    if (occupiedZoneIds.includes(zone.id)) return "Cette zone est déjà en culture.";
    return "";
  }
  function assignBuddie(code: string, zone?: PlanZone, fromMenu = false) {
    const problem = placementError(code, zone, fromMenu);
    if (problem) { setNotice(problem); return; }
    const target = zone as KqWarehouseZone;
    updateDraft(current => ({ ...current, zones: current.zones.map(item => {
      if (item.id === target.id) return { ...item, buddieCode: code };
      if (item.buddieCode !== code) return item;
      const freed = { ...item };
      delete freed.buddieCode;
      return freed;
    }) }));
    const identity = draft ? getKqZoneIdentity(draft, target.id) : null;
    setSelectedId(target.id); setError(""); setNotice(`Buddie affecté à la ${(identity?.label ?? "zone").toLowerCase()}. Enregistre pour valider.`);
    pickBuddie(null);
    if (fromMenu) setManaging(true);
  }
  function zoneAtPointer(point: Point): PlanZone | undefined {
    const viewport = workspace.current?.querySelector("[data-warehouse-iso-map]");
    const hit = document.elementFromPoint(point.x, point.y);
    if (!viewport || !hit || !viewport.contains(hit)) return;
    for (const polygon of viewport.querySelectorAll<SVGPolygonElement>("[data-grow-floor-zone]")) {
      const matrix = polygon.getScreenCTM();
      if (matrix && polygon.isPointInFill(new DOMPoint(point.x, point.y).matrixTransform(matrix.inverse()))) {
        const zoneId = polygon.dataset.growFloorZone;
        return planZones.find(zone => zone.id === zoneId);
      }
    }
  }
  function dragBuddie(point: Point | null) {
    if (!point) { setBuddieDrop(null); return; }
    const zone = zoneAtPointer(point);
    const next = { zoneId: zone?.id ?? null, allowed: !!pickedBuddieRef.current && !placementError(pickedBuddieRef.current, zone) };
    setBuddieDrop(current => current?.zoneId === next.zoneId && current?.allowed === next.allowed ? current : next);
  }
  function dropBuddie(code: string, point: Point) {
    assignBuddie(code, zoneAtPointer(point));
  }
  function resetDraft() {
    if (pending || saveOutcome !== "idle" || !snapshot) return;
    setDraft(snapshot.state); setStaleDraft(null); setPlacementCode(null); setFixtureTarget(null); setCellBuild(null); setMovingBuild(null);
    setFixtureCell(null); setPlacementOrigin(null); setSceneTarget(null); setSelectedPartitionId(null); clearCoverage(); setError(""); setNotice("Modifications du plan annulées.");
    if (!snapshot.state.zones.some(zone => zone.id === selectedId) && !snapshot.state.serviceZones?.some(zone => zone.id === selectedId)) setSelectedId(null);
  }
  function restoreDraftStep(direction: "past" | "future") {
    if (locked || fixtureTarget || placementCode || movingBuild || cellBuild) return;
    setDraftState(current => {
      const next = current[direction].at(-1);
      if (!next || !current.present) return current;
      return direction === "past"
        ? { past: current.past.slice(0, -1), present: next, future: [...current.future, current.present] }
        : { past: [...current.past, current.present], present: next, future: current.future.slice(0, -1) };
    });
    setSelectedId(null); setSceneTarget(null); setSelectedPartitionId(null); clearCoverage(); setError("");
    setNotice(direction === "past" ? "Dernière modification annulée." : "Modification rétablie.");
  }
  function continueLeaving() {
    if (mutation.current || saveOutcomeRef.current === "unknown") return;
    if (!pendingLeave) return;
    const action = pendingLeave;
    navigateAfterOverlays(() => { setPendingLeave(null); action(); });
  }
  function clearCoverage() {
    setRoomEquipmentFocus(undefined);
    setCoverageSelection(null); setShowAirCoverage(false); setSecurityCoverage(false);
  }
  function openModule(next: KqWarehouseModule) {
    if (workshopBusy || storageBusy || securityBusy || preparations.irrigationPreparing) return;
    if (!postHarvestView && onOpenPostHarvest && (next === "drying" || next === "storage")) {
      navigateWithDraftGuard(() => onOpenPostHarvest(next)); return;
    }
    const nextRoom = next === "drying" || next === "storage" || next === "processing" ? next : "culture";
    setBuddiesOpen(false);
    pickBuddie(null);
    setPlacementCode(null);
    setFixtureTarget(null);
    setFixtureCell(null); setPlacementOrigin(null); setSceneTarget(null);
    setMovingBuild(null);
    setRoomEvent(null); clearCoverage();
    if (nextRoom === "culture") {
      if (next === "irrigation" && !dirty) setManaging(false);
      setFloorModule(next as KqWarehouseFloorModule);
      if (next === "production") setProductionView("timeline");
    }
    if (nextRoom === "drying" || nextRoom === "storage") {
      const stations = draft?.serviceZones?.filter(zone => zone.kind === nextRoom);
      setSelectedId(stations?.find(zone => zone.id === selectedId)?.id ?? stations?.[0]?.id ?? null);
    }
    setRoom(nextRoom);
    if (nextRoom === "processing") requestAnimationFrame(() => {
      workshopActions.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus({ preventScroll: true });
    });
  }

  function focusContext() {
    requestAnimationFrame(() => {
      context.current?.focus({ preventScroll: true });
      if (window.matchMedia("(max-width: 680px)").matches) context.current?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }
  function selectProductionZone(zoneId: string) {
    openModule("production"); setProductionView("selection"); setSelectedId(zoneId);
    setRoomEvent({ id: `inspect:${zoneId}`, zoneId, gesture: "inspect" });
  }
  function selectCamera(id: string | null) {
    setRoomEquipmentFocus(undefined);
    setCameraId(id); setCoverageSelection(null); setShowAirCoverage(false);
  }
  function openCamera(id?: string) {
    if (workshopBusy || storageBusy || securityBusy || preparations.irrigationPreparing || fixtureTarget || placementCode) return;
    setRoom("culture"); setFloorModule("security"); selectCamera(id ?? null); setSecurityCoverage(!!id); focusContext();
  }
  function setMode(amend: boolean) {
    if (workshopBusy || storageBusy || securityBusy || preparations.irrigationPreparing || pending || !amend && dirty) return;
    setManaging(amend); setBuddiesOpen(false); pickBuddie(null); setSceneTarget(null); setRoomEvent(null);
    if (amend) {
      setRoom("culture");
      if (floorModule === "production") setProductionView("selection");
      if (!selectedId) setSelectedId(draft?.zones[0]?.id ?? draft?.serviceZones?.[0]?.id ?? null);
    } else {
      setPlacementCode(null); setFixtureTarget(null); setMovingBuild(null); setSelectedPartitionId(null);
      setProductionView(selectedId ? "selection" : "priorities");
      if (postHarvestView) setRoom(postHarvestView);
    }
  }

  function inspectRoomStation(id: string) {
    const station = snapshot?.state.serviceZones?.find(zone => zone.id === id);
    if (room === "culture" && (pickedBuddieRef.current || !station)) {
      selectZone(planZones.find(zone => zone.id === id));
      return;
    }
    const growingRun = !station && activeRuns.find(run => run.zoneId === id && run.stageIndex < 5);
    setRoomEvent(growingRun ? { id: `inspect:${growingRun.runId}`, zoneId: id, gesture: "inspect" } : null);
    setSelectedId(id);
    setRoom(station?.kind ?? "culture");
    if (!station) { setFloorModule("production"); setProductionView("selection"); }
    clearCoverage();
  }
  const currentService = room === "drying" || room === "storage"
    ? snapshot?.state.serviceZones?.find(zone => zone.id === selectedId && zone.kind === room)
      ?? snapshot?.state.serviceZones?.find(zone => zone.kind === room)
    : undefined;
  function openWorkshopShop(code?: string, fromExtraction = false) {
    if (code === "COMPUTER") return;
    setResumeExtraction(fromExtraction); setWorkshopTab("machines"); setWorkshopEquipmentCode(code); setWorkshopShop(true);
  }
  function closeWorkshopShop() {
    setWorkshopShop(false);
    if (resumeExtraction) { setResumeExtraction(false); setWorkshopTab("extracts"); }
    requestAnimationFrame(() => {
      const tab = workshopActions.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
      tab?.focus();
    });
  }
  function openTargetedShop(department: KqWarehouseDepartment, equipmentCode?: string) {
    if (postHarvestView) { setPostHarvestShopOpen(true); return; }
    if (department === "nutrition") {
      openCare({ section: "restock", productCode: equipmentCode }); return;
    }
    rememberZoneFocus();
    setShopVisit(current => ({ id: current.id + 1, department, equipmentCode }));
    setShopOpen(true);
  }
  const openShop = () => {
    if (room === "processing") { openWorkshopShop(); return; }
    openTargetedShop(getKqWarehouseDepartment(room));
  };
  const demand = snapshot?.salesGramsPerDay;
  const stock = snapshot?.stockGrams;
  const storageReserved = snapshot?.storageReservedGrams ?? stock;
  const reservedHarvest = snapshot?.reservedHarvestGrams ?? 0;
  const savedStorageCapacity = snapshot ? getKqWarehouseSummary(snapshot.state).storageCapacityGrams : 0;
  const savedActualStorageCapacity = snapshot?.storageCapacityGrams ?? savedStorageCapacity;
  const storageCapacity = summary ? draft?.serviceZones !== undefined ? summary.storageCapacityGrams : savedActualStorageCapacity + summary.storageCapacityGrams - savedStorageCapacity : 0;
  const adoptingServicePlan = !!snapshot && snapshot.state.serviceZones === undefined && draft?.serviceZones !== undefined;
  const storageMaterials = (state?: KqWarehouseState | null) => [...new Set(state?.serviceZones?.filter(zone => zone.kind === "storage").map(zone => zone.deviceCode))].sort().join("|");
  const reallocatingStorage = adoptingServicePlan || storageMaterials(draft) !== storageMaterials(snapshot?.state);
  const requiredStorage = reallocatingStorage ? stock : storageReserved;
  const adoptionBlocked = typeof requiredStorage === "number" && Math.max(0, requiredStorage - storageCapacity) > Math.max(0, requiredStorage - savedActualStorageCapacity);
  const selectedCapacity = zoneQuote ? "capacityGrams" in zoneQuote ? zoneQuote.capacityGrams : zoneQuote.estimatedHarvestGrams : 0;
  const selectedCapacityPerM2 = zoneQuote ? "capacityGramsPerM2" in zoneQuote ? zoneQuote.capacityGramsPerM2 : selectedCapacity / zoneQuote.areaM2 : 0;
  const firstPurchase = Boolean(snapshot && draft && proposeFirstWarehousePlan(snapshot.state) && draft.zones.some(zone => zone.id === "premiere-zone"));
  const installLabel = saveOutcome === "unknown" ? "Vérifier / réessayer la confirmation" : payable === null ? "Devis à vérifier" : payable > 0 ? `${firstPurchase ? "Acheter et installer" : quote?.dryerExtensionCostCents ? "Confirmer les travaux" : "Installer le plan"} · ${formatKqCash(payable)}` : "Enregistrer le plan · 0 €";
  const draftClimateCost = draft ? getKqWarehouseStorageClimateQuote(draft).monthlyCents : 0;
  const installedClimateCost = snapshot ? getKqWarehouseStorageClimateQuote(snapshot.state).monthlyCents : 0;
  const protectionLot = storage?.lots.find(lot => lot.flowerId === protectionFlowerId);
  const protectionUnits = protectionLot?.projection.capacity?.overflowUnits;
  const protectionKnown = !storageError && typeof protectionUnits === "number" && Number.isFinite(protectionUnits) && protectionUnits >= 0;

  const shouldReadLots = !api.isTutorial && (postHarvestView === "drying"
    || (activeModule === "production" && !editing && typeof stock === "number" && stock > 0));
  useEffect(() => {
    if (!shouldReadLots) return;
    const controller = new AbortController();
    let latest: { snapshot: KqStorageSnapshot; received: number } | null = null;
    const poll = startArenaVisiblePolling(async () => {
      try {
        const response = await api.request("/api/arena/placard/storage", { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]) });
        const result = await response.json();
        if (!response.ok || !Array.isArray(result.lots) || !Number.isFinite(Date.parse(result.serverNow))) throw new Error("Échéances d’affinage indisponibles.");
        if (!controller.signal.aborted) { latest = { snapshot: result, received: performance.now() }; acceptStorage(result); }
      } catch {
        if (!controller.signal.aborted) setStorageError("Échéances d’affinage indisponibles.");
      }
    }, () => getKqStorageRefreshDelay(latest?.snapshot ?? null, latest ? performance.now() - latest.received : 0));
    const unsubscribe = api.subscribe(["kq:storage-updated", "arena:progress-updated"], () => void poll.refresh());
    return () => { controller.abort(); poll(); unsubscribe(); };
  }, [acceptStorage, api, shouldReadLots]);

  const transferDriedLot = async (lot: KqDryingTransfer) => {
    if (transferLock.current || dirty || pending || storageError || !storage || storage.capacity.freeUnits < lot.units) return;
    transferLock.current = true;
    setTransferBusy(true);
    setTransferError("");
    setTransferErrorFlowerId(lot.flowerId);
    setTransferReceipt(null);
    setUncertainTransfer(null);
    saveTransferHint({ flowerId: lot.flowerId, units: lot.units, savedAt: Date.now() });
    try {
      const response = await api.request("/api/arena/placard/storage", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "transfer-dried", flowerId: lot.flowerId }),
        signal: AbortSignal.timeout(20_000),
      });
      const reply = await response.json() as Partial<KqDryingTransferReceipt> & { error?: string };
      if (!response.ok && response.status < 500) {
        if (mounted.current) {
          saveTransferHint(null);
          setTransferError(reply.error ?? "Le lot n’a pas pu être transféré.");
        }
        return;
      }
      if (!response.ok || reply.flowerId !== lot.flowerId || reply.units !== lot.units || !reply.transferredAt || !Number.isFinite(Date.parse(reply.transferredAt))) {
        throw new Error("Transfert non confirmé. Actualise la liste ou réessaie.");
      }
      if (!api.isTutorial && reply.replayed === false) void measureKqGameMilestone("jeu_transfert_confirme", `${reply.flowerId}:${reply.transferredAt}`);
      if (mounted.current) setTransferReceipt({ flowerId: reply.flowerId, units: reply.units, transferredAt: reply.transferredAt });
    } catch {
      if (mounted.current) setUncertainTransfer({ flowerId: lot.flowerId, units: lot.units, before: storage });
    } finally {
      transferLock.current = false;
      if (mounted.current) setTransferBusy(false);
      api.notify("kq:storage-updated");
    }
  };

  const workInProgress = transferBusy || pending || workshopBusy || storageBusy || securityBusy || !!preparations.irrigationPreparing;
  const recordPostHarvestRepair = useCallback((report: RoomLifeReport) => {
    // The adapter requests a new plan. An asset replacement unmounts the old card:
    // keep the confirmed receipt in the parent, independent of the refresh.
    if (report.paidCents === undefined) return;
    acceptWallet(report.cashCents);
    if (!report.replacedAssetId) return;
    setNotice(`Remplacement confirmé · ${formatKqCash(report.paidCents)} prélevés. Appareil neuf installé, ancien en panne rangé en réserve.`);
    requestAnimationFrame(() => {
      savedNotice.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
      savedNotice.current?.focus({ preventScroll: true });
    });
  }, [acceptWallet]);
  function openPostHarvestService(assetId: string) {
    setPostHarvestShopOpen(false);
    requestAnimationFrame(() => {
      const card = Array.from(page.current?.querySelectorAll<HTMLDetailsElement>("[data-warehouse-wide-activity] [data-postharvest-life]") ?? [])
        .find(item => item.dataset.postharvestLife === assetId);
      if (!card) { setError("Installation modifiée. Vérifie le matériel de la pièce."); return; }
      const group = card.parentElement?.closest("details");
      if (group) group.open = true;
      card.open = true;
      card.scrollIntoView({ block: "start", behavior: "instant" });
      card.querySelector("summary")?.focus({ preventScroll: true });
    });
  }
  const postHarvestMaintenance = roomLife ? { adapter: roomLife, onReport: recordPostHarvestRepair,
    disabled: dirty || locked || workInProgress || !!reservation || loading || saveOutcome !== "idle" } : undefined;
  const linkedZoneId = initialZoneId ?? (initialCultureRunId ? activeRuns.find(run => run.runId === initialCultureRunId || run.leaderRunId === initialCultureRunId)?.zoneId
    ?? snapshot?.completedRuns?.find(run => run.runId === initialCultureRunId)?.zoneId : undefined);
  const freeBed = initialFreeBed && unifiedZone && !linkedZoneId && !initialCultureRunId && !initialCultureOpen
    && !initialShopOpen && !initialCare && !initialEquipmentCode && !postHarvestView && snapshot && zoneCultures
    && !loading && !error && !dirty && !staleDraft && !editing && !workInProgress && !locked && !menuZone && !shopOpen
    ? getSingleFreeBed(snapshot.state.zones, lockedZoneIds, isKqWarehouseZoneOperational)
    : undefined;
  const directBedZone = linkedZoneId ? snapshot?.state.zones.find(zone => zone.id === linkedZoneId) : freeBed;
  const directBedDestination = directBedZone ? getKqWarehouseBedDestination(directBedZone.optionCodes,
    growingRuns.find(run => run.zoneId === directBedZone.id), reservation?.zoneId === directBedZone.id) : null;
  useEffect(() => {
    if (!spacesOn || (!initialCultureOpen && (editing || initialCare || initialShopOpen || locked || workInProgress))
      || !directBedZone || !directBedDestination || focusedInitialZone.current) return;
    if (initialCultureCare && supportKey && !bedCareResolved) return;
    const frame = requestAnimationFrame(() => {
      focusedInitialZone.current = true;
      setSelectedId(directBedZone.id);
      if (unifiedZone) {
        setUnscopedCulture(false);
        setZoneMenuId(directBedZone.id);
        if (initialCultureCare && !locked && !editing && growingRuns.some(run => run.zoneId === directBedZone.id && run.stageIndex < 5 && !run.campaignId)) {
          if (careInsideCutaway && supportZoneId === directBedZone.id) {
            setZoneMenuPage("soil"); setResumeCutawayId(directBedZone.id);
            return;
          }
          zoneCareReturn.current = "culture";
          setCareTarget({ key: 0, zoneId: directBedZone.id, section: "object", kind: "water" });
          setZoneHealth(true);
          setZoneMenuPage("care");
        } else {
          setZoneMenuPage(initialCultureOpen || growingRuns.some(run => run.zoneId === directBedZone.id)
            ? "culture" : directBedDestination === "soil" ? "soil" : "actions");
        }
      } else if (directBedDestination === "care") {
        setCareTarget({ key: 0, zoneId: directBedZone.id, section: "object", kind: "water" });
      } else if (directBedDestination === "soil") {
        setBedTarget({ id: directBedZone.id, name: directBedZone.name });
      } else {
        setZoneMenuId(directBedZone.id);
        setZoneMenuPage("actions");
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [spacesOn, editing, initialCare, initialShopOpen, locked, workInProgress, directBedZone, directBedDestination, initialCultureOpen, initialCultureCare, unifiedZone, growingRuns, supportKey, supportZoneId, bedCareResolved, careInsideCutaway]);
  const guidePlanReady = !api.isTutorial && !!snapshot && !loading && !error && saveOutcome === "idle";
  const refreshDice = useCallback(() => load(undefined, true), [load]);
  const guideCleanPlan = guidePlanReady && !dirty;
  const calendarOrigin = snapshot?.businessStartedAt ?? preparations.state?.calendarOrigin;
  const sampledTime = [snapshot?.serverNow, preparations.state?.serverNow, storage?.serverNow, orders.state?.serverNow]
    .filter((time): time is string => !!time && Number.isFinite(Date.parse(time)))
    .sort((a,b) => Date.parse(b) - Date.parse(a))[0];
  const [clockSample, setClockSample] = useState<{ sampledTime: string; now: number } | null>(null);
  useEffect(() => {
    if (!sampledTime) return;
    const start = Date.parse(sampledTime);
    if (!Number.isFinite(start)) return;
    const received = performance.now();
    const tick = () => { if (!document.hidden) setClockSample({ sampledTime, now: start + performance.now() - received }); };
    const timer = window.setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [sampledTime]);
  const serverTime = clockSample && clockSample.sampledTime === sampledTime ? clockSample.now : Date.parse(sampledTime ?? "");
  const cultivationClock = getKqCultivationClock(serverTime, snapshot?.cutoverAt);
  const calendar = calendarOrigin && Number.isFinite(Date.parse(calendarOrigin)) && cultivationClock
    ? getKqFarmDate(calendarOrigin, serverTime, cultivationClock.cutoverMs) : null;
  const cleaning = preparations.state?.cleaning;
  const cleaningStep = cleaning?.vacuum.pending ? "vacuum" : cleaning?.mop.pending ? "mop" : undefined;
  const cleaningPending = cleaningStep ? cleaning?.[cleaningStep].pending : null;
  const currentSecurity = securitySnapshot?.layoutRevision === snapshot?.revision ? securitySnapshot : null;
  const monitoring = currentSecurity?.monitoring;
  const paidUntil = Date.parse(monitoring?.paidUntil ?? "");
  const alerts: KqWarehouseAlert[] = [];
  const storedGrams = snapshot?.storageReservedGrams;
  const harvestReservation = snapshot?.reservedHarvestGrams;
  const availableStorage = typeof storedGrams === "number" && (!snapshot?.activeRun || typeof harvestReservation === "number")
    ? savedActualStorageCapacity - storedGrams - (harvestReservation ?? 0) : null;
  const outage = activeRuns.find(run => run.powerOutage);
  const scheduledCleaning = !cleaningPending && cleaning && Number.isFinite(serverTime) ? [cleaning.vacuum, cleaning.mop]
    .filter(step => step.completedAt).map(step => step.expiresAt ? Date.parse(step.expiresAt) : serverTime).filter(Number.isFinite) : [];
  const cleaningDeadline = Math.min(...scheduledCleaning);
  const airGap = growingRuns.find(run => run.zoneId && installedAir?.zones[run.zoneId] && installedAir.zones[run.zoneId].coveredAreaM2 < installedAir.zones[run.zoneId].areaM2)?.zoneId;
  const airGapCoverage = airGap ? installedAir?.zones[airGap] : undefined;
  if (outage) alerts.push({ id: "power", level: "urgent", title: "Coupure en culture", detail: "Cette culture subit une coupure de courant. Reprends le cycle pour traiter l’incident.", action: "Voir la culture", module: "production", zoneId: outage.zoneId ?? undefined });
  if (availableStorage !== null && availableStorage < 0) alerts.push({ id: "storage", level: "urgent", title: "Stockage saturé", detail: `${mass(-availableStorage)} dépassent la capacité des contenants et de la réserve prévue pour les cultures.`, action: "Gérer le stockage", module: "storage" });
  if (cleaningDeadline <= serverTime + KQ_GAME_DAY_MS) alerts.push({ id: "cleaning", level: "soon", title: cleaningDeadline <= serverTime ? "Préparation de nettoyage expirée" : "Nettoyage à renouveler", detail: "Au prochain semis, le bonus des passages arrivés à échéance ne s’appliquera plus.", action: "Ouvrir le nettoyage", module: "cleaning" });
  if (monitoring && (monitoring.status === "suspended" || monitoring.status === "active" && paidUntil <= serverTime + KQ_GAME_DAY_MS)) alerts.push({ id: "security", level: "soon", title: monitoring.status === "suspended" ? "Télésurveillance suspendue" : "Télésurveillance bientôt à échéance", detail: monitoring.status === "suspended" ? "Vérifie le tarif et l’échéance avant de réactiver le service." : "Vérifie le tarif et la trésorerie avant le renouvellement.", action: "Gérer le service", module: "security" });
  if (savedPlan && airGap && airGapCoverage) alerts.push({ id: "air", level: "soon", title: "Extraction d’air à vérifier", detail: `${getKqZoneIdentity(savedPlan, airGap)?.label ?? "Culture"} · ${airGapCoverage.coveredAreaM2} sur ${airGapCoverage.areaM2} m² desservis pour le prochain cycle.`, action: "Localiser la zone", module: "ventilation", zoneId: airGap });
  if (installedSummary && installedSummary.estimatedHarvestGrams > installedSummary.dryingCapacityGrams) alerts.push({ id: "drying", level: "info", title: "Séchage à prévoir", detail: `Si la récolte atteint le potentiel matériel, il manquerait ${mass(installedSummary.estimatedHarvestGrams - installedSummary.dryingCapacityGrams)} de capacité pour tout sécher en une fois.`, action: "Voir le séchage", module: "drying" });

  function openPriority(alert: KqWarehouseAlert) {
    if (alert.zoneId && alert.module === "production" && spacesOn) selectSceneZone(alert.zoneId);
    else if (alert.zoneId && alert.module === "production") selectProductionZone(alert.zoneId);
    else {
      openModule(alert.module);
      if (alert.zoneId) { setSelectedId(alert.zoneId); setShowAirCoverage(true); }
    }
    if (alert.zoneId) {
      setLocateZone(current => ({ id: alert.zoneId!, sequence: (current?.sequence ?? 0) + 1 }));
      showDrawingPlan();
    } else focusContext();
  }

  function openPriorities() {
    openModule("production"); setProductionView("priorities"); focusContext();
  }
  function selectLot(flowerId: string, cellId?: string) {
    if (!postHarvestView && onOpenPostHarvest) {
      navigateWithDraftGuard(() => onOpenPostHarvest("storage", flowerId)); return;
    }
    setStorageReturnCell(cellId);
    setStorageFlowerId(flowerId); setStorageFocusRequest(request => request + 1);
    setPostHarvestShopOpen(false); openModule("storage");
  }

  function returnToStorageCell() {
    if (!storageReturnCell) return;
    const container = page.current;
    const sheet = Array.from(container?.querySelectorAll<HTMLElement>("[data-storage-cell-sheet]") ?? [])
      .find(node => node.dataset.storageCellSheet === storageReturnCell);
    const target = sheet ?? container?.querySelector<HTMLElement>("[data-storage-plan] > h3");
    if (target) {
      if (!sheet) target.tabIndex = -1;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }

  const destinationHref = (view: "market" | "harvests", flowerId?: string | null, marketSection: KqHarvestMarketSection = "sales") => `/arene/placard?view=${view}${view === "market" ? `&section=${marketSection}` : "&section=storage"}${flowerId ? `&flower=${encodeURIComponent(flowerId)}` : ""}`;
  const focusedProtection = useRef<string | null>(null);
  useEffect(() => {
    if (!protectionFlowerId || focusedProtection.current === protectionFlowerId || room !== "storage" || !(postHarvestView ? postHarvestShopVisible : storageEquipmentOpen) || !snapshot || loading) return;
    const frame = requestAnimationFrame(() => {
      const element = storageProtectionTarget.current;
      if (!element) return;
      focusedProtection.current = protectionFlowerId;
      element.focus({ preventScroll: true });
      element.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [protectionFlowerId, room, storageEquipmentOpen, postHarvestView, postHarvestShopVisible, snapshot, loading]);

  const zoneDialogOpen = !!zoneDialogId && zoneDialogId === selectedId && !!selected && (room === "culture" || postHarvestView && "kind" in selected && selected.kind === postHarvestView) && editing;
  const menuIdentity = menuZone && draft ? getKqZoneIdentity(draft, menuZone.id) : null;
  const menuSaved = !!menuZone && !!snapshot && [...snapshot.state.zones, ...(snapshot.state.serviceZones ?? [])].some(zone => zone.id === menuZone.id);
  const menuCondition = menuZone && !("kind" in menuZone) ? getKqWarehouseZoneCondition(menuZone.id, snapshot?.cultureEquipment?.assets ?? []) : null;
  const bedTargetZone = bedTarget && snapshot?.state.zones.find(zone => zone.id === bedTarget.id);
  const menuTitle = `${menuIdentity?.label ?? "Zone"} · ${menuZone ? menuZone.width * menuZone.height : 0}\u202fm²`;
  const zoneDialogError = error || issues[0] || (adoptionBlocked ? "Stockage insuffisant pour tes lots. Agrandis la zone ou change de gamme." : "");
  function closeBedTarget() {
    setBedTarget(null);
    restoreZoneFocus();
  }
  function renderLivingBed(bed: { id: string; name: string }, insideZone: boolean) {
    const direct = !insideZone && bedTarget?.id === bed.id ? bedTarget.direct : undefined;
    const run = growingRuns.find(item => item.zoneId === bed.id);
    // Share the authenticated registers. No sheet change or route change for
    // care in a running bed, including direct links opened outside the plan.
    const localCare=!!snapshot&&!api.isTutorial&&!editing&&!dirty&&!!run&&run.stageIndex<5&&!run.campaignId;
    const refreshZone=()=>{setBedWaterReturnRevision(n=>n+1);void load(undefined,true);};
    return <>
      {snapshot?.state.zones.some(zone => zone.id === bed.id && zone.lightingCode === KQ_WAREHOUSE_UNLIT_CODE) &&
        <p role="status" className={styles.warning} data-bed-light-missing>Tu peux préparer le mélange. Pour semer, installe d’abord une lampe au-dessus de ce bac depuis Aménager.</p>}
      <KqLivingBedControls key={bed.id} zoneId={bed.id} preparations={preparations} disabled={locked || insideZone && (dirty || workInProgress)} onPaid={acceptWallet}
        onSnapshot={data => {
          // A new bed stays on its preparation form, even after filling it.
          if (direct === "requested" && data && !data.livingSoil?.beds[bed.id]) setBedTarget({ id: bed.id, name: bed.name });
          if (firstInstallationConfirmed && firstBed?.id === bed.id) {
            const status = getKqSowingSoilStatus(data?.livingSoil, bed.id);
            setFirstBed({ id: bed.id, step: status === "ready" ? "ready" : status === "unfilled" ? "fill" : "check" });
          }
        }}
        pbiRunId={!api.isTutorial&&run?.stageIndex!==undefined&&run.stageIndex<5&&!run.campaignId?run.runId:undefined}
        careInsideCutaway={localCare||insideZone && careInsideCutaway && supportZoneId===bed.id}
        liquidNeed={careNeeds?.find(item=>item.runId===run?.runId&&item.zoneId===bed.id)}
        lastNutritionAt={orders.state?.network?.zones.find(item=>item.zoneId===bed.id)?.lastNutritionAt}
        renderCare={localCare && snapshot && run ? ({page:task,target,back,inspect,release,onBusy})=>{
          const zoneLabel=getKqZoneIdentity(snapshot.state,bed.id)?.label??bed.name;
          if(task==="health")return renderZoneHealth
            ? renderZoneHealth(bed.id,refreshZone)
            : <KqZoneIncidentCare inBed key={run.runId} runId={run.runId} zoneId={bed.id} label={zoneLabel}
                observationSelection={careObservationSelection(run.runId)} onChange={refreshZone}
                onCheckoutBusyChange={onBusy} onOpenPbi={release}/>;
          return <KqWarehouseCareOrders compact insideBed target={target} plan={snapshot.state}
            runs={growingRuns} orders={orders} register={preparations} cashCents={snapshot.cashCents}
            roomEditor={warehouseEditor} roomRef={workspace} roomEvent={null}
            onHealthChanged={refreshZone} onInspectCrop={inspect} onBedBusyChange={onBusy}
            disabled={locked||workInProgress}
            canPlace={false} onCreateZone={back} onMove={back} onInspect={back} onLocate={back}/>;
        }:undefined}
        cultureStage={run ? warehouseCultureStage(run) : undefined}
        cultureCycle={run?.cultureCycle} cultureServerNow={serverTime} refreshRevision={bedWaterReturnRevision}
        onResumeCutaway={direct === "requested"
          ? () => setBedTarget({ id: bed.id, name: bed.name, direct: "opened" })
          : resumeCutawayId === bed.id ? () => setResumeCutawayId(null) : undefined}
        onCutawayExit={direct === "opened" ? closeBedTarget : undefined}
        onOpenWater={!editing && !dirty && activeRuns.some(run => run.zoneId === bed.id && run.stageIndex < 5) ? origin => {
          const zoneId = bed.id;
          if (!spacesOn) {
            navigateAfterOverlays(() => { setBedTarget(null); setZoneHealth(false); openZoneCare(zoneId, "water"); });
            return;
          }
          openZoneCare(zoneId, "water", origin === "cutaway");
        } : undefined}
        onOpenNutrition={localCare || insideZone && careInsideCutaway && supportZoneId===bed.id && !editing ? (productCode) => openZoneCare(bed.id,"nutrition",true,productCode) : undefined}
        onOpenHealth={localCare || spacesOn && !editing && activeRuns.some(run => run.zoneId === bed.id && run.stageIndex < 5) ? () => {
          const zoneId = bed.id;
          if (insideZone) { openCare({zoneId,fromCutaway:careInsideCutaway}); setZoneHealth(true); }
          else navigateAfterOverlays(() => { setBedTarget(null); openCare({zoneId}); setZoneHealth(true); });
        } : undefined}
        onFollow={insideZone ? undefined : () => {
          setBedTarget(null);
          if (selectedRun?.zoneId === bed.id) {
            (onOpenCulture ?? router.push)(warehouseCultureHref(bed.id, selectedRun.leaderRunId ?? selectedRun.runId));
          } else focusContext();
        }}
        onContinue={snapshot?.state.zones.some(zone => zone.id === bed.id && isKqWarehouseZoneOperational(zone)) ? () => {
          const href = warehouseCampaignHref(undefined, true, bed.id);
          if (insideZone) { showZoneSheetPage("culture"); return; }
          setBedTarget(null);
          (onOpenCulture ?? router.push)(href);
        } : undefined}
        onLegacy={() => { setPotTarget(bed); setBedTarget(null); openTargetedShop("substrate"); }} />
    </>;
  }
  function renderStationMaintenance(stationId: string) {
    if (!roomLife || !snapshot) return undefined;
    const pumps = snapshot.state.stationPlacements?.filter(item => item.code === "SIM-WATER-03") ?? [];
    const assetId = pumps.find(item => item.id === stationId)?.assetId;
    if (!assetId) return undefined;
    const reserve = (snapshot.state.optionInventory?.find(item => item.code === "SIM-WATER-03")?.quantity ?? 0) > pumps.length;
    return <KqRoomEquipmentLifeCard key={assetId} assetId={assetId}
      adapter={roomLife} disabled={editing || dirty || locked || pending || orders.busy || !!orders.retry}
      buttonClass={board.control} onReport={recordPumpLife} pump reserveAlternative={reserve} />;
  }
  function careObservationSelection(runId: string) {
    return { id: careObservationByRun[runId], onChange: (observationId: string) => {
      setCareObservationByRun(current => current[runId] === observationId ? current : { ...current, [runId]: observationId });
    } };
  }
  function toggleZoneHealth() {
    const body = page.current?.querySelector<HTMLElement>("[data-warehouse-unified-zone][open] [data-app-dialog-body]");
    if (!zoneHealth) careDeskScroll.current = body?.scrollTop ?? 0;
    setZoneHealth(!zoneHealth);
    requestAnimationFrame(() => { if (body && zoneHealth) body.scrollTop = careDeskScroll.current; });
  }
  function renderPlanCare() {
    if (!snapshot) return null;
    const inlineHealth = inlineZoneCare && careTarget?.zoneId && !careTarget.fromCutaway && careHealthRun && !renderZoneHealth
      ? { runId: careHealthRun.runId, zoneId: careTarget.zoneId } : null;
    return <>
            {inlineHealth && <KqZoneIncidentCare key={inlineHealth.runId} runId={inlineHealth.runId} zoneId={inlineHealth.zoneId}
              label={careZone ?? "Bac"} onChange={() => { void load(undefined, true); }}
              onOpenCulture={() => showZoneSheetPage("culture", true)}
              observationSelection={careObservationSelection(inlineHealth.runId)} onCheckoutBusyChange={setZoneActionBusy}
              overview={{ open: zoneHealth, onToggle: toggleZoneHealth }} />}
            {inlineHealth && zoneHealth ? null : zoneHealth && careTarget?.zoneId && (renderZoneHealth || careHealthRun) ? <>
              <button type="button" className={board.control} data-plan-return-from-health
                onClick={() => {
                  if(careTarget.fromCutaway && careReturnsToBed){closePlanCare();return;}
                  const zoneId = careTarget.zoneId;
                  setZoneHealth(false);
                  requestAnimationFrame(() => Array.from(page.current?.querySelectorAll<HTMLButtonElement>("[data-plan-inspect-crop]") ?? [])
                    .find(control => control.dataset.planInspectCrop === zoneId && !control.disabled)?.focus({ preventScroll: true }));
                }}>
                <ArrowLeft size={17} aria-hidden="true" /> {careTarget?.fromCutaway && careReturnsToBed?"Retour à Mon bac":"Retour aux soins du bac"}
              </button>
              {renderZoneHealth ? renderZoneHealth(careTarget.zoneId, () => { void load(undefined, true); }) : careHealthRun && <KqZoneIncidentCare
                key={careHealthRun.runId} runId={careHealthRun.runId} zoneId={careTarget.zoneId} label={careZone ?? "Bac"}
                observationSelection={careObservationSelection(careHealthRun.runId)}
                onChange={() => { void load(undefined, true); }}
                onOpenCulture={inlineZoneCare ? () => showZoneSheetPage("culture", true)
                  : onOpenCulture ? () => navigateAfterOverlays(() => { setCareTarget(null); onOpenCulture(warehouseCultureHref(careTarget.zoneId!, careHealthRun.runId) + "&focus=care"); }) : undefined} />}
            </> : <KqWarehouseCareOrders compact healthShownAbove={!!inlineHealth} onInspectCrop={inlineHealth ? undefined : renderZoneHealth || careHealthRun ? () => {
              setZoneHealth(true);
              requestAnimationFrame(() => {
                const heading = page.current?.querySelector<HTMLElement>("[data-incident-title]");
                heading?.scrollIntoView({ block: "nearest" }); heading?.focus({ preventScroll: true });
              });
            } : inlineZoneCare ? () => showZoneSheetPage("culture", true) : onOpenCulture ? zoneId => {
              const run = activeRuns.find(item => item.zoneId === zoneId && item.stageIndex < 5);
              if (run) navigateAfterOverlays(() => { setCareTarget(null); onOpenCulture(warehouseCultureHref(zoneId, run.leaderRunId ?? run.runId) + "&focus=care"); });
            } : undefined} onOpenSoil={careReturnsToBed || inlineZoneCare ? undefined : zoneId => {
              const bed = snapshot.state.zones.find(item => item.id === zoneId && item.optionCodes?.includes("SIM-SUBSTRATE-01"));
              if (bed) navigateAfterOverlays(() => { setCareTarget(null); setBedTarget({ id: bed.id, name: bed.name }); });
            }} plan={snapshot.state} runs={growingRuns} orders={orders} register={preparations} target={careTarget} cashCents={snapshot.cashCents}
              roomEditor={warehouseEditor} roomRef={workspace} roomEvent={careEvent} renderStationMaintenance={renderStationMaintenance}
              onHealthChanged={() => { void load(undefined, true); }}
              onReturnToCutaway={careTarget?.fromCutaway && careReturnsToBed ? closePlanCare : undefined}
              onCreateZone={() => { closePlanCare(); setMode(true); openTargetedShop("substrate"); }}
              disabled={locked || workInProgress} canPlace={canPlace}
              onLocate={zoneId => { closePlanCare(); setSelectedId(zoneId); showDrawingPlan(); }}
              onMove={stationId => navigateAfterOverlays(() => { if (inspectingFromEffects) setZoneMenuId(null); setCareTarget(null); moveExistingCentral(stationId); })}
              onInspect={stationId => leaveEffectsForDeviceAction(() => { closePlanCare(); setCoverageSelection({ kind: "station", id: stationId }); showDrawingPlan(); })} />}
    </>;
  }
  function openZoneCutaway(zoneId:string) {
    if(zoneMenuId!==zoneId){rememberZoneFocus(zoneId);setSelectedId(zoneId);setZoneMenuId(zoneId);}
    showZoneSheetPage("soil");
    setResumeCutawayId(zoneId);
  }
  function showZoneSheetPage(next: "actions" | "culture" | "soil" | "effects", focusHealth = false, focusVariety = false) {
    setFocusCropHealth(focusHealth); setFocusCropVariety(focusVariety);
    setResumeCutawayId(null);
    if (inlineZoneCare) { setCareTarget(null); setZoneHealth(false); }
    setZoneMenuPage(next);
    requestAnimationFrame(() => {
      const dialog = page.current?.querySelector<HTMLDialogElement>("[data-warehouse-unified-zone][open]");
      const body = dialog?.querySelector<HTMLElement>("[data-app-dialog-body]");
      if (body) body.scrollTop = 0;
      dialog?.querySelector<HTMLElement>(next === "actions" && separateZoneSettings
        ? "[data-zone-settings-heading]" : '[data-zone-section][aria-pressed="true"]')?.focus({ preventScroll: true });
    });
  }
  const zoneEditor = selected && draft && snapshot ? <>
    <div className={styles.zoneDialogSummary} style={{ backgroundColor: selectedIdentity?.tint }}><strong><span className={styles.zoneNumber} style={{ backgroundColor: selectedIdentity?.color }} aria-label={selectedIdentity?.label}>{selectedIdentity?.number ?? "—"}</span> {selected.width * selected.height} m²</strong><span>{ZONE_LABELS[selectedKind]}</span></div>
    <div className={styles.inspectorBody} data-warehouse-zone-kind={selectedKind}>
                  <details className={styles.zoneSettings} data-warehouse-zone-settings open={postHarvestView || !api.isTutorial && unifiedZone ? true : undefined} key={selected.id}><summary>Dimensions et position</summary><div>
                  {!("deviceCode" in selected && getKqDryerAppliance(selected.deviceCode)) && <div className={styles.dimensions}><label className={styles.field}>Largeur (m)<input type="number" min="1" max={dimensions.columns - selected.x} step="1" value={selected.width} disabled={selectedLocked} onChange={event => updateZone({ width: Number(event.target.value) })} /></label><label className={styles.field}>Profondeur (m)<input type="number" min="1" max={dimensions.rows - selected.y} step="1" value={selected.height} disabled={selectedLocked} onChange={event => updateZone({ height: Number(event.target.value) })} /></label></div>}
                  {(!postHarvestView || postHarvestView === "drying") && <div className={styles.dimensions}><label className={styles.field}>Position X (m)<input type="number" min="0" max={dimensions.columns - selected.width} step="1" value={selected.x} disabled={selectedLocked} onChange={event => updateZone({ x: Number(event.target.value) })} /></label><label className={styles.field}>Position Y (m)<input type="number" min="0" max={dimensions.rows - selected.height} step="1" value={selected.y} disabled={selectedLocked} onChange={event => updateZone({ y: Number(event.target.value) })} /></label></div>}
                  </div></details>
                  <div className={styles.zoneModules} data-warehouse-zone-modules>
                    <p>{zoneQuote?.devices.map(line => `${line.quantity} × ${line.device.name}`).join(" · ") || ("kind" in selected
                      ? getKqWarehouseDevice(selected.deviceCode)?.name
                      : getKqWarehouseDevice(selected.lightingCode)?.name ?? "Éclairage à installer")}</p>
                    {!("kind" in selected) && <>
                      {!!selected.optionCodes?.length && <ul>{selected.optionCodes.map(code => <li key={code}>{getKqWarehouseOption(code)?.name ?? code} <button type="button" className={styles.secondary} disabled={locked} aria-label={`Retirer ${getKqWarehouseOption(code)?.name ?? code}`} onClick={() => updateZone({ optionCodes: selected.optionCodes?.filter(item => item !== code) })}>Retirer</button></li>)}</ul>}
                      <label className={styles.check}><input type="checkbox" checked={selected.active} disabled={selectedLocked || selected.lightingCode === KQ_WAREHOUSE_UNLIT_CODE} onChange={event => updateZone({ active: event.target.checked })} />Active à la prochaine culture</label>
                    </>}
                    {!postHarvestView && <button className={styles.secondary} type="button" disabled={locked} onClick={() => { setZoneDialogId(null); openZoneEquipment(selected); }}>Choisir en boutique</button>}
                  </div>
                  {zoneQuote && <div className={styles.quote} data-warehouse-zone-quote>
                      <div className={styles.quoteLine}><span>Coût neuf / m²</span><strong>{formatKqCash(zoneQuote.costPerM2Cents)}/m²</strong></div>
                      <div className={styles.quoteLine}><span>{selectedKind === "culture" ? "Potentiel matériel" : "Capacité totale"}</span><strong data-warehouse-capacity-grams={selectedCapacity}>{mass(selectedCapacity)}<small>
                        {decimal(selectedCapacityPerM2)} g/m²
                        {"volumeLitres" in zoneQuote && zoneQuote.volumeLitres > 0 && <> · {decimal(zoneQuote.volumeLitres)} L de contenants</>}
                        {"usableSurfaceM2" in zoneQuote && zoneQuote.usableSurfaceM2 > 0 && <> · {decimal(zoneQuote.usableSurfaceM2)} m² de filet utile</>}
                      </small></strong></div>
                      {"qualityBonus" in zoneQuote && <div className={styles.quoteLine}><span>Qualité au départ</span><strong data-warehouse-zone-quality={zoneQuote.qualityBonus}>+{zoneQuote.qualityBonus} pts<small>Récolte potentielle +{zoneQuote.yieldBonusPercent} %</small></strong></div>}
                      {"operatingCostCents" in zoneQuote && <div className={styles.quoteLine}><span>Charges par cycle</span><strong>{formatKqCash(zoneQuote.operatingCostCents)}<small>{formatKqCash(Math.round(zoneQuote.operatingCostCents / zoneQuote.areaM2))}/m²</small></strong></div>}
                  </div>}
                  <ZoneDialogAction className={styles.danger} action="remove" disabled={selectedLocked} onClick={() => { setZoneDialogId(null); setZoneMenuId(selected.id); setZoneMenuPage("remove"); }}><Trash2 size={13} />Supprimer cette zone</ZoneDialogAction>
                </div>
  </> : null;

  const soloRun = !activeCampaign && activeRuns.length === 1 ? activeRuns[0] : undefined;
  const soloRunHref = !directPreparation && soloRun?.zoneId ? warehouseCultureHref(soloRun.zoneId, soloRun.runId) : undefined;
  const soloZone = snapshot && soloRun?.zoneId ? getKqZoneIdentity(snapshot.state, soloRun.zoneId) : null;
  const showCultureShortcut = activeModule === "production" && !editing && (productionView === "priorities" || productionView === "timeline");
  const cultureAccess = !firstInstallationConfirmed && zoneCultures && (activeRuns.length > 0 || snapshot?.state.zones.some(isKqWarehouseZoneOperational)) && !dirty && (directPreparation || !editing) && <div className={`${styles.campaignLaunch} ${directPreparation || soloRun ? styles.preparationAccess : ""}`} data-warehouse-campaign>
                  <span>{soloRun ? <><strong>{warehouseCultureStage(soloRun)}</strong><small>{soloZone?.label ?? "Culture en cours"}</small></> : directPreparation ? activeRuns.length ? `${activeRuns.length} culture${activeRuns.length > 1 ? "s" : ""} à suivre` : "Choisis tes Buddies et tes cartes." : activeCampaign ? "Campagne en cours" : activeRuns.length ? "Termine tes cultures en cours" : `${campaignZones.length} Buddie${campaignZones.length > 1 ? "s" : ""} prêt${campaignZones.length > 1 ? "s" : ""} pour la campagne`}</span>
                  {dirty ? <button type="button" className={styles.primary} data-warehouse-campaign-action="review" onClick={reviewPlan}>Voir le devis du plan</button>
                    : activeCampaign && !locked ? onOpenCulture
                      ? <button type="button" className={styles.primary} data-warehouse-campaign-action="resume" data-sylvain-target="next-open" onClick={() => onOpenCulture(warehouseCampaignHref(activeCampaign.leaderRunId ?? activeCampaign.runId))}>{directPreparation ? "Reprendre mes cultures" : "Reprendre la campagne"}<ArrowRight size={15} /></button>
                      : <Link className={styles.primary} data-warehouse-campaign-action="resume" data-sylvain-target="next-open" href={warehouseCampaignHref(activeCampaign.leaderRunId ?? activeCampaign.runId)}>{directPreparation ? "Reprendre mes cultures" : "Reprendre la campagne"}<ArrowRight size={15} /></Link>
                      : soloRunHref && !locked ? onOpenCulture
                        ? <button type="button" className={styles.primary} data-warehouse-campaign-action="resume" onClick={() => onOpenCulture(soloRunHref)}>Reprendre la culture<ArrowRight size={15} aria-hidden="true" /></button>
                        : <Link className={styles.primary} data-warehouse-campaign-action="resume" href={soloRunHref}>Reprendre la culture<ArrowRight size={15} aria-hidden="true" /></Link>
                      : directPreparation && !locked ? onOpenCulture
                        ? <button type="button" className={styles.primary} data-sylvain-target={activeRuns.length ? "next-open" : "prepare-open"} data-warehouse-campaign-action={activeRuns.length ? "resume" : "start"} onClick={() => onOpenCulture(warehouseCampaignHref(undefined, !activeRuns.length))}>{activeRuns.length ? "Reprendre mes cultures" : "Préparer mes cultures"}<ArrowRight size={15} /></button>
                        : <Link className={styles.primary} data-sylvain-target={activeRuns.length ? "next-open" : "prepare-open"} data-warehouse-campaign-action={activeRuns.length ? "resume" : "start"} href={warehouseCampaignHref(undefined, !activeRuns.length)}>{activeRuns.length ? "Reprendre mes cultures" : "Préparer mes cultures"}<ArrowRight size={15} /></Link>
                      : campaignReady && !locked ? onOpenCulture
                        ? <button type="button" className={styles.primary} data-warehouse-campaign-action="start" onClick={() => onOpenCulture(warehouseCampaignHref())}>Lancer mes cultures<ArrowRight size={15} /></button>
                        : <Link className={styles.primary} data-warehouse-campaign-action="start" href={warehouseCampaignHref()}>Lancer mes cultures<ArrowRight size={15} /></Link>
                        : <button type="button" className={styles.primary} disabled>{directPreparation ? "Préparer mes cultures" : "Lancer mes cultures"}</button>}
                </div>;

  const firstPlans = !dirty && !placementCode && !fixtureTarget && !staleDraft && draft && snapshot
    ? getKqFirstWarehousePlanOptions(draft, snapshot.cashCents, snapshot.migrationCreditCents ?? 0) : [];
  const [tcoOpen, setTcoOpen] = useState(false);
  const handleTcoChange = useCallback(() => { void load(undefined, true); }, [load]);
  const pilotageMetrics = snapshot && installedSummary && activeModule === "production" && !editing ? (
    <WarehouseMetrics summary={installedSummary} count={zoneCultures ? activeRuns.length : Number(snapshot.activeRun)}
            stock={stock} stockFree={availableStorage} disabled={workInProgress}
            onSurface={() => { openModule("production"); setProductionView("surface"); focusContext(); }}
            onProduction={() => { openModule("production"); focusContext(); }}
            onStorage={() => { openModule("storage"); focusContext(); }}
            onCosts={() => openDashboard("costs")} />
  ) : null;
  const firstHarvest = firstInstallationConfirmed && snapshot ? getKqFirstHarvestPreparation(snapshot.state) : null;
  const firstInstalledZone = firstInstallationConfirmed
    ? snapshot?.state.zones.find(zone => zone.id !== reservation?.zoneId && isKqWarehouseZoneOperational(zone))
    : undefined;
  const firstPreparationHref = warehouseCampaignHref(undefined, true, firstInstalledZone?.id);
  const firstWoodBed = spacesOn && firstInstalledZone?.optionCodes?.includes("SIM-SUBSTRATE-01") ? firstInstalledZone : undefined;
  const firstPlanAction = firstPlans.length > 0 && !centralPlacement && (editing || activeModule === "production") && (
    <div className={styles.buttons} role="group" aria-label="Plans de départ">
      {firstPlans.map(({ area, plan }, index) => (
        <button key={area} type="button" className={board.control} data-warehouse-first-plan={area}
          data-sylvain-target={index === 0 ? "install-first" : undefined}
          disabled={locked || workInProgress} onClick={() => {
            setMode(true); updateDraft(plan); setSelectedId(plan.zones[0].id); setError("");
            setRoom("culture"); setFloorModule("production"); setProductionView("selection");
            setNotice("Rien n’est payé avant ta confirmation.");
            reviewPlan();
          }}>{area === 5 ? "Devis 5 m² · conseillé" : area === 1 && firstPlans.length === 1
            ? "Voir le devis de départ" : `Devis ${area} m²`}</button>
      ))}
    </div>
  );
  const firstBedStep = firstWoodBed && firstBed?.id === firstWoodBed.id ? firstBed.step : "check";
  const firstStep: WarehouseFirstStep | undefined = guideCleanPlan && room === "culture" && spacesOn
    ? firstWoodBed ? firstBedStep
      : !editing && snapshot.state.zones.length === 0 && activeModule === "production" ? firstPlanAction ? "install" : "manual" : undefined
    : undefined;
  const firstPreparationAction = { ref: (node: HTMLElement | null) => { firstInstallationAction.current = node; },
    className: styles.primary, "data-warehouse-campaign-action": "start", "data-sylvain-target": "prepare-open" };
  const firstPreparationLabel = <>Préparer mes cultures<ArrowRight size={15} aria-hidden="true" /></>;
  const firstPlanTip = !firstPurchase ? undefined
    : pending ? "Enregistrement en cours…"
    : saveOutcome === "unknown" ? "Vérifie la confirmation."
    : saveOutcome === "conflict" ? "Recharge le plan."
    : planSaveError && planSaveError.draft === draft ? "Refus. Relis le devis."
    : !quote ? "Vérifie le plan."
    : !affordable ? "Vérifie le manque en caisse."
    : "Vérifie le prix.";
  const purchaseActions = <div className={styles.buttons}>
    <button className={styles.primary} type="button" disabled={!dirty || saveLocked || !!fixtureTarget || !!placementCode || !!movingBuild || !quote || !affordable || adoptionBlocked || productionInstallationBlocked} data-warehouse-action="save" data-sylvain-target="install-confirm" onClick={() => void save()}>{pending ? <LoaderCircle size={15} /> : <Save size={15} />} {pending ? "Enregistrement…" : installLabel}</button>
    {room === "culture" && <button className={styles.secondary} type="button" data-warehouse-continue-shop disabled={locked} onClick={openShop}><ShoppingBag size={15} /> Continuer en boutique</button>}
    <button className={styles.secondary} type="button" disabled={pending || saveOutcome !== "idle"} data-warehouse-action="reset" onClick={resetDraft}>Annuler les modifications du plan</button>
  </div>;
  const quoteReview = (actions: ReactNode, compact = false) => snapshot && draft ? <KqWarehousePlanQuote previousState={snapshot.state} draftState={draft} quote={quote} cashCents={snapshot.cashCents} migrationCreditCents={snapshot.migrationCreditCents ?? 0} cultureBudget={cultureBudget} installedCultureBudget={installedCultureBudget} potentialGrams={summary && installedSummary ? { installed: installedSummary.estimatedHarvestGrams, proposed: summary.estimatedHarvestGrams } : undefined} compact={compact} firstPurchase={firstPurchase} aside={<>
    {zoneDialogError && <p className={styles.error} role="alert">{zoneDialogError}</p>}
    {planSaveError && planSaveError.draft === draft && <p className={styles.error} role="alert" data-warehouse-plan-error>
      {saveOutcome === "unknown" ? "Confirmation en attente. Le débit reste à vérifier." : planSaveError.message}
    </p>}
    {affectsNextCycle && <p role="status">Installe le matériel maintenant. Ses bonus s’appliqueront au prochain cycle de chaque zone concernée.</p>}
    {saveOutcome === "unknown" && <p role="status">Réessaie la même confirmation. Le jeu réutilisera la demande initiale pour vérifier le reçu. Le devis reste verrouillé jusque-là.</p>}
    {saveOutcome === "conflict" && <div><p role="alert">Le plan ou le devis a changé. Recharge le plan enregistré avant de confirmer à nouveau.</p><button type="button" className={styles.secondary} data-warehouse-reconcile disabled={pending} onClick={() => setReloadPlanOpen(true)}>Recharger le plan enregistré</button></div>}
    {productionEquipmentChanged && <div data-production-equipment-review>
      <p>Le matériel choisi s’appliquera automatiquement aux prochains cycles autonomes.</p>
      {productionInstallationBlocked && <><p role="status">{reservation?.equipmentEditable === false ? "Des lots ou tâches utilisent encore le circuit. Suspends les nouveaux cycles dans Personnel, puis laisse terminer et vendre les lots avant d’installer le matériel." : "La disponibilité du circuit doit être vérifiée avant l’installation."} Ton choix reste dans le devis.</p>
        <button type="button" className={styles.secondary} disabled={locked} onClick={async () => {
          setLoading(true);
          try {
            const response = await api.request("/api/arena/placard/staff", { cache: "no-store", signal: AbortSignal.timeout(20_000) });
            if (!response.ok) throw new Error("La disponibilité du personnel n’a pas pu être actualisée.");
            await load(undefined, true);
          } catch (reason) { if (mounted.current) setError(reason instanceof Error ? reason.message : "Actualisation impossible."); }
          finally { if (mounted.current) setLoading(false); }
        }}>Actualiser la disponibilité</button></>}
    </div>}
    {postHarvestView !== "drying" && quote && (draftClimateCost > 0 || installedClimateCost > 0) && <p className={styles.basketClimateCost}><Zap size={13} aria-hidden="true" />Climatisation après installation : {formatKqCash(draftClimateCost)} / mois de jeu{draftClimateCost !== installedClimateCost ? ` (actuellement ${formatKqCash(installedClimateCost)})` : ""}. Facturée séparément.</p>}
  </>}>{actions}</KqWarehousePlanQuote> : null;
  const dryerPositionsOnlyDraft = postHarvestView && dirty && !!snapshot && !!draft
    && quote?.totalCostCents === 0 && isKqPostHarvestPositionsOnlyChange(snapshot.state, draft, postHarvestView);
  const inlineDryerMoveSave = dryerPositionsOnlyDraft && saveOutcome !== "conflict" && !postHarvestShopVisible;
  const inlineThermostatSave = postHarvestView === "drying" && dirty && !!snapshot && !!draft && quote?.totalCostCents === 0
    && draft.dryingClimate?.temperatureC !== undefined && saveOutcome !== "conflict" && !postHarvestShopVisible
    && JSON.stringify({ ...draft, dryingClimate: snapshot.state.dryingClimate }) === JSON.stringify(snapshot.state);
  const mainPlanReview = dirty && !inlineDryerMoveSave && !inlineThermostatSave && <div className={styles.planActions} ref={planReview} tabIndex={-1} data-warehouse-plan-actions data-warehouse-plan-review data-warehouse-first-quote={firstPurchase || undefined} data-loic-plan-tip={firstPlanTip} aria-label={firstPurchase ? "Liste d’achats du premier plan" : "Devis de toutes les modifications du plan"}>{quoteReview(purchaseActions)}</div>;

  function closeSceneMenu() {
    setSceneTarget(null);
    clearCoverage();
    restoreZoneFocus();
  }
  function selectSceneFloor(point: Point) {
    if (!editing || locked || pickedBuddieRef.current) return;
    rememberZoneFocus();
    setSelectedId(null); setSelectedPartitionId(null); clearCoverage();
    setSceneTarget({ kind: "floor", point });
  }
  // Keep the normal zone sheet available for settings, older supports and reserved lots.
  const sceneBedIds = spacesOn && activeModule === "production" && !editing && !locked && !workInProgress
    && !fixtureTarget && !placementCode && !movingBuild && !pickedBuddie && !careTarget
    ? snapshot?.state.zones.filter(zone => zone.optionCodes?.includes(KQ_WOOD_BED_CODE)
      && getKqWarehouseBedDestination(zone.optionCodes, growingRuns.find(run => run.zoneId === zone.id),
        reservation?.zoneId === zone.id) !== "zone").map(zone => zone.id)
    : undefined;
  function openSceneBed(zoneId: string) {
    const zone = snapshot?.state.zones.find(item => item.id === zoneId);
    if (!zone || !sceneBedIds?.includes(zoneId) || pickedBuddieRef.current) return;
    // An idle bed must keep the same Semis / Mon bac navigation as the
    // zone sheet, even before its soil is filled. Only an active culture
    // opens the observation cutaway directly from the 3D room.
    if (unifiedZone && !growingRuns.some(run => run.zoneId === zoneId)) {
      setSceneTarget(null); openZoneMenu(zoneId); return;
    }
    rememberZoneFocus(zoneId, true);
    clearCoverage();
    setSceneTarget(null); setSelectedId(zoneId); setSelectedPartitionId(null);
    setBedTarget({ id: zone.id, name: zone.name, direct: "requested" });
  }
  function selectSceneZone(zoneId: string) {
    const zone = planZones.find(item => item.id === zoneId);
    if (!zone || pickedBuddieRef.current) { selectZone(zone); return; }
    if (spacesOn && !editing && !locked && !workInProgress && !placementCode && !fixtureTarget && !("kind" in zone)) {
      setSelectedId(zoneId); setSelectedPartitionId(null); clearCoverage();
      const installed = snapshot?.state.zones.find(item => item.id === zoneId);
      const destination = getKqWarehouseBedDestination(installed?.optionCodes,
        growingRuns.find(run => run.zoneId === zoneId), reservation?.zoneId === zoneId);
      if (unifiedZone) openZoneMenu(zoneId);
      else if (destination === "care") openZoneCare(zoneId, "details");
      else if (destination === "soil") {
        rememberZoneFocus();
        setBedTarget({ id: zone.id, name: zone.name });
      } else openZoneMenu(zoneId);
      return;
    }
    if (!editing && !api.isTutorial && !locked && !dirty && !workInProgress && !placementCode && !fixtureTarget
      && !("kind" in zone) && snapshot?.state.zones.some(installed => installed.id === zone.id && installed.optionCodes?.includes("SIM-SUBSTRATE-01"))) {
      rememberZoneFocus();
      selectZone(zone);
      setSceneTarget(null);
      setBedTarget({ id: zone.id, name: zone.name });
      return;
    }
    if (!editing && (api.isTutorial || "kind" in zone || !activeRuns.some(run => run.zoneId === zoneId && run.stageIndex < 5))) {
      selectZone(zone); return;
    }
    rememberZoneFocus();
    setSelectedId(zoneId); setSelectedPartitionId(null); setRoomEvent(null);
    setFloorModule("production"); setProductionView("selection"); clearCoverage();
    setSceneTarget({ kind: "zone", id: zoneId });
  }
  function inspectRoomEquipment(id: string) {
    if (roomEquipmentFocus === id) { clearCoverage(); return; }
    clearCoverage();
    setSceneTarget(null); setSelectedId(null); setSelectedPartitionId(null);
    setRoomEquipmentFocus(id);
  }
  function selectSceneFixture(kind: "air" | "station" | "handling", id: string) {
    if (coverageSelection?.kind === kind && coverageSelection.id === id) {
      setSceneTarget(null); clearCoverage(); return;
    }
    if (spacesOn && !editing && kind === "station" && draft?.stationPlacements?.some(post => post.id === id && post.code === "SIM-WATER-03")) {
      clearCoverage();
      setCoverageSelection({ kind, id });
      openCare({ stationId: id, section: "object" });
      return;
    }
    rememberZoneFocus();
    setSelectedId(null); setSelectedPartitionId(null); clearCoverage();
    setSceneTarget({ kind, id });
    if (roomEquipmentTrial && kind !== "handling") {
      setCoverageSelection({ kind, id });
      setShowAirCoverage(kind === "air");
    }
  }
  function focusCare(zoneFirst = false) {
    requestAnimationFrame(() => {
      const target = (zoneFirst && page.current?.querySelector<HTMLElement>("[data-care-context-heading]"))
        || page.current?.querySelector<HTMLElement>("[data-irrigation-dashboard] h3");
      target?.setAttribute("tabindex", "-1"); target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start" });
    });
  }
  const inlineZoneCare = unifiedZone && zoneMenuPage === "care" && !!zoneMenuId && careTarget?.zoneId === zoneMenuId;
  const careReturnsToBed = !!careTarget?.zoneId && (careTarget.zoneId === bedTarget?.id || inlineZoneCare && zoneCareReturn.current === "soil");
  function closePlanCare() {
    setZoneHealth(false);
    setCareTarget(null);
    if (!inlineZoneCare && careTarget?.stationId) clearCoverage();
    if (inlineZoneCare) setZoneMenuPage(zoneCareReturn.current);
    if (careReturnsToBed) {
      setBedWaterReturnRevision(revision => revision + 1);
      if (careTarget?.fromCutaway && careTarget.zoneId) setResumeCutawayId(careTarget.zoneId);
    }
    else if (!inlineZoneCare) restoreZoneFocus();
  }
  function openCare(target: Omit<WarehouseCareTarget, "key"> = {}, zoneFirst = false) {
    if (unifiedZone && !!zoneMenuId && target.zoneId === zoneMenuId && !dirty && !editing) {
      if (zoneMenuPage === "culture" || zoneMenuPage === "soil" || zoneMenuPage === "actions" || zoneMenuPage === "effects") zoneCareReturn.current = zoneMenuPage;
      careDeskScroll.current = 0;
      setCareTarget({ ...target, key: Date.now(), section: target.section ?? "manual" });
      setZoneMenuPage("care"); setZoneHealth(false);
      requestAnimationFrame(() => {
        const panel = page.current?.querySelector<HTMLElement>("[data-warehouse-unified-zone][open] [data-app-dialog-body]");
        if (panel) panel.scrollTop = 0;
      });
      return;
    }
    if (spacesOn && !dirty) {
      if (editing) { openModule("production"); setMode(false); }
      rememberZoneFocus();
      setSceneTarget(null);
      setCareTarget({ ...target, key: Date.now(), section: target.section ?? "manual" });
      return;
    }
    openModule("irrigation"); setCareTarget({ ...target, key: Date.now(), section: target.section ?? "manual" });
    if (!dirty) focusCare(zoneFirst);
  }
  function openZoneCare(zoneId: string, action: "water" | "nutrition" | "details", fromCutaway = false, productCode?: string) {
    if(!fromCutaway && careInsideCutaway && supportZoneId===zoneId){openZoneCutaway(zoneId);return;}
    openCare({ zoneId, section: action === "water" ? "manual" : action === "nutrition" ? "products" : "object", kind: "water", fromCutaway, productCode }, true);
  }
  function editPlanWorkspace() {
    if (workInProgress || pending || locked) return;
    openModule("production");
    setMode(true);
    setProductionView("selection");
    // In the assisted first visit Loïc reveals the equipment control, not the
    // drawing surface. A second scroll to the floor would hide that control.
    if (!page.current?.querySelector("[data-plan-edit-toggle][data-sylvain-highlight]")) showDrawingPlan();
  }
  function showZoneAir(zoneId: string) {
    openModule("ventilation");
    setSelectedId(zoneId);
    setCoverageSelection({ kind: "zone", id: zoneId });
    setShowAirCoverage(true);
    setLocateZone(current => ({ id: zoneId, sequence: (current?.sequence ?? 0) + 1 }));
    showDrawingPlan();
  }
  function moveExistingCentral(stationId: string) {
    const existing = snapshot?.state.stationPlacements?.find(item => item.id === stationId && item.code === "SIM-WATER-03");
    if (!existing) return;
    const target = { id: existing.id, code: existing.code, initialCell: existing };
    setCentralPlacement(true); startFixture(target);
  }
  function stageAt(point: Point) {
    setFixtureCell(point); setError("");
  }
  const firstFreeCell = editing && draft ? Array.from({ length: dimensions.columns * dimensions.rows }, (_, index) => ({
    x: index % dimensions.columns, y: Math.floor(index / dimensions.columns),
  })).find(point => !planZones.some(zone => !(draft?.postHarvestLayout === 1 && "kind" in zone) && point.x >= zone.x && point.x < zone.x + zone.width && point.y >= zone.y && point.y < zone.y + zone.height)
    && !draft.partitions?.some(wall => wall.axis === "x" ? point.y === wall.y && point.x >= wall.x && point.x < wall.x + wall.length
      : point.x === wall.x && point.y >= wall.y && point.y < wall.y + wall.length)
    && !draft.stationPlacements?.some(item => item.x === point.x && item.y === point.y)
    && !draft.airPlacements?.some(item => !item.mount && item.x === point.x && item.y === point.y)
    && !draft.handlingPlacements?.some(item => item.x === point.x && item.y === point.y)
    && !draft.roomEquipment?.some(item => item.x === point.x && item.y === point.y)
    && !(snapshot?.tcoPosition?.x === point.x && snapshot?.tcoPosition?.y === point.y)) : undefined;
  function getSceneSelection(): KqContextSelection | null {
    if (!sceneTarget || (!editing && roomEquipmentTrial && sceneTarget.kind !== "zone" && sceneTarget.kind !== "floor") || fixtureTarget || placementCode || movingBuild || workInProgress || locked || pickedBuddie) return null;
    const action = (id: string, label: string, icon: KqContextAction["icon"], select: () => void): KqContextAction => ({
      id, label, icon, onSelect: () => { setSceneTarget(null); select(); },
    });
    if (sceneTarget.kind === "floor") {
      const point = sceneTarget.point;
      const shopAt = (department: KqWarehouseDepartment) => { setPlacementOrigin(point); openTargetedShop(department); };
      return { id: `floor-${point.x}-${point.y}`, point: { x: point.x + .5, y: point.y + .5 }, tone: "floor",
        label: `Sol · ${point.x + 1}, ${point.y + 1}`, onClose: closeSceneMenu, actions: [
          action("zone", "Créer une zone", Sprout, () => shopAt("substrate")),
          action("equipment", "Ajouter du matériel", ShoppingBag, () => shopAt(getKqWarehouseDepartment(room))),
          action("reserve", "Réserve", Package, () => { setPlacementOrigin(point); openDashboard("reserve"); }),
        ] };
    }
    const { kind, id: targetId } = sceneTarget;
    if (kind === "zone") {
      const zone = planZones.find(item => item.id === targetId);
      if (!zone) return null;
      const actions = [action("needs", "Voir la zone", Gauge, focusContext)];
      const stationId = orders.state?.network?.zones.find(link => link.zoneId === zone.id)?.stationId;
      if (!("kind" in zone) && !api.isTutorial && !editing && snapshot?.state.stationPlacements?.some(item => item.code === "SIM-WATER-03")) actions.push(action("zone-station", "Raccordement", Droplets, () => openCare({ zoneId: zone.id, section: "network", stationId: stationId ?? undefined })));
      if (editing && !dirty && !api.isTutorial && !("kind" in zone) && activeRuns.some(run => run.zoneId === targetId && run.stageIndex < 5)) {
        actions.push(action("zone-care", "Soins de cette zone", Sprout, () => openZoneCare(targetId, "details")));
      }
      if (editing) {
        actions.push(action("equip", "Équiper", ShoppingBag, () => openZoneEquipment(zone)));
        if (zone.width !== zone.height && !lockedZoneIds.includes(zone.id)) actions.push(action("rotate-zone", "Pivoter", RotateCw, () => {
          setRotateZone(current => ({ id: zone.id, sequence: (current?.sequence ?? 0) + 1 }));
          showDrawingPlan();
        }));
        actions.push(action("zone-actions", "Actions de la zone", Wrench, () => openZoneMenu(zone.id)));
      } else if (!api.isTutorial && !("kind" in zone) && activeRuns.some(run => run.zoneId === targetId && run.stageIndex < 5)) {
        actions.push(action("water", "Arroser", Droplets, () => openCare({ zoneId: targetId, kind: "water" })));
        actions.push(action("nutrition", "Choisir un apport", FlaskConical, () => openZoneCare(targetId, "nutrition")));
        actions.push(action("zone-actions", "Aménager", ShoppingBag, () => openZoneMenu(zone.id)));
      }
      return { id: targetId, label: draft ? getKqZoneIdentity(draft, zone.id)?.label ?? zone.name : zone.name,
        tone: "kind" in zone ? "storage" : "culture", point: { x: zone.x + zone.width / 2, y: zone.y + zone.height / 2 },
        actions, onClose: closeSceneMenu };
    }
    const item = kind === "station" ? draft?.stationPlacements?.find(item => item.id === targetId)
      : kind === "air" ? airPlan?.airPlacements.find(item => item.id === targetId) : draft?.handlingPlacements?.find(item => item.code === targetId);
    if (!item) return null;
    const irrigation = item.code === "SIM-WATER-03";
    const label = isKqWarehouseStationCode(item.code) ? KQ_WAREHOUSE_STATIONS[item.code].name
      : isKqWarehouseHandlingCode(item.code) ? KQ_WAREHOUSE_HANDLING[item.code].name : getKqWarehouseDevice(item.code)?.name ?? "Équipement";
    const actions: KqContextAction[] = [];
    if (irrigation && !editing) actions.push(action("water-inputs", "Voir la centrale", Droplets, () => openCare({ section: "network", stationId: targetId })));
    if (irrigation && editing) actions.push(action("move-station", "Déplacer la centrale", Move, () => moveExistingCentral(targetId)));
    if (kind !== "handling" && !irrigation) actions.push(action("status", kind === "air" ? "Portée" : "État", kind === "air" ? Fan : Gauge,
      () => { inspectCoverage(kind, targetId); focusContext(); }));
    if (editing && !irrigation) {
      actions.push(action("move", "Déplacer", Move, () => startFixture({ ...item, id: targetId, initialCell: item })));
      actions.push(action("store", "Ranger", Package, () => setFixtureToStore({ kind, id: targetId })));
    }
    return actions.length ? { id: targetId, label, equipmentCode: item.code, tone: kind === "air" ? "air" : irrigation ? "water" : "storage",
      point: { x: item.x + .5, y: item.y + .5 }, actions, onClose: closeSceneMenu } : null;
  }
  const contextSelection = getSceneSelection();
  const partitionPreview = fixtureCell ? previewPartition(fixtureCell) : null;
  const roomPreview = roomTarget && fixtureCell ? previewRoomPlacement(fixtureCell) : null;
  const roomPlan = roomPreview && !roomPreview.error ? roomPreview.state : draft;
  const roomFixtures = roomPlan?.roomEquipment ?? [];
  const roomProjection = roomPlan && room === "culture" && roomFixtures.length ? (() => {
    const physical = projectKqRoomEquipment(roomPlan, dimensions, roomFixtures).devices;
    if (!roomLife || !roomFixtures.some(item => item.assetId && roomLifeReports[item.assetId]?.operational === false)) return physical;
    const operating = projectKqRoomEquipment(roomPlan, dimensions, roomFixtures.filter(item => !item.assetId || roomLifeReports[item.assetId]?.operational !== false)).devices;
    return physical.map(item => operating.find(active => active.id === item.id) ?? { ...item, covered: [], footprint: [] });
  })() : [];
  const inspectedFan = coverageSelection?.kind === "air" && !fixtureTarget
    ? airPlan?.airPlacements.find(item => item.id === coverageSelection.id) : undefined;
  const stoppedAirIds = roomLife ? (airPlan?.airPlacements ?? []).filter(item =>
    item.assetId && roomLifeReports[item.assetId]?.operational === false).map(item => item.id) : [];
  const visibleAirCoverage = airPlan && stoppedAirIds.length > 0
    ? getKqWarehouseAirCoverage({ ...airPlan, airPlacements: airPlan.airPlacements.filter(item => !stoppedAirIds.includes(item.id)) })
    : airCoverage;
  const fanCoverageConfirmed = !inspectedFan?.assetId || !roomLife || roomLifeReports[inspectedFan.assetId]?.operational === true;
  const inspectedRoom = !roomTarget ? roomProjection.find(item => item.id === roomEquipmentFocus) : undefined;
  const inspectedHandling = !editing && sceneTarget?.kind === "handling"
    ? draft?.handlingPlacements?.find(item => item.code === sceneTarget.id) : undefined;
  const roomOffer = inspectedRoom && getKqRoomEquipmentOffer(inspectedRoom.code);
  const roomInspectionReport = inspectedRoom?.assetId && roomLife ? roomLifeReports[inspectedRoom.assetId] : undefined;
  const roomInspectionState = roomInspectionReport?.operational === false ? "broken" : roomInspectionReport?.operational === true ? "available" : "unknown";
  const inspectedRoomAsset = inspectedRoom?.assetId ? snapshot?.cultureEquipment?.assets.find(asset => asset.id === inspectedRoom.assetId) : undefined;
  const inspectedLightZone = coverageSelection?.kind === "lighting" && draft
    ? draft.zones.find(item => item.id === coverageSelection.id) : undefined;
  const lightSlots = roomLife && inspectedLightZone && snapshot && !dirty
    ? getKqWarehouseMeteredLightingSlots(inspectedLightZone, snapshot.state, snapshot.cultureEquipment) : [];
  const inspectedLightIndex = coverageSelection?.kind === "lighting" ? coverageSelection.index ?? (lightSlots.length === 1 ? 0 : undefined) : undefined;
  const inspectedLight = inspectedLightIndex === undefined ? undefined : lightSlots[inspectedLightIndex];
  const stoppedLightingIndices = lightSlots.flatMap((id,index) => id && roomLifeReports[id]?.operational === false ? [index] : []);
  const roomCovered = roomProjection.find(item => item.id === roomPreview?.placement.id);
  const currentFixturePreview = fixtureCell && (roomTarget ? roomPreview : handlingTarget ? previewHandlingPlacement(fixtureCell)
    : stationTarget ? previewStationPlacement(fixtureCell) : airTarget ? previewAirPlacement(fixtureCell) : partitionPreview);
  const moveFrom = fixtureTarget?.moveFrom;
  const sameCell = !!(moveFrom && fixtureCell && fixtureCell.x === moveFrom.x && fixtureCell.y === moveFrom.y
    && (!airTarget || JSON.stringify(airTarget.mount ?? null) === JSON.stringify(airPlan?.airPlacements.find(item => item.id === airTarget.id)?.mount ?? null)));
  let placementIssue = sameCell ? "Touche une autre case pour déplacer l’appareil." : currentFixturePreview ? currentFixturePreview.error : undefined;
  const oldRoomCoverage = moveFrom && draft && fixtureTarget
    ? projectKqRoomEquipment(draft, dimensions, (draft.roomEquipment ?? []).filter(item =>
      !item.assetId || roomLifeReports[item.assetId]?.operational !== false)).devices.find(item => item.id === fixtureTarget.id)?.covered.length
    : undefined;
  let previewPayable: number | null = null;
  if (currentFixturePreview && !placementIssue && snapshot) {
    try {
      const candidateQuote = getKqWarehousePlanQuote(currentFixturePreview.state, snapshot.state);
      previewPayable = getKqWarehousePlanPayment(candidateQuote, snapshot.cashCents, snapshot.migrationCreditCents ?? 0).payableCents;
    } catch (reason) {
      placementIssue = reason instanceof Error ? reason.message : "Ce placement ne peut pas être chiffré.";
    }
  }
  const beforeStationCoverage = stationTarget ? stationCoverage?.placements.find(item => item.id === stationTarget.id) : undefined;
  const afterStationCoverage = stationTarget && currentFixturePreview && !placementIssue
    ? getKqWarehouseStationCoverage(currentFixturePreview.state)?.placements.find(item => item.id === stationTarget.id) : undefined;
  const isPlacingCell = !!(fixtureTarget || movingBuild || placementCode === "PARTITION");
  const suggestCell = (roomTarget || stationTarget?.code === "SIM-WATER-03") && firstFreeCell;
  const fixtureConfirmation = isPlacingCell && <section className={board.placementBar} data-location-error={!!placementIssue && !sameCell || undefined} aria-label="Confirmer un emplacement">
    <div role="status">
      {roomTarget && <span>{roomTarget.name}</span>}
      <strong>{sameCell ? "Déplace l’appareil sur le plan" : fixtureCell ? `Colonne ${fixtureCell.x + 1}, ligne ${fixtureCell.y + 1}` : roomTarget ? "Touche ou glisse sur une case libre" : "Touche la destination"}</strong>
      {placementIssue && !sameCell ? <span data-cell-error>{placementIssue}</span> : previewPayable !== null && <span>À payer au devis · {formatKqCash(previewPayable)}</span>}
      {roomCovered && roomPreview && !roomPreview.error && <span data-room-equipment-preview>Portée {roomCovered.radiusM} m · {oldRoomCoverage !== undefined && !sameCell ? `${oldRoomCoverage} → ` : ""}{roomCovered.covered.length} m² desservis</span>}
      {beforeStationCoverage && afterStationCoverage && beforeStationCoverage.coveredAreaM2 !== afterStationCoverage.coveredAreaM2
        && <span>Surface desservie · {beforeStationCoverage.coveredAreaM2} → {afterStationCoverage.coveredAreaM2} m²</span>}
    </div>
    <div className={board.placementActions}>
      {suggestCell && <button type="button" className={board.control} data-irrigation-suggest-location disabled={locked}
        onClick={() => stageAt(suggestCell)}>Case libre</button>}
      {partitionPreview && <button type="button" className={board.control} disabled={locked} onClick={() => setWallAxis(partitionPreview.wall.axis === "x" ? "y" : "x")}>Pivoter la paroi</button>}
      {airTarget && <button type="button" className={board.control} onClick={focusContext}>Fixation</button>}
      <button type="button" className={board.control} data-fixture-cancel disabled={locked} onClick={fixtureTarget ? cancelFixture : () => {
        if (movingBuild) cancelCellBuild();
        setPlacementCode(null); setFixtureCell(null); setWallAxis(null); setPlacementOrigin(null);
      }}>Annuler</button>
      <button type="button" className={board.control} data-primary data-warehouse-confirm-placement="" disabled={locked || !fixtureCell || !currentFixturePreview || !!placementIssue}
        onClick={() => { if (fixtureCell) { if (fixtureTarget) placeFixture(fixtureCell); else placePartition(fixtureCell); } }}>Placer au brouillon</button>
    </div>
  </section>;
  const canUseSceneMenu = room === "culture" && !workInProgress && !fixtureTarget && !placementCode && !movingBuild && !pickedBuddie;

  const cycleAlertsBlocked = dirty || locked || workInProgress || editing || !!fixtureTarget || !!placementCode || shopOpen || buddiesOpen || dashboardOpen ||
    orders.busy || activeModule !== "production" || !!zoneMenuId || !!pickedBuddie || removalBusy || loading || !!error;
  const cycleAlerts = calendar && !api.isTutorial && onOpenCulture && !postHarvestView
    ? warehouseCycleAlerts(activeRuns, serverTime, { getItem: key => window.localStorage.getItem(key), setItem: () => {} }) : [];
  const openCycleAlert = (alert: CycleAlert) => {
    if (!cycleAlertsBlocked) onOpenCulture?.(warehouseCultureHref(alert.zoneId, alert.runId) + "&focus=cycle");
  };
  const warehouseEditor: KqGrowRoomWarehouseEditor = {
    selectedId: currentService?.id ?? selectedId,
    managing: room === "culture" && editing,
    singleTap: spacesOn && !editing,
    bedIds: sceneBedIds,
    cycleAlerts: cycleAlertsBlocked ? [] : cycleAlerts,
    onOpenCycleAlert: openCycleAlert,
    onOpenBed: sceneBedIds?.length ? openSceneBed : undefined,
    locked: locked || room !== "culture",
    lockedZoneIds,
    selectedPartitionId,
    drawingKind,
    existingZoneOnly,
    roomEquipment: roomProjection,
    roomEquipmentFocus: roomTarget ? (roomPreview?.error ? undefined : roomPreview?.placement.id) : roomEquipmentFocus,
    onInspectRoomEquipment: canUseSceneMenu ? inspectRoomEquipment : undefined,
    placingBuddie: !!pickedBuddie,
    buddieDrop,
    contextSelection,
    onSelectFloor: canUseSceneMenu && editing ? selectSceneFloor : undefined,
    fixtureCell: fixtureTarget || movingBuild || placementCode === "PARTITION" ? fixtureCell : null,
    placementOrigin,
    partitionPreview: partitionPreview?.wall,
    partitionError: partitionPreview?.error,
    placementControls: fixtureConfirmation,
    invalidCell: !!placementIssue && !sameCell,
    locateZone,
    rotateZone,
    interactionHint: roomTarget ? "Hachures · portée. Or · surface desservie." : handlingTarget ? "Choisis une case libre. Au clavier, utilise les flèches puis Entrée." : airTarget ? "Choisis une case pour le ventilateur. Au clavier, utilise les flèches puis Entrée." : movingBuild || placementCode === "PARTITION" ? "Choisis une case pour la paroi. Au clavier, utilise les flèches puis Entrée." : undefined,
    handlingTarget: handlingTarget ?? undefined,
    onMoveHandling: canUseSceneMenu && (roomEquipmentTrial || editing && !locked) ? code => selectSceneFixture("handling", code) : undefined,
    previewHandling: draft && handlingTarget ? point => validateWarehouseDraft(placeKqWarehouseHandling(draft, { code: handlingTarget.code, ...point }), snapshot?.state)[0] : undefined,
    stationTarget: stationTarget ?? undefined,
    selectedStationId: coverageSelection?.kind === "station" ? coverageSelection.id : undefined,
    selectedAirId: coverageSelection?.kind === "air" && fanCoverageConfirmed ? coverageSelection.id : undefined,
    stoppedAirIds: roomLife ? stoppedAirIds : undefined,
    lightingZoneId: coverageSelection?.kind === "lighting" ? coverageSelection.id : undefined,
    lightingIndex: coverageSelection?.kind === "lighting" ? coverageSelection.index : undefined,
    stoppedLightingIndices,
    tcoPosition: room === "culture" ? snapshot?.tcoPosition : undefined,
    onOpenTco: room === "culture" && snapshot?.tcoPosition && !api.isTutorial && !editing && !workInProgress
      ? () => setTcoOpen(true) : undefined,
    onInspectLighting: canUseSceneMenu && (roomEquipmentTrial || !spacesOn || editing) ? inspectLighting : undefined,
    effectZoneId: coverageSelection?.kind === "zone" ? coverageSelection.id : undefined,
    onInspectStation: canUseSceneMenu ? id => selectSceneFixture("station", id) : undefined,
    onInspectAir: canUseSceneMenu ? id => selectSceneFixture("air", id) : undefined,
    previewStation: stationTarget ? point => {
      const preview = previewStationPlacement(point);
      return preview ? { placement: preview.placement, coverage: preview.error ? undefined : getKqWarehouseStationCoverage(preview.state), error: preview.error } : {};
    } : undefined,
    placementCode: placementCode ?? undefined,
    targetZoneIds: placementTargets.map(zone => zone.id),
    onTargetZone: drawingKind ? zoneId => { const target = placementTargets.find(zone => zone.id === zoneId); return !!target && equipTarget(target); } : undefined,
    onDrawZone: drawZone,
    onTransformZone: transformZone,
    onOpenZoneMenu: selectSceneZone,
    onDeselect: room === "culture" ? () => { setSceneTarget(null); clearCoverage(); selectZone(); } : undefined,
    onSelectPartition: selectPartition,
    onChooseCell: fixtureTarget || movingBuild || placementCode === "PARTITION" ? stageAt : undefined,
    airPlacements: editing || draft?.airPlacements !== undefined ? airPlan?.airPlacements : undefined,
    airCoverage: room === "culture" && showAirCoverage && (!roomEquipmentTrial || airTarget || inspectedFan && fanCoverageConfirmed) ? visibleAirCoverage : undefined,
    airTarget: airTarget ?? undefined,
    security: currentSecurity ? {
      cameras: currentSecurity.cameras,
      alarmInstalled: currentSecurity.alarm === "installed",
      selectedCameraId: cameraId,
      showCoverage: securityCoverage && !dirty,
      onCameraPick: openCamera,
      onAlarmPick: () => openCamera(),
    } : undefined,
    cleaning: cleaningStep,
    cleaningPlayer: cleaningPending?.workChoice === "player",
    cleaningStartedAt: cleaningPending?.startsAt,
    irrigationNetwork: orders.error ? undefined : orders.state?.network,
    irrigationInjectorIds: preparations.state?.injectors?.flatMap(injector => injector.stationId ? [injector.stationId] : []),
    previewAir: airTarget ? point => {
      const preview = previewAirPlacement(point);
      return preview ? { placement: preview.placement, coverage: preview.error ? undefined : getKqWarehouseAirCoverage(preview.state), error: preview.error } : {};
    } : undefined,
    onCancel: () => {
      if (sceneTarget) { closeSceneMenu(); return; }
      setPlacementCode(null); setPlacementOrigin(null); setFixtureCell(null); setWallAxis(null);
      if (movingBuild) cancelCellBuild();
      if (fixtureTarget) cancelFixture();
      pickBuddie(null);
    },
  };
  const warehouseScene = snapshot && draft ? <KqWarehouseCultureRoom
    plan={editing ? draft : snapshot.state} runs={growingRuns}
    reservedZoneId={reservation?.zoneId} stockGrams={stock}
    careNeeds={editing ? undefined : careNeeds}
    event={!editing && careEvent ? careEvent : roomEvent?.gesture !== "inspect" || roomEvent.zoneId === selectedId ? roomEvent : null}
    onSelect={room === "culture" ? selectSceneZone : inspectRoomStation} warehouseEditor={warehouseEditor}
  /> : null;

  const zonePreparationHref = directPreparation && !locked && !dirty && !selectedRun && selected && !("kind" in selected)
    && selected.id !== reservation?.zoneId && !hasOldBedSupport(selected) && snapshot?.state.zones.some(zone => zone.id === selected.id && isKqWarehouseZoneOperational(zone))
    ? warehouseCampaignHref(undefined, true, selected.id) : null;
  // Navigation is not permission to sow. Keep the destination visible for
  // saved manual wood beds, including when equipment is still missing.
  const menuManualWoodBed = menuSaved && !!menuZone && !("kind" in menuZone)
    && menuZone.optionCodes?.includes(KQ_WOOD_BED_CODE) && menuZone.id !== reservation?.zoneId;
  const zonePreparationProps = { className: styles.primary, "data-warehouse-zone-prepare": true, "data-sylvain-target": "prepare-zone" };
  const zonePreparationLabel = <><Sprout size={17} aria-hidden="true" />{selected && "buddieCode" in selected && selected.buddieCode ? "Changer mon Buddie" : "Choisir mon Buddie"}</>;
  const zonePreparation = zonePreparationHref && (onOpenCulture
    ? <button {...zonePreparationProps} type="button" onClick={() => onOpenCulture(zonePreparationHref)}>{zonePreparationLabel}</button>
    : <Link {...zonePreparationProps} href={zonePreparationHref}>{zonePreparationLabel}</Link>);
  function supportPots(zoneId: string) {
    if (!editing || dirty || api.isTutorial || shopOpen || !!placementCode || !!fixtureTarget || reservation?.zoneId === zoneId) return null;
    const zone = snapshot?.state.zones.find(item => item.id === zoneId);
    const code = zone?.optionCodes?.find(item => getKqWarehouseOption(item)?.family === "substrate");
    const support = code && getKqWarehouseOption(code);
    if (!zone || !code || !support) return null;
    if (code === "SIM-SUBSTRATE-01") return <button type="button" className={styles.secondary} disabled={locked}
      onClick={() => { setZoneMenuId(null); setBedTarget({ id: zone.id, name: zone.name }); }}>Mon bac</button>;
    return <KqSupportPotPreview key={zone.id} zoneId={zone.id} supportCode={code} supportName={support.name} disabled={locked}
      onChoose={() => { setZoneMenuId(null); setPotTarget({ id: zone.id, name: zone.name }); openTargetedShop("substrate"); }} />;
  }
  const zoneInspector = snapshot && draft ? <div className={styles.inspector} ref={inspector} tabIndex={-1} data-warehouse-zone-inspector data-warehouse-zone-summary={editing && !!selected || undefined}>
                {selected && !("kind" in selected) && (!editing || selectedProduction) ? <KqWarehouseCulture key={selected.id} state={draft} zone={selected} productionReservation={selectedProduction} condition={previewCondition} zoneIdentity={selectedIdentity} run={selectedRun} previewBuddieCode={pickedBuddie} runs={activeRuns} buddies={buddies} disabled={selectedProduction ? locked : locked || !affordable || adoptionBlocked} dirty={dirty} legacy={!!snapshot.legacyActiveRun} onReviewPlan={reviewPlan} onManage={() => selectedRun ? openZoneMenu(selected.id) : openShop()} onEquipment={() => openZoneEquipment(selected)} completedRunId={snapshot.completedRuns?.find(run => run.zoneId === selected.id)?.runId} prepareAction={zonePreparation} showBuddieDock={showBuddieDock}
                  installedState={snapshot.state} network={orders.state?.network} need={orders.state?.needs.find(item => item.zoneId === selected.id)}
                  onCare={!api.isTutorial && !locked && !dirty && !workInProgress ? action => openZoneCare(selected.id, action) : undefined}
                  onAir={!locked && !dirty ? () => showZoneAir(selected.id) : undefined} /> : selected ? <><div className={styles.inspectorHeader} style={{ backgroundColor: selectedIdentity?.tint }}><div><h3><b className={styles.zoneNumber} style={{ backgroundColor: selectedIdentity?.color }} aria-label={selectedIdentity?.label}>{selectedIdentity?.number ?? "—"}</b> {ZONE_LABELS[selectedKind]} · {selected.width * selected.height} m²</h3><span>{![...snapshot.state.zones, ...(snapshot.state.serviceZones ?? [])].some(zone => zone.id === selected.id) ? "Au devis" : "lightingCode" in selected && selected.lightingCode === KQ_WAREHOUSE_UNLIT_CODE ? "Éclairage à installer" : selectedKind === "culture" ? (zoneCultures ? !!selectedRun : snapshot.activeRun) && "active" in selected && selected.active ? "Culture en cours" : "active" in selected && !selected.active ? "En pause" : "Zone active" : "Zone installée"}</span></div></div><div className={styles.inspectorBody}>
                  {zonePreparation}
                  {!zoneMenuId && supportPots(selected.id)}
                  <button type="button" className={styles.primary} disabled={!!placementCode || !!fixtureTarget} data-warehouse-action="configure-selected" aria-haspopup="dialog" onClick={() => openZoneMenu(selected.id)}>Actions de la zone</button>
                  <button type="button" className={styles.secondary} data-zone-effect disabled={!!fixtureTarget || !!placementCode} onClick={() => inspectCoverage("zone", selected.id, true)}>Voir la surface équipée</button>
                </div></> : !planZones.length && !!draft.handlingPlacements?.length ?
                  <div className={styles.inspectorEmpty}><h3>Matériel en place</h3>
                    {draft.handlingPlacements.map(item => <p key={item.code}><strong>{KQ_WAREHOUSE_HANDLING[item.code].name}</strong></p>)}
                  </div> : <div className={styles.inspectorEmpty}><Ruler size={30} /><h3>{planZones.length ? "Aucune zone sélectionnée" : "Aucune zone aménagée"}</h3><p>{planZones.length ? "Sélectionne une zone pour voir son équipement et ses dimensions." : "Dans Aménager, choisis un support de culture pour tracer ta première zone."}</p></div>}
                {selected && "lightingCode" in selected && <button type="button" className={`${styles.secondary} ${styles.lightingInspect}`}
                  data-lighting-inspect={selected.id} disabled={!!fixtureTarget || !!placementCode} onClick={() => { inspectLighting(selected.id); showDrawingPlan(); }}>Voir la portée des lampes</button>}
              </div> : null;

  const installedAirlock = savedPlan?.stationPlacements?.find(station => station.code === "SIM-HYGIENE-03");
  const airlock = stationCoverage?.placements.find(station => station.code === "SIM-HYGIENE-03");
  const coverageDetails = draft && coverageSelection && !fixtureTarget && !issues.length && <KqWarehouseCoverageDetails state={draft}
    selection={coverageSelection} meteredLight={lightSlots.some(Boolean)}
    lightStatus={inspectedLight && inspectedLightZone && roomLife && <KqRoomEquipmentLifeCard key={inspectedLight} assetId={inspectedLight}
      adapter={roomLife} disabled={editing || dirty || locked || pending} buttonClass={board.control} onReport={recordRoomLife}
      lamp onBuyNew={() => leaveEffectsForDeviceAction(() => openTargetedShop("lighting", inspectedLightZone.lightingCode))} />}
    air={airCoverage} stations={stationCoverage} condition={previewCondition} onInspectLamp={inspectLighting} onClose={clearCoverage} />;
  const labelZone = (id: string) => draft ? getKqZoneIdentity(draft, id)?.label ?? "Zone de culture" : "Zone de culture";
  const inspectionKind = coverageSelection?.kind;
  const inspectingFloorFixture = !!(roomEquipmentTrial && !editing && (inspectedHandling
    || coverageDetails && (inspectionKind === "air" || inspectionKind === "lighting" || inspectionKind === "station") && !careTarget));
  const inspectionTitle = inspectedHandling ? KQ_WAREHOUSE_HANDLING[inspectedHandling.code].name
    : inspectedFan ? getKqWarehouseDevice(inspectedFan.code)?.name ?? "Ventilation"
    : inspectedLightZone ? getKqWarehouseDevice(inspectedLightZone.lightingCode)?.name ?? "Éclairage"
    : "Matériel installé";
  const inspectingFromEffects = unifiedZone && menuSaved && zoneMenuPage === "effects" && !!zoneMenuId;
  function canInspectEffectDevice(device: KqZoneEquipmentEffect) {
    if ((!roomEquipmentTrial && device.planTarget !== "room") || !canUseSceneMenu || editing || dirty) return false;
    switch (device.planTarget) {
      case "room": return roomProjection.some(item => item.id === device.id);
      case "air": return !!airPlan?.airPlacements.some(item => item.id === device.id);
      case "lighting": return !issues.length;
      case "station": return spacesOn && !!orders.state?.network.stations.some(item => item.stationId === device.id);
      default: return false;
    }
  }
  function inspectEffectDevice(device: KqZoneEquipmentEffect) {
    if (!inspectingFromEffects || !canInspectEffectDevice(device) || !zoneMenuId) return;
    if (device.planTarget === "room" && roomProjection.some(item => item.id === device.id)) {
      clearCoverage(); setRoomEquipmentFocus(device.id);
    } else if (device.planTarget === "air" && airPlan?.airPlacements.some(item => item.id === device.id)) {
      clearCoverage(); setCoverageSelection({ kind: "air", id: device.id }); setShowAirCoverage(true);
    } else if (device.planTarget === "lighting") {
      inspectLighting(zoneMenuId);
    } else if (device.planTarget === "station" && spacesOn &&
      snapshot?.state.stationPlacements?.some(item => item.id === device.id && item.code === "SIM-WATER-03")) {
      clearCoverage(); setCoverageSelection({ kind: "station", id: device.id });
      setCareTarget({ key: Date.now(), stationId: device.id, section: "object" });
    }
  }
  function leaveEffectsForDeviceAction(action: () => void) {
    if (inspectingFromEffects) {
      navigateAfterOverlays(() => { setZoneMenuId(null); action(); });
    } else action();
  }
  function closeDeviceSheet() { setSceneTarget(null); clearCoverage(); }
  function startMoveFromSheet(target: FixtureTarget & Point) {
    if (locked || workInProgress || isPlacingCell || placementCode) return;
    leaveEffectsForDeviceAction(() => startFixture({ id: target.id, code: target.code, mount: target.mount, initialCell: { x: target.x, y: target.y },
      moveFrom: { x: target.x, y: target.y, viewOnly: !editing } }));
  }
  function moveFromSheetButton(target: FixtureTarget & Point) {
    return <button type="button" className={board.control} data-device-move={target.id} disabled={locked || workInProgress}
      onClick={() => startMoveFromSheet(target)}><Move size={16} aria-hidden="true" />Déplacer sur le plan</button>;
  }
  const canPlace = !locked && !isPlacingCell && !placementCode;
  const placementReason = locked ? "L’aménagement est momentanément verrouillé." : isPlacingCell || placementCode ? "Termine ou annule d’abord le placement en cours." : undefined;

  const contextContent = snapshot && draft && summary && installedSummary ? <>
    {activeModule === "production" && <>
      {productionView === "priorities" && <WarehousePriorities alerts={alerts} ready={!!currentSecurity && !!preparations.state}
        disabled={workInProgress} onOpen={openPriority} nextAction={editing ? undefined : planZones.length === 0 ? <button type="button" className={board.control} data-primary data-sylvain-target="install-empty"
          disabled={!canPlace} onClick={() => { setMode(true); openTargetedShop("substrate"); }}><Wrench size={16} aria-hidden="true" />Installer une zone</button> : showCultureShortcut ? undefined : cultureAccess} />}
      {productionView === "surface" && <WarehouseSurface summary={summary} onOpen={module => {
        const nextZone = module === "production" ? draft.zones[0] : draft.serviceZones?.find(zone => zone.kind === module);
        if (module === "production" && nextZone) selectProductionZone(nextZone.id);
        else openModule(module);
        focusContext();
      }} />}
      {(productionView === "selection" || editing && productionView === "timeline") && <>
        {coverageDetails}{zoneInspector}
        {editing && !selected && <button type="button" className={board.control} data-primary disabled={!canPlace} onClick={openShop}><ShoppingBag size={16} aria-hidden="true" />Installer du matériel</button>}
      </>}
      {!editing && (productionView === "timeline" || productionView === "priorities" && (activeRuns.length > 0 || storage?.lots.some(lot => lot.projection.stage === "curing"))) &&
        <WarehouseProduction serverNowMs={serverTime} runs={activeRuns} lots={storageError ? undefined : storage?.lots} selectedZoneId={selectedId} labelZone={labelZone} official={guidePlanReady}
          onSelectZone={id => { selectProductionZone(id); showDrawingPlan(); }} onSelectLot={selectLot}>
          {storageError && <p>{storageError}</p>}
        </WarehouseProduction>}
      {!editing && productionView === "selection" && <div className={board.sectionActions}><button type="button" className={board.control} onClick={() => setProductionView("timeline")}>
        Toutes les étapes <ArrowRight size={15} aria-hidden="true" /></button></div>}
    </>}

    {activeModule === "cleaning" && <section className={board.contextSection}>
      <h3>Nettoyage</h3>
      {coverageDetails}
      <KqWarehouseCleaningPanel register={preparations} airlockInstalled={!!installedAirlock}
        onOpenShop={code => openTargetedShop("hygiene", code)} onInspectAirlock={airlock ? () => inspectCoverage("station", airlock.id, true) : undefined} />
    </section>}

    {activeModule === "ventilation" && <section className={board.contextSection} data-warehouse-air-panel aria-label="Ventilation"
      data-sylvain-seen={guideCleanPlan && airCoverage ? "air" : undefined} data-sylvain-target="air" tabIndex={-1}>
      <h3>Extraction d’air</h3>
      {airCoverage ? <>
        <KqProgressMeter label="Surface de culture desservie" value={airCoverage.cells.filter(cell => cell.placementId !== null).length}
          max={airCoverage.cells.length} valueLabel={`${airCoverage.cells.filter(cell => cell.placementId !== null).length} / ${airCoverage.cells.length} m²`} />
        <div className={board.moduleActions}>
          {!roomEquipmentTrial && <button type="button" className={board.control} aria-pressed={showAirCoverage} data-air-coverage-toggle disabled={!!fixtureTarget || !airCoverage.cells.length}
            onClick={() => { if (showAirCoverage) clearCoverage(); else { setCoverageSelection(null); setShowAirCoverage(true); showDrawingPlan(); } }}>{showAirCoverage ? "Masquer la couverture" : "Voir la couverture"}</button>}
          <button type="button" className={board.control} data-air-shop disabled={!canPlace} onClick={() => openTargetedShop("air", "SIM-AIR-03")}><Fan size={16} aria-hidden="true" /> Choisir un appareil</button>
        </div>
        {!airCoverage.cells.length && <p>Délimite une zone de culture pour calculer la surface desservie.</p>}
        {coverageDetails}
        {airCoverage.placements.length > 0 ? <ul className={board.register}>{airCoverage.placements.map(placement => <li key={placement.id} data-air-placement={placement.id}>
          <div><strong>{getKqWarehouseDevice(placement.code)?.name}</strong><small>{placement.coveredAreaM2} / {placement.capacityM2} m² · {placement.powerWatts} W · portée {placement.rangeM} m</small>
            {editing && <small>{describeKqWarehouseAirMount(placement.mount, draft.partitions)}</small>}</div>
          <div className={board.moduleActions}>
            <button type="button" className={board.control} data-air-inspect disabled={!!fixtureTarget} onClick={() => inspectCoverage("air", placement.id, true)}>Voir le flux</button>
            <button type="button" className={board.control} data-air-move disabled={!canPlace} onClick={() => startFixture({ ...placement, initialCell: { x: placement.x, y: placement.y } })}>Déplacer</button>
            {editing && <button type="button" className={board.control} data-air-remove disabled={!canPlace} onClick={() => setFixtureToStore({ kind: "air", id: placement.id })}>Remettre en réserve</button>}
          </div>
        </li>)}</ul> : <p>Aucun ventilateur ni extracteur en place.</p>}
        {showAirCoverage && <details><summary>Surface desservie par zone</summary><ul className={board.register}>
          {draft.zones.map(zone => {
            const coverage = airCoverage.zones[zone.id];
            return coverage && <li key={zone.id}><button type="button" className={board.control} aria-pressed={selectedId === zone.id} onClick={() => { setSelectedId(zone.id); showDrawingPlan(); }}>{labelZone(zone.id)} · {coverage.coveredAreaM2} / {coverage.areaM2} m²</button></li>;
          })}
        </ul></details>}
      </> : <p>Corrige les dimensions du plan pour calculer la couverture.</p>}
      {placementReason && <p>{placementReason}</p>}
    </section>}

    {(room === "drying" || room === "storage") && <section className={board.contextSection}>
      <h3>{room === "drying" ? "Capacité de séchage" : "Place en stockage"}</h3>
      {room === "drying" && <KqProgressMeter label="Capacité par récolte" value={summary.dryingCapacityGrams} max={Math.max(summary.dryingCapacityGrams, summary.estimatedHarvestGrams)}
        valueLabel={`${mass(summary.dryingCapacityGrams)} équiv. sec`} hint={summary.activeAreaM2 ? `Potentiel matériel du plan · ${mass(summary.estimatedHarvestGrams)}` : "La récolte dépend des zones actives."} />}
      {room === "storage" && (availableStorage === null
        ? <p>Place libre à confirmer · {mass(savedActualStorageCapacity)} de capacité installée.</p>
        : <KqProgressMeter label="Capacité réservée" value={savedActualStorageCapacity - availableStorage} max={savedActualStorageCapacity}
          valueLabel={`${mass(savedActualStorageCapacity - availableStorage)} / ${mass(savedActualStorageCapacity)}`}
          tone={availableStorage < 0 ? "red" : "teal"}
          hint={availableStorage < 0 ? `${mass(-availableStorage)} au-delà de la capacité, récoltes prévues comprises.` : `${mass(availableStorage)} de place libre après réservation des récoltes.`} />)}
      <p>{currentService ? `${labelZone(currentService.id)} · ${currentService.width * currentService.height} m²` : "Choisis un poste pour aménager la surface dans le plan."}</p>
      <a className={board.control} href={postHarvestView ? `#${id}-postharvest-room` : `#${id}-activity`}>{room === "drying" ? "Gérer le séchage" : "Gérer les lots"}<ArrowRight size={15} aria-hidden="true" /></a>
    </section>}
  </> : null;

  const protectionBanner = protectionFlowerId ? <aside className={styles.protectionTarget} ref={storageProtectionTarget} tabIndex={-1} aria-label="Contenants pour le lot sélectionné" data-storage-protection-target={protectionFlowerId}>
                    <div><strong>{protectionLot?.varietyName ?? "Lot à retrouver"}</strong>
                      <p role="status">{protectionKnown ? protectionUnits > 0 ? <><b>{mass(protectionUnits / 10)}</b> sans contenant dans ce lot.</> : "Ce lot n’a plus de surplus sans contenant." : storageError || protectionLot ? "Le besoin de ce lot doit être actualisé." : !storage ? "Recherche du lot dans le stockage…" : "Ce lot n’apparaît plus dans les fleurs stockées."}</p>
                      {protectionKnown && protectionUnits > 0 ? <small>Choisis la capacité, puis enregistre le plan pour l’installer. Les contenants sont répartis entre les lots qui en ont besoin.</small> : null}
                    </div>
                    {onOpenHarvests ? <button type="button" className={styles.secondary} disabled={pending || dirty || storageBusy} data-return-protection-lot onClick={() => onOpenHarvests(protectionFlowerId)}>Revenir au lot<ArrowRight size={16} aria-hidden="true" /></button> : <Link className={styles.secondary} data-return-protection-lot aria-disabled={pending || dirty || storageBusy || undefined} onClick={event => { if (pending || dirty || storageBusy) event.preventDefault(); }} href={destinationHref("harvests", protectionFlowerId)}>Revenir au lot<ArrowRight size={16} aria-hidden="true" /></Link>}
                  </aside> : null;

  const storedOrCompletedRuns = new Map((snapshot?.completedRuns ?? []).flatMap(run =>
    run.flowerId ? [[run.runId, run.flowerId] as const] : []));
  const activeDryingRuns = postHarvestView === "drying" ? activeRuns.filter(run =>
    run.cultureCycle?.dryingReadyAt && run.stageIndex === 5 && run.phase !== "complete"
    && !storedOrCompletedRuns.has(run.runId)) : [];
  const roomForecast = postHarvestView === "drying" && snapshot && !api.isTutorial
    ? getKqDryerRoomForecast(snapshot.state, activeRuns, serverTime, storageError ? [] : storage?.staffPostHarvest) : undefined;
  const staffLots = storageError ? [] : storage?.staffPostHarvest ?? [];
  const staffInProgress = staffLots.filter(lot => lot.stage !== "ready");
  const staffStockLots = staffLots.filter(lot => lot.stage === "ready");
  const staffServerTime = Math.max(Number.isFinite(serverTime) ? serverTime : 0, Date.parse(storage?.serverNow ?? ""));
  const transferTarget = uncertainTransfer?.flowerId ?? initialFlowerId ?? ownTransferHint?.flowerId;
  const transferUnits = uncertainTransfer?.units ?? (transferTarget === ownTransferHint?.flowerId ? ownTransferHint?.units : undefined);
  const transferReceipt = confirmedTransfer ?? (postHarvestView === "drying" && !transferBusy && !transferError
    ? findKqDryingTransferReceipt(storage?.lots, transferTarget, transferUnits)
    : undefined);
  const awaitingTransferRead = uncertainTransfer !== null && !transferReceipt && storage === uncertainTransfer.before;
  const transferStillPending = uncertainTransfer !== null && !transferReceipt
    && storage?.dryingTransfers?.some(lot => lot.flowerId === uncertainTransfer.flowerId);
  const storedFlowerIds = new Set((storage?.lots ?? []).map(lot => lot.flowerId));
  const transferableLots = storageError ? [] : [...new Map((storage?.dryingTransfers ?? [])
    .filter(lot => lot.flowerId !== transferReceipt?.flowerId && !storedFlowerIds.has(lot.flowerId))
    .map(lot => [lot.flowerId, lot] as const)).values()];
  const confirmedRunIds = storageError ? [] : (storage?.dryingTransfers ?? []).flatMap(lot => lot.runId ? [lot.runId] : []);
  const dryingRuns = uniqueKqActiveDryingLots(activeDryingRuns, confirmedRunIds);
  const selectedDriedLot = postHarvestView === "drying" && transferableLots.some(lot => lot.flowerId === initialFlowerId) ? initialFlowerId : undefined;
  const focusedDryingLot = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!selectedDriedLot || selectedDriedLot === focusedDryingLot.current) return;
    const frame = requestAnimationFrame(() => {
      const row = page.current?.querySelector<HTMLElement>("[data-drying-selected]");
      if (!row) return;
      focusedDryingLot.current = selectedDriedLot;
      row.focus({ preventScroll: true });
      row.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedDriedLot]);
  const transferIdentity = transferReceipt ? `${transferReceipt.flowerId}:${transferReceipt.transferredAt}` : null;
  const focusedTransfer = useRef<string | null>(null);
  useEffect(() => {
    if (postHarvestView !== "drying" || !transferIdentity || transferIdentity === focusedTransfer.current) return;
    const frame = requestAnimationFrame(() => {
      const receipt = page.current?.querySelector<HTMLElement>("[data-drying-transfer-confirmed]");
      if (!receipt) return;
      focusedTransfer.current = transferIdentity;
      receipt.focus({ preventScroll: true });
      receipt.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [postHarvestView, transferIdentity]);
  const transferSnapshotCurrent = !transferReceipt || !storage?.dryingTransfers?.some(lot => lot.flowerId === transferReceipt.flowerId);
  const transferFreeUnits = !storageError && transferSnapshotCurrent ? storage?.capacity?.freeUnits : undefined;
  const dryingNow = Math.max(Number.isFinite(serverTime) ? serverTime : 0, Date.parse(storage?.serverNow ?? "") || 0);
  const dryingInventoryLines: KqDryingInventoryLine[] = postHarvestView === "drying" ? [
    ...dryingRuns.map(run => ({
      id: `run:${run.runId}`,
      phase: getKqDryingRunProgress(run.cultureCycle!, dryingNow)?.phase === "ready" ? "ready" as const : "drying" as const,
      reservedDryGrams: run.cultureCycle!.dryingMethod?.reservedGrams,
      expectedDryGrams: run.dryingLoss?.usableDryGrams,
    })),
    ...transferableLots.map(lot => ({
      id: `flower:${lot.flowerId}`,
      phase: Date.parse(lot.readyAt) <= dryingNow ? "ready" as const : "drying" as const,
      reservedDryGrams: lot.occupiedDryGrams ?? lot.reservedDryGrams,
      confirmedDryGrams: knownKqMass(lot.units) ? lot.units / 10 : undefined,
    })),
    ...staffInProgress.filter(lot => lot.stage === "drying").map(lot => ({
      id: `staff:${lot.id}`, phase: Date.parse(lot.readyAt) <= dryingNow ? "ready" as const : "drying" as const,
      expectedDryGrams: lot.grams,
    })),
  ] : [];
  const dryingInventory = postHarvestView === "drying" && <KqDryingInventorySummary
    lines={dryingInventoryLines} completeRead={!!snapshot?.activeRuns && !storageError && !!storage?.dryingTransfers
      && transferSnapshotCurrent && !!storage?.staffPostHarvest && !snapshot?.legacyActiveRun
      && Number.isFinite(serverTime)
      && dryingRuns.every(run => getKqDryingRunProgress(run.cultureCycle!, dryingNow) !== null)
      && transferableLots.every(lot => Number.isFinite(Date.parse(lot.readyAt)))}
    installedDryGrams={installedSummary?.dryingCapacityGrams}
    storage={storageError ? undefined : storage?.stockBreakdown} />;
  const hasDryingActivity = transferableLots.length || dryingRuns.length || transferReceipt || transferError || uncertainTransfer || storageError;
  const dryingQueue = postHarvestView === "drying" ? <>
    {dryingInventory}
    {hasDryingActivity || storage ? <section className={board.contextSection} aria-label="Lots au séchoir" data-drying-register data-loic-dryer-status={storageError ? "unavailable" : !storage || !snapshot ? "loading" : !hasDryingActivity ? "empty" : "ready"}>
    <h3 tabIndex={-1} data-sylvain-target="drying-register">Lots au séchoir</h3>
    {transferableLots.length > 0 && <ul className={board.register}>{transferableLots.map((lot, index) => <KqDryingBalance
        key={lot.flowerId} lot={lot} lotNumber={index + 1} now={dryingNow} freshGrams={lot.harvestMassReceipt?.initialFreshGrams}
        reservedDryGrams={lot.reservedDryGrams}
        storage={transferFreeUnits === undefined ? undefined : storage ?? undefined} freeUnits={transferFreeUnits} locked={transferBusy || dirty || pending || (awaitingTransferRead && lot.flowerId === uncertainTransfer?.flowerId)} selected={lot.flowerId === selectedDriedLot} controlClass={board.control}
        onTransfer={() => void transferDriedLot(lot)}
        onOpenStorage={onOpenPostHarvest ? () => onOpenPostHarvest("storage", undefined, undefined, lot.flowerId) : undefined}
      />)}</ul>}
    {transferError && <p role="alert" data-guide-flower-id={transferErrorFlowerId ?? undefined}>{transferError}</p>}
    {uncertainTransfer && !transferReceipt && <p role="status" data-drying-transfer-check data-guide-flower-id={uncertainTransfer.flowerId}>
      {storageError ? "Confirmation indisponible. Actualise le suivi avant de réessayer."
        : awaitingTransferRead ? "Confirmation non reçue. Vérification du Stockage…"
          : transferStillPending ? "Le lot est encore au Séchoir. Tu peux réessayer."
            : "Transfert non confirmé. Actualise le suivi du lot."}
    </p>}
    {storageError && <p role="status">Liste des transferts indisponible pour le moment.</p>}
    {transferReceipt && <div className={postHarvestStyles.transferReceipt} data-postharvest-transfer-receipt>
      <KqPostHarvestActionScene key={transferIdentity ?? undefined} action="transfer" phase={confirmedTransfer ? "confirmed" : "recovered"} label="Lot transféré" />
      <p role="status" tabIndex={-1} data-drying-transfer-confirmed data-guide-flower-id={transferReceipt.flowerId} data-passport-lot={transferReceipt.flowerId}><span><small>Lot {postHarvestReference(transferReceipt.flowerId)}</small><br/><strong>{mass(transferReceipt.units / 10)} au Stockage.</strong><br />Affinage commencé.</span></p>
      {onOpenPostHarvest && <button type="button" className={board.control} data-drying-see-received={transferReceipt.flowerId} data-sylvain-target="drying-receipt" onClick={() => {
        if (ownTransferHint?.flowerId === transferReceipt.flowerId) saveTransferHint(null);
        onOpenPostHarvest("storage", transferReceipt.flowerId);
      }}>Voir ce lot au Stockage</button>}
    </div>}
    {dryingRuns.length ? <ul className={board.register}>{dryingRuns.map(run => {
      const buddieName = KQ_BUDDIES.find(buddie => buddie.code === run.buddieCode)?.name;
      return <KqActiveDryingLot key={run.runId} runId={run.runId} zoneId={run.zoneId ?? undefined} name={run.varietyName ?? buddieName ?? "Récolte"} zone={run.zoneId ? labelZone(run.zoneId) : undefined}
        cycle={run.cultureCycle!} loss={run.dryingLoss} freshGrams={run.harvestMassReceipt?.initialFreshGrams}
        expectedDryGrams={run.dryingLoss?.usableDryGrams} grossDryGrams={run.dryingLoss?.grossDryGrams} provisional={run.dryingLoss?.provisional} campaign={!!run.campaignId} showLotHumidity={!roomForecast || roomForecast.status !== "forecast" || !!run.campaignId} now={dryingNow} href={`/arene/placard?view=game&run=${encodeURIComponent(run.leaderRunId ?? run.runId)}`}
        onOpen={onOpenCulture} locked={dirty || pending} />;
    })}</ul> : !transferableLots.length && !transferReceipt && !uncertainTransfer && storage && !storageError && <p>Aucun lot au Séchoir.</p>}
  </section> : null}
    {staffInProgress.length > 0 && <KqStaffPostHarvest lots={staffInProgress} now={staffServerTime} />}
  </> : null;

  const postHarvestActions = postHarvestView && <KqPostHarvestRoomNav kind={postHarvestView} shop={postHarvestShopVisible} hasPlan={!issues.length}
    busy={workInProgress || !!postHarvestPlacement} controlsId={`${id}-postharvest`} onChange={setPostHarvestShopOpen} />;
  const inWorkshop = room === "processing";
  const returnToWarehouse = () => {
    if (onOpenWarehouse) { onOpenWarehouse(); return; }
    openModule("production");
    setProductionView(editing ? "selection" : "priorities");
    requestAnimationFrame(() => page.current?.querySelector<HTMLButtonElement>('[data-warehouse-mode][aria-pressed="true"], [data-warehouse-mode-switch] button')?.focus({ preventScroll: true }));
  };
  const villageReturn = onReturnToVillage && <button type="button" className={`${board.control} ${board.villageReturn}`} data-placard-back="hub" disabled={workInProgress || removalBusy} onClick={onReturnToVillage}>
    <ArrowLeft size={16} aria-hidden="true" />Retour au village
  </button>;
  const workshopReturn = <button type="button" className={board.control} data-workshop-return disabled={workInProgress} onClick={returnToWarehouse}>
    <ArrowLeft size={16} aria-hidden="true" />Entrepôt
  </button>;
  const needsRefresh = !!error || (!loading && !snapshot);

  return <div className={embedded ? undefined : styles.overlay}>
    <section ref={page} className={`${styles.page} ${board.board}`} aria-labelledby={`${id}-title`} role={embedded ? "region" : "dialog"} aria-modal={embedded ? undefined : true} data-warehouse-v4 data-warehouse-workshop-page={inWorkshop || undefined} data-arena-tour-surface="warehouse"
      data-warehouse-first-step={firstStep}
      data-sylvain-warehouse-room={guidePlanReady ? room : undefined}
      data-loic-active-count={guidePlanReady && snapshot?.activeRuns ? snapshot.activeRuns.length : undefined}
      data-sylvain-warehouse-mode={guidePlanReady ? editing ? "arrangement" : "pilotage" : undefined}
      data-warehouse-editing={editing || undefined}
      data-sylvain-warehouse-draft={dirty || undefined}
      data-sylvain-draft-zone-count={draft?.zones.length}
      data-sylvain-active-run={guidePlanReady ? activeRuns[0]?.runId : undefined}
      data-sylvain-eligible-zone-count={guidePlanReady ? snapshot.state.zones.filter(zone => zone.id !== reservation?.zoneId && isKqWarehouseZoneOperational(zone)).length : undefined}
      data-warehouse-sylvain-loading={!api.isTutorial && loading || undefined}
      data-guide-saved-zone-count={snapshot?.state.zones.filter(isKqWarehouseZoneOperational).length}
      data-guide-assigned-zone-count={snapshot?.state.zones.filter(zone => isKqWarehouseZoneOperational(zone) && zone.buddieCode && zone.id !== reservation?.zoneId).length}
      onKeyDown={event => {
      if (event.key === "Escape" && roomEquipmentFocus && !event.defaultPrevented) { event.preventDefault(); event.stopPropagation(); clearCoverage(); return; }
      if (event.key === "Escape" && pickedBuddieRef.current) { event.preventDefault(); event.stopPropagation(); pickBuddie(null); return; }
      if (embedded || shopOpen || event.target instanceof Element && event.target.closest("[data-app-dialog]")) return;
      if (event.key === "Escape" && !event.defaultPrevented) { event.preventDefault(); navigateWithDraftGuard(onClose); }
      if (event.key !== "Tab") return;
      const nodes = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),summary,[tabindex="0"]')).filter(node => node.getClientRects().length);
      if (event.shiftKey && document.activeElement === nodes[0]) { event.preventDefault(); nodes.at(-1)?.focus(); }
      if (!event.shiftKey && document.activeElement === nodes.at(-1)) { event.preventDefault(); nodes[0]?.focus(); }
    }}>
      {postHarvestView === "storage" && capacityForDryingLot && !storageError && storage?.dryingTransfers?.some(lot => lot.flowerId === capacityForDryingLot) && <div data-storage-for-dryer>
        <p role="status">Vérifie la place libre au Stockage. Le lot est encore au Séchoir.</p>
        <button type="button" className={board.control} data-return-drying-lot onClick={() => onOpenPostHarvest?.("drying", capacityForDryingLot)}>
          Retour à ce lot au Séchoir
        </button>
      </div>}
      <div className={board.masthead} data-arena-tour="warehouse">
        <KqChapterHeading tabIndex={planFirst ? -1 : undefined} level={planFirst ? 1 : 2} title={postHarvestView === "drying" ? "Le Séchoir" : postHarvestView === "storage" ? "Le Stockage" : room === "processing" ? "Atelier" : "Entrepôt"} titleId={`${id}-title`} compact actions={<div className={board.headingActions}>
          {calendar && calendarOrigin && <KqFarmAgenda origin={calendarOrigin} now={serverTime} cutoverMs={cultivationClock?.cutoverMs} runs={activeRuns} preparations={preparations.state}
            care={orders.error ? undefined : orders.state} lots={storageError ? undefined : storage?.lots} labelZone={labelZone} dryingCapacityGrams={installedSummary?.dryingCapacityGrams} />}
          <div className={board.wallet}><small>Trésorerie</small><strong>{snapshot ? formatKqCash(snapshot.cashCents) : "—"}</strong></div>
          {!postHarvestView && !spacesOn && alerts.length > 0 && <button className={board.control} type="button" data-warehouse-priorities data-alert-count="positive" disabled={!snapshot || workInProgress} onClick={openPriorities}>
            <Bell size={16} aria-hidden="true" />{alerts.length} priorité{alerts.length > 1 ? "s" : ""}
          </button>}
          {(inWorkshop || onReturnToVillage || contextNavigation || onGuideTools) && <div className={board.contextNavigation} data-warehouse-context-navigation>
            {contextNavigation ?? (inWorkshop ? workshopReturn : villageReturn)}
            {inWorkshop ? <details className={board.roomTools} onKeyDown={event => {
              if (event.key !== "Escape" || !event.currentTarget.open) return;
              event.preventDefault();
              event.stopPropagation();
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus();
            }}>
              <summary className={board.control}>Plus <ChevronDown size={16} aria-hidden="true" /></summary>
              <div className={board.roomToolList}>
                {inWorkshop && <button type="button" className={board.control} data-warehouse-action="bilan" aria-haspopup="dialog"
                  disabled={!installedSummary || loading || workInProgress || !!fixtureTarget || !!placementCode}
                  onClick={() => { setPlacementOrigin(null); openDashboard("performance"); }}>
                  <BarChart3 size={15} aria-hidden="true" />Bilan
                </button>}
                {inWorkshop && contextNavigation && workshopReturn}
              </div>
            </details> : null}
            {onGuideTools && <span ref={onGuideTools} className={board.roomHelp} />}
          </div>}
          {!embedded && <button ref={close} className={styles.iconButton} type="button" onClick={() => navigateWithDraftGuard(onClose)} aria-label="Fermer l’entrepôt"><X size={18} aria-hidden="true" /></button>}
        </div>} />
        {!api.isTutorial && embedded && room !== "processing" && <KqFarmRoomSwitch current={postHarvestView ?? "warehouse"} busy={pending || storageBusy || !!removalBusy} roomLinks={roomLinks} />}
        {!postHarvestView && calendar && !api.isTutorial && onOpenCulture && <KqWarehouseDiceQueue runs={activeRuns} alerts={cycleAlerts} zoneNames={Object.fromEntries((snapshot?.state.zones ?? []).map(zone => [zone.id, zone.name]))} now={serverTime}
          blocked={cycleAlertsBlocked}
          refresh={refreshDice} open={openCycleAlert} />}
        {inWorkshop && needsRefresh && <button className={board.control} type="button" data-warehouse-refresh disabled={loading || workInProgress}
          onClick={() => void load()}><RefreshCw size={16} aria-hidden="true" />Actualiser l’Atelier</button>}
        {!spacesOn && !postHarvestView && !inWorkshop && <div className={board.modeBar}>
          <div className={board.modeChooser}>
            <span className={board.modeLabel} aria-hidden="true">{postHarvestView ? "Mode de la salle" : "Mode de l’entrepôt"}</span>
            {centralPlacement ? <p role="status">Irrigation &amp; nutrition · Placement de la centrale</p> : <div className={board.modeSwitch} role="group" data-kq-palette="choices" aria-label="Mode du plan" data-warehouse-mode-switch={editing ? "arrangement" : "pilotage"}>
              <button type="button" data-warehouse-mode="pilotage" aria-pressed={!editing} disabled={workInProgress || pending || dirty}
                aria-labelledby={`${id}-mode-pilotage`} aria-describedby={`${id}-mode-pilotage-detail`} onClick={() => setMode(false)}>
                <Gauge size={20} aria-hidden="true" />
                <span className={board.modeText}><strong id={`${id}-mode-pilotage`}>Piloter</strong>
                  <small id={`${id}-mode-pilotage-detail`}>{dirty ? "Brouillon en cours" : "Suivre l’activité"}</small></span>
              </button>
              <button type="button" data-warehouse-mode="arrangement" data-warehouse-build-shop={!editing || undefined} data-sylvain-target={!editing ? "install-shop" : undefined} aria-pressed={editing} disabled={workInProgress || locked}
                aria-labelledby={`${id}-mode-arrangement`} aria-describedby={`${id}-mode-arrangement-detail`} onClick={() => setMode(true)}>
                <Wrench size={20} aria-hidden="true" />
                <span className={board.modeText}><strong id={`${id}-mode-arrangement`}>Aménager</strong>
                  <small id={`${id}-mode-arrangement-detail`}>Modifier le plan</small></span>
              </button>
            </div>}
            {firstPlanAction}
          </div>
          <div className={board.modeActions}>
            <button type="button" className={board.control} data-warehouse-action={editing ? "reserve" : "bilan"} aria-haspopup="dialog"
              disabled={!installedSummary || loading || workInProgress || !!fixtureTarget || !!placementCode}
              onClick={() => { setPlacementOrigin(null); openDashboard(editing ? "reserve" : "performance"); }}>
              {editing ? <><Package size={15} aria-hidden="true" />Réserve</> : <><BarChart3 size={15} aria-hidden="true" />Bilan</>}
            </button>
            <button className={styles.iconButton} type="button" data-warehouse-refresh data-needs-refresh={!!error || (!loading && !snapshot) || undefined} aria-label="Actualiser l’entrepôt" disabled={pending || removalBusy || loading || dirty || workInProgress || !!removalAttempt.current}
              onClick={() => { void load(); if (operationsAvailable && !preparations.uncertain) preparations.refresh(); }}><RefreshCw size={16} aria-hidden="true" /></button>
          </div>
        </div>}
      </div>
      {error && <p className={styles.error} role="alert"><CircleAlert size={17} aria-hidden="true" />{error}{!snapshot && <button type="button" onClick={() => void load()} disabled={pending}>Recharger</button>}</p>}
      {staleDraft && <div className={styles.warning} role="status"><p>Le plan enregistré a changé depuis ton brouillon. Reprends-le pour vérifier le nouveau devis avant d’enregistrer.</p>
        <div className={styles.buttons}><button type="button" className={board.control} disabled={locked} onClick={() => { setMode(true); setDraft(staleDraft.state); setStaleDraft(null); }}>Examiner le brouillon</button>
          <button type="button" className={board.control} disabled={locked} onClick={() => setStaleDraft(null)}>Garder le plan enregistré</button></div></div>}
      {snapshot?.activeRun && !zoneCultures && <p className={styles.warning}><CircleAlert size={17} aria-hidden="true" />L’aménagement est verrouillé jusqu’à la récolte de la culture en cours.</p>}
      {snapshot?.legacyActiveRun && <p className={styles.warning}>Termine ta culture en cours pour ouvrir les cultures par zone. <Link href="/arene/placard?view=game">Reprendre</Link></p>}
      {adoptingServicePlan && <p className={styles.warning} data-warehouse-adoption>Seul le matériel affecté aux zones comptera dans la capacité. Le reste sera conservé en réserve.{adoptionBlocked && " Agrandis le stockage pour accueillir tes lots."}</p>}
      {adoptionBlocked && !adoptingServicePlan && <p className={styles.warning} data-warehouse-capacity-blocked>Stockage insuffisant pour tes lots. Agrandis la zone ou change de gamme.</p>}
      {!snapshot || !draft || !summary || !installedSummary ? <div className={styles.loading} role="status">{loading
        ? <KqLoadingContent>Chargement de ton installation…</KqLoadingContent>
        : "L’entrepôt n’est pas disponible. Tu peux réessayer avec le bouton Actualiser."}</div> : <>
          {firstInstallationConfirmed && <div className={`${styles.campaignLaunch} ${styles.preparationAccess}`} data-warehouse-first-installation>
            <div className={styles.firstInstallation}>
              <span role="status"><strong>{firstWoodBed ? `Matériel installé · ${WAREHOUSE_FIRST_STEPS[firstBedStep].label}` : "Zone équipée pour semer"}</strong>{notice && <small>{notice}</small>}</span>
              <small data-first-installation-cash={snapshot.cashCents}>En caisse : {formatKqCash(snapshot.cashCents)}</small>
              {firstHarvest && <p data-first-harvest-preparation>
                {firstHarvest.missing.length ? <>À prévoir pour la récolte : {firstHarvest.missing.join(" et ")}. {firstWoodBed ? "Vérifie ton bac avant le semis." : "Tu peux choisir ta variété maintenant."}</>
                  : <>Matériel de récolte installé : séchage {mass(firstHarvest.drying)} · stockage {mass(firstHarvest.storage)}.</>}
              </p>}
            </div>
            <div className={styles.buttons}>
              {firstWoodBed ? <button type="button" {...firstPreparationAction} onClick={() => {
                setMode(false);
                if (unifiedZone) {
                  openZoneMenu(firstWoodBed.id); setZoneMenuPage("soil");
                } else { setSelectedId(firstWoodBed.id); setBedTarget({ id: firstWoodBed.id, name: firstWoodBed.name }); }
              }}>{WAREHOUSE_FIRST_STEPS[firstBedStep].label}<ArrowRight size={15} aria-hidden="true" /></button> : onOpenCulture ? <button type="button" {...firstPreparationAction} onClick={() => onOpenCulture(firstPreparationHref)}>{firstPreparationLabel}</button>
                : <Link {...firstPreparationAction} href={firstPreparationHref}>{firstPreparationLabel}</Link>}
              <button type="button" className={styles.secondary} data-warehouse-review-installed onClick={() => {
                const zone = snapshot.state.zones.find(zone => zone.id !== reservation?.zoneId && isKqWarehouseZoneOperational(zone));
                if (zone) selectProductionZone(zone.id);
                showDrawingPlan();
              }}>Revoir mon plan</button>
            </div>
          </div>}
          {!postHarvestView && room !== "processing" && !editing && !spacesOn && <WarehouseModules id={id} detachedRooms={!!onOpenPostHarvest} active={activeModule} disabled={workInProgress || pending} onOpen={openModule} />}
          {!postHarvestView && !spacesOn && !inWorkshop && pilotageMetrics && <>
            <div className={board.desktopMetrics}>{pilotageMetrics}</div>
            <details className={board.mobileMetrics}><summary>Aperçu des cultures</summary>{pilotageMetrics}</details>
          </>}
          {!postHarvestView && !spacesOn && !inWorkshop && showCultureShortcut && cultureAccess && <div className={styles.cultureShortcut}>{cultureAccess}</div>}
          {notice && !dirty && !firstInstallationConfirmed && <p ref={savedNotice} tabIndex={-1} data-warehouse-save-notice className={styles.notice} role="status"><Check size={17} aria-hidden="true" />{notice}</p>}
          {(postHarvestShopVisible || issues.length > 0) && postHarvestActions}
          {postHarvestView && <div id={`${id}-postharvest-shop`} hidden={!postHarvestShopVisible}>
            {postHarvestShopVisible && <KqWarehousePostHarvest key={postHarvestView} kind={postHarvestView} view="shop" onInspectFailed={openPostHarvestService} state={draft} installedState={snapshot.state}
              billing={snapshot.storageClimateBilling} serviceReadout={snapshot.postHarvestService} maintenance={postHarvestMaintenance} disabled={locked || !!reservation} roomControls
              onPlaceDevice={placeDevice} onEditZone={editServiceZone} onUpgradeZone={upgradeServiceZone}
              onSetStorageClimate={postHarvestView === "storage" ? setStorageClimate : undefined}
              beforeConfiguration={postHarvestView === "storage" ? protectionBanner : undefined} />}
          </div>}
          <div role={postHarvestView || room === "processing" || spacesOn ? undefined : "tabpanel"} id={`${id}-module-panel`} aria-labelledby={postHarvestView || room === "processing" || spacesOn ? undefined : `${id}-${activeModule}-tab`}>
            {!spacesOn && !editing && activeModule === "irrigation" && !api.isTutorial && <KqWarehouseCareOrders
              onOpenSoil={zoneId => {
                const bed = snapshot.state.zones.find(item => item.id === zoneId && item.optionCodes?.includes("SIM-SUBSTRATE-01"));
                if (bed) { rememberZoneFocus(); setBedTarget({ id: bed.id, name: bed.name }); }
              }}
              plan={snapshot.state} runs={growingRuns} orders={orders} register={preparations} target={careTarget} cashCents={snapshot.cashCents}
              roomEditor={warehouseEditor} roomRef={workspace} roomEvent={careEvent} renderStationMaintenance={renderStationMaintenance}
              onHealthChanged={() => { void load(undefined, true); }}
              onCreateZone={() => { setMode(true); openTargetedShop("substrate"); }}
              disabled={locked || workInProgress} canPlace={canPlace}
              onLocate={zoneId => {
                setSelectedId(zoneId); setLocateZone(current => ({ id: zoneId, sequence: (current?.sequence ?? 0) + 1 }));
                showDrawingPlan();
              }} onMove={moveExistingCentral}
              onInspect={stationId => { setCoverageSelection({ kind: "station", id: stationId }); showDrawingPlan(); }} /> }
            {!postHarvestView && room !== "processing" && (editing || activeModule !== "irrigation" || api.isTutorial) && <div className={board.floor} ref={workspace} data-warehouse-cultures={zoneCultures || undefined} data-warehouse-managing={editing || undefined}
              data-irrigation-floor={activeModule === "irrigation" && !editing || undefined} data-warehouse-plan-first={spacesOn && !editing && activeModule === "production" || undefined}>
              <div className={board.sceneColumn}>
                {spacesOn && !editing && firstPlanAction && !isPlacingCell && <div className={board.firstPlanChoices}>
                  {firstPlanAction}
                  <button type="button" className={board.control} data-plan-edit-toggle
                    data-sylvain-target="install-plan" aria-pressed={false} disabled={pending || locked} onClick={editPlanWorkspace}>
                    <Wrench size={16} aria-hidden="true" />Aménager moi-même</button>
                </div>}
                {editing && !centralPlacement && !isPlacingCell && !placementCode && <div className={board.planToolbar}>
                  <button type="button" className={board.control} data-primary data-warehouse-build-shop data-warehouse-action="shop" data-sylvain-target="install-material" aria-haspopup="dialog" disabled={!canPlace}
                    onClick={() => { setPlacementOrigin(null); setSceneTarget(null); openTargetedShop(getKqWarehouseDepartment(room)); }}>
                    <ShoppingBag size={17} aria-hidden="true" />Ajouter du matériel</button>
                  {firstFreeCell && <button type="button" className={board.control} disabled={!canPlace} onClick={() => selectSceneFloor(firstFreeCell)}>Sol libre</button>}
                </div>}
                <div className={board.sceneFrame} data-sylvain-target={drawingKind === "culture" ? "install-placement" : undefined} tabIndex={drawingKind === "culture" ? -1 : undefined}>{warehouseScene}</div>
                {spacesOn && !editing && activeModule === "production" && !inspectingFloorFixture && coverageSelection?.kind === "lighting" && coverageDetails}
                {!inspectingFloorFixture && inspectedFan && roomLife && inspectedFan.assetId && <section className={board.planToolbar} data-air-machine-detail aria-label="Extracteur sélectionné">
                  <div><strong>{getKqWarehouseDevice(inspectedFan.code)?.name ?? "Extracteur"}</strong>
                    <KqRoomEquipmentLifeCard key={inspectedFan.assetId} assetId={inspectedFan.assetId} adapter={roomLife}
                      disabled={editing || dirty || locked || pending} buttonClass={board.control} onReport={recordRoomLife}
                      onBuyNew={() => openTargetedShop("air", inspectedFan.code)} /></div>
                  <button type="button" className={board.control} onClick={() => {
                    const target = Array.from(workspace.current?.querySelectorAll<HTMLButtonElement>("[data-warehouse-equipment-hit]") ?? [])
                      .find(button => button.dataset.warehouseEquipmentHit === inspectedFan.id);
                    setSceneTarget(null); clearCoverage(); target?.focus({ preventScroll: true });
                  }}>Fermer la fiche</button>
                </section>}
                <AppDialog open={!!(inspectedRoom && roomOffer && !isPlacingCell)} title={roomOffer?.name ?? "Matériel installé"}
                  onClose={closeDeviceSheet} closeLabel={inspectingFromEffects ? "Retour aux effets" : undefined} className={styles.placedDeviceDialog} dialogProps={{ "data-warehouse-device-sheet": inspectedRoom?.id }}>
                  {inspectedRoom && moveFromSheetButton(inspectedRoom)}
                  {inspectedRoom && draft && <KqPlacedDeviceSheet device={inspectedRoom} state={draft} dimensions={dimensions}
                    condition={roomInspectionState} wear={inspectedRoomAsset?.wearPercent}
                    life={roomLife && inspectedRoom.assetId ? <KqRoomEquipmentLifeCard showWearGauge key={inspectedRoom.assetId} assetId={inspectedRoom.assetId}
                      adapter={roomLife} disabled={editing || dirty || locked || pending} buttonClass={board.control} onReport={recordRoomLife}
                      onBuyNew={() => leaveEffectsForDeviceAction(() => { closeDeviceSheet(); openTargetedShop(roomOffer?.family ?? "climate", inspectedRoom.code); })} /> : undefined} />}
                </AppDialog>
                <AppDialog open={inspectingFloorFixture} title={inspectionTitle} onClose={closeDeviceSheet} closeLabel={inspectingFromEffects ? "Retour aux effets" : undefined}
                  className={styles.placedDeviceDialog} dialogProps={{ "data-warehouse-device-sheet": inspectedHandling?.code ?? coverageSelection?.id }}>
                  {inspectedFan && moveFromSheetButton(inspectedFan)}
                  {inspectedHandling && moveFromSheetButton({ ...inspectedHandling, id: inspectedHandling.code })}
                  {inspectedHandling && <div className={styles.placedDeviceBody}><section>
                    <h3>Utilité</h3><p>{KQ_WAREHOUSE_HANDLING[inspectedHandling.code].operation}.</p>
                    <p>Aucun bonus ni zone d’action sur les cultures. Pas de consommation électrique.</p>
                    {(() => {
                      const wear = getKqWarehouseHandling(snapshot.state, snapshot.cultureEquipment)[inspectedHandling.code];
                      return <><KqEquipmentWearGauge remaining={wear === undefined ? undefined : 100 - wear} />
                        {wear !== undefined && <p>Gain de temps : {Math.round(100 * getKqWarehouseHandlingSaving(inspectedHandling.code, wear))} %.</p>}</>;
                    })()}
                  </section></div>}
                  {!inspectedHandling && <>
                    {inspectedFan && <div className={styles.placedDeviceBody}><section>
                      <h3>État et consommation</h3><p>{getKqWarehouseDevice(inspectedFan.code)?.watts ?? "—"} W de puissance nominale.</p>
                      {roomLife && inspectedFan.assetId ? <KqRoomEquipmentLifeCard showWearGauge key={inspectedFan.assetId} assetId={inspectedFan.assetId} adapter={roomLife}
                        disabled={editing || dirty || locked || pending} buttonClass={board.control} onReport={recordRoomLife}
                        onBuyNew={() => leaveEffectsForDeviceAction(() => { closeDeviceSheet(); openTargetedShop("air", inspectedFan.code); })} /> : <KqEquipmentWearGauge />}
                    </section></div>}
                    {inspectedFan?.assetId && roomLifeReports[inspectedFan.assetId]?.operational === false
                      ? <p>Aucun effet actuel sur les cultures.</p> : coverageDetails}
                  </>}
                </AppDialog>
                {spacesOn && !centralPlacement && !workInProgress && !dirty && (editing || !firstPlanAction) && <button type="button" className={board.control}
                  data-plan-edit-toggle data-sylvain-target={!editing ? "install-plan" : undefined} aria-pressed={editing} disabled={pending || locked} onClick={() => {
                    if (editing) { openModule("production"); setMode(false); }
                    else editPlanWorkspace();
                  }}><Wrench size={16} aria-hidden="true" />{editing ? "Quitter l’aménagement" : "Aménager"}</button>}
                {editing && <div className={board.draftBar}>
                  <span role="status" data-warehouse-draft={dirty || undefined}>{dirty ? draftStored ? "Brouillon · cet onglet" : "Brouillon" : "Plan enregistré"}</span>
                  <button type="button" className={board.control} aria-label="Annuler la dernière modification" disabled={!draftState.past.length || locked || isPlacingCell || !!placementCode} onClick={() => restoreDraftStep("past")}><Undo2 size={17} aria-hidden="true" /></button>
                  <button type="button" className={board.control} aria-label="Rétablir la modification" disabled={!draftState.future.length || locked || isPlacingCell || !!placementCode} onClick={() => restoreDraftStep("future")}><Redo2 size={17} aria-hidden="true" /></button>
                  {dirty && <button type="button" className={board.control} data-primary data-sylvain-target="install-review" disabled={isPlacingCell || !!placementCode} onClick={reviewPlan}>{payable === null ? "Voir le devis" : `Devis · ${formatKqCash(payable)}`}</button>}
                </div>}
                {spacesOn && !editing && !centralPlacement && <button type="button" className={board.control}
                  data-warehouse-general-shop aria-haspopup="dialog" disabled={locked || workInProgress}
                  onClick={() => openTargetedShop("substrate")}><ShoppingBag size={16} aria-hidden="true" />Boutique de l’Entrepôt</button>}
                {spacesOn && !editing && !centralPlacement && <details className={board.secondaryControls}>
                  <summary>Gestion de l’entrepôt</summary>
                  <div className={board.sectionActions}>
                    <button type="button" className={board.control} data-warehouse-open-reserve onClick={() => openDashboard("reserve")}><Package size={16} aria-hidden="true" />Réserve</button>
                    <button type="button" className={board.control} onClick={() => openDashboard("performance")}>Bilan</button>
                    <button type="button" className={board.control} data-warehouse-module="cleaning" onClick={() => { openModule("cleaning"); focusContext(); }}>Nettoyage</button>
                    <button type="button" className={board.control} onClick={() => { openModule("ventilation"); focusContext(); }}>Ventilation</button>
                    <button type="button" className={board.control} onClick={() => { openModule("security"); focusContext(); }}>Sécurité</button>
                    {activeModule !== "production" && <button type="button" className={board.control} onClick={() => openModule("production")}>Fermer les réglages</button>}
                  </div>
                </details>}
                {editing && !spacesOn && <details className={board.secondaryControls}>
                  <summary>Indicateurs et activités</summary>
                  <WarehouseMetrics summary={summary} count={zoneCultures ? activeRuns.length : Number(snapshot.activeRun)}
                    stock={stock} stockFree={availableStorage} disabled={workInProgress || isPlacingCell}
                    onSurface={() => { openModule("production"); setProductionView("surface"); focusContext(); }}
                    onProduction={() => { openModule("production"); focusContext(); }}
                    onStorage={() => { openModule("storage"); focusContext(); }}
                    onCosts={() => openDashboard("costs")} />
                  <WarehouseModules id={id} active={activeModule} disabled={workInProgress || pending || isPlacingCell} onOpen={module => { openModule(module); focusContext(); }} />
                </details>}
                {!zoneCultures && !dirty && !snapshot.legacyActiveRun && <Link className={board.control} href="/arene/placard?view=game">{snapshot.activeRun ? "Reprendre" : "Cultiver"}<ArrowRight size={15} aria-hidden="true" /></Link>}
              </div>
              <aside ref={context} tabIndex={-1} className={board.context} aria-label="Détails de l’entrepôt" data-warehouse-context
                hidden={spacesOn && !editing && activeModule === "production" || activeModule === "irrigation" && !fixtureTarget && !placementCode}>
                {fixtureTarget && <section className={styles.airPanel} data-fixture-placement={fixtureTarget.code} aria-label="Placement sur le plan">
                  <h3>{roomTarget?.name ?? (handlingTarget ? KQ_WAREHOUSE_HANDLING[handlingTarget.code].name : stationTarget ? KQ_WAREHOUSE_STATIONS[stationTarget.code].name : getKqWarehouseDevice(fixtureTarget.code)?.name)}</h3>
                  {airTarget && <KqWarehouseAirMountPicker dimensions={dimensions} partitions={draft.partitions} mount={airTarget.mount} disabled={locked}
                    onChange={(mount, initialCell) => { setFixtureTarget({ ...airTarget, mount, initialCell }); setFixtureCell(initialCell ?? null); setError(""); showDrawingPlan(); }} />}
                  {stationTarget?.code === "SIM-HYGIENE-03" && <p><strong>{snapshot.state.optionInventory?.some(item => item.code === stationTarget.code && item.quantity > 0)
                    ? "Sas déjà acquis · pose gratuite"
                    : `${formatKqCash(KQ_WAREHOUSE_STATIONS[stationTarget.code].priceCents)} · pose comprise`}</strong></p>}
                  {!roomTarget && <p>{handlingTarget ? "Choisis une case libre, puis confirme l’emplacement." : airTarget?.mount ? "Choisis un point d’accroche sur le mur ou la paroi indiquée." : stationTarget?.code === "SIM-HYGIENE-03" ? `Place le sas à la porte sud, puis confirme le devis. Dès le prochain semis, le risque d’infections, de ravageurs et de virus diminue de ${KQ_ENTRANCE_AIRLOCK_PREVENTION_PERCENT} % dans tout l’entrepôt.` : stationTarget?.code === "SIM-WATER-03" ? "Choisis une case libre. Les raccordements peuvent être réglés après confirmation de l’emplacement." : "Choisis une case sur le plan pour voir la portée de l’appareil."}</p>}
                  {stationTarget?.code === "SIM-HYGIENE-03" && <button type="button" data-station-install-entrance className={styles.primary} disabled={locked} onClick={() => { stageAt(getKqWarehouseStationEntrance(dimensions)); showDrawingPlan(); }}>Choisir l’entrée</button>}
                  {stationTarget && draft.stationPlacements === undefined && draft.zones.some(zone => zone.optionCodes?.some(isKqWarehouseStationCode)) &&
                    <p>Au passage aux postes physiques, les anciens modules des zones retourneront en réserve. Le devis détaille les zones modifiées.</p>}
                  {error && <p role="alert" className={styles.error}>{error}</p>}
                </section>}
                {placementCode && <section className={styles.airPanel} data-warehouse-placement={placementCode} ref={placementPanel} tabIndex={-1} aria-labelledby={`${id}-placement-title`}>
                  <h3 id={`${id}-placement-title`}>{placementName}</h3>
                  <p>{existingZoneOnly ? "Choisis un bac existant à équiper." : placingBed ? "Touche une case libre pour un bac de 1 m². Glisse pour agrandir le bac." : drawingKind ? "Touche une case libre, glisse pour tracer une surface ou choisis une zone existante." : "Choisis son emplacement sur le plan."}</p>
                  {placementTargets.length > 0 && <div className={styles.airActions} role="group" aria-label="Équiper une zone existante">
                    {placementTargets.map(zone => {
                      const count = placementDevice?.kind === "lighting" ? getKqWarehouseLightingCount(zone.width, zone.height, placementDevice.code) : 0;
                      const area = zone.width * zone.height;
                      return <button key={zone.id} type="button" className={styles.secondary} data-warehouse-build-target={zone.id} data-sylvain-target={placementDevice?.kind === "lighting" ? "install-placement" : undefined} disabled={locked} onClick={() => equipTarget(zone)}>{getKqZoneIdentity(draft, zone.id)?.label ?? zone.name} · {area} m²{count > 0 && ` · ${count} lampe${count > 1 ? "s" : ""}`}{occupiedZoneIds.includes(zone.id) && " · prochain cycle"}</button>;
                    })}
                    {!existingZoneOnly && <button type="button" className={styles.secondary} data-warehouse-build-floor onClick={() => showDrawingPlan()}>Placer sur le sol libre</button>}
                  </div>}
                  <button type="button" className={styles.secondary} data-warehouse-placement-cancel onClick={() => { setPlacementCode(null); setError(""); }}>Annuler le placement</button>
                  {error && <p role="alert" className={styles.error}>{error}</p>}
                </section>}
                {room === "culture" && !fixtureTarget && editing && draft.zones.some(zone => zone.optionCodes?.some(getKqRoomEquipmentOffer)) && <details className={styles.airPanel} data-room-legacy-devices>
                  <summary>Appareils anciennement affectés à un bac</summary>
                  {draft.zones.flatMap(zone => (zone.optionCodes ?? []).flatMap(code => {
                    const offer = getKqRoomEquipmentOffer(code);
                    return offer ? [<div key={`${zone.id}:${code}`}>
                      <p>{zone.name} · {offer.name}. Replace un appareil et garde les autres en réserve.</p>
                      <button className={styles.secondary} type="button" disabled={locked}
                        onClick={() => startFixture({ id:createClientRequestKey(), code, fromZoneId:zone.id })}>Replacer sur le plan</button>
                      <button className={styles.secondary} type="button" disabled={locked}
                        onClick={() => { updateDraft({ ...draft, roomEquipment:draft.roomEquipment ?? [], zones:draft.zones.map(bac => bac.id === zone.id
                          ? { ...bac, optionCodes:bac.optionCodes?.filter(used => used !== code) } : bac) }); reviewPlan(); }}>Ranger sans enlever le bac</button>
                    </div>] : [];
                  }))}
                </details>}
                {room === "culture" && !fixtureTarget && !!draft.roomEquipment?.length && <details className={styles.airPanel} data-room-equipment-inventory>
                  <summary>Appareils de la pièce · {draft.roomEquipment.length}</summary>
                  {draft.roomEquipment.map(item => <section key={item.id}>
                    <h3>{getKqRoomEquipmentOffer(item.code)?.name}</h3>
                    <p>{roomProjection.find(device => device.id === item.id)?.covered.length ?? 0} m² desservis</p>
                    {item.assetId && snapshot.cultureEquipment?.assets.find(asset => asset.id === item.assetId) && <p>Usure enregistrée · {snapshot.cultureEquipment.assets.find(asset => asset.id === item.assetId)?.wearPercent} %</p>}
                    <div className={styles.airActions}>
                      <button className={styles.secondary} type="button" aria-pressed={roomEquipmentFocus === item.id}
                        onClick={() => { inspectRoomEquipment(item.id); showDrawingPlan(); }}>Portée</button>
                      <button className={styles.secondary} type="button" disabled={locked || !editing}
                        onClick={() => startFixture({ id:item.id, code:item.code, initialCell:item })}>Déplacer</button>
                      <button className={styles.secondary} type="button" disabled={locked || !editing}
                        onClick={() => { updateDraft({ ...draft, roomEquipment:draft.roomEquipment?.filter(device => device.id !== item.id) });
                          setRoomEquipmentFocus(undefined); setNotice("Retour en réserve à la confirmation du devis."); reviewPlan(); }}>Ranger</button>
                    </div>
                  </section>)}
                </details>}
                {(!spacesOn || editing || activeModule !== "production") && contextContent}
                {(!spacesOn || activeModule === "security") && (!api.isTutorial || activeModule === "security") && <div hidden={activeModule !== "security"}>
                  {dirty && <p className={board.contextIntro}>La sécurité affiche les emplacements enregistrés. Enregistre le plan pour voir sa couverture sur la scène.</p>}
                  <KqWarehouseSecurity variant="inline" active={activeModule === "security"} layoutRevision={snapshot.revision} onSnapshotChange={setSecuritySnapshot}
                    selectedCameraId={cameraId} onSelectCamera={selectCamera} coverageVisible={securityCoverage && !dirty}
                    onToggleCoverage={dirty ? undefined : () => {
                      setSecurityCoverage(value => !value); setCoverageSelection(null); setShowAirCoverage(false);
                      if (!securityCoverage) showDrawingPlan();
                    }}
                    onChanged={acceptWallet} onBusyChange={setSecurityBusy} onSelectZone={id => { setSelectedId(id); showDrawingPlan(); }} calendarOrigin={calendarOrigin} />
                </div>}
              </aside>
              {showBuddieDock && <KqWarehouseBuddieDock warehouse={draft} previewZoneId={selectedId ?? undefined} plantedOn={calendar?.isoDate} clock={cultivationClock} buddies={buddies} runs={activeRuns} zones={draft.zones} disabled={locked} open={buddiesOpen} onOpenChange={setBuddiesOpen} selectedCode={pickedBuddie} onPick={pickBuddie} onDragPoint={dragBuddie} onDrop={dropBuddie} />}
              {mainPlanReview}
            </div>}
            {room !== "culture" && <div className={board.wideActivity} id={postHarvestView ? `${id}-postharvest-room` : `${id}-activity`}
              hidden={postHarvestShopVisible} data-warehouse-wide-activity>
              {room === "drying" && (issues.length ? <>{dryingQueue}<div role="alert"><p>{issues[0]}</p><button type="button" className={styles.secondary} onClick={() => postHarvestView ? resetDraft() : setMode(true)}>{postHarvestView ? "Revenir aux dimensions enregistrées" : "Corriger les dimensions sur le plan"}</button></div></> : <KqWarehousePostHarvest kind={room} state={draft} installedState={snapshot.state} billing={snapshot.storageClimateBilling} serviceReadout={snapshot.postHarvestService} maintenance={postHarvestMaintenance} disabled={locked || !!reservation} roomControls={!!postHarvestView} onPlaceDevice={placeDevice} onEditZone={editServiceZone} onUpgradeZone={upgradeServiceZone} onSetStorageClimate={setStorageClimate}
                afterOverview={room === "drying" ? dryingQueue : undefined} roomForecast={roomForecast} roomActions={!postHarvestShopVisible && postHarvestActions}
                dryingClock={{ serverTime, cutoverAt: snapshot.cutoverAt }}
                onMoveDryerObject={postHarvestView === "drying" ? movePostHarvestObject : undefined}
                dryerClimateConfirmation={inlineThermostatSave ? {
                  onSave: () => void save(), onCancel: resetDraft, pending, disabled: saveLocked || !affordable || adoptionBlocked || productionInstallationBlocked,
                  uncertain: saveOutcome === "unknown", error: planSaveError?.draft === draft ? planSaveError?.message : undefined,
                } : undefined}
                dryerMoveConfirmation={inlineDryerMoveSave ? {
                  onSave: () => void save(), onCancel: resetDraft, pending, disabled: saveLocked || !affordable || adoptionBlocked || productionInstallationBlocked,
                  uncertain: saveOutcome === "unknown", error: planSaveError?.draft === draft ? planSaveError?.message : undefined,
                } : undefined} onExpandDryer={postHarvestView === "drying" ? expandDryer : undefined} onSetDryingClimate={postHarvestView === "drying" ? setDryingClimate : undefined} view={postHarvestView ? "room" : "all"} />)}
              {room === "processing" && <>
                <div hidden={workshopTab === "machines" && workshopShop} ref={workshopActions} className={`${board.moduleActions} ${board.workshopActions}`} role="group" data-kq-palette="choices" aria-label="Activités de l’atelier" data-workshop-tabs>
                  <button type="button" className={board.control} aria-pressed={workshopTab === "trim"} disabled={workshopBusy} onClick={() => setWorkshopTab("trim")}><Scissors size={16} aria-hidden="true" />Trim</button>
                  <button type="button" className={board.control} aria-pressed={workshopTab === "extracts"} disabled={workshopBusy} onClick={() => setWorkshopTab("extracts")}><FlaskConical size={16} aria-hidden="true" />Extractions</button>
                  <button type="button" className={board.control} aria-pressed={workshopTab === "machines"} disabled={workshopBusy} onClick={() => setWorkshopTab("machines")}><Wrench size={16} aria-hidden="true" />Machines</button>
                </div>
                {dirty ? <><p className={styles.warning}>Enregistre ou annule ton aménagement avant de travailler dans l’atelier.</p>{mainPlanReview}</>
                : <div className={styles.workshop} data-warehouse-workshop data-workshop-section={workshopTab}>
                  {workshopTab === "trim" ? <KqWorkshopTrimDesk initialFlowerId={initialFlowerId} initialEmployeeId={initialEmployeeId}
                    onBusyChange={setWorkshopBusy} disabled={pending || loading} onOpenHarvests={onOpenHarvests} />
                    : workshopTab === "extracts" ? <KqCommerceDesk workshop initialFlowerId={extractionLot.flowerId} initialLotId={extractionLot.lotId}
                      onLotSelectionChange={(lotId, flowerId) => setExtractionLot({ lotId, flowerId })} onBusyChange={setWorkshopBusy} onOpenHarvests={onOpenHarvests ? () => onOpenHarvests() : undefined}
                      onOpenShop={code => openWorkshopShop(code, true)} onOpenStorage={flowerId => flowerId ? selectLot(flowerId) : openModule("storage")} />
                    : workshopShop ? <KqEquipmentCatalogModal embedded workshopOnly workshopBackToExtraction={resumeExtraction} initialEquipmentCode={workshopEquipmentCode} onBusyChange={setWorkshopBusy} onClose={closeWorkshopShop} />
                    : <KqWarehouseEntry embedded workshopOnly showWorkshopHeading={false} initialEquipmentCode={workshopEquipmentCode} onBusyChange={setWorkshopBusy} onClose={() => openModule("storage")} onOpenShop={openWorkshopShop} onOpenTransform={() => { setExtractionLot({ flowerId: undefined, lotId: undefined }); setWorkshopTab("extracts"); }} />}
                </div>}
              </>}
              {room === "storage" && <div>
                {postHarvestView === "storage" && !issues.length && <KqWarehousePostHarvest kind="storage" storageReadFailed={!!storageError} state={draft} installedState={snapshot.state}
                  billing={snapshot.storageClimateBilling} serviceReadout={snapshot.postHarvestService} maintenance={postHarvestMaintenance} disabled={locked || !!reservation} roomControls view="room"
                  roomActions={!postHarvestShopVisible && postHarvestActions} storageFreeUnits={!storageError ? storage?.capacity?.freeUnits : undefined}
                  storage={!storageError ? storage : null} onOpenStorageLot={selectLot} storagePlanView={storagePlanView} locateStorageCell={locateStorageCell}
                  onPlaceDevice={placeDevice} onEditZone={editServiceZone} onUpgradeZone={upgradeServiceZone}
                  onSetStorageClimate={setStorageClimate} onMoveDryerObject={movePostHarvestObject}
                  dryerMoveConfirmation={inlineDryerMoveSave ? {
                    onSave: () => void save(), onCancel: resetDraft, pending, disabled: saveLocked || !affordable || adoptionBlocked || productionInstallationBlocked,
                    uncertain: saveOutcome === "unknown", error: planSaveError?.draft === draft ? planSaveError?.message : undefined,
                  } : undefined} />}
                {dirty && <p className={styles.warning}>Enregistre ou annule ton aménagement avant de déplacer les récoltes.</p>}
                {staffStockLots.length > 0 && <KqStaffPostHarvest lots={staffStockLots} now={staffServerTime} storage />}
                <KqHarvestStorage initialFlowerId={storageFlowerId} runByFlowerId={Object.fromEntries([...storedOrCompletedRuns].map(([run, flower]) => [flower, run]))} focusRequest={storageFocusRequest} onReturnToStorageCell={storageReturnCell ? returnToStorageCell : undefined} lotLocations={lotLocations} onLocateStorageCell={cellId => setLocateStorageCell({ id: cellId })} juryReturnView="workshop" showWarehouseLink={false} showOverviewLink={false} compactInventory={postHarvestView === "storage"}
                  disabled={pending || loading || workshopBusy || dirty} onBusyChange={setStorageBusy} onStorageChange={acceptStorage} onErrorChange={setStorageError}
                  onStored={id => { if (currentService) setRoomEvent({ id, zoneId: currentService.id, gesture: "store" }); }}
                  onOpenMarket={(flowerId, section) => onOpenMarket ? onOpenMarket(flowerId, section) : router.push(destinationHref("market", flowerId, section))}
                  onOpenOverview={flowerId => onOpenHarvests ? onOpenHarvests(flowerId) : router.push(destinationHref("harvests", flowerId))}
                  onOpenWarehouse={flowerId => {
                    focusedProtection.current = null; setProtectionFlowerId(flowerId ?? null);
                    if (postHarvestView === "storage") setPostHarvestShopOpen(true); else setStorageEquipmentOpen(true);
                  }} />
                {issues.length ? <div role="alert"><p>{issues[0]}</p><button type="button" className={styles.secondary} onClick={() => postHarvestView ? resetDraft() : setMode(true)}>{postHarvestView ? "Revenir aux dimensions enregistrées" : "Corriger les dimensions sur le plan"}</button></div> : !postHarvestView && <details className={styles.storageEquipment} data-storage-equipment open={storageEquipmentOpen} onToggle={event => setStorageEquipmentOpen(event.currentTarget.open)}>
                  <summary><strong>{postHarvestView ? "Mes installations" : "Aménager le stockage et le climat"}</strong><span>Climatisation : {formatKqCash(snapshot.storageClimateBilling?.monthlyCostCents ?? installedClimateCost)} / mois de jeu</span></summary>
                  <KqWarehousePostHarvest kind="storage" storageReadFailed={!!storageError} state={draft} installedState={snapshot.state} billing={snapshot.storageClimateBilling} serviceReadout={snapshot.postHarvestService} maintenance={postHarvestMaintenance} disabled={locked || !!reservation} roomControls={!!postHarvestView} onPlaceDevice={placeDevice} onEditZone={editServiceZone} onUpgradeZone={upgradeServiceZone} onSetStorageClimate={setStorageClimate}
                    beforeConfiguration={postHarvestView ? undefined : protectionBanner} view={postHarvestView ? "room" : "all"} />
                </details>}
              </div>}
            </div>}
          </div>
          {postHarvestView && mainPlanReview}
          <AppDialog open={unifiedZone && unscopedCulture && !loading && !!snapshot && !directBedZone} onClose={() => { setUnscopedCulture(false); onCloseCulture?.(); }}
            title={initialCultureRunId ? "Suivi de culture" : "Préparation des cultures"} className={styles.unifiedZoneDialog}
            historyManagedByUrl dialogProps={{ "data-warehouse-culture-sheet": true }}>
            <div data-farm-guide-host />
            <div className={styles.zoneCrop}>{renderZoneCulture?.({ zoneId: initialZoneId ?? undefined, runId: initialCultureRunId }, {
              close: () => { setUnscopedCulture(false); onCloseCulture?.(); },
            })}</div>
          </AppDialog>
      <AppDialog open={!!menuZone && room === "culture"} onClose={closeZoneMenu} title={zoneMenuPage === "buddies" ? `Buddies · ${menuTitle}` : zoneMenuPage === "remove" ? `Supprimer · ${menuTitle}` : menuTitle} className={unifiedZone && menuZone && !("kind" in menuZone) ? styles.unifiedZoneDialog : zoneMenuPage === "buddies" ? styles.zoneBuddiesDialog : styles.zoneActionsDialog} bodyClassName={styles.zoneMenuBody} headerClassName={unifiedZone ? styles.unifiedZoneHeader : undefined} historyManagedByUrl={initialCultureOpen} dialogProps={{ "data-warehouse-zone-menu": true, "data-warehouse-unified-zone": unifiedZone && menuZone && !("kind" in menuZone) ? menuZone.id : undefined }}
        headerAction={separateZoneSettings && snapshot && ["actions", "culture", "soil", "care", "effects"].includes(zoneMenuPage) && <button type="button"
          className={styles.zoneSettingsButton} data-zone-settings-toggle aria-pressed={zoneMenuPage === "actions"}
          disabled={zoneActionBusy} onClick={() => showZoneSheetPage("actions")}><Settings2 size={16} aria-hidden="true" />Réglages</button>}
        navigation={snapshot && menuZone && unifiedZone && !("kind" in menuZone) && ["actions", "culture", "soil", "care", "effects"].includes(zoneMenuPage) && <div className={styles.zoneSections} role="group" data-kq-palette="choices" aria-label="Gérer cette zone">
            {(!selectedProduction && (selectedRun || zonePreparationHref || initialCultureOpen || menuManualWoodBed)) && <button type="button" aria-pressed={zoneMenuPage === "culture"} data-zone-section="culture" data-sylvain-target={zoneMenuPage === "culture" ? undefined : selectedRun || initialCultureRunId ? "next-open" : "prepare-semis"} disabled={zoneActionBusy} onClick={() => showZoneSheetPage("culture")}>{selectedRun || initialCultureRunId ? "Culture" : "Semis"}</button>}
            {!careInsideCutaway && selectedRun && selectedRun.stageIndex < 5 && !editing && <button type="button" data-zone-section="care" aria-pressed={zoneMenuPage === "care"} disabled={locked || dirty || workInProgress || zoneActionBusy} onClick={() => openZoneCare(menuZone.id, "details")}>Soins</button>}
            {menuSaved && menuZone.optionCodes?.includes("SIM-SUBSTRATE-01") && <button type="button" aria-pressed={zoneMenuPage === "soil"} data-zone-section="soil" disabled={zoneActionBusy} onClick={() => showZoneSheetPage("soil")}>Mon bac</button>}
            {menuSaved && <button type="button" aria-label="Effets du matériel" aria-pressed={zoneMenuPage === "effects"} data-zone-section="effects" disabled={zoneActionBusy} onClick={() => showZoneSheetPage("effects")}>Effets</button>}
            {!separateZoneSettings && <button type="button" aria-pressed={zoneMenuPage === "actions"} data-zone-section="equipment" disabled={zoneActionBusy} onClick={() => showZoneSheetPage("actions")}>Matériel</button>}
          </div>}>
        <div data-farm-guide-host />
        {menuZone && snapshot && <>
          {(zoneMenuPage === "buddies" || zoneMenuPage === "remove") && <button type="button" className={styles.secondary} data-warehouse-zone-back disabled={removalBusy} onClick={() => { if (separateZoneSettings) showZoneSheetPage("actions"); else setZoneMenuPage("actions"); }}>{separateZoneSettings ? "Retour aux réglages" : "Retour aux actions de la zone"}</button>}
          {zoneMenuPage === "culture" && renderZoneCulture && !("kind" in menuZone) ? (
            <div className={styles.zoneCrop} data-zone-culture-panel={menuZone.id}>
              {dirty || locked || selectedProduction ? <p role="status">{selectedProduction ? "Zone gérée par le personnel." : "Enregistre ou annule les modifications du plan avant de gérer cette culture."}</p> : menuManualWoodBed && !selectedRun && !isKqWarehouseZoneOperational(menuZone) ? <>
                <p role="status" data-zone-semis-blocked>{menuZone.lightingCode === KQ_WAREHOUSE_UNLIT_CODE
                  ? "Semis indisponible : installe d’abord une lampe au-dessus de ce bac."
                  : "Semis indisponible : active d’abord cette zone dans les réglages."}</p>
                <button type="button" className={styles.primary} onClick={() => showZoneSheetPage("actions")}>Ouvrir les réglages</button>
              </> : renderZoneCulture({
                zoneId: menuZone.id, runId: initialCultureRunId ?? selectedRun?.leaderRunId ?? selectedRun?.runId, focusCare: focusCropHealth, focusVariety: focusCropVariety,
              }, {
                close: closeZoneMenu,
                openCare: selectedRun && selectedRun.stageIndex < 5 ? () => careInsideCutaway?openZoneCutaway(menuZone.id):openZoneCare(menuZone.id, "details") : undefined,
                healthInBed: careInsideCutaway,
                openHealth: selectedRun && selectedRun.stageIndex < 5 && !selectedRun.campaignId && !focusCropHealth ? () => {
                  if(careInsideCutaway){openZoneCutaway(menuZone.id);return;}
                  openZoneCare(menuZone.id, "details");
                  setZoneHealth(true);
                  requestAnimationFrame(() => page.current?.querySelector<HTMLElement>('[data-zone-section="care"]')?.focus({ preventScroll: true }));
                } : undefined,
                openEquipment: () => showZoneSheetPage("actions"),
                onBusyChange: setZoneActionBusy,
              })}
            </div>
          ) : zoneMenuPage === "effects" && unifiedZone && menuSaved && !("kind" in menuZone) ? (
            <div className={styles.zoneCrop} data-zone-effects-panel={menuZone.id}>
              <KqZoneEquipmentEffects key={menuZone.id} state={snapshot.state} zoneId={menuZone.id}
                condition={snapshot.cultureEquipment} network={orders.state?.network} adapter={roomLife}
                reports={roomLifeReports} onReport={recordRoomLife} powerOutage={selectedRun?.powerOutage}
                inProgress={!!selectedRun} canInspectPlaced={canInspectEffectDevice} onInspectPlaced={inspectEffectDevice} />
            </div>
          ) : zoneMenuPage === "soil" && !("kind" in menuZone) ? (
            <div className={styles.zoneCrop} data-zone-soil-panel={menuZone.id}>{renderLivingBed(menuZone, true)}</div>
          ) : zoneMenuPage === "care" && inlineZoneCare ? (
            <div className={styles.zoneCrop} data-zone-care-panel={menuZone.id}>{renderPlanCare()}</div>
          ) : zoneMenuPage === "actions" ? <>
            {separateZoneSettings && <h2 className={styles.zoneSettingsHeading} data-zone-settings-heading tabIndex={-1}>Réglages de la zone</h2>}
            {removalAttempt.current && <p role="status">Une suppression reste à vérifier. Rouvre Supprimer dans la zone concernée avant de modifier le plan.</p>}
            {menuBedUpgrade && <div>
              <button type="button" className={styles.primary} data-warehouse-bed-upgrade disabled={locked || dirty}
                onClick={() => quoteBedUpgrade(menuZone)}><Sprout size={18} aria-hidden="true" /> Passer au bac de sol vivant</button>
              {zoneDialogError && <p className={styles.error} role="alert">{zoneDialogError}</p>}
            </div>}
            <ZoneMenuTools>
              {menuBedUpgrade && <summary>Matériel et réglages</summary>}
            {!("kind" in menuZone) && <>
              {!unifiedZone && <KqZoneCareShortcut run={growingRuns.find(run => run.zoneId === menuZone.id)}
                lastNutritionAt={orders.state?.network?.zones.find(item=>item.zoneId===menuZone.id)?.lastNutritionAt}
                need={orders.state?.needs.find(item => item.zoneId === menuZone.id)}
                onCare={!api.isTutorial && !locked && !dirty && !workInProgress ? action => {
                  setZoneMenuId(null); openZoneCare(menuZone.id, action);
                } : undefined} />}
              {!separateZoneSettings && <KqZoneInstalledEquipment state={snapshot.state} zoneId={menuZone.id} network={orders.state?.network}
                onAir={!locked && !dirty ? () => { setZoneMenuId(null); showZoneAir(menuZone.id); } : undefined} />}
              {roomLife && getKqWarehouseMeteredLightingSlots(menuZone,snapshot.state,snapshot.cultureEquipment).some(Boolean)
                && <button type="button" className={styles.secondary} data-warehouse-zone-lamps
                  disabled={dirty || locked || workInProgress} onClick={() => {
                    setZoneMenuId(null); inspectLighting(menuZone.id); showDrawingPlan();
                  }}>Examiner les lampes</button>}
            </>}
            {supportPots(menuZone.id)}
            {selectedRun ? <p role="status">{separateZoneSettings
              ? "Matériel du bac : bonus au prochain cycle. Dimensions et suppression verrouillées pendant la culture."
              : "Culture en cours : tu peux installer du matériel, mais ses bonus s’appliqueront au prochain cycle."}</p> : null}
            {selectedProduction && <p role="status" data-warehouse-production-status><strong>Production autonome</strong> · {selectedProduction.enabled ? "Zone gérée par le personnel." : "Circuit en pause, lots ou tâches à terminer."} Choisis le matériel et consulte son devis. L’installation est possible une fois le circuit vide ; la zone reste dédiée au personnel.</p>}
            {menuCondition && (!separateZoneSettings || menuCondition.wearPercent !== null) && <dl className={styles.zoneCondition} data-warehouse-zone-condition><div><dt>Usure du matériel</dt><dd>{menuCondition.wearPercent === null ? menuSaved ? "Indisponible" : "Zone à installer" : `${decimal(menuCondition.wearPercent)} %`}</dd></div><div><dt>Rendement lié au matériel</dt><dd>{menuCondition.yieldPercent === null ? "À vérifier" : `${decimal(menuCondition.yieldPercent)} %`}</dd></div></dl>}
            <div className={styles.zoneActions}>
              {!unifiedZone && selectedRun && <ZoneDialogAction action="resume" leave className={styles.primary} disabled={dirty || locked} onClick={() => { setZoneMenuId(null); (onOpenCulture ?? router.push)(warehouseCultureHref(menuZone.id, selectedRun.leaderRunId ?? selectedRun.runId)); }}>Suivre la culture<ArrowRight size={18} aria-hidden="true" /></ZoneDialogAction>}
              <ZoneDialogAction action="furnish" className={styles.primary} disabled={locked} onClick={furnishZone}><ShoppingBag size={20} aria-hidden="true" /><strong>{selectedProduction || separateZoneSettings ? "Choisir le matériel" : "Aménager"}</strong></ZoneDialogAction>
              {selectedProduction ? <ZoneDialogAction action="staff" leave className={styles.secondary} disabled={locked || dirty} onClick={() => { setZoneMenuId(null); if (onOpenStaff) onOpenStaff(); else router.push("/arene/placard?view=staff"); }}>Voir le personnel<ArrowRight size={18} aria-hidden="true" /></ZoneDialogAction> : !separateZoneSettings && !("kind" in menuZone) && (!directPreparation || !hasOldBedSupport(menuZone)) && <button type="button" className={styles.secondary} data-warehouse-zone-action="buddies" data-warehouse-zone-prepare={!!zonePreparationHref || undefined} data-sylvain-target={zonePreparationHref ? "prepare-zone" : undefined} disabled={selectedLocked || !zoneCultures} onClick={() => {
                if (zonePreparationHref && !buddies?.ownedBuddieCodes.length) {
                  setZoneMenuId(null);
                  (onOpenCulture ?? router.push)(zonePreparationHref);
                } else showZoneBuddies();
              }}><Sprout size={20} aria-hidden="true" /><span><strong>{zonePreparationHref ? "Choisir mon Buddie" : "Buddies"}</strong><small>Choisir la variété de cette zone</small></span></button>}
              <ZoneDialogAction className={styles.secondary} action="dimensions" disabled={selectedLocked} onClick={() => { setZoneMenuId(null); setManaging(true); configureZone(menuZone.id); }}><Ruler size={20} aria-hidden="true" /><strong>Modifier les dimensions</strong></ZoneDialogAction>
              <button type="button" className={styles.danger} data-warehouse-zone-action="remove" disabled={selectedLocked && removalAttempt.current?.zoneId !== menuZone.id} onClick={() => setZoneMenuPage("remove")}><Trash2 size={20} aria-hidden="true" /><span><strong>Supprimer</strong><small>{api.isTutorial || "kind" in menuZone ? "Remettre le matériel en réserve" : "Garder le matériel ou le revendre"}</small></span></button>
            </div>
            {separateZoneSettings && <details className={styles.zoneInstalledDetails}>
              <summary>Installations de la zone</summary>
              <KqZoneInstalledEquipment state={snapshot.state} zoneId={menuZone.id} network={orders.state?.network}
                compact onAir={!locked && !dirty ? () => { setZoneMenuId(null); showZoneAir(menuZone.id); } : undefined} />
            </details>}
            {menuCondition && menuCondition.wearPercent !== null && <details><summary>Usure et rendement</summary><KqHelpDashboard>
              <KqHelpGrid art="warehouse" items={[
                { label: "Chaque culture terminée", value: "+5 points d’usure", art: "help-culture" },
                { label: "Matériel en réserve", value: "Aucune usure", art: "help-workshop" },
              ]} />
              <KqBarChart title="Rendement potentiel conservé" items={[
                { label: "Usure à 0 %", value: 100, displayValue: "100 % du potentiel" },
                { label: "Usure à 50 %", value: 75, displayValue: "75 % du potentiel", tone: "gold" },
                { label: "Usure à 100 %", value: 50, displayValue: "50 % du potentiel", tone: "red" },
              ]} />
            </KqHelpDashboard></details>}
            </ZoneMenuTools>
          </> : zoneMenuPage === "buddies" && !("kind" in menuZone) ? <div data-warehouse-zone-buddies>
            <p>Le Buddie choisi sera affecté à cette zone. Enregistre le plan pour valider.</p>
            <KqBuddieCarousel cultivationContext={calendar && draft ? getKqBuddieSelectionContext(draft, menuZone.id, calendar.isoDate, labelZone(menuZone.id), cultivationClock) : undefined} buddies={KQ_BUDDIES.filter(buddie => buddies?.ownedBuddieCodes.includes(buddie.code))} artwork={{}} selectedCode={menuZone.buddieCode ?? ""} rotation={buddies?.buddieRotation ?? null} compactRotation title="Choisir un Buddie" id={`${id}-zone-buddies`} disabled={selectedLocked} unavailableReasons={Object.fromEntries(activeRuns.map(run => [run.buddieCode, "Ce Buddie est déjà en culture."]))} onSelect={code => assignBuddie(code, menuZone, true)} />
            {notice && <p role="status" data-warehouse-buddie-save-status>{notice}</p>}
            {dirty && quoteReview(<button type="button" className={styles.primary} data-warehouse-zone-save-buddie disabled={saveLocked || !!selectedRun || !!selectedProduction || !quote || !affordable || adoptionBlocked || productionInstallationBlocked} onClick={async () => {
              buddieSaveFocus.current = menuZone.id;
              if (!await save()) buddieSaveFocus.current = null;
            }}>{pending ? "Enregistrement…" : installLabel}</button>, true)}
            {!menuBedUpgrade && !dirty && zoneDialogError && <p className={styles.error} role="alert">{zoneDialogError}</p>}
          </div> : zoneMenuPage === "remove" ? api.isTutorial || "kind" in menuZone ? <div className={styles.zoneRemoval} data-warehouse-removal>
            {api.isTutorial ? <p>Dans cet entraînement, le matériel reste en réserve. La zone est retirée du brouillon, sans revente. Enregistre le plan pour appliquer ce choix.</p> : "kind" in menuZone ? <>
              <p>Le matériel sera conservé en réserve. La capacité de {menuZone.kind === "storage" ? "stockage" : "séchage"} diminuera après enregistrement du plan.</p>
              <p>Le plan doit conserver assez de place pour tes lots avant de pouvoir être enregistré.</p>
            </> : null}
            <button type="button" className={styles.danger} data-warehouse-remove-confirm disabled={selectedLocked} onClick={removeSelectedZone}>Retirer cette zone du plan</button>
          </div> : <>
            {!menuSaved && draft?.stationPlacements?.some(item => item.zoneIds?.includes(menuZone.id)) &&
              <p>Retirer cette zone du brouillon retire aussi son raccordement à la centrale.</p>}
            <KqWarehouseZoneRemoval key={menuZone.id} zoneId={menuZone.id} revision={snapshot.revision} saved={menuSaved} dirty={dirty} locked={removalLocked || !!selectedRun} attempt={removalAttempt} onBusyChange={changeRemovalBusy} onRemoved={acceptZoneRemoval} onRemoveDraft={removeSelectedZone} />
          </> : null}
        </>}
      </AppDialog>
          <AppDialog open={spacesOn && !editing && !inlineZoneCare && !!careTarget && (!!activeRuns.some(run => run.zoneId === careTarget.zoneId && run.stageIndex < 5) || !!careTarget.stationId || careTarget.section === "network" || (careTarget.section === "manual" && !careTarget.zoneId) || careTarget.section === "restock")} onClose={closePlanCare} title={careTarget?.stationId && !careTarget.zoneId ? "Centrale d’irrigation" : careZone ? <span className={styles.zoneBanner}>
              <span className={styles.zonePortraitStamp} aria-hidden="true">{carePortrait ? <Image src={carePortrait} width={49} height={49} alt="" /> : <Sprout size={24} />}</span>
              <span className={styles.zoneBannerText}><small>{careZone}</small><strong>{careBuddie ?? "Soins du bac"}</strong></span>
            </span> : "Soins de la zone"}
            className={careZone ? styles.careZoneDialog : styles.zoneActionsDialog} closeLabel={inspectingFromEffects && careTarget?.stationId ? "Retour aux effets" : careReturnsToBed || careTarget?.zoneId === zoneMenuId ? "Revenir au bac" : undefined} dialogProps={{ "data-plan-care": careTarget?.zoneId ?? careTarget?.stationId }}>
            <div data-farm-guide-host />
            {renderPlanCare()}
          </AppDialog>
          <AppDialog open={dashboardOpen} onClose={() => setDashboardOpen(false)}
            title="Bilan de l’entrepôt" closeLabel="Fermer le bilan" dialogProps={{ id: `${id}-dashboard`, "data-warehouse-dashboard": true }}>
            <div ref={dashboard}>
              <KqWarehouseDashboard summary={summary} installedSummary={installedSummary} condition={snapshot.cultureEquipment} projectedCondition={previewCondition} quote={quote} dirty={dirty} migrationCreditCents={snapshot.migrationCreditCents ?? 0} cultureBudget={cultureBudget} storageCapacity={storageCapacity} storageReserved={storageReserved} reservedHarvest={reservedHarvest} salesGramsPerDay={demand} tab={dashboardTab} onTabChange={setDashboardTab} onPaid={acceptWallet}
                onPlaceReserve={editing && canPlace && !movingBuild && !workInProgress ? code => {
                  setDashboardOpen(false);
                  if (getKqRoomEquipmentOffer(code) && (!quote || !summary.optionReserve.some(item => item.code === code && item.quantity > 0))) {
                    setError(quote ? "Tous les appareils de ce modèle sont déjà placés sur le plan." : "Corrige le plan avant de réutiliser cet appareil.");
                    return;
                  }
                  chooseProduct(code);
                } : undefined} />
            </div>
          </AppDialog>
        </>}
      <AppDialog open={!!fixtureToStore} onClose={() => { setFixtureToStore(null); restoreZoneFocus(); }} title="Ranger le matériel" className={styles.zoneDialog}>
        {fixtureToStore && <>
          <p>L’équipement retournera en réserve lorsque tu enregistreras le plan.</p>
          {fixtureToStore.kind === "station" && stationCoverage?.placements.some(item => item.id === fixtureToStore.id && item.coveredAreaM2 > 0)
            && <p>Les zones desservies perdront le service de cette station. Le devis présente les conséquences.</p>}
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <button type="button" className={styles.primary} disabled={locked} onClick={() => {
            removeFixture(fixtureToStore.kind, fixtureToStore.id); restoreZoneFocus();
          }}>Ranger dans le brouillon</button>
        </>}
      </AppDialog>

      <AppDialog open={!!postHarvestPlacement} onClose={() => setPostHarvestPlacement(null)} title="Ajouter un poste" className={styles.zoneDialog} bodyClassName={styles.zoneDialogBody}>
        {postHarvestPlacement && <form onSubmit={event => { event.preventDefault(); stagePostHarvestPlacement(); }}>
          <p>{getKqWarehouseDevice(postHarvestPlacement.code)?.name}</p>
          <div className={styles.dimensions}>
            <label className={styles.field}>Largeur (m)<input type="number" min={1} max={dimensions.columns} required value={postHarvestPlacement.width} onChange={event => { setPostHarvestPlacement({ ...postHarvestPlacement, width: Number(event.target.value) }); setPostHarvestPlacementError(""); }} /></label>
            <label className={styles.field}>Profondeur (m)<input type="number" min={1} max={dimensions.rows} required value={postHarvestPlacement.height} onChange={event => { setPostHarvestPlacement({ ...postHarvestPlacement, height: Number(event.target.value) }); setPostHarvestPlacementError(""); }} /></label>
          </div>
          {postHarvestPlacementError && <p role="alert" className={styles.error}>{postHarvestPlacementError}</p>}
          <button type="submit" className={styles.primary} disabled={locked || !!reservation}>Préparer le devis</button>
        </form>}
      </AppDialog>
      <AppDialog open={!!zoneDialogOpen} onClose={() => setZoneDialogId(null)} title="Régler la zone" className={styles.zoneDialog} bodyClassName={styles.zoneDialogBody} dialogProps={{ "data-warehouse-zone-dialog": true }}>
        {zoneEditor}
        {dirty ? quoteReview(<button type="button" className={styles.primary} data-warehouse-action="save" disabled={saveLocked || !!selectedProduction || !quote || !affordable || adoptionBlocked || productionInstallationBlocked} onClick={() => void confirmZone()}>{pending ? <LoaderCircle size={16} /> : <Check size={16} />}{pending ? "Enregistrement…" : installLabel}</button>, true)
          : <button type="button" className={styles.primary} onClick={() => setZoneDialogId(null)}>Terminer</button>}
      </AppDialog>
      <KqWarehouseCellMenu cell={cellBuild?.point ?? null} partition={draft?.partitions?.find(wall => wall.id === cellBuild?.id)} removing={cellBuild?.removing}
        dimensions={dimensions} disabled={locked} error={error}
        onClose={() => { setCellBuild(null); restoreZoneFocus(); }} onUpdatePartition={updatePartition}
        onMove={() => { if (!locked) { setMovingBuild(cellBuild); setCellBuild(null); showDrawingPlan(); } }}
        onRemove={() => {
          if (locked || !draft || !cellBuild) return;
          if (draft.airPlacements?.some(fan => fan.mount?.partitionId === cellBuild.id)) { setError("Déplace ou retire les extracteurs fixés à cette paroi avant de la retirer."); return; }
          updateDraft({ ...draft, partitions: draft.partitions?.filter(wall => wall.id !== cellBuild.id) }); setError(""); setCellBuild({ ...cellBuild, removing: true });
        }}
        review={cellBuild?.id && <>{dirty && quoteReview(<button type="button" className={styles.primary} data-warehouse-cell-save disabled={saveLocked || !quote || !affordable || adoptionBlocked || productionInstallationBlocked} onClick={async () => { if (await save()) { setCellBuild(null); setMovingBuild(null); restoreZoneFocus(); } }}>{pending ? "Enregistrement…" : installLabel}</button>, true)}
          <button type="button" className={styles.secondary} data-warehouse-cell-cancel disabled={locked} onClick={cancelCellBuild}>Annuler cet aménagement</button></>} />
      {snapshot && draft && <KqWarehouseShop key={shopVisit.id} open={shopOpen} equipmentZone={shopVisit.zone} onPaid={acceptWallet} initialDepartment={shopVisit.department} initialEquipmentCode={shopVisit.equipmentCode} onClose={() => {
        setShopOpen(false); setPotTarget(null); setPlacementOrigin(null);
        if (shopVisit.zone && room === "culture" && planZones.some(zone => zone.id === shopVisit.zone?.id)) {
          setZoneMenuId(shopVisit.zone.id); setZoneMenuPage("actions");
        } else restoreZoneFocus();
      }}
        state={draft} installedState={snapshot.state} handlingCartConversion={snapshot.handlingCartConversion} handling={getKqWarehouseHandling(snapshot.state, snapshot.cultureEquipment)} locked={locked}
        potTarget={potTarget} onWorkshopChange={handleTcoChange}
        cultureEquipment={!api.isTutorial && room === "culture" && !postHarvestView}
        cashCents={snapshot.cashCents} migrationCreditCents={snapshot.migrationCreditCents ?? 0} onChooseProduct={chooseProduct}
        planReview={dirty ? { payableCents: payable, onOpen: reviewPlan } : undefined} />}
    </section>
    <AppDialog open={tcoOpen} onClose={() => setTcoOpen(false)} title="Cuve de thé de compost">
      {tcoOpen && <KqTcoWorkbench onChange={handleTcoChange} embedded />}
    </AppDialog>
    <AppDialog open={!!bedTarget} onClose={closeBedTarget} title={bedTargetZone ? `${bedTargetZone.name} · ${bedTargetZone.width * bedTargetZone.height}\u202fm²` : bedTarget?.name ?? "Mon bac"}>
      <div data-farm-guide-host />
      {bedTarget && renderLivingBed(bedTarget, false)}
    </AppDialog>
    <AppDialog open={!!pendingLeave} onClose={() => setPendingLeave(null)} title="Modifications en cours">
      <div className={styles.leaveDraft}>
        <p>{draftStored ? "Ton brouillon restera disponible dans cet onglet. Les modifications ne seront appliquées qu’après enregistrement." : "Ton brouillon ne peut pas être conservé dans ce navigateur. Enregistre pour ne pas perdre tes modifications."}</p>
        {(pending || saveOutcome === "unknown") && <p>Vérifie le résultat de la confirmation avant de quitter cet écran.</p>}
        {quoteReview(<button type="button" className={styles.primary} disabled={saveLocked || !quote || !affordable || adoptionBlocked || productionInstallationBlocked} onClick={async () => { if (await save()) continueLeaving(); }}>{pending ? "Enregistrement…" : `${installLabel} et quitter`}</button>, true)}
        <button type="button" className={styles.secondary} onClick={() => setPendingLeave(null)}>Continuer à modifier</button>
        <button type="button" className={styles.secondary} disabled={pending || saveOutcome === "unknown"} onClick={continueLeaving}>{draftStored ? "Quitter en gardant le brouillon" : "Quitter sans enregistrer"}</button>
      </div>
    </AppDialog>
    <AppDialog open={reloadPlanOpen} onClose={() => setReloadPlanOpen(false)} title="Recharger le plan enregistré" className={styles.zoneDialog}>
      <p>L’aperçu local sera remplacé par le plan enregistré. Les modifications non confirmées seront abandonnées.</p>
      <button type="button" className={styles.secondary} onClick={() => setReloadPlanOpen(false)}>Garder l’aperçu</button>
      <button type="button" className={styles.primary} data-warehouse-reconcile-confirm disabled={pending || loading || saveOutcome === "unknown"} onClick={async () => { if (await load(undefined, false, true)) setReloadPlanOpen(false); }}>Recharger</button>
    </AppDialog>
  </div>;
}
