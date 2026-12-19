import { createCanvas } from "@napi-rs/canvas";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { KQ_WAREHOUSE_OPTIONS } from "@/lib/kanab-quest-warehouse-options";
import { KQ_WAREHOUSE_HANDLING } from "@/lib/kanab-quest-warehouse-handling";
import { getGrowRoomApplianceSize } from "./KqGrowRoomApplianceSize";
import { makeGrowRoomAppliances } from "./KqGrowRoomAppliances";
import { RoomAirModel } from "./KqGrowRoomEquipmentOverlay";
import { createRoomResources, type RoomResources } from "./KqGrowRoomGeometry";
import { OVERVIEW, projectRoomPoint } from "./KqGrowRoomProjection";
import { releaseStation } from "./KqGrowRoomWorldArt";

describe("Appareils de la salle de culture", () => {
  const layout = { width: 10, depth: 14 };
  const machines = KQ_WAREHOUSE_OPTIONS.filter(o => o.family === "climate" || o.family === "control").map(o => o.code);
  const items = [...machines, ...Object.keys(KQ_WAREHOUSE_HANDLING), "TCO-11L"]
    .map((code, x) => ({ id: code, code, x, y: 1 }));
  let res: RoomResources;
  beforeAll(() => {
    vi.stubGlobal("document", { createElement: () => createCanvas(256, 256) });
    try { res = createRoomResources(); } finally { vi.unstubAllGlobals(); }
  });
  afterAll(() => res.dispose());

  it.each(items)("centre $code sur la case payée et garde le boîtier dans son emprise", item => {
    const group = makeGrowRoomAppliances(res, layout, [item]);
    try {
      const size = getGrowRoomApplianceSize(item.code);
      const box = new THREE.Box3();
      for (const mesh of group.children) {
        expect(mesh).toBeInstanceOf(THREE.InstancedMesh);
        if (mesh.castShadow) box.expandByObject(mesh);
      }
      const center = box.getCenter(new THREE.Vector3()), span = box.getSize(new THREE.Vector3());
      expect(Math.abs(center.x - (item.x + .5 - layout.width / 2))).toBeLessThan(.01);
      expect(Math.abs(center.z - (item.y + .5 - layout.depth / 2))).toBeLessThan(.01);
      expect(Math.abs(box.min.y)).toBeLessThan(.01);
      expect(Math.max(span.x, span.z)).toBeLessThan(1);
      expect(Math.abs(span.x - size.width)).toBeLessThan(.01);
      expect(Math.abs(span.z - size.depth)).toBeLessThan(.01);
      expect(Math.abs(span.y - size.height)).toBeLessThan(.01);
    } finally { releaseStation(group); }
  });

  it("partage les mêmes lots entre appareils du même type", () => {
    const group = makeGrowRoomAppliances(res, layout, items);
    const twice = makeGrowRoomAppliances(res, layout, [...items, ...items.map(item => ({ ...item, id: item.id + "-2", y: 2 }))]);
    try {
      expect(group.children.length).toBeLessThanOrEqual(6);
      expect(twice.children).toHaveLength(group.children.length);
    } finally { releaseStation(group); releaseStation(twice); }
  });

  it("garde une échelle constante pour les raccords et appareils projetés, même de profil", () => {
    for (const yaw of [0, Math.atan2(.8, .6), Math.PI, 1.75 * Math.PI, 2 * Math.PI]) {
      const project = (x: number, y: number, z: number) => projectRoomPoint(x, y, z, { ...OVERVIEW, yaw }, 50, 390, 260);
      const markup = renderToStaticMarkup(createElement(RoomAirModel, {
        item: { id: "extracteur", code: "SIM-AIR-03", x: 2, y: 3 },
        project, flat: false, running: false, animate: false,
      }));
      expect(markup).not.toMatch(/NaN|Infinity/);
      expect(Number(markup.match(/stroke-width="([^"]+)"/)?.[1])).toBeCloseTo(.9);
    }
  });
});
