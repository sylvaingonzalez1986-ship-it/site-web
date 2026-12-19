import * as THREE from "three";
import type { KqWarehouseServiceZone } from "@/lib/kanab-quest-warehouse";
import { createRoomResources } from "./KqGrowRoomGeometry";
import { CAMERA_HEIGHT, cameraBearing, ELEVATION_COS, ELEVATION_SIN, type GrowCamera } from "./KqGrowRoomProjection";
import { makeGrowBuilding, setGrowRoomCutaway } from "./KqGrowRoomShell";
import { releaseStation } from "./KqGrowRoomWorldArt";
import { makePostHarvestModels } from "./KqPostHarvestModels";

export type PostRenderInput = {
  columns: number;
  rows: number;
  kind: "drying" | "storage";
  fixtures: readonly KqWarehouseServiceZone[];
  running: ReadonlySet<string>;
  failed: ReadonlySet<string>;
  loads: ReadonlyMap<string, number>;
  camera: GrowCamera;
  scale: number;
  width: number;
  height: number;
  motion: boolean;
  visible: boolean;
};
type Hit = { id: string; cell?: { x: number; y: number } };

// React may rebuild the arrays on every pointer event. Only changes in physical
// layout, inventory or device state should allocate new instance buffers.
function sameFixtures(a: PostRenderInput, b: PostRenderInput) {
  if (a.fixtures.length !== b.fixtures.length || a.loads.size !== b.loads.size) return false;
  if (a.loads !== b.loads) {
    for (const [cell, load] of a.loads) if (b.loads.get(cell) !== load) return false;
  }
  return a.fixtures.every((f, index) => {
    const next = b.fixtures[index];
    return f.id === next.id && f.deviceCode === next.deviceCode && f.x === next.x && f.y === next.y &&
      f.width === next.width && f.height === next.height && f.rotation === next.rotation &&
      a.running.has(f.id) === b.running.has(f.id) && a.failed.has(f.id) === b.failed.has(f.id);
  });
}

export function createPostHarvestRenderer(canvas: HTMLCanvasElement, onLost: () => void) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 230);
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight("#ffe2aa", 2.54);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -.00045;
  key.shadow.normalBias = .018;
  const fill = new THREE.DirectionalLight("#a6d9f1", .93);
  fill.position.set(4, 5, 8);
  scene.add(new THREE.HemisphereLight("#cde9ef", "#788784", 1.34), key, key.target, fill);

  const resources = createRoomResources();
  const ray = new THREE.Raycaster(), cursor = new THREE.Vector2();
  let shell: THREE.Group | undefined;
  let models: ReturnType<typeof makePostHarvestModels> | undefined;
  let previous: PostRenderInput | undefined;
  let disposed = false, lost = false, visible = false;
  let frame = 0, timer = 0, elapsed = 0, lastTick: number | undefined;

  function stop() {
    cancelAnimationFrame(frame);
    window.clearTimeout(timer);
    frame = timer = 0;
    lastTick = undefined;
    visible = false;
  }
  function contextLost() {
    if (disposed || lost) return;
    lost = true;
    stop();
    onLost();
  }
  canvas.addEventListener("webglcontextlost", contextLost);

  function schedule() {
    if (!frame && visible) frame = requestAnimationFrame(draw);
  }
  function draw(time: number) {
    frame = 0;
    if (!visible || !models) return;
    if (models.hasAnimation && previous?.motion) {
      // Only a powered rotor needs idle frames. Full-rate camera changes keep
      // their own cadence, and hidden tabs never accumulate animation time.
      elapsed += Math.max(0, Math.min(time - (lastTick ?? time), 100)) / 1000;
      lastTick = time;
      models.animate(elapsed);
      window.clearTimeout(timer);
      timer = window.setTimeout(schedule, 36);
    }
    renderer.render(scene, camera);
  }

  function update(input: PostRenderInput) {
    if (disposed || lost) return;
    const { width, height, scale, columns, rows, kind } = input;
    if (!input.visible || width <= 0 || height <= 0 || !(scale > 0)) { stop(); return; }
    const resize = !previous || previous.width !== width || previous.height !== height;
    const roomChanged = !previous || previous.kind !== kind || previous.columns !== columns || previous.rows !== rows;
    const changed = roomChanged || !previous || !sameFixtures(previous, input);
    const view = input.camera, old = previous?.camera;
    if (visible && !changed && !resize && previous?.motion === input.motion && previous.scale === scale &&
        old?.x === view.x && old.z === view.z && old.yaw === view.yaw) return;
    visible = true;
    previous = input;
    if (resize) renderer.setSize(width, height, false);
    if (!shell || roomChanged) {
      if (shell) releaseStation(shell);
      // The renovated shell has two calibrated floor plans. Extra dryer bays
      // lengthen the envelope only. Equipment remains in exact metre units.
      const base = rows === 25 ? 40 : 10;
      shell = makeGrowBuilding(resources, { version: 1, width: base, depth: rows, entry: { x: 0, z: rows / 2 + .7 }, items: [] });
      shell.scale.x = columns / base;
      const tint = new THREE.Color(kind === "storage" ? "#d0b58a" : "#9abac1");
      for (const part of shell.children) {
        if (part instanceof THREE.InstancedMesh && part.material === resources.materials.floor) part.setColorAt(0, tint);
      }
      scene.add(shell);
      const reach = Math.hypot(columns + 3, rows + 3) * .63;
      Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, far: reach * 4 + 40 });
      key.shadow.camera.updateProjectionMatrix();
      key.position.set(-reach * .61, reach * 1.28, -reach * .54);
    }
    if (changed) {
      if (models) {
        scene.remove(models.group);
        models.dispose();
      }
      models = makePostHarvestModels(input, resources);
      scene.add(models.group);
      models.group.updateMatrixWorld(true);
    }
    if (!input.motion || !models?.hasAnimation) {
      window.clearTimeout(timer);
      lastTick = undefined;
    }
    const { sin, cos } = cameraBearing(view.yaw);
    if (setGrowRoomCutaway(shell, sin, cos) || changed) renderer.shadowMap.needsUpdate = true;
    camera.left = -width / (2 * scale);
    camera.right = -camera.left;
    camera.top = height / (2 * scale);
    camera.bottom = -camera.top;
    camera.position.set(view.x + sin * ELEVATION_COS * 85, CAMERA_HEIGHT + ELEVATION_SIN * 85, view.z + cos * ELEVATION_COS * 85);
    camera.lookAt(view.x, CAMERA_HEIGHT, view.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // Keep the shadows, models and SVG picked cell in the same display frame.
    // The animation loop is needed only for a powered fan.
    if (frame) cancelAnimationFrame(frame);
    draw(performance.now());
  }

  // Pointer positions and overlay projection are both in CSS pixels. A raised
  // shelf can cover a different floor cell, so resolve the actual mesh first.
  function pick(x: number, y: number): Hit | null {
    if (!visible || !models || !previous || x < 0 || y < 0 || x >= previous.width || y >= previous.height) return null;
    ray.setFromCamera(cursor.set(2 * x / previous.width - 1, 1 - 2 * y / previous.height), camera);
    for (const hit of ray.intersectObject(models.group, true)) {
      const picks = hit.object.userData.picks as Hit[] | undefined;
      const item = picks?.[hit.instanceId ?? 0];
      if (item) return item;
    }
    return null;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    canvas.removeEventListener("webglcontextlost", contextLost);
    models?.dispose();
    if (shell) releaseStation(shell);
    key.shadow.dispose();
    resources.dispose();
    renderer.dispose();
    if (!lost && !canvas.isConnected) renderer.forceContextLoss();
  }
  return { update, pick, dispose };
}
