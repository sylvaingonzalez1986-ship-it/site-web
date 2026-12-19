import type { WarehouseSpatialLayout } from "@/lib/kanab-quest-warehouse-spatial";
import { RoomBatch, type RoomResources } from "./KqGrowRoomGeometry";
import { getGrowRoomApplianceSize } from "./KqGrowRoomApplianceSize";

type Size = ReturnType<typeof getGrowRoomApplianceSize>;
export type GrowRoomAppliance = { id: string; code: string; x: number; y: number };
const ink = "#192f34", graphite = "#34464e", steel = "#9caeb2", porcelain = "#fcfcf6", brass = "#edab42";

// A rounded shell with a black vented lid and the transparent reservoir window.
function dehumidifier(a: RoomBatch, { width: w, depth: d, height: h }: Size) {
  const corner = .047;
  for (const [bottom, top, color] of [[.031, h - .025, porcelain], [h - .026, h, graphite]] as const) {
    const mid = (bottom + top) / 2, height = top - bottom;
    a.box("plastic", color, 0, mid, 0, w - 2 * corner, height - .001, d);
    a.box("plastic", color, 0, mid, 0, w, height, d - 2 * corner);
    for (const x of [-1, 1]) for (const z of [-1, 1])
      a.part("tube", "plastic", color, [x * (w / 2 - corner), mid, z * (d / 2 - corner)], [corner * 2, height - .002, corner * 2]);
  }
  a.box("plastic", ink, 0, .023, 0, w * .84, .046, d * .86);
  a.box("plastic", "#839b9e", 0, .228, 0, w + .002, .008, d * .64);
  a.box("plastic", "#839b9e", 0, .228, 0, w * .76, .008, d + .002);
  a.box("plastic", ink, 0, .133, d / 2, .025, .134, .004);
  a.box("plastic", "#5a9fa9", 0, .133, d / 2 + .002, .012, .12, .003);
  a.box("plastic", ink, 0, h, .042, w * .78, .002, .135);
  for (let i = -4; i <= 4; i++) a.box("plastic", "#526566", i * .03, h + .002, .042, .01, .003, .127);
  a.box("plastic", "#101e27", 0, h, -.067, .16, .005, .051);
}

// Different silhouettes even at the overview scale. The fresh-air unit has four
// roof spigots and the stacked unit has access doors and a recessed side grille.
function airHandler(a: RoomBatch, { width: w, depth: d, height: h }: Size, stacked: boolean) {
  const top = h - (stacked ? 0 : .092), face = d / 2 - .022;
  const panelHeight = (top - .086) / (stacked ? 2 : 1);
  a.box("steel", graphite, 0, (top + .05) / 2, 0, w - .03, top - .09, d - .056);
  a.box("steel", "#c5d0cf", 0, top - .017, 0, w, .034, d);
  for (const side of [-1, 1]) {
    a.box("steel", ink, side * w * .37, .04, 0, .063, .08, d * .89);
    for (const row of stacked ? [0, 1] : [0]) {
      const y = .07 + panelHeight * (row + .5);
      a.box("steel", row ? "#aec0c1" : "#c4ccca", side * w * .24, y, face, w * .46, panelHeight - .024, .023);
      a.box("plastic", ink, side * .054, y + .03, face + .014, .022, .107, .014);
    }
    a.box("steel", steel, side * (w / 2 - .012), (top + .04) / 2, 0, .022, top - .11, d * .88);
    a.box("plastic", ink, side * (w / 2 - .006), top * .48, 0, .012, top * .48, d * .67);
    for (let i = -2; i <= 2; i++)
      a.box("steel", "#728b91", side * (w / 2 - .004), top * (.48 + i * .092), 0, .008, top * .034, d * .68);
    if (stacked) {
      a.box("steel", graphite, side * .222, h, -.033, .322, .006, .363);
      for (let i = -3; i <= 3; i++)
        a.box("steel", steel, side * .222, h + .004, i * .046 - .033, .298, .006, .019);
    } else {
      for (const z of [-.094, .094]) {
        a.part("tube", "steel", steel, [side * .14, h - .05, z], [.135, .1, .135]);
        a.part("tube", "plastic", ink, [side * .14, h - .002, z], [.111, .006, .111]);
      }
    }
  }
  a.box("plastic", graphite, w * .26, top - .12, face + .013, w * .23, .09, .016);
  a.box("plastic", brass, w * .26, top - .12, face + .02, w * .16, .036, .005);
  a.box("steel", "#75898c", 0, top * .54, -face, w * .87, top * .77, .023);
}

// A weighted instrument post keeps the small hand-sized control heads visible
// without portraying them as one-metre-wide screens hovering above the crop.
function controlPost(a: RoomBatch, { width: w, depth: d, height: h }: Size, code: string) {
  const sensor = code === "SIM-CONTROL-UNIT-01", keypad = code === "SIM-CONTROL-UNIT-02";
  const bw = sensor ? .115 : keypad ? .245 : .31, bh = sensor ? .14 : keypad ? .162 : .2;
  const cy = h - bh / 2 - .006, tilt = -.26;
  // Tilt the head around the bracket, keeping controls flush with the housing.
  function panel(color: string, x: number, y: number, z: number, width: number, height: number, depth: number) {
    a.part("box", "plastic", color,
      [x, cy + y * Math.cos(tilt) - z * Math.sin(tilt), .022 + z * Math.cos(tilt) + y * Math.sin(tilt)],
      [width, height, depth], [tilt, 0, 0]);
  }
  a.box("steel", graphite, 0, .022, 0, w, .044, d);
  a.box("steel", steel, 0, .049, 0, w * .86, .015, d * .84);
  a.box("steel", "#446469", 0, cy / 2, -.025, .051, cy, .05);
  a.box("steel", steel, 0, cy / 2, .001, .026, cy, .008);
  a.box("plastic", brass, 0, cy - bh * .63, -.025, .064, .032, .065);
  panel(sensor ? porcelain : keypad ? ink : steel, 0, 0, 0, bw, bh, .068);
  panel(sensor ? "#89a49e" : keypad ? "#097edf" : "#112a35", 0, 0, .035, bw - .023, bh - .022, .011);
  if (keypad) {
    panel(ink, -.035, 0, .044, .116, .106, .012);
    panel("#8ba6a4", -.035, 0, .051, .09, .082, .004);
    for (const x of [.052, .084]) for (const y of [-.036, 0, .036])
      panel(porcelain, x, y, .043, .024, .026, .012);
  } else if (!sensor) {
    panel("#277076", -.095, 0, .041, .053, .131, .004);
    panel("#1e515f", .033, .03, .041, .15, .071, .004);
    panel("#618b93", -.016, -.041, .041, .052, .048, .004);
    panel("#3e7d82", .063, -.041, .041, .09, .048, .004);
  }
  if (!sensor) {
    panel(graphite, 0, 0, -.036, bw * .8, bh * .7, .012);
    panel("#237e82", 0, 0, -.043, bw * .76, .03, .007);
  }
}

function wheel(a: RoomBatch, x: number, z: number, radius: number, hub: string) {
  const width = radius * .59;
  for (const [diameter, thickness, color] of [
    [2 * radius, width, "#262e32"], [1.32 * radius, width + .012, hub], [.5 * radius, width + .018, graphite],
  ] as const)
    a.part("tube", "plastic", color, [x, radius, z], [diameter, thickness, diameter], [0, 0, Math.PI / 2]);
}

function serviceCart(a: RoomBatch, { width, depth, height }: Size) {
  const half = depth / 2;
  for (const y of [.17, .795]) {
    a.box("plastic", "#3c4548", .05, y, 0, width - .1, .045, depth);
    for (const sign of [-1, 1]) {
      a.box("plastic", "#283137", .05, y + .048, sign * (half - .014), width - .1, .056, .028);
      a.box("plastic", graphite, .05 + sign * .414, y + .046, 0, .031, .056, depth - .055);
    }
  }
  for (const side of [-1, 1]) {
    for (const x of [-.311, .411]) {
      const z = side * .213;
      a.box("plastic", "#303a41", x, .48, z, .066, .612, .066);
      a.box("steel", steel, x, .135, z, .067, .055, .061);
      wheel(a, x, z, .063, steel);
    }
    a.rod("plastic", ink, [-.351, .79, side * .19], [-.46, height - .02, side * .19], .018);
  }
  a.rod("plastic", ink, [-.46, height - .02, -.207], [-.46, height - .02, .207], .02);
}

function handTruck(a: RoomBatch, { height }: Size) {
  const yellow = "#ffb619";
  a.box("steel", graphite, 0, .027, .055, .386, .034, .32);
  a.box("steel", steel, 0, .04, .066, .343, .017, .26);
  a.rod("steel", ink, [-.204, .09, -.125], [.204, .09, -.125], .018);
  for (const side of [-1, 1]) {
    wheel(a, side * .194, -.125, .09, yellow);
    a.box("steel", graphite, side * .135, .111, -.091, .043, .176, .11);
    a.rod("plastic", yellow, [side * .14, .088, -.074], [side * .14, height - .028, -.074], .016);
    a.rod("steel", graphite, [side * .03, .527, -.06], [side * .108, .104, -.06], .009);
  }
  a.box("plastic", ink, 0, .57, -.074, .334, .078, .058);
  a.box("plastic", yellow, 0, .112, -.074, .294, .035, .043);
  a.rod("plastic", yellow, [-.155, height - .029, -.074], [.155, height - .029, -.074], .019);
  a.rod("plastic", ink, [-.103, height - .029, -.074], [.103, height - .029, -.074], .029);
}

function trimBench(a: RoomBatch, { width, depth, height }: Size) {
  const blue = "#1659ab", enamel = "#e5e9e5";
  a.box("plastic", "#df9f53", 0, height - .034, 0, width, .044, depth);
  a.box("plastic", "#f0bf7a", 0, height - .008, 0, width - .008, .016, depth - .008);
  for (const x of [-.423, .423]) {
    for (const z of [-.219, .219]) a.box("steel", enamel, x, .404, z, .045, .808, .049);
    a.box("plastic", porcelain, x, .512, 0, .03, .56, .401);
  }
  a.box("plastic", enamel, 0, .51, -.211, .848, .575, .038);
  a.box("plastic", blue, 0, .233, 0, .842, .038, .45);
  a.box("plastic", enamel, 0, .511, 0, .034, .562, .468);
  a.box("plastic", blue, -.21, .519, .207, .383, .536, .038);
  a.box("plastic", ink, -.071, .54, .231, .024, .106, .025);
  a.box("steel", enamel, .205, .504, 0, .398, .028, .433);
}

function teaBucket(a: RoomBatch) {
  const z = -.018, body = "#323738";
  a.part("pot", "plastic", body, [0, .159, z], [.31, .315, .31]);
  a.part("tube", "plastic", "#161c1d", [0, .304, z], [.334, .038, .334]);
  a.part("tube", "plastic", graphite, [0, .326, z], [.317, .018, .317]);
  a.part("tube", "plastic", steel, [0, .337, z], [.163, .01, .163]);
  a.part("tube", "plastic", "#151d1d", [0, .341, z], [.146, .009, .146]);
  a.box("plastic", "#147f78", 0, .192, .116, .11, .069, .026);
  a.rod("steel", steel, [.099, .324, -.054], [.099, .36, -.054], .013);
  a.rod("plastic", graphite, [0, .068, .093], [0, .068, .183], .019);
  a.rod("plastic", graphite, [0, .068, .163], [0, .021, .163], .014);
  a.box("plastic", brass, 0, .093, .153, .05, .014, .014);
}

/** All units share one batch. Only placements rebuild it, never yaw or zoom. */
export function makeGrowRoomAppliances(res: RoomResources, layout: Pick<WarehouseSpatialLayout, "width" | "depth">, items: readonly GrowRoomAppliance[]) {
  const a = new RoomBatch(res);
  for (const { code, x, y } of items) {
    const size = getGrowRoomApplianceSize(code);
    a.at(x + .5 - layout.width / 2, y + .5 - layout.depth / 2);
    a.shadow(0, 0, size.width * 1.75, size.depth * 1.85);
    switch (code) {
      case "SIM-CLIMATE-UNIT-01": dehumidifier(a, size); break;
      case "SIM-CLIMATE-UNIT-02":
      case "SIM-CLIMATE-UNIT-03": airHandler(a, size, code === "SIM-CLIMATE-UNIT-03"); break;
      case "SIM-LOGISTICS-01": serviceCart(a, size); break;
      case "SIM-LOGISTICS-02": handTruck(a, size); break;
      case "SIM-LOGISTICS-03": trimBench(a, size); break;
      case "TCO-11L": teaBucket(a); break;
      default: controlPost(a, size, code);
    }
  }
  const group = a.finish();
  group.name = "room-appliances";
  return group;
}
