import {getKqBedWaterProfile} from "./kq-bed-water-reading";
import type { KqLivingBed } from "./kq-medium-recipes";

/**
 * Geometry-only projection of an authorised snapshot. Nothing here is an
 * agronomic measurement, elapsed-time simulation, credit or command. The
 * coefficients distribute the picture, not stocks, yields or transactions.
 * Never display a cell as a local sensor reading.
 */
export type KqBedCell = {
  x: number;
  y: number;
  wet: number | null;
  food: number | null;
  activity: number | null;
  gallery: number;
  compact: number | null;
  mycelium: number | null;
};

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const percent = (n: number | null | undefined) =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
const specimens = (points: number | undefined, legacy: boolean | undefined, cap: number) =>
  points === undefined ? Number(legacy === true)
    : Number.isFinite(points) ? Math.min(cap, Math.max(0, Math.ceil(points))) : 0;
const hash = (key: string) => {
  let n = 2166136261;
  for (let i = 0; i < key.length; i++) n = Math.imul(n ^ key.charCodeAt(i), 16777619);
  return n >>> 0;
};
const mean = (a: number[]) => a.reduce((acc, x) => acc + x, 0) / a.length;

/** No date, revision, current cycle or React identity in the terrain seed. */
export function projectBedSpatial(bed: KqLivingBed, zoneId = "bac") {
  const seed = hash("kq:soil:1:" + zoneId);
  let state = seed;
  const rand = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  const c = bed.colonies;
  const h = c?.habitat;
  const water = percent(h?.water);
  const waterReading = percent(h?.waterExact)??water;
  const waterByLayer=getKqBedWaterProfile(h);
  const air = percent(h?.airIndex); // Already includes wormAirBonus on the server.
  const counts = {
    worms: specimens(c?.worms?.points, bed.worms, 4),
    spring: specimens(c?.springtails?.points, bed.springtails, 8),
    wood: specimens(c?.woodlice?.points, false, 5),
  };
  const bonus = counts.worms ? percent(h?.wormAirBonus) : null;
  const cover = bed.mulch?.code ?? (bed.covered ? "residues" : null);
  const active = bed.mulch?.active ?? bed.covered;
  const pct = bed.mulch && cover !== "jute"
    ? percent(bed.mulchNutrients?.layer?.decomposedPercent) : null;
  // The original deposit keeps its own progress. Only the drawing uses
  // the total remaining cover after a top-up.
  const remainingPercent = percent(bed.mulchTopUp?.remainingPercent);
  const decay = remainingPercent !== null ? (100 - remainingPercent) / 100 : pct === null ? null : pct / 100;
  const fungi = c?.decomposers?.fungi ?? null;
  // Only depicts the remaining organic cover. Existing compost/reserve and
  // credited nutrients are deliberately separate, never fed back as resources.
  const remaining = !active || !cover || cover === "jute" ? 0
    : decay === null ? null : 1 - decay;
  const structure = percent(h?.structure);
  const means = Array.from({length: 8}, () => rand());
  const geometry = Array.from({length: 24}, (_, i) => {
    const col = i % 8;
    const row = Math.floor(i / 8);
    const x = (col + .5) / 8;
    const y = (row + .5) / 3;
    const pocket = (means[col] * .7 + rand() * .3) + .16 * y;
    const grain = rand();
    return { x, y, row, pocket, grain };
  });
  const avg = mean(geometry.map(g => g.pocket));
  const span = Math.max(.001, ...geometry.map(g => Math.abs(g.pocket - avg)));
  // Zero-mean pattern conserves global moisture exactly, even near 0 and 1.
  // Galleries affect the illustration of air, never the server's water curve.
  const w = water === null ? null : water / 100;
  const cells: KqBedCell[] = geometry.map(({x, y, row, pocket, grain}) => {
    const wet = waterByLayer ? clamp(waterByLayer[row] / 100) : w === null ? null : clamp(w + Math.min(.2, w, 1 - w) * (pocket - avg) / span);
    const food = remaining === null ? null : remaining * [.7, .23, .05][row] * (.45 + .55 * grain);
    const gallery = h?.galleries ? clamp([h.galleries.top,h.galleries.mid,h.galleries.deep][row] / 24) : 0;
    const compact = structure === null ? null : clamp(1 - structure / 100 + (grain - .5) * .28);
    // Relative drawing motion only. A dry/air episode can outlast an
    // individual reading; the snapshot's pressure controls recovery.
    const activity = wet === null || air === null || !h ? null
      : clamp((h.pressure === "none" ? 1 : .45)
        * (.24 + .76 * Math.min(1, wet / .55))
        * (.34 + .66 * Math.min(1, air / 40))
        * (.72 + .28 * (food ?? .5)));
    const mycelium = h?.mycelium ? clamp(h.mycelium[row]/24) : fungi === null ? null : fungi === "absent" ? 0
      : ({ forming: .35, slowed: .2, active: 1 }[fungi])
        * [1, .34, .1][row] * (.45 + .55 * (food ?? grain));
    return {x, y, wet, food, activity, gallery, compact, mycelium};
  });
  const observed = cells.flatMap(cell => cell.activity === null ? [] : [cell.activity]);
  const zones = cells.map(cell => ({
    ...(cell.wet === null ? {} : {moisture: cell.wet}),
    ...(cell.activity === null ? {} : {activity: cell.activity}),
  }));
  return {
    seed, water, waterReading, waterByLayer, air, bonus, decay, remainingPercent, cover, active, fungi, counts, cells, zones,
    ...(observed.length ? {activity: mean(observed)} : {}),
  };
}
export const kqBedSpatial = projectBedSpatial;
export type KqBedSpatial = ReturnType<typeof projectBedSpatial>;
