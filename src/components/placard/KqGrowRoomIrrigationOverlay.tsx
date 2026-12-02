import type { KqWarehouseIrrigationNetwork } from "@/lib/kanab-quest-warehouse-care";
import type { KqWarehouseZone } from "@/lib/kanab-quest-warehouse";
import type { KqWarehouseStationPlacement } from "@/lib/kanab-quest-warehouse-stations";

type Point = { x: number; y: number };
type Project = (x: number, elevation: number, y: number) => Point;
const vertices = (points: Point[]) => points.map(({ x, y }) => `${x},${y}`).join(" ");

export function RoomIrrigationNetwork({ network, zones, stations, project, animate, previewStationId }: {
  network: KqWarehouseIrrigationNetwork;
  zones: readonly KqWarehouseZone[];
  stations: readonly KqWarehouseStationPlacement[];
  project: Project;
  animate: boolean;
  previewStationId?: string;
}) {
  const links = new Map(network.zones.map(link => [link.zoneId, link]));
  const tanks = new Map(network.stations.map(tank => [tank.stationId, tank]));
  const active = new Map(network.cycles.filter(cycle => cycle.status === "running").map(cycle => [cycle.zoneId, cycle]));
  const deliveries = new Map<string, KqWarehouseIrrigationNetwork["history"][number]>();
  for (const entry of network.history) {
    if (entry.kind !== "distributed" || !entry.zoneId || entry.waterLitres <= 0) continue;
    const previous = deliveries.get(entry.zoneId);
    if (!previous || Date.parse(entry.at) > Date.parse(previous.at)) deliveries.set(entry.zoneId, entry);
  }
  return <g aria-hidden="true" data-irrigation-network="">
    {zones.map(zone => {
      const link = links.get(zone.id);
      const receipt = deliveries.get(zone.id);
      const station = link?.status === "connected" && stations.find(item => item.id === link.stationId && item.id !== previewStationId);
      const tank = station && tanks.get(station.id);
      const x = zone.x + zone.width / 2, y = zone.y + zone.height / 2;
      const destination = link?.route?.at(-1);
      const route = station && tank && station.x === tank.x && station.y === tank.y
        && destination?.x === x && destination.y === y ? link?.route : null;
      const running = !!route && !!tank && tank.status === "ready" && tank.remainingLitres >= zone.width * zone.height
        && active.get(zone.id)?.stationId === tank.stationId;
      const pipe = station && route ? vertices([
        project(station.x + .907, .48, station.y + .147),
        ...route.map(point => project(point.x, .12, point.y)),
      ]) : undefined;
      const hasLines = !!link?.lineUnits && link.status !== "manual";
      const longX = zone.width >= zone.height;
      const length = longX ? zone.width : zone.height;
      const half = length / 2 - .18;
      const outlets = Math.min(5, Math.max(2, Math.ceil(length)));
      const deck = (offset: number, height = .13) => project(x + (longX ? offset : 0), height, y + (longX ? 0 : offset));
      const rowPipe = vertices([deck(-half, .12), deck(half, .12)]);
      const notice = project(zone.x + .3, .32, zone.y + zone.height - .3);
      return <g key={zone.id}>
        {hasLines && <g data-irrigation-lines={zone.id} data-irrigation-line-status={link.status}
          data-irrigation-running={running || undefined} data-irrigation-motion={running && animate || undefined}>
          {pipe && <g data-warehouse-linked-zone={zone.id}>
            <polyline data-irrigation-pipe-outline points={pipe} />
            <polyline data-irrigation-pipe points={pipe} />
          </g>}
          <polyline data-irrigation-pipe-outline points={rowPipe} />
          <polyline data-irrigation-pipe points={rowPipe} />
          {Array.from({ length: outlets }, (_, i) => {
            const offset = (2 * i / (outlets - 1) - 1) * half;
            const tip = deck(offset);
            return <g key={i} transform={`translate(${tip.x} ${tip.y})`}>
              <circle data-irrigation-emitter="" r="2" />
              {running && <path data-irrigation-drop="" d="M0 2C-.7 3.8-2 4.5-2 6a2 2 0 0 0 4 0C2 4.5.7 3.8 0 2Z" />}
            </g>;
          })}
        </g>}
        {receipt && !running && <g data-irrigation-delivery={zone.id} transform={`translate(${notice.x} ${notice.y})`}>
          <title>{zone.name} · dernier passage enregistré · {receipt.waterLitres.toLocaleString("fr-FR")} L</title>
          <circle r="8" />
          <path d="m-4 0 2.5 2.5 5-5" />
        </g>}
      </g>;
    })}
  </g>;
}
