import { ROOM_ACTIVITY, bindRoomActivity } from "./building-room-activity";
import * as THREE from "three";
import { lightBuildingRoom } from "./building-room-lighting";
import { addContactShadows, bindStationObjectHighlight, createStationHalo } from "./building-station-feedback";
import { addBuildingWallPrint } from "./building-wall-prints";
import { createInteriorObjectArt, createInteriorRoomArt, disposeInteriorArt } from "./interior-art";
import type { InteriorRoom } from "./interior-types";
import { sampleVillageLighting, VILLAGE_LIGHT } from "./village-lighting";
import type { VillageCalendar } from "./village-calendar";
import { getVillageWindowFoliage } from "./village-seasons";
import { createVillageLoic } from "./village-loic";
import type { VillageNpcRig } from "./village-npc-types";

type BuildingRendererCallbacks = {
  choose: (id: string) => void;
  ready: () => void;
  unavailable: () => void;
  hover?: (id: string | null) => void;
  highlight?: (id: string | null) => void;
};

type BuildingIsometricRenderer = {
  dispose: () => void;
  setFocus: (id: string | null) => void;
  activate: (id: string) => void;
  setMotion: (enabled: boolean) => void;
  setView: (angleDegrees: number, zoom: number) => void;
  setNight: (night: boolean) => void;
  setOutside: (calendar: VillageCalendar | null) => void;
};

export function frameRoom(camera: THREE.OrthographicCamera, meshes: THREE.Mesh[], angleDegrees = 0) {
  const bounds = new THREE.Box3();
  const point = new THREE.Vector3();
  const toCamera = new THREE.Matrix4();
  const angle = Math.PI / 4 + angleDegrees * Math.PI / 180;
  camera.position.set(Math.sin(angle) * Math.SQRT2, 1, Math.cos(angle) * Math.SQRT2).setLength(32);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  for (const mesh of meshes) {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    if (!box || box.isEmpty()) continue;
    toCamera.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          bounds.expandByPoint(point.set(x, y, z).applyMatrix4(toCamera));
        }
      }
    }
  }
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  camera.translateX(center.x);
  camera.translateY(center.y);
  camera.updateMatrixWorld();
  return size.multiplyScalar(1.09);
}

export function fitBuildingProjection(camera: THREE.OrthographicCamera, span: THREE.Vector3, aspect: number, zoom = 1) {
  const halfHeight = Math.max(span.y, span.x / aspect) / (2 * zoom);
  camera.left = -halfHeight * aspect;
  camera.right = halfHeight * aspect;
  camera.top = halfHeight;
  camera.bottom = -halfHeight;
  camera.updateProjectionMatrix();
}

export function createBuildingIsometricRenderer(
  canvas: HTMLCanvasElement,
  room: InteriorRoom,
  callbacks: BuildingRendererCallbacks,
): BuildingIsometricRenderer {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  const model = new THREE.Group();
  // Granite in the competition scene is replaced asynchronously; leave that
  // special venue's original texture ownership unchanged.
  const textures = room.id === "competition" ? undefined : new Map<string, THREE.DataTexture>();
  let windowCrown: THREE.Object3D | undefined;
  const crownPaints: THREE.MeshStandardMaterial[] = [];
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight(VILLAGE_LIGHT.key.color, VILLAGE_LIGHT.key.power);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const meshes: THREE.Mesh[] = [];
  const residents: THREE.Object3D[] = [];
  const residentMeshes = new Set<THREE.Object3D>();
  const destinations = new Map<THREE.Object3D, string>();
  const halos = new Map<string, THREE.Group>();
  const bank = room.id === "bank";
  const commerce = room.id === "market";
  const objectLights = new Map<string, ReturnType<typeof bindStationObjectHighlight>>();
  let guide: VillageNpcRig | undefined;
  let span: THREE.Vector3;
  let invalidatePrint: (() => void) | undefined;
  try {
    renderer.setClearColor(0, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = lightBuildingRoom(scene, key, room);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    scene.add(model);
    model.add(createInteriorRoomArt(room, { cutaway: true, textures }));
    windowCrown = model.getObjectByName("window-headland-foliage");
    windowCrown?.traverse(child => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        child.material = child.material.clone();
        crownPaints.push(child.material);
      }
    });
    if (room.id === "missions") {
      guide = createVillageLoic();
      guide.object.name = "daytime-resident";
      guide.object.position.set(1.52, .023, 2.18);
      guide.object.rotation.y = .58;
      model.add(guide.object);
    }
    for (const object of room.objects) {
      const furniture = createInteriorObjectArt(object, room.id, textures);
      furniture.position.set(object.x, .016 + (object.elevation ?? 0), object.z);
      model.add(furniture);
      if (object.href || object.kind === "exit") {
        if (commerce && object.kind !== "exit") objectLights.set(object.id, bindStationObjectHighlight(furniture));
        furniture.traverseVisible(child => {
          if (child instanceof THREE.Mesh) destinations.set(child, object.id);
        });
      }
    }
    // A wall illustration is enhancement, not a prerequisite for the room or
    // its hit targets. Render furniture and the painted frame immediately.
    addBuildingWallPrint(model, room.id, () => invalidatePrint?.());
    model.updateMatrixWorld(true);
    model.traverseVisible(child => {
      if (child.name === "daytime-resident") {
        residents.push(child);
        child.traverse(part => residentMeshes.add(part));
      }
      if (!(child instanceof THREE.Mesh)) return;
      meshes.push(child);
      if (bank && child.name.endsWith("-gold") && child.material instanceof THREE.MeshStandardMaterial) {
        child.material.roughness = .42;
        child.material.metalness = .28;
      }
    });
    span = frameRoom(camera, meshes);
    addContactShadows(model, room.objects);
    for (const object of room.objects) {
      if (!object.href && object.kind !== "exit") continue;
      if (commerce && object.kind !== "exit") continue;
      const halo = createStationHalo(object);
      halos.set(object.id, halo);
      model.add(halo);
    }
  } catch (error) {
    disposeModel();
    key.shadow.dispose();
    renderer.dispose();
    throw error;
  }

  const daylightIntensity = key.intensity;
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const cue = ROOM_ACTIVITY[room.id];
  const applyActivity = bindRoomActivity(model, room.id);
  const wheel = bank ? model.getObjectByName("bank-vault-wheel") : undefined;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let motion = true;
  let night = false;
  let hovered: string | null = null;
  let focused: string | null = null;
  let feedbackId: string | null = null;
  let active: { id: string; at: number } | null = null;
  let timer = 0;
  let elapsed = -(cue?.start ?? 0);
  let previous: number | undefined;
  let cycle = 0;
  let guidePosing = false;
  let press: { pointerId: number; id: string; x: number; y: number } | undefined;
  let released: typeof press;
  let frame = 0;
  let width = 0;
  let height = 0;
  let pixelRatio = 0;
  let angle = 0;
  let zoom = 1;
  let dirty = true;
  let visible = false;
  let ready = false;
  let lost = false;
  let disposed = false;

  function schedule() {
    if (!frame && dirty && canDraw()) {
      frame = requestAnimationFrame(draw);
    }
  }

  function canDraw() {
    return visible && !document.hidden && !lost && !disposed;
  }

  function stopTimer() {
    window.clearTimeout(timer);
    timer = 0;
  }

  function disposeModel() {
    guide?.object.removeFromParent();
    guide?.dispose();
    disposeInteriorArt(model);
  }

  function pose(now: number) {
    stopTimer();
    const enabled = motion && !reduced.matches;
    const activationDuration = enabled ? 440 : 180;
    if (active && now - active.at >= activationDuration) active = null;
    const activationProgress = active ? Math.max(0, (now - active.at) / activationDuration) : 0;
    const currentHalo = active?.id ?? focused ?? hovered;
    for (const [id, halo] of halos) {
      halo.visible = id === currentHalo;
      if (!halo.visible) continue;
      const scale = active ? 1 + (enabled ? .08 * (1 - activationProgress) : .08) : 1;
      halo.scale.set(scale, scale, 1);
    }

    // Market furniture itself glows, leaving its silhouette unobstructed.
    // The active (pressed) state is stronger than keyboard focus or hover.
    if (commerce) {
      for (const [id, paint] of objectLights) paint(id === currentHalo ? (active ? .36 : .22) : 0);
      if (feedbackId !== currentHalo) {
        feedbackId = currentHalo;
        callbacks.highlight?.(currentHalo);
      }
    }

    let delay = active ? Math.max(0, active.at + activationDuration - now) : Infinity;
    if (active && enabled) delay = Math.min(delay, 65);
    if (wheel) {
      const progress = enabled && active?.id === "bank" ? activationProgress : 0;
      wheel.rotation.z = Math.sin(Math.PI * progress) * -.36;
    }
    if (cue && !night && (enabled || reduced.matches)) {
      // Advance only while visible. Long sleeps between gestures don't need frames.
      const delta = previous === undefined ? 0 : Math.max(0, now - previous);
      previous = enabled ? now : undefined;
      if (enabled) elapsed += Math.min(delta, Math.max(0, -elapsed) + 100);
      else elapsed = -cue.start;
      if (elapsed >= cue.duration) {
        cycle++;
        elapsed = -cue.rest - (cycle * 541 % 1350);
      }
      const progress = Math.max(0, elapsed / cue.duration);
      const nod = active && enabled && active.id !== "exit" ? Math.sin(Math.PI * activationProgress) : 0;
      applyActivity(progress, nod);
      if (guide && (progress || guidePosing)) {
        const weight = Math.sin(Math.PI * progress) ** 2;
        const greeting = progress > 0 && progress < .77;
        guide.update({ time: progress * cue.duration / 1000, delta: Math.min(.1, delta / 1000),
          reduced: !progress, quality: "low", visible: () => true }, {
          activity: greeting ? "greeting" : "idle",
          speed: 0, stride: 0, lookYaw: -.78 * weight, lookPitch: .12 * weight,
          emphasis: nod, attention: weight, fishingPhase: "wait", phaseProgress: progress,
        });
        guidePosing = progress > 0;
      }
      if (enabled) delay = Math.min(delay, elapsed >= 0 ? 66 : -elapsed);
    }
    if (Number.isFinite(delay)) timer = window.setTimeout(invalidate, delay);
  }

  function draw(now: number) {
    frame = 0;
    if (!canDraw()) return;
    const nextWidth = canvas.clientWidth;
    const nextHeight = canvas.clientHeight;
    const nextRatio = Math.min(window.devicePixelRatio || 1, 1.65);
    if (!nextWidth || !nextHeight) return;
    dirty = false;
    // A transparent canvas can be resized by CSS without rebuilding scene geometry.
    try {
      pose(now);
      if (width !== nextWidth || height !== nextHeight || pixelRatio !== nextRatio) {
        width = nextWidth;
        height = nextHeight;
        pixelRatio = nextRatio;
        renderer.setDrawingBufferSize(width, height, pixelRatio);
        fitBuildingProjection(camera, span, width / height, zoom);
      }
      renderer.render(scene, camera);
    } catch {
      lost = true;
      ready = false;
      stopTimer();
      cancelPress();
      callbacks.unavailable();
      return;
    }
    if (!ready) {
      ready = true;
      callbacks.ready();
    }
  }

  function invalidate() {
    dirty = true;
    schedule();
  }

  function pick(event: PointerEvent) {
    if (!ready || lost || disposed) return;
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    if (!bounds.width || !bounds.height || x < 0 || y < 0 || x >= bounds.width || y >= bounds.height) return;
    pointer.set(2 * x / bounds.width - 1, 1 - 2 * y / bounds.height);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(meshes, false).find(entry => !night || !residentMeshes.has(entry.object));
    return hit && destinations.get(hit.object);
  }

  function hover(id: string | null) {
    if (hovered === id) return;
    hovered = id;
    canvas.style.cursor = id ? "pointer" : "";
    invalidate();
    callbacks.hover?.(id);
  }

  function activate(id: string) {
    if ((!halos.has(id) && !objectLights.has(id)) || disposed) return;
    active = { id, at: performance.now() };
    invalidate();
  }

  function pointerDown(event: PointerEvent) {
    press = undefined;
    released = undefined;
    if (!event.isPrimary || event.button !== 0) return;
    const id = pick(event);
    if (id) {
      press = { id, pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      if (commerce) activate(id);
    }
  }

  function moved(event: MouseEvent, start: NonNullable<typeof press>) {
    return Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8;
  }

  function pointerMove(event: PointerEvent) {
    if (press?.pointerId === event.pointerId && moved(event, press)) press = undefined;
    if (event.pointerType === "mouse" || event.pointerType === "pen") hover(pick(event) ?? null);
  }

  function pointerUp(event: PointerEvent) {
    if (!press || press.pointerId !== event.pointerId) return;
    const start = press;
    press = undefined;
    if (event.button === 0 && !moved(event, start) && pick(event) === start.id) {
      released = { ...start, x: event.clientX, y: event.clientY };
      activate(start.id);
    }
  }

  function click(event: MouseEvent) {
    const candidate = released;
    released = undefined;
    if (!candidate || !event.isTrusted || event.detail === 0 || event.button !== 0 || moved(event, candidate)) return;
    if (event instanceof PointerEvent && event.pointerId >= 0 && event.pointerId !== candidate.pointerId) return;
    // Keep the canvas in place until the gesture's compatibility click has been dispatched.
    callbacks.choose(candidate.id);
  }

  function pointerLeave() {
    press = undefined;
    hover(null);
  }

  function cancelPress() {
    released = undefined;
    pointerLeave();
  }

  function contextLost(event: Event) {
    event.preventDefault();
    previous = undefined;
    lost = true;
    ready = false;
    cancelAnimationFrame(frame);
    frame = 0;
    stopTimer();
    cancelPress();
    callbacks.unavailable();
  }

  function contextRestored() {
    lost = false;
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }

  const resize = new ResizeObserver(invalidate);
  function updateVisibility() {
    if (canDraw()) invalidate();
    else {
      previous = undefined;
      cancelAnimationFrame(frame);
      frame = 0;
      stopTimer();
    }
  }
  const visibility = new IntersectionObserver(entries => {
    visible = entries.some(entry => entry.intersectionRatio > 0);
    updateVisibility();
  }, { threshold: [0, .001] });
  resize.observe(canvas);
  visibility.observe(canvas);
  window.addEventListener("resize", invalidate);
  document.addEventListener("visibilitychange", updateVisibility);
  reduced.addEventListener("change", invalidate);
  canvas.addEventListener("pointerdown", pointerDown);
  canvas.addEventListener("pointermove", pointerMove);
  canvas.addEventListener("pointerup", pointerUp);
  canvas.addEventListener("click", click);
  canvas.addEventListener("pointercancel", cancelPress);
  canvas.addEventListener("pointerleave", pointerLeave);
  canvas.addEventListener("webglcontextlost", contextLost);
  canvas.addEventListener("webglcontextrestored", contextRestored);
  invalidatePrint = invalidate;
  schedule();

  if (room.id === "competition") {
    // Replace only this scene's granite grain. Render immediately with the stock
    // material, keep it on errors and never retain a texture after leaving.
    const texture = new THREE.TextureLoader().load("/placard/ui/competition/granit-estran-v1.webp", loaded => {
      if (disposed) { loaded.dispose(); return; }
      const previous = new Set<THREE.Texture>();
      const granite = new Set<THREE.MeshStandardMaterial>();
      for (const mesh of meshes) {
        if (mesh.name.startsWith("competition-open-air-granite-") && mesh.material instanceof THREE.MeshStandardMaterial)
          granite.add(mesh.material);
      }
      for (const material of granite) {
        if (material.map) previous.add(material.map);
        material.map = loaded;
        material.needsUpdate = true;
      }
      if (!granite.size) { loaded.dispose(); return; }
      previous.forEach(map => map.dispose());
      canvas.dataset.granite = "illustrated";
      invalidate();
    }, undefined, () => texture.dispose());
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  }

  return {
    activate,
    setOutside(calendar) {
      if (disposed || !calendar) return;
      const palette = sampleVillageLighting(calendar.minuteOfDay, calendar.landscapeMonth, calendar.weather);
      let changed = !key.color.equals(palette.key.color);
      if (changed) key.color.copy(palette.key.color);
      if (windowCrown) {
        const view = getVillageWindowFoliage(calendar.landscapeMonth);
        const shown = view.size > .035;
        if (windowCrown.scale.x !== view.size || windowCrown.visible !== shown) {
          windowCrown.scale.setScalar(view.size);
          windowCrown.visible = shown;
          renderer.shadowMap.needsUpdate = true;
        }
        crownPaints.forEach(material => {
          if (material.color.equals(view.color)) return;
          material.color.copy(view.color);
          changed = true;
        });
      }
      canvas.dataset.outdoorWeather = calendar.weather;
      canvas.dataset.outdoorSeason = calendar.season;
      if (changed || renderer.shadowMap.needsUpdate) invalidate();
    },
    setNight(value) {
      if (night === value || disposed) return;
      previous = undefined;
      night = value;
      // Leave local practical lights and ambient fill intact at night. This
      // changes the light balance without adding shadow passes or shaders.
      key.intensity = daylightIntensity * (value ? .78 : 1);
      for (const resident of residents) resident.visible = !value;
      canvas.dataset.residents = value ? "absent" : "present";
      cancelPress();
      renderer.shadowMap.needsUpdate = true;
      invalidate();
    },
    setFocus(id) {
      if (disposed || focused === id) return;
      focused = id;
      invalidate();
    },
    setView(angleDegrees, magnification) {
      if (!commerce || disposed || !Number.isFinite(angleDegrees) || !Number.isFinite(magnification)) return;
      const nextAngle = ((angleDegrees % 360) + 360) % 360;
      const nextZoom = Math.min(1.35, Math.max(.85, magnification));
      if (nextAngle === angle && nextZoom === zoom) return;
      if (nextAngle !== angle) {
        angle = nextAngle;
        model.updateMatrixWorld(true);
        span = frameRoom(camera, meshes, angle);
      }
      zoom = nextZoom;
      width = height = 0;
      cancelPress();
      invalidate();
    },
    setMotion(enabled) {
      if (disposed || motion === enabled) return;
      motion = enabled;
      previous = undefined;
      invalidate();
    },
    dispose() {
      disposed = true;
      invalidatePrint = undefined;
      previous = undefined;
      cancelAnimationFrame(frame);
      stopTimer();
      canvas.style.cursor = "";
      resize.disconnect();
      visibility.disconnect();
      window.removeEventListener("resize", invalidate);
      document.removeEventListener("visibilitychange", updateVisibility);
      reduced.removeEventListener("change", invalidate);
      canvas.removeEventListener("pointerdown", pointerDown);
      canvas.removeEventListener("pointermove", pointerMove);
      canvas.removeEventListener("pointerup", pointerUp);
      canvas.removeEventListener("click", click);
      canvas.removeEventListener("pointercancel", cancelPress);
      canvas.removeEventListener("pointerleave", pointerLeave);
      canvas.removeEventListener("webglcontextlost", contextLost);
      canvas.removeEventListener("webglcontextrestored", contextRestored);
      disposeModel();
      key.shadow.dispose();
      renderer.dispose();
      if (!canvas.isConnected) renderer.forceContextLoss();
    },
  };
}
