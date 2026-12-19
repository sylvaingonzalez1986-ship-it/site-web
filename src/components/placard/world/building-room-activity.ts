import type * as THREE from "three";
import type { InteriorRoom } from "./interior-types";

type Cue = { pivot?: string; start: number; duration: number; rest: number };
export const ROOM_ACTIVITY: Partial<Record<InteriorRoom["id"], Cue>> = {
  bank: { pivot: "bank-banker", start: 1120, duration: 2800, rest: 4600 },
  office: { pivot: "office-clerk", start: 860, duration: 2750, rest: 4200 },
  market: { pivot: "market-loic", start: 1320, duration: 2650, rest: 4850 },
  shop: { pivot: "shop-loic", start: 950, duration: 3100, rest: 5700 },
  arena: { pivot: "arena-judge", start: 1080, duration: 3250, rest: 5300 },
  missions: { start: 720, duration: 3820, rest: 6800 },
  drying: { start: 1460, duration: 2050, rest: 6200 },
  storage: { start: 1950, duration: 2340, rest: 7600 },
  competition: { start: 1350, duration: 2900, rest: 5700 },
};

function pulse(t: number, start: number, end: number) {
  return t <= start || t >= end ? 0 : Math.sin(Math.PI * (t - start) / (end - start)) ** 2;
}

// The pen, parcel tool, cards, paper and clipboard already share the forearm pivot.
// Lead with the eyes, then turn the forearm about the fixed elbow.
export function bindRoomActivity(model: THREE.Group, id: InteriorRoom["id"]) {
  const pivot = ROOM_ACTIVITY[id]?.pivot;
  const head = pivot && model.getObjectByName(pivot + "-head");
  const arm = pivot && model.getObjectByName(pivot + "-hand");
  const accountant = model.getObjectByName("office-accountant-head");
  const herbs = model.getObjectByName("market-herbs");
  const flag = model.getObjectByName("shop-flag");
  const sign = model.getObjectByName("service-sign");
  const sheet = model.getObjectByName("control-sheet");
  const cloth = model.getObjectByName("gallery-bunting");
  const bunting = bindBunting(cloth);

  // The key shadow is cached across poses. Keep the seated silhouettes but
  // exclude travelling props and the waving arm from that static projection.
  for (const part of [arm, herbs, flag, sheet, sign, cloth, model.getObjectByName("loic-hand-1"), model.getObjectByName("loic-sleeve-1")]) {
    if (part) part.traverse(child => { child.castShadow = false; });
  }

  return (t: number, nod: number) => {
    const look = pulse(t, 0, .84), reach = pulse(t, .11, 1), settle = pulse(t, .61, 1);
    if (sign) {
      const sway = pulse(t, 0, .45) - .6 * pulse(t, .35, .78) + .21 * pulse(t, .72, 1);
      sign.rotation.x = (id === "drying" ? .26 : -.21) * sway;
    }
    if (sheet) {
      // The control board is always present, even in a completely unfurnished room.
      const draft = pulse(t, .05, .6) + .54 * pulse(t, .49, .85) + .18 * pulse(t, .81, 1);
      sheet.rotation.x = -.26 * draft;
      sheet.rotation.z = (id === "drying" ? .2 : -.16) * draft;
    }
    bunting?.(t);
    if (!head || !arm) return;
    switch (id) {
      case "bank":
        head.rotation.set(.26 * look, -.41 * look + .18 * settle, -.08 * look);
        arm.rotation.set(-.34 * reach, .42 * reach, -.19 * reach);
        break;
      case "office": {
        const stroke = Math.sin(t * Math.PI * 12) * look;
        arm.rotation.set(-.12 * look + .024 * stroke, .23 * look + .17 * stroke, -.08 * look);
        head.rotation.set(.29 * look, .24 * look - .33 * settle, .06 * look);
        accountant?.rotation.set(.15 * settle, .29 * settle, 0);
        break;
      }
      case "market": {
        const lift = pulse(t, .08, .5) + .72 * pulse(t, .47, .83);
        head.rotation.set(.3 * look, .25 * look - .22 * settle, .08 * reach);
        arm.rotation.set(-.53 * lift, -.24 * reach, .11 * lift);
        if (herbs) herbs.rotation.z = .14 * settle * Math.sin(t * 15);
        break;
      }
      case "shop":
        arm.rotation.set(-.11 * reach, .35 * look, -.36 * reach + .14 * settle);
        head.rotation.set(-.09 * look, .41 * look - .24 * settle, -.12 * reach);
        if (flag) flag.rotation.x = -.19 * pulse(t, 0, .56);
        break;
      case "arena":
        head.rotation.set(.31 * look + .17 * settle, -.39 * look + .48 * reach, -.12 * look);
        arm.rotation.set(.32 * reach, -.31 * reach, -.28 * reach);
        break;
    }
    head.rotation.x -= nod * .05;
    head.rotation.y += nod * .12;
  };
}

// A single batch of twelve pennants. Only their free tips move, including ink
// outlines. Keep the two vertices on each sagging rope fixed.
function bindBunting(group?: THREE.Object3D) {
  if (!group) return;
  const batches = group.children.map(child => {
    const geometry = (child as THREE.Mesh).geometry;
    const position = geometry.getAttribute("position");
    const tips = [];
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) < 1.84) tips.push({ i, x: position.getX(i), y: position.getY(i), z: position.getZ(i), angle: 0 });
    }
    return { geometry, position, tips };
  });
  return (t: number) => {
    for (const { geometry, position, tips } of batches) {
      let changed = false;
      for (const tip of tips) {
        const { i, x, y, z } = tip;
        const angle = pulse(t - .046 * x, .12, .88) * (.67 + .43 * Math.sin(24 * t - 2.8 * x));
        if (angle === tip.angle) continue;
        tip.angle = angle;
        position.setXYZ(i, x, y + .23 * (1 - Math.cos(angle)), z + .23 * Math.sin(angle));
        changed = true;
      }
      if (changed) {
        position.needsUpdate = true;
        if (geometry.hasAttribute("normal")) geometry.computeVertexNormals();
      }
    }
  };
}
