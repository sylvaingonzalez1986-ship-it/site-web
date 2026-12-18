import { Box3, Group, Mesh } from "three";
import { describe, expect, it } from "vitest";
import { ROOM_ACTIVITY, bindRoomActivity } from "./building-room-activity";
import { createInteriorObjectArt, createInteriorRoomArt, disposeInteriorArt } from "./interior-art";
import { createInteriorRoom } from "./interior-rooms";

describe("cutaway activities", () => {
  it.each(["office", "market", "arena", "bank", "shop"] as const)("%s moves the held prop around its elbow and settles", id => {
    const room = createInteriorRoom(id);
    const model = new Group();
    model.add(createInteriorRoomArt(room, { cutaway: true }), ...room.objects.map(o => createInteriorObjectArt(o, id)));
    try {
      const pose = bindRoomActivity(model, id);
      const hand = model.getObjectByName(ROOM_ACTIVITY[id]!.pivot + "-hand")!;
      const origin = hand.position.clone();
      const rest = hand.quaternion.clone();
      pose(.32, 0);
      expect(hand.quaternion.angleTo(rest)).toBeGreaterThan(.05);
      expect(hand.position.equals(origin)).toBe(true);
      pose(1, 0);
      expect(hand.quaternion.angleTo(rest)).toBeLessThan(.0001);
    } finally { disposeInteriorArt(model); }
  });

  it.each(["drying", "storage"] as const)("%s keeps the sheet inside the board footprint without equipment", id => {
    const room = createInteriorRoom(id);
    const board = room.objects[0];
    const model = createInteriorObjectArt(board, id);
    try {
      const pose = bindRoomActivity(model, id);
      const sheet = model.getObjectByName("control-sheet")!;
      const pin = sheet.position.clone();
      pose(.325, 0);
      expect(sheet.rotation.x).toBeLessThan(-.2);
      expect(sheet.position.equals(pin)).toBe(true);
      const bounds = new Box3().setFromObject(model);
      expect(Math.max(-bounds.min.z, bounds.max.z)).toBeLessThan(board.depth / 2);
      expect(room.objects.map(o => o.id)).toEqual([id + "-controls", "exit"]);
    } finally { disposeInteriorArt(model); }
  });

  it("moves only the free bunting tips, then restores all positions", () => {
    const model = createInteriorRoomArt({ id: "competition", name: "", width: 7.8, depth: 6.4, height: 3.2, spawn: [0, 2.8], objects: [] });
    try {
      const pose = bindRoomActivity(model, "competition");
      const cloth = model.getObjectByName("gallery-bunting")!;
      const meshes = cloth.children.filter((c): c is Mesh => c instanceof Mesh);
      expect(meshes.length).toBeGreaterThan(0);
      for (const mesh of meshes) {
        const { position, uv } = mesh.geometry.attributes;
        const rest = position.clone();
        pose(.52, 0);
        for (let i = 0; i < position.count; i++) {
          const moved = position.getZ(i) !== rest.getZ(i);
          expect(moved).toBe(uv.getY(i) === 0);
        }
        pose(0, 0);
        expect(position.array).toEqual(rest.array);
      }
    } finally { disposeInteriorArt(model); }
  });
});
