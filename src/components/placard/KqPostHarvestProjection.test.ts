import { describe, expect, it } from "vitest";
import { OVERVIEW } from "./KqGrowRoomProjection";
import { dragRoomFixture, fixtureCellAt, illustratedFixtureAt, moveCamera, postProjection, roomSteps, turnRoom } from "./KqPostHarvestProjection";

const mobile = { width: 320, height: 245, columns: 10, rows: 10 };
const shelf = {
  kind: "storage" as const, id: "storage:rack", deviceCode: "BROR-JARS-48",
  name: "Étagère", x: 2, y: 4, width: 2, height: 1,
};

describe("Caméra commune du séchoir et du stockage", () => {
  it.each([[10,10,320,245], [12,10,402,310], [40,25,844,300], [50,25,1440,640]])(
    "conserve les cases en vue sur %i × %i m (%i × %i px)", (columns, rows, width, height) => {
      const frame = { columns, rows, width, height };
      const scale = postProjection(frame, OVERVIEW).scale;
      for (let degrees = 0; degrees < 360; degrees += 15) {
        const plan = postProjection(frame, { ...OVERVIEW, yaw: degrees * Math.PI / 180 });
        expect(plan.scale).toBe(scale);
        for (const x of [0, columns - 1]) for (const y of [0, rows - 1]) {
          const point = plan.point(x + .5, y + .5);
          expect(point.x).toBeGreaterThan(0);
          expect(point.x).toBeLessThan(width);
          expect(point.y).toBeGreaterThan(0);
          expect(point.y).toBeLessThan(height);
          expect(plan.cell(point)).toEqual({ x, y });
        }
        expect(plan.cell(plan.point(-.1, 1))).toBeNull();
      }
    });
  it("revient exactement en vue initiale après huit crans dans les deux sens", () => {
    for (const step of [-1, 1]) {
      let yaw = 0;
      for (let i = 0; i < 8; i++) yaw = turnRoom(yaw + step * Math.PI / 4);
      expect(yaw).toBe(0);
    }
  });
  it.each([0, .35, 1.57, 2.91, -4.58])("garde la prise, les flèches et les limites à %f rad", yaw => {
    const plan = postProjection(mobile, { ...OVERVIEW, zoom: 2, yaw });
    const grip = plan.point(3.75, 4.5, 1.4);
    expect(dragRoomFixture(shelf, plan, grip, plan.point(5.75, 3.5, 1.4))).toEqual({x:4,y:3});
    expect(fixtureCellAt(shelf, { x:3, y:4 })).toBe(true);
    expect(fixtureCellAt(shelf, { x:4, y:4 })).toBe(false);
    const start = plan.point(shelf.x, shelf.y);
    for (const { angle, dest } of roomSteps(shelf, plan)) {
      const end = plan.point(dest.x, dest.y);
      expect(Math.abs(dest.x - shelf.x) + Math.abs(dest.y - shelf.y)).toBe(1);
      expect(Math.atan2(end.y - start.y, end.x - start.x)).toBeCloseTo(angle);
    }
  });
  it("choisit le ventilateur quand sa grille recouvre le pied du filet derrière lui", () => {
    const plan = postProjection({ ...mobile, illustrated: true }, { ...OVERVIEW, yaw: Math.PI / 4, zoom: 1.4 });
    const front = { ...shelf, x: 5, y: 5, width: 1, id: "ventilateur" };
    const back = { ...front, x: 4, id: "filet" };
    const pick = plan.point(5.5, 5.5, .9);
    expect(plan.cell(pick)).toEqual({ x: 4, y: 5 });
    const center = (f: { x: number; y: number }) => plan.point(f.x + .5, f.y + .5, .9);
    expect(illustratedFixtureAt(pick, plan, [back, front], center)).toBe(front);
  });
  it("garde la même case sous les deux doigts pendant le zoom et la rotation", () => {
    const from = postProjection(mobile, OVERVIEW).point(5.1, 5.2);
    const to = { x: from.x - 12, y: from.y + 5 };
    const camera = moveCamera(mobile, OVERVIEW, from, to, 2.5, -.8);
    const fixed = postProjection(mobile, camera).point(5.1, 5.2);
    expect(fixed.x).toBeCloseTo(to.x);
    expect(fixed.y).toBeCloseTo(to.y);
    expect(moveCamera(mobile, camera, to, to, 4, 0).zoom).toBe(6);
    expect(moveCamera(mobile, camera, to, to, .2, .8)).toEqual(OVERVIEW);
  });
});

describe("Contrôles communs", () => {
  it.each(["drying", "storage"] as const)("affiche la caméra avant les raccourcis dans %s", async kind => {
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { KqDryerAirPlan } = await import("./KqDryerAirPlan");
    const { createKqWarehouseStarter } = await import("@/lib/kanab-quest-warehouse");
    const state = { ...createKqWarehouseStarter(), serviceZones: [shelf] };
    const plan = renderToStaticMarkup(createElement(KqDryerAirPlan, {
      state, kind, disabled: false, onMove: () => true, actions: "raccourcis",
    }));
    expect(plan).toContain(`data-post-viewport="${kind}"`);
    for (const control of ["rotate=\"left\"", "rotate=\"right\"", "zoom-in", "zoom-out", "reset"]) {
      expect(plan).toContain("data-grow-" + control);
    }
    expect(plan.indexOf("raccourcis")).toBeGreaterThan(plan.indexOf("data-orbit-tools"));
    if (kind === "storage") {
      expect(plan.match(/data-storage-inspect-cell=/g)).toHaveLength(2);
      expect(plan.match(/<use href="#[^"]+-post-2-4"/g)).toHaveLength(2);
      expect(plan).toContain("À vérifier");
      expect(plan).not.toContain("data-storage-status-marker");
      expect(plan).not.toContain("data-dryer-object-handle");
    }
  });
});
