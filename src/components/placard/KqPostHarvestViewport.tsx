"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowRight, Focus, Minus, Pause, Play, Plus, RotateCcw, RotateCw } from "lucide-react";
import type { KqWarehouseServiceZone as Fixture } from "@/lib/kanab-quest-warehouse";
import type { KqDryerCell as Cell } from "@/lib/kq-dryer-plan-placement";
import { getKqStorageFixtureVisual } from "@/lib/kq-storage-fixture-visual";
import { getKqDryerAppliance } from "@/lib/kq-dryer-appliances";
import { OVERVIEW } from "./KqGrowRoomProjection";
import { dragRoomFixture, fixtureCellAt, illustratedFixtureAt, moveCamera, postProjection, roomSteps, turnRoom, type PlanPoint, type PostProjection } from "./KqPostHarvestProjection";
import type { PostRenderInput, createPostHarvestRenderer } from "./KqPostHarvestRenderer";
import { cancelPostHarvestGesture } from "./KqPostHarvestGesture";
import room from "./KqGrowRoom.module.css";
import ui from "./KqPostHarvestViewport.module.css";

type Model = ReturnType<typeof createPostHarvestRenderer>;
type Hit = { zone: Fixture; cell: Cell };
type Touch = { start: PlanPoint; pos: PlanPoint; hit: Hit | null; moved: boolean; previewed: boolean };
type Props = Omit<PostRenderInput, "camera" | "scale" | "width" | "height"> & {
  inspecting: boolean; canMove: boolean; moveHint: string;
  paused: boolean; onPause: () => void; reduced: boolean;
  selected?: Fixture; lastMoved?: string; target: Cell | null; valid: boolean;
  onInspect: (cell: Cell) => void; onSelect: (id: string) => void;
  onPreview: (id: string, cell: Cell) => void; onPlace: (id: string, cell: Cell | null) => void;
  onClear: () => void; children: (projection: PostProjection, webgl: boolean) => ReactNode;
};

const distance = (a: PlanPoint, b: PlanPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a: PlanPoint, b: PlanPoint) => ({ x: (a.x + b.x)/2, y: (a.y + b.y)/2 });
const degrees = (yaw = 0) => Math.round(turnRoom(yaw) * 180 / Math.PI) % 360;
const keyboard = ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"];

function center(zone: Fixture, projection: PostProjection) {
  const height = getKqStorageFixtureVisual(zone.deviceCode)?.height;
  const control = getKqDryerAppliance(zone.deviceCode)?.control;
  const lift = height ? height * .54 : control === "airflow" ? .9 : zone.deviceCode === "KQ-DRY-HEAT-TUBE" ? .22 : control ? .51 : .83;
  return projection.point(zone.x + zone.width / 2, zone.y + zone.height / 2, lift);
}

export function KqPostHarvestViewport(props: Props) {
  const { columns, rows, kind, fixtures, failed, running, loads, visible, motion, canMove, inspecting,
    selected, target, onPlace, onPreview, onSelect, onClear, onInspect, reduced } = props;
  const host = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const model = useRef<Model | null>(null);
  const [mode, setMode] = useState<"loading" | "webgl" | "plan">("loading");
  const [size, setSize] = useState({width: 350, height: 245});
  const [camera, setCamera] = useState(OVERVIEW);
  const frame = { ...size, columns, rows, illustrated: mode === "plan" };
  const projection = postProjection(frame, camera);
  const { scale, width, height } = projection;
  const touches = useRef(new Map<number, Touch>());
  const pinching = useRef(false);
  const animation = useRef<{ frame: number; left: number } | null>(null);
  const active = selected && canMove;
  const cursor = target ?? selected;
  const steps = cursor ? roomSteps(cursor, projection) : [];
  const centerPoint = {x:width/2,y:height/2};
  // Cancel the whole interrupted contact sequence. Never call onPlace from a
  // loss of capture, rotation, or app suspension. Preserve already saved drafts.
  const abortGesture = useCallback(() => {
    const pointerIds = [...touches.current.keys()];
    const discardPreview = cancelPostHarvestGesture(touches.current, pinching.current);
    pinching.current = false;
    for (const id of pointerIds) {
      if (host.current?.hasPointerCapture(id)) host.current.releasePointerCapture(id);
    }
    if (discardPreview) onClear();
  }, [onClear]);
  useEffect(() => {
    const hidden = () => { if (document.hidden) abortGesture(); };
    window.addEventListener("blur", abortGesture);
    window.addEventListener("orientationchange", abortGesture);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("blur", abortGesture);
      window.removeEventListener("orientationchange", abortGesture);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [abortGesture]);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const measure = () => {
      const { width, height } = node.getBoundingClientRect();
      if (width > 0 && height > 0) setSize(old => old.width === width && old.height === height ? old : {width, height});
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    let closed = false;
    function fallback() {
      if (closed) return;
      setMode("plan");
      const old = model.current;
      model.current = null;
      old?.dispose();
    }
    void import("./KqPostHarvestRenderer").then(({createPostHarvestRenderer}) => {
      if (closed) return;
      model.current = createPostHarvestRenderer(node, fallback);
      setMode("webgl");
    }).catch(fallback);
    return () => {
      closed = true;
      if (animation.current) cancelAnimationFrame(animation.current.frame);
      model.current?.dispose();
      model.current = null;
    };
  }, []);
  useLayoutEffect(() => {
    if (mode === "webgl") model.current?.update({columns, rows, kind, fixtures, running, failed, loads, visible, motion, width, height, scale, camera});
  }, [columns, rows, kind, fixtures, running, failed, loads, visible, motion, width, height, scale, camera, mode]);

  function stop() {
    if (animation.current) cancelAnimationFrame(animation.current.frame);
    animation.current = null;
  }
  function turn(delta: number) {
    setCamera(c => ({...c, yaw:turnRoom((c.yaw ?? 0) + delta)}));
  }
  function rotate(step: number) {
    const delta = step * Math.PI / 4 + (animation.current?.left ?? 0);
    stop();
    if (reduced) return turn(delta);
    const start = performance.now(), tween = {frame:0, left:delta};
    const advance = (time:number) => {
      const fraction = Math.min(1,Math.max(0,(time - start)/210));
      const left = delta * (1-fraction) ** 3;
      turn(tween.left-left);
      tween.left = left;
      if (fraction < 1) tween.frame = requestAnimationFrame(advance);
      else animation.current = null;
    };
    animation.current = tween;
    tween.frame = requestAnimationFrame(advance);
  }
  function zoom(factor:number) {
    stop();
    setCamera(c => moveCamera(frame, c, centerPoint, centerPoint, factor, 0));
  }
  function reset() { stop(); setCamera(OVERVIEW); }
  function local(e:PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return {x:e.clientX-r.left,y:e.clientY-r.top};
  }
  function hitAt(p:PlanPoint):Hit | null {
    const mesh = model.current?.pick(p.x,p.y);
    const ground = projection.cell(p);
    const zone = fixtures.find(f => f.id === mesh?.id)
      ?? illustratedFixtureAt(p, projection, fixtures, fixture => center(fixture, projection));
    if (!zone) return null;
    const cell = mesh?.cell && fixtureCellAt(zone,mesh.cell) ? mesh.cell : ground && fixtureCellAt(zone,ground) ? ground : null;
    if (cell) return {zone,cell};
    const floor = projection.floor(p);
    return {zone,cell:{
      x:Math.min(zone.x+zone.width-1,Math.max(zone.x,Math.floor(floor.x))),
      y:Math.min(zone.y+zone.height-1,Math.max(zone.y,Math.floor(floor.y))),
    }};
  }
  function down(e:PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || touches.current.size >= 2) return;
    stop();
    const p = local(e);
    const hit = hitAt(p);
    if (touches.current.size) {
      pinching.current = true;
      if (Array.from(touches.current.values()).some(t=>t.previewed)) onClear();
    }
    touches.current.set(e.pointerId,{start:p,pos:p,moved:false,previewed:false,hit});
    try { e.currentTarget.setPointerCapture(e.pointerId); }
    catch { abortGesture(); }
  }
  function move(e:PointerEvent<HTMLDivElement>) {
    const touch = touches.current.get(e.pointerId);
    if (!touch) return;
    const p = local(e), prev = touch.pos;
    const other = Array.from(touches.current.values()).find(c=>c!==touch)?.pos;
    if (!other && !touch.moved && distance(p,touch.start) < 6) return;
    touch.moved = true;
    touch.pos = p;
    if (other) {
      const angle = (a:PlanPoint) => Math.atan2(a.y-other.y,a.x-other.x);
      const oldDistance = distance(prev,other);
      const twist = oldDistance > 20 ? angle(p)-angle(prev) : 0;
      setCamera(c=>moveCamera(frame,c,mid(prev,other),mid(p,other),distance(p,other)/Math.max(oldDistance,1),twist));
    } else if (!pinching.current) {
      if (touch.hit && canMove) {
        const zone = touch.hit.zone;
        const dest = dragRoomFixture(zone,projection,touch.start,p);
        if (selected?.id !== zone.id || !target || dest.x !== target.x || dest.y !== target.y) { touch.previewed=true; onPreview(zone.id,dest); }
      } else if (camera.zoom > 1) setCamera(c=>moveCamera(frame,c,prev,p,1,0));
      else turn((prev.x-p.x)*Math.PI*1.65/width);
    }
  }
  function finish(e:PointerEvent<HTMLDivElement>,cancel=false) {
    const touch = touches.current.get(e.pointerId);
    if (!touch) return;
    // Normal pointerup removes the tracked id first; its subsequent implicit
    // lostpointercapture event is ignored. Abnormal cancellation clears all.
    if (cancel) { abortGesture(); return; }
    touches.current.delete(e.pointerId);
    const pinched = pinching.current;
    if (!touches.current.size) pinching.current = false;
    if (pinched) return;
    const p = local(e), zone = touch.hit?.zone;
    if (touch.moved || distance(p,touch.start) >= 6) {
      if (canMove && zone) onPlace(zone.id,dragRoomFixture(zone,projection,touch.start,p));
      return;
    }
    if (inspecting && touch.hit) onInspect(touch.hit.cell);
    else if (canMove) {
      if (selected) {
        const cell = projection.cell(p);
        if (zone?.id === selected.id && (!cell || fixtureCellAt(selected,cell))) onClear();
        else onPlace(selected.id,cell);
      } else if (zone) onSelect(zone.id);
    }
  }
  function key(e:KeyboardEvent<HTMLDivElement>) {
    if (e.key==="Escape" && active) { e.preventDefault(); e.stopPropagation(); onClear(); return; }
    if (e.target !== e.currentTarget) return;
    if (e.key==="+" || e.key==="=" || e.key==="-") zoom(e.key==="-" ? 1/1.4 : 1.4);
    else if (e.key==="Home") reset();
    else if (e.key==="ArrowLeft" || e.key==="ArrowRight") rotate(e.key==="ArrowLeft" ? -1 : 1);
    else return;
    e.preventDefault();
  }
  const fallback = mode !== "webgl";
  return <div className={room.iso+" "+ui.panel} data-warehouse-iso-viewport="" data-post-viewport={kind}>
    <div ref={host} className={room.isoFrame+" "+ui.scene} data-warehouse-overview="" data-orbit=""
      data-renderer={mode} data-yaw={degrees(camera.yaw)} data-zoom={camera.zoom.toFixed(3)}
      data-zoomed={camera.zoom>1} data-placing-cell={active||undefined} data-dryer-placing={active||undefined}
      role="group" tabIndex={0} aria-label={kind==="drying"?"Séchoir à 360°":"Stockage à 360°"}
      onPointerDown={down} onPointerMove={move} onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)}
      onLostPointerCapture={e=>finish(e,true)} onKeyDown={key}>
      <canvas className={room.worldCanvas} hidden={fallback} style={fallback?{visibility:"hidden"}:undefined} ref={canvas} aria-hidden="true"/>
      {props.children(projection,!fallback)}
      {!inspecting && fixtures.map(zone=>{
        const {x,y} = center(zone,projection);
        const label = getKqStorageFixtureVisual(zone.deviceCode)?.label ?? zone.name;
        const fan = getKqDryerAppliance(zone.deviceCode)?.control==="airflow";
        return <button key={zone.id} type="button" className={ui.hit}
          data-dryer-object-handle={zone.id} data-dryer-object-code={zone.deviceCode}
          data-dryer-fan-handle={fan||undefined} data-dryer-last-moved={props.lastMoved===zone.id||undefined}
          style={{left:x,top:y}} disabled={!canMove} aria-pressed={zone.id===selected?.id}
          aria-label={fan?"Déplacer le ventilateur":`Déplacer : ${label}`} aria-describedby={props.moveHint}
          onClick={e=>{
            if (e.detail) return;
            if (selected?.id !== zone.id) onSelect(zone.id);
            else if (target) onPlace(zone.id,target);
            else onClear();
          }}
          onKeyDown={e=>{
            const i = keyboard.indexOf(e.key);
            if (i<0) return;
            e.preventDefault();
            const step = roomSteps(zone.id===selected?.id && target ? target : zone,projection)[i];
            if (step.dest.x>=0 && step.dest.y>=0 && step.dest.x+zone.width<=columns && step.dest.y+zone.height<=rows) onPreview(zone.id,step.dest);
          }}/>;
      })}
      <span className={room.orbitReadout} aria-hidden="true"><RotateCw size={13}/>{degrees(camera.yaw)||360}°</span>
    </div>
    <div className={room.cameraBar} data-orbit-tools="">
      <div className={room.tools} role="group" aria-label="Rotation à 360 degrés">
        <button type="button" data-grow-rotate="left" aria-label="Pivoter à gauche" onClick={()=>rotate(-1)}><RotateCcw size={18}/></button>
        <button type="button" data-grow-rotate="right" aria-label="Pivoter à droite" onClick={()=>rotate(1)}><RotateCw size={18}/></button>
      </div>
      <span>{columns} × {rows} m{mode==="plan"?" · Vue illustrée":""}</span>
      <div className={room.tools}>
        <button type="button" data-grow-zoom-out="" aria-label="Dézoomer" disabled={camera.zoom<=1.001} onClick={()=>zoom(1/1.4)}><Minus size={16}/></button>
        <button type="button" data-grow-zoom-in="" aria-label="Zoomer" disabled={camera.zoom>=5.999} onClick={()=>zoom(1.4)}><Plus size={16}/></button>
        <button type="button" data-grow-reset="" aria-label="Revenir à la vue générale" onClick={reset}><Focus size={16}/></button>
        {kind==="drying" && !reduced && <button className={ui.pause} type="button" aria-pressed={props.paused} aria-label={props.paused?"Reprendre l’animation":"Mettre l’animation en pause"} onClick={props.onPause}>{props.paused?<Play size={16}/>:<Pause size={16}/>}</button>}
      </div>
    </div>
    {selected && active && <div className={room.nudge} role="group" aria-label="Ajuster d’une case">
      {steps.map(({dest,label,angle})=><button type="button" key={label} aria-label={label} className={room.stationChoice}
        disabled={dest.x<0||dest.y<0||dest.x+selected.width>columns||dest.y+selected.height>rows}
        onClick={()=>onPreview(selected.id,dest)}><ArrowRight size={17} style={{transform:`rotate(${angle}rad)`}}/></button>)}
      <button type="button" disabled={!props.valid || !target || target.x===selected.x && target.y===selected.y}
        className={room.stationChoice+" "+ui.place} onClick={()=>onPlace(selected.id,target)}>Poser</button>
    </div>}
  </div>;
}
