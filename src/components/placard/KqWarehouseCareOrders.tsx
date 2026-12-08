"use client";

import { useId, useRef, useState, type RefObject } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, Cable, Droplet, Droplets, FlaskConical, MapPin, Pause, Play, Plus, Wrench, X } from "lucide-react";
import { KQ_BUDDIES } from "@/lib/kanab-quest-game";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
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
import type { KqWarehouseCultureSummary } from "./KqWarehouseCulture";
import { getWarehouseCareShelfProducts, nutritionProducts } from "./KqWarehouseCareStock";
import { hasActiveIrrigationCare, irrigationNeedSummary, nutritionNeedReason } from "@/lib/kq-warehouse-care-presentation";
import { KqWarehouseCareDose } from "./KqWarehouseCareDose";
import { KqWarehouseHealthDose } from "./KqWarehouseHealthDose";
import { KqIrrigationInstallation, type IrrigationSelection } from "./KqIrrigationInstallation";
import { KqWarehouseInputPurchase } from "./KqWarehouseInputCatalog";
import { baseNutrition, irrigationAmount, irrigationDate, irrigationKey, irrigationUses, IrrigationProducts, IrrigationTargetChoices,
  KqWarehouseStationLinks } from "./KqWarehouseStationLinks";
import type { useWarehousePreparations } from "./useWarehousePreparations";
import type { useWarehouseCareOrders } from "./useWarehouseCareOrders";
import styles from "./KqWarehouseCareOrders.module.css";

const missionLabel = { queued: "En attente", travel: "En chemin", working: "En intervention", completed: "Terminée",
  blocked: "Bloquée", cancelled: "Annulée" };
const networkLabel = { manual: "Manuel", incomplete: "Lignes insuffisantes", laid: "Non raccordée", connected: "Raccordée", invalid: "Liaison à vérifier" };
const historyLabel = { prepared: "Cuve préparée", distributed: "Passage effectué", discarded: "Cuve rincée", blocked: "Passage suspendu", migrated: "Raccordement repris" };
const activeMission = (status: KqWarehouseCareMissionStatus) => status === "queued" || status === "travel" || status === "working";
const lines = (count: number) => `${count} ligne${count === 1 ? "" : "s"}`;
const lineArtwork = getKqWarehouseProductArtwork("SIM-WATER-02");
const careReason = (reason: string | null) => reason?.startsWith("Passage bloqué")
  ? "Passage bloqué. Libère une allée dans Aménager, puis enregistre le plan." : reason;

export type WarehouseCareTarget = { zoneId?: string; kind?: KqWarehouseCareKind; key: number; stationId?: string; productCode?: string; section?: "network" | "manual" | "restock" | "object" | "products" };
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
  centralPriceCents: number;
  onLocate: (id: string) => void;
  onInstall: () => void;
  onMove: (stationId: string) => void;
  onInspect: (stationId: string) => void;
  onCreateZone: () => void;
  onHealthChanged: () => void;
};
type Panel = "object" | "products" | "network" | "manual" | "restock" | "zone-picker" | "station-picker";
type Pair = { stationId: string; zoneId: string };

export function KqWarehouseCareOrders({
  plan, runs, roomEditor, roomRef, roomEvent, orders, register, target, cashCents, disabled, canPlace, centralPriceCents, onLocate, onInstall, onMove, onInspect, onCreateZone, onHealthChanged,
}: Props) {
  const id = useId();
  const hubRef = useRef<HTMLHeadingElement>(null);
  const toolRef = useRef<HTMLHeadingElement>(null);
  const actionOrigin = useRef<HTMLElement | null>(null);
  const careDesk = useRef<HTMLDivElement>(null);
  const shelfArt = useRef<KqCareShelfArt>(null);
  const targetResolver = useRef<{ at: (x: number, y: number) => KqCareSceneTarget | null }>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { state, busy, error, retry, request } = orders;
  const [picked, setPicked] = useState<IrrigationSelection | null>(null);
  const [panel, setPanel] = useState<Panel>("object");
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
  const [lastTarget, setLastTarget] = useState<WarehouseCareTarget | null>(null);
  const [pickedProduct, setPickedProduct] = useState<string | null>(null);
  const [hoveredTarget, setHoveredTarget] = useState<KqCareSceneTarget | null>(null);
  const [productTarget, setProductTarget] = useState<KqCareSceneTarget | null>(null);
  const [shelfStatus, setShelfStatus] = useState("");
  const locked = disabled || busy || !!retry;
  const network = state?.network;
  const stations = network?.stations ?? [];
  const needs = state?.needs ?? [];
  const operators = state?.operators ?? [{ actorId: "player", name: "Toi" }];
  const active = state?.missions.filter(mission => activeMission(mission.status)) ?? [];
  const queue = active.filter(mission => mission.status === "queued");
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
  const shortfall = link ? Math.max(0, link.requiredLineUnits - link.lineUnits) : 0;
  const buyQuantity = Math.max(0, shortfall - (network?.lineUnitsAvailable ?? 0));
  const linePrice = buyQuantity * (network?.linePriceCents ?? 0);
  const connected = link?.status === "connected";
  const revalidate = link?.status === "invalid";
  const contextualTitle = zone ? cropName(zone.id) : station ? stationLabel(station.stationId) : "Centrale";
  const shelfProducts = state ? getWarehouseCareShelfProducts(state, register.state) : [];
  const shelfProduct = shelfProducts.find(item => item.id === pickedProduct);

  function focusProduct(code: string | null) {
    if (!code) return;
    requestAnimationFrame(() => {
      const selector = CSS.escape(code);
      const target = panel === "products"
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
      if (!stations.some(item => item.stationId === destination.id)) return "Installe une centrale et raccorde au moins une zone.";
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
      setShelfStatus("Produit remis sur l’étagère. Dépose-le sur une zone ou une centrale compatible.");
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
    if (panel === "products") {
      setContextOpen(false);
      setNotice({ message: `Intervention engagée · ${cropName(zoneId)} · ${locationLabel(zoneId)}` });
      returnToHub();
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
    } else if (signal?.nutritionStatus === "due" || signal?.status === "care" || signal?.status === "excess") {
      statuses[crop.id] = { label: signal.status === "excess" ? "Drainage à vérifier" : signal.nutritionStatus === "due" ? "Apport à prévoir" : "À arroser", tone: "need" };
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

  if (target !== lastTarget) {
    setLastTarget(target);
    if (target) {
      setContextOpen(true);
      setTool(null);
      setPicked(target.zoneId ? { kind: "zone", id: target.zoneId } : target.stationId || target.section === "network" ? { kind: "station", id: target.stationId ?? stations[0]?.stationId ?? "" } : null);
      setPanel(target.section === "network" ? target.zoneId ? "network" : "object" : target.section ?? "manual");
      setPairedStation(target.stationId ?? null);
      setZoneIds(target.zoneId ? [target.zoneId] : []);
      setKind(target.kind ?? "water");
      setRestockCode(target.productCode && getKqWarehouseInputPack(target.productCode) ? target.productCode : baseNutrition);
      setRestockReturn("object");
      setPreview(null);
      setQuote(null);
      chooseProduct(null);
    }
  }

  function focusPanel() {
    requestAnimationFrame(() => {
      titleRef.current?.scrollIntoView({ block: "nearest" });
      titleRef.current?.focus({ preventScroll: true });
    });
  }

  function show(next: Panel) {
    setContextOpen(true);
    setPanel(next);

    setPreview(null);
    setNotice(null);
    focusPanel();
  }

  function closeTool() {
    setTool(null);
    setFollowZoneId(null);
    setPreview(null);
    chooseProduct(null);
    returnToHub();
  }

  function select(next: NonNullable<IrrigationSelection>) {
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
    } else {
      setPicked({ kind: "station", id: "" });
      show("object");
    }
  }

  function returnToHub() {
    requestAnimationFrame(() => {
      const origin = actionOrigin.current;
      (origin?.isConnected && origin.getClientRects().length ? origin : hubRef.current)?.focus();
    });
  }

  function closePanel() {
    setPanel("object");
    setPreview(null);
    setQuote(null);
    setContextOpen(false);
    returnToHub();
  }

  function openCrop(zoneId: string, next: Panel, origin: HTMLElement) {
    actionOrigin.current = origin;
    setTool(null);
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
      requestAnimationFrame(() => toolRef.current?.focus());
    }
  }

  function openManual(nextKind: KqWarehouseCareKind, tour = false) {
    if (selection) setPicked(selection);
    setKind(nextKind);
    setZoneIds(tour ? needs.filter(item => !hasActiveIrrigationCare(item) && item.status !== "excess" && (nextKind === "water" ? item.status === "care" : item.nutritionStatus === "due")).map(item => item.zoneId)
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
    } else if (command.action === "enqueue") {
      setQuote(null);
      setPanel("object");
      setContextOpen(false);
      setNotice({ message: "Intervention programmée." });
      returnToHub();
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
    } else if (command.action === "lay-lines") {
      setNotice({ message: "Lignes posées.", screenReaderOnly: true });
      focusPanel();
    } else if (command.action === "buy-lines") {
      setNotice({ message: `${lines(command.quantity)} en réserve.`, screenReaderOnly: true });
      focusPanel();
    } else if (command.action === "cancel") {
      setNotice({ message: "Intervention annulée." });
      if (tool === "follow") requestAnimationFrame(() => toolRef.current?.focus());
      else focusPanel();
    } else if (command.action === "fill") {
      setStationTargets(current => ({ ...current, [command.stationId]: [...command.zoneIds] }));
      setNotice({ message: command.kind === "water" ? "Cuve remplie. Tu peux arroser." : "Apport prêt à distribuer." });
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

  const manualChoices = needs.map(item => ({
    id: item.zoneId,
    label: zoneLabel(item.zoneId),
    detail: kind === "water" ? irrigationNeedSummary(item) : "Apport à prévoir",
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
    const nutrition = !engaged && !nutritionNeedReason(signal);
    const attention = !engaged && (water || nutrition || signal.status === "excess");
    return [{ crop, engaged, working: mission?.status === "working" || cycle?.status === "running" || signal.pending === "working",
      water, nutrition, attention, waterLabel: irrigationNeedSummary(signal),
      nutritionLabel: signal.nutritionStatus === "due" ? "Apport à prévoir" : signal.nutritionStatus === "recent" ? "Apport récent" : "Pas d’apport prévu" }];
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
    return <li key={crop.id} className={styles.careRow} data-care-hub-zone={crop.id} data-care-hub-state={row.engaged ? "scheduled" : row.attention ? "attention" : "clear"}>
      <div>
        <strong>{cropName(crop.id)}</strong>
        <small>{locationLabel(crop.id)} · {row.engaged ? row.working ? "En intervention" : "Intervention programmée" : `${row.waterLabel} · ${row.nutritionLabel}`}</small>
      </div>
      <button type="button" disabled={locked} data-primary={row.water || row.nutrition || undefined}
        onClick={event => {
          if (follow) {
            openTool("follow", event.currentTarget, crop.id);
          } else openCrop(crop.id, row.nutrition && !row.water ? "products" : "object", event.currentTarget);
        }}>{follow ? "Voir le suivi" : row.water ? "Voir l’arrosage" : row.nutrition ? "Choisir un apport" : "Voir la culture"}</button>
    </li>;
  }
  const otherCultures = showingStation ? plan.zones.filter(item => needs.some(signal => signal.zoneId === item.id)
    && !network?.zones.some(link => link.zoneId === item.id && link.stationId === station.stationId && link.status === "connected")) : [];
  const panelTitle = panel === "products" ? `Préparer un apport · ${contextualTitle}` : isRestock ? getKqWarehouseInputPack(restockCode)?.name ?? "Réapprovisionner"
    : isManual ? kind === "water" ? "Arrosage manuel" : "Préparer un apport"
      : panel === "station-picker" ? "Choisir une centrale" : panel === "zone-picker" ? "Choisir une zone"
        : noZones ? "Zones de culture" : contextualTitle;

  function restockShelfProduct(code: string) {
    chooseProduct(null);
    setRestockCode(code);
    setRestockReturn(panel === "products" ? "products" : "object");
    show("restock");
  }

  return <section className={styles.dashboard} data-irrigation-dashboard data-warehouse-care-orders aria-labelledby={`${id}-heading`} onKeyDown={event => {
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
    <h3 id={`${id}-heading`} className={styles.hubHeading} ref={hubRef} tabIndex={-1}>Soins des cultures</h3>
    {state && <section aria-label="Priorités de soin" className={styles.careHub} data-care-hub>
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
      <nav className={styles.hubTools} aria-label="Outils du pilotage">
        <button type="button" data-care-hub-tool="plan" aria-expanded={tool === "plan"} onClick={event => openTool("plan", event.currentTarget)}>Plan 3D</button>
        <button type="button" data-care-hub-tool="stock" aria-expanded={tool === "stock"} onClick={event => openTool("stock", event.currentTarget)}>Stock</button>
        <button type="button" data-care-hub-tool="follow" aria-expanded={tool === "follow"} onClick={event => openTool("follow", event.currentTarget)}>Suivi</button>
      </nav>
      {notice && !contextOpen && <p className={styles.hubNotice} role="status">{notice.message}</p>}
      {!noZones && !careRows.length && <button type="button" onClick={event => { actionOrigin.current = event.currentTarget; show("object"); }}>Voir l’installation</button>}
    </section>}
    {productTarget && shelfProduct && (shelfProduct.recipe
      ? <KqWarehouseCareDose product={shelfProduct} artRef={shelfArt} target={productTarget} plan={plan} runs={runs} orders={orders} disabled={disabled}
          onClose={closeProduct} onSuccess={finishProduct} onRestock={restockShelfProduct} />
      : <KqWarehouseHealthDose product={shelfProduct} artRef={shelfArt} target={productTarget} plan={plan} runs={runs} disabled={disabled}
          onClose={closeProduct} onSuccess={finishProduct} onRestock={restockShelfProduct} />)}
    <div className={styles.layout} hidden={!contextOpen && !!state && !noZones && !error}>
      <section className={styles.palette} data-irrigation-section={isRestock ? "restock" : isManual ? "manual" : isNetwork ? "network" : "zone"}
        aria-labelledby={`${id}-context`} onKeyDown={event => {
          if (event.key === "Escape" && contextOpen && !error && !retry) {
            event.preventDefault();
            event.stopPropagation();
            closePanel();
          }
        }}>
        <header className={styles.paletteHeader}>
          <div><h3 id={`${id}-context`} ref={titleRef} tabIndex={-1} data-care-context-heading>{panelTitle}</h3>
            {zone && contextualTitle !== locationLabel(zone.id) && <small>{locationLabel(zone.id)}</small>}</div>
          {contextOpen && !error && !retry && <button type="button" className={styles.close} aria-label="Revenir aux cultures à suivre" onClick={closePanel}><X size={17} aria-hidden="true" /></button>}
        </header>
        {error && <div className={styles.notice} role="alert">{error} <button type="button" disabled={busy} onClick={() => void recover()}>
          {retry ? "Vérifier le même ordre" : "Actualiser"}</button></div>}
        <div className={notice?.screenReaderOnly ? styles.srOnly : styles.feedback} role="status" aria-atomic="true">{notice?.message}</div>
        {!state && !error && <p role="status">Lecture de l’installation…</p>}
        {state && noZones && <button type="button" data-primary data-irrigation-create-zone disabled={locked || !canPlace} onClick={onCreateZone}>
          <Plus size={18} aria-hidden="true" /> Créer une zone
        </button>}
        {state && !noZones && isRestock && <>
          <KqWarehouseInputPurchase register={register} code={restockCode} key={restockCode} />
          <button type="button" onClick={() => show(restockReturn)}>Revenir à la préparation</button>
        </>}
        {state && !noZones && showingStation && <div hidden={panel !== "object"}>
          <KqWarehouseStationLinks key={`${station.stationId}-${stationRevision}`} station={station} network={state.network} zones={plan.zones} needs={needs}
            targets={stationTargets[station.stationId]}
            onTargets={targetIds => setStationTargets(current => ({ ...current, [station.stationId]: targetIds }))}
            locked={locked} canPlace={canPlace} cashCents={cashCents} register={register}
            onKeepStation={() => setPicked({ kind: "station", id: station.stationId })}
            onAct={act} onMove={onMove} onInspect={onInspect} onRestock={openRestock} onPickZone={() => show("zone-picker")}
            onManualWater={() => openManual("water", true)} onManualNutrition={() => openManual("nutrition", true)} />
        </div>}
        {state && panel === "object" && otherCultures.length > 0 && <details className={styles.help} data-irrigation-other-crops>
          <summary>Autres cultures · {otherCultures.length}</summary>
          <div className={styles.actions}>
            {otherCultures.map(item => <button key={item.id} type="button" onClick={() => select({ kind: "zone", id: item.id })}>
              {item.name} · {irrigationNeedSummary(needs.find(signal => signal.zoneId === item.id))}
            </button>)}
          </div>
        </details>}
        {state && !noZones && panel === "object" && selection?.kind === "station" && !station && <>
          <p>Matériel neuf · {formatKqCash(centralPriceCents)}</p>
          <button type="button" data-primary data-irrigation-install disabled={locked || !canPlace} onClick={onInstall}><Plus size={17} aria-hidden="true" /> Installer une centrale</button>
        </>}
        {state && !noZones && panel === "zone-picker" && <div className={styles.actions} role="group" aria-label="Zones à équiper">
          {plan.zones.map(item => <button type="button" key={item.id} onClick={() => select({ kind: "zone", id: item.id })}>{item.name}</button>)}
        </div>}
        {state && !noZones && panel === "station-picker" && <div className={styles.actions} role="group" aria-label="Centrales disponibles">
          {stations.map(item => <button type="button" key={item.stationId} onClick={() => select({ kind: "station", id: item.stationId })}>{stationLabel(item.stationId)}</button>)}
        </div>}
        {state && panel === "products" && zone && <>
          {shelfStatus && <p className={styles.notice} role="status">{shelfStatus}</p>}
          {nutritionNeedReason(need) ? <p className={styles.notice}>{nutritionNeedReason(need)}</p> : <>
            <p>Choisis un produit. Tu verras le mode d’application, les doses et le coût avant de confirmer.</p>
            <div className={styles.products} role="group" aria-label="Produits pour cette culture">
              {shelfProducts.filter(article => article.recipe).map(article => {
                const code = article.recipe!;
                const preparedHere = !!connected && station?.status === "ready" && station.productCode === code;
                return <button type="button" key={code} disabled={locked} data-care-zone-product={code}
                  onClick={() => article.quantity > 0 || preparedHere
                    ? prepareProduct(code, { kind: "zone", id: zone.id }) : restockShelfProduct(code)}>
                  <span>{article.name}<small>{connected ? "En cuve ou au pied" : "Au pied"} · {article.quantity > 0
                    ? article.stockLabel : preparedHere ? "Solution dans la centrale raccordée" : "Réapprovisionner"}</small></span>
                </button>;
              })}
            </div>
          </>}
        </>}
        {state && panel === "object" && zone && <>
          {plan.zones.length > 1 && <label>Culture <select aria-label="Choisir une culture" value={zone.id}
            onChange={event => select({ kind: "zone", id: event.target.value })}>
            {plan.zones.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>}
          <p className={styles.tankStatus}><Droplet size={18} aria-hidden="true" /> <span><strong>{irrigationNeedSummary(need)}</strong> · {connected ? "Raccordée" : "Arrosage manuel"}</span></p>
          {need?.status === "care" && !need.pending && !pending.length && <div className={styles.actions}>
            {connected && station && station.status !== "unpowered" && station.recipe !== "nutrition" &&
              <button type="button" data-primary disabled={locked} onClick={() => {
                setStationTargets(current => ({ ...current, [station.stationId]: [zone.id] }));
                select({ kind: "station", id: station.stationId });
              }}><Droplets size={17} aria-hidden="true" /> {station.status === "ready" ? "Arroser via la centrale" : "Voir la cuve"}</button>}
            <button type="button" data-primary={(!station || !connected || station.status === "unpowered" || station.recipe === "nutrition") && need.status === "care" ? true : undefined}
              data-irrigation-manual disabled={locked} onClick={() => openManual("water")}>
              <Droplet size={17} aria-hidden="true" /> Arroser à la main
            </button>
          </div>}
          {need && <details className={styles.help}>
            <summary>Nutrition</summary>
            {nutritionNeedReason(need) ? <p>{nutritionNeedReason(need)}</p>
              : <button type="button" disabled={locked} data-care-open-products onClick={() => show("products")}><FlaskConical size={17} aria-hidden="true" /> Choisir un produit</button>}
          </details>}
          <details className={styles.help} data-irrigation-zone-settings>
            <summary>Réglages et raccordement</summary>
            <button type="button" data-irrigation-equip disabled={locked} onClick={selectForNetwork}><Cable size={17} aria-hidden="true" /> {connected ? "Voir le raccordement" : stations.length ? "Raccorder la culture" : "Installer une centrale"}</button>
            {need?.status === "excess" && <p>Attends que la réserve redescende et vérifie le drainage.</p>}
            {need && <label>Objectif au passage <select value={need.targetPercent} disabled={locked} data-care-setpoint={zone.id} onChange={event => void act({
              action: "setpoint", zoneId: zone.id, targetPercent: Number(event.target.value), ...irrigationKey(),
            })}>
              {Array.from({ length: KQ_WAREHOUSE_CARE_SETPOINT.max - KQ_WAREHOUSE_CARE_SETPOINT.min + 1 }, (_, index) => KQ_WAREHOUSE_CARE_SETPOINT.min + index)
                .map(value => <option key={value} value={value}>{value} %</option>)}
            </select></label>}
            {!!pending.length && !pending.some(mission => mission.kind === "water") && <button type="button" disabled={locked} onClick={() => openManual("water")}>
              <Droplet size={17} aria-hidden="true" /> Arroser
            </button>}
            {!!pending.length && need?.nutritionStatus === "due" && !pending.some(mission => mission.kind === "nutrition") && <button type="button" disabled={locked} onClick={() => openManual("nutrition")}>
              <FlaskConical size={17} aria-hidden="true" /> Préparer un apport
            </button>}
            <button type="button" onClick={() => onLocate(zone.id)}><MapPin size={16} aria-hidden="true" /> Localiser en 3D</button>
          </details>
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
              </> : <button type="button" data-primary data-irrigation-preview onClick={() => { setPreview({ zoneId: zone.id, stationId: station.stationId }); setTool("plan"); focusPanel(); }}><Cable size={17} aria-hidden="true" /> Raccorder</button>}
              {link.lineUnits > 0 && !preview && <button type="button" onClick={() => void act({ action: "release-lines", zoneId: zone.id, stationId: station.stationId, ...irrigationKey() })}>Ranger les lignes</button>}
            </div>
            {buyQuantity > 0 && (state.network.cashCents ?? cashCents) < linePrice && <p className={styles.notice}>Trésorerie insuffisante.</p>}
            {revalidate && link.reason && <p className={styles.notice}>{link.reason}</p>}
          </>}
          {connected && <>
            {program?.status === "blocked" && <p className={styles.notice}>Programme suspendu{station.status !== "empty" && program.reason ? ` · ${program.reason}` : ""}</p>}
            {link.programEnabled ? <button type="button" data-primary data-irrigation-program onClick={() => void act({
              action: "program", stationId: station.stationId, zoneId: zone.id, enabled: false, kind: link.programKind ?? "water", ...irrigationKey(),
            })}><Pause size={17} aria-hidden="true" /> Pause</button>
              : <button type="button" data-primary onClick={() => select({ kind: "station", id: station.stationId })}>
                <Droplet size={17} aria-hidden="true" /> {station.status === "ready" ? "Ouvrir les cycles" : "Ouvrir la cuve"}</button>}
            <details className={styles.help}>
              <summary>Programme automatique</summary>
              {link.programEnabled ? <p>{link.programKind === "nutrition" ? "Solution nutritive" : "Eau seule"}{link.nextAt && <> · <time dateTime={link.nextAt}>{irrigationDate(link.nextAt)}</time></>}</p>
                : need ? <div className={styles.stack}>
                  <label>Préparation <select value={programKind} onChange={event => setProgramKind(event.target.value === "nutrition" ? "nutrition" : "water")}>
                    <option value="water">Eau seule</option><option value="nutrition">Solution nutritive</option>
                  </select></label>
                  <button type="button" data-irrigation-program onClick={() => void act({
                    action: "program", stationId: station.stationId, zoneId: zone.id, enabled: true, kind: programKind, ...irrigationKey(),
                  })}><Play size={16} aria-hidden="true" /> Activer un programme automatique</button>
                </div> : <p>Hors phase de soins</p>}
            </details>
            <details className={styles.help}><summary>Gérer la liaison</summary>
              <button type="button" onClick={() => void act({ action: "disconnect", zoneId: zone.id, stationId: station.stationId, ...irrigationKey() })}>Déconnecter</button>
            </details>
          </>}
        </fieldset>}
        {state && panel === "network" && zone && (!link || !station) && <button type="button" data-primary data-irrigation-equip disabled={locked} onClick={selectForNetwork}>Équiper la zone</button>}
        {state && isManual && !noZones && <>
          <fieldset className={styles.stack} disabled={locked}>
            <legend>Zones {kind === "water" ? "à arroser" : "ciblées"}</legend>
            <IrrigationTargetChoices options={manualChoices} selected={manualTargets} onChange={next => { setZoneIds(next); setQuote(null); }} />
            {kind === "nutrition" && <IrrigationProducts network={state.network} product={product}
              compatible={manualChoices.some(item => !item.reason)} onChange={code => { setProduct(code); setQuote(null); }} onRestock={openRestock} />}
            {operators.length > 1 && <label>Intervenant <select value={actorId} onChange={event => { setActorId(event.target.value); setQuote(null); }}>
              {operators.map(actor => <option key={actor.actorId} value={actor.actorId}>{actor.name}</option>)}
            </select></label>}
            {!quote && <button type="button" data-primary data-care-order-preview disabled={!manualTargets.length || !operators.some(item => item.actorId === actorId)}
              onClick={() => void act({ action: "quote", kind, zoneIds: manualTargets, actorId, productCode: kind === "nutrition" ? product : undefined })}>
              <Droplets size={17} aria-hidden="true" /> Voir {kind === "water" ? "l’arrosage" : "la préparation"}
            </button>}
          </fieldset>
          {quote && <div id={`${id}-quote`} className={styles.stack} tabIndex={-1} aria-label="Aperçu de l’intervention" data-care-order-quote>
            <div className={styles.recipe}>
              <Droplets size={23} aria-hidden="true" /><div>
                <strong>{irrigationAmount(manualWater ?? 0)} L d’eau</strong>
                {quote.inputDoses > 0 && <small>{nutritionProducts[product]} · {irrigationUses(quote.inputDoses)}</small>}
                <small>{irrigationAmount(quote.workHours)} h de travail en jeu · ≈ {Math.ceil(quote.durationSeconds / 60)} min réelles</small>
              </div>
            </div>
            <ul className={styles.rows}>{quote.targets.map(item => <li key={item.zoneId}>
              <strong>{zoneLabel(item.zoneId)}</strong><span>{item.accepted ? `${irrigationAmount(item.waterLitres)} L` : careReason(item.reason)}</span>
            </li>)}</ul>
            <button type="button" data-primary data-care-order-enqueue disabled={locked || !quote.targets.some(item => item.accepted)}
              onClick={() => void act({ action: "enqueue", kind: quote.kind, zoneIds: manualTargets, actorId,
                productCode: quote.kind === "nutrition" ? product : undefined, expectedQuoteKey: quote.quoteKey, ...irrigationKey() })}>
              {actorId === "player" ? "Envoyer mon personnage" : `Affecter ${operators.find(item => item.actorId === actorId)?.name ?? "le salarié"}`}
            </button>
            <details className={styles.help}><summary>Délai de départ</summary><p>Chaque visite peut commencer dans les 24 heures suivant la demande, selon les disponibilités de l’opérateur.</p></details>
          </div>}
        </>}
      </section>
    </div>
    {(tool === "plan" || tool === "stock") && <section className={styles.tools} data-irrigation-tools>
      <div className={styles.toolHeader}><h3 ref={toolRef} tabIndex={-1}>{tool === "stock" ? "Stock de produits" : "Plan 3D"}</h3>
        <button type="button" className={styles.toolClose} aria-label="Fermer cet outil" onClick={closeTool}><X size={17} aria-hidden="true" /></button></div>
      {tool === "plan" && <div className={styles.installation}>
        <KqIrrigationInstallation plan={plan} state={state} runs={runs} selection={selection} onSelect={next => {
          if (next.kind === "link") select(next);
          else selectScene({ kind: next.kind, id: next.id });
        }} preview={preview} />
      </div>}
    <div className={styles.careDesk} ref={careDesk}>
      {tool === "plan" && <div ref={roomRef} className={styles.careScene}>
        <KqWarehouseCultureRoom plan={plan} runs={runs} event={roomEvent} careNeeds={needs}
          warehouseEditor={{ ...roomEditor, selectedId: selection?.kind === "zone" ? selection.id : roomEditor.selectedId,
            careScene, contextSelection: null, onInspectLighting: undefined, onInspectAir: undefined, onMoveHandling: undefined,
            onInspectStation: stationId => selectScene({ kind: "station", id: stationId }), security: undefined }}
          onSelect={zoneId => selectScene({ kind: "zone", id: zoneId })} />
        {hoveredName && <span className={styles.targetHint} data-invalid={!!hoveredReason}>{hoveredName}{hoveredReason && ` · ${hoveredReason}`}</span>}
      </div>}
      {tool === "plan" && state && <button type="button" className={styles.planShelfButton} data-care-plan-shelf aria-expanded={planShelfOpen}
        onClick={() => { if (planShelfOpen) chooseProduct(null); setPlanShelfOpen(!planShelfOpen); }}>{planShelfOpen ? "Masquer l’étagère" : "Afficher l’étagère"}</button>}
      {state && (tool === "stock" || planShelfOpen) && <>
      <KqCareShelf artRef={shelfArt} products={shelfProducts} selectedProductId={pickedProduct} onSelect={chooseProduct} onUnavailable={restockShelfProduct}
        onDragMove={hoverProduct} onDrop={(code, x, y) => prepareProduct(code, targetAt(x, y))} onDragCancel={() => chooseProduct(null)} />
      <p className={styles.shelfStatus} role="status">{shelfStatus || (shelfProduct ? `${shelfProduct.name} · ${shelfProduct.method}. Choisis une cible sur le plan.` :
        state ? "Choisis un produit, puis sélectionne sa cible. Tu peux aussi le glisser sur le plan." : "Lecture du stock…")}</p>
      {shelfProduct && !productTarget && <label className={styles.shelfTargetPicker}>
        Choisir la cible
        <select value="" onChange={event => {
          const option = event.target.selectedOptions[0];
          const kind = option?.dataset.kind;
          if (kind === "zone" || kind === "station") prepareProduct(shelfProduct.id, { kind, id: option.value });
        }}>
          <option value="">Zone ou centrale</option>
          {plan.zones.map(item => <option data-kind="zone" key={item.id} value={item.id}>{getKqZoneIdentity(plan, item.id)?.label ?? item.name} · {item.name}</option>)}
          {stations.map(item => <option data-kind="station" key={item.stationId} value={item.stationId}>{stationLabel(item.stationId)}</option>)}
        </select>
      </label>}
      </>}
    </div>
    </section>}
    {state && tool === "follow" && <section className={styles.tools} aria-label="Suivi des interventions">
      <div className={styles.toolHeader}><h3 ref={toolRef} tabIndex={-1}>{followZoneId ? `Suivi · ${cropName(followZoneId)} · ${locationLabel(followZoneId)}` : "Suivi des interventions"}</h3>
        <button type="button" className={styles.toolClose} aria-label="Fermer le suivi" onClick={closeTool}><X size={17} aria-hidden="true" /></button></div>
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
              {mission.status === "queued" && <span>Position dans la file : {queue.findIndex(item => item.id === mission.id) + 1}. Le soin n’a pas encore commencé.</span>}
              {mission.status === "queued" && !mission.startsAt && <span>Horaire non fixé tant que le personnage n’est pas disponible.</span>}
              {mission.status === "queued" && mission.startsAt && <span>Début prévu : <time dateTime={mission.startsAt}>{irrigationDate(mission.startsAt)}</time></span>}
              {mission.status !== "queued" && mission.endsAt && <span>Fin prévue : <time dateTime={mission.endsAt}>{irrigationDate(mission.endsAt)}</time></span>}
              <small>Intervenant : {operators.find(actor => actor.actorId === (mission.actorId ?? "player"))?.name ?? "Non renseigné"}</small>
            </div>
            {mission.status === "queued" && <div className={styles.actions}>
              <button type="button" aria-label="Avancer l’intervention" disabled={locked || queue[0]?.id === mission.id} onClick={() => void act({ action: "reorder", missionId: mission.id, direction: "up", ...irrigationKey() })}><ArrowUp size={17} aria-hidden="true" /></button>
              <button type="button" aria-label="Reculer l’intervention" disabled={locked || queue.at(-1)?.id === mission.id} onClick={() => void act({ action: "reorder", missionId: mission.id, direction: "down", ...irrigationKey() })}><ArrowDown size={17} aria-hidden="true" /></button>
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
