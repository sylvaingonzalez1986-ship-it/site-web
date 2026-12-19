import { createCanvas } from "@napi-rs/canvas";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Scene } from "three";
import { projectRoomPoint } from "./KqGrowRoomProjection";
import { createPostHarvestRenderer, type PostRenderInput } from "./KqPostHarvestRenderer";

// Only the GPU is stubbed. Real meshes, camera matrices and ray intersections
// exercise the same picking path as the touch controls.
const { render } = vi.hoisted(() => ({ render: vi.fn<(scene: Scene) => void>() }));
vi.mock("three", async importOriginal => ({
  ...await importOriginal<typeof import("three")>(),
  WebGLRenderer: class {
    shadowMap = {};
    render = render;
    setPixelRatio() {}
    setClearColor() {}
    setSize() {}
    dispose() {}
    forceContextLoss() {}
  },
}));

function room(): PostRenderInput {
  return {
    columns: 10, rows: 10, kind: "drying", width: 342, height: 282, scale: 17,
    camera: { x: 0, z: 0, yaw: 0, zoom: 1 }, motion: true, visible: true,
    fixtures: [{ id: "fan", name: "Ventilateur", kind: "drying", x: 4, y: 5, width: 1, height: 1, deviceCode: "KQ-DRY-FAN" }],
    running: new Set(), failed: new Set(), loads: new Map(),
  };
}

describe("Séchoir et stockage 3D", () => {
  beforeEach(() => {
    render.mockClear();
    vi.useFakeTimers();
    vi.stubGlobal("window", globalThis);
    vi.stubGlobal("document", { createElement: () => createCanvas(256, 256) });
    vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => setTimeout(() => fn(performance.now()), 16));
    vi.stubGlobal("cancelAnimationFrame", clearTimeout);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it.each([[10, 10], [20, 10], [40, 25], [50, 25]])("garde les objets à l'échelle sur %i × %i et les sélectionne sur un tour complet", (columns, rows) => {
    const engine = createPostHarvestRenderer(new EventTarget() as HTMLCanvasElement, vi.fn());
    const input = room();
    const x = columns - 2, y = rows - 3;
    const fixture = { ...input.fixtures[0], x, y };
    let original;
    try {
      for (let i = 0; i <= 8; i++) {
        const camera = { yaw: i * Math.PI / 4, x: x + .21 - columns / 2, z: y + .95 - rows / 2, zoom: 3 };
        engine.update({ ...input, columns, rows, camera, scale: 50, fixtures: [{ ...fixture }] });
        vi.advanceTimersByTime(20);
        const point = projectRoomPoint(x + .5 - columns / 2, 1.03, y + .5 - rows / 2, camera, 50, input.width, input.height);
        expect(engine.pick(point.x, point.y)).toEqual({ id: "fan", cell: { x, y } });
        const scene = render.mock.calls.at(-1)![0];
        const mesh = scene.getObjectByName("post-harvest-stations");
        expect(mesh).toBeDefined();
        if (!original) original = mesh;
        expect(mesh).toBe(original);
        expect(scene.getObjectByName("renovated-warehouse-shell")?.scale.x).toBe(columns / (rows === 25 ? 40 : 10));
      }
    } finally { engine.dispose(); }
  });

  it("distingue deux cases d'une étagère par leur face haute et suit le déplacement", () => {
    const engine = createPostHarvestRenderer(new EventTarget() as HTMLCanvasElement, vi.fn());
    const input = room();
    const fixture = { ...input.fixtures[0], id: "rack", kind: "storage" as const, deviceCode: "LP-SUPER-1L", width: 2 };
    try {
      for (const column of [4, 7]) {
        engine.update({ ...input, kind: "storage", fixtures: [{ ...fixture, x: column }] });
        for (const x of [column, column + 1]) {
          const point = projectRoomPoint(x - 4.5, 1.24, .5, input.camera, input.scale, input.width, input.height);
          expect(engine.pick(point.x, point.y)).toEqual({ id: "rack", cell: { x, y: 5 } });
        }
      }
    } finally { engine.dispose(); }
  });

  it("économise les images au repos, en pause, hors écran et après perte du contexte", () => {
    const canvas = new EventTarget() as HTMLCanvasElement;
    const lost = vi.fn(), engine = createPostHarvestRenderer(canvas, lost);
    const input = room();
    try {
      engine.update(input);
      vi.advanceTimersByTime(300);
      expect(render).toHaveBeenCalledTimes(1);
      const moving = { ...input, running: new Set(["fan"]) };
      engine.update(moving);
      vi.advanceTimersByTime(300);
      expect(render.mock.calls.length).toBeGreaterThan(2);
      engine.update({ ...moving, motion: false });
      vi.advanceTimersByTime(32);
      expect(vi.getTimerCount()).toBe(0);
      engine.update(moving);
      engine.update({ ...moving, visible: false });
      expect(vi.getTimerCount()).toBe(0);
      engine.update(moving);
      canvas.dispatchEvent(new Event("webglcontextlost"));
      expect(lost).toHaveBeenCalledOnce();
      expect(vi.getTimerCount()).toBe(0);
      expect(engine.pick(171, 141)).toBeNull();
    } finally { engine.dispose(); }
  });
});
