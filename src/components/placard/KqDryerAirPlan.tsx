"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { getKqDryerAppliance, getKqDryerAppliances, normalizeKqDryerSwitches } from "@/lib/kq-dryer-appliances";
import { getKqDryerAirCells, getKqDryerFanCoverage, projectKqDryerAir } from "@/lib/kq-dryer-airflow";
import { KQ_DRYING_METHODS, type KqDryingMethod } from "@/lib/kq-drying-method";
import { getKqWarehouseProductArtwork } from "@/lib/kanab-quest-warehouse-product-artwork";
import { getKqPostHarvestDimensions, type KqWarehouseServiceZone, type KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import { createKqDryerPlanProjection, previewKqPostHarvestObjectMove, type KqDryerCell } from "@/lib/kq-dryer-plan-placement";
import { KqDryerDisclosureHeading } from "./KqDryerDisclosureHeading";
import type { KqDryerRoomForecast } from "@/lib/kq-dryer-room-forecast";
import { KqDryerHumidityPlot } from "./KqDryerHumidityPlot";
import { KQ_DRYER_RH_TARGET } from "@/lib/kq-dryer-humidity";
import { KQ_DRYER_AMBIENT_C } from "@/lib/kanab-quest-drying-climate";
import { getKqDryerHeatCoverage, getKqDryerHeatCoveragePermille } from "@/lib/kq-dryer-heat";
import { KqDryerMachineDrawing } from "./KqDryerMachineDrawing";
import type { KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { getKqStorageLotIdentities } from "@/lib/kq-storage-lot-identity";
import { getKqStorageCellStatus, getKqStorageCellView, KQ_STORAGE_CELL_STATUS_LABELS } from "@/lib/kq-storage-cell-view";
import { KqStorageStatusGlyph } from "./KqStorageStatusMark";
import { KqStorageCellDetails } from "./KqStorageCellDetails";
import { KqStorageFixtureDrawing } from "./KqStorageFixtureDrawing";
import { getKqStorageFixtureVisual } from "@/lib/kq-storage-fixture-visual";
import { KqDryerFluxMarks } from "./KqDryerFluxMarks";
import styles from "./KqWarehousePostHarvest.module.css";

export type KqDryerMoveConfirmation = {
  onSave: () => void; onCancel: () => void; pending: boolean; disabled: boolean; uncertain: boolean; error?: string;
};

export function KqDryerAirPlan({ state, installedState = state, kind = "drying", disabled, onMove, confirmation, storage, onOpenStorageLot, storagePlanView, locateStorageCell, trial, onTrialMethod, onTrialGrams, roomForecast }: {
  state: KqWarehouseState; installedState?: KqWarehouseState; kind?: "drying" | "storage"; disabled: boolean; onMove?: (id: string, cell: KqDryerCell) => boolean;
  confirmation?: KqDryerMoveConfirmation;
  storage?: KqStorageSnapshot | null;
  onOpenStorageLot?: (id: string, cellId: string) => void;
  storagePlanView?: ReturnType<typeof getKqStorageCellView>;
  locateStorageCell?: { id: string };
  trial?: { method: KqDryingMethod; methods: KqDryingMethod[]; grams: number; capacity: number };
  onTrialMethod?: (method: KqDryingMethod) => void;
  onTrialGrams?: (grams: number) => void;
  roomForecast?: KqDryerRoomForecast;
}) {
  const titleId = useId();
  const patternId = useId();
  const floorPatternId = useId();
  const heatPatternId = useId();
  const flowMarkersId = useId();
  const [moveMode, setMoveMode] = useState(false);
  const [inspectedId, setInspectedId] = useState<string>();
  const storageView = useMemo(() => kind === "storage" ? storagePlanView ?? getKqStorageCellView(installedState.serviceZones ?? [], storage) : null, [kind, installedState.serviceZones, storage, storagePlanView]);
  const lotIdentities = useMemo(() => getKqStorageLotIdentities(storage?.lots ?? []), [storage]);
  const incompleteStorage = !!storageView && (storageView.unknownLots || storageView.unmappedUnits > 0);
  const statuses = new Set(storageView?.cells.map(cell => getKqStorageCellStatus(cell,storageView.hasInventory,incompleteStorage)));
  const inspecting = kind === "storage" && !moveMode;
  const inspected = inspecting ? storageView?.cells.find(cell => cell.id === inspectedId) : undefined;
  const [pickedObject, setPickedObject] = useState<string | null>(null);
  const [lastMoved, setLastMoved] = useState<string>();
  const [target, setTarget] = useState<KqDryerCell | null>(null);
  const [message, setMessage] = useState("");
  const drag = useRef<{ pointerId: number; zoneId: string; x: number; y: number; dx: number; dy: number; moved: boolean } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const storageSheet = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const targetExists = !!storageView?.cells.some(cell => cell.id === locateStorageCell?.id);
  const focusedLocation = useRef<typeof locateStorageCell>(undefined);
  useEffect(() => {
    if (!locateStorageCell || !targetExists) return;
    const frame = requestAnimationFrame(() => {
      setMoveMode(false);
      setPickedObject(null);
      setTarget(null);
      setMessage("");
      setInspectedId(locateStorageCell.id);
    });
    return () => cancelAnimationFrame(frame);
  }, [locateStorageCell, targetExists]);
  useEffect(() => {
    if (!locateStorageCell || moveMode || inspectedId !== locateStorageCell.id || focusedLocation.current === locateStorageCell) return;
    const cell = svg.current?.querySelector<SVGPolygonElement>("[data-storage-inspect-cell][data-selected]");
    if (cell?.dataset.storageInspectCell !== locateStorageCell.id) return;
    // The effect runs after React has committed the selected polygon, not after an estimated frame count.
    focusedLocation.current = locateStorageCell;
    cell.focus({ preventScroll: true });
    viewport.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [inspectedId, locateStorageCell, moveMode, targetExists]);

  const { columns, rows } = getKqPostHarvestDimensions(state, kind);
  const projection = createKqDryerPlanProjection(columns, rows);
  const { point, width, height } = projection;
  const p = (column: number, row: number, lift = 0) => {
    const { x, y } = point(column, row);
    return `${x},${y - lift}`;
  };
  const cellShape = ({ x, y }: KqDryerCell, w = 1, h = 1) => `${p(x,y)} ${p(x+w,y)} ${p(x+w,y+h)} ${p(x,y+h)}`;
  // Unsaved buys/replacements never become real objects on the plan. A saved
  // object may still follow its new position while the player moves it.
  const layout = { ...state, serviceZones: installedState.serviceZones?.map(saved =>
    state.serviceZones?.find(zone => zone.id === saved.id && zone.deviceCode === saved.deviceCode) ?? saved) };
  const fixtures = layout.serviceZones?.filter(zone => zone.kind === kind) ?? [];
  const selectedZone = fixtures.find(zone => zone.id === pickedObject);
  const canMove = !!onMove && !disabled && !inspecting;
  const active = !!selectedZone && canMove;
  const preview = active && target && selectedZone ? previewKqPostHarvestObjectMove(state, selectedZone.id, target, kind) : null;
  const viewed = preview && selectedZone && target ? { ...layout, serviceZones: layout.serviceZones?.map(zone =>
    zone.id === selectedZone.id ? { ...zone, ...target } : zone) } : layout;
  const method = trial?.method;
  const fittings = viewed.serviceZones?.filter(zone => zone.kind === kind) ?? [];
  const settings = kind === "drying" && viewed.dryingClimate ? normalizeKqDryerSwitches(viewed.dryingClimate, getKqDryerAppliances(viewed)) : undefined;
  const cells = settings ? getKqDryerAirCells(viewed, settings) : [];
  const shownFan = fittings.find(zone => getKqDryerAppliance(zone.deviceCode)?.control === "airflow");
  const extractor = fittings.find(zone => getKqDryerAppliance(zone.deviceCode)?.control === "exhaust");
  const coverage = settings ? getKqDryerFanCoverage(viewed, settings, { columns, rows }) : [];
  const heatOn = !!settings?.heat && (settings.temperatureC ?? KQ_DRYER_AMBIENT_C) > KQ_DRYER_AMBIENT_C;
  const targetC = heatOn ? settings?.temperatureC : KQ_DRYER_AMBIENT_C;
  const heatPreview = getKqDryerAppliance(selectedZone?.deviceCode)?.control === "heat" && !heatOn;
  const heatView = heatPreview && settings ? { ...viewed, dryingClimate: { ...settings, heat: true, temperatureC: KQ_DRYER_AMBIENT_C + 1 } } : viewed;
  const heat = kind === "drying" ? getKqDryerHeatCoverage(heatView, { columns, rows }) : [];
  const heatedSupports = heat.length ? getKqDryerHeatCoveragePermille(heatView, { columns, rows }) : 0;

  const estimate = trial ? projectKqDryerAir(viewed, trial.method, trial.grams, trial.capacity) : null;

  function cellAt(clientX: number, clientY: number) {
    const matrix = svg.current?.getScreenCTM();
    if (!matrix || !svg.current) return null;
    const cursor = svg.current.createSVGPoint();
    cursor.x = clientX; cursor.y = clientY;
    const local = cursor.matrixTransform(matrix.inverse());
    return projection.cell(local.x, local.y);
  }
  function inspectStorageCell(id: string) {
    setInspectedId(id);
    requestAnimationFrame(() => {
      storageSheet.current?.focus({ preventScroll: true });
      storageSheet.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
  }
  function focusObject(zoneId?: string) {
    const button = Array.from(viewport.current?.querySelectorAll<HTMLButtonElement>("[data-dryer-object-handle]") ?? [])
      .find(item => item.dataset.dryerObjectHandle === zoneId);
    button?.focus({ preventScroll: true });
  }
  function stopSelecting() {
    setPickedObject(null); setTarget(null); setMessage("");
  }
  function choose(zoneId: string) {
    setPickedObject(zoneId); setTarget(null); setMessage("");
  }
  function place(zoneId: string, cell: KqDryerCell | null) {
    if (!canMove) return;
    if (!cell) { setMessage("Choisis un emplacement dans la pièce."); setTarget(null); return; }
    if (!onMove?.(zoneId, cell)) { setMessage("Emplacement occupé ou hors du plan."); setTarget(cell); return; }
    setLastMoved(zoneId); stopSelecting(); focusObject(zoneId);
  }
  function beginDrag(event: PointerEvent<HTMLButtonElement>, zone: KqWarehouseServiceZone) {
    if (!canMove || !event.isPrimary || event.button !== 0) return;
    const matrix = svg.current?.getScreenCTM();
    const anchor = point(zone.x + .5, zone.y + .5);
    const screen = matrix ? new DOMPoint(anchor.x, anchor.y).matrixTransform(matrix) : {x:event.clientX,y:event.clientY};
    drag.current = { pointerId: event.pointerId, zoneId: zone.id, x: event.clientX, y: event.clientY,
      dx: event.clientX - screen.x, dy: event.clientY - screen.y, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function trackDrag(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId || !canMove) return;
    if (!current.moved && Math.hypot(event.clientX - current.x, event.clientY - current.y) < 6) return;
    current.moved = true;
    setPickedObject(current.zoneId); setMessage("");
    setTarget(cellAt(event.clientX - current.dx, event.clientY - current.dy));
  }
  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    drag.current = null;
    if (current.moved) place(current.zoneId, cellAt(event.clientX - current.dx, event.clientY - current.dy));
    else choose(current.zoneId);
  }
  function handleObjectKeys(event: KeyboardEvent<HTMLButtonElement>, zone: KqWarehouseServiceZone) {
    if (event.key === "Escape" && active) { event.stopPropagation(); event.preventDefault(); stopSelecting(); return; }
    const directions: Record<string, KqDryerCell> = { ArrowLeft: {x:-1,y:0}, ArrowRight: {x:1,y:0}, ArrowUp: {x:0,y:-1}, ArrowDown: {x:0,y:1} };
    const delta = directions[event.key];
    if (!canMove || !delta) return;
    event.preventDefault();
    const cursor = pickedObject === zone.id && target ? target : zone;
    setPickedObject(zone.id); setMessage("");
    setTarget({ x: Math.max(0, Math.min(columns - zone.width, cursor.x + delta.x)), y: Math.max(0, Math.min(rows - zone.height, cursor.y + delta.y)) });
  }
  const shared = kind === "drying" && roomForecast?.status === "forecast" ? roomForecast : undefined;
  const shownCells = shared ? cells : cells.filter(cell => cell.method === method);
  const stillCount = shownCells.filter(cell => cell.still).length;
  const stillSupports = new Set(shownCells.filter(cell => cell.still).map(cell => cell.zoneId)).size;
  const footer = !fittings.length ? "Aucun équipement installé" : kind === "storage" ? `${fittings.length} poste${fittings.length === 1 ? "" : "s"} de stockage` : !shownCells.length ? "Brassage non évalué" : stillCount > 0
    ? shared ? `${stillSupports} ${stillSupports === 1 ? "support mal brassé" : "supports mal brassés"} · cases hachurées`
      : `${stillCount} ${stillCount === 1 ? "case mal brassée" : "cases mal brassées"}` : "Supports bien brassés";
  return <section className={styles.dryerPlan} aria-labelledby={titleId} data-dryer-air-plan={kind === "drying" || undefined} data-storage-plan={kind === "storage" || undefined}>
    <h4 id={titleId}>{kind === "drying" ? "Plan du séchoir" : "Plan du stockage"}</h4>
    {kind === "storage" && !!onMove && <button type="button" className={styles.secondary} aria-pressed={moveMode}
      disabled={!!confirmation || (disabled && !moveMode)} onClick={() => { stopSelecting(); setMoveMode(!moveMode); }}>
      {moveMode ? "Revenir aux lots" : "Déplacer le matériel"}
    </button>}
    <div ref={viewport} className={styles.dryerViewport} data-dryer-placing={active || undefined} style={{ maxWidth: `${Math.min(560, Math.round(width / height * 320))}px` }}>
      <svg ref={svg} viewBox={`0 0 ${width} ${height}`} className={styles.dryerDrawing} role={inspecting ? "group" : "img"}
        onClick={event => { if (active && selectedZone) place(selectedZone.id, cellAt(event.clientX, event.clientY)); }}
        aria-label={`Plan de ${columns} m sur ${rows} m, ${fittings.length} équipement${fittings.length === 1 ? "" : "s"}. ${footer}.`}>
      <defs>
        <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse"><path d="M-1 1L4 6M2 -2L8 4" className={styles.dryerStagnantMark} strokeWidth="1.35"/></pattern>
        <pattern id={heatPatternId} width="12" height="9" patternUnits="userSpaceOnUse"><path d="M1 7q2 0 2-2t2-2M6 7q2 0 2-2t2-2" className={styles.dryerHeatStroke} strokeWidth="1.1" fill="none"/></pattern>
        <pattern id={floorPatternId} width="29" height="13" patternUnits="userSpaceOnUse"><path d="M3 9h3m8-5h1m8 7h3" stroke="#728471" strokeWidth=".42" opacity=".72"/></pattern>
      </defs>
      <polygon points={`${p(0,0)} ${p(columns,0)} ${p(columns,rows)} ${p(0,rows)}`} fill="#c6cbb4"/>
      <polygon points={`${p(0,0)} ${p(columns,0)} ${p(columns,rows)} ${p(0,rows)}`} fill={`url(#${floorPatternId})`} stroke="#254139" strokeWidth="2"/>
      <polygon points={`${p(0,0,23)} ${p(columns,0,23)} ${p(columns,0)} ${p(0,0)}`} fill="#769a8a" stroke="#254139" strokeWidth="2"/>
      <polygon points={`${p(0,0,23)} ${p(0,rows,23)} ${p(0,rows)} ${p(0,0)}`} fill="#9ab1a0" stroke="#254139" strokeWidth="2"/>
      <polyline points={`${p(0,rows,7)} ${p(0,0,7)} ${p(columns,0,7)}`} fill="none" stroke="#346655" strokeWidth="2.35"/>
      <polyline points={`${p(0,rows,19)} ${p(0,0,19)} ${p(columns,0,19)}`} fill="none" stroke="#c6d0b1" strokeWidth="2"/>
      <polyline points={`${p(0,rows)} ${p(columns,rows)} ${p(columns,0)}`} transform="translate(0 3)" fill="none" stroke="#355a4d" strokeWidth="4" opacity=".8"/>
      {[1, columns - 2].filter(col => col > 0 && col + 1 <= columns).map(col => <polyline key={`trim${col}`}
        points={`${p(col,0,14)} ${p(col+1,0,14)}`} stroke="#e1dec0" strokeWidth="3" />)}

      {Array.from({ length: Math.floor((columns-1)/3) }, (_, i) => <polyline key={`rib${i}`} points={`${p((i+1)*3,0,23)} ${p((i+1)*3,0)}`} stroke="#436b5c" strokeWidth="1.55" />)}
      {Array.from({ length: Math.floor((rows-1)/3) }, (_, i) => <polyline key={`side${i}`} points={`${p(0,(i+1)*3,23)} ${p(0,(i+1)*3)}`} stroke="#58796b" strokeWidth="1.55" />)}
      {Array.from({ length: columns - 1 }, (_, i) => <polyline key={`x${i}`} points={`${p(i+1,0)} ${p(i+1,rows)}`} stroke="#637365" opacity=".65" strokeWidth=".55" />)}
      {Array.from({ length: rows - 1 }, (_, i) => <polyline key={`y${i}`} points={`${p(0,i+1)} ${p(columns,i+1)}`} stroke="#637365" opacity=".65" strokeWidth=".55" />)}
      {heat.map(cell => <polygon key={`heat-fill-${cell.x}:${cell.y}`} className={styles.dryerHeatFill}
        fillOpacity={heatPreview ? .12 : .24} points={cellShape(cell)} pointerEvents="none" />)}
      <KqDryerFluxMarks fan={shownFan} extractor={extractor} extractorRunning={!!settings?.exhaust}
        cells={coverage} project={point} markerPrefix={flowMarkersId}/>
      {heat.map(cell => <polygon key={`heat-${cell.x}:${cell.y}`} data-dryer-heat-cell data-heat-preview={heatPreview || undefined}
        className={styles.dryerHeatStroke} fill={`url(#${heatPatternId})`} strokeWidth=".75" strokeDasharray={heatPreview ? "2 1.5" : undefined}
        points={cellShape(cell)} pointerEvents="none" />)}
      {shownCells.map(cell => <polygon key={`${cell.x}:${cell.y}`} data-dryer-cell={cell.still ? "still" : "moving"}
        points={cellShape(cell)} fill={cell.still ? `url(#${patternId})` : "none"} stroke={cell.still ? "#a2512c" : "#217092"} strokeWidth=".8" />)}
      {active && target && selectedZone && <g pointerEvents="none" className={preview ? styles.dryerAllowedDrop : styles.dryerBlockedDrop}>
        <polygon points={cellShape(target, selectedZone.width, selectedZone.height)} data-dryer-drop={preview ? "free" : "blocked"} strokeWidth="2" />
        {!preview && <path d={`M${p(target.x+.2,target.y+.2)}L${p(target.x+.8,target.y+.8)}M${p(target.x+.8,target.y+.2)}L${p(target.x+.2,target.y+.8)}`} fill="none" strokeWidth="2" />}
      </g>}
      {inspecting && storageView?.cells.map(cell => <polygon key={cell.id} points={cellShape(cell)}
        className={styles.storageInspectCell} data-storage-inspect-cell={cell.id} data-selected={inspectedId === cell.id || undefined}
        data-filled={cell.lots.length > 0 || undefined} role="button" tabIndex={0} aria-pressed={inspectedId === cell.id}
        aria-label={`Consulter la case ${cell.x+1}, ${cell.y+1} · ${KQ_STORAGE_CELL_STATUS_LABELS[getKqStorageCellStatus(cell,storageView.hasInventory,incompleteStorage)]}`}
        onClick={() => inspectStorageCell(cell.id)}
        onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inspectStorageCell(cell.id); } }} />)}
      {[...fittings].sort((a,b) => point(a.x+a.width/2,a.y+a.height/2).y - point(b.x+b.width/2,b.y+b.height/2).y).map(zone => {
        const appliance = getKqDryerAppliance(zone.deviceCode);
        const { x: midX, y: midY } = point(zone.x + zone.width/2,zone.y + zone.height/2);
        const storeFixture = kind === "storage" ? getKqStorageFixtureVisual(zone.deviceCode) : null;
        const artwork = storeFixture ? null : getKqWarehouseProductArtwork(zone.deviceCode);
        return <g key={zone.id} data-dryer-fitting={zone.deviceCode} data-storage-fitting={kind === "storage" ? zone.deviceCode : undefined} data-dryer-grid={`${zone.x}:${zone.y}`} className={inspecting ? styles.storageInspectFigure : undefined}
          onClick={inspecting ? event => {
            const clicked = cellAt(event.clientX,event.clientY);
            const cell = storageView?.cells.find(c => clicked && c.x === clicked.x && c.y === clicked.y &&
              c.x >= zone.x && c.x < zone.x+zone.width && c.y >= zone.y && c.y < zone.y+zone.height)
              ?? storageView?.cells.find(c => c.x === zone.x && c.y === zone.y);
            if (cell) inspectStorageCell(cell.id);
          } : undefined}>
          <title>{storeFixture?.label ?? zone.name}</title>
          {zone.id === pickedObject && <polygon points={cellShape(zone, zone.width, zone.height)} fill="#efcb68" fillOpacity=".45" stroke="#6e6035" strokeWidth="1.3" />}
          {storeFixture ? <KqStorageFixtureDrawing code={zone.deviceCode} column={zone.x + zone.width / 2} row={zone.y + zone.height / 2} point={point} />
          : appliance ? <g transform={`translate(${midX},${midY})`}>
            <KqDryerMachineDrawing code={zone.deviceCode} running={!!settings?.[appliance.control]} />
          </g> : <>
            <polygon points={`${p(zone.x,zone.y)} ${p(zone.x+zone.width,zone.y)} ${p(zone.x+zone.width,zone.y+zone.height)} ${p(zone.x,zone.y+zone.height)}`}
              fill="none" stroke="#28493c" strokeWidth="1.1"/>
            <ellipse cx={midX} cy={midY+1} rx="9" ry="3" fill="#354a3c" opacity=".23"/>
            {artwork && <image href={artwork.src} x={midX-11} y={midY-20} width="22" height="22" />}
          </>}
        </g>;
      })}
      {inspected && <g aria-hidden="true" pointerEvents="none" data-storage-selection-outline>
        <polygon points={cellShape(inspected)} fill="none" stroke="#fff4d8" strokeWidth="5" vectorEffect="non-scaling-stroke" />
        <polygon points={cellShape(inspected)} fill="none" stroke="#086051" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </g>}
      {inspecting && storageView?.cells.map(cell => {
        const {x,y} = point(cell.x+.65,cell.y+.89);
        const status = getKqStorageCellStatus(cell,storageView.hasInventory,incompleteStorage);
        return <g key={cell.id} transform={`translate(${x} ${y})`} data-storage-status-marker={status}
          className={styles.storageMapBadge} aria-hidden="true" onClick={() => inspectStorageCell(cell.id)}>
          <KqStorageStatusGlyph status={status} />
        </g>;
      })}
      </svg>
      {!inspecting && onMove && fixtures.map(zone => {
        const { x, y } = point(zone.x + zone.width/2, zone.y + zone.height/2);
        const label = kind === "storage" ? getKqStorageFixtureVisual(zone.deviceCode)?.label ?? zone.name : zone.name;
        const fan = getKqDryerAppliance(zone.deviceCode)?.control === "airflow";
        return <button key={zone.id} type="button" className={styles.dryerObjectHandle} data-dryer-object-handle={zone.id}
          data-dryer-fan-handle={fan || undefined} data-dryer-last-moved={lastMoved === zone.id || undefined}
          data-dryer-object-code={zone.deviceCode}
          style={{ left: `${x / width * 100}%`, top: `${(y-(fan ? 13 : 10)) / height * 100}%`,
            width: `${Math.min(34, 15 + Math.max(0,zone.width - 1) * 7) / width * 100}%`, height: `${24 / height * 100}%` }}
          disabled={!canMove} aria-label={fan ? "Déplacer le ventilateur" : `Déplacer : ${label}`} aria-describedby={`${titleId}-move`} aria-pressed={pickedObject === zone.id}
          onPointerDown={event => beginDrag(event, zone)} onPointerMove={trackDrag} onPointerUp={endDrag}
          onLostPointerCapture={() => { if (drag.current) { drag.current = null; stopSelecting(); } }}
          onPointerCancel={() => { drag.current = null; stopSelecting(); }}
          onKeyDown={event => handleObjectKeys(event, zone)} onClick={event => {
            if (event.detail !== 0) return;
            if (pickedObject === zone.id && target) place(zone.id, target);
            else if (pickedObject === zone.id) stopSelecting();
            else choose(zone.id);
          }} />;
      })}
    </div>
    {settings && fittings.length > 0 && <dl className={styles.dryerConditions} aria-label={shared ? "Réglage de température sur le plan" : "Conditions du lot d’essai"}>
      <div><dt>Temp. cible</dt><dd>{targetC} °C</dd></div>
      {!shared && estimate?.humidity && <div><dt>Pic d’humidité d’essai</dt><dd>{estimate.humidity.peak} %</dd></div>}
    </dl>}
    <div className={styles.dryerPlanKey}>
      <strong data-dryer-air-status={stillCount ? "still" : "checked"}>{footer}</strong>
      {heat.length > 0 && <span data-dryer-heat-summary className={styles.dryerHeatNote}>{heatPreview ? "Portée si allumé" : "Zone chauffée"} · {Math.round(heatedSupports/10)} % des supports</span>}
      {inspecting && !!storageView?.cells.length && <ul className={styles.storageStatusKey} aria-label="États des cases de stockage">
        {(Object.keys(KQ_STORAGE_CELL_STATUS_LABELS) as Array<keyof typeof KQ_STORAGE_CELL_STATUS_LABELS>)
          .filter(status => statuses.has(status)).map(status => <li key={status}>
            <svg viewBox="-6 -6 12 12" aria-hidden="true"><KqStorageStatusGlyph status={status} /></svg>
            {KQ_STORAGE_CELL_STATUS_LABELS[status]}
          </li>)}
      </ul>}
      {!inspecting && fixtures.length > 0 && onMove && <div className={styles.dryerMoveContext}>
        <p id={`${titleId}-move`} className={styles.dryerMoveHint}>
          {active && <strong>{(kind === "storage" && getKqStorageFixtureVisual(selectedZone?.deviceCode ?? "")?.label) || selectedZone?.name} · </strong>}
          {message || (active ? "Choisis une case libre." : "Glisse un objet ou touche-le, puis touche une case.")}
          <span className={styles.dryerSrOnly}> Clavier : flèches pour viser, Entrée pour poser, Échap pour annuler.</span>
        </p>
        {active && <button type="button" className={styles.dryerCancelSelection} onClick={() => {
          stopSelecting(); focusObject(pickedObject ?? undefined);
        }}>Annuler la sélection</button>}
      </div>}
      <span className={styles.dryerSrOnly} role="status">{active && target
        ? `Colonne ${target.x + 1}, rangée ${target.y + 1} : ${preview ? "libre" : "indisponible"}.` : message}</span>
    </div>
    {inspected && storageView && <KqStorageCellDetails sectionRef={storageSheet} cell={inspected} identities={lotIdentities} known={storageView.hasInventory}
      incomplete={storageView.unknownLots || storageView.unmappedUnits > 0} onOpenLot={onOpenStorageLot ? id => onOpenStorageLot(id, inspected.id) : undefined} />}
    {confirmation && <div className={styles.dryerFanConfirm}>
      {confirmation.error && <p role="alert">{confirmation.error}</p>}
      <button type="button" className={styles.primary} data-dryer-object-save disabled={confirmation.disabled || confirmation.pending} onClick={confirmation.onSave}>
        {confirmation.pending ? "Enregistrement…" : confirmation.uncertain ? "Vérifier l’enregistrement" : "Enregistrer · 0 €"}
      </button>
      {!confirmation.uncertain && <button type="button" className={styles.secondary} disabled={confirmation.pending} onClick={() => { confirmation.onCancel(); focusObject(lastMoved); }}>Annuler</button>}
    </div>}
    {shared && <section className={styles.dryerRoomForecast} aria-label="Prévision de la pièce" data-dryer-room-forecast>
      <KqDryerHumidityPlot humidity={shared.humidity} title="Humidité de la pièce" />
      <p><strong>{shared.lots} {shared.lots === 1 ? "lot en séchage" : "lots en séchage"}</strong>
        {" · "}{shared.grams.toLocaleString("fr-FR")} g équiv. sec{shared.staffLots ? ` · équipe : ${shared.staffLots}` : ""}</p>
      <small>Estimation à charge constante, selon les réglages enregistrés. Les campagnes sans charge confirmée sont hors estimation.</small>
    </section>}
    {kind === "drying" && roomForecast?.status === "unavailable" && <p data-dryer-room-unavailable>Prévision de la pièce indisponible pour ces lots.</p>}
    {estimate && trial && <details className={styles.dryerDetails} data-dryer-air-details>
      <KqDryerDisclosureHeading kind="air" title="Lot d’essai" value={`${trial.grams.toLocaleString("fr-FR")} g`} />
      <div className={styles.dryerTrialBench}>
        <div className={styles.airControls}>
          {trial.methods.length > 1 && <label>Support <select value={trial.method} onChange={event => {
            const selected = trial.methods.find(item => item === event.target.value);
            if (selected) onTrialMethod?.(selected);
          }}>
            {trial.methods.map(item => <option key={item} value={item}>{KQ_DRYING_METHODS[item].title}</option>)}
          </select></label>}
          <label><span className={styles.trialLoadHeading}><strong>Charge d’essai</strong>
            <output className={styles.trialLoadAmount} htmlFor={`${titleId}-charge`}>{trial.grams.toLocaleString("fr-FR")} g</output></span>
            <input id={`${titleId}-charge`} type="range" min="1" max={trial.capacity} value={trial.grams} data-drying-load
              onChange={event => onTrialGrams?.(event.target.valueAsNumber)}
              aria-label="Charge d’essai" aria-valuetext={`${trial.grams} grammes secs équivalents`} />
          </label>
          <div className={styles.trialOccupancy}>
            <meter min={0} max={trial.capacity} value={trial.grams} aria-label="Part de la capacité utilisée" />
            <small>Capacité : {trial.capacity.toLocaleString("fr-FR")} g secs éq.</small>
          </div>
        </div>
        {estimate.humidity && <KqDryerHumidityPlot humidity={estimate.humidity} stagnant={estimate.version === 3 && estimate.heatAromaLoss > 0 && estimate.stillCells > 0 ? estimate.stagnantHumidity : undefined} />}
      </div>
      {estimate.version === 3 && estimate.heatAromaLoss > 0 && <p className={styles.trialHeatWarning} data-dryer-trial-heat-loss={estimate.heatAromaLoss}
        data-dryer-trial-too-dry={estimate.humidity.end < KQ_DRYER_RH_TARGET.min || undefined} aria-live="polite">
        <strong>{estimate.humidity.end < KQ_DRYER_RH_TARGET.min ? "Séchage trop rapide près du chauffage" : "Séchage accéléré par la chaleur"}</strong>
        <span>Chauffe : jusqu’à −{estimate.heatAromaLoss} pts d’arômes / 100</span>
      </p>}
      {estimate.version === 3 && estimate.stillCells > 0 && estimate.stagnantHumidity.end > KQ_DRYER_RH_TARGET.max &&
        <p className={styles.trialWetWarning} data-dryer-trial-wet-end={estimate.stagnantHumidity.end} aria-live="polite">
          <strong>Air stagnant : {estimate.stagnantHumidity.end} % en fin</strong>
          <span>{estimate.heatAromaLoss > 0 ? "Courbe pointillée · " : ""}Humidité persistante</span>
        </p>}
      <small className={styles.trialReadOnly}>Simulation du jeu · aucun lot modifié</small>
      <p aria-live="polite" data-dryer-estimated-loss>{estimate.spoilagePermille ? `Jusqu’à ${(estimate.spoilagePermille / 10).toLocaleString("fr-FR")} % de pertes estimées.` : "Aucune perte simulée à cette charge."}</p>
    </details>}
  </section>;
}
