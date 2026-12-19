import { useId, useMemo } from "react";
import { ChanvrierAvatar } from "../contest/ChanvrierAvatar";
import { GROW_ROOM_VISITOR } from "./kq-grow-worker-profile";
import type { ChanvrierAvatarProfile } from "@/lib/arena-chanvrier";
import { createGrowRoomPaths, type GrowPoint } from "@/lib/kanab-quest-grow-room-path";
import styles from "./KqGrowRoom.module.css";
import type { KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import { getKqWarehousePartitionBounds } from "@/lib/kanab-quest-warehouse";
import { KQ_WAREHOUSE_ROOM_ARTWORK } from "@/lib/kanab-quest-warehouse-artwork";
import type { WarehouseSpatialLayout } from "@/lib/kanab-quest-warehouse-spatial";
import { getKqZonePalette } from "@/lib/kanab-quest-zone-identity";
import { KqWarehousePlanFixtures, SceneDefinitions } from "./KqWarehousePlanArt";
import { isGrowRoomInspectionZone, isGrowRoomWoodBed, plantStage, type KqGrowRoomEvent, type KqGrowRoomZone } from "./KqGrowRoomModel";
import { cameraBearing, projectRoomPoint, type GrowCamera } from "./KqGrowRoomProjection";
import { getGrowRoomShellRegistration } from "./KqGrowRoomShellRegistration";

// Same square footprint and .40 m rim as the WebGL bed: keep the
// manufacturer's outline recognizable when a graphics context is unavailable.
function ProjectedWoodBed({ project, filled, growing, bearing }: {
  bearing: ReturnType<typeof cameraBearing>;
  project: (x: number, y: number, z: number) => { x: number; y: number };
  filled: boolean;
  growing: boolean;
}) {
  type Point = [number, number, number];
  const face = (points: Point[]) => points.map(([x, y, z]) => {
    const p = project(x, y, z); return `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
  }).join(" ");
  const square = (r: number, y: number): Point[] => [[-r,y,-r],[r,y,-r],[r,y,r],[-r,y,r]];
  const outside = square(.495, .4), inside = square(.407, .4), soil = square(.407, filled ? .285 : .015);
  const corners = square(.466, 0);
  const nearX = bearing.sin > 0 ? 1 : 3, nearZ = bearing.cos > 0 ? 2 : 0;
  return <g aria-hidden="true" data-projected-wood-bed="" data-filled={filled} pointerEvents="none" stroke="#675034" strokeWidth=".55" strokeLinejoin="round">
    <polygon points={face(soil)} fill={filled ? "#785841" : "#b5ae93"} />
    {[(nearZ + 2) % 4, (nearX + 2) % 4].map(i => {
      const j = (i + 1) % 4;
      return <polygon key={i} points={face([soil[i],soil[j],inside[j],inside[i]])} fill="#30312b"/>;
    })}
    {[nearX, nearZ].map(i => {
      const j = (i + 1) % 4, [x,,z] = corners[i], [u,,v] = corners[j];
      return <g key={i}>{[0, 1, 2].map(n => {
        const y = n * .12;
        return <polygon key={n} points={face([[x,y,z],[u,y,v],[u,y+.12,v],[x,y+.12,z]])}
          fill={i === nearX ? ["#a47548","#b88855","#bf945e"][n] : ["#b58451","#c2935b","#cea46b"][n]} />;
      })}</g>;
    })}
    {[0,1,2,3].map(i => {
      const j = (i + 1) % 4;
      return <polygon key={i} points={face([outside[i],outside[j],inside[j],inside[i]])} fill={i % 2 ? "#cda672" : "#dfb67e"} />;
    })}
    {growing && [-.215,.215].flatMap(x=>[-.215,.215].map(z=>{
      const p=project(x,.288,z), tip=project(x,.47,z);
      return <g key={`${x}/${z}`} stroke="#476938" strokeWidth="1.25" fill="none">
        <path d={`M${p.x} ${p.y}L${tip.x} ${tip.y}m0 1-3-1m3 1 3-2`} />
      </g>;
    }))}
  </g>;
}

export default function KqGrowRoomFallbackPlan({ profile, position, targetId, event, plan, layout, zones, camera, scale, width, height }: {
  profile?: ChanvrierAvatarProfile | null; position?: (GrowPoint & { targetId: string | null }) | null;
  targetId?: string | null; event?: KqGrowRoomEvent | null;
  plan: KqWarehouseState; layout: WarehouseSpatialLayout; zones: readonly KqGrowRoomZone[];
  camera: GrowCamera; scale: number; width: number; height: number;
}) {
  const id = "projected-plan-" + useId().replace(/[^a-z0-9_-]/gi, "");
  const { frame } = getGrowRoomShellRegistration(layout);
  const grid = frame.grid;
  // Three points determine the affine map from original SVG units to the
  // orthographic floor, including the genuine border around the editable cells.
  const worldX = -grid.x / grid.cell - layout.width / 2;
  const worldZ = -grid.y / grid.cell - layout.depth / 2;
  const at = (dx: number, dz: number) => projectRoomPoint(worldX + dx / grid.cell, 0, worldZ + dz / grid.cell, camera, scale, width, height);
  const origin = at(0, 0), horizontal = at(1, 0), vertical = at(0, 1);
  const matrix = [horizontal.x - origin.x, horizontal.y - origin.y, vertical.x - origin.x, vertical.y - origin.y, origin.x, origin.y].join(" ");
  const stations = useMemo(() => {
    const occupied = new Set(zones.filter(zone => typeof plantStage(zone) === "number" && zone.stageIndex !== 5).map(zone => zone.id));
    return [...plan.zones, ...(plan.postHarvestLayout === 1 ? [] : plan.serviceZones ?? [])].map((zone, index) => (
      <KqWarehousePlanFixtures key={zone.id} id={id} grid={grid} zone={zone} tint={getKqZonePalette(index).tint} growing={occupied.has(zone.id)} showLighting={false} />
    ));
  }, [zones, plan, grid, id]);
  const bearing = cameraBearing(camera.yaw);
  const woodenTiles = layout.items.flatMap(item => {
    const zone = zones.find(zone => zone.id === item.id);
    if (item.kind !== "culture" || !zone || !isGrowRoomWoodBed(zone)) return [];
    return Array.from({ length: item.width * item.depth }, (_, i) => ({
      id: item.id + ":" + i,
      x: item.x - item.width / 2 + i % item.width + .5,
      z: item.z - item.depth / 2 + Math.floor(i / item.width) + .5,
      filled: zone.contentState !== "empty",
      growing: isGrowRoomInspectionZone(zone),
    }));
  }).sort((a, b) => bearing.sin * (a.x - b.x) + bearing.cos * (a.z - b.z));
  const paths = useMemo(() => createGrowRoomPaths(layout), [layout]);
  const location = useMemo(() => {
    const origin = position && paths.canWalk(position, position) ? position : paths.indoorStart();
    if (event?.viaSupply && event.carePhase === "travel") return layout.entry;
    if (!targetId || (origin === position && targetId === position?.targetId)) return origin;
    const receipt = event?.zoneId === targetId ? event : null;
    const route = receipt?.gesture === "sweep" ? paths.sweep(origin) : paths.route(origin, targetId, receipt?.target);
    return route?.points.at(-1) ?? origin;
  }, [event, layout.entry, paths, position, targetId]);
  const foot = projectRoomPoint(location.x, 0, location.z, camera, scale, width, height);
  const top = projectRoomPoint(location.x, 1.9, location.z, camera, scale, width, height);
  const spriteHeight = foot.y - top.y;
  return <><g data-grow-fallback-plan="" transform={`matrix(${matrix})`} pointerEvents="none">
    <SceneDefinitions id={id} grid={grid} />
    <image data-warehouse-room-artwork="" href={KQ_WAREHOUSE_ROOM_ARTWORK} width={frame.width} height={frame.height} preserveAspectRatio="none" />
    {stations}
    {plan.partitions?.map(partition => {
      const wall = getKqWarehousePartitionBounds(partition, grid);
      return <rect key={partition.id} data-plan-partition={partition.id}
        x={grid.x + (wall.x + grid.columns / 2 - wall.width / 2) * grid.cell} y={grid.y + (wall.z + grid.rows / 2 - wall.depth / 2) * grid.cell}
        width={wall.width * grid.cell} height={wall.depth * grid.cell} fill="#ebe9d3" stroke="#5f6254" strokeWidth=".8" />;
    })}
  </g>{woodenTiles.map(tile => <ProjectedWoodBed bearing={bearing} key={tile.id} filled={tile.filled} growing={tile.growing}
    project={(x, y, z) => projectRoomPoint(tile.x + x, y, tile.z + z, camera, scale, width, height)} />)}
  <foreignObject data-grow-fallback-actor={profile ? "player" : "visitor"} pointerEvents="none"
    x={foot.x - spriteHeight / 2} y={top.y} width={spriteHeight} height={spriteHeight}>
    <ChanvrierAvatar profile={profile ?? GROW_ROOM_VISITOR} label={profile ? undefined : "Visiteur de la serre"} className={styles.fallbackFigure} />
  </foreignObject></>;
}
