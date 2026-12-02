import * as THREE from "three";
import type { VillageCalendar } from "./village-calendar";
import { paintingToGround, VILLAGE_SEA_LEVEL } from "./village-layout";

type Season = VillageCalendar["season"];

const palettes = {
  spring: { turf: "#abc987", grass: "#64a45b", crown: "#6e9f52", crownWarm: "#8caf55", evergreen: "#4f9067", meadow: "#a5bb7e", mainlandEvergreen: "#57956e", particle: "#ffe1dd" },
  summer: { turf: null, grass: null, crown: null, crownWarm: null, evergreen: null, meadow: null, mainlandEvergreen: null, particle: "#f2d778" },
  autumn: { turf: "#b3ae72", grass: "#aa914f", crown: "#ca742d", crownWarm: "#da9e39", evergreen: "#557d59", meadow: "#aaa171", mainlandEvergreen: "#568363", particle: "#e79546" },
  winter: { turf: "#8c9b79", grass: "#7f8c65", crown: null, crownWarm: null, evergreen: "#456c60", meadow: "#879785", mainlandEvergreen: "#4d7470", particle: "#ccd8c4" },
} satisfies Record<Season, Record<string, string | null>>;

export type VillageSeasonPigment = "turf" | "grass" | "crown" | "crownWarm" | "evergreen" | "meadow" | "mainlandEvergreen";
type PigmentBatch = { mesh: THREE.Mesh; original: Float32Array; ranges: readonly { start: number; end: number; pigment: VillageSeasonPigment }[] };
const pigmentBatches = new WeakMap<THREE.Mesh, PigmentBatch>();

/** Ranges use vertex indices in the final, merged geometry. */
export function registerVillagePigments(mesh: THREE.Mesh, ranges: PigmentBatch["ranges"]) {
  const color = mesh.geometry.getAttribute("color");
  if (!color || !ranges.length) return;
  pigmentBatches.set(mesh, { mesh, original: Float32Array.from(color.array), ranges });
}

const pigmentBases: Record<VillageSeasonPigment, string> = {
  turf: "#a6bc7c", grass: "#759653", crown: "#5b9569", crownWarm: "#5b9569", evergreen: "#509363",
  meadow: "#a2b580", mainlandEvergreen: "#5d9566",
};

const appliedSeasons = new WeakMap<THREE.Group, Season>();
// Art direction at the middle of January, April, July and October.
const keys = ["winter", "spring", "summer", "autumn"] as const;
const peak = { winter: .5, spring: 3.5, summer: 6.5, autumn: 9.5 };
const density: Record<string, readonly [number, number, number, number]> = {
  "landscape-crown": [0, .56, 1, .73], "landscape-crownWarm": [0, .64, 1, .55],
  "landscape-spring-blossom": [0, 1, 0, 0], "landscape-summer-blossom": [0, 0, 1, 0],
  "landscape-wildflowers": [0, .98, .83, 0], "landscape-autumn-litter": [.12, 0, 0, 1],
};

function landscapeBlend(month: number) {
  const position = ((month - .5 + 12) % 12) / 3;
  const i = Math.floor(position);
  return { i, j: (i + 1) % 4, mix: THREE.MathUtils.smoothstep(position - i, 0, 1) };
}

// Keep only the original positions on the CPU. The normal terrain shader and its cached
// shadow pass use the same position buffer; the calendar updates it once per simulated day.
type Cluster = { end: number; center: THREE.Vector3 };
const leafClusters = new WeakMap<THREE.BufferGeometry, { original: Float32Array; clusters: Cluster[]; size: number }>();
export function registerVillageLeafClusters(geometry: THREE.BufferGeometry, parts: readonly THREE.BufferGeometry[]) {
  let end = 0;
  const clusters = parts.map(part => {
    part.computeBoundingBox();
    end += part.getAttribute("position").count * 3;
    return { end, center: part.boundingBox!.getCenter(new THREE.Vector3()) };
  });
  leafClusters.set(geometry, { clusters, original: Float32Array.from(geometry.getAttribute("position").array), size: 1 });
}

function resizeLeafClusters(mesh: THREE.Mesh, size: number) {
  mesh.visible = size > .035;
  const saved = leafClusters.get(mesh.geometry);
  if (!mesh.visible || !saved || saved.size === size) return;
  const positions = mesh.geometry.getAttribute("position");
  let offset = 0;
  for (const { end, center } of saved.clusters) {
    for (; offset < end; offset += 3) {
      positions.array[offset] = center.x + size * (saved.original[offset] - center.x);
      positions.array[offset + 1] = center.y + size * (saved.original[offset + 1] - center.y);
      positions.array[offset + 2] = center.z + size * (saved.original[offset + 2] - center.z);
    }
  }
  positions.needsUpdate = true;
  saved.size = size;
}

export function getVillageWindowFoliage(month: number) {
  const { i, j, mix } = landscapeBlend(month);
  const sizes = density["landscape-crownWarm"];
  return { size: THREE.MathUtils.lerp(sizes[i], sizes[j], mix),
    color: new THREE.Color(palettes[keys[i]].crownWarm ?? "#638e50").lerp(new THREE.Color(palettes[keys[j]].crownWarm ?? "#638e50"), mix) };
}

export function getVillageSeason(terrain: THREE.Group): Season {
  return appliedSeasons.get(terrain) ?? "summer";
}

export function applyCoastalWeather(terrain: THREE.Group, rain: boolean) {
  terrain.userData.coastalRain = rain;
  const track = terrain.getObjectByName("landscape-track");
  if (track instanceof THREE.Mesh && track.material instanceof THREE.MeshStandardMaterial) {
    track.material.roughness = rain ? .47 : .96;
    track.material.color.setScalar(rain ? .74 : 1);
  }
}

export function applyVillageSeason(terrain: THREE.Group, season: Season, month = peak[season]) {
  if (terrain.userData.landscapeMonth === month) return;
  terrain.userData.landscapeMonth = month;
  appliedSeasons.set(terrain, season);
  const { i, j, mix } = landscapeBlend(month);
  const from = palettes[keys[i]], to = palettes[keys[j]];
  const tint = new THREE.Color(), base = new THREE.Color(), destination = new THREE.Color();
  terrain.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const sizes = density[object.name];
    if (sizes) resizeLeafClusters(object, THREE.MathUtils.lerp(sizes[i], sizes[j], mix));
    if (object.name === "hemp-farm-stubble") object.visible = false;
    const batch = pigmentBatches.get(object);
    if (!batch) return;
    const colors = batch.mesh.geometry.getAttribute("color");
    colors.array.set(batch.original);
    for (const { start, end, pigment } of batch.ranges) {
      if (!from[pigment] && !to[pigment]) continue;
      base.set(pigmentBases[pigment]);
      tint.set(from[pigment] ?? pigmentBases[pigment]).lerp(destination.set(to[pigment] ?? pigmentBases[pigment]), mix);
      // Luminance carries over the original cuts and shadows without leaving a green cast.
      for (let i = start; i < end; i++) {
        const offset = i * 3;
        const green = batch.original[offset + 1];
        const strength = green / base.g;
        const baseRetention = pigment === "turf" || pigment === "meadow" ? .17 : .08;
        const retained = THREE.MathUtils.lerp(from[pigment] ? baseRetention : 1, to[pigment] ? baseRetention : 1, mix);
        colors.setXYZ(i, tint.r * strength * (1 - retained) + batch.original[offset] * retained,
          tint.g * strength * (1 - retained) + green * retained,
          tint.b * strength * (1 - retained) + batch.original[offset + 2] * retained);
      }
    }
    colors.needsUpdate = true;
  });
}

/** Drifting petals/leaves and a handful of sunny insects stay close to vegetation. */
export function createVillageSeasonMotion(terrain: THREE.Group) {
  const anchors = (terrain.userData.seasonAnchors ?? []) as readonly (readonly [number, number, number])[];
  const count = anchors.length * 3;
  const geometry = new THREE.IcosahedronGeometry(.095, 0);
  const material = new THREE.MeshBasicMaterial();
  const object = new THREE.InstancedMesh(geometry, material, count);
  object.name = "village-season-drift";
  object.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  object.frustumCulled = false;
  object.raycast = () => {};
  object.visible = false;
  const transform = new THREE.Object3D();
  // Show the passing shower offshore, beyond the northern shore of the painted island.
  const coastRain = Array.from({ length: count }, (_, i) => paintingToGround(630 + (i * 127) % 850, -35 - (i * 31) % 70));
  let lastTime = -1, lastSeason: Season | undefined, lastRain = false;
  return {
    object,
    update(time: number, reduced: boolean, quality: "high" | "low") {
      const season = getVillageSeason(terrain);
      const rain = terrain.userData.coastalRain === true;
      object.visible = !reduced && (rain || season !== "winter");
      if (!object.visible || (lastTime === time && lastSeason === season && lastRain === rain)) return;
      if (lastSeason !== season || rain !== lastRain) material.color.set(rain ? "#bbd0cf" : palettes[season].particle);
      lastRain = rain;
      lastTime = time;
      lastSeason = season;
      const perAnchor = quality === "low" ? 2 : 3;
      object.count = anchors.length * perAnchor;
      for (let i = 0; i < object.count; i++) {
        if (rain) {
          const [x,z] = coastRain[i];
          const fall = (i * .618 + time * .87) % 1;
          transform.position.set(x + fall * .74, VILLAGE_SEA_LEVEL + (1 - fall) * 3.6, z);
          transform.rotation.set(0, 0, .2);
          transform.scale.set(.13, 1.65, .13);
          transform.updateMatrix();
          object.setMatrixAt(i, transform.matrix);
          continue;
        }
        const anchor = anchors[Math.floor(i / perAnchor)], salt = i * 2.39996;
        const summer = season === "summer";
        const cycle = (time * (season === "autumn" ? .19 : .13) + i * .618) % 1;
        transform.position.set(
          anchor[0] + Math.sin(salt) * .75 + Math.sin(time * 1.6 + salt) * .18 + (summer ? 0 : cycle * 1.35),
          summer ? .7 + Math.sin(time * 2.2 + salt) * .42 : .25 + (anchor[1] - .25) * (1 - cycle),
          anchor[2] + Math.cos(salt) * .75 + Math.cos(time * 1.4 + salt) * .29,
        );
        transform.rotation.set(time * 1.9 + salt, time + salt, salt);
        const size = summer ? .53 : .85 + Math.sin(salt) * .15;
        transform.scale.set(size, size * .28, size * .68);
        transform.updateMatrix();
        object.setMatrixAt(i, transform.matrix);
      }
      object.instanceMatrix.needsUpdate = true;
    },
    dispose() { object.dispose(); geometry.dispose(); material.dispose(); },
  };
}
