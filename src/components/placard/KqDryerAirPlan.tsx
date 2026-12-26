"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { operationalDryerView } from "@/lib/kq-postharvest-maintenance";
import { getKqDryerAppliance, getKqDryerAppliances, normalizeKqDryerSwitches } from "@/lib/kq-dryer-appliances";
import { getKqDryerAirCells, getKqDryerFanCoverage, projectKqDryerAir } from "@/lib/kq-dryer-airflow";
import { KQ_DRYING_METHODS, type KqDryingMethod } from "@/lib/kq-drying-method";
import { KqEstranJoinery } from "./KqEstranJoinery";
import { KqDryingSupport } from "./KqDryingSupport";
import { getKqDryingSupportMethod } from "@/lib/kq-drying-method";
import { useKqSceneMotion } from "./useKqSceneMotion";
import { getKqPostHarvestDimensions, type KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import { previewKqPostHarvestObjectMove, type KqDryerCell } from "@/lib/kq-dryer-plan-placement";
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
import { KqPostHarvestViewport } from "./KqPostHarvestViewport";
import { ELEVATION_COS } from "./KqGrowRoomProjection";
import ui from "./KqPostHarvestViewport.module.css";
import styles from "./KqWarehousePostHarvest.module.css";

export type KqDryerMoveConfirmation = {
  onSave: () => void; onCancel: () => void; pending: boolean; disabled: boolean; uncertain: boolean; error?: string;
};

export function KqDryerAirPlan({ state, actions, failed, installedState = state, kind = "drying", disabled, onMove, confirmation, storage, onOpenStorageLot, storagePlanView, locateStorageCell, trial, onTrialMethod, onTrialGrams, roomForecast }: {
  failed?: ReadonlySet<string>; actions?: ReactNode;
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
  const [paused,setPaused] = useState(false);
  const {ref: motionRef, motionEnabled, visible, reducedMotion} = useKqSceneMotion<HTMLElement>(paused);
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
  const [placementGesture, setPlacementGesture] = useState(0);
  const [target, setTarget] = useState<KqDryerCell | null>(null);
  const [message, setMessage] = useState("");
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
  const operational = operationalDryerView(viewed, failed);
  const settings = kind === "drying" && viewed.dryingClimate ? normalizeKqDryerSwitches(viewed.dryingClimate, getKqDryerAppliances(operational)) : undefined;
  const cells = settings ? getKqDryerAirCells(operational, settings) : [];
  const shownFan = fittings.find(zone => !failed?.has(zone.id) && getKqDryerAppliance(zone.deviceCode)?.control === "airflow");
  const extractor = fittings.find(zone => !failed?.has(zone.id) && getKqDryerAppliance(zone.deviceCode)?.control === "exhaust");
  const coverage = settings ? getKqDryerFanCoverage(operational, settings, { columns, rows }) : [];
  const heatOn = !!settings?.heat && (settings.temperatureC ?? KQ_DRYER_AMBIENT_C) > KQ_DRYER_AMBIENT_C;
  const targetC = heatOn ? settings?.temperatureC : KQ_DRYER_AMBIENT_C;
  const heatPreview = !(selectedZone && failed?.has(selectedZone.id)) && getKqDryerAppliance(selectedZone?.deviceCode)?.control === "heat" && !heatOn;
  const heatView = heatPreview && settings ? { ...operational, dryingClimate: { ...settings, heat: true, temperatureC: KQ_DRYER_AMBIENT_C + 1 } } : operational;
  const heat = kind === "drying" ? getKqDryerHeatCoverage(heatView, { columns, rows }) : [];
  const heatedSupports = heat.length ? getKqDryerHeatCoveragePermille(heatView, { columns, rows }) : 0;

  const estimate = trial ? projectKqDryerAir(operational, trial.method, trial.grams, trial.capacity) : null;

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
    setLastMoved(zoneId); setPlacementGesture(n=>n+1); stopSelecting(); focusObject(zoneId);
  }
  const shared = kind === "drying" && roomForecast?.status === "forecast" ? roomForecast : undefined;
  const shownCells = shared ? cells : cells.filter(cell => cell.method === method);
  const stillCount = shownCells.filter(cell => cell.still).length;
  const stillSupports = new Set(shownCells.filter(cell => cell.still).map(cell => cell.zoneId)).size;
  const footer = !fittings.length ? "Aucun équipement installé" : kind === "storage" ? `${fittings.length} poste${fittings.length === 1 ? "" : "s"} de stockage` : !shownCells.length ? "Brassage non évalué" : stillCount > 0
    ? shared ? `${stillSupports} ${stillSupports === 1 ? "support mal brassé" : "supports mal brassés"} · cases hachurées`
      : `${stillCount} ${stillCount === 1 ? "case mal brassée" : "cases mal brassées"}` : "Supports bien brassés";
  const running = new Set(fittings.filter(zone => {
    const appliance = getKqDryerAppliance(zone.deviceCode);
    return appliance && !failed?.has(zone.id) && settings?.[appliance.control] && (appliance.control !== "heat" || heatOn);
  }).map(zone=>zone.id));
  // Allocations are attached to a position relative to a saved shelf. A
  // draft can move that shelf without reallocating or changing a single lot.
  const loads = new Map<string, number>();
  if (storageView?.hasInventory) {
    const byId = new Map(storageView.cells.map(cell => [cell.id, cell]));
    for (const zone of fittings) {
      for (let dy = 0; dy < zone.height; dy++) for (let dx = 0; dx < zone.width; dx++) {
        const cell = byId.get(`${zone.id}:${dx}:${dy}`);
        if (!cell?.slots || (!cell.occupied && incompleteStorage)) continue;
        loads.set(`${zone.x + dx}:${zone.y + dy}`, cell.occupied / cell.slots);
      }
    }
  }
  return <section ref={motionRef} data-motion-enabled={motionEnabled || undefined} className={styles.dryerPlan} aria-labelledby={titleId} data-dryer-air-plan={kind === "drying" || undefined} data-storage-plan={kind === "storage" || undefined}>
    <h3 id={titleId} className={styles.dryerSrOnly}>{kind==="drying"?"Plan du séchoir":"Plan du stockage"}</h3>
    <div ref={viewport} className={ui.wrap}>
    <KqPostHarvestViewport key={kind} kind={kind} columns={columns} rows={rows} fixtures={fittings}
      visible={visible} motion={motionEnabled} reduced={reducedMotion} paused={paused} onPause={()=>setPaused(v=>!v)}
      failed={failed ?? new Set()} loads={loads} running={running} inspecting={inspecting} canMove={canMove}
      selected={selectedZone} target={target} valid={!!preview} lastMoved={lastMoved} moveHint={`${titleId}-move`}
      onInspect={cell=>{
        const entry = storageView?.cells.find(c=>c.x===cell.x && c.y===cell.y);
        if (entry) inspectStorageCell(entry.id);
      }}
      onSelect={choose} onClear={stopSelecting} onPlace={place}
      onPreview={(id,cell)=>{setPickedObject(id);setMessage("");setTarget(cell);}}>
    {({point,width,height,scale}, webgl) => {
      const p = (column:number,row:number) => {
        const {x,y}=point(column,row);
        return `${x},${y}`;
      };
      const cellShape = ({x,y}:KqDryerCell,w=1,h=1)=>`${p(x,y)} ${p(x+w,y)} ${p(x+w,y+h)} ${p(x,y+h)}`;
      // On the illustrated fallback, always draw only the two further walls.
      const farX=point(1,0).y<point(0,0).y,farY=point(0,1).y<point(0,0).y;
      const back=(x:number,y:number)=>point(farX?columns-x:x,farY?rows-y:y);
      return <svg ref={svg} viewBox={`0 0 ${width} ${height}`} className={ui.overlay} data-post-plan={kind} data-alt-plan={!webgl}
        role={inspecting?"group":"img"} aria-label={`Plan de ${columns} m sur ${rows} m, ${fittings.length} équipement${fittings.length === 1 ? "" : "s"}. ${footer}.`}>
      <defs>
        <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse"><path d="M-1 1L4 6M2 -2L8 4" className={styles.dryerStagnantMark} strokeWidth="1.35"/></pattern>
        <pattern id={heatPatternId} width="12" height="9" patternUnits="userSpaceOnUse"><path d="M1 7q2 0 2-2t2-2M6 7q2 0 2-2t2-2" className={styles.dryerHeatStroke} strokeWidth="1.1" fill="none"/></pattern>
      </defs>
      {!webgl && <KqEstranJoinery point={back} columns={columns} rows={rows} lift={2.56*scale*ELEVATION_COS} kind={kind}/>}
      {active && <path d={[
        ...Array.from({length:columns+1},(_,x)=>`M${p(x,0)}L${p(x,rows)}`),
        ...Array.from({length:rows+1},(_,y)=>`M${p(0,y)}L${p(columns,y)}`),
      ].join("")} fill="none" stroke="#15463d" strokeWidth=".9" opacity=".52" pointerEvents="none"/>}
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
        className={ui.cell} data-storage-inspect-cell={cell.id} data-selected={inspectedId === cell.id || undefined}
        data-filled={cell.lots.length > 0 || undefined} role="button" tabIndex={0} aria-pressed={inspectedId === cell.id}
        aria-label={`Consulter la case ${cell.x+1}, ${cell.y+1} · ${KQ_STORAGE_CELL_STATUS_LABELS[getKqStorageCellStatus(cell,storageView.hasInventory,incompleteStorage)]}`}
        onClick={e=>{ if (!e.detail) inspectStorageCell(cell.id); }}
        onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inspectStorageCell(cell.id); } }} />)}
      {[...fittings].sort((a,b) => point(a.x+a.width/2,a.y+a.height/2).y - point(b.x+b.width/2,b.y+b.height/2).y).map(zone => {
        const appliance = getKqDryerAppliance(zone.deviceCode);
        const mid = point(zone.x + zone.width/2,zone.y + zone.height/2);
        const storeFixture = kind === "storage" ? getKqStorageFixtureVisual(zone.deviceCode) : null;
        const support = getKqDryingSupportMethod(zone.deviceCode);
        // Share one SVG drawing across the cells of a post. The real meshes
        // use the same metre grid. One handle moves the entire post.
        const drawing = `${patternId}-post-${zone.x}-${zone.y}`;
        const anchors = webgl || appliance ? [] : Array.from({ length: zone.width * zone.height }, (_, i) =>
          point(zone.x + i % zone.width + .5, zone.y + Math.floor(i / zone.width) + .5)
        ).sort((a,b) => a.y - b.y);
        return <g key={zone.id} data-dryer-fitting={zone.deviceCode} data-storage-fitting={kind === "storage" ? zone.deviceCode : undefined} data-dryer-grid={`${zone.x}:${zone.y}`} className={inspecting ? styles.storageInspectFigure : undefined}
          pointerEvents="none">
          <title>{storeFixture?.label ?? zone.name}</title>
          {zone.id === pickedObject && <g aria-hidden="true" data-postharvest-object-focus>
            <polygon points={cellShape(zone, zone.width, zone.height)} fill="#efcb68" fillOpacity=".45" stroke="#ffdf91" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </g>}
          {zone.id === lastMoved && !active && placementGesture > 0 && <g key={placementGesture} aria-hidden="true" data-postharvest-object-contact data-motion={motionEnabled || undefined} className={ui.objectContact}>
            <polygon points={cellShape(zone,zone.width,zone.height)} fill="none" stroke="#ffd978" strokeWidth="4" vectorEffect="non-scaling-stroke" />
          </g>}
          {!webgl && (appliance ? <g transform={`translate(${mid.x},${mid.y}) scale(${scale/20})`}>
            <KqDryerMachineDrawing code={zone.deviceCode} running={running.has(zone.id)} animate={motionEnabled}/>
          </g> : <>
            {!storeFixture && <polygon points={cellShape(zone,zone.width,zone.height)} fill="none" stroke="#28493c" strokeWidth="1.1"/>}
            <defs><g id={drawing}>
              {storeFixture ? <KqStorageFixtureDrawing code={zone.deviceCode} column={0} row={0} point={(dx,dy)=>{
                const pos=point(zone.x+zone.width/2+dx,zone.y+zone.height/2+dy);
                return {x:(pos.x-mid.x)*16/scale,y:(pos.y-mid.y)*16/scale};
              }}/> : support && <KqDryingSupport method={support} tall={zone.deviceCode === "SIM-DRYING-03"}/>}
            </g></defs>
            {anchors.map(({x,y}, i) => <use key={i} href={`#${drawing}`} transform={`translate(${x},${y}) scale(${scale/16})`}/>)}
          </>)}
        </g>;
      })}
      {inspected && <g aria-hidden="true" pointerEvents="none" data-storage-selection-outline>
        <polygon points={cellShape(inspected)} fill="none" stroke="#fff4d8" strokeWidth="5" vectorEffect="non-scaling-stroke" />
        <polygon points={cellShape(inspected)} fill="none" stroke="#086051" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </g>}
      {inspecting && storageView?.cells.map(cell => {
        const status = getKqStorageCellStatus(cell,storageView.hasInventory,incompleteStorage);
        if (status==="unknown" || status==="empty" || scale<13) return null;
        const {x,y} = point(cell.x+.5,cell.y+.5);
        return <g key={cell.id} transform={`translate(${x} ${y+4}) scale(${Math.min(1.7,scale/15)})`} data-storage-status-marker={status}
          className={styles.storageMapBadge} aria-hidden="true" pointerEvents="none">
          <KqStorageStatusGlyph status={status} />
        </g>;
      })}
      </svg>;
    }}
    </KqPostHarvestViewport>
    {confirmation && <div className={styles.dryerFanConfirm}>
      {confirmation.error && <p role="alert">{confirmation.error}</p>}
      <button type="button" className={styles.primary} data-dryer-object-save disabled={confirmation.disabled || confirmation.pending} onClick={confirmation.onSave}>
        {confirmation.pending ? "Enregistrement…" : confirmation.uncertain ? "Vérifier l’enregistrement" : "Enregistrer · 0 €"}
      </button>
      {!confirmation.uncertain && <button type="button" className={styles.secondary} disabled={confirmation.pending} onClick={() => { confirmation.onCancel(); focusObject(lastMoved); }}>Annuler</button>}
    </div>}
    <div className={ui.note}>
      {kind==="storage" && !!onMove && fixtures.length > 0 && <>
        <span>{moveMode ? "Mode déplacement" : "Touche un poste."}</span>
        <button type="button" className={styles.secondary} aria-pressed={moveMode}
          disabled={!!confirmation || (disabled && !moveMode)} onClick={() => { stopSelecting(); setMoveMode(!moveMode); }} aria-label={moveMode ? "Retour aux lots" : "Déplacer le matériel"}>
          {moveMode ? "Retour" : "Déplacer"}
        </button>
      </>}
    </div>
    {settings && fittings.length > 0 && <dl className={styles.dryerConditions} data-room-stats="" aria-label={shared ? "Réglage de température sur le plan" : "Conditions du lot d’essai"}>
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
          {message || (active ? target
            ? <span className={ui.placeStatus} data-invalid={!preview}>Case {target.x+1}, {target.y+1} · {preview?"Libre":"Indisponible"}</span>
            : "Touche une case libre." : "Glisse le matériel pour le déplacer.")}
          <span className={styles.dryerSrOnly}> Clavier : flèches pour viser, Entrée pour poser, Échap pour annuler.</span>
        </p>
        {active && <button type="button" className={styles.dryerCancelSelection} onClick={() => {
          stopSelecting(); focusObject(pickedObject ?? undefined);
        }}>Annuler la sélection</button>}
      </div>}
      <span className={styles.dryerSrOnly} role="status">{active && target
        ? `Colonne ${target.x + 1}, rangée ${target.y + 1} : ${preview ? "libre" : "indisponible"}.` : message}</span>
    </div>
    </div>
    {inspected && storageView && <KqStorageCellDetails sectionRef={storageSheet} cell={inspected} identities={lotIdentities} known={storageView.hasInventory}
      incomplete={storageView.unknownLots || storageView.unmappedUnits > 0} onOpenLot={onOpenStorageLot ? id => onOpenStorageLot(id, inspected.id) : undefined} />}
    {actions}
    {shared && <section className={styles.dryerRoomForecast} aria-label="Prévision de la pièce" data-dryer-room-forecast>
      <KqDryerHumidityPlot humidity={shared.humidity} title="Humidité de la pièce" />
      <p><strong>{shared.lots} {shared.lots === 1 ? "lot en séchage" : "lots en séchage"}</strong>
        {" · "}{shared.grams.toLocaleString("fr-FR")} g équiv. sec{shared.staffLots ? ` · équipe : ${shared.staffLots}` : ""}</p>
      <small>Estimation à charge constante, selon les réglages enregistrés. Les campagnes sans charge confirmée sont hors estimation.</small>
    </section>}
    {kind === "drying" && roomForecast?.status === "unavailable" && <p data-dryer-room-unavailable>Prévision de la pièce indisponible pour ces lots.</p>}
    {estimate && trial && <details className={styles.dryerDetails} data-dryer-air-details>
      <KqDryerDisclosureHeading kind="air" title="Simulation · lot d’essai" value={`${trial.grams.toLocaleString("fr-FR")} g équiv. sec`} />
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
