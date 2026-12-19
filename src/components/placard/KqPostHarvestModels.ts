import * as THREE from "three";
import type { KqWarehouseServiceZone } from "@/lib/kanab-quest-warehouse";
import { getKqDryingSupportMethod } from "@/lib/kq-drying-method";
import { getKqStorageFixtureVisual, KQ_STORAGE_FIXTURE_VISUAL } from "@/lib/kq-storage-fixture-visual";
import { RoomBatch, type Point3, type RoomResources } from "./KqGrowRoomGeometry";
import { releaseStation } from "./KqGrowRoomWorldArt";

type ModelInput = {
  columns: number;
  rows: number;
  fixtures: readonly KqWarehouseServiceZone[];
  running: ReadonlySet<string>;
  failed: ReadonlySet<string>;
  /** Occupancy of a particular cell, never inferred from room-wide totals. */
  loads: ReadonlyMap<string, number>;
};
type Pick = { id: string; cell: { x: number; y: number } };
const ink = "#183639", pine = "#17685f", steel = "#99afb2", silver = "#c9dcd8", cream = "#fff4d6";
const brass = "#f4b948", blue = "#226ac3", darkBlue = "#183a75", graphite = "#394952";
const halfPi = Math.PI / 2;
const side: Point3 = [0, 0, halfPi], front: Point3 = [halfPi, 0, 0];

/** One instance batch per surface/shape, even when a post covers many m².
 * Each visible piece identifies its own cell at every camera angle. */
class PostBatch extends RoomBatch {
  readonly picks = new Map<string, Pick[]>();
  private pick!: Pick;
  private yaw = new THREE.Quaternion();
  start(zone: KqWarehouseServiceZone, x: number, y: number, input: ModelInput) {
    this.pick = { id: zone.id, cell: { x, y } };
    this.at(x + .5 - input.columns / 2, y + .5 - input.rows / 2);
    this.yaw.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -(zone.rotation ?? 0) * Math.PI / 180);
  }
  override part(...[shape, material, color, position, size, rotation, feature]: Parameters<RoomBatch["part"]>) {
    const key = feature ?? shape + "-" + material;
    if (!this.picks.has(key)) this.picks.set(key, []);
    this.picks.get(key)!.push(this.pick);
    const orient = Array.isArray(rotation) ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)) : rotation ?? new THREE.Quaternion();
    const point = new THREE.Vector3(...position).applyQuaternion(this.yaw);
    super.part(shape, material, color, [point.x, point.y, point.z], size, orient.premultiply(this.yaw), key);
  }
}

function fan(a: PostBatch, pilot: string, running: boolean) {
  const cy = 1.03;
  a.shadow(0, 0, .74, .66);
  a.part("tube", "plastic", darkBlue, [0, .02, 0], [.38, .04, .38]);
  a.part("tube", "steel", steel, [0, .047, 0], [.31, .024, .31]);
  a.rod("steel", graphite, [0, .045, -.07], [0, .62, -.07], .032);
  a.rod("steel", silver, [0, .62, -.07], [0, cy, -.07], .02);
  a.box("plastic", blue, 0, .65, -.07, .102, .16, .095);
  a.box("plastic", pilot, 0, .677, -.02, .055, .023, .008);
  a.part("tube", "plastic", blue, [0, cy, -.086], [.16, .146, .16], front);
  a.part("tube", "steel", graphite, [0, cy, -.013], [.346, .045, .346], front);
  a.part("tube", "plastic", silver, [0, cy, .012], [.32, .012, .32], front);
  a.part("rotor", "plastic", blue, [0, cy, .036], [1.46, 1.46, 1.46], front, running ? "running-fan" : "resting-fan");
  for (const [diameter, z] of [[.348, .056], [.246, .064], [.14, .072]]) {
    a.part("ring", "steel", darkBlue, [0, cy, z], [diameter, .166, diameter], front);
  }
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    a.rod("steel", darkBlue, [0, cy, .077], [.176 * Math.cos(angle), cy + .176 * Math.sin(angle), .056], .003);
  }
  a.part("tube", "plastic", cream, [0, cy, .078], [.076, .023, .076], front);
  a.part("tube", "plastic", darkBlue, [0, cy, .091], [.043, .006, .043], front);
}

function climate(a: PostBatch, code: string, pilot: string) {
  switch (code) {
    case "KQ-DRY-HEAT-TUBE":
      a.shadow(0, 0, 1.22, .45);
      a.part("tube", "steel", "#24974a", [0, .138, 0], [.133, .696, .133], side);
      for (const sign of [-1, 1]) {
        a.part("tube", "plastic", graphite, [sign * .339, .138, 0], [.15, .06, .15], side);
        a.box("steel", ink, sign * .235, .02, 0, .06, .04, .246);
        a.box("steel", ink, sign * .235, .064, 0, .047, .084, .065);
      }
      a.box("plastic", pilot, .333, .214, 0, .028, .006, .03);
      a.rod("plastic", graphite, [.363, .145, 0], [.447, .112, 0], .01);
      a.rod("plastic", graphite, [.447, .112, 0], [.46, .019, -.1], .01);
      break;
    case "KQ-DRY-HEAT-BLOWER":
      a.shadow(0, 0, .82, .63);
      a.box("plastic", graphite, 0, .021, 0, .33, .042, .246);
      a.box("steel", "#23956d", 0, .258, 0, .374, .436, .255);
      for (const z of [-.128, .128]) {
        a.box("steel", ink, 0, .218, z, .29, .263, .011);
        for (let i = -3; i <= 3; i++) a.box("steel", steel, i * .036, .218, z * 1.05, .007, .254, .009);
        for (let i = -2; i <= 2; i++) a.box("steel", steel, 0, .218 + i * .045, z * 1.05, .289, .007, .009);
      }
      a.box("plastic", silver, 0, .41, .129, .297, .087, .016);
      for (const s of [-1, 1]) {
        a.part("tube", "plastic", ink, [s * .079, .41, .147], [.064, .028, .064], front);
        a.rod("plastic", ink, [s * .087, .476, 0], [s * .087, .537, 0], .014);
      }
      a.rod("plastic", ink, [-.1, .537, 0], [.1, .537, 0], .014);
      a.box("plastic", pilot, 0, .41, .137, .02, .02, .01);
      break;
    case "KQ-DRY-DEHU":
      a.shadow(0, 0, .83, .74);
      a.box("plastic", graphite, 0, .034, 0, .353, .068, .27);
      a.box("plastic", "#f7f5e9", 0, .376, 0, .398, .639, .316);
      a.box("plastic", graphite, 0, .368, .156, .338, .594, .031);
      a.box("plastic", ink, 0, .368, .174, .016, .545, .008);
      a.box("plastic", ink, 0, .579, .177, .145, .063, .014);
      a.box("plastic", pilot, 0, .58, .185, .091, .032, .007);
      a.box("plastic", ink, 0, .696, -.023, .312, .008, .147);
      a.box("plastic", ink, 0, .353, -.158, .32, .452, .02);
      for (let i = -3; i <= 3; i++) {
        a.box("plastic", steel, i * .041, .702, -.023, .014, .011, .14);
        a.box("plastic", steel, 0, .353 + i * .059, -.17, .314, .022, .02);
      }
      break;
    case "KQ-DRY-EXTRACT":
      a.shadow(0, 0, .77, .77);
      a.part("tube", "steel", steel, [0, .05, 0], [.292, .10, .292]);
      a.part("oval", "plastic", "#f5f3e5", [0, .2, 0], [.47, .346, .47]);
      a.part("tube", "steel", silver, [0, .181, 0], [.468, .042, .468]);
      a.part("tube", "plastic", cream, [0, .377, 0], [.185, .144, .185]);
      a.part("tube", "steel", ink, [0, .45, 0], [.147, .006, .147]);
      a.box("steel", graphite, 0, .231, .21, .182, .114, .064);
      a.part("tube", "plastic", pilot, [-.042, .231, .25], [.044, .014, .044], front);
      a.part("tube", "plastic", steel, [.04, .231, .25], [.053, .02, .053], front);
  }
}

function dryingRack(a: PostBatch, tall: boolean, detail: boolean) {
  const top = tall ? 1.78 : 1.29;
  a.shadow(0, 0, 1.54, 1.28);
  for (const x of [-.403, .403]) for (const z of [-.309, .309]) {
    a.box("steel", pine, x, top / 2, z, .046, top, .046);
    if (detail) {
      a.box("steel", ink, x, .041, z, .065, .082, .069);
      a.box("plastic", brass, x, top - .015, z, .049, .03, .049);
    }
  }
  if (detail) for (const x of [-.398, .398]) a.rod("steel", steel, [x, .1, -.323], [-x, top - .06, -.323], .012);
  const levels = tall ? 6 : 4;
  for (let j = 0; j < levels; j++) {
    const y = .2 + j * (top - .28) / (levels - 1);
    a.box("wood", "#e7b665", 0, y, 0, .806, .051, .598);
    if (!detail) continue;
    a.box("plastic", "#96815b", 0, y + .028, 0, .75, .005, .546);
    for (const edge of [-1, 1]) {
      a.box("wood", "#f8d68e", 0, y + .026, edge * .284, .763, .041, .03);
      a.box("steel", ink, 0, y + .009, edge * .303, .165, .023, .015);
    }
    for (let k = -2; k <= 2; k++) a.box("wood", "#d0a563", k * .142, y + .033, 0, .028, .007, .537);
  }
}

function dryingNet(a: PostBatch, detail: boolean) {
  a.shadow(0, 0, 1.48, 1.48);
  for (const s of [-1, 1]) {
    a.box("steel", ink, s * .454, .02, 0, .058, .04, .62);
    a.rod("steel", pine, [s * .454, .024, 0], [s * .454, 1.89, 0], .021);
    a.rod("plastic", graphite, [0, 1.86, 0], [s * .386, 1.432, 0], .012);
    if (detail) a.rod("plastic", graphite, [0, 1.86, 0], [0, 1.432, s * .386], .012);
  }
  a.box("steel", pine, 0, 1.89, 0, .95, .041, .041);
  a.box("steel", brass, 0, 1.853, 0, .067, .055, .079);
  for (let i = 0; i < 5; i++) {
    const y = .232 + i * .3;
    a.part("tube", "plastic", i === 4 ? pine : "#387f76", [0, y, 0], [.803, .036, .803]);
    if (detail) a.part("ring", "steel", ink, [0, y + .019, 0], [.783, .45, .783]);
  }
  if (detail) {
    a.part("sleeve", "net", "#518677", [0, .832, 0], [.8, 1.2, .8]);
    for (let i = 0; i < 8; i++) {
      const x = .393 * Math.sin(i * Math.PI / 4), z = .393 * Math.cos(i * Math.PI / 4);
      a.box("plastic", ink, x, .832, z, .016, 1.2, .016);
    }
  }
}

type StorageVisual = NonNullable<ReturnType<typeof getKqStorageFixtureVisual>>;
function store(a: PostBatch, visual: StorageVisual, load: number | undefined, detail: boolean) {
  if (visual.kind === "drums") {
    const { height, diameter, centres, lidHeight } = visual;
    a.shadow(0, 0, 1.59, 1.59);
    for (const [i, [x, z]] of centres.entries()) {
      const body = height - lidHeight;
      a.part("drum", "plastic", "#f7f4df", [x, body / 2, z], [diameter, body, diameter]);
      a.part("tube", "plastic", darkBlue, [x, body + lidHeight / 2, z], [diameter, lidHeight, diameter]);
      if (detail) {
        a.part("tube", "plastic", blue, [x, height, z], [diameter * .84, .006, diameter * .84]);
        a.part("ring", "plastic", silver, [x, .06, z], [diameter * .91, .3, diameter * .91]);
        for (const sign of [-1, 1]) a.box("plastic", ink, x + sign * .18, body - .123, z, .044, .079, .148);
      }
      if (load !== undefined && i < load * centres.length) a.box("plastic", brass, x, height + .006, z, .18, .008, .076);
    }
    return;
  }
  const {width: w, depth: d, height: h, levels} = visual;
  const {diameter, height} = KQ_STORAGE_FIXTURE_VISUAL.jar;
  a.shadow(0, 0, w * 1.68, d * 2.3);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    a.box("steel", ink, x * (w - .034) / 2, h / 2, z * (d - .034) / 2, .034, h, .034);
  }
  if (detail) for (const sign of [-1, 1]) a.rod("steel", steel, [-sign * w * .46, .22, -d / 2], [sign * w * .46, h - .02, -d / 2], .011);
  a.box("steel", pine, 0, h - .017, 0, w, .034, d);
  a.box("plastic", brass, 0, h - .012, d / 2, .18, .044, .008);
  // 4 × 2 × 3 or 4 × 3 × 4 individual jars per cell. Dense layouts use
  // a representative front row. Unknown stock is shown with neutral lids.
  const rows = detail ? (levels.length === 4 ? 3 : 2) : 1;
  const perRow = detail ? 4 : visual.jarsPerLevel;
  const filled = load && load > 0 ? Math.max(1, Math.round(load * levels.length * rows * perRow)) : 0;
  for (const [i, level] of levels.entries()) {
    a.box("steel", pine, 0, level - .022, 0, w, .044, d);
    if (detail) a.box("wood", "#e0b778", 0, level - .004, 0, w - .059, .012, d - .027);
    for (let row = 0; row < rows; row++) for (let n = 0; n < perRow; n++) {
      const x = (n - (perRow - 1) / 2) * (w - .100) / perRow;
      const z = ((rows - 1) / 2 - row) * .128;
      const full = (i * rows + row) * perRow + n < filled;
      const lid = load === undefined ? steel : full ? brass : "#c77a46";
      a.part("tube", detail ? "jar" : "plastic", full ? "#87983f" : "#b5dacf", [x, level + height / 2, z], [diameter, height, diameter]);
      a.part("tube", "plastic", lid, [x, level + height - .009, z], [diameter, .025, diameter]);
      if (detail) {
        a.part("tube", "steel", steel, [x, level + .01, z], [diameter, .014, diameter]);
        if (full) a.part("tube", "plastic", "#65732a", [x, level + .071, z], [.101, .125, .101]);
      }
    }
  }
}

/** World units are metres. The room renderer owns the shared geometries and materials. */
export function makePostHarvestModels(input: ModelInput, res: RoomResources) {
  const batch = new PostBatch(res);
  const detail = input.fixtures.reduce((area, zone) => area + zone.width * zone.height, 0) <= 32;
  for (const zone of input.fixtures) {
    const storage = getKqStorageFixtureVisual(zone.deviceCode);
    const support = getKqDryingSupportMethod(zone.deviceCode);
    const failed = input.failed.has(zone.id), running = !failed && input.running.has(zone.id);
    const pilot = failed ? "#d83e30" : running ? brass : "#717f7e";
    for (let y = zone.y; y < zone.y + zone.height; y++) for (let x = zone.x; x < zone.x + zone.width; x++) {
      batch.start(zone, x, y, input);
      if (storage) store(batch, storage, input.loads.get(x + ":" + y), detail);
      else if (support === "rack-wet-trim") dryingRack(batch, zone.deviceCode === "SIM-DRYING-03", detail);
      else if (support === "net-dry-trim") dryingNet(batch, detail);
      else if (zone.deviceCode === "KQ-DRY-FAN") fan(batch, pilot, running);
      else climate(batch, zone.deviceCode, pilot);
    }
  }
  const group = batch.finish();
  group.name = "post-harvest-stations";
  const rotors: { mesh: THREE.InstancedMesh; rest: THREE.Matrix4[] }[] = [];
  for (const mesh of group.children) {
    if (!(mesh instanceof THREE.InstancedMesh)) continue;
    if (mesh.material === res.materials.shadow) {
      mesh.raycast = () => {};
      continue;
    }
    mesh.userData.picks = batch.picks.get(mesh.name);
    if (mesh.material === res.materials.jar || mesh.material === res.materials.net) mesh.castShadow = false;
    if (mesh.name === "running-fan") {
      const rest: THREE.Matrix4[] = [];
      for (let i = 0; i < mesh.count; i++) {
        const mat = new THREE.Matrix4();
        mesh.getMatrixAt(i, mat);
        rest.push(mat);
      }
      rotors.push({ mesh, rest });
    }
  }
  const rotation = new THREE.Matrix4(), current = new THREE.Matrix4();
  return {
    group,
    hasAnimation: rotors.length > 0,
    animate(seconds: number) {
      rotation.makeRotationY(seconds * 7.5);
      for (const rotor of rotors) {
        for (let i = 0; i < rotor.rest.length; i++) rotor.mesh.setMatrixAt(i, current.multiplyMatrices(rotor.rest[i], rotation));
        rotor.mesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() { releaseStation(group); },
  };
}
