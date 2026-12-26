"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { useVillagePlayer } from "./useVillagePlayer";
import { createVillageWalkSurface } from "./village-walk-surface";
import { applyVillageEmissives, sampleVillageLighting, VILLAGE_LIGHT as light } from "./village-lighting";
import type { VillageCalendar } from "./village-calendar";
import { applyVillageWaterLight } from "./village-marine";
import { applyVillageSeason, applyCoastalWeather } from "./village-seasons";
import type { ChanvrierAvatarProfile } from "@/lib/arena-chanvrier";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createVillageBuilding, createVillageHempFarm, createVillageMailbox, type VillageBuildingKind } from "./village-buildings";
import { createVillageTerrain, disposeVillageObject } from "./village-terrain";
import { addVillageHarbour } from "./village-harbour";
import { HEMP_FARM, HEMP_FARM_ID, VILLAGE_KORRIGAN_GLADE, VILLAGE_MAILBOX_POSITION, VILLAGE_PLACES, villagePlacePosition, type VillagePlaceId } from "./village-layout";
import { createVillageHempFarmCollider } from "./village-hemp-farm";
import { consumeVillageSupportView, saveVillageSupportView } from "./village-support-view";
import { positionVillageBubble } from "./village-bubble";
import { placeVillageLabel, type VillageLabelBounds } from "./village-labels";
import { VillageAtmosphere, type VillageMotionProps } from "./VillageAtmosphere";
import { VILLAGE_KORRIGANS_NAME } from "./village-korrigans";

export type VillageCameraRequest = { rotation: number; zoom: number; reset: number; observe?: "korrigans"; vista?: VillageBuildingKind; inset?: { width: number; height: number } };
const VILLAGE_VIEW_CENTER = new THREE.Vector3(-3.1, 1.1, -3);
const VILLAGE_BOUNCE = new THREE.Color("#c1915b");
const VILLAGE_SUN = new THREE.Color("#ffac58");
type Props = VillageMotionProps & {
  calendar?: VillageCalendar | null;
  profile: ChanvrierAvatarProfile | null;
  playerIndoors: boolean;
  onOpenGuide: () => void;
  controlsBlocked: boolean;
  supportOpen?: boolean;
  restoreSupportView?: boolean;
  selected: VillagePlaceId | null;
  keyboardFocus: VillagePlaceId | "mailbox" | null;
  onSelect: (id: VillagePlaceId) => void;
  onHover: (id: VillagePlaceId | null) => void;
  onOpenMailbox: () => void;
  cameraRequest: VillageCameraRequest;
  labelNodes: RefObject<Map<string, HTMLButtonElement>>;
  bubbleNode: RefObject<HTMLElement | null>;
  headerNode: RefObject<HTMLElement | null>;
  bubbleTail: RefObject<SVGPathElement | null>;
  onCloseActivities: () => void;
  onReady: () => void;
  onUnavailable: () => void;
};

type CameraTransition = {
  startedAt: number;
  duration: number;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  fromOrbit: THREE.Spherical;
  toOrbit: THREE.Spherical;
  fromZoom: number;
  toZoom: number;
};

function CameraRig({ request, focus, onDrag, motion, night, controlsBlocked, supportOpen, restoreSupportView }: { request: VillageCameraRequest; focus?: THREE.Vector3; onDrag: (dragging: boolean) => void; motion: VillageMotionProps["motion"]; night: boolean } & Pick<Props, "controlsBlocked" | "supportOpen" | "restoreSupportView">) {
  const { camera, gl, invalidate, size, scene } = useThree();
  const controls = useRef<OrbitControls | null>(null);
  const previous = useRef<{ request?: VillageCameraRequest; focus?: THREE.Vector3; night?: boolean; width?: number; height?: number }>({});
  const transition = useRef<CameraTransition | null>(null);
  const support = useRef<{ open: boolean; restored: boolean; pose?: ReturnType<typeof consumeVillageSupportView>; orbit?: OrbitControls }>({ open: false, restored: false });
  const restoredZoomRatio = useRef(1);
  const stopped = motion.reduced || motion.paused || motion.hidden || (controlsBlocked && !request.inset);
  // Fit the doors across the short edge. At the 0.7 zoom stop, the coast fits again.
  const viewZoom = Math.min(size.width, size.height) / 29;
  const overview = useRef(true);
  const roundRequested = request.observe === "korrigans";

  // Run before the labels/bubble project their anchors, using only demand frames.
  useFrame(() => {
    const tween = transition.current, orbit = controls.current;
    if (!tween || !orbit || !(camera instanceof THREE.OrthographicCamera)) return;
    if (stopped || document.hidden) {
      transition.current = null;
      gl.domElement.dataset.cameraTransition = "idle";
      return;
    }
    const progress = Math.min(1, Math.max(0, (performance.now() - tween.startedAt) / tween.duration));
    const eased = progress * progress * (3 - 2 * progress);
    orbit.target.lerpVectors(tween.fromTarget, tween.toTarget, eased);
    const offset = new THREE.Vector3().setFromSpherical(new THREE.Spherical(
      THREE.MathUtils.lerp(tween.fromOrbit.radius, tween.toOrbit.radius, eased),
      THREE.MathUtils.lerp(tween.fromOrbit.phi, tween.toOrbit.phi, eased),
      THREE.MathUtils.lerp(tween.fromOrbit.theta, tween.toOrbit.theta, eased),
    ));
    camera.position.copy(orbit.target).add(offset);
    camera.zoom = THREE.MathUtils.lerp(tween.fromZoom, tween.toZoom, eased);
    camera.updateProjectionMatrix();
    orbit.update();
    camera.updateMatrixWorld();
    if (progress < 1) invalidate();
    else {
      transition.current = null;
      gl.domElement.dataset.cameraTransition = "idle";
    }
  }, -1);

  useEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement);
    orbit.target.copy(VILLAGE_VIEW_CENTER);
    orbit.enableDamping = false;
    orbit.minPolarAngle = Math.PI / 7;
    orbit.maxPolarAngle = Math.PI / 2.6;
    orbit.minZoom = 4;
    orbit.maxZoom = 110;
    orbit.screenSpacePanning = true;
    const redraw = () => { camera.updateMatrixWorld(); invalidate(); };
    const start = () => {
      overview.current = false;
      transition.current = null;
      gl.domElement.dataset.cameraTransition = "idle";
      onDrag(true);
    }, end = () => onDrag(false);
    orbit.addEventListener("start", start); orbit.addEventListener("end", end);
    orbit.addEventListener("change", redraw);
    orbit.update();
    controls.current = orbit;
    return () => {
      transition.current = null;
      previous.current = {};
      orbit.removeEventListener("change", redraw); orbit.removeEventListener("start", start); orbit.removeEventListener("end", end);
      orbit.dispose(); controls.current = null;
    };
  }, [camera, gl, invalidate, onDrag]);

  useEffect(() => {
    if (controls.current) controls.current.enabled = !controlsBlocked;
    gl.domElement.dataset.cameraControls = controlsBlocked ? "suspended" : "enabled";
    if (controlsBlocked) { transition.current = null; onDrag(false); }
  }, [controlsBlocked, gl, onDrag]);

  useEffect(() => {
    if (!stopped) return;
    transition.current = null;
    gl.domElement.dataset.cameraTransition = "idle";
  }, [gl, stopped]);

  useEffect(() => {
    const orbit = controls.current;
    if (!orbit || !(camera instanceof THREE.OrthographicCamera)) return;
    const prior = previous.current.request;
    const focusChanged = !!focus && focus !== previous.current.focus;
    const resized = size.width !== previous.current.width || size.height !== previous.current.height;
    const presenceChanged = night !== previous.current.night && !!(request.observe ?? prior?.observe);
    const roundRequestedNow = roundRequested && prior !== request;
    const roundLeaving = presenceChanged && prior?.observe === "korrigans";
    // The anchored invitation can open in the same update as its framing. The
    // manual controls stay inactive while the panel is open.
    if (controlsBlocked && !request.inset && prior && !resized && !roundRequestedNow && !roundLeaving) return;
    if (prior && !focusChanged && request === prior && !resized && !presenceChanged) {
      previous.current.focus = focus;
      return;
    }
    const pending = transition.current;
    const target = pending?.toTarget.clone() ?? orbit.target.clone();
    const offset = pending?.toOrbit.clone() ?? new THREE.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
    if (focusChanged) {
      // Keep the viewing angle, and make room above the roof for its activities.
      target.copy(focus).add(new THREE.Vector3(0, 3.5, 0));
    }
    // The night market has a fixed clearing. Residents never steer the camera.
    const clearing = roundRequested && night && !focus ? scene.getObjectByName(VILLAGE_KORRIGANS_NAME) : undefined;
    if (clearing) {
      clearing.getWorldPosition(target);
      target.y += THREE.MathUtils.lerp(3.04, 1.24, THREE.MathUtils.smoothstep(request.zoom, 1, 2.5));
    }
    gl.domElement.dataset.lifeObserve = clearing ? "korrigans" : "";
    const reset = !prior || request.reset !== prior.reset || (!!prior.vista && !request.vista);
    if (focus || clearing) overview.current = false;
    if (clearing && (reset || prior?.observe !== request.observe || presenceChanged)) {
      offset.theta = 1.90;
      offset.phi = 1.17;
    } else if (reset || (presenceChanged && !night) || (resized && overview.current)) {
      restoredZoomRatio.current = 1;
      // Use the extra height in portrait to separate the roofs and show more of the paths.
      // Only reframe on resize while the player is still looking at the overview.
      const portrait = THREE.MathUtils.smoothstep(size.height / Math.max(1, size.width), 1, 1.9);
      if (!focus || prior) {
        overview.current = true;
        target.copy(VILLAGE_VIEW_CENTER);
        target.y += 2.5 * portrait;
      }
      const elevation = THREE.MathUtils.degToRad(27 + 17 * portrait);
      offset.set(56, Math.PI / 2 - elevation, Math.PI / 4 + request.rotation * Math.PI / 4);
    } else if (request.rotation !== prior.rotation) {
      offset.theta += (request.rotation - prior.rotation) * Math.PI / 4;
    }
    // A close view always uses the same building as the map and its door.
    const vista = VILLAGE_PLACES.find(p => p.id === request.vista);
    if (vista) {
      const small = vista.id === "collection" || vista.id === "missions";
      overview.current = false;
      target.set(...villagePlacePosition(vista));
      target.y += small ? 1.65 : vista.id === "warehouse" ? 3.15 : vista.id === "market" ? 2.18 : 2.55;
      target.z += vista.scale * .48;
      const yaw = vista.id === "missions" ? -.27 : vista.id === "office" || vista.id === "arena" ? -.42 : .53;
      offset.set(56, vista.id === "missions" || vista.id === "collection" ? .82 : .98, yaw);
    }
    const fromOrbit = new THREE.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
    // Cross the -PI/PI seam through the nearest angle instead of orbiting all the way around.
    offset.theta = fromOrbit.theta + Math.atan2(Math.sin(offset.theta - fromOrbit.theta), Math.cos(offset.theta - fromOrbit.theta));
    const clearingZoom = Math.min(size.width / 6.34, size.height / 7.55);
    orbit.maxZoom = clearing ? Math.max(110, clearingZoom * 2.5) : 110;
    if (clearing) restoredZoomRatio.current = 1;
    const frameWidth = request.inset?.width ?? size.width;
    const frameHeight = request.inset?.height ?? size.height;
    const postcardZoom = Math.min(frameWidth / (vista?.id === "missions" ? 6.3 : vista?.id === "warehouse" ? 11.6 : 9.35),
      frameHeight / (vista?.id === "missions" ? 5.3 : vista?.id === "warehouse" ? 9.6 : vista?.id === "market" || vista?.id === "collection" ? 7.55 : 8.45));
    const toZoom = vista ? THREE.MathUtils.clamp(postcardZoom, orbit.minZoom, orbit.maxZoom) : clearing ? THREE.MathUtils.clamp(clearingZoom * request.zoom, orbit.minZoom, orbit.maxZoom) : reset || resized || request.zoom !== prior?.zoom || prior?.observe
      ? THREE.MathUtils.clamp(viewZoom * request.zoom * restoredZoomRatio.current, orbit.minZoom, orbit.maxZoom)
      : pending?.toZoom ?? camera.zoom;
    if (vista && request.inset) {
      // Pan in camera space. The building stays centred in the unobstructed
      // rectangle, including on landscape phones with the controls on the right.
      const { theta, phi } = offset;
      const right = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
      const up = new THREE.Vector3(-Math.sin(theta) * Math.cos(phi), Math.sin(phi), -Math.cos(theta) * Math.cos(phi));
      target.addScaledVector(right, (size.width - frameWidth) / (2 * toZoom));
      target.addScaledVector(up, -(size.height - frameHeight) / (2 * toZoom));
    }
    const changed = target.distanceToSquared(orbit.target) > 0.000001 || Math.abs(offset.theta - fromOrbit.theta) > 0.000001 || Math.abs(offset.phi - fromOrbit.phi) > 0.000001 || Math.abs(toZoom - camera.zoom) > 0.000001;
    if (prior && changed && !stopped && !document.hidden) {
      transition.current = { startedAt: performance.now(), duration: vista || prior.vista ? 800 : 450, fromTarget: orbit.target.clone(), toTarget: target, fromOrbit, toOrbit: offset, fromZoom: camera.zoom, toZoom };
      gl.domElement.dataset.cameraTransition = "running";
    } else {
      transition.current = null;
      orbit.target.copy(target);
      camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(offset));
      // Three owns this mutable camera; React state is not modified.
      camera.zoom = toZoom;
      camera.updateProjectionMatrix(); orbit.update(); camera.updateMatrixWorld();
      gl.domElement.dataset.cameraTransition = "idle";
    }
    invalidate();
    previous.current = { request, focus, night, width: size.width, height: size.height };
    // Motion changes cancel separately; resuming must not restart an old camera command.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, controlsBlocked, focus, gl, invalidate, night, request, roundRequested, scene, size.width, size.height, viewZoom]);

  useEffect(() => {
    const orbit = controls.current;
    if (!orbit || !(camera instanceof THREE.OrthographicCamera) || viewZoom <= 0) return;
    const opened = supportOpen === true && !support.current.open;
    support.current.open = supportOpen === true;
    if (restoreSupportView && support.current.orbit !== orbit) {
      if (!support.current.restored) {
        support.current.pose = consumeVillageSupportView();
        support.current.restored = true;
      }
      support.current.orbit = orbit;
      const pose = support.current.pose;
      if (!pose) return;
      transition.current = null;
      overview.current = false;
      restoredZoomRatio.current = pose.zoomRatio / request.zoom;
      orbit.target.set(...pose.target);
      camera.position.copy(orbit.target).add(new THREE.Vector3().setFromSpherical(new THREE.Spherical(pose.radius, pose.phi, pose.theta)));
      camera.zoom = THREE.MathUtils.clamp(viewZoom * pose.zoomRatio, orbit.minZoom, orbit.maxZoom);
      camera.updateProjectionMatrix();
      orbit.update();
      camera.updateMatrixWorld();
      gl.domElement.dataset.cameraTransition = "idle";
      invalidate();
    } else if (opened) {
      const offset = new THREE.Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
      saveVillageSupportView({ target: orbit.target.toArray(), radius: offset.radius, phi: offset.phi, theta: offset.theta, zoomRatio: camera.zoom / viewZoom });
    }
  }, [camera, gl, invalidate, request.zoom, restoreSupportView, supportOpen, viewZoom]);
  return null;
}

function VillageWorld({ calendar, profile, playerIndoors, selected, keyboardFocus, onSelect, onHover, onOpenMailbox, labelNodes, headerNode, bubbleNode, bubbleTail, onCloseActivities, cameraRequest, onReady, activity, motion, focusBuilding, reaction, korriganReaction, onOpenGuide, controlsBlocked, supportOpen, restoreSupportView }: Omit<Props, "onUnavailable">) {
  const [dragging, setDragging] = useState(false);
  const terrain = useMemo(() => {
    const island = createVillageTerrain();
    addVillageHarbour(island);
    return island;
  }, []);
  const mailbox = useMemo(() => createVillageMailbox(), []);
  const hempFarm = useMemo(() => createVillageHempFarm(), []);
  const hempFarmCollider = useMemo(() => createVillageHempFarmCollider(), []);
  const hempFarmFocus = useMemo(() => new THREE.Vector3(...HEMP_FARM.position).add(new THREE.Vector3(0, 1.6, 0)), []);
  const mailboxFocus = useMemo(() => new THREE.Vector3(...VILLAGE_MAILBOX_POSITION).add(new THREE.Vector3(0, 2, 0)), []);
  const buildings = useMemo(() => VILLAGE_PLACES.map(place => {
    const object = createVillageBuilding(place.id), position = villagePlacePosition(place);
    const roof = new THREE.Box3().setFromObject(object).max.y * place.scale;
    return { place, object, position, anchor: new THREE.Vector3(position[0], position[1] + roof + 0.25, position[2]) };
  }), []);
  const surface = useMemo(() => createVillageWalkSurface(terrain, buildings), [terrain, buildings]);
  const playerLayer = useRef<THREE.Group>(null);
  const walkTo = useVillagePlayer(profile, playerLayer, terrain, surface, controlsBlocked || motion.paused || motion.hidden, motion.reduced);
  const active = buildings.find(({ place }) => place.id === selected);
  const { camera, size, gl, invalidate, get } = useThree();
  const quality = Math.min(size.width, size.height) < 600 ? "low" : "high";
  const labelPosition = useMemo(() => new THREE.Vector3(), []);
  const compactSigns = useMemo(() => window.matchMedia("(max-width: 760px), (pointer: coarse) and (max-height: 540px)"), []);
  const signSizes = useRef(new Map<string, { width: number; height: number }>());
  const obstructions = useRef<VillageLabelBounds[]>([]);
  const labelCamera = useMemo(() => new THREE.Matrix4(), []);
  const projectedCamera = useMemo(() => new THREE.Matrix4(), []);
  const layoutDirty = useRef(true);
  const ready = useRef(false);
  const season = calendar?.season;
  const landscapeMonth = calendar?.landscapeMonth;
  const weather = calendar?.weather;
  const night = calendar?.phase === "night";
  useLayoutEffect(() => {
    if (!season) return;
    applyVillageSeason(terrain, season, landscapeMonth);
    applyCoastalWeather(terrain, weather === "rain");
    get().gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [get, invalidate, season, landscapeMonth, weather, terrain]);
  useEffect(() => () => {
    disposeVillageObject(terrain);
    disposeVillageObject(mailbox);
    disposeVillageObject(hempFarm);
    hempFarmCollider.dispose();
    buildings.forEach(({ object }) => disposeVillageObject(object));
    gl.domElement.style.removeProperty("cursor");
  }, [buildings, terrain, mailbox, hempFarm, hempFarmCollider, gl]);
  useEffect(() => {
    layoutDirty.current = true;
    const observer = new ResizeObserver(() => { layoutDirty.current = true; invalidate(); });
    if (bubbleNode.current) observer.observe(bubbleNode.current);
    if (headerNode.current) observer.observe(headerNode.current);
    const village = headerNode.current?.closest("[data-village-prototype]");
    const watchControls = () => {
      village?.querySelectorAll("[data-team-panel], [data-map-camera], [data-world-objective], [data-kq-daily-shortcut], [data-village-objective-slot]").forEach(node => observer.observe(node));
      layoutDirty.current = true;
      invalidate();
    };
    const mounting = new MutationObserver(watchControls);
    if (village) mounting.observe(village, { childList: true });
    watchControls();
    for (const [id, label] of labelNodes.current) {
      if (label.dataset.villageBuilding || id === "korrigans") observer.observe(label);
    }
    invalidate();
    return () => { observer.disconnect(); mounting.disconnect(); };
  }, [bubbleNode, headerNode, labelNodes, night, selected, invalidate, size.width, size.height]);
  useFrame(() => {
    projectedCamera.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!layoutDirty.current && projectedCamera.equals(labelCamera)) return;
    labelCamera.copy(projectedCamera);
    const compact = compactSigns.matches;
    if (compact && layoutDirty.current) {
      // Read mounted HUD geometry on resize, not during every camera frame.
      const village = headerNode.current?.closest("[data-village-prototype]");
      const stage = gl.domElement.getBoundingClientRect();
      obstructions.current = Array.from(village?.querySelectorAll(
        ":scope > header > *, [data-map-camera], [data-team-panel], [data-world-objective], [data-kq-daily-shortcut], [data-village-objective-slot]"
      ) ?? []).flatMap(node => {
        const rect = node.getBoundingClientRect();
        return rect.height && rect.width ? [{ left: rect.left - stage.left, right: rect.right - stage.left,
          top: rect.top - stage.top, bottom: rect.bottom - stage.top }] : [];
      });
      for (const [id, label] of labelNodes.current) {
        if (label.dataset.villageBuilding || id === "korrigans") signSizes.current.set(id, { width: label.offsetWidth, height: label.offsetHeight });
      }
    }
    layoutDirty.current = false;
    const occupied: VillageLabelBounds[] = compact ? [...obstructions.current] : [];
    if (compact) {
      const [mailboxX, groundY, mailboxZ] = VILLAGE_MAILBOX_POSITION;
      labelPosition.set(mailboxX, groundY + 1.75, mailboxZ).project(camera);
      const x = (labelPosition.x + 1) * size.width / 2, y = (1 - labelPosition.y) * size.height / 2;
      occupied.push({ left: x - 10, right: x + 10, top: y - 10, bottom: y + 10 });
    }
    const market = buildings.find(({ place }) => place.id === "market");
    const warehouse = buildings.find(({ place }) => place.id === "warehouse");
    const positionLabel = (id: string, x3: number, z3: number, groundY = .4) => {
      const label = labelNodes.current.get(id);
      if (!label) return;
      label.style.removeProperty("visibility");
      labelPosition.set(x3, groundY, z3).project(camera);
      let x = (labelPosition.x + 1) * size.width / 2, y = (1 - labelPosition.y) * size.height / 2;
      const offscreen = labelPosition.z > 1 || Math.abs(labelPosition.x) > 1 || Math.abs(labelPosition.y) > 1;
      const dimensions = compact && !offscreen ? signSizes.current.get(id) : undefined;
      // When the two roofs line up, the hall's sign would cover the market sail.
      // Stay beside the hall or above its ridge until the camera orbits away.
      if (id === "warehouse" && market && warehouse && !offscreen) {
        labelPosition.copy(market.anchor).project(camera);
        const dx = (labelPosition.x + 1) * size.width / 2 - x;
        const dy = (1 - labelPosition.y) * size.height / 2 - y;
        const overlap = 1 - THREE.MathUtils.smoothstep(Math.hypot(dx, dy) / camera.zoom, 2, 5);
        const shift = Math.min(6.5 * camera.zoom, 112);
        const above = dimensions && x < shift + dimensions.width / 2 + 5;
        if (above) {
          labelPosition.copy(warehouse.anchor).project(camera);
          const top = (1 - labelPosition.y) * size.height / 2 - dimensions.height - 4;
          y = THREE.MathUtils.lerp(y, top, overlap);
        } else {
          x -= Math.min(shift, Math.max(0, x - 65)) * overlap;
          y -= Math.min(68, 2.2 * camera.zoom) * overlap;
        }
        if (overlap > .5) label.dataset.signSide = above ? "top" : "left";
        else delete label.dataset.signSide;
      }
      if (dimensions) {
        const sign = placeVillageLabel(x, y, dimensions.width, dimensions.height, size, occupied);
        label.style.transform = `translate(${sign.x}px, ${sign.y}px)`;
        label.dataset.crowded = String(!sign.placed);
        label.tabIndex = sign.placed ? 0 : -1;
      } else {
        label.style.transform = `translate(${x}px, ${y}px) translate(-50%, 0)`;
        delete label.dataset.crowded;
        label.tabIndex = 0;
      }
      label.dataset.offscreen = String(offscreen);
    };
    // Give the focused sign first refusal on space. This never changes the map collider.
    const focus = buildings.find(({ place }) => place.id === keyboardFocus);
    if (focus) positionLabel(focus.place.id, focus.position[0], focus.position[2] + focus.place.depth * focus.place.scale / 2 + 0.75);
    for (const { place, position } of buildings) {
      if (place.id !== focus?.place.id) positionLabel(place.id, position[0], position[2] + place.depth * place.scale / 2 + 0.75);
    }
    positionLabel(HEMP_FARM_ID, HEMP_FARM.position[0], HEMP_FARM.position[2] + HEMP_FARM.footprint.depth * HEMP_FARM.scale / 2 + .52, HEMP_FARM.position[1] + .28);
    positionLabel("mailbox", VILLAGE_MAILBOX_POSITION[0], VILLAGE_MAILBOX_POSITION[2] + 0.9);
    if (night) positionLabel("korrigans", VILLAGE_KORRIGAN_GLADE.x + 1.54, VILLAGE_KORRIGAN_GLADE.z + 1.4, .10);
    if (active && bubbleNode.current && !bubbleNode.current.hasAttribute("data-village-visit-scene")) {
      labelPosition.copy(active.anchor).project(camera);
      const headerBottom = headerNode.current?.getBoundingClientRect().bottom ?? 0;
      const clearHeader = headerBottom - gl.domElement.getBoundingClientRect().top + 8;
      positionVillageBubble(bubbleNode.current, bubbleTail.current,
        (labelPosition.x + 1) * size.width / 2, (1 - labelPosition.y) * size.height / 2, size.width, size.height, { clearHeader });
    }
    if (!ready.current) {
      ready.current = true;
      gl.domElement.setAttribute("data-village-ready", "true");
      onReady();
    }
  });
  const choose = (event: ThreeEvent<MouseEvent>, id: VillagePlaceId) => {
    if (event.delta > 5) return;
    event.stopPropagation(); onSelect(id);
  };
  return <>
    <group ref={playerLayer} visible={!playerIndoors} />
    <CameraRig request={cameraRequest} focus={keyboardFocus === "mailbox" ? mailboxFocus : keyboardFocus === HEMP_FARM_ID ? hempFarmFocus : buildings.find(({ place }) => place.id === keyboardFocus)?.anchor ?? (compactSigns.matches ? undefined : active?.anchor)} onDrag={setDragging} motion={motion} night={night} controlsBlocked={controlsBlocked} supportOpen={supportOpen} restoreSupportView={restoreSupportView} />
    <VillageAtmosphere terrain={terrain} surface={surface} buildings={buildings} activity={activity} motion={motion} focusBuilding={focusBuilding} reaction={reaction} korriganReaction={korriganReaction} night={night} dragging={dragging} quality={quality} onOpenGuide={onOpenGuide} labelNodes={labelNodes} />
    <primitive object={terrain} onClick={(event: ThreeEvent<MouseEvent>) => { if (event.delta <= 5) { event.stopPropagation(); onCloseActivities(); walkTo(event.point); } }} />
    <group position={VILLAGE_MAILBOX_POSITION}
      onClick={event => { if (event.delta > 5) return; event.stopPropagation(); onOpenMailbox(); }}
      onPointerOver={event => { event.stopPropagation(); gl.domElement.style.setProperty("cursor", "pointer"); }}
      onPointerOut={() => { gl.domElement.style.removeProperty("cursor"); }}>
      <primitive object={mailbox} />
    </group>
    <group position={HEMP_FARM.position} scale={HEMP_FARM.scale}>
      <primitive object={hempFarm} />
      {!controlsBlocked && <mesh name="village-hemp-farm-collider" geometry={hempFarmCollider}
        onClick={event => choose(event, HEMP_FARM_ID)}
        onPointerOver={event => { event.stopPropagation(); gl.domElement.style.setProperty("cursor", "pointer"); onHover(HEMP_FARM_ID); }}
        onPointerOut={() => { gl.domElement.style.removeProperty("cursor"); onHover(null); }}>
        <meshBasicMaterial visible={false} />
      </mesh>}
    </group>
    {buildings.map(({ place, object, position }) => <group key={place.id} position={position} scale={place.scale}
      onClick={event => choose(event, place.id)}
      onPointerOver={event => { event.stopPropagation(); gl.domElement.style.setProperty("cursor", "pointer"); onHover(place.id); }}
      onPointerOut={() => { gl.domElement.style.removeProperty("cursor"); onHover(null); }}>
      <primitive object={object} />
      {selected === place.id && !cameraRequest.inset ? <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <ringGeometry args={[place.id === "missions" ? 1.4 : 3, place.id === "missions" ? 1.55 : 3.13, 64]} />
        <meshBasicMaterial color="#f8cb57" side={THREE.DoubleSide} />
      </mesh> : null}
    </group>)}
  </>;
}

function VillageLighting({ calendar }: { calendar?: VillageCalendar | null }) {
  const ambient = useRef<THREE.AmbientLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const rim = useRef<THREE.DirectionalLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const get = useThree(state => state.get);
  useLayoutEffect(() => {
    if (!ambient.current || !hemi.current || !rim.current || !key.current) return;
    const { gl, invalidate, scene } = get();
    const palette = sampleVillageLighting(calendar?.minuteOfDay ?? null, calendar?.landscapeMonth, calendar?.weather);
    // Let sunlit sand fill the facades, with a cool edge on dark slate roofs.
    // Back off exposure as the fill rises. Leave night and lanterns unchanged.
    const daylight = 1 - palette.lamps;
    ambient.current.intensity = palette.ambient;
    hemi.current.intensity = palette.hemi * (1 + daylight * .18);
    hemi.current.color.copy(palette.sky);
    hemi.current.groundColor.copy(palette.ground).lerp(VILLAGE_BOUNCE, daylight * .4);
    rim.current.intensity = palette.rim.power * (1 + daylight * .4);
    rim.current.color.copy(palette.rim.color);
    key.current.intensity = palette.key.power;
    key.current.color.copy(palette.key.color).lerp(VILLAGE_SUN, daylight * .22);
    if (key.current.position.y !== palette.altitude) {
      key.current.position.y = palette.altitude;
      gl.shadowMap.needsUpdate = true;
    }
    gl.toneMappingExposure = palette.exposure * (1 - daylight * .055);
    gl.setClearColor(palette.clear, 1);
    const marine = scene.getObjectByName("village-marine");
    if (marine) applyVillageWaterLight(marine, palette.water, calendar?.weather === "rain");
    applyVillageEmissives(scene, palette.lamps);
    invalidate();
  }, [get, calendar]);
  return <>
    <ambientLight ref={ambient} />
    <hemisphereLight ref={hemi} />
    <directionalLight ref={rim} position={light.rim.position} />
    <directionalLight ref={key} position={light.key.position} castShadow
      shadow-mapSize={[2048, 2048]} shadow-camera-left={-33} shadow-camera-right={33}
      shadow-camera-top={33} shadow-camera-bottom={-33} shadow-camera-near={1} shadow-camera-far={100}
      shadow-bias={-0.0005} shadow-normalBias={0.04} />
  </>;
}

function ContextRecovery({ onUnavailable }: Pick<Props, "onUnavailable">) {
  const { gl } = useThree();
  useEffect(() => {
    const lost = (event: Event) => { event.preventDefault(); onUnavailable(); };
    gl.domElement.addEventListener("webglcontextlost", lost);
    return () => gl.domElement.removeEventListener("webglcontextlost", lost);
  }, [gl, onUnavailable]);
  return null;
}

/** Bounded diagnostics: CPU submission, not GPU execution time. */
function RenderMetrics({ onDprChange }: { onDprChange: (value: number) => void }) {
  const { gl, size } = useThree();
  const smallViewport = Math.min(size.width, size.height) < 600;
  useEffect(() => {
    const original = gl.render;
    const preferred = Math.min(window.devicePixelRatio || 1, smallViewport ? 1.25 : 1.5);
    onDprChange(preferred);
    let last = 0, frames = 0, lateFrames = 0, adapted = false;
    gl.render = function (scene, camera) {
      const started = performance.now();
      original.call(gl, scene, camera);
      // Buildings and terrain are static. Ambient actors use contact shapes;
      // regenerating the entire 2048² shadow map every wave frame is unnecessary.
      gl.shadowMap.autoUpdate = false;
      const data = gl.domElement.dataset;
      data.renderSubmitMs = (performance.now() - started).toFixed(3);
      data.frameInterval = (last ? started - last : 0).toFixed(3);
      data.renderFrames = String(++frames);
      if (frames === 1 || frames % 8 === 0) {
        data.drawCalls = String(gl.info.render.calls);
        data.triangles = String(gl.info.render.triangles);
        data.geometries = String(gl.info.memory.geometries);
        data.textures = String(gl.info.memory.textures);
        data.dpr = String(gl.getPixelRatio());
      }
      if (smallViewport && preferred > 1 && !adapted && data.motionState === "running") {
        const interval = started - last;
        lateFrames = interval > 42 && interval < 160 ? lateFrames + 1 : Math.max(0, lateFrames - 1);
        if (lateFrames >= 12) { adapted = true; onDprChange(1); }
      }
      last = started;
    };
    return () => { gl.render = original; };
  }, [gl, onDprChange, smallViewport]);
  return null;
}

export default function VillageCanvas(props: Props) {
  const [dpr, setDpr] = useState<number | [number, number]>([1, 1.5]);
  return <Canvas orthographic frameloop="demand" shadows={{ type: THREE.PCFShadowMap }} dpr={dpr}
    camera={{ position: [34, 33, 36], near: 0.1, far: 180, zoom: 20 }}
    gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    fallback={<p>La vue 3D est indisponible sur ce navigateur.</p>}
    onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; }}>
    <ContextRecovery onUnavailable={props.onUnavailable} />
    <RenderMetrics onDprChange={setDpr} />
    <VillageWorld {...props} />
    <VillageLighting calendar={props.calendar} />
  </Canvas>;
}
