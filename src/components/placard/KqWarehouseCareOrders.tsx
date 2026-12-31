"use client";
import {kqZoneLiquidAdvice} from "@/lib/kq-bed-liquid-advice";

import { KqGameLoading } from "./KqGameLoading";
import { useEffect, useId, useRef, useState, type RefObject, type ReactNode } from "react";
import Image from "next/image";
import { ArrowDown, ArrowLeft, ArrowUp, Bug, Cable, Check, ChevronRight, CircleAlert, Droplet, Droplets, FlaskConical, Layers3, MapPin, Minus, Pause, Play, Plus, Sprout, Wrench, X } from "lucide-react";
import { KQ_BUDDIES } from "@/lib/kanab-quest-game";
import { KQ_WOOD_BED_CODE } from "@/lib/kq-wood-bed";
import { KQ_IRRIGATION_COURSE, KQ_IRRIGATION_SOURCES } from "@/lib/kq-irrigation-course";
import { KqContextCourse } from "./KqContextCourse";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { getKqCareProductArtwork } from "@/lib/kanab-quest-care-artwork";
import { getKqCareProduct } from "@/lib/kanab-quest-care";
import { getKqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import { KQ_WAREHOUSE_CARE_SETPOINT, type KqWarehouseCareCommand, type KqWarehouseCareKind, type KqWarehouseCareMissionStatus,
  type KqWarehouseCareQuote, type KqWarehouseNutritionCode } from "@/lib/kanab-quest-warehouse-care";
import { getKqWarehouseInputPack } from "@/lib/kanab-quest-warehouse-preparations";
import { getKqWarehouseProductArtwork } from "@/lib/kanab-quest-warehouse-product-artwork";
import type { KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import { KqCareShelf, type KqCareShelfArt } from "./KqCareShelf";
import type { KqCareScene, KqCareSceneTarget, KqGrowRoomWarehouseEditor } from "./KqGrowRoomWarehouseEditor";
import type { KqGrowRoomEvent } from "./KqGrowRoomModel";
import { KqWarehouseCultureRoom } from "./KqWarehouseCultureRoom";
import { KqZoneInstalledEquipment, warehouseCultureStage, type KqWarehouseCultureSummary } from "./KqWarehouseCulture";
import { getWarehouseCareShelfProducts, nutritionProducts } from "./KqWarehouseCareStock";
import { hasActiveIrrigationCare, irrigationNeedSummary, kqWaterProgramBlock, lastKqWaterReceipt, nutritionNeedReason } from "@/lib/kq-warehouse-care-presentation";
import { KqWarehouseCareDose } from "./KqWarehouseCareDose";
import { KqWarehouseHealthDose } from "./KqWarehouseHealthDose";
import { KqIrrigationInstallation, type IrrigationSelection } from "./KqIrrigationInstallation";
import { KqManualWaterPlan } from "./KqManualWaterPlan";
import { KqWarehouseInputPurchase } from "./KqWarehouseInputCatalog";
import { baseNutrition, irrigationAmount, irrigationDate, irrigationKey, irrigationUses, IrrigationProducts, IrrigationTargetChoices,
  KqWarehouseStationLinks } from "./KqWarehouseStationLinks";
import type { useWarehousePreparations } from "./useWarehousePreparations";
import type { useWarehouseCareOrders } from "./useWarehouseCareOrders";
import styles from "./KqWarehouseCareOrders.module.css";

const missionLabel = { queued: "En attente de départ", travel: "En chemin", working: "En intervention", completed: "Terminée",
  blocked: "Bloquée", cancelled: "Annulée" };
const networkLabel = { manual: "Manuel", incomplete: "Lignes insuffisantes", laid: "Non raccordée", connected: "Raccordée", invalid: "Liaison à vérifier" };
const historyLabel = { prepared: "Cuve préparée", distributed: "Passage effectué", discarded: "Cuve rincée", blocked: "Passage suspendu", migrated: "Raccordement repris" };
const activeMission = (status: KqWarehouseCareMissionStatus) => status === "queued" || status === "travel" || status === "working";
const lines = (count: number) => `${count} ligne${count === 1 ? "" : "s"}`;
const lineArtwork = getKqWarehouseProductArtwork("SIM-WATER-02");
const careReason = (reason: string | null) => reason?.startsWith("Passage bloqué")
  ? "Passage bloqué. Libère une allée dans Aménager, puis enregistre le plan." : reason;

function KqWaterTargetEditor({ target, disabled, onSave }: {
  target: number; disabled: boolean; onSave: (target: number) => void;
}) {
  const [draft, setDraft] = useState(target);
  const id = useId();
  return <div className={styles.waterTargetEditor} data-water-target-editor>
    <p id={id}><strong>Eau visée après arrosage</strong><small>Ce réglage sert aux prochains arrosages. Il ne verse pas d’eau.</small></p>
    <div className={styles.waterTargetStepper} role="group" aria-labelledby={id}>
      <button type="button" aria-label="Baisser la cible d’un point" disabled={disabled || draft <= KQ_WAREHOUSE_CARE_SETPOINT.min}
        onClick={() => setDraft(value => value - 1)}><Minus size={17} aria-hidden="true" /></button>
      <output aria-live="polite">{draft} %</output>
      <button type="button" aria-label="Augmenter la cible d’un point" disabled={disabled || draft >= KQ_WAREHOUSE_CARE_SETPOINT.max}
        onClick={() => setDraft(value => value + 1)}><Plus size={17} aria-hidden="true" /></button>
    </div>
    {draft !== target && <div className={styles.actions}>
      <button type="button" data-primary data-water-target-save disabled={disabled} onClick={() => onSave(draft)}>Appliquer la cible</button>
      <button type="button" disabled={disabled} onClick={() => setDraft(target)}>Annuler</button>
    </div>}
  </div>;
}

function KqProgramActivation({ onActivate }: { onActivate: (kind: KqWarehouseCareKind) => void }) {
  const [mode, setMode] = useState<KqWarehouseCareKind | "">("");
  return <div className={styles.stack} data-irrigation-activate>
    <p className={styles.zoneReason}>Programme automatique arrêté</p>
    <div role="group" className={styles.actions} aria-label="Type de passage">
      <button type="button" aria-pressed={mode === "water"} onClick={() => setMode("water")}>
        {mode === "water" && <Check size={16} aria-hidden="true" />}Eau seule
      </button>
      <button type="button" aria-pressed={mode === "nutrition"} onClick={() => setMode("nutrition")}>
        {mode === "nutrition" && <Check size={16} aria-hidden="true" />}Solution nutritive
      </button>
    </div>
    <button type="button" data-primary data-irrigation-program disabled={!mode}
      onClick={() => { if (mode) onActivate(mode); }}>
      <Play size={16} aria-hidden="true" /> Activer le programme
    </button>
  </div>;
}

export type WarehouseCareTarget = { zoneId?: string; kind?: KqWarehouseCareKind; key: number; stationId?: string; productCode?: string; fromCutaway?: boolean; section?: "network" | "manual" | "restock" | "object" | "products" | "installation" };
type Props = {
  plan: KqWarehouseState;
  runs: readonly KqWarehouseCultureSummary[];
  roomEditor: KqGrowRoomWarehouseEditor;
  roomRef: RefObject<HTMLDivElement | null>;
  roomEvent: KqGrowRoomEvent | null;
  orders: ReturnType<typeof useWarehouseCareOrders>;
  register: ReturnType<typeof useWarehousePreparations>;
  target: WarehouseCareTarget | null;
  cashCents: number;
  disabled: boolean;
  canPlace: boolean;
  onLocate: (id: string) => void;
  onMove: (stationId: string) => void;
  onInspect: (stationId: string) => void;
  onCreateZone: () => void;
  compact?: boolean;
  insideBed?: boolean;
  onBedBusyChange?: (busy: boolean) => void;
  workspaceMode?: "cultures" | "plan";
  onEditPlan?: () => void;
  onClosePlan?: () => void;
  onReturnToCutaway?: () => void;
  healthShownAbove?: boolean;
  onInspectCrop?: (zoneId: string) => void;
  onOpenSoil?: (zoneId: string) => void;
  onHealthChanged: () => void;
  renderStationMaintenance?: (stationId: string) => ReactNode;
};
type Panel = "object" | "tank-conflict" | "products" | "network" | "manual" | "restock" | "zone-picker" | "station-picker";
type Pair = { stationId: string; zoneId: string };

export function KqWarehouseCareOrders({
  plan, runs, roomEditor, roomRef, roomEvent, orders, register, target, cashCents, disabled, canPlace, onLocate, onMove, onInspect, onCreateZone, onHealthChanged, insideBed = false, onBedBusyChange, compact: compactProp = false, workspaceMode, onEditPlan, onClosePlan, onReturnToCutaway, healthShownAbove = false, onInspectCrop, onOpenSoil, renderStationMaintenance,
}: Props) {
  const compact = insideBed || compactProp;
  const id = useId();
  const hubRef = useRef<HTMLHeadingElement>(null);
  const toolRef = useRef<HTMLHeadingElement>(null);
  const actionOrigin = useRef<HTMLElement | null>(null);
  const careDesk = useRef<HTMLDivElement>(null);
  const shelfArt = useRef<KqCareShelfArt>(null);
  const targetResolver = useRef<{ at: (x: number, y: number) => KqCareSceneTarget | null }>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { state, busy, error, retry, request } = orders;
  // Unlike orders.busy, the preparations flag also covers background reads.
  // Only keep the bed open for a write initiated by this panel.
  const buying = useRef(false);
  const localRegister: Props["register"] = insideBed ? {
    ...register,
    act: command => { buying.current = true; register.act(command); },
    refresh: () => { buying.current = register.uncertain; register.refresh(); },
  } : register;
  useEffect(() => {
    if (!register.busy) buying.current = false;
    if (insideBed) onBedBusyChange?.(busy || (register.busy && buying.current));
  }, [insideBed, onBedBusyChange, busy, register.busy]);
  const [picked, setPicked] = useState<IrrigationSelection | null>(null);
  const [panel, setPanel] = useState<Panel>("object");
  const [planWaterOpen, setPlanWaterOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [planShelfOpen, setPlanShelfOpen] = useState(false);
  const [followZoneId, setFollowZoneId] = useState<string | null>(null);
  const [tool, setTool] = useState<"plan" | "stock" | "follow" | null>(null);
  const [restockReturn, setRestockReturn] = useState<Panel>("object");
  const [restockCode, setRestockCode] = useState<string>(baseNutrition);
  const [preview, setPreview] = useState<Pair | null>(null);
  const [pairedStation, setPairedStation] = useState<string | null>(null);
  const [stationTargets, setStationTargets] = useState<Record<string, string[]>>({});
  const [stationRevision, setStationRevision] = useState(0);
  const [zoneIds, setZoneIds] = useState<string[]>([]);
  const [kind, setKind] = useState<KqWarehouseCareKind>("water");
  const [actorId, setActorId] = useState("player");
  const [product, setProduct] = useState<KqWarehouseNutritionCode>(baseNutrition);
  const [programKind, setProgramKind] = useState<KqWarehouseCareKind>("water");
  const [quote, setQuote] = useState<KqWarehouseCareQuote | null>(null);
  const [notice, setNotice] = useState<{ message: string; screenReaderOnly?: boolean } | null>(null);
  const [receiptZoneId, setReceiptZoneId] = useState<string | null>(null);
  const [lastSuggestion, setLastSuggestion] = useState<WarehouseCareTarget | null>(null);
  const [lastTarget, setLastTarget] = useState<WarehouseCareTarget | null>(null);
  const [pickedProduct, setPickedProduct] = useState<string | null>(null);
  const [hoveredTarget, setHoveredTarget] = useState<KqCareSceneTarget | null>(null);
  const [productTarget, setProductTarget] = useState<KqCareSceneTarget | null>(null);
  const [shelfStatus, setShelfStatus] = useState("");
  const [expandedIntrantsZone, setExpandedIntrantsZone] = useState<string | null>(null);
  const locked = disabled || busy || !!retry || (insideBed && register.busy && register.uncertain);
  const network = state?.network;
  const stations = network?.stations ?? [];
  const hasStations = stations.length > 0;
  const needs = state?.needs ?? [];
  const adviceFor=(id:string)=>kqZoneLiquidAdvice(
    runs.find(r=>r.zoneId===id&&r.stageIndex<5)?.cultureCycle,
    needs.find(n=>n.zoneId===id),network?.zones.find(z=>z.zoneId===id)?.lastNutritionAt,
  );
  const operators = state?.operators ?? [{ actorId: "player", name: "Toi" }];
  const planned = state?.missions.filter(mission => mission.kind === "water" && !!mission.plannedAt) ?? [];
  const active = state?.missions.filter(mission => activeMission(mission.status)
    && (!mission.plannedAt || mission.status !== "queued" || Date.parse(mission.plannedAt) <= Date.parse(state.serverNow))) ?? [];
  const queue = active.filter(mission => mission.status === "queued" && !mission.plannedAt);
  const zoneLabel = (zoneId: string) => plan.zones.find(zone => zone.id === zoneId)?.name ?? "Zone retirée";
  const cropName = (zoneId: string) => {
    const run = runs.find(item => item.zoneId === zoneId);
    return KQ_BUDDIES.find(item => item.code === run?.buddieCode)?.name ?? zoneLabel(zoneId);
  };
  const locationLabel = (zoneId: string) => getKqZoneIdentity(plan, zoneId)?.label ?? zoneLabel(zoneId);
  const installed = plan.stationPlacements?.filter(item => item.code === "SIM-WATER-03") ?? [];
  const stationLabel = (stationId: string) => installed.length > 1 ? `Centrale ${installed.findIndex(item => item.id === stationId) + 1}` : "Centrale";
  // Start with a recommendation, but keep the player’s context once a care action begins.
  const defaultZone = needs.find(item => item.status === "care" && !hasActiveIrrigationCare(item))?.zoneId ?? needs[0]?.zoneId;
  const defaultLink = network?.zones.find(item => item.zoneId === defaultZone && item.status === "connected");
  const defaultStation = stations.find(item => item.stationId === defaultLink?.stationId && item.status !== "unpowered" && item.recipe !== "nutrition");
  const selection = picked?.kind === "station" && !picked.id && stations[0] ? { kind: "station", id: stations[0].stationId } as const
    : picked ?? (defaultStation ? { kind: "station", id: defaultStation.stationId } as const
      : defaultZone ? { kind: "zone", id: defaultZone } as const
      : stations[0] ? { kind: "station", id: stations[0].stationId } as const
        : plan.zones[0] ? { kind: "zone", id: plan.zones[0].id } as const : null);
  const zone = selection?.kind === "zone" || selection?.kind === "link" ? plan.zones.find(item => item.id === selection.id) : undefined;
  const link = network?.zones.find(item => item.zoneId === zone?.id);
  const need = needs.find(item => item.zoneId === zone?.id);
  const program = state?.programs.find(item => item.zoneId === zone?.id);
  const station = stations.find(item => item.stationId === (selection?.kind === "station" ? selection.id
    : link?.stationId ?? pairedStation ?? (panel === "network" && stations.length === 1 ? stations[0].stationId : null)));
  const pending = active.filter(mission => mission.zoneId === zone?.id);
  const zoneWaterMissions = planned.filter(mission => mission.zoneId === zone?.id && mission.runId === need?.runId);
  const upcomingWater = zoneWaterMissions.filter(mission => mission.status === "queued");
  const shortfall = link ? Math.max(0, link.requiredLineUnits - link.lineUnits) : 0;
  const buyQuantity = Math.max(0, shortfall - (network?.lineUnitsAvailable ?? 0));
  const linePrice = buyQuantity * (network?.linePriceCents ?? 0);
  const connected = !!station && link?.status === "connected";
  const revalidate = link?.status === "invalid";
  const contextualTitle = zone ? cropName(zone.id) : station ? stationLabel(station.stationId) : "Soins des cultures";
  const shelfProducts = state ? getWarehouseCareShelfProducts(state, register.state) : [];
  const shelfProduct = shelfProducts.find(item => item.id === pickedProduct);

  function focusProduct(code: string | null) {
    if (!code) return;
    requestAnimationFrame(() => {
      const selector = CSS.escape(code);
      const target = panel === "products" || compact && panel === "object"
        ? titleRef.current?.closest("section")?.querySelector<HTMLElement>(`[data-care-zone-product="${selector}"]`)
        : careDesk.current?.querySelector<HTMLElement>(`[data-care-product="${selector}"]`);
      (target ?? titleRef.current)?.focus({ preventScroll: true });
    });
  }

  function chooseProduct(code: string | null) {
    setPickedProduct(code);
    setHoveredTarget(null);
    setProductTarget(null);
    setShelfStatus("");
  }

  function targetReason(destination: KqCareSceneTarget, code: string) {
    const article = shelfProducts.find(item => item.id === code);
    if (!article) return "Ce produit est indisponible.";
    if (destination.kind === "station") {
      if (!article.recipe) return `${article.method}. Choisis sa zone de culture.`;
      if (!stations.some(item => item.stationId === destination.id)) return "Choisis une zone de culture.";
      if (!network?.zones.some(item => item.stationId === destination.id && item.status === "connected")) return "Raccorde une zone à cette centrale ou choisis l’apport manuel.";
      return null;
    }
    if (article.recipe) return active.some(mission => mission.kind === "nutrition" && mission.zoneId === destination.id)
      ? "Un apport est déjà prévu. Vérifie sa progression."
      : nutritionNeedReason(needs.find(item => item.zoneId === destination.id));
    const run = runs.find(item => item.zoneId === destination.id && item.stageIndex < 5);
    if (!run) return "Choisis une culture en cours.";
    const definition = getKqCareProduct(code);
    if (definition?.kind === "pbi" && run.roomCare && !run.roomCare.investigation) {
      const observations = run.roomCare.observations ?? [];
      if (!observations.some(item => item.status === "confirmed" && definition.targets.includes(item.target))) {
        return observations.some(item => item.status === "suspected") ? "Un foyer est suspecté. Inspecte d’abord la culture dans Santé."
          : "Aucun foyer compatible identifié. Choisis une autre culture.";
      }
    }
    return null;
  }

  function prepareProduct(code: string, destination: KqCareSceneTarget | null) {
    setHoveredTarget(null);
    if (locked) {
      setShelfStatus(retry ? "Vérifie l’ordre en attente avant de préparer un soin." : "Les soins sont en cours de mise à jour. Réessaie dans un instant.");
      return;
    }
    if (!destination) {
      chooseProduct(null);
      setShelfStatus("Produit remis sur l’étagère. Dépose-le sur une zone compatible.");
      return;
    }
    const reason = targetReason(destination, code);
    if (reason) {
      setPickedProduct(code);
      setShelfStatus(reason);
      return;
    }
    setPickedProduct(code);
    setProductTarget(destination);
    setPicked(destination);
    setShelfStatus("");
  }

  function targetAt(x: number, y: number): KqCareSceneTarget | null {
    const node = document.elementFromPoint(x, y)?.closest<HTMLElement | SVGElement>("[data-care-target-zone], [data-care-target-station]");
    if (!node || !roomRef.current?.contains(node)) return targetResolver.current?.at(x, y) ?? null;
    return node.dataset.careTargetStation ? { kind: "station", id: node.dataset.careTargetStation }
      : node.dataset.careTargetZone ? { kind: "zone", id: node.dataset.careTargetZone } : null;
  }

  function hoverProduct(code: string, x: number, y: number) {
    if (code !== pickedProduct) setPickedProduct(code);
    const next = targetAt(x, y);
    setHoveredTarget(previous => next?.id === previous?.id && next?.kind === previous?.kind ? previous : next);
  }

  function selectScene(next: KqCareSceneTarget) {
    if (pickedProduct) prepareProduct(pickedProduct, next);
    else select(next);
  }

  function finishProduct(zoneId: string) {
    if (shelfProduct && !shelfProduct.recipe) {
      register.refresh();
      onHealthChanged();
    }
    setPicked({ kind: "zone", id: zoneId });
    setPanel("object");
    setProductTarget(null);
    setPickedProduct(null);
    setShelfStatus(`Intervention engagée · ${getKqZoneIdentity(plan, zoneId)?.label ?? zoneLabel(zoneId)}`);
    if (compact || panel === "products" && workspaceMode === "plan") {
      setContextOpen(true);
      setNotice({message: shelfProduct?.recipe ? "Apport enregistré pour cette zone." : "Intervention enregistrée pour cette zone."});
      focusPanel();
    } else if (panel === "products") {
      setContextOpen(false);
      setNotice(null);
      setReceiptZoneId(zoneId);
      returnToHub(zoneId);
    }
    else focusProduct(pickedProduct);
  }

  function closeProduct() {
    chooseProduct(null);
    focusProduct(pickedProduct);
  }

  const statuses: Record<string, KqCareScene["statuses"][string]> = {};
  for (const crop of plan.zones) {
    const signal = needs.find(item => item.zoneId === crop.id);
    const mission = active.find(item => item.zoneId === crop.id);
    const cycle = network?.cycles.find(item => item.zoneId === crop.id && (item.status === "queued" || item.status === "running"));
    const run = runs.find(item => item.zoneId === crop.id);
    const working = mission?.status === "working" || cycle?.status === "running";
    if (mission || cycle) {
      const start = Date.parse(mission?.worksAt ?? cycle?.startsAt ?? "");
      const end = Date.parse(mission?.endsAt ?? cycle?.endsAt ?? "");
      const observedAt = Date.parse(state?.serverNow ?? "");
      const progress = working && end > start && Number.isFinite(observedAt) ? { start, end, observedAt } : undefined;
      statuses[crop.id] = { label: working ? "Soin en cours" : mission?.status === "travel" ? "En chemin" : "Soin prévu", tone: "working", progress };
    } else if (run?.roomCare?.effects.length) {
      statuses[crop.id] = { label: "Soin au suivi", tone: "working" };
    } else if (run?.roomCare?.observations?.length) {
      const confirmed = run.roomCare.observations.find(item => item.status === "confirmed");
      statuses[crop.id] = { label: confirmed?.label ?? "Suspicion à inspecter", tone: "warning" };
    } else if (run?.roomCare?.attention) {
      statuses[crop.id] = { label: "Santé à inspecter", tone: "warning" };
    } else if (adviceFor(crop.id).actionable || signal?.status === "care" || signal?.status === "excess") {
      statuses[crop.id] = { label: signal?.status === "excess" ? "Drainage à vérifier" : signal?.status === "care" ? "À arroser" : adviceFor(crop.id).label, tone: "need" };
    }
  }
  const careScene: KqCareScene = {
    active: !!shelfProduct,
    hover: hoveredTarget,
    selected: productTarget,
    compatible: shelfProduct ? plan.zones.filter(item => !targetReason({ kind: "zone", id: item.id }, shelfProduct.id)).map(item => item.id) : [],
    compatibleStations: shelfProduct ? stations.filter(item => !targetReason({ kind: "station", id: item.stationId }, shelfProduct.id)).map(item => item.stationId) : [],
    statuses,
    onSelect: selectScene,
    targetResolver,
  };
  const hoveredName = hoveredTarget && (hoveredTarget.kind === "zone" ?
    getKqZoneIdentity(plan, hoveredTarget.id)?.label ?? zoneLabel(hoveredTarget.id) : stationLabel(hoveredTarget.id));
  const hoveredReason = hoveredTarget && shelfProduct && targetReason(hoveredTarget, shelfProduct.id);

  // Resolve old network links against the player's actual equipment once the care snapshot arrives.
  const stationTarget = !!target?.stationId || target?.section === "network" || target?.section === "installation";
  if (target !== lastTarget && (!stationTarget || state)) {
    setLastTarget(target);
    if (target) {
      const manualFallback = stationTarget && !stations.some(item => !target.stationId || item.stationId === target.stationId);
      const section = manualFallback ? "manual" : target.section;
      const stationId = manualFallback ? undefined : target.stationId;
      const installation = !insideBed && section === "installation";
      setContextOpen(!installation);
      setTool(installation ? "plan" : null);
      setPicked(target.zoneId ? { kind: "zone", id: target.zoneId } : stationId || section === "network" ? { kind: "station", id: stationId ?? stations[0].stationId } : null);
      setPlanWaterOpen(false);
      if (insideBed) setPanel(section === "products" ? "products" : "manual");
      else setPanel(section === "network" ? target.zoneId ? "network" : "object" : section === "installation" ? "object" : section ?? "manual");
      setPairedStation(stationId ?? null);
      setZoneIds(target.zoneId ? [target.zoneId] : []);
      setKind(target.kind ?? "water");
      setRestockCode(target.productCode && getKqWarehouseInputPack(target.productCode) ? target.productCode : baseNutrition);
      setRestockReturn("object");
      setPreview(null);
      setQuote(null);
      chooseProduct(null);
    }
  } else if (target?.fromCutaway && target.section === "products" && target.productCode && target.zoneId
    && target !== lastSuggestion && state && !locked && !error) {
    // A recommendation opens only its draft. Quote and confirmation still use the real workflow.
    setLastSuggestion(target);
    const chosen = shelfProducts.find(item => item.recipe === target.productCode);
    const destination = {kind: "zone", id: target.zoneId} as const;
    if (chosen && chosen.quantity > 0 && !targetReason(destination, chosen.id)) prepareProduct(chosen.id, destination);
  }

  function focusPanel() {
    requestAnimationFrame(() => {
      titleRef.current?.scrollIntoView({ block: "nearest" });
      titleRef.current?.focus({ preventScroll: true });
    });
  }

  useEffect(() => {
    if (!target?.fromCutaway) return;
    const frame = requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [target]);

  function show(next: Panel) {
    setContextOpen(true);
    setPanel(next);

    setPreview(null);
    setNotice(null);
    if (compact) setShelfStatus("");
    focusPanel();
  }

  function closeTool() {
    if (compact) { closePanel(); return; }
    if (workspaceMode === "plan" && tool === "follow") {
      setTool("plan");
      setContextOpen(true);
      focusPanel();
      return;
    }
    if (workspaceMode === "plan" && onClosePlan) { onClosePlan(); return; }
    setTool(null);
    setFollowZoneId(null);
    setPreview(null);
    chooseProduct(null);
    returnToHub();
  }

  function select(next: NonNullable<IrrigationSelection>) {
    if (insideBed && next.kind !== "station" && next.id !== target?.zoneId) return;
    if (panel === "zone-picker" && next.kind !== "station") {
      setPairedStation(station?.stationId ?? null);
      setPicked({ kind: "zone", id: next.id });
      show("network");
    } else if (panel === "station-picker" && next.kind === "station" && zone && next.id) {
      setPairedStation(next.id);
      show("network");
    } else {
      setPairedStation(null);
      setPicked(next);
      show(next.kind === "link" ? "network" : "object");
    }
    setQuote(null);
  }

  function selectForNetwork() {
    if (link?.stationId || stations.length === 1) {
      setPairedStation(link?.stationId ?? stations[0].stationId);
      show("network");
    } else if (stations.length > 1) {
      show("station-picker");
    }
  }

  function returnToHub(zoneId?: string) {
    requestAnimationFrame(() => {
      const row = zoneId ? hubRef.current?.parentElement?.querySelector<HTMLElement>(`[data-care-hub-zone="${CSS.escape(zoneId)}"]`) : null;
      const disclosure = row?.closest<HTMLDetailsElement>("details");
      if (disclosure) disclosure.open = true;
      const origin = row ?? actionOrigin.current;
      (origin?.isConnected && origin.getClientRects().length ? origin : hubRef.current)?.focus();
    });
  }

  function closePanel() {
    if (insideBed && target?.section === "products" && target.zoneId) {
      setPicked({ kind: "zone", id: target.zoneId });
      setTool(null);
      show("products");
      setQuote(null);
      return;
    }
    if (!insideBed && onReturnToCutaway) { if (!busy && !retry) onReturnToCutaway(); return; }
    if (compact) {
      setPicked(target?.zoneId ? { kind: "zone", id: target.zoneId } : target?.stationId && stations.some(item => item.stationId === target.stationId) ? { kind: "station", id: target.stationId } : null);
      setTool(null);
      show("object");
      setQuote(null);
      return;
    }
    setPanel("object");
    setPreview(null);
    setQuote(null);
    setContextOpen(false);
    returnToHub();
  }

  function openCrop(zoneId: string, next: Panel, origin: HTMLElement) {
    actionOrigin.current = origin;
    setTool(null);
    setReceiptZoneId(null);
    setPicked({ kind: "zone", id: zoneId });
    setPairedStation(null);
    setQuote(null);
    show(next);
  }

  function openTool(next: NonNullable<typeof tool>, origin: HTMLElement, focusZoneId: string | null = null) {
    actionOrigin.current = origin;
    const opening = tool !== next || (next === "follow" && focusZoneId !== followZoneId);
    setFollowZoneId(focusZoneId);
    if (next === "plan") setPlanShelfOpen(tool === "stock" && !!pickedProduct);
    setTool(opening ? next : null);
    if (opening) {
      setContextOpen(false);
      setQuote(null);
      setPreview(null);
      setPanel("object");
      if (next === "follow") chooseProduct(null);
      requestAnimationFrame(() => { toolRef.current?.scrollIntoView({ block: "nearest" }); toolRef.current?.focus({ preventScroll: true }); });
    }
  }

  function openManual(nextKind: KqWarehouseCareKind, tour = false) {
    setPlanWaterOpen(false);
    if (selection && !insideBed) setPicked(selection);
    setKind(nextKind);
    setZoneIds(insideBed && target?.zoneId ? [target.zoneId] : tour ? needs.filter(item => !hasActiveIrrigationCare(item) && item.status !== "excess" && (nextKind === "water" ? item.status === "care" : adviceFor(item.zoneId).actionable && (adviceFor(item.zoneId).both||adviceFor(item.zoneId).correction===product))).map(item => item.zoneId)
      : zone ? [zone.id] : []);
    setQuote(null);
    show("manual");
  }

  function openRestock(code: KqWarehouseNutritionCode) {
    setRestockCode(code);
    setRestockReturn(panel);
    show("restock");
  }

  async function act(command: KqWarehouseCareCommand) {
    setNotice(null);
    const result = await request(command);
    if (!result) {
      setQuote(null);
      return false;
    }
    if (command.action === "quote") {
      setQuote(result.quote ?? null);
      requestAnimationFrame(() => document.getElementById(`${id}-quote`)?.focus());
    } else if (command.action === "schedule-water" || command.action === "cancel-water-plan") {
      setNotice({ message: command.action === "schedule-water" ? command.replacesOrderId ? "Nouvelles dates enregistrées." : "Arrosages planifiés." : "Passages à venir annulés." });
      focusPanel();
    } else if (command.action === "enqueue") {
      setQuote(null);
      setPanel("object");
      setContextOpen(compact);
      setNotice({ message: "Intervention programmée." });
      if (compact) focusPanel(); else returnToHub();
    } else if (command.action === "cycle") {
      const known = new Set(network?.history.map(item => item.id));
      const blocked = result.network.history.filter(item => item.kind === "blocked" && item.stationId === command.stationId
        && item.zoneId && command.zoneIds.includes(item.zoneId) && !known.has(item.id));
      setNotice(blocked.length
        ? { message: blocked.map(item => `${zoneLabel(item.zoneId ?? "")} · ${item.reason ?? "Passage suspendu"}`).join(" ") }
        : { message: `Ordre envoyé : ${command.zoneIds.map(zoneLabel).join(", ")}.` });
    } else if (command.action === "connect") {
      setPreview(null);
      setPicked({ kind: "link", id: command.zoneId });
      setNotice({ message: "Raccordement validé.", screenReaderOnly: true });
      focusPanel();
    } else if (command.action === "program" && compact) {
      // The response can record the chosen type but suspend scheduling.
      focusPanel();
    } else if (command.action === "lay-lines") {
      setNotice({ message: "Lignes posées.", screenReaderOnly: true });
      focusPanel();
    } else if (command.action === "buy-lines") {
      setNotice({ message: `${lines(command.quantity)} en réserve.`, screenReaderOnly: true });
      focusPanel();
    } else if (command.action === "cancel") {
      setNotice({ message: "Intervention annulée." });
      if (tool === "follow") requestAnimationFrame(() => { toolRef.current?.scrollIntoView({ block: "nearest" }); toolRef.current?.focus({ preventScroll: true }); });
      else focusPanel();
    } else if (command.action === "fill") {
      setStationTargets(current => ({ ...current, [command.stationId]: [...command.zoneIds] }));
      setNotice({ message: command.kind === "water" ? "Cuve remplie. Tu peux arroser." : "Apport prêt à distribuer." });
    } else if (command.action === "setpoint") {
      setNotice({ message: `Cible réglée à ${command.targetPercent} %. Aucun arrosage lancé.` });
    } else if (command.action === "flush") {
      setNotice({ message: "Cuve rincée." });
    }
    return true;
  }

  async function recover() {
    if (!retry) {
      await request();
    } else if (await act(retry) && (retry.action === "fill" || retry.action === "flush")) {
      setStationRevision(current => current + 1);
      focusPanel();
    }
  }

  const scopedZoneId = compact ? target?.zoneId : undefined;
  const displayedZoneId = zone?.id ?? scopedZoneId;
  const bedZone = insideBed && plan.zones.find(item => item.id === scopedZoneId);
  const bedLink = bedZone && network?.zones.find(item => item.zoneId === bedZone.id);
  const bedTank = bedLink && bedLink.status === "connected" && stations.find(item => item.stationId === bedLink.stationId);
  const manualChoices = needs.filter(item => !scopedZoneId || item.zoneId === scopedZoneId).map(item => ({
    id: item.zoneId,
    label: zoneLabel(item.zoneId),
    detail: kind === "water" ? irrigationNeedSummary(item) : adviceFor(item.zoneId).label,
    reason: (kind === "nutrition" ? nutritionNeedReason(item)
      : hasActiveIrrigationCare(item) || item.status === "excess" ? irrigationNeedSummary(item) : null) ?? undefined,
  }));
  const manualTargets = zoneIds.filter(zoneId => manualChoices.some(item => item.id === zoneId && !item.reason));
  const manualWater = quote?.targets.filter(item => item.accepted).reduce((total, item) => total + item.waterLitres, 0);
  const isManual = panel === "manual";
  const isRestock = panel === "restock";
  const isNetwork = panel === "network" || panel === "zone-picker" || panel === "station-picker" || selection?.kind === "station";
  const showingStation = selection?.kind === "station" && !!station;
  const noZones = plan.zones.length === 0;
  const careRows = needs.flatMap(signal => {
    const crop = plan.zones.find(item => item.id === signal.zoneId);
    if (!crop) return [];
    const mission = active.find(item => item.zoneId === crop.id);
    const cycle = network?.cycles.find(item => item.zoneId === crop.id && (item.status === "queued" || item.status === "running"));
    const engaged = !!mission || !!cycle || hasActiveIrrigationCare(signal);
    const water = !engaged && signal.status === "care";
    const nutrition = !engaged && !nutritionNeedReason(signal) && adviceFor(signal.zoneId).actionable;
    const attention = !engaged && (water || nutrition || signal.status === "excess");
    const service = mission ? mission.kind : cycle?.kind;
    return [{ crop, engaged, working: mission?.status === "working" || cycle?.status === "running" || signal.pending === "working",
      service, water, nutrition, attention, waterLabel: irrigationNeedSummary(signal),
      nutritionLabel: nutrition ? adviceFor(signal.zoneId).label : signal.nutritionStatus === "recent" ? "Apport récent" : null }];
  }).sort((a, b) => Number(b.attention) - Number(a.attention) || Number(b.engaged) - Number(a.engaged));
  const attentionCount = careRows.filter(row => row.attention).length;
  const runningCycles = network?.cycles.filter(item => (item.status === "queued" || item.status === "running") && (!followZoneId || item.zoneId === followZoneId)) ?? [];
  const followedMissions = active.filter(item => !followZoneId || item.zoneId === followZoneId);
  const followedHistory = state?.network.history.filter(item => !followZoneId || item.zoneId === followZoneId) ?? [];
  const completedMissions = state?.missions.filter(item => !activeMission(item.status) && (!followZoneId || item.zoneId === followZoneId)) ?? [];
  const scheduledPasses = network?.zones.filter(item => (!followZoneId || item.zoneId === followZoneId)
    && state?.programs.some(program => program.zoneId === item.zoneId && program.status === "scheduled")
    && !runningCycles.some(cycle => cycle.zoneId === item.zoneId)) ?? [];
  const lastFollowResult = [
    ...completedMissions.map(item => ({ zoneId: item.zoneId, at: item.endsAt,
      label: `${item.kind === "water" ? "Arrosage" : "Apport nutritif"} · ${item.status === "completed" ? (item.kind === "water" ? "effectué" : "appliqué") : item.status === "blocked" ? "bloqué" : "annulé"}${item.reason ? ` · ${careReason(item.reason)}` : ""}` })),
    ...followedHistory.flatMap(item => item.zoneId && (item.kind === "distributed" || item.kind === "blocked")
      ? [{ zoneId: item.zoneId, at: item.at, label: `${historyLabel[item.kind]}${item.reason ? ` · ${item.reason}` : ""}` }] : []),
  ].sort((a, b) => (Date.parse(b.at ?? "") || 0) - (Date.parse(a.at ?? "") || 0))[0];
  const groupedWater = careRows.filter(row => row.water).length > 1;
  const groupedNutrition = careRows.filter(row => row.nutrition).length > 1;

  function careRow(row: typeof careRows[number]) {
    const { crop } = row;
    const follow = row.engaged;
    const status = row.engaged
      ? [row.service === "nutrition" ? "Apport" : row.service === "water" ? "Arrosage" : "Soin", row.working ? "en cours" : "programmé"].join(" ")
      : [row.waterLabel, row.nutritionLabel].filter(Boolean).join(" · ");
    const idRef = `${id}-care-crop-${crop.id}`;
    return <li key={crop.id} tabIndex={-1} className={styles.careRow} data-care-hub-zone={crop.id} data-care-hub-state={row.engaged ? "scheduled" : row.attention ? "attention" : "clear"}
      data-care-hub-two-actions={row.water && row.nutrition || undefined}>
      <div>
        <strong id={idRef}>{workspaceMode === "cultures"
          ? <button type="button" className={styles.careRowTitle} data-care-hub-action="zone" aria-label={`Actions · ${cropName(crop.id)} · ${locationLabel(crop.id)}`}
              disabled={locked} onClick={event => openCrop(crop.id, "object", event.currentTarget)}>{cropName(crop.id)}</button>
          : cropName(crop.id)} <span className={styles.srOnly}>· {locationLabel(crop.id)}</span></strong>
        <small>{locationLabel(crop.id)} · {status}</small>
        {receiptZoneId === crop.id && <small className={styles.careReceipt} role="status">Ordre d’apport enregistré pour cette zone.</small>}
      </div>
      <div className={styles.careRowActions}>
        {(row.water || !row.nutrition) && <button type="button" disabled={locked} data-primary={row.water || undefined}
          data-care-hub-action={follow ? "follow" : row.water ? "water" : "details"} aria-describedby={idRef}
          onClick={event => {
            if (follow) openTool("follow", event.currentTarget, crop.id);
            else openCrop(crop.id, "object", event.currentTarget);
          }}>{follow ? "Voir le suivi" : row.water ? "Voir l’arrosage" : "Voir la culture"}</button>}
        {row.nutrition && <button type="button" disabled={locked} data-primary={!row.water || undefined}
          data-care-hub-action="nutrition" aria-describedby={idRef}
          onClick={event => openCrop(crop.id, "products", event.currentTarget)}>Choisir un apport</button>}
      </div>
    </li>;
  }

  const otherCultures = showingStation ? plan.zones.filter(item => needs.some(signal => signal.zoneId === item.id)
    && !network?.zones.some(link => link.zoneId === item.id && link.stationId === station.stationId && link.status === "connected")) : [];
  const panelTitle = noZones ? "Zones de culture" : panel === "products" ? `Préparer un apport · ${contextualTitle}` : isRestock ? getKqWarehouseInputPack(restockCode)?.name ?? "Réapprovisionner"
    : isManual ? kind === "water" ? "Arrosage manuel" : "Préparer un apport"
      : panel === "station-picker" ? "Choisir une centrale" : panel === "zone-picker" ? "Choisir une zone"
        : panel === "tank-conflict" ? "Contenu de la cuve" : contextualTitle;

  function restockShelfProduct(code: string) {
    chooseProduct(null);
    setRestockCode(code);
    setRestockReturn(panel === "products" ? "products" : "object");
    show("restock");
  }

  function renderZoneProducts(zoneId: string) {
    const destination = { kind: "zone", id: zoneId } as const;
    const availableHere = (article: typeof shelfProducts[number]) => article.quantity > 0
      || !!connected && station?.status === "ready" && station.productCode === article.recipe;
    const advice=adviceFor(zoneId);
    const focusRecipe = advice.actionable && advice.correction===target?.productCode && target?.fromCutaway && target.section === "products" && target.zoneId === zoneId ? target.productCode : null;
    const recipes = shelfProducts.filter(article => article.recipe && (!focusRecipe || article.recipe === focusRecipe));
    const reason = recipes[0] ? targetReason(destination, recipes[0].id) : nutritionNeedReason(need);
    if (reason && !compact) return <p className={styles.notice}>{reason}</p>;
    const stocked = recipes.filter(availableHere);
    const missing = recipes.filter(article => !availableHere(article));
    const card = (article: typeof shelfProducts[number], available: boolean) => {
      const art = getKqCareProductArtwork(article.id);
      const label = available ? article.quantity > 0 ? (compact ? article.stockLabel : `${article.stockLabel} en réserve`) : "Solution en cuve"
        : "Stock épuisé · Voir le prix";
      const content = <>{compact ? <span className={styles.productPicture}>{art ? <Image src={art.src} alt="" width={52} height={52} /> : <FlaskConical size={26} aria-hidden="true" />}</span>
        : art && <Image src={art.src} alt="" width={40} height={40} />}
        <span><strong>{article.name}</strong><small>{insideBed&&article.recipe?(article.recipe==="WAREHOUSE-NUTRITION-BASE"?"Azote · ":"Magnésium · "):null}{label}</small></span></>;
      if (compact && available && reason) return <div key={article.id} className={styles.compactProduct} data-intrant-en-stock>{content}</div>;
      return <button type="button" key={article.id} disabled={locked} data-care-zone-product={article.id}
        className={compact ? styles.compactProduct : undefined}
        onClick={() => available ? prepareProduct(article.id, destination) : restockShelfProduct(article.id)}>
        {content}{compact && <ChevronRight className={styles.rowChevron} size={16} aria-hidden="true" />}
      </button>;
    };
    return <>
      {insideBed&&<p data-bed-liquid-advice className={styles.zoneReason}>{advice.label}{advice.finished?" · Plus de prélèvement avant récolte":!reason&&(advice.actionable?" · À distribuer avant le prochain bilan":" · Apport facultatif")}</p>}
      {reason && <p className={styles.zoneReason}>{reason}</p>}
      {stocked.length > 0 ? <div className={styles.products} role="group" aria-label="Intrants en réserve pour cette zone">
        {stocked.map(article => card(article, true))}
      </div> : insideBed && missing.length ? null : <p className={styles.zoneReason}>{recipes.length ? "Aucune dose en réserve." : "Aucun intrant disponible."}</p>}
      {insideBed && missing.length > 0 && <div className={styles.products} role="group" aria-label="Commander pour ce bac">
        {missing.map(article => card(article, false))}
      </div>}
      {!insideBed && missing.length > 0 && !reason && <details className={styles.help} open={stocked.length === 0 || undefined}>
        <summary>Réapprovisionner ({missing.length})</summary>
        <div className={styles.products}>{missing.map(article => card(article, false))}</div>
      </details>}
    </>;
  }
  const compactOverview = compact && panel === "object" && !!zone;
  const crop = zone && runs.find(run => run.zoneId === zone.id && run.stageIndex < 5);
  const observationCount = crop && (crop.roomCare?.observations ?? []).filter(item => item.status === "suspected" || item.status === "confirmed").length;
  const waterBlock = hasStations && crop && compact && (compactOverview || panel === "tank-conflict") ? kqWaterProgramBlock(program, link, station) : undefined;
  const waterPlanned = need?.status === "care" && (!!need.pending || pending.some(item => item.kind === "water"));
  const waterReceipt = state && compactOverview && zone && crop
    ? lastKqWaterReceipt(state.network.history, zone.id, crop.startedAt, state.serverNow) : undefined;
  const nutritionPlanned = pending.some(item => item.kind === "nutrition");
  const nutritionWaitingForSolution = link?.programKind === "nutrition" && link.status === "connected"
    && program?.status === "blocked" && program.reason === "Recette différente dans la cuve."
    && station?.status === "ready" && station.recipe === "water";
  const nutritionStatus = nutritionPlanned ? "Apport prévu" : nutritionWaitingForSolution ? "Attend une solution nutritive"
    : need?.nutritionStatus === "recent" ? "Apport récent"
    : need?.nutritionStatus === "due" ? adviceFor(need.zoneId).label : "Pas d’apport prévu";
  if (insideBed && !bedZone) return <p role="alert">Ce bac n’est plus disponible.</p>;
  return <section className={styles.dashboard} data-care-inside-bed={insideBed || undefined} data-irrigation-dashboard data-warehouse-care-orders aria-labelledby={`${id}-heading`} onKeyDown={event => {
    if (event.target instanceof Element && event.target.closest("dialog") !== event.currentTarget.closest("dialog")) return;
    if (event.key === "Escape" && pickedProduct) {
      event.preventDefault();
      event.stopPropagation();
      closeProduct();
    } else if (event.key === "Escape" && tool && !contextOpen) {
      event.preventDefault();
      event.stopPropagation();
      closeTool();
    }
  }}>
    {compact ? <span id={`${id}-heading`} className={styles.srOnly}>Interventions</span> : <h3 id={`${id}-heading`} className={styles.hubHeading} ref={hubRef} tabIndex={-1}>{workspaceMode === "plan" ? "Plan de l’entrepôt" : "Soins des cultures"}</h3>}
    {state && !compact && workspaceMode !== "plan" && <section aria-label="Priorités de soin" className={styles.careHub} data-care-hub>
      <p className={styles.careCount}>{noZones ? "Aucune zone de culture." : attentionCount > 0 ? `${attentionCount} culture${attentionCount > 1 ? "s" : ""} à suivre`
        : careRows.length ? "Aucun soin à lancer maintenant." : "Pas de culture en phase de soins."}</p>
      {careRows.length > 0 && <ul className={styles.hubRows}>{careRows.slice(0, 2).map(careRow)}</ul>}
      {careRows.length > 2 && <details className={styles.help}><summary>Voir les autres cultures ({careRows.length - 2})</summary>
        <ul className={styles.hubRows}>{careRows.slice(2).map(careRow)}</ul>
      </details>}
      {(groupedWater || groupedNutrition) && <div className={styles.actions} aria-label="Soins groupés">
        {groupedWater && <button type="button" disabled={locked} onClick={() => openManual("water", true)}>Arrosage manuel groupé</button>}
        {groupedNutrition && <button type="button" disabled={locked} onClick={() => openManual("nutrition", true)}>Apport groupé</button>}
      </div>}
      {!noZones && hasStations && <button type="button" className={styles.stationShortcut} data-irrigation-open-station
        aria-expanded={contextOpen && (showingStation || panel === "station-picker")} onClick={event => {
          actionOrigin.current = event.currentTarget;
          if (contextOpen && (showingStation || panel === "station-picker")) { closePanel(); return; }
          setTool(null);
          setPairedStation(null);
          setPicked({ kind: "station", id: stations.length === 1 ? stations[0].stationId : "" });
          setQuote(null);
          show(stations.length > 1 ? "station-picker" : "object");
        }}>
        <span><Droplets size={18} aria-hidden="true" />{stations.length > 1 ? "Centrales d’irrigation" : "Centrale d’irrigation"}</span>
        {stations.length === 1 && <span>{stations[0].status === "unpowered" ? "Hors tension" : `${irrigationAmount(stations[0].remainingLitres)} / ${irrigationAmount(stations[0].capacityLitres)} L`}</span>}
      </button>}
      {workspaceMode !== "cultures" ? <nav className={styles.hubTools} data-kq-palette="choices" aria-label="Outils du pilotage">
        <button type="button" data-care-hub-tool="plan" aria-expanded={tool === "plan"} onClick={event => openTool("plan", event.currentTarget)}>Plan des soins</button>
        <button type="button" data-care-hub-tool="stock" data-sylvain-target="inputs" aria-expanded={tool === "stock"} onClick={event => openTool("stock", event.currentTarget)}>Intrants</button>
        <button type="button" data-care-hub-tool="follow" aria-expanded={tool === "follow"} onClick={event => openTool("follow", event.currentTarget)}>Suivi</button>
      </nav> : (runningCycles.length > 0 || followedMissions.length > 0 || scheduledPasses.length > 0 || !!lastFollowResult) &&
        <button type="button" data-care-hub-tool="follow" aria-expanded={tool === "follow"} onClick={event => openTool("follow", event.currentTarget)}>Historique des soins</button>}

      {notice && !contextOpen && <p className={styles.hubNotice} role="status">{notice.message}</p>}
    </section>}
    {productTarget && shelfProduct && (shelfProduct.recipe
      ? <KqWarehouseCareDose product={shelfProduct} artRef={shelfArt} target={productTarget} plan={plan} runs={runs} orders={orders} disabled={disabled}
          onClose={closeProduct} onSuccess={finishProduct} onRestock={restockShelfProduct} />
      : <KqWarehouseHealthDose product={shelfProduct} artRef={shelfArt} target={productTarget} plan={plan} runs={runs} disabled={disabled}
          onClose={closeProduct} onSuccess={finishProduct} onRestock={restockShelfProduct} />)}
    <div className={styles.layout} hidden={!contextOpen && !!state && !noZones && !error}>
      <section className={styles.palette} data-irrigation-section={isRestock ? "restock" : isManual ? "manual" : isNetwork ? "network" : "zone"}
        aria-labelledby={`${id}-context`} data-workspace-zone-actions={(compact || workspaceMode) && zone && panel === "object" ? zone.id : undefined} data-compact-care={compact || undefined} onKeyDown={event => {
          if (!(insideBed && panel === target?.section) && event.target instanceof Element && event.target.closest("dialog") === event.currentTarget.closest("dialog") && (!compact || panel !== "object" || !!scopedZoneId && !zone) && event.key === "Escape" && contextOpen && !error && !retry) {
            event.preventDefault();
            event.stopPropagation();
            closePanel();
          }
        }}>
        <header className={compactOverview ? styles.srOnly : styles.paletteHeader}>
          <div><h3 id={`${id}-context`} ref={titleRef} tabIndex={-1} data-care-context-heading>{panelTitle}</h3>
            {displayedZoneId && (compact || contextualTitle !== locationLabel(displayedZoneId)) && <small>{locationLabel(displayedZoneId)}</small>}</div>
          {!compact && contextOpen && !error && !retry && <button type="button" className={styles.close} aria-label="Revenir aux cultures à suivre" onClick={closePanel}><X size={17} aria-hidden="true" /></button>}
        </header>
        {compact && !insideBed && (onReturnToCutaway || (isManual || !!scopedZoneId && (!zone || panel !== "object")) && !isRestock) && <button type="button" className={styles.zoneBack}
          data-workspace-back-zone disabled={!!onReturnToCutaway && (busy || !!retry)} onClick={closePanel}><ArrowLeft size={16} aria-hidden="true" />
          {onReturnToCutaway ? "Retour à Mon bac" : "Retour à la zone"}</button>}
        {error && <div className={styles.notice} role="alert">{error} <button type="button" disabled={busy} onClick={() => void recover()}>
          {retry ? "Vérifier le même ordre" : "Actualiser"}</button></div>}
        <div className={notice?.screenReaderOnly ? styles.srOnly : styles.feedback} role="status" aria-atomic="true">{notice?.message}</div>
        {!state && !error && <KqGameLoading>Lecture des soins…</KqGameLoading>}
        {state && !insideBed && noZones && <button type="button" data-primary data-irrigation-create-zone disabled={locked || !canPlace} onClick={onCreateZone}>
          <Plus size={18} aria-hidden="true" /> Créer une zone
        </button>}
        {state && !noZones && isRestock && <>
          {!insideBed && zone && restockReturn === "products" && <p className={styles.careTargetLabel}>{cropName(zone.id)} · {locationLabel(zone.id)}</p>}
          <KqWarehouseInputPurchase register={localRegister} code={restockCode} key={restockCode}
            compact={insideBed} bedSheet={insideBed} disabled={insideBed && locked} />
          <button type="button" disabled={insideBed && register.busy} onClick={() => show(restockReturn)}>{restockReturn === "products" ? "Retour aux produits" : "Retour aux solutions d’irrigation"}</button>
        </>}
        {state && !noZones && showingStation && <div hidden={panel !== "object"}>
          <KqWarehouseStationLinks key={`${station.stationId}-${stationRevision}`} station={station} network={state.network} zones={scopedZoneId ? plan.zones.filter(item => item.id === scopedZoneId) : plan.zones} needs={scopedZoneId ? needs.filter(item => item.zoneId === scopedZoneId) : needs}
            zoneLabel={zoneLabel} targets={stationTargets[station.stationId]}
            onTargets={targetIds => setStationTargets(current => ({ ...current, [station.stationId]: targetIds }))}
            locked={locked} canPlace={canPlace} cashCents={cashCents} register={localRegister} insideBed={insideBed}
            maintenance={insideBed ? undefined : renderStationMaintenance?.(station.stationId)}
            onKeepStation={() => setPicked({ kind: "station", id: station.stationId })}
            onAct={act} onMove={onMove} onInspect={onInspect} onRestock={openRestock} onPickZone={() => bedZone ? select({kind:"link", id:bedZone.id}) : show("zone-picker")}
            onManualWater={() => {
              if (!scopedZoneId) { openManual("water", true); return; }
              setPicked({ kind: "zone", id: scopedZoneId }); setKind("water"); setZoneIds([scopedZoneId]); show("manual");
            }} onManualNutrition={() => {
              if (!scopedZoneId) { openManual("nutrition", true); return; }
              setPicked({ kind: "zone", id: scopedZoneId }); show("products");
            }} />
        </div>}
        {state && !compact && panel === "object" && otherCultures.length > 0 && <details className={styles.help} data-irrigation-other-crops>
          <summary>Autres cultures · {otherCultures.length}</summary>
          <div className={styles.actions}>
            {otherCultures.map(item => <button key={item.id} type="button" onClick={() => select({ kind: "zone", id: item.id })}>
              {item.name} · {irrigationNeedSummary(needs.find(signal => signal.zoneId === item.id))}
            </button>)}
          </div>
        </details>}
        {state && !noZones && panel === "zone-picker" && <div className={styles.actions} role="group" aria-label="Zones à équiper">
          {plan.zones.filter(item => !scopedZoneId || item.id === scopedZoneId).map(item => <button type="button" key={item.id} onClick={() => select({ kind: "zone", id: item.id })}>{item.name}</button>)}
        </div>}
        {state && !noZones && panel === "station-picker" && <div className={styles.actions} role="group" aria-label="Centrales disponibles">
          {stations.map(item => <button type="button" key={item.stationId} onClick={() => select({ kind: "station", id: item.stationId })}>{stationLabel(item.stationId)}</button>)}
        </div>}
        {state && panel === "products" && zone && <>
          {workspaceMode && <button type="button" className={styles.zoneBack} data-workspace-back-zone onClick={() => show("object")}>Revenir aux actions de la zone</button>}
          {shelfStatus && <p className={styles.notice} role="status">{shelfStatus}</p>}
          {!insideBed && <p className={styles.careTargetLabel}><strong>{locationLabel(zone.id)}</strong> · {zone.name !== locationLabel(zone.id) && zone.name !== cropName(zone.id) ? `${zone.name} · ` : ""}Apport à la culture</p>}
          {renderZoneProducts(zone.id)}
        </>}

        {state && panel === "tank-conflict" && zone && <div className={styles.stack} data-irrigation-tank-conflict>
          {waterBlock?.action === "tank-conflict" && station ? <>
            <p className={styles.tankStatus}><FlaskConical size={18} aria-hidden="true" />
              <span><strong>{irrigationAmount(station.remainingLitres)} L</strong> de solution nutritive</span>
            </p>
            <p className={styles.zoneReason}>Le programme de ce bac attend de l’eau seule.
              {network?.zones.some(item => item.stationId === station.stationId && item.status === "connected" && item.zoneId !== zone.id)
                && " La cuve est partagée entre plusieurs bacs."}</p>
            {need?.status === "care" && !need.pending && !pending.length && <button type="button" className={styles.actionRow}
              data-primary data-irrigation-manual disabled={locked} onClick={() => openManual("water")}>
              <Droplet size={18} aria-hidden="true" /><strong>Arroser à la main</strong><ChevronRight className={styles.rowChevron} size={18} aria-hidden="true" />
            </button>}
          </> : <p className={styles.zoneReason}>L’état de la cuve a changé. Reviens au bac pour voir son programme.</p>}
        </div>}

        {state && compactOverview && zone && <div className={styles.zoneAtGlance}>
          <div className={styles.zoneCareMain}>
            <div className={styles.cropStatus} data-plan-crop-status={zone.id}>
              <strong className={styles.stageStamp}><Sprout size={15} aria-hidden="true" />{crop ? warehouseCultureStage(crop) : "Stade non renseigné"}</strong>
              <div className={styles.zoneSignals} role="group" aria-label="État du bac">
                <div className={styles.waterSignal} data-status={need?.status}>
                  {need ? <span className={styles.waterGauge} aria-hidden="true"><span style={{ height: `${Math.min(100, Math.max(0, need.waterPercent))}%` }} /></span>
                    : <Droplet size={20} aria-hidden="true" />}
                  <div><span className={styles.signalLabel}>Eau du bac</span><strong className={styles.signalValue}>{need ? irrigationAmount(need.waterPercent) + " %" : "Non mesurée"}</strong>
                    <small>{!waterPlanned && irrigationNeedSummary(need)}</small></div>
                </div>
                <div className={styles.foodSignal} data-status={need?.nutritionStatus}>
                  <FlaskConical size={19} aria-hidden="true" />
                  <div><span className={styles.signalLabel}>Nutrition</span><strong className={styles.signalValue}>{need ? nutritionStatus : "Non renseignée"}</strong></div>
                </div>
              </div>
            </div>
            {waterBlock && <button type="button" className={`${styles.actionRow} ${styles.quietRow}`} data-alert data-plan-water-blocked
              disabled={locked} onClick={event => {
                if (waterBlock.action === "tank-conflict") {
                  openCrop(zone.id, "tank-conflict", event.currentTarget);
                } else if (waterBlock.action === "tank" && station) {
                  setStationTargets(current => ({ ...current, [station.stationId]: [zone.id] }));
                  select({ kind: "station", id: station.stationId });
                } else if (waterBlock.action === "link") {
                  select({ kind: "link", id: zone.id });
                } else {
                  openTool("follow", event.currentTarget, zone.id);
                }
              }}>
              <CircleAlert size={18} aria-hidden="true" />
              <span><strong>Arrosage automatique suspendu</strong>
                <small>{waterBlock.reason} · {waterBlock.action === "tank" ? "Ouvrir la cuve" : waterBlock.action === "tank-conflict" ? "Voir la cuve" : waterBlock.action === "link" ? "Voir la liaison" : "Voir le suivi"}</small></span>
              <ChevronRight className={styles.rowChevron} size={18} aria-hidden="true" />
            </button>}
            {waterReceipt && !waterPlanned && !waterBlock && <button type="button" className={styles.actionRow} disabled={locked} data-plan-water-receipt
              onClick={event => openTool("follow", event.currentTarget, zone.id)}>
              <Check size={18} aria-hidden="true" />
              <span><strong>Dernier arrosage · {irrigationAmount(waterReceipt.waterLitres)} L</strong>
                <small>{waterReceipt.stationId ? "Centrale" : "Manuel"} · <time dateTime={waterReceipt.at}>{irrigationDate(waterReceipt.at)}</time></small></span>
              <ChevronRight className={styles.rowChevron} size={18} aria-hidden="true" />
            </button>}
            {waterPlanned && <button type="button" className={styles.actionRow} data-primary disabled={locked} data-plan-water-scheduled
              onClick={event => openTool("follow", event.currentTarget, zone.id)}>
              <Droplet size={18} aria-hidden="true" /> <span><strong>Arrosage prévu</strong>{link?.nextAt && program?.status === "scheduled" &&
                <small><time dateTime={link.nextAt}>{irrigationDate(link.nextAt)}</time> · heure réelle</small>}</span><ChevronRight className={styles.rowChevron} size={18} aria-hidden="true" />
            </button>}
            {need?.status === "care" && !need.pending && !pending.length && <div className={styles.compactActions}>
              {waterBlock?.action !== "tank" && connected && !link?.powerBlocked && station && station.status !== "unpowered" && station.status !== "broken" && station.recipe !== "nutrition" &&
                <button type="button" className={styles.actionRow} data-primary disabled={locked} onClick={() => {
                  setStationTargets(current => ({ ...current, [station.stationId]: [zone.id] }));
                  select({ kind: "station", id: station.stationId });
                }}><Droplets size={18} aria-hidden="true" /><strong>{station.status === "ready" ? "Arroser via la centrale" : "Voir la cuve"}</strong><ChevronRight className={styles.rowChevron} size={18} aria-hidden="true" /></button>}
              <button type="button" className={styles.actionRow} data-primary={!connected || !station || link?.powerBlocked || station.status === "unpowered" || station.status === "broken" || station.recipe === "nutrition" || undefined}
                data-irrigation-manual disabled={locked} onClick={() => openManual("water")}>
                <Droplet size={18} aria-hidden="true" /><strong>Arroser à la main</strong><ChevronRight className={styles.rowChevron} size={18} aria-hidden="true" /></button>
            </div>}
            {need && scopedZoneId === zone.id && <button type="button" className={`${styles.actionRow} ${styles.quietRow}`}
              data-open-water-plan disabled={locked} onClick={() => { openManual("water"); setPlanWaterOpen(true); }}>
              <Droplet size={18} aria-hidden="true" /><span><strong>{upcomingWater.length ? "Voir les arrosages planifiés" : "Planifier l’arrosage"}</strong>
                {upcomingWater.length > 0 && <small>{upcomingWater.length} à venir</small>}</span>
              <ChevronRight className={styles.rowChevron} size={18} aria-hidden="true" />
            </button>}
            {onInspectCrop && crop ? <button type="button" className={`${styles.actionRow} ${styles.quietRow}`} data-plan-inspect-crop={zone.id} data-sylvain-target="care" data-alert={!!observationCount || undefined}
              disabled={locked} onClick={() => onInspectCrop(zone.id)}>
              <Bug size={18} aria-hidden="true" /><span><strong>Santé</strong>{!!observationCount && <small>{observationCount} signe{observationCount > 1 ? "s" : ""} à examiner</small>}</span>
              <ChevronRight className={styles.rowChevron} size={18} aria-hidden="true" />
            </button> : null}
            {!insideBed && onOpenSoil && zone.optionCodes?.includes(KQ_WOOD_BED_CODE) && <button type="button" className={styles.actionRow}
              data-zone-soil={zone.id} disabled={locked} onClick={() => onOpenSoil(zone.id)}>
              <Layers3 size={18} aria-hidden="true" /><strong>Sol du bac</strong><ChevronRight className={styles.rowChevron} size={18} aria-hidden="true" />
            </button>}

          </div>
          <details className={styles.intrants} data-zone-intrants
            open={expandedIntrantsZone === zone.id}
            onToggle={event => {
              const isOpen = event.currentTarget.open;
              setExpandedIntrantsZone(current => isOpen ? zone.id : current === zone.id ? null : current);
            }}>
            <summary data-sylvain-target={!locked?"inputs":undefined} className={`${styles.actionRow} ${styles.quietRow}`}>
              <FlaskConical size={18} aria-hidden="true"/><strong>Solutions d’irrigation</strong>
              <ChevronRight className={styles.rowChevron} size={18} aria-hidden="true"/>
            </summary>
            {expandedIntrantsZone === zone.id && <div className={styles.intrantBody}>
              {shelfStatus && <p className={styles.notice} role="status">{shelfStatus}</p>}
              {renderZoneProducts(zone.id)}
              <KqContextCourse article={KQ_IRRIGATION_COURSE} sources={KQ_IRRIGATION_SOURCES}
                opening="Arroser, nourrir ou attendre ?" returnLabel="Reprendre les soins du bac"
                cues={[
                  { label: "Eau", value: need ? `${irrigationAmount(need.waterPercent)} % · vise ${irrigationAmount(need.targetPercent)} %` : "Indisponible" },
                  { label: "Arrosage", value: connected ? "Centrale raccordée" : hasStations && link?.status === "invalid" ? "Liaison à vérifier" : network ? "Manuel" : "Non renseigné" },
                  { label: "Nutrition", value: nutritionPlanned || need?.nutritionStatus ? nutritionStatus : "Non renseignée" },
                ]} />
            </div>}
          </details>
        </div>}
        {state && panel === "object" && zone && <>
          {!compact && <>
          {!compact && workspaceMode && <p className={styles.careTargetLabel}><strong>{locationLabel(zone.id)}</strong> · {zone.name !== locationLabel(zone.id) && zone.name !== cropName(zone.id) ? zone.name : "Actions de la zone"}</p>}
          {!compact && !workspaceMode && plan.zones.length > 1 && <label>Culture <select aria-label="Choisir une culture" value={zone.id}
            onChange={event => select({ kind: "zone", id: event.target.value })}>
            {plan.zones.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>}
          <p className={styles.tankStatus}><Droplet size={18} aria-hidden="true" /> <span><strong>{irrigationNeedSummary(need)}</strong> · {connected ? "Raccordée" : "Arrosage manuel"}</span></p>
          {workspaceMode && program?.status === "scheduled" && <p className={styles.careTargetLabel}>
            Prochain passage : {link?.nextAt ? <><time dateTime={link.nextAt}>{irrigationDate(link.nextAt)}</time> (heure réelle)</> : "horaire non fixé"}
          </p>}
          {need?.status === "care" && !need.pending && !pending.length && <div className={styles.actions}>
            {connected && !link?.powerBlocked && station && station.status !== "unpowered" && station.status !== "broken" && station.recipe !== "nutrition" &&
              <button type="button" data-primary disabled={locked} onClick={() => {
                setStationTargets(current => ({ ...current, [station.stationId]: [zone.id] }));
                select({ kind: "station", id: station.stationId });
              }}><Droplets size={17} aria-hidden="true" /> {station.status === "ready" ? "Arroser via la centrale" : "Voir la cuve"}</button>}
            <button type="button" data-primary={(!station || !connected || link?.powerBlocked || station.status === "unpowered" || station.status === "broken" || station.recipe === "nutrition") && need.status === "care" ? true : undefined}
              data-irrigation-manual disabled={locked} onClick={() => openManual("water")}>
              <Droplet size={17} aria-hidden="true" /> Arroser à la main
            </button>
          </div>}
          {compact || workspaceMode ? <div className={styles.actions} role="group" aria-label="Actions sur cette culture">
            {need && <button type="button" disabled={locked || !compact && (!!nutritionNeedReason(need) || pending.some(item => item.kind === "nutrition"))}
              data-care-open-products onClick={() => show("products")}><FlaskConical size={17} aria-hidden="true" /> {compact ? "Ajouter des intrants" : "Choisir un apport"}</button>}
            {onInspectCrop && runs.some(run => run.zoneId === zone.id && run.stageIndex < 5) &&
              <button type="button" disabled={locked} onClick={() => onInspectCrop(zone.id)}>{compact ? "Maladies et ravageurs" : "Examiner la culture"}</button>}
            {compact && !healthShownAbove && !onInspectCrop && <small>Maladies et ravageurs : non disponibles dans cet essai.</small>}
            {onOpenSoil && zone.optionCodes?.includes("SIM-SUBSTRATE-01") &&
              <button type="button" disabled={locked} onClick={() => onOpenSoil(zone.id)}>Mon bac</button>}
            {compact && need?.status === "care" && (!!need.pending || pending.length > 0) &&
              <button type="button" disabled={locked} data-plan-water-scheduled onClick={event => openTool("follow", event.currentTarget, zone.id)}>
                <Droplet size={17} aria-hidden="true" /> Arrosage déjà prévu
              </button>}
            {need && (!compact || pending.length > 0 && need.status !== "care") && <button type="button" disabled={locked} onClick={event => openTool("follow", event.currentTarget, zone.id)}>Voir le suivi</button>}
            {!compact && need && nutritionNeedReason(need) && <p className={styles.zoneReason}>{nutritionNeedReason(need)}</p>}
          </div> : need && <details className={styles.help}>
            <summary>Nutrition</summary>
            {nutritionNeedReason(need) ? <p>{nutritionNeedReason(need)}</p>
              : <button type="button" disabled={locked} data-care-open-products onClick={() => show("products")}><FlaskConical size={17} aria-hidden="true" /> Choisir un produit</button>}
          </details>}
          </>}
          {(compact || hasStations || need || pending.length > 0 || !workspaceMode) && <details className={compact ? `${styles.help} ${styles.bedEquipment}` : styles.help} data-irrigation-zone-settings data-zone-installed={compact || undefined}>
            <summary data-sylvain-target={!locked?"irrigation":undefined}>{compact ? "Matériel et réglages du bac" : hasStations ? "Réglages et raccordement" : "Réglages du bac"}</summary>
            {compact && <KqZoneInstalledEquipment state={plan} zoneId={zone.id} network={network} compact />}
            {hasStations && <button type="button" data-irrigation-equip disabled={locked} onClick={selectForNetwork}><Cable size={17} aria-hidden="true" /> {connected ? "Voir le raccordement" : "Raccorder la culture"}</button>}
            {need?.status === "excess" && <p>Attends que la réserve redescende et vérifie le drainage.</p>}
            {need && <KqWaterTargetEditor key={`${zone.id}:${need.runId}:${need.targetPercent}`} target={need.targetPercent} disabled={locked}
              onSave={targetPercent => void act({ action: "setpoint", zoneId: zone.id, targetPercent, ...irrigationKey() })} />}

            {!!pending.length && !pending.some(mission => mission.kind === "water") && <button type="button" disabled={locked} onClick={() => openManual("water")}>
              <Droplet size={17} aria-hidden="true" /> Arroser
            </button>}
            {!!pending.length && need && adviceFor(need.zoneId).actionable && !pending.some(mission => mission.kind === "nutrition") && <button type="button" disabled={locked} onClick={() => openManual("nutrition")}>
              <FlaskConical size={17} aria-hidden="true" /> Préparer un apport
            </button>}
            {!compact && !workspaceMode && <button type="button" onClick={() => onLocate(zone.id)}><MapPin size={16} aria-hidden="true" /> Repérer sur le plan</button>}
          </details>}
        </>}
        {state && panel === "network" && zone && link && station && <fieldset className={styles.stack} disabled={locked}>
          <div className={styles.linkTitle} data-irrigation-link-status={link.status}><Cable size={18} aria-hidden="true" />
            <strong>{stationLabel(station.stationId)}</strong><span>{networkLabel[link.status]}</span>
          </div>
          {!connected && <>
            <div className={styles.resources}>
              <span>{lineArtwork && <Image src={lineArtwork.src} width={32} height={32} alt="" className={styles.lineArtwork} />}
                {lines(link.requiredLineUnits)} requise{link.requiredLineUnits === 1 ? "" : "s"}</span>
              <span>{lines(link.lineUnits)} posée{link.lineUnits === 1 ? "" : "s"}</span>
              <span>{lines(state.network.lineUnitsAvailable)} en réserve</span>
            </div>
            <div className={styles.actions}>
              {buyQuantity > 0 ? <button type="button" data-primary data-irrigation-buy-lines disabled={(state.network.cashCents ?? cashCents) < linePrice}
                onClick={() => void act({ action: "buy-lines", quantity: buyQuantity, expectedCents: linePrice, expectedLineUnitsOwned: state.network.lineUnitsOwned, ...irrigationKey() })}>
                Acheter {lines(buyQuantity)} · {formatKqCash(linePrice)}
              </button> : shortfall > 0 || revalidate ? <button type="button" data-primary data-irrigation-lay-lines
                onClick={() => void act({ action: "lay-lines", zoneId: zone.id, stationId: station.stationId, ...irrigationKey() })}>
                <Wrench size={17} aria-hidden="true" /> {shortfall > 0 ? `Poser ${lines(shortfall)} · 0 €` : "Revalider la pose · 0 €"}
              </button> : preview ? <>
                <button type="button" data-primary data-irrigation-connect onClick={() => void act({ action: "connect", ...preview, ...irrigationKey() })}><Cable size={17} aria-hidden="true" /> Valider le raccordement</button>
                <button type="button" onClick={() => { setPreview(null); focusPanel(); }}>Annuler l’aperçu</button>
              </> : <button type="button" data-primary data-irrigation-preview onClick={() => { setPreview({ zoneId: zone.id, stationId: station.stationId }); if (!compact) setTool("plan"); focusPanel(); }}><Cable size={17} aria-hidden="true" /> Raccorder</button>}
              {link.lineUnits > 0 && !preview && <button type="button" onClick={() => void act({ action: "release-lines", zoneId: zone.id, stationId: station.stationId, ...irrigationKey() })}>Ranger les lignes</button>}
            </div>
            {buyQuantity > 0 && (state.network.cashCents ?? cashCents) < linePrice && <p className={styles.notice}>Trésorerie insuffisante.</p>}
            {revalidate && link.reason && <p className={styles.notice}>{link.reason}</p>}
          </>}
          {connected && <>
            {program && compact && <p className={styles.notice} role="status">
              {link.programKind === "nutrition" ? "Solution nutritive" : "Eau seule"} · {program.status === "blocked"
                ? `Programme suspendu${program.reason ? ` : ${program.reason}` : ""}`
                : link.nextAt ? <>Prochain passage : <time dateTime={link.nextAt}>{irrigationDate(link.nextAt)}</time></> : "Programme actif"}
            </p>}
            {program?.status === "blocked" && !compact && <p className={styles.notice}>Programme suspendu{station.status !== "empty" && program.reason ? ` · ${program.reason}` : ""}</p>}
            {link.programEnabled ? <button type="button" data-primary data-irrigation-program onClick={() => void act({
              action: "program", stationId: station.stationId, zoneId: zone.id, enabled: false, kind: link.programKind ?? "water", ...irrigationKey(),
            })}><Pause size={17} aria-hidden="true" /> Pause</button>
              : compact && need ? <KqProgramActivation key={`${zone.id}:${station.stationId}`} onActivate={mode => void act({
                action: "program", stationId: station.stationId, zoneId: zone.id, enabled: true, kind: mode, ...irrigationKey(),
              })} />
              : <button type="button" data-primary onClick={() => select({ kind: "station", id: station.stationId })}>
                <Droplet size={17} aria-hidden="true" /> {station.status === "ready" ? "Ouvrir les cycles" : "Ouvrir la cuve"}</button>}
            {!compact && <details className={styles.help}>
              <summary>Programme automatique</summary>
              {link.programEnabled ? <p>{link.programKind === "nutrition" ? "Solution nutritive" : "Eau seule"}{link.nextAt && <> · <time dateTime={link.nextAt}>{irrigationDate(link.nextAt)}</time></>}</p>
                : need ? <div className={styles.stack}>
                  <div role="group" className={styles.actions} aria-label="Type de passage">
                    <button type="button" aria-pressed={programKind === "water"} onClick={() => setProgramKind("water")}>
                      {programKind === "water" && <Check size={16} aria-hidden="true" />}Eau seule
                    </button>
                    <button type="button" aria-pressed={programKind === "nutrition"} onClick={() => setProgramKind("nutrition")}>
                      {programKind === "nutrition" && <Check size={16} aria-hidden="true" />}Solution nutritive
                    </button>
                  </div>
                  <button type="button" data-irrigation-program onClick={() => void act({
                    action: "program", stationId: station.stationId, zoneId: zone.id, enabled: true, kind: programKind, ...irrigationKey(),
                  })}><Play size={16} aria-hidden="true" /> Activer un programme automatique</button>
                </div> : <p>Hors phase de soins</p>}
            </details>}
            <details className={styles.help}><summary>Gérer la liaison</summary>
              <button type="button" onClick={() => void act({ action: "disconnect", zoneId: zone.id, stationId: station.stationId, ...irrigationKey() })}>Déconnecter</button>
            </details>
          </>}
        </fieldset>}
        {state && hasStations && panel === "network" && zone && (!link || !station) && <button type="button" data-primary data-irrigation-equip disabled={locked} onClick={selectForNetwork}>Équiper la zone</button>}
        {state && bedZone && !isRestock && panel !== "station-picker" && <div className={styles.bedActions} role="group" aria-label="Arrosage de ce bac">
          {bedTank && !showingStation && <button type="button" data-bed-water-tank disabled={locked} onClick={() => {
            setStationTargets(current => ({ ...current, [bedTank.stationId]: [bedZone.id] }));
            select({ kind: "station", id: bedTank.stationId });
          }}><Droplets size={16} aria-hidden="true" />Cuve · {irrigationAmount(bedTank.remainingLitres)} L</button>}
          {isManual && <button type="button" data-bed-water-settings data-sylvain-target={!locked ? "irrigation" : undefined} disabled={locked} onClick={closePanel}>Réglages et suivi</button>}
          {target?.section === "products" && panel !== "products" &&
            <button type="button" disabled={locked} onClick={closePanel}>Apports liquides</button>}
          {target?.section === "manual" && !isManual && !compactOverview && <button type="button" disabled={locked} onClick={() => {
            setPicked({ kind: "zone", id: bedZone.id });
            openManual("water");
          }}>Arrosage manuel</button>}
        </div>}
        {state && isManual && !noZones && !manualChoices.length && <p className={styles.zoneReason}>Aucune culture à soigner pour le moment.</p>}
        {state && isManual && !noZones && manualChoices.length > 0 && <>
          {compact && scopedZoneId && kind === "water" && need && <button type="button" className={styles.zoneBack}
            data-toggle-water-plan aria-expanded={planWaterOpen} disabled={locked}
            onClick={() => { setQuote(null); setPlanWaterOpen(value => !value); }}>
            {planWaterOpen ? "Revenir à l’arrosage ponctuel" : upcomingWater.length ? "Voir les passages planifiés" : "Planifier des passages"}
          </button>}
          {planWaterOpen && scopedZoneId && kind === "water" && need ? <KqManualWaterPlan key={need.runId}
            zoneId={scopedZoneId} location={locationLabel(scopedZoneId)} missions={zoneWaterMissions} operators={operators} disabled={locked} onAct={act} />
          : <>
          <fieldset className={styles.stack} disabled={locked}>
            {!insideBed && <legend>Zones {kind === "water" ? "à arroser" : "ciblées"}</legend>}
            {scopedZoneId ? (!insideBed && <strong>{zoneLabel(scopedZoneId)}</strong>) : <IrrigationTargetChoices options={manualChoices} selected={manualTargets} onChange={next => { setZoneIds(next); setQuote(null); }} />}
            {scopedZoneId && kind === "water" && <p className={styles.zoneReason} data-manual-water-status>
              {need ? `${irrigationAmount(need.waterPercent)} % d’eau · ` : ""}{irrigationNeedSummary(need)}
            </p>}
            {kind === "nutrition" && <IrrigationProducts network={state.network} product={product}
              compatible={manualChoices.some(item => !item.reason)} onChange={code => { setProduct(code); setQuote(null); }} onRestock={openRestock} />}
            {operators.length > 1 && <label>Intervenant <select value={actorId} onChange={event => { setActorId(event.target.value); setQuote(null); }}>
              {operators.map(actor => <option key={actor.actorId} value={actor.actorId}>{actor.name}</option>)}
            </select></label>}
            {!quote && <button type="button" data-primary data-care-order-preview disabled={!manualTargets.length || !operators.some(item => item.actorId === actorId)}
              onClick={() => void act({ action: "quote", kind, zoneIds: manualTargets, actorId, productCode: kind === "nutrition" ? product : undefined })}>
              <Droplets size={17} aria-hidden="true" /> {kind === "water" ? "Vérifier l’arrosage" : "Vérifier l’apport"}
            </button>}
          </fieldset>
          {quote && <div id={`${id}-quote`} className={styles.stack} tabIndex={-1} aria-label="Aperçu de l’intervention" data-care-order-quote>
            <div className={styles.recipe}>
              <Droplets size={23} aria-hidden="true" /><div>
                <strong>{irrigationAmount(manualWater ?? 0)} L d’eau</strong>
                {quote.inputDoses > 0 && <small>{nutritionProducts[product]} · {irrigationUses(quote.inputDoses)}</small>}
                <small>Intervenant · {actorId === "player" ? "Toi" : operators.find(item => item.actorId === actorId)?.name ?? "Salarié"}</small>
                {quote.targets.some(item => item.accepted) && <small>Départ possible sous 24 h selon les disponibilités.</small>}
                <small>Durée · ≈ {Math.ceil(quote.durationSeconds / 60)} min réelles · {irrigationAmount(quote.workHours)} h de travail en jeu</small>
              </div>
            </div>
            <ul className={styles.rows}>{quote.targets.map(item => <li key={item.zoneId}>
              <strong>{zoneLabel(item.zoneId)}</strong><span>{item.accepted ? `${irrigationAmount(item.waterLitres)} L` : careReason(item.reason)}</span>
            </li>)}</ul>
            <button type="button" data-primary data-care-order-enqueue disabled={locked || !quote.targets.some(item => item.accepted)}
              onClick={() => void act({ action: "enqueue", kind: quote.kind, zoneIds: manualTargets, actorId,
                productCode: quote.kind === "nutrition" ? product : undefined, expectedQuoteKey: quote.quoteKey, ...irrigationKey() })}>
              {quote.kind === "water" ? "Programmer l’arrosage" : "Programmer l’apport"}
            </button>
          </div>}
          </>}
        </>}
      </section>
    </div>
    {!compact && (tool === "plan" || tool === "stock") && <section className={styles.tools} data-irrigation-tools data-workspace-plan={workspaceMode === "plan" || undefined}>
      <div className={styles.toolHeader}><h3 ref={toolRef} tabIndex={-1}>{tool === "stock" ? "Stock de produits" : workspaceMode === "plan" && hasStations ? "Raccordements" : "Plan des soins"}</h3>
        {workspaceMode !== "plan" && <button type="button" className={styles.toolClose} aria-label="Fermer cet outil" onClick={closeTool}><X size={17} aria-hidden="true" /></button>}</div>
      {workspaceMode === "plan" && <div className={styles.actions}>
        <button type="button" data-primary data-workspace-edit-plan disabled={!canPlace || disabled} onClick={onEditPlan}>Modifier le plan</button>
      </div>}
      {tool === "plan" && hasStations && installed.length > 0 && <div className={styles.installation}>
        <KqIrrigationInstallation plan={plan} state={state} runs={runs} selection={selection} onSelect={next => {
          if (next.kind === "link") select(next);
          else selectScene({ kind: next.kind, id: next.id });
        }} preview={preview} />
      </div>}
    <div className={styles.careDesk} ref={careDesk}>
      {tool === "plan" && workspaceMode !== "plan" && <div ref={roomRef} className={styles.careScene}>
        <KqWarehouseCultureRoom plan={plan} runs={runs} event={roomEvent} careNeeds={needs}
          warehouseEditor={{ ...roomEditor, selectedId: selection?.kind === "zone" ? selection.id : roomEditor.selectedId,
            careScene, contextSelection: null, onInspectLighting: undefined, onInspectAir: undefined, onMoveHandling: undefined,
            onInspectStation: stationId => selectScene({ kind: "station", id: stationId }), security: undefined }}
          onSelect={zoneId => selectScene({ kind: "zone", id: zoneId })} />
        {hoveredName && <span className={styles.targetHint} data-invalid={!!hoveredReason}>{hoveredName}{hoveredReason && ` · ${hoveredReason}`}</span>}
      </div>}
      {tool === "plan" && workspaceMode !== "plan" && state && <button type="button" className={styles.planShelfButton} data-care-plan-shelf aria-expanded={planShelfOpen}
        onClick={() => { if (planShelfOpen) chooseProduct(null); setPlanShelfOpen(!planShelfOpen); }}>{planShelfOpen ? "Masquer l’étagère" : "Afficher l’étagère"}</button>}
      {state && (tool === "stock" || planShelfOpen) && <>
      <KqCareShelf artRef={shelfArt} products={shelfProducts} selectedProductId={pickedProduct} onSelect={chooseProduct} onUnavailable={restockShelfProduct}
        onDragMove={hoverProduct} onDrop={(code, x, y) => prepareProduct(code, targetAt(x, y))} onDragCancel={() => chooseProduct(null)} />
      <p className={styles.shelfStatus} role="status">{shelfStatus || (shelfProduct ? `${shelfProduct.name} · ${shelfProduct.method}. Choisis une cible sur le plan.` :
        state ? "Choisis un produit, puis sélectionne sa cible. Tu peux aussi le glisser sur le plan." : "Lecture du stock…")}</p>
      {shelfProduct && !productTarget && getKqWarehouseInputPack(shelfProduct.id) && <button type="button" className={styles.planShelfButton}
        data-care-restock-selected={shelfProduct.id} disabled={locked || register.busy || register.uncertain}
        onClick={() => restockShelfProduct(shelfProduct.id)}>Réapprovisionner · {shelfProduct.name}</button>}
      {shelfProduct && !productTarget && <label className={styles.shelfTargetPicker}>
        Choisir la cible
        <select value="" onChange={event => {
          const option = event.target.selectedOptions[0];
          const kind = option?.dataset.kind;
          if (kind === "zone" || kind === "station") prepareProduct(shelfProduct.id, { kind, id: option.value });
        }}>
          <option value="">{hasStations ? "Zone ou centrale" : "Zone de culture"}</option>
          {plan.zones.map(item => <option data-kind="zone" key={item.id} value={item.id}>{getKqZoneIdentity(plan, item.id)?.label ?? item.name} · {item.name}</option>)}
          {stations.map(item => <option data-kind="station" key={item.stationId} value={item.stationId}>{stationLabel(item.stationId)}</option>)}
        </select>
      </label>}
      </>}
    </div>
    </section>}
    {state && tool === "follow" && <section className={styles.tools} aria-label="Suivi des interventions">
      <div className={styles.toolHeader}><h3 ref={toolRef} tabIndex={-1}>{followZoneId ? `Suivi · ${cropName(followZoneId)} · ${locationLabel(followZoneId)}` : "Suivi des interventions"}</h3>
        <button type="button" className={styles.toolClose} aria-label={compact ? "Retour à la zone" : "Fermer le suivi"} onClick={closeTool}>{compact ? <ArrowLeft size={17} aria-hidden="true" /> : <X size={17} aria-hidden="true" />}{compact && "Retour"}</button></div>
      {followedMissions.length === 0 && runningCycles.length === 0 && !scheduledPasses.length && !lastFollowResult && <p>Aucune intervention enregistrée{followZoneId ? " pour cette culture" : ""}.</p>}
      {runningCycles.map(item =>
        <div key={item.id} className={styles.followDetail}>
          <strong>{!followZoneId && `${cropName(item.zoneId)} · ${locationLabel(item.zoneId)} · `}Passage de la centrale · {item.status === "running" ? "En intervention" : "Programmé"}</strong>
          <span>{item.status === "running" ? <>Fin prévue : <time dateTime={item.endsAt}>{irrigationDate(item.endsAt)}</time></> :
            <>Début prévu : <time dateTime={item.startsAt}>{irrigationDate(item.startsAt)}</time></>}</span>
        </div>)}
      {scheduledPasses.map(item => <div key={item.zoneId} className={styles.followDetail}>
        <strong>{!followZoneId && `${cropName(item.zoneId)} · ${locationLabel(item.zoneId)} · `}{item.programKind === "nutrition" ? "Apport" : "Arrosage"} par la centrale</strong>
        <span>{item.nextAt ? <>Prochain passage : <time dateTime={item.nextAt}>{irrigationDate(item.nextAt)}</time></> : "Passage programmé, horaire pas encore fixé."}</span>
      </div>)}
      {followedMissions.length > 0 && <div className={styles.stack}>
          <ul className={styles.rows}>{followedMissions.map(mission => <li key={mission.id} data-care-mission-status={mission.status}>
            <div className={styles.followDetail}>
              <strong>{!followZoneId && `${cropName(mission.zoneId)} · ${locationLabel(mission.zoneId)} · `}{mission.kind === "water" ? "Arrosage" : "Apport nutritif"} · {missionLabel[mission.status]}</strong>
              {mission.status === "queued" && !mission.plannedAt && <span>Position dans la file : {queue.findIndex(item => item.id === mission.id) + 1}. Le soin n’a pas encore commencé.</span>}
              {mission.status === "queued" && mission.plannedAt && <span>Prévu le <time dateTime={mission.plannedAt}>{irrigationDate(mission.plannedAt)}</time></span>}
              {mission.status === "queued" && !mission.startsAt && !mission.plannedAt && <span>Horaire non fixé tant que le personnage n’est pas disponible.</span>}
              {mission.status === "queued" && mission.startsAt && <span>Début prévu : <time dateTime={mission.startsAt}>{irrigationDate(mission.startsAt)}</time></span>}
              {mission.status !== "queued" && mission.endsAt && <span>Fin prévue : <time dateTime={mission.endsAt}>{irrigationDate(mission.endsAt)}</time></span>}
              <small>Intervenant : {operators.find(actor => actor.actorId === (mission.actorId ?? "player"))?.name ?? "Non renseigné"}</small>
            </div>
            {mission.status === "queued" && <div className={styles.actions}>
              {!mission.plannedAt && <><button type="button" aria-label="Avancer l’intervention" disabled={locked || queue[0]?.id === mission.id} onClick={() => void act({ action: "reorder", missionId: mission.id, direction: "up", ...irrigationKey() })}><ArrowUp size={17} aria-hidden="true" /></button>
              <button type="button" aria-label="Reculer l’intervention" disabled={locked || queue.at(-1)?.id === mission.id} onClick={() => void act({ action: "reorder", missionId: mission.id, direction: "down", ...irrigationKey() })}><ArrowDown size={17} aria-hidden="true" /></button></>}
              <button type="button" disabled={locked} onClick={() => void act({ action: "cancel", missionId: mission.id, ...irrigationKey() })}>Annuler</button>
            </div>}
          </li>)}</ul>
        </div>}

      {lastFollowResult && <div className={styles.followResult} data-care-follow-result>
        <strong>Dernier résultat</strong>
        <span>{!followZoneId && `${cropName(lastFollowResult.zoneId)} · ${locationLabel(lastFollowResult.zoneId)} · `}{lastFollowResult.label}</span>
        {lastFollowResult.at && <small><time dateTime={lastFollowResult.at}>{irrigationDate(lastFollowResult.at)}</time></small>}
      </div>}
      {(followedHistory.length > 0 || completedMissions.length > 0) && <details className={styles.help} data-irrigation-section="history">
        <summary>Historique</summary>
        <ol className={styles.rows}>
          {[...followedHistory].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).map(item => <li key={item.id}>
            <span><strong>{historyLabel[item.kind]}{item.zoneId && ` · ${zoneLabel(item.zoneId)}`}</strong>
              <small><time dateTime={item.at}>{irrigationDate(item.at)}</time>{item.reason && ` · ${item.reason}`}</small></span>
            {(item.waterLitres > 0 || item.inputDoses > 0) && <span>{irrigationAmount(item.waterLitres)} L{item.inputDoses > 0 && ` · ${irrigationUses(item.inputDoses)}`}</span>}
          </li>)}
          {completedMissions.map(mission =>
            <li key={mission.id} data-care-mission-status={mission.status}><strong>{cropName(mission.zoneId)} · {locationLabel(mission.zoneId)} · {mission.kind === "water" ? "Arrosage" : "Apport"}</strong>
              <span>{missionLabel[mission.status]}{mission.reason && ` · ${careReason(mission.reason)}`}</span></li>)}
        </ol>
      </details>}
    </section>}
  </section>;
}
