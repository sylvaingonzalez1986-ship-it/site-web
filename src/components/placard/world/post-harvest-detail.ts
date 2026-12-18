import type { Art } from "./interior-art";
import type { InteriorObject, InteriorRoom } from "./interior-types";
import { getKqStorageFixtureVisual, KQ_STORAGE_FIXTURE_VISUAL } from "@/lib/kq-storage-fixture-visual";

/** Baked into existing batches. Decor does not represent extra equipment or capacity. */
export function addPostHarvestObjectDetail(a: Art, object: InteriorObject, w: number, d: number, room: InteriorRoom["id"] | undefined) {
  if (room !== "drying" && room !== "storage") return;
  const code = object.deviceCode ?? "";
  if (object.kind === "drying") {
    if (code === "SIM-DRYING-02") {
      for (let tier = 0; tier < 5; tier++) {
        const y = .2 + tier * .34;
        for (const x of [-.29, 0, .29]) a.box(.018, .013, d * .7, w * x, y + .021, 0, "steel");
        for (const z of [-.24, 0, .24]) a.box(w * .77, .012, .015, 0, y + .027, d * z, "steel");
        a.box(w * .22, .029, .012, 0, y + .032, d * .39 + .018, "darkTeal");
        for (const x of [-w * .34, w * .34]) a.box(.026, .028, .009, x, y + .027, d * .39 + .02, "bronze");
      }
      for (const x of [-w * .42, w * .42]) for (const z of [-d * .39, d * .39]) a.box(.082, .043, .081, x, .031, z, "iron");
      a.rod([-w * .42, .24, -d * .39], [w * .42, 1.64, -d * .39], .032, "walnut");
    } else if (/NET|FILET|DRYIT90|drying-1/i.test(code)) {
      const r = Math.min(w, d) * .43;
      for (let tier = 0; tier < 5; tier++) {
        const y = .219 + tier * .34;
        for (const s of [-.45, 0, .45]) {
          const chord = 1.9 * r * Math.sqrt(1 - s * s);
          a.box(.012, .008, chord, r * s, y, 0, "steel");
          a.box(chord, .008, .012, 0, y + .003, r * s, "steel");
        }
        a.box(r * .52, .035, .013, 0, y + .035, r * .98, tier % 2 ? "darkTeal" : "teal");
      }
      a.torus(.047, .011, 0, 1.96, 0, "bronze");
    } else {
      for (const x of [-w * .41, w * .41]) {
        for (const y of [.23, 1.88]) a.box(.103, .071, .103, x, y, 0, "iron");
        for (const z of [-d * .34, d * .34]) a.box(.073, .027, .09, x, .131, z, "steel");
      }
      for (let row = 0; row < 5; row++) for (const x of [-w * .36, w * .36]) a.box(.055, .054, .055, x, 1.878, (row - 2) * d * .16, "bronze");
      a.box(w * .28, .076, .018, 0, 1.974, .048, "darkTeal");
    }
    return;
  }
  if (object.kind !== "storage") return;
  const fixture = getKqStorageFixtureVisual(code);
  if (fixture?.kind === "drums") {
    const r = fixture.diameter / 2, h = fixture.height;
    for (const [x, z] of fixture.centres) {
      a.cylinder(r * .986, .023, x, h * .79, z, "plaster");
      a.cylinder(r * 1.035, .013, x, h - .038, z, "slate");
      a.cylinder(r * .9, .009, x, h - .005, z, "blue");
      for (const side of [-1, 1]) a.box(.025, .019, r * 1.36, x + side * r * .4, h + .005, z, "slate");
      a.box(r * .79, .019, .008, x, h * .572, z + r + .012, "darkTeal");
    }
    return;
  }
  if (fixture?.kind === "shelf") {
    const { width, depth, height, levels, jarsPerLevel } = fixture;
    const { jar: { diameter, height: jarHeight } } = KQ_STORAGE_FIXTURE_VISUAL;
    for (const y of levels) {
      a.box(width * .985, .039, .026, 0, y - .011, depth * .46, "blue");
      for (const side of [-1, 1]) a.box(.049, .064, .035, side * width * .45, y - .028, depth * .445, "iron");
      for (let n = 0; n < jarsPerLevel; n++) {
        const x = ((n + .5) / jarsPerLevel - .5) * width;
        a.box(diameter * .59, jarHeight * .28, .009, x, y + jarHeight * .45, diameter * .48, "paper");
        a.box(diameter * .36, .009, .008, x, y + jarHeight * .52, diameter * .54, "darkTeal");
        a.cylinder(diameter * .515, .009, x, y + jarHeight - .022, 0, "brass");
      }
    }
    a.rod([-width * .465, .1, -depth * .42], [width * .465, height - .052, -depth * .42], .026, "iron");
    return;
  }
  if (/STORAGE-CLIMATE/.test(code)) {
    a.frame(w * .79, 1.53, 0, .944, d * .539, "slate", .026);
    a.box(w * .43, .108, .011, -w * .089, 1.568, d * .551, "windowGlass");
    for (let marker = 0; marker < 3; marker++) a.box(w * .041, .018, .010, w * (-.22 + marker * .062), 1.568, d * .558, "darkTeal");
    for (const y of [1.32, .62]) a.box(w * .12, .095, .036, -w * .394, y, d * .527, "iron");
    return;
  }
  for (let row = 0; row < 4; row++) {
    const y = .12 + row * .47;
    a.box(w * .96, .043, .026, 0, y + .021, d * .46, "blue");
    a.box(w * .19, .031, .01, 0, y + .021, d * .477, "paper");
  }
  a.rod([-w * .43, .2, -d * .42], [w * .43, 1.69, -d * .42], .028, "iron");
}

/** Rear wall dressing only. Nothing new is placed in the movement layer. */
export function addPostHarvestRoomDetail(a: Art, room: InteriorRoom, h: number) {
  if (room.id !== "drying" && room.id !== "storage") return;
  const { width: w, depth: d } = room;
  const rear = -d / 2, coping = h - .2;
  a.box(w * .83, .056, .064, 0, coping, rear + .086, "iron");
  for (let i = 0; i < 6; i++) a.box(.067, .093, .045, w * (-.375 + i * .15), coping, rear + .115, "steel");
  // Shallow industrial wainscot, service sockets and a painted line on the rear
  // service strip. Its width is visual only, not a zone, price or collision.
  const drying = room.id === "drying";
  for (const fraction of [-.42, -.14, .14, .42]) {
    const x = w * fraction, panelWidth = Math.min(1.48, w * .15);
    const panel = drying ? "wood" : "slate";
    a.box(panelWidth, .77, .026, x, 1.31, rear + .086, drying ? "honey" : "plaster");
    a.frame(panelWidth * .95, .72, x, 1.31, rear + .104, panel, .032);
    for (const y of [1.01, 1.61]) for (const side of [-1, 1]) {
      a.box(.035, .036, .013, x + side * panelWidth * .40, y, rear + .128, "bronze");
    }
  }
  for (const x of [-w * .42, w * .42]) {
    a.box(.110, .94, .102, x, 1.92, rear + .122, "iron");
    a.box(.19, .23, .052, x, 1.54, rear + .190, drying ? "darkTeal" : "slate");
    a.box(.108, .077, .012, x, 1.56, rear + .224, "steel");
  }
  for (const side of [-1, 1]) {
    const x = side * w * .31;
    a.box(w * .25, .009, .063, x, .018, rear + .62, drying ? "honey" : "blue");
    for (const xOff of [-1,1]) a.box(.061, .009, .213, x+xOff*w*.113, .018, rear+.71, "steel");
  }
  for (const x of [-w * .29, w * .29]) {
    const y = h - .48, width = Math.min(w * .18, 1.08);
    a.box(width, .30, .055, x, y, rear + .103, room.id === "drying" ? "darkTeal" : "blue");
    a.box(width * .91, .21, .018, x, y, rear + .135, room.id === "drying" ? "ink" : "glass");
    if (room.id === "drying") for (let blade = 0; blade < 4; blade++) a.box(width * .88, .024, .023, x, y - .073 + blade * .047, rear + .153, "steel", [.2, 0, 0]);
    else a.frame(width * .84, .21, x, y, rear + .152, "steel", .025);
  }
}
