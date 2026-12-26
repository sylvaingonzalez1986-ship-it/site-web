"use client";
import { lazy, Suspense, useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowRight, ArrowUpRight, BrushCleaning, Camera, Check, Ellipsis, RotateCcw, RotateCw, Sprout, ChevronDown, Clock3, Droplets, Focus, Minus, Pause, Play, Plus, Siren } from "lucide-react";
import type { KqCareSector } from "@/lib/kanab-quest-care-spatial";
import type { ChanvrierAvatarProfile } from "@/lib/arena-chanvrier";
import type { KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import { getBuddieArtwork } from "@/lib/buddie-artwork";
import { getKqZonePalette } from "@/lib/kanab-quest-zone-identity";
import { getKqWarehouseSpatialLayout } from "@/lib/kanab-quest-warehouse-spatial";
import { KQ_WAREHOUSE_HANDLING, type KqWarehouseHandlingPlacement } from "@/lib/kanab-quest-warehouse-handling";
import { getGrowRoomApplianceSize } from "./KqGrowRoomApplianceSize";
import { getKqRoomEquipmentOffer } from "@/lib/kq-warehouse-room-equipment";
import { getKqWarehouseProductArtwork } from "@/lib/kanab-quest-warehouse-product-artwork";
import { getKqWarehouseDevice, getKqWarehouseDeviceQualityBonus } from "@/lib/kanab-quest-warehouse-catalog";
import { getKqWarehouseAirCoverage, getKqWarehouseAirMounts, getKqWarehouseAirReach } from "@/lib/kanab-quest-warehouse-air";
import { getKqWarehouseStationCoverage, getKqWarehouseStationEntrance, getKqWarehouseStationReach, KQ_WAREHOUSE_STATIONS } from "@/lib/kanab-quest-warehouse-stations";
import { KQ_ENTRANCE_AIRLOCK_PREVENTION_PERCENT } from "@/lib/kanab-quest-warehouse-preparations";
import { getKqWarehouseSecurityCoverage, KQ_WAREHOUSE_CAMERA_BEARINGS } from "@/lib/kanab-quest-warehouse-security";
import { isGrowRoomInspectionZone, roomSectorKey, type KqAffectedPlant, type KqGrowRoomEvent, type KqGrowRoomZone, type KqPbiTargeting } from "./KqGrowRoomModel";
import { KqGrowRoomCareOverlay } from "./KqGrowRoomCareOverlay";
import type { WorldInput, WorldPose, createRoomRenderer } from "./KqGrowRoomRenderer";
import { OVERVIEW, cameraScale, clampCamera, projectedFootprint, projectRoomPoint, unprojectFloor, type GrowCamera } from "./KqGrowRoomProjection";
import styles from "./KqGrowRoom.module.css";
import { getGrowRoomShellRegistration } from "./KqGrowRoomShellRegistration";
import { airAnchor, RoomAirFlow, RoomAirModel, RoomStationModel, stationAnchor } from "./KqGrowRoomEquipmentOverlay";
import { RoomIrrigationNetwork } from "./KqGrowRoomIrrigationOverlay";
import { findLightingAt, getRoomLightingRows, projectLightingHit, RoomLightingOverlay, type LightingZone } from "./KqGrowRoomLightingOverlay";
import { useGrowRoomWarehouseEditor, WarehouseEditControls, type KqGrowRoomWarehouseEditor } from "./KqGrowRoomWarehouseEditor";
import { KqContextArc } from "./KqContextArc";

const FallbackPlan = lazy(() => import("./KqGrowRoomFallbackPlan"));

type Point = { x: number; y: number };
type DragPoint = Point & { origin: Point; cell?: string; deviceId?: string; bedId?: string };
const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const cellKey = (cell: Point) => `${cell.x},${cell.y}`;
const markerOffsets = [0, -44, 44, -88, 88].flatMap(x => [0, -44, 44, -88, 88].map(y => [x, y]))
  .sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
const cropMarkerOffsets = [[0, 0], [-44, 0], [44, 0], [0, -44], [0, 44], [-44, -44], [44, -44], [-44, 44], [44, 44]];

function CareProgress({ start, end, observedAt }: { start: number; end: number; observedAt: number }) {
  const [reading, setReading] = useState<{ observedAt: number; elapsed: number } | null>(null);
  useEffect(() => {
    if (observedAt >= end) return;
    const began = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - began;
      setReading({ observedAt, elapsed });
      if (observedAt + elapsed >= end) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [observedAt, end]);
  const now = observedAt + (reading?.observedAt === observedAt ? reading.elapsed : 0);
  const value = Math.min(100, Math.max(0, 100 * (now - start) / (end - start)));
  return <progress aria-label="Avancement de l’intervention" value={value} max={100} />;
}

export function KqGrowRoomIsometric({ plan, zones, selected, onSelect, profile, event, motion, visible, reducedMotion, onKey, affectedPlants, observedSectors, pbiTargeting, warehouseEditor, paused, onTogglePause }: {
  plan: KqWarehouseState; zones: readonly KqGrowRoomZone[]; selected: string | null; onSelect: (index: number) => void;
  profile?: ChanvrierAvatarProfile | null; event?: KqGrowRoomEvent | null; motion: boolean; visible: boolean; reducedMotion: boolean;
  onKey: (event: KeyboardEvent<HTMLButtonElement>, index: number) => void;
  affectedPlants?: readonly KqAffectedPlant[]; observedSectors?: readonly KqCareSector[]; pbiTargeting?: KqPbiTargeting | null;
  warehouseEditor?: KqGrowRoomWarehouseEditor;
  paused?: boolean; onTogglePause?: () => void;
}) {
  const tcoPosition = warehouseEditor?.tcoPosition;
  const layout = useMemo(() => getKqWarehouseSpatialLayout(plan, tcoPosition), [plan, tcoPosition]);
  const host = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), proxy = useRef<HTMLSpanElement>(null), warning = useRef<HTMLParagraphElement>(null);
  const runtime = useRef<ReturnType<typeof createRoomRenderer> | null>(null), current = useRef<WorldInput | null>(null);
  const lastPosition = useRef<WorldPose | null>(null);
  const [fallbackPosition, setFallbackPosition] = useState<WorldPose | null>(null);
  const [camera, setCamera] = useState<GrowCamera>(OVERVIEW), [size, setSize] = useState({ width: 640, height: 365 });
  const [renderMode, setMode] = useState<"loading" | "webgl" | "plan">("loading"), [generation, setGeneration] = useState(0);
  const [delivered, setDelivered] = useState<KqGrowRoomEvent | null>(null);
  const [stationsExpanded, setStationsExpanded] = useState(false);
  const [openTreatmentZone, setOpenTreatmentZone] = useState<string | null>(null);
  const treatmentPanelId = useId();
  const stationsId = useId();
  const pointers = useRef(new Map<number, DragPoint>()), dragged = useRef(false);
  const pinched = useRef(false);
  const inspectionReady = useRef<{ point: Point; endedAt: number } | null>(null);
  const controlPress = useRef<{ button: HTMLButtonElement; id: number; x: number; y: number } | null>(null);
  const releaseClickGuard = useRef<(() => void) | null>(null);
  const [highlight, setHighlight] = useState<Point | null>(null);
  const armedCell = useRef<string | null>(null);
  const touchInspection = useRef<{ start: Point; cell: Point | null; cancelled: boolean } | null>(null);
  const activeItem = layout.items.find(x => x.id === selected);
  const observing = !warehouseEditor?.managing && !pbiTargeting;
  const actorTargetId = event?.zoneId ?? (observing
    ? (warehouseEditor ? zones.find(isGrowRoomInspectionZone)?.id : selected ?? zones.find(isGrowRoomInspectionZone)?.id)
    : null) ?? null;
  const actorZone = zones.find(zone => zone.id === actorTargetId);
  const inspectAtRest = observing && !!actorZone && isGrowRoomInspectionZone(actorZone);
  const scale = cameraScale(layout, size.width, size.height, camera.zoom);
  const shell = useMemo(() => getGrowRoomShellRegistration(layout), [layout]);
  const editor = useGrowRoomWarehouseEditor(warehouseEditor, plan, layout);
  const careScene = warehouseEditor?.careScene;
  const orbit = !!warehouseEditor && !careScene && !pbiTargeting;
  const roomDevices = warehouseEditor?.roomEquipment;
  const cycleMarkerPositions: {x:number;y:number}[] = [];
  const beds = warehouseEditor?.onOpenBed && warehouseEditor.singleTap && !careScene && !pbiTargeting
    ? zones.filter(zone => warehouseEditor.bedIds?.includes(zone.id)) : [];
  const rotation = useRef<{ frame: number; left: number } | null>(null);
  useEffect(() => () => { if (rotation.current) cancelAnimationFrame(rotation.current.frame); }, []);
  const locateZone = warehouseEditor?.locateZone;
  const [lastLocation, setLastLocation] = useState(locateZone?.sequence ?? 0);
  if (locateZone && locateZone.sequence !== lastLocation) {
    setLastLocation(locateZone.sequence);
    const target = layout.items.find(item => item.id === locateZone.id);
    if (target) setCamera(clampCamera({ yaw: camera.yaw, zoom: Math.max(2, camera.zoom), x: target.x, z: target.z }, layout));
  }
  const security = warehouseEditor?.security;
  const { cameras, selectedCameraId, showCoverage } = security ?? {};
  const focusedCamera = cameras?.find(camera => camera.id === selectedCameraId);
  const securityCoverage = useMemo(() => {
    if (!showCoverage || !cameras) return null;
    return getKqWarehouseSecurityCoverage(plan, focusedCamera ? [focusedCamera] : cameras);
  }, [plan, cameras, focusedCamera, showCoverage]);
  const securityCells = useMemo(() => {
    if (!securityCoverage) return [];
    const cells = new Map<string, Point & { filmed: boolean }>(Array.from(securityCoverage.visible, key => {
      const [x, y] = key.split(",").map(Number);
      return [key, { x, y, filmed: true }] as const;
    }));
    for (const zone of plan.zones) {
      for (let y = zone.y; y < zone.y + zone.height; y++) for (let x = zone.x; x < zone.x + zone.width; x++) {
        const key = cellKey({ x, y });
        if (!cells.has(key)) cells.set(key, { x, y, filmed: false });
      }
    }
    return [...cells.values()];
  }, [securityCoverage, plan.zones]);
  const dimensions = { columns: layout.width, rows: layout.depth };
  const stoppedAirIds = warehouseEditor?.stoppedAirIds;
  const installedAirCoverage = useMemo(() => getKqWarehouseAirCoverage(stoppedAirIds?.length
    ? { ...plan, airPlacements: plan.airPlacements?.filter(item => !stoppedAirIds.includes(item.id)) } : plan), [plan, stoppedAirIds]);
  const operatingCultures = useMemo(() => {
    const active = new Set(plan.zones.filter(zone => zone.active).map(zone => zone.id));
    return new Set(zones.filter(zone => active.has(zone.id) && zone.status === "growing" && zone.powered !== false
      && typeof zone.stageIndex === "number" && zone.stageIndex < 5).map(zone => zone.id));
  }, [plan.zones, zones]);
  const runningAir = useMemo(() => new Set(installedAirCoverage?.cells.flatMap(cell =>
    cell.placementId && operatingCultures.has(cell.zoneId) ? [cell.placementId] : [])), [installedAirCoverage, operatingCultures]);
  const animateActivity = motion && visible && !paused && !reducedMotion;
  const airCursor = warehouseEditor?.airTarget ? editor.cursor : null;
  const previewAir = warehouseEditor?.previewAir;
  const airPreview = useMemo(() => airCursor ? previewAir?.(airCursor) : undefined, [airCursor, previewAir]);
  const airCoverage = airPreview?.coverage ?? warehouseEditor?.airCoverage
    ?? (warehouseEditor?.selectedAirId ? installedAirCoverage : undefined);
  const installedAir = warehouseEditor?.airPlacements ?? plan.airPlacements ?? [];
  const visibleAir = airPreview?.placement
    ? [...installedAir.filter(item => item.id !== airPreview.placement?.id), airPreview.placement] : installedAir;
  const previewPlacement = airPreview?.coverage?.placements.find(item => item.id === warehouseEditor?.airTarget?.id);
  const focusedAir = (airPreview?.error ? undefined : airPreview?.placement) ?? previewPlacement ?? visibleAir.find(item => item.id === warehouseEditor?.selectedAirId);
  const airWithReach = airCoverage || focusedAir ? visibleAir.map(item => ({
    item, cells: getKqWarehouseAirReach(item, dimensions, plan.partitions),
  })) : [];
  const reachCount = new Map<string, number>();
  for (const { cells } of airWithReach) for (const point of cells) {
    const key = cellKey(point);
    reachCount.set(key, (reachCount.get(key) ?? 0) + 1);
  }
  const reach = focusedAir ? airWithReach.find(({ item }) => item.id === focusedAir.id)?.cells
    ?? getKqWarehouseAirReach(focusedAir, dimensions, plan.partitions)
    : [...new Map(airWithReach.flatMap(({ cells }) => cells.map(cell => [cellKey(cell), cell] as const))).values()];
  const focusedReach = new Set(reach.map(cellKey));
  const hasOverlap = reach.some(cell => (reachCount.get(cellKey(cell)) ?? 0) > 1);
  const airMount = warehouseEditor?.airTarget?.mount;
  const airAnchors = airMount ? Array.from({ length: layout.width * layout.depth }, (_, index) => ({
    x: index % layout.width, y: Math.floor(index / layout.width),
  })).filter(cell => getKqWarehouseAirMounts(cell, dimensions, plan.partitions).some(mount =>
    mount.face === airMount.face && mount.partitionId === airMount.partitionId)) : [];
  const stationCursor = warehouseEditor?.stationTarget ? editor.cursor : null;
  const handlingCursor: KqWarehouseHandlingPlacement | null = warehouseEditor?.handlingTarget && editor.cursor ? { code: warehouseEditor.handlingTarget.code, ...editor.cursor } : null;
  const handlingIssue = handlingCursor ? warehouseEditor?.previewHandling?.(handlingCursor) : undefined;
  const visibleHandling = useMemo(() => {
    const target = warehouseEditor?.handlingTarget;
    const items = (plan.handlingPlacements ?? []).filter(item => item.code !== target?.code || !editor.cursor);
    if (target && editor.cursor) items.push({ code: target.code, ...editor.cursor });
    return items;
  }, [plan.handlingPlacements, warehouseEditor?.handlingTarget, editor.cursor]);
  const appliances = useMemo(() => [
    ...(roomDevices ?? []),
    ...visibleHandling.map(item => ({ ...item, id: item.code })),
    ...(tcoPosition ? [{ ...tcoPosition, id: "atelier-tco", code: "TCO-11L" }] : []),
  ], [roomDevices, visibleHandling, tcoPosition]);
  const previewStation = warehouseEditor?.previewStation;
  const stationPreview = useMemo(() => stationCursor ? previewStation?.(stationCursor) : undefined, [stationCursor, previewStation]);
  const installedStations = plan.stationPlacements ?? [];
  const visibleStations = stationPreview?.placement
    ? [...installedStations.filter(item => item.id !== stationPreview.placement?.id), stationPreview.placement] : installedStations;
  const focusedStation = stationPreview?.error ? undefined
    : stationPreview?.placement ?? visibleStations.find(item => item.id === (warehouseEditor?.stationTarget?.id ?? warehouseEditor?.selectedStationId));
  const irrigationNetwork = installedStations.some(item => item.code === "SIM-WATER-03")
    ? warehouseEditor?.irrigationNetwork : undefined;
  const airlockFocused = focusedStation?.code === "SIM-HYGIENE-03";
  const irrigation = focusedStation?.code === "SIM-WATER-03" ? focusedStation : undefined;
  const stationCoverage = irrigation && !irrigationNetwork ? stationPreview?.coverage ?? getKqWarehouseStationCoverage(plan) : undefined;
  const stationReach = irrigation && !irrigationNetwork ? getKqWarehouseStationReach(irrigation, dimensions, plan.partitions) : [];
  const connectedArea = irrigationNetwork?.zones.reduce((sum, link) =>
    sum + (link.status === "connected" && link.stationId === irrigation?.id ? link.requiredLineUnits : 0), 0);
  const stationCells = new Set(stationCoverage?.cells.filter(cell => cell.placementId === focusedStation?.id).map(cellKey));
  const stationEffect = airlockFocused ? `Tout l’entrepôt · Risque sanitaire −${KQ_ENTRANCE_AIRLOCK_PREVENTION_PERCENT} %`
    : irrigationNetwork ? `${connectedArea} m² raccordés` : `${stationCells.size} m² servis · ${stationReach.length} m² à portée`;
  const entrance = warehouseEditor?.stationTarget?.code === "SIM-HYGIENE-03" ? getKqWarehouseStationEntrance(dimensions) : null;
  const projectEquipment = (x: number, elevation: number, y: number) => projectRoomPoint(
    x - layout.width / 2, elevation, y - layout.depth / 2, camera, scale, size.width, size.height);
  const selection = warehouseEditor?.contextSelection;
  const selectionAnchor = selection ? projectEquipment(selection.point.x, .04, selection.point.y) : null;
  const wallCandidate = warehouseEditor?.partitionPreview;
  const linkedStation = irrigationNetwork ? undefined : installedStations.find(item => item.id === warehouseEditor?.linkedStationId);
  const linkedZoneIds = linkedStation ? new Set(linkedStation.zoneIds ?? getKqWarehouseStationCoverage(plan)?.cells
    .filter(cell => cell.placementId === linkedStation.id).map(cell => cell.zoneId) ?? []) : new Set<string>();
  const lightingRows = useMemo(() => plan.zones.map(zone => ({ zone, lamps: getRoomLightingRows(zone) })), [plan.zones]);
  const pendingLight = warehouseEditor?.placementCode && getKqWarehouseDevice(warehouseEditor.placementCode);
  const resizeZone = editor.activeTool === "resize" && editor.preview && editor.selected
    ? plan.zones.find(zone => zone.id === editor.selected?.id) : undefined;
  const hoveredZone = editor.cursor && editor.zoneAt({ x: editor.cursor.x + .5, y: editor.cursor.y + .5 });
  const targetLightZone = pendingLight && pendingLight.kind === "lighting" && hoveredZone
    && warehouseEditor?.targetZoneIds?.includes(hoveredZone.id) ? plan.zones.find(zone => zone.id === hoveredZone.id) : undefined;
  let lightingPreview: LightingZone | undefined;
  if (editor.valid && editor.preview && resizeZone) {
    lightingPreview = { ...resizeZone, ...editor.preview };
  } else if (targetLightZone && pendingLight) {
    lightingPreview = { ...targetLightZone, lightingCode: pendingLight.code };
  } else if (pendingLight && pendingLight.kind === "lighting" && editor.valid) {
    const rectangle = editor.preview ?? editor.cursorRectangle;
    if (rectangle) lightingPreview = { ...rectangle, id: "preview", active: true, lightingCode: pendingLight.code };
  }
  const anchorPoints = airMount ? airAnchors.map(cell => ({
    cell, screen: projectEquipment(...airAnchor({ ...cell, mount: airMount })),
  })) : [];
  const roomMarker = (item: Point) => projectEquipment(item.x + .5, .02, item.y + .5);
  const hitTargets = !pbiTargeting && !warehouseEditor?.onChooseCell && !editor.drawing ? [
    ...(warehouseEditor?.onMoveHandling ? visibleHandling.map(item => ({ item: { ...item, id: item.code }, center: projectEquipment(item.x + .5, getGrowRoomApplianceSize(item.code).height * .55, item.y + .5),
      active: selection?.id === item.code, label: KQ_WAREHOUSE_HANDLING[item.code].name, inspect: warehouseEditor.onMoveHandling })) : []),
    ...(warehouseEditor?.onInspectRoomEquipment ? (warehouseEditor.roomEquipment ?? []).map(item => {
      const { height } = getGrowRoomApplianceSize(item.code);
      return { item, center: projectEquipment(item.x + .5, height * .55, item.y + .5),
        active: item.id === warehouseEditor.roomEquipmentFocus, label: getKqRoomEquipmentOffer(item.code)?.name ?? "Appareil",
        inspect: warehouseEditor.onInspectRoomEquipment };
    }) : []),
    ...(warehouseEditor?.onInspectAir ? visibleAir.map(item => ({ item, center: projectEquipment(...airAnchor(item)),
      active: item.id === warehouseEditor.selectedAirId, label: getKqWarehouseDevice(item.code)?.name ?? "Extracteur", inspect: warehouseEditor.onInspectAir })) : []),
    ...(warehouseEditor?.onInspectStation ? visibleStations.map(item => ({ item, center: projectEquipment(...stationAnchor(item)),
      active: item.id === warehouseEditor.selectedStationId, label: KQ_WAREHOUSE_STATIONS[item.code].name, inspect: warehouseEditor.onInspectStation })) : []),
  ] : [];
  const securityMarkers = security?.cameras.flatMap(({ id, placement }, index) => {
    if (!placement) return [];
    const bearing = KQ_WAREHOUSE_CAMERA_BEARINGS.find((_, index) => index === placement.bearing);
    const x = placement.x + .5, y = placement.y + .5;
    return [{ id, anchor: projectEquipment(x, .85, y), direction: bearing && projectEquipment(x + bearing.x * .65, .85, y + bearing.y * .65),
      label: `Caméra ${index + 1} · colonne ${placement.x + 1}, ligne ${placement.y + 1}${bearing ? ` · ${bearing.name}` : ""}`,
      bearingGlyph: bearing?.arrow, alarm: false, action: () => security.onCameraPick(id) }];
  }) ?? [];
  if (security?.alarmInstalled) {
    const threshold = getKqWarehouseStationEntrance(dimensions);
    securityMarkers.push({ id: "alarm", anchor: projectEquipment(threshold.x + .5, 1.72, threshold.y + .5),
      direction: undefined, label: "Alarme active · porte sud", bearingGlyph: undefined, alarm: true, action: security.onAlarmPick });
  }
  const canInspectLighting = !!warehouseEditor?.onInspectLighting && !pbiTargeting && !warehouseEditor.onChooseCell
    && !editor.drawing && editor.activeTool === "inspect";
  const occupiedCenters = hitTargets.map(hit => hit.center);
  if (canInspectLighting && securityMarkers.length) for (const { lamps } of lightingRows) {
    const lamp = lamps[Math.floor(lamps.length / 2)];
    if (lamp) occupiedCenters.push(projectLightingHit(lamp, projectEquipment));
  }
  const canInspectSecurity = !pbiTargeting && !warehouseEditor?.onChooseCell && !editor.drawing && editor.activeTool === "inspect";
  const markerButtons = canInspectSecurity ? securityMarkers.flatMap(marker => {
    const { anchor } = marker;
    if (anchor.x < 0 || anchor.x > size.width || anchor.y < 0 || anchor.y > size.height) return [];
    const candidates = markerOffsets.map(([dx, dy]) => ({
      x: Math.max(23, Math.min(size.width - 23, anchor.x + dx)),
      y: Math.max(23, Math.min(size.height - 23, anchor.y + dy)),
    }));
    const location = candidates.find(point => occupiedCenters.every(other => Math.abs(other.x - point.x) >= 44 || Math.abs(other.y - point.y) >= 44)) ?? candidates[0];
    occupiedCenters.push(location);
    return [{ ...marker, location }];
  }) : [];
  function pickProjectedLamp(point: Point) {
    return findLightingAt(lightingRows, point, projectEquipment, Math.max(8, Math.min(16, scale * .28)));
  }
  function inspectNearbyLamp(point: Point) {
    if (!canInspectLighting || hitTargets.some(hit => Math.abs(hit.center.x - point.x) < 22 && Math.abs(hit.center.y - point.y) < 22)) return false;
    const hit = pickProjectedLamp(point);
    if (!hit) return false;
    warehouseEditor?.onInspectLighting?.(hit.zoneId, hit.index);
    return true;
  }
  const servedZones = previewPlacement ? new Set(airPreview?.coverage?.cells.filter(cell => cell.placementId === previewPlacement.id).map(cell => cell.zoneId)).size : 0;
  const inspectedAir = airCoverage?.placements.find(item => item.id === warehouseEditor?.selectedAirId);
  const areaDifference = airPreview?.coverage && warehouseEditor?.airCoverage
    ? airPreview.coverage.cells.filter(cell => cell.placementId !== null).length
      - warehouseEditor.airCoverage.cells.filter(cell => cell.placementId !== null).length
    : 0;
  const areaChange = areaDifference
    ? `${areaDifference > 0 ? "+" : "−"}${Math.abs(areaDifference)} m² sur le plan.`
    : "Surface totale couverte inchangée.";
  let equipmentNotice: string | undefined;
  if (airCursor) {
    const details = previewPlacement ? `${previewPlacement.coveredAreaM2} / ${previewPlacement.capacityM2} m² · ${servedZones} zone${servedZones > 1 ? "s" : ""} · +${getKqWarehouseDeviceQualityBonus(previewPlacement.code)} pts par m² servi · ${previewPlacement.powerWatts} W. ${areaChange} ${reach.length} m² à portée.` : "Choisis une case.";
    equipmentNotice = `Colonne ${airCursor.x + 1}, ligne ${airCursor.y + 1} · ${airPreview?.error ?? details}`;
  } else if (handlingCursor) {
    equipmentNotice = `Colonne ${handlingCursor.x + 1}, ligne ${handlingCursor.y + 1} · ${handlingIssue ?? "Emplacement disponible."}`;
  } else if (stationCursor) {
    const details = focusedStation ? stationEffect : "Choisis une case.";
    equipmentNotice = `Colonne ${stationCursor.x + 1}, ligne ${stationCursor.y + 1} · ${stationPreview?.error ?? details}`;
  } else if (inspectedAir) {
    equipmentNotice = `${getKqWarehouseDevice(inspectedAir.code)?.name ?? "Extracteur"} · ${inspectedAir.coveredAreaM2} m² servis · ${reach.length} m² à portée`;
  } else if (focusedStation) {
    equipmentNotice = `${KQ_WAREHOUSE_STATIONS[focusedStation.code].name} · ${stationEffect}`;
  } else if (warehouseEditor?.lightingZoneId) {
    const lighting = lightingRows.find(({ zone }) => zone.id === warehouseEditor.lightingZoneId);
    if (lighting) {
      const { zone, lamps } = lighting;
      const lamp = lamps[warehouseEditor.lightingIndex ?? -1];
      const status = zones.find(zoneStatus => zoneStatus.id === zone.id);
      const pausedLighting = !zone.active || status?.status === "paused" || status?.powered === false;
      const area = (lamp?.area ?? zone.width * zone.height).toLocaleString("fr-FR", { maximumFractionDigits: 2 });
      const lampStopped = lamp && warehouseEditor.stoppedLightingIndices?.includes(lamp.index);
      const surfaceLabel = pausedLighting ? "m² affectés · Éclairage en pause" : "m² couverts";
      equipmentNotice = !lamps.length ? "Aucun éclairage installé dans cette zone."
        : lampStopped ? `Lampe ${lamp.index + 1} · En panne`
          : lamp ? `Lampe ${lamp.index + 1} · Rangée ${lamp.row + 1} · ${area} ${surfaceLabel}`
          : `${lamps.length} lampe${lamps.length > 1 ? "s" : ""} · ${area} ${surfaceLabel}`;
    }
  }
  const focusMap = () => host.current?.focus({ preventScroll: true });
  const directCropLabels = !!warehouseEditor?.singleTap && !careScene;
  const labels = useMemo(() => {
    const crops = new Map(plan.zones.map(zone => [zone.id, zone]));
    const states = new Map(zones.map(zone => [zone.id, zone]));
    const placed: { x: number; y: number; halfWidth: number; direct: boolean }[] = [];
    return layout.items.flatMap((item, index) => {
      if (item.kind === "partition") return [];
      // Hang the occupied station's sign above the worker, including at overview zoom.
      const workingHere = item.id === actorTargetId;
      const point = projectRoomPoint(item.x - item.width / 2 + .17, workingHere ? 2.1 : .32, item.z - item.depth / 2 + .17, camera, scale, size.width, size.height);
      const code = crops.get(item.id)?.buddieCode;
      const portrait = code && states.get(item.id)?.status !== "reserved" ? getBuddieArtwork(code) : "";
      const direct = directCropLabels && states.get(item.id)?.kind === "culture";
      const halfWidth = direct ? 22 : portrait ? 18 : 10;
      if (workingHere && point.y < 19) {
        const floor = projectRoomPoint(item.x, 0, item.z, camera, scale, size.width, size.height);
        if (floor.y >= 0 && floor.y <= size.height) point.y = 19;
      }
      if (point.x < (direct ? 0 : halfWidth) || point.x > size.width - (direct ? 0 : halfWidth) || point.y < (direct ? 0 : 15) || point.y > size.height) return [];
      return [{ ...point, direct, halfWidth, anchor: point, id: item.id, index, portrait, waterLabel:states.get(item.id)?.waterLabel, treatment: states.get(item.id)?.treatment, selected: item.id === selected }];
    }).sort((a, b) => Number(b.direct) - Number(a.direct) || Number(!!b.treatment) - Number(!!a.treatment) || (a.direct && b.direct ? a.index - b.index : Number(b.selected) - Number(a.selected))).flatMap(label => {
      const intersects = (point: Point) => placed.some(other => Math.abs(other.y - point.y) < (other.direct || label.direct ? 44 : 16)
        && Math.abs(other.x - point.x) < other.halfWidth + label.halfWidth);
      if (!label.direct) {
        if (intersects(label)) return [];
        placed.push(label);
        return [label];
      }
      const center = { x: Math.max(22, Math.min(size.width - 22, label.x)), y: Math.max(30, Math.min(size.height - 14, label.y)) };
      // Keep neighbouring bacs independently tappable: move their button a short
      // distance instead of dropping it. Extremely dense views retain the plan list.
      const point = cropMarkerOffsets.map(([dx, dy]) => ({ x: center.x + dx, y: center.y + dy })).find(candidate =>
          candidate.x >= 22 && candidate.x <= size.width - 22 && candidate.y >= 30 && candidate.y <= size.height - 14
          && !intersects(candidate));
      if (!point) return [];
      const placedLabel = { ...label, ...point };
      placed.push(placedLabel);
      return [placedLabel];
    });
  }, [plan.zones, zones, layout.items, camera, scale, size, selected, actorTargetId, directCropLabels]);
  const applianceIds = new Set(appliances.map(item => item.id));
  const roomMarkerIds = new Set([
    ...(warehouseEditor?.roomEquipment?.map(item => item.id) ?? []),
    ...(warehouseEditor?.roomEquipment ? [
      ...visibleAir.map(item => item.id), ...visibleStations.map(item => item.id), ...visibleHandling.map(item => item.code),
    ] : (warehouseEditor?.stoppedAirIds ? visibleAir.filter(item => item.assetId).map(item => item.id) : [])),
  ]);
  const roomHotspots = new Map<string, Point>();
  for (const { item, center } of hitTargets) {
    if (applianceIds.has(item.id) || !roomMarkerIds.has(item.id) || center.x < 0 || center.x > size.width || center.y < 0 || center.y > size.height) continue;
    const location = markerOffsets.map(([x, y]) => ({ x: center.x + x, y: center.y + y })).find(point =>
      point.x >= 22 && point.x <= size.width - 22 && point.y >= 22 && point.y <= size.height - 22
      && labels.every(label => Math.abs(label.x - point.x) >= 44 || Math.abs(label.y - 8 - point.y) >= 44)
      // The visible 23 × 30 px device is above the shortcut. Keep its centre clear of other devices.
      && hitTargets.every(hit => hit.item.id === item.id || (roomMarkerIds.has(hit.item.id)
        ? Math.abs(hit.center.x - point.x) >= 17 || Math.abs(hit.center.y - point.y) >= 20
        : Math.abs(hit.center.x - point.x) >= 44 || Math.abs(hit.center.y - point.y) >= 44))
      && [...roomHotspots.values()].every(other => Math.abs(other.x - point.x) >= 44 || Math.abs(other.y - point.y) >= 44));
    if (location) roomHotspots.set(item.id, location);
  }
  const careStationMarkers = new Map<string, { anchor: Point; position: Point }>();
  if (careScene) for (const { item, center } of hitTargets) {
    if (!("code" in item) || item.code !== "SIM-WATER-03") continue;
    const position = markerOffsets.map(([x, y]) => ({ x: center.x + x, y: center.y + y })).find(point =>
      point.x >= 22 && point.x <= size.width - 22 && point.y >= 22 && point.y <= size.height - 22
      && !labels.some(label => {
        const halfWidth = careScene.statuses[label.id] ? Math.min(42, size.width * .12) : 22;
        return Math.abs(label.x - point.x) < halfWidth + 24 && Math.abs(label.y - 8 - point.y) < 44;
      }) && ![...careStationMarkers.values()].some(marker => dist(marker.position, point) < 44));
    if (position) careStationMarkers.set(item.id, { anchor: center, position });
  }
  useEffect(() => {
    const el = host.current; if (!el) return;
    const resize = () => { const width = el.clientWidth, height = el.clientHeight; if (width && height) setSize(s => s.width === width && s.height === height ? s : { width, height }); };
    resize(); const observer = new ResizeObserver(resize); observer.observe(el); return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const picture = canvas.current, node = host.current; if (!picture || !node) return;
    let active = true, loading = false;
    let lastDelivery: KqGrowRoomEvent | null = null;
    const pose = (p: WorldPose) => {
      lastPosition.current = p;
      const el = proxy.current; if (!el) return;
      el.dataset.worldX = p.x.toFixed(3); el.dataset.worldZ = p.z.toFixed(3); el.dataset.facing = p.yaw.toFixed(3);
      el.dataset.actorState = p.state; el.dataset.actorTarget = p.targetId ?? ""; el.dataset.personalized = String(p.personalized); el.dataset.actorVisible = String(p.visible);
      if (p.deposited !== lastDelivery) { lastDelivery = p.deposited; setDelivered(p.deposited); }
      if (warning.current) { warning.current.hidden = p.state !== "blocked"; if (p.state === "blocked") warning.current.textContent = "Passage obstrué vers " + p.name + "."; }
    };
    async function init() {
      if (loading || !picture) return; loading = true;
      try {
        const { createRoomRenderer } = await import("./KqGrowRoomRenderer"); if (!active) return;
        const engine = createRoomRenderer(picture, pose); runtime.current = engine; if (current.current) engine.update(current.current); setMode("webgl");
      } catch {
        if (active) { runtime.current?.dispose(); runtime.current = null; setMode("plan"); }
      }
    }
    const intersection = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { intersection?.disconnect(); void init(); } });
    if (intersection) intersection.observe(node); else void init();
    function lost(e: Event) { e.preventDefault(); setFallbackPosition(lastPosition.current); setMode("plan"); }
    function restored() { setGeneration(g => g + 1); }
    picture.addEventListener("webglcontextlost", lost); picture.addEventListener("webglcontextrestored", restored);
    return () => { active = false; intersection?.disconnect(); picture.removeEventListener("webglcontextlost", lost); picture.removeEventListener("webglcontextrestored", restored); runtime.current?.dispose(); runtime.current = null; };
  }, [generation]);
  useEffect(() => {
    const input = { layout, roomEquipment: appliances, zones, selected, actorTargetId, inspectAtRest, profile, event, operatingCultures, motion: animateActivity, visible, reducedMotion, camera, ...size };
    current.current = input; runtime.current?.update(input);
  }, [layout, appliances, zones, selected, actorTargetId, inspectAtRest, profile, event, operatingCultures, animateActivity, visible, reducedMotion, camera, size]);
  function stopRotation() {
    if (rotation.current) cancelAnimationFrame(rotation.current.frame);
    rotation.current = null;
  }
  function turn(delta: number) {
    setCamera(old => {
      const yaw = ((old.yaw ?? 0) + delta) % (2 * Math.PI);
      return { ...old, yaw: Math.abs(Math.sin(yaw / 2)) < 1e-8 ? 0 : yaw };
    });
  }
  function stepOrbit(direction: number) {
    const angle = direction * Math.PI / 4 + (rotation.current?.left ?? 0);
    stopRotation();
    if (reducedMotion) { turn(angle); return; }
    const start = performance.now();
    const animation = { frame: 0, left: angle };
    const advance = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - start) / 210));
      const remaining = angle * (1 - t) ** 3;
      turn(animation.left - remaining);
      animation.left = remaining;
      if (t < 1) animation.frame = requestAnimationFrame(advance);
      else rotation.current = null;
    };
    rotation.current = animation;
    animation.frame = requestAnimationFrame(advance);
  }
  function resetView() { stopRotation(); setCamera(OVERVIEW); }
  function cameraGesture(from: Point, to: Point, factor: number, twist = 0) {
    setCamera(old => {
      const zoom = Math.max(1, Math.min(6, old.zoom * factor));
      const before = unprojectFloor(from.x, from.y, old, cameraScale(layout, size.width, size.height, old.zoom), size.width, size.height);
      const yaw = (old.yaw ?? 0) + twist;
      const after = unprojectFloor(to.x, to.y, { ...old, yaw }, cameraScale(layout, size.width, size.height, zoom), size.width, size.height);
      return clampCamera({ zoom, yaw, x: old.x + before.x - after.x, z: old.z + before.z - after.z }, layout);
    });
  }
  function zoomBy(factor: number) { const c = { x: size.width / 2, y: size.height / 2 }; cameraGesture(c, c, factor); }
  // The compatibility click may land on the newly opened sheet instead of
  // the plan. Consume only that click; the next deliberate press is untouched.
  function suppressReleaseClick(x: number, y: number) {
    releaseClickGuard.current?.();
    const cleanup = () => {
      clearTimeout(expire);
      document.removeEventListener("pointerdown", cleanup, true);
      document.removeEventListener("click", consume, true);
      if (releaseClickGuard.current === cleanup) releaseClickGuard.current = null;
    };
    const consume = (event: MouseEvent) => {
      cleanup();
      if (event.detail > 0 && Math.hypot(event.clientX - x, event.clientY - y) <= 24) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    const expire = window.setTimeout(cleanup, 550);
    releaseClickGuard.current = cleanup;
    document.addEventListener("pointerdown", cleanup, true);
    document.addEventListener("click", consume, true);
  }
  useEffect(() => () => releaseClickGuard.current?.(), []);
  function local(e: PointerEvent<HTMLDivElement>): Point { const r = e.currentTarget.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function groundPoint(p: Point): Point {
    const ground = unprojectFloor(p.x, p.y, camera, scale, size.width, size.height);
    return { x: ground.x + layout.width / 2, y: ground.z + layout.depth / 2 };
  }
  function floorPoint(p: Point): Point {
    const closest = anchorPoints.reduce<{ cell: Point; distance: number } | null>((best, anchor) => {
      const distance = dist(anchor.screen, p);
      return distance < (best?.distance ?? 12) ? { cell: anchor.cell, distance } : best;
    }, null);
    return closest ? { x: closest.cell.x + .5, y: closest.cell.y + .5 } : groundPoint(p);
  }
  useImperativeHandle(careScene?.targetResolver ?? null, () => ({
    at(x, y) {
      const bounds = host.current?.getBoundingClientRect();
      if (!bounds || x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) return null;
      const point = { x: x - bounds.left, y: y - bounds.top };
      const hitId = renderMode === "webgl" ? runtime.current?.pick(point.x / size.width * 2 - 1, 1 - point.y / size.height * 2) : null;
      const zoneId = hitId ?? editor.zoneAt(floorPoint(point))?.id;
      return zoneId && plan.zones.some(zone => zone.id === zoneId) ? { kind: "zone", id: zoneId } : null;
    },
  }));
  const previewInspection = !!warehouseEditor && editor.activeTool === "inspect" && !editor.drawing && !careScene?.active
    && !warehouseEditor.onChooseCell && !warehouseEditor.placingBuddie && !pbiTargeting;
  function inspectionCell(event: PointerEvent<HTMLDivElement>) {
    const target = event.target as Element;
    const hotspot = target.closest<HTMLElement>("[data-inspect-x]");
    if (!hotspot && target.closest("button, [data-warehouse-context-arc]")) return null;
    const floor = hotspot ? { x: Number(hotspot.dataset.inspectX), y: Number(hotspot.dataset.inspectY) } : floorPoint(local(event));
    return editor.inside(floor) ? { x: Math.floor(floor.x), y: Math.floor(floor.y) } : null;
  }
  function markCell(cell: Point | null) {
    setHighlight(previous => previous?.x === cell?.x && previous?.y === cell?.y ? previous : cell);
  }
  function previewDown(event: PointerEvent<HTMLDivElement>) {
    if (!previewInspection || (event.target as Element).closest("[data-warehouse-context-arc], [data-plan-crop-hit], [data-room-treatment], [data-room-direct-inspect], [data-device-body-hit]")) return;
    if (!event.isPrimary) {
      if (touchInspection.current) touchInspection.current.cancelled = true;
      armedCell.current = null;
      return;
    }
    const cell = inspectionCell(event);
    markCell(cell);
    touchInspection.current = event.pointerType === "mouse" ? null : { start: local(event), cell, cancelled: false };
    if (!cell || event.pointerType === "mouse") armedCell.current = null;
  }
  function previewMove(event: PointerEvent<HTMLDivElement>) {
    if (!previewInspection) return;
    if (event.pointerType === "mouse" && !event.buttons) markCell(inspectionCell(event));
    const tap = touchInspection.current;
    if (tap && dist(tap.start, local(event)) > 5) {
      tap.cancelled = true;
      armedCell.current = null;
    }
  }
  function footprint(rectangle: { x: number; y: number; width: number; height: number }) {
    return projectedFootprint({
      x: rectangle.x + (rectangle.width - layout.width) / 2, z: rectangle.y + (rectangle.height - layout.depth) / 2,
      width: rectangle.width, depth: rectangle.height,
    }, camera, scale, size.width, size.height, 0);
  }
  function gridLine(ax: number, ay: number, bx: number, by: number) {
    const a = projectRoomPoint(ax - layout.width / 2, 0, ay - layout.depth / 2, camera, scale, size.width, size.height);
    const b = projectRoomPoint(bx - layout.width / 2, 0, by - layout.depth / 2, camera, scale, size.width, size.height);
    return `M${a.x} ${a.y}L${b.x} ${b.y}`;
  }
  const resizeHandle = editor.activeTool === "resize" && editor.selected ? projectRoomPoint(
    editor.selected.x + editor.selected.width - layout.width / 2, 0,
    editor.selected.y + editor.selected.height - layout.depth / 2, camera, scale, size.width, size.height,
  ) : null;
  function deviceTarget(target: Element | null, point: Point) {
    const button = target?.closest<HTMLElement>("[data-device-body-hit], [data-room-direct-inspect]");
    const id = button?.dataset.deviceBodyHit ?? button?.dataset.warehouseEquipmentHit;
    if (!id || !applianceIds.has(id)) return id;
    // At overview zoom the tap areas can overlap. Use the closest physical
    // device, independent of the order in which the equipment was bought.
    return hitTargets.filter(hit => applianceIds.has(hit.item.id))
      .sort((a,b) => dist(point,a.center) - dist(point,b.center))[0]?.item.id ?? id;
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    stopRotation();
    const p = local(e);
    inspectionReady.current = null;
    const deviceId = deviceTarget(e.target as Element, p);
    const bedId = (e.target as Element).closest<HTMLElement>("[data-plan-crop-hit]")?.dataset.planCropHit;
    if (!pointers.current.size) {
      pinched.current = false;
      dragged.current = false;
      if (warehouseEditor && !deviceId && !bedId) {
        focusMap();
        editor.begin(e.pointerId, p, floorPoint(p), !!resizeHandle && dist(p, resizeHandle) <= 22);
      }
    } else {
      pinched.current = true;
      dragged.current = true;
      if (warehouseEditor) editor.clearGesture();
    }
    const cell = (e.target as Element).closest<SVGPolygonElement>("[data-pbi-cell]")?.dataset.pbiCell;
    pointers.current.set(e.pointerId, { ...p, origin: p, cell, deviceId, bedId }); e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const p = local(e);
    const old = pointers.current.get(e.pointerId);
    if (!old) {
      if (warehouseEditor && e.pointerType === "mouse") editor.movePointer(e.pointerId, p, floorPoint(p));
      return;
    }
    const other = [...pointers.current.entries()].find(([id]) => id !== e.pointerId)?.[1];
    if (dist(p, old.origin) > 5) dragged.current = true;
    pointers.current.set(e.pointerId, { ...old, ...p });
    if (warehouseEditor && !other && editor.activeTool !== "inspect" && editor.movePointer(e.pointerId, p, floorPoint(p))) return;
    if (other) {
      const angle = (v: Point) => Math.atan2(v.y - other.y, v.x - other.x);
      const delta = angle(p) - angle(old);
      const twist = orbit && dist(other, old) > 24 ? Math.atan2(Math.sin(delta), Math.cos(delta)) : 0;
      cameraGesture(midpoint(old, other), midpoint(p, other), dist(p, other) / Math.max(1, dist(old, other)), twist);
    } else if (dragged.current && warehouseEditor?.onChooseCell && !editor.disabled && !old.deviceId && !pinched.current) {
      // Dragging a fixture only moves its preview. Payment still requires confirmation.
      const floor = floorPoint(p);
      if (editor.inside(floor)) {
        const cell = { x: Math.floor(floor.x), y: Math.floor(floor.y) };
        if (cell.x !== warehouseEditor.fixtureCell?.x || cell.y !== warehouseEditor.fixtureCell.y) warehouseEditor.onChooseCell(cell);
      }
    } else if (dragged.current && !pinched.current && camera.zoom > 1) cameraGesture(old, p, 1);
    else if (orbit && dragged.current && !pinched.current && editor.activeTool === "inspect") {
      turn((old.x - p.x) * Math.PI * 1.65 / size.width);
    }
  }
  function select(index: number) {
    setOpenTreatmentZone(null);
    if (editor.drawing) return;
    if (editor.managing && warehouseEditor && zones[index]) warehouseEditor.onOpenZoneMenu(zones[index].id);
    else onSelect(index);
  }
  function openBedOrSelect(index: number) {
    const zone = zones[index];
    if (zone && beds.some(bed => bed.id === zone.id)) {
      setOpenTreatmentZone(null);
      warehouseEditor?.onOpenBed?.(zone.id);
    } else select(index);
  }
  function inspectFloor(point: Point) {
    if (tcoPosition && warehouseEditor?.onOpenTco && !warehouseEditor.onChooseCell
      && Math.floor(point.x) === tcoPosition.x && Math.floor(point.y) === tcoPosition.y) {
      warehouseEditor.onOpenTco();
      return;
    }
    if (!warehouseEditor || editor.drawing) return;
    if (careScene) {
      const zone = editor.zoneAt(point);
      if (zone && plan.zones.some(item => item.id === zone.id)) careScene.onSelect({ kind: "zone", id: zone.id });
      return;
    }
    if (!editor.inside(point)) {
      if (!warehouseEditor.locked && !warehouseEditor.placingBuddie && !warehouseEditor.onChooseCell) warehouseEditor.onDeselect?.();
      return;
    }
    if (!editor.disabled && warehouseEditor.onChooseCell) {
      warehouseEditor.onChooseCell({ x: Math.floor(point.x), y: Math.floor(point.y) });
      return;
    }
    const zone = editor.zoneAt(point);
    if (zone) {
      const index = zones.findIndex(entry => entry.id === zone.id);
      if (index >= 0) select(index);
      return;
    }
    if (editor.disabled) {
      if (!warehouseEditor.locked && !warehouseEditor.placingBuddie) warehouseEditor.onDeselect?.();
      return;
    }
    const wall = (plan.partitions ?? []).find(wall => wall.axis === "x"
      ? Math.floor(point.y) === wall.y && point.x >= wall.x && point.x < wall.x + wall.length
      : Math.floor(point.x) === wall.x && point.y >= wall.y && point.y < wall.y + wall.length);
    if (wall) warehouseEditor.onSelectPartition?.(wall.id);
    else if (warehouseEditor.onSelectFloor) warehouseEditor.onSelectFloor({ x: Math.floor(point.x), y: Math.floor(point.y) });
    else warehouseEditor.onDeselect?.();
  }
  function selectAt(p: Point) {
    if (warehouseEditor) {
      const point = floorPoint(p);
      if (editor.activeTool !== "inspect") return;
      if (careScene) {
        const zoneId = (renderMode === "webgl" ? runtime.current?.pick(p.x / size.width * 2 - 1, 1 - p.y / size.height * 2) : null)
          ?? editor.zoneAt(point)?.id;
        if (zoneId && plan.zones.some(zone => zone.id === zoneId)) careScene.onSelect({ kind: "zone", id: zoneId });
        return;
      }
      if (warehouseEditor.singleTap) {
        if (inspectNearbyLamp(p)) return;
        const bounds = host.current?.getBoundingClientRect();
        // Reuse the polygon that is actually painted under the pointer. The
        // equipment editor's placement anchors can belong to a different cell.
        const footprint = bounds && document.elementFromPoint(bounds.left + p.x, bounds.top + p.y)
          ?.closest<SVGPolygonElement>("polygon[data-plan-crop-surface]");
        const floorZone = editor.zoneAt(groundPoint(p));
        const meshId = renderMode === "webgl" ? runtime.current?.pick(p.x / size.width * 2 - 1, 1 - p.y / size.height * 2) : null;
        const id = [footprint && host.current?.contains(footprint) ? footprint.dataset.planCropSurface : undefined, floorZone?.id, meshId, pickProjectedLamp(p)?.zoneId]
          .find(candidate => zones.some(zone => zone.id === candidate && zone.kind === "culture"));
        const crop = zones.findIndex(zone => zone.id === id);
        if (crop >= 0) openBedOrSelect(crop);
        else inspectFloor(point);
        return;
      }
      if (inspectNearbyLamp(p)) return;
      const id = renderMode === "webgl" ? runtime.current?.pick(p.x / size.width * 2 - 1, 1 - p.y / size.height * 2) : null;
      const index = zones.findIndex(zone => zone.id === id);
      if (index >= 0 && !warehouseEditor.onChooseCell && !warehouseEditor.placingBuddie) select(index);
      else inspectFloor(point);
      return;
    }
    const ground = unprojectFloor(p.x, p.y, camera, scale, size.width, size.height);
    const hit = (renderMode === "webgl" ? runtime.current?.pick(p.x / size.width * 2 - 1, 1 - p.y / size.height * 2) : null) ??
      layout.items.find(i => i.kind !== "partition" && Math.abs(ground.x - i.x) <= i.width / 2 && Math.abs(ground.z - i.z) <= i.depth / 2)?.id;
    const index = zones.findIndex(z => z.id === hit); if (index >= 0) onSelect(index);
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    const pointer = pointers.current.get(e.pointerId);
    if (!pointer) return;
    const p = local(e);
    const read = !dragged.current && pointers.current.size === 1 && dist(p, pointer.origin) <= 5;
    const edited = warehouseEditor && !pointer.deviceId && !pointer.bedId && editor.end(e.pointerId, p, floorPoint(p));
    pointers.current.delete(e.pointerId);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (pointer.bedId) {
      // A horizontal swipe may start on a bed sign. Open it only on a tap.
      const index = zones.findIndex(zone => zone.id === pointer.bedId);
      if (read && index >= 0) {
        e.preventDefault();
        suppressReleaseClick(e.clientX, e.clientY);
        openBedOrSelect(index);
      }
      return;
    }
    if (pointer.deviceId) {
      // A press on an appliance can become a camera gesture; only a stationary release inspects it.
      if (read && deviceTarget(document.elementFromPoint(e.clientX, e.clientY), p) === pointer.deviceId) {
        const id = pointer.deviceId;
        e.preventDefault();
        suppressReleaseClick(e.clientX, e.clientY);
        hitTargets.find(({ item }) => item.id === id)?.inspect?.(id);
      }
      return;
    }
    if (!read || edited) return;
    if (pbiTargeting) {
      if (!pointer.cell || pbiTargeting.busy) return;
      const released = document.elementFromPoint(e.clientX, e.clientY)?.closest<SVGPolygonElement>("[data-pbi-cell]");
      const sector = pbiTargeting.eligible.find(cell => roomSectorKey(cell) === pointer.cell);
      if (sector && released?.dataset.pbiCell === pointer.cell) pbiTargeting.onSelect(sector);
    } else if (!pointer.cell) {
      if (warehouseEditor?.singleTap && e.pointerType !== "mouse") {
        e.preventDefault();
        suppressReleaseClick(e.clientX, e.clientY);
        selectAt(p);
      } else if (warehouseEditor) inspectionReady.current = { point: p, endedAt: performance.now() };
      else selectAt(p);
    }
  }
  function cameraKey(e: KeyboardEvent<HTMLDivElement>) {
    if ((e.target as Element).closest("[data-plan-crop-hit], [data-room-treatment]")) return;
    if (careScene?.active && e.key === "Escape") return;
    if (careScene && (e.target as Element).closest("[data-care-zone-marker], [data-care-target-station]")) return;
    if (warehouseEditor && !(e.repeat && (e.key === "Enter" || e.key === " ")) &&
      editor.key(e.key, e.shiftKey, point => inspectFloor({ x: point.x + .5, y: point.y + .5 }))) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const c = { x: size.width / 2, y: size.height / 2 };
    if (e.key === "+" || e.key === "=") zoomBy(1.35);
    else if (e.key === "-") zoomBy(1 / 1.35);
    else if (e.key === "Home") resetView();
    else if (orbit && (e.key === "[" || e.key === "]")) stepOrbit(e.key === "]" ? 1 : -1);
    else if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) cameraGesture(c, { x: c.x + (e.key === "ArrowLeft" ? 45 : e.key === "ArrowRight" ? -45 : 0), y: c.y + (e.key === "ArrowUp" ? 45 : e.key === "ArrowDown" ? -45 : 0) }, 1);
    else return; e.preventDefault();
  }
  const receipt = event?.target && event.target.zoneId === event.zoneId ? event : null;
  const hasDelivery = receipt && delivered?.id === receipt.id && delivered.zoneId === receipt.zoneId;
  const staticResult = renderMode === "plan" || paused || reducedMotion;
  const deposit = staticResult ? receipt?.target : hasDelivery ? delivered.target : undefined;
  const broom = event?.gesture === "sweep" && staticResult
    ? projectRoomPoint(layout.entry.x, 0, layout.entry.z, camera, scale, size.width, size.height) : null;
  const cleaning = warehouseEditor?.cleaning && projectRoomPoint(layout.entry.x, .8, layout.entry.z, camera, scale, size.width, size.height);
  const supply = irrigationNetwork && projectRoomPoint(layout.entry.x + .55, .4, layout.entry.z, camera, scale, size.width, size.height);
  const chosenCell = warehouseEditor?.fixtureCell;
  const adjustments = chosenCell && warehouseEditor?.onChooseCell && !warehouseEditor.airTarget?.mount
    ? [[-1,0],[1,0],[0,-1],[0,1]].map(([dx,dy]) => {
        const dest = { x: chosenCell.x + dx, y: chosenCell.y + dy };
        const origin = roomMarker(chosenCell), target = roomMarker(dest);
        return { dest, dx, dy, angle: Math.atan2(target.y - origin.y,target.x - origin.x) };
      }) : [];
  const zoneButtons = <div id={stationsId} className={styles.posts} data-grow-posts="" data-collapsed={!warehouseEditor?.singleTap && zones.length > 4 && !stationsExpanded} role="group" aria-label="Postes de l’entrepôt">
      {zones.map((zone, i) => <button type="button" key={zone.id} data-grow-pick={zone.id} data-warehouse-zone-link={beds.length > 1 ? zone.id : undefined} data-warehouse-zone-chip={warehouseEditor ? zone.id : undefined} data-station-kind={zone.kind ?? "culture"}
        className={styles.stationChoice} aria-pressed={selected === zone.id} aria-label={[zone.name, zone.kind === "drying" ? "Séchoir" : zone.kind === "storage" ? "Stockage" : "Culture", zone.treatment?.name, zone.treatment?.status].filter(Boolean).join(" · ")}
        disabled={!!editor.drawing || !!warehouseEditor?.onChooseCell} onClick={() => select(i)}
        onKeyDown={warehouseEditor ? undefined : e => onKey(e, i)}>{selected === zone.id && <Check size={13} aria-hidden="true" />}{zone.name}{zone.treatment && <small className={styles.stationChoiceTreatment}>{zone.treatment.name} · {zone.treatment.status}</small>}</button>)}
    </div>;
  const equipmentButtons = <div className={styles.posts} role="group" aria-label="Choisir un équipement">
        {hitTargets.map(({ item, label, inspect, active }) => <button key={item.id} type="button" className={styles.stationChoice}
          aria-pressed={active} onClick={() => inspect?.(item.id)}>{label} · {item.x + 1}, {item.y + 1}</button>)}
      </div>;
  return <div data-grow-isometric="" className={styles.iso} data-warehouse-map-viewport={warehouseEditor ? "" : undefined}
    data-warehouse-iso-viewport={warehouseEditor ? "" : undefined}
      onPointerDownCapture={event => {
        const button = (event.target as Element).closest("button");
        controlPress.current = orbit && event.isPrimary && event.pointerType === "touch" && button && !button.disabled
          && !host.current?.contains(button) && event.currentTarget.contains(button)
          ? { button, id: event.pointerId, x: event.clientX, y: event.clientY } : null;
      }}
      onPointerCancelCapture={() => { controlPress.current = null; }}
      onPointerUpCapture={event => {
        // After a drag some mobile browsers drop the first compatibility click.
        // Honour a stationary tap on the original button exactly once.
        const press = controlPress.current;
        controlPress.current = null;
        if (!press || press.id !== event.pointerId || press.button.disabled
          || Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5
          || !press.button.contains(document.elementFromPoint(event.clientX, event.clientY))) return;
        event.preventDefault();
        press.button.click();
        suppressReleaseClick(event.clientX, event.clientY);
      }}>
    <div className={styles.isoFrame} ref={host} data-grow-camera="" data-orbit={orbit || undefined} data-placing-cell={!!warehouseEditor?.onChooseCell || undefined}
      data-yaw={((camera.yaw ?? 0) * 180 / Math.PI).toFixed(2)} data-zoomed={camera.zoom > 1} data-zoom={camera.zoom.toFixed(3)} data-pan-x={camera.x.toFixed(3)} data-pan-z={camera.z.toFixed(3)} data-renderer={renderMode}
      data-warehouse-overview={warehouseEditor?.managing === false || undefined} data-care-map={careScene ? "" : undefined}
      tabIndex={0} role="group" aria-label={warehouseEditor?.airTarget || warehouseEditor?.stationTarget || warehouseEditor?.handlingTarget
        ? "Emplacement de l’équipement. Toucher une case ou utiliser les flèches puis Entrée. Échap annule."
        : pbiTargeting ? pbiTargeting.requireConfirmation
          ? "Cases à traiter. Toucher une case hachurée pour vérifier la cible, ou utiliser la liste Case à traiter."
          : "Cases à traiter. Toucher une case hachurée pour y appliquer le produit, ou utiliser la liste Case à traiter."
          : editor.managing ? "Plan de l’entrepôt. Survoler une case pour la repérer. Sur écran tactile, toucher la même case deux fois pour afficher ses actions. Au clavier, utiliser les boutons et les listes."
          : "Vue de l’entrepôt. Toucher un poste pour le sélectionner. Pincer pour agrandir. Au clavier, utiliser plus, moins et les flèches."}
      data-warehouse-map={warehouseEditor ? "" : undefined} data-warehouse-iso-map={warehouseEditor ? "" : undefined}
      data-warehouse-editor-tool={warehouseEditor ? editor.activeTool : undefined} data-drawing={warehouseEditor ? !!editor.drawing : undefined}
      aria-describedby={warehouseEditor && !careScene ? stationsId + "-help" : undefined}
      onPointerDownCapture={previewDown} onPointerMoveCapture={previewMove}
      onPointerLeave={event => { if (event.pointerType === "mouse") markCell(null); }}
      onClickCapture={event => {
        if (!previewInspection || !event.detail || (event.target as Element).closest("[data-warehouse-context-arc], [data-room-direct-inspect]")) return;
        const tap = touchInspection.current;
        touchInspection.current = null;
        if (!tap || warehouseEditor?.singleTap) return;
        const key = tap.cell && cellKey(tap.cell);
        if (!tap.cancelled && (!key || key === armedCell.current)) { armedCell.current = null; return; }
        event.stopPropagation();
        inspectionReady.current = null;
        armedCell.current = tap.cancelled ? null : key;
        if (!tap.cancelled) warehouseEditor?.contextSelection?.onClose();
      }}
      onClick={warehouseEditor ? () => {
        setOpenTreatmentZone(null);
        const ready = inspectionReady.current;
        inspectionReady.current = null;
        if (ready && performance.now() - ready.endedAt < 1000) selectAt(ready.point);
      } : undefined}
      onKeyDown={cameraKey} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={e => {
        pointers.current.delete(e.pointerId); dragged.current = true; armedCell.current = null; touchInspection.current = null; markCell(null); if (warehouseEditor) editor.clearGesture();
      }}
      onLostPointerCapture={e => {
        if (e.target === e.currentTarget && pointers.current.delete(e.pointerId)) {
          dragged.current = true; if (warehouseEditor) editor.clearGesture();
        }
      }}>
      <canvas ref={canvas} data-grow-canvas="" className={styles.worldCanvas} aria-hidden="true" />
      <svg viewBox={"0 0 " + size.width + " " + size.height} className={styles.isoOverlay} aria-hidden="true" data-alt-plan={renderMode !== "webgl"}>
        <defs>
          <pattern id={stationsId + "-air-potential"} patternUnits="userSpaceOnUse" width={7} height={7}>
            <path d="M-1 1 1-1M0 7 7 0M6 8 8 6" stroke="#546248" strokeWidth="1" opacity=".72" />
          </pattern>
          <pattern id={stationsId + "-air-overlap"} patternUnits="userSpaceOnUse" width={7} height={7}>
            <path d="M-1 1 1-1M0 7 7 0M6 8 8 6M-1 6 1 8M0 0 7 7M6-1 8 1" stroke="#29453c" strokeWidth="1" opacity=".72" />
          </pattern>
        </defs>
        <polygon className={styles.floorFallback} points={projectedFootprint(shell.slab, camera, scale, size.width, size.height)} />
        {renderMode === "plan" && <Suspense fallback={null}><FallbackPlan profile={profile} position={fallbackPosition} targetId={actorTargetId} event={event} plan={plan} layout={layout} zones={zones} camera={camera}
          scale={scale} width={size.width} height={size.height}/></Suspense>}
        {shell.landmarks.map(id => {
          const at = shell.landmark(id), screen = projectRoomPoint(at.x, 0, at.z, camera, scale, size.width, size.height);
          return <circle key={id} data-grow-landmark={id} data-world-x={at.x} data-world-z={at.z} cx={screen.x} cy={screen.y} r={0}/>;
        })}
        {(editor.drawing || warehouseEditor?.onChooseCell) && <path className={styles.editorGrid} d={[
          ...Array.from({ length: layout.width + 1 }, (_, x) => gridLine(x, 0, x, layout.depth)),
          ...Array.from({ length: layout.depth + 1 }, (_, y) => gridLine(0, y, layout.width, y)),
        ].join("")} />}
        {layout.items.map(item => <polygon key={item.id} data-grow-footprint={item.id} data-kind={item.kind} data-world-x={item.x} data-world-z={item.z}
          data-width={item.width} data-depth={item.depth} data-rotation={item.rotation}
          data-selected={(item.kind === "partition" ? warehouseEditor?.selectedPartitionId : selected) === item.id}
          data-grow-bay={item.kind === "partition" ? undefined : item.id} data-grow-floor-zone={item.kind === "partition" ? undefined : item.id}
          data-plan-crop-surface={warehouseEditor?.singleTap && item.kind === "culture" ? item.id : undefined}
          data-buddie-target={warehouseEditor?.placingBuddie && item.kind === "culture" ? !warehouseEditor.lockedZoneIds?.includes(item.id) : undefined}
          data-warehouse-effect-zone={warehouseEditor?.effectZoneId === item.id || undefined}
          data-equipment-target={warehouseEditor?.targetZoneIds?.includes(item.id) || undefined}
          data-buddie-drop={warehouseEditor?.placingBuddie && warehouseEditor.buddieDrop?.zoneId === item.id ? warehouseEditor.buddieDrop.allowed ? "valid" : "invalid" : undefined}
          points={projectedFootprint(item, camera, scale, size.width, size.height)} />)}
        {directCropLabels && renderMode !== "loading" && !pbiTargeting && labels
          .filter(label => label.direct && label.id !== warehouseEditor?.lightingZoneId && dist(label, label.anchor) > 2)
          .map(({ id, x, y, anchor }) => <line key={id} x1={anchor.x} y1={anchor.y} x2={x} y2={y - 8}
            data-plan-label-leader={id} className={styles.cropLabelLeader} aria-hidden="true" />)}
        {careScene && layout.items.filter(item => item.kind === "culture").map(item => {
          const hovered = careScene.hover?.kind === "zone" && careScene.hover.id === item.id;
          const selected = careScene.selected?.kind === "zone" && careScene.selected.id === item.id;
          const compatible = careScene.compatible.includes(item.id);
          const working = careScene.statuses[item.id]?.tone === "working";
          return <polygon key={item.id} data-care-target-zone={item.id}
            data-care-target-state={hovered ? compatible ? "active" : "invalid" : selected ? "active" : working ? "working" : careScene.active && compatible ? "available" : undefined}
            points={projectedFootprint(item, camera, scale, size.width, size.height)}
            pointerEvents={careScene.active ? "all" : "none"}
            onPointerDown={event => event.stopPropagation()}
            onClick={event => { event.stopPropagation(); careScene.onSelect({ kind: "zone", id: item.id }); }} />;
        })}
        {securityCells.map(cell => <polygon key={cellKey(cell)} data-security-coverage-cell={cellKey(cell)}
          data-security-filmed={cell.filmed} points={footprint({ ...cell, width: 1, height: 1 })} />)}
        {lightingRows.filter(({ zone }) => zone.id !== lightingPreview?.id).map(({ zone, lamps }) => {
          const status = zones.find(item => item.id === zone.id);
          const state = !lamps.length ? "unlit" : !zone.active || status?.status === "paused" || status?.powered === false ? "paused" : "lit";
          const index = warehouseEditor?.lightingIndex;
          return <RoomLightingOverlay key={zone.id} zoneId={zone.id} lamps={lamps} state={state}
            showCoverage={warehouseEditor?.lightingZoneId === zone.id}
            stopped={warehouseEditor?.lightingZoneId === zone.id ? warehouseEditor.stoppedLightingIndices : undefined}
            lightingIndex={warehouseEditor?.lightingZoneId === zone.id && index !== undefined && index >= 0 && index < lamps.length ? index : undefined}
            flat={renderMode === "plan"} working={operatingCultures.has(zone.id) && state === "lit"} project={projectEquipment} zoom={camera.zoom} />;
        })}
        {lightingPreview && <RoomLightingOverlay zoneId={lightingPreview.id} lamps={getRoomLightingRows(lightingPreview)}
          state="preview" showCoverage flat={renderMode === "plan"} project={projectEquipment} zoom={camera.zoom} />}
        {reach.map(cell => {
          const key = cellKey(cell);
          const overlap = (reachCount.get(key) ?? 0) > 1;
          const projected = footprint({ ...cell, width: 1, height: 1 });
          return <g key={key} data-air-reach-cell={key} data-air-overlap={overlap || undefined}>
            <polygon className={styles.airReach} points={projected} />
            <polygon points={projected} style={{ fill: `url(#${stationsId}-air-${overlap ? "overlap" : "potential"})` }} />
          </g>;
        })}
        {airCoverage?.cells.map(cell => <polygon key={cellKey(cell)} data-air-coverage-cell data-covered={cell.placementId !== null}
          data-air-zone={cell.zoneId} data-air-device={cell.placementId ?? undefined}
          data-air-coverage-state={cell.placementId && (!focusedAir || cell.placementId === focusedAir.id) ? "served"
            : focusedReach.has(cellKey(cell)) ? "potential" : "unserved"}
          points={footprint({ ...cell, width: 1, height: 1 })} />)}
        {airAnchors.map(cell => <polygon key={cellKey(cell)} data-air-anchor-cell={cellKey(cell)}
          points={footprint({ ...cell, width: 1, height: 1 })} />)}
        {anchorPoints.map(({ cell, screen }) => <circle key={cellKey(cell)} data-air-anchor-point={cellKey(cell)}
          data-current={airCursor?.x === cell.x && airCursor?.y === cell.y || undefined} cx={screen.x} cy={screen.y} r={3.5} />)}
        {airlockFocused && <polygon data-airlock-protection="building"
          points={footprint({ x: 0, y: 0, width: layout.width, height: layout.depth })} />}
        {stationReach.map(cell => {
          const served = stationCells.has(cellKey(cell));
          const projected = footprint({ ...cell, width: 1, height: 1 });
          return <g key={cellKey(cell)}>
            <polygon data-station-reach-cell={cellKey(cell)} data-station-served={served} points={projected} />
            {!served && <polygon points={projected} style={{ fill: `url(#${stationsId}-air-potential)` }} />}
          </g>;
        })}
        {entrance && <polygon data-station-entrance={cellKey(entrance)} points={footprint({ ...entrance, width: 1, height: 1 })} />}
        {airWithReach.filter(({ item }) => !focusedAir || item.id === focusedAir.id).map(({ item, cells }) =>
          <RoomAirFlow key={item.id} item={item} cells={cells} project={projectEquipment} moving={animateActivity && runningAir.has(item.id) && item.id !== warehouseEditor?.airTarget?.id} />)}
        {selectionAnchor && <circle className={styles.contextAnchor} data-warehouse-context-anchor="" cx={selectionAnchor.x} cy={selectionAnchor.y} r={7} />}
        {linkedStation && plan.zones.filter(zone => linkedZoneIds.has(zone.id)).map(zone => {
          const origin = projectEquipment(linkedStation.x + .5, .12, linkedStation.y + .5);
          const destination = projectEquipment(zone.x + zone.width / 2, .12, zone.y + zone.height / 2);
          return <g key={zone.id} className={styles.stationLink} data-warehouse-linked-zone={zone.id}>
            <line x1={origin.x} x2={destination.x} y1={origin.y} y2={destination.y} />
            <circle cx={destination.x} cy={destination.y} r={5} />
          </g>;
        })}
        {irrigationNetwork && <RoomIrrigationNetwork network={irrigationNetwork} zones={plan.zones}
          stations={installedStations} project={projectEquipment} animate={animateActivity}
          previewStationId={stationPreview?.placement?.id} />}
        {supply && <g aria-hidden="true" data-irrigation-supply="" transform={`translate(${supply.x} ${supply.y})`}>
          <title>Point d’eau et de préparation</title>
          <path d="M-7 8v-9h4v-3h-2v-3h10v3H3v3h3v3H2v-1h-5v7Z" fill="#ecc773" stroke="#264943" strokeLinejoin="round" />
          <path d="M6 3.8c-3 3.5-2 5 0 5s3-1.5 0-5Z" fill="#bbebea" stroke="#264943" />
        </g>}
        {visibleAir.map(item => <g key={item.id} data-air-marker={item.id} data-air-mount={item.mount?.kind ?? "floor"} data-air-elevation={airAnchor(item)[1]}
          data-air-face={item.mount?.face} data-air-partition={item.mount?.partitionId}
          data-equipment-ghost={item.id === airPreview?.placement?.id || undefined}
          data-air-ghost={item.id === airPreview?.placement?.id || undefined}>
          <RoomAirModel item={item} project={projectEquipment} flat={renderMode === "plan"}
            running={runningAir.has(item.id) && item.id !== warehouseEditor?.airTarget?.id} animate={animateActivity} />
        </g>)}
        {warehouseEditor?.roomEquipment?.map(item => {
          const selected = warehouseEditor.roomEquipmentFocus === item.id;
          const position = roomMarker(item);
          const art = renderMode === "plan" && getKqWarehouseProductArtwork(item.code);
          const metres = getGrowRoomApplianceSize(item.code);
          const consoleOnStand = item.code.startsWith("SIM-CONTROL-");
          const side = (consoleOnStand ? metres.width : metres.height) * scale;
          const face = projectEquipment(item.x + .5, metres.height * (consoleOnStand ? .85 : .5), item.y + .5);
          return <g key={item.id} data-room-equipment-marker={item.code} data-room-equipment-id={item.id} aria-hidden="true" pointerEvents="none">
            {selected && item.footprint.map(cell => <polygon key={`${cell.x},${cell.y}`} data-room-effect-cell={item.id} data-room-effect-coordinate={cellKey(cell)}
              points={footprint({ ...cell, width: 1, height: 1 })} fill={`url(#${stationsId}-air-potential)`} stroke="#6b7050" />)}
            {selected && item.covered.map(cell => <polygon key={`${cell.x},${cell.y}`} data-room-effect-zone={cell.zoneId}
              points={footprint({ ...cell, width: 1, height: 1 })} fill="#d4ab53" fillOpacity=".62" stroke="#674c13" />)}
            {selected && <polygon points={footprint({ ...item, width: 1, height: 1 })} fill="none" stroke="#ffda75" strokeWidth={2} />}
            {art && consoleOnStand && <line x1={position.x} y1={position.y} x2={face.x} y2={face.y} stroke="#283d32" strokeWidth={Math.max(1,scale*.035)} />}
            {art && <image href={art.src} x={face.x - side / 2} y={face.y - side / 2} width={side} height={side} />}
          </g>;
        })}
        {visibleStations.map(item => {
          const ghost = item.id === stationPreview?.placement?.id;
          const tank = ghost ? undefined : irrigationNetwork?.stations.find(station => station.stationId === item.id);
          const running = tank?.status === "ready" && irrigationNetwork?.cycles.some(cycle => {
            const link = irrigationNetwork.zones.find(link => link.zoneId === cycle.zoneId);
            return cycle.stationId === item.id && cycle.status === "running" && link?.stationId === item.id
              && link.status === "connected" && tank.remainingLitres >= link.requiredLineUnits;
          });
          return <g key={item.id} data-station-marker={item.id} data-station-model={item.code} data-equipment-ghost={ghost || undefined}>
            <RoomStationModel item={item} project={projectEquipment}
              injector={tank?.injectorInstalled ?? warehouseEditor?.irrigationInjectorIds?.includes(item.id)}
              tank={tank} running={running} preparing={item.id === warehouseEditor?.irrigationPreparing && !ghost}
              animate={animateActivity} />
          </g>;
        })}
        {tcoPosition && (() => {
          const floor = projectEquipment(tcoPosition.x + .5, .02, tcoPosition.y + .5);
          const side = scale * getGrowRoomApplianceSize("TCO-11L").height;
          return <g data-tco-floor-marker="" data-x={tcoPosition.x} data-y={tcoPosition.y}>
            <title>Cuve TCO</title>
            {renderMode === "plan" && <image href="/placard/equipement/kit-tco-11l.webp" x={floor.x - side / 2} y={floor.y - side * .88} width={side} height={side} />}
          </g>;
        })()}
        {visibleHandling.map(item => {
          const floor = projectEquipment(item.x + .5, .02, item.y + .5);
          const side = scale * getGrowRoomApplianceSize(item.code).height;
          return <g key={item.code} data-handling-marker={item.code} data-x={item.x} data-y={item.y}
            data-equipment-ghost={handlingCursor?.code === item.code || undefined}>
            {renderMode === "plan" && <image href={getKqWarehouseProductArtwork(item.code)?.src} x={floor.x - side / 2} y={floor.y - side * .88} width={side} height={side} />}
          </g>;
        })}
        {wallCandidate ? <polygon data-warehouse-preview="" data-valid={!warehouseEditor?.partitionError}
          points={footprint({ ...wallCandidate, width: wallCandidate.axis === "x" ? wallCandidate.length : 1,
            height: wallCandidate.axis === "y" ? wallCandidate.length : 1 })} />
          : editor.cursorRectangle && <polygon data-warehouse-cursor="" data-staged={!!warehouseEditor?.fixtureCell || undefined} data-air-invalid={warehouseEditor?.invalidCell || !!airPreview?.error || !!stationPreview?.error || !!handlingIssue || undefined} points={footprint(editor.cursorRectangle)} />}
        {editor.preview && <polygon data-warehouse-preview="" data-valid={editor.valid} points={footprint(editor.preview)} />}
        {[...careStationMarkers].map(([stationId, { anchor, position }]) => dist(anchor, position) > 2
          && <line key={stationId} data-care-station-leader x1={anchor.x} x2={position.x} y1={anchor.y} y2={position.y} />)}
        {previewInspection && highlight && <polygon data-warehouse-highlight={cellKey(highlight)}
          points={footprint({ ...highlight, width: 1, height: 1 })} pointerEvents="none" />}
        {resizeHandle && <g data-warehouse-resize-handle="" transform={`translate(${resizeHandle.x} ${resizeHandle.y})`}>
          <circle r={12}/><path d="M-5 5 5-5 M0-5h5v5 M-5 0v5h5" />
        </g>}
        <KqGrowRoomCareOverlay layout={layout} zones={zones} camera={camera} scale={scale} {...size} flat={renderMode !== "webgl"}
          affected={affectedPlants} observations={observedSectors} eligible={pbiTargeting?.eligible} deposit={deposit} depositKind={receipt?.gesture === "pbi" ? "pbi" : "input"}
          pending={receipt && !deposit ? receipt.target : undefined}/>
        {broom && !cleaning && <g data-grow-static-gesture="sweep" className={styles.deposit} transform={`translate(${broom.x} ${broom.y})`}>
          <path d="m-8-3 15-22" stroke="#412f27" strokeWidth="4" strokeLinecap="round"/>
          <path d="m-8-3 15-22" stroke="#ca9a57" strokeWidth="2" strokeLinecap="round"/>
          <path d="m-13-7 11 6-3 5-14-6Z" fill="#e8bd65" stroke="#4d412e" strokeWidth="1.5"/>
          <path d="m-14-4-2 3m5-2-2 3m5-1-2 3" stroke="#966934" strokeWidth="1.3"/>
        </g>}
        {cleaning && <g data-cleaning-activity={warehouseEditor?.cleaning} className={styles.cleaningActivity} transform={`translate(${cleaning.x} ${cleaning.y})`}>
          <circle r={12} />
          <BrushCleaning x={-8} y={-8} size={16} />
        </g>}
        {markerButtons.map(({ id, anchor, direction, location }) => <g key={id} className={styles.securityLeader}>
          {dist(anchor, location) > 2 && <line x1={anchor.x} y1={anchor.y} x2={location.x} y2={location.y} />}
          {direction && <line x1={anchor.x} y1={anchor.y} x2={direction.x} y2={direction.y} />}
          <circle cx={anchor.x} cy={anchor.y} r={2.8} />
        </g>)}
      </svg>
      {tcoPosition && warehouseEditor?.onOpenTco && !warehouseEditor.onChooseCell && !careScene?.active && (() => {
        const marker = projectEquipment(tcoPosition.x + .5, getGrowRoomApplianceSize("TCO-11L").height * .55, tcoPosition.y + .5);
        if (marker.x < 22 || marker.x > size.width - 22 || marker.y < 22 || marker.y > size.height - 22) return null;
        return <button type="button" className={styles.equipmentHotspot} style={{ left: marker.x, top: marker.y }}
          data-tco-floor-hit="" aria-label="Ouvrir l’atelier TCO"
          onPointerDown={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}
          onClick={event => { event.stopPropagation(); warehouseEditor.onOpenTco?.(); }} />;
      })()}
      {markerButtons.map(({ id, location, label, bearingGlyph, alarm, action }) => {
        const Icon = alarm ? Siren : Camera;
        return <button key={id} type="button" className={styles.securityMarker} style={{ left: location.x, top: location.y }}
          aria-label={label} aria-pressed={alarm ? undefined : security?.selectedCameraId === id}
          data-security-camera-hit={alarm ? undefined : id} data-security-alarm-hit={alarm || undefined}
          onPointerDown={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}
          onClick={event => { event.stopPropagation(); action(); }}><Icon size={16} aria-hidden="true" />{bearingGlyph && <span aria-hidden="true">{bearingGlyph}</span>}</button>;
      })}
      {canInspectLighting &&
        lightingRows.map(({ zone, lamps }) => {
          const lamp = lamps[Math.floor(lamps.length / 2)];
          if (!lamp) return null;
          const center = projectLightingHit(lamp, projectEquipment);
          if (center.x < 22 || center.x > size.width - 22 || center.y < 22 || center.y > size.height - 22
            || hitTargets.some(hit => dist(hit.center, center) < 27)) return null;
          return <button key={zone.id} type="button" className={styles.equipmentHotspot} style={{ left: center.x, top: center.y }}
            aria-label={`Examiner l’éclairage · ${zones.find(item => item.id === zone.id)?.name ?? zone.name}`}
            aria-pressed={zone.id === warehouseEditor?.lightingZoneId} data-lighting-hit={zone.id} data-inspect-x={lamp.center.x} data-inspect-y={lamp.center.y}
            data-lighting-hotspot-selected={zone.id === warehouseEditor?.lightingZoneId && lamp.index === warehouseEditor?.lightingIndex || undefined}
            onPointerDown={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}
            onClick={event => {
              event.stopPropagation();
              const bounds = host.current?.getBoundingClientRect();
              if (event.detail > 0 && bounds && inspectNearbyLamp({ x: event.clientX - bounds.left, y: event.clientY - bounds.top })) return;
              warehouseEditor?.onInspectLighting?.(zone.id);
            }} />;
        })}
      {hitTargets.filter(({ item }) => roomMarkerIds.has(item.id)).map(({ item, center, active, label, inspect }) => {
        if (center.x < 0 || center.x > size.width || center.y < 0 || center.y > size.height) return null;
        const appliance = appliances.find(device => device.id === item.id);
        const metres = appliance && getGrowRoomApplianceSize(appliance.code);
        return <button key={`body-${item.id}`} type="button" className={styles.equipmentBodyHit}
          style={{ left: center.x, top: center.y, ...(metres && {
            width: Math.max(24, scale * Math.hypot(metres.width, metres.depth)),
            height: Math.max(24, scale * metres.height),
          }) }} data-warehouse-equipment-hit={appliance?.id} data-room-direct-inspect={appliance ? true : undefined}
          tabIndex={roomHotspots.has(item.id) ? -1 : 0}
          data-device-body-hit={item.id} aria-label={`Ouvrir la fiche · ${label}`} aria-pressed={active}
          onKeyDown={event => {
            if (event.key === "Escape" && active && appliance) { event.preventDefault(); event.stopPropagation(); inspect?.(item.id); }
            else if (event.key !== "Escape") event.stopPropagation();
          }}
          onClick={event => { event.stopPropagation(); if (!event.detail) inspect?.(item.id); }} />;
      })}
      {hitTargets.map(({ item, center, active, label, inspect }) => {
        const position = roomHotspots.get(item.id) ?? careStationMarkers.get(item.id)?.position ?? center;
        if (roomMarkerIds.has(item.id) && !roomHotspots.has(item.id)) return null;
        const shifted = roomMarkerIds.has(item.id) && dist(position, center) > 2;
        if (position.x < 22 || position.x > size.width - 22 || position.y < 22 || position.y > size.height - 22) return null;
        return <button key={item.id} type="button" className={styles.equipmentHotspot} style={{ left: position.x, top: position.y }}
          aria-label={`Actions · ${label} · colonne ${item.x + 1}, ligne ${item.y + 1}`} aria-pressed={active || selection?.id === item.id}
          data-warehouse-equipment-hit={item.id} data-room-direct-inspect={roomMarkerIds.has(item.id) || undefined} data-room-equipment-hotspot={shifted || undefined} data-inspect-x={item.x} data-inspect-y={item.y}
          data-care-target-station={careScene && "code" in item && item.code === "SIM-WATER-03" ? item.id : undefined}
          data-care-station-active={careScene?.compatibleStations.includes(item.id) || undefined}
          data-care-station-hovered={careScene?.hover?.kind === "station" && careScene.hover.id === item.id || undefined}
          onPointerDown={roomMarkerIds.has(item.id) ? undefined : event => event.stopPropagation()} onKeyDown={event => {
            if (event.key === "Escape" && roomMarkerIds.has(item.id) && (active || selection?.id === item.id)) {
              event.preventDefault(); event.stopPropagation(); inspect?.(item.id); return;
            }
            if (!careScene || event.key !== "Escape") event.stopPropagation();
          }}
          onClick={event => { event.stopPropagation(); if (!roomMarkerIds.has(item.id) || !event.detail) inspect?.(item.id); }}>{shifted && <span className={styles.roomEquipmentDot} aria-hidden="true">◎</span>}{careScene && "code" in item && item.code === "SIM-WATER-03" && <Droplets size={18} aria-hidden="true" />}</button>;
      })}
      {careScene && renderMode !== "loading" && labels.filter(label => plan.zones.some(zone => zone.id === label.id)).map(label => {
        const status = careScene.statuses[label.id];
        const name = plan.zones.find(zone => zone.id === label.id)?.name;
        const number = String(label.index + 1).padStart(2, "0");
        return <button key={label.id} type="button" className={styles.careMarker} style={{ left: label.x, top: label.y }}
          data-care-zone-marker={label.id} data-care-target-zone={label.id} data-care-zone-tone={status?.tone}
          aria-label={[name, status?.label].filter(Boolean).join(" · ")}
          onPointerDown={event => event.stopPropagation()}
          onClick={event => { event.stopPropagation(); careScene.onSelect({ kind: "zone", id: label.id }); }}>
          <strong>{number}</strong>{status && <span>{status.label}{status.progress && <CareProgress {...status.progress} />}</span>}
        </button>;
      })}
      {!careScene && renderMode !== "loading" && !pbiTargeting && labels.filter(label => label.id !== warehouseEditor?.lightingZoneId).map(label => {
        const zoneIndex = zones.findIndex(zone => zone.id === label.id);
        const point = { left: label.x, top: label.y };
        const direct = warehouseEditor?.singleTap && zoneIndex >= 0 && zones[zoneIndex].kind === "culture";
        const content = <span className={styles.isoLabel} data-grow-zone-label={label.id} data-selected={label.selected}
          style={{ ...(direct ? {} : point), backgroundColor: getKqZonePalette(label.index).color }}>
          {String(label.index + 1).padStart(2, "0")}{label.portrait && <span className={styles.zonePortrait} style={{ backgroundImage: `url("${label.portrait}")` }} />}
          {!label.treatment && label.waterLabel && label.waterLabel !== "Eau suffisante" && <small className={styles.waterLabel}>◈ {label.waterLabel}</small>}
          {!direct && label.treatment && <small className={styles.waterLabel}>{label.treatment.status}</small>}
        </span>;
        if (!direct) return <span key={label.id} aria-hidden="true">{content}</span>;
        const zone = zones[zoneIndex];
        const expanded = openTreatmentZone === label.id;
        const detailsId = `${treatmentPanelId}-${label.index}`;
        return <span key={label.id}><button type="button" className={styles.cropHotspot} style={point} aria-label={[`Mon bac · ${zone.name}`, zone.treatment?.name, zone.treatment?.status].filter(Boolean).join(" · ")}
          aria-haspopup="dialog" data-plan-crop-hit={zone.id}
          onClick={event => {
            event.stopPropagation();
            if (!event.detail) openBedOrSelect(zoneIndex);
          }}>{content}</button>
          {label.treatment && <span className={styles.treatmentPin}
            style={{ left: Math.max(55, Math.min(size.width - 55, label.x)), top: label.y + 15 }}
            data-expanded={expanded} data-pending={label.treatment.pending} data-room-treatment={label.id}
            onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
            <button type="button" data-room-treatment-toggle aria-expanded={expanded} aria-controls={detailsId}
              aria-label={`Soin du bac ${String(label.index + 1).padStart(2, "0")} · ${label.treatment.status}`}
              onClick={() => setOpenTreatmentZone(expanded ? null : label.id)}
              onKeyDown={event => { if (expanded && event.key === "Escape") { event.stopPropagation(); setOpenTreatmentZone(null); } }}>
              <span>{label.treatment.pending && <Clock3 size={11} aria-hidden="true" />}{label.treatment.status}<ChevronDown size={11} aria-hidden="true" /></span>
            </button>
            <small id={detailsId} hidden={!expanded} className={styles.treatmentDetails}>{label.treatment.name}</small>
          </span>}
        </span>;
      })}
      {!careScene && !pbiTargeting && renderMode !== "loading" && warehouseEditor?.cycleAlerts?.map(alert => {
        const item = layout.items.find(item => item.id === alert.zoneId);
        if (!item) return null;
        const point = projectEquipment(item.x, 1.65, item.z);
        if (point.x < 0 || point.x > size.width || point.y < -20 || point.y > size.height) return null;
        const left = Math.max(71, Math.min(size.width - 71, point.x));
        const top = [Math.max(48, point.y), Math.max(48, point.y - 51), Math.min(size.height - 4, point.y + 51)]
          .find(y => y >= 48 && cycleMarkerPositions.every(other => Math.abs(other.x - left) >= 145 || Math.abs(other.y - y) >= 48));
        if (top === undefined) return null; // Every alert is still available in the queue.
        cycleMarkerPositions.push({x:left,y:top});
        return <button key={alert.zoneId} type="button" className={styles.cycleAlertMarker}
          style={{left, top}}
          data-cycle-alert-marker={alert.zoneId} aria-label={alert.label + " · " + (zones.find(zone => zone.id === alert.zoneId)?.name ?? "Zone")}
          onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}
          onClick={event => { event.stopPropagation(); warehouseEditor.onOpenCycleAlert?.(alert); }}>
          <Clock3 size={15} aria-hidden="true" />{alert.label}
        </button>;
      })}
      {orbit && <span className={styles.orbitReadout} aria-hidden="true">
        <RotateCw size={13} />{camera.yaw ? (Math.round(camera.yaw * 180 / Math.PI) % 360 + 360) % 360 : 360}°
      </span>}
      <span hidden ref={proxy} data-grow-actor={profile ? "player" : "visitor"} />
      {selection && selectionAnchor && <KqContextArc key={selection.id} selection={selection} position={selectionAnchor}
        width={size.width} height={size.height} />}
    </div>
    {warehouseEditor?.placementControls}
    <div className={styles.cameraBar} data-orbit-tools={orbit || undefined}>
      {orbit && <div className={styles.tools} role="group" aria-label="Rotation à 360 degrés">
        <button type="button" aria-label="Pivoter à gauche" data-grow-rotate="left" onClick={() => stepOrbit(-1)}><RotateCcw size={18} /></button>
        <button type="button" aria-label="Pivoter à droite" data-grow-rotate="right" onClick={() => stepOrbit(1)}><RotateCw size={18} /></button>
      </div>}
      <span>{layout.width} × {layout.depth} m{renderMode === "plan" ? " · Vue illustrée" : ""}
        {cleaning && ` · ${warehouseEditor?.cleaning === "vacuum" ? "Aspiration" : "Lavage"} en cours`}
        {event?.viaSupply && event.carePhase === "travel" && " · Trajet par le point d’eau"}
        {warehouseEditor?.irrigationPreparing && " · Mélange en préparation"}</span>
      <div className={styles.tools}>
        <button data-grow-zoom-out="" type="button" disabled={camera.zoom <= 1.001} aria-label="Dézoomer" onClick={() => zoomBy(1 / 1.4)}><Minus size={16} /></button>
        <button data-grow-zoom-in="" type="button" disabled={camera.zoom >= 5.999} aria-label="Zoomer" onClick={() => zoomBy(1.4)}><Plus size={16} /></button>
        <button data-grow-reset="" type="button" aria-label="Revenir à la vue générale" onClick={resetView}><Focus size={16} /></button>
        {onTogglePause && <button type="button" aria-label={paused ? "Reprendre l’animation de l’entrepôt" : "Mettre l’animation de l’entrepôt en pause"}
          aria-pressed={paused} onClick={onTogglePause}>{paused ? <Play size={15} /> : <Pause size={15} />}</button>}
      </div>
    </div>
    {adjustments.length > 0 && <div className={styles.nudge} role="group" aria-label="Ajuster d’une case">
      <span>Ajuster</span>
      {adjustments.map(({ dest, dx, dy, angle }) => <button key={cellKey(dest)} type="button" className={styles.stationChoice}
        data-cell-step={cellKey(dest)} disabled={editor.disabled || !editor.inside(dest)}
        aria-label={dx ? dx < 0 ? "Colonne précédente" : "Colonne suivante" : dy < 0 ? "Ligne précédente" : "Ligne suivante"}
        onClick={() => warehouseEditor?.onChooseCell?.(dest)}>
        <ArrowRight size={18} style={{ transform: `rotate(${angle}rad)` }} />
      </button>)}
    </div>}
    <WarehouseEditControls room={editor} focusMap={focusMap} />
    {beds.length > 0 && <section className={styles.bedAccess} data-warehouse-bed-access aria-label="Accès aux bacs">
      <strong><Sprout size={19} aria-hidden="true" />{beds.length === 1 ? "Mon bac" : "Mes bacs"}</strong>
      <div className={styles.bedLinks}>
        {beds.map(zone => {
          const index = plan.zones.findIndex(item => item.id === zone.id);
          const color = getKqZonePalette(index).color;
          return <div key={zone.id} className={styles.bedLink}>
            <button type="button" data-warehouse-bed-link={zone.id} className={styles.bedEnter}
              aria-label={`Ouvrir mon bac · ${zone.name} · ${zone.areaM2} m²`} aria-haspopup="dialog"
              onClick={() => warehouseEditor?.onOpenBed?.(zone.id)}>
              <span style={{ backgroundColor: color }}><Sprout size={16} aria-hidden="true" /></span>
              <span>{zone.name}<small>{zone.areaM2} m²</small></span><ArrowUpRight size={16} aria-hidden="true" />
            </button>
            {beds.length === 1 && <button type="button" className={styles.bedActions} data-warehouse-zone-link={zone.id}
              aria-label={`Actions de la ${zone.name}`} aria-haspopup="dialog"
              onClick={() => select(zones.indexOf(zone))}><Ellipsis size={18} /></button>}
          </div>;
        })}
      </div>
    </section>}
    {(airCoverage || focusedStation) && <ul className={styles.coverageLegend} aria-label="Légende de la couverture">
      {airlockFocused && <li><span data-swatch="airlock" />Tout l’entrepôt protégé par le sas</li>}
      {irrigation && irrigationNetwork && <li><span data-swatch="served" />Liaisons raccordées sur le plan</li>}
      {(airCoverage || irrigation && !irrigationNetwork) && <><li><span data-swatch="served" />Surface servie</li>
        <li><span data-swatch="potential" />Portée possible</li></>}
      {airCoverage && <li><span data-swatch="unserved" />Culture non desservie</li>}
      {airCoverage && hasOverlap && <li><span data-swatch="overlap" />Portées superposées</li>}
    </ul>}
    {securityCoverage && <ul className={styles.coverageLegend} aria-label="Légende de la couverture des caméras">
      <li><span data-swatch="filmed" />{focusedCamera && cameras ? `Caméra ${cameras.indexOf(focusedCamera) + 1} · ` : ""}
        {focusedCamera?.placement === null ? "En réserve" : `${securityCoverage.visible.size} m² filmés`}</li>
      {securityCoverage.zones.some(zone => zone.covered < zone.area) && <li><span data-swatch="unfilmed" />Culture hors champ</li>}
    </ul>}
    {warehouseEditor && !careScene && <p id={stationsId + "-help"} className={styles.editorHint} role="status" data-compact-hint={orbit && !equipmentNotice && !warehouseEditor.interactionHint && !editor.managing && beds.length > 0 || undefined}>
      {equipmentNotice ?? warehouseEditor.interactionHint ?? (editor.preview
        ? `${editor.preview.width} × ${editor.preview.height} m · ${editor.preview.width * editor.preview.height} m²${editor.valid ? "" : " · Chevauchement"}`
        : editor.notice || (editor.drawing
          ? "Touche pour prévisualiser 1 m². Glisse pour tracer une surface. Au clavier, marque les deux coins avec Entrée et les flèches."
          : editor.activeTool === "move" ? "Glisse la zone ou déplace-la avec les flèches."
          : editor.activeTool === "resize" ? "Glisse la poignée ou ajuste la surface avec les flèches."
          : editor.managing ? "Survole une case, puis clique pour voir ses actions. Au toucher, le premier appui souligne le m², le second ouvre ses actions."
          : beds.length ? "Touche un bac pour l’ouvrir. Glisse pour tourner la vue, pince pour zoomer."
          : zones.length ? warehouseEditor.singleTap ? "Touche un bac ou un appareil pour ouvrir sa fiche." : "Sélectionne un poste dans la vue ou dans la liste." : "Ouvre Aménager pour choisir ton premier équipement."))}
    </p>}
    {warehouseEditor?.singleTap ? ((zones.length > 0 || hitTargets.length > 0) && <details className={styles.equipmentList} data-plan-access-list>
      <summary>{beds.length ? "Gérer les zones et le matériel" : "Liste du plan"}</summary>
      {zones.length > 0 && zoneButtons}
      {hitTargets.length > 0 && equipmentButtons}
      {canInspectLighting && <div className={styles.posts} role="group" aria-label="Éclairage">
        {lightingRows.filter(row => row.lamps.length > 0).map(({ zone }) => <button key={zone.id} type="button" className={styles.stationChoice}
          onClick={() => warehouseEditor.onInspectLighting?.(zone.id)}>Éclairage · {zones.find(item => item.id === zone.id)?.name ?? zone.name}</button>)}
      </div>}
    </details>) : <>
    {zones.length > 4 && !careScene && !pbiTargeting && !warehouseEditor?.onChooseCell && !editor.drawing && <button type="button" data-grow-toggle-posts="" className={`${styles.stationChoice} ${styles.stationDisclosure}`}
      aria-expanded={stationsExpanded} aria-controls={stationsId} onClick={() => setStationsExpanded(!stationsExpanded)}>
      {zones.length} postes <ChevronDown size={16} aria-hidden="true"/>
    </button>}
    {zones.length > 0 && !careScene && !pbiTargeting && !warehouseEditor?.onChooseCell && !editor.drawing && zoneButtons}
    {!careScene && !!hitTargets.length && <details className={styles.equipmentList}>
      <summary>Équipements sur le plan</summary>{equipmentButtons}
    </details>}
    </>}
    {editor.managing && warehouseEditor?.onSelectPartition && !!plan.partitions?.length && <div className={styles.posts} role="group" aria-label="Parois de l’entrepôt">
      {plan.partitions.map((wall, i) => <button key={wall.id} type="button" className={styles.stationChoice}
        data-warehouse-partition={wall.id} disabled={editor.disabled || !!editor.drawing || !!warehouseEditor.onChooseCell} aria-pressed={wall.id === warehouseEditor.selectedPartitionId}
        onClick={() => warehouseEditor.onSelectPartition?.(wall.id)}>Paroi {i + 1} · {wall.length} m</button>)}
    </div>}
    {!editor.managing && <p ref={warning} hidden className={styles.blocked} role="status" />}
    {activeItem && <span hidden data-selected-world-id={activeItem.id} />}
  </div>;
}
