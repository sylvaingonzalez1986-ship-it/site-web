import type { KqWarehouseAirPlacement } from "@/lib/kanab-quest-warehouse-air";
import type { KqWarehouseStationPlacement } from "@/lib/kanab-quest-warehouse-stations";
import type { KqWarehouseIrrigationNetwork } from "@/lib/kanab-quest-warehouse-care";
import { CAMERA_HEIGHT, OVERVIEW, projectRoomPoint } from "./KqGrowRoomProjection";

type Point = { x: number; y: number };
type Project = (x: number, elevation: number, y: number) => Point;
type Vertex = [x: number, elevation: number, y: number];

const direction = {
  north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0],
} as const;

export function airAnchor(item: Pick<KqWarehouseAirPlacement, "x" | "y" | "mount">): Vertex {
  if (!item.mount) return [item.x + .5, .25, item.y + .5];
  const [dx, dy] = direction[item.mount.face];
  // Exterior anchors are on the outer edge of the cell. Interior walls
  // pass through its centre, so the face sits just inside the chosen room.
  const inset = item.mount.partitionId ? -.11 : .43;
  return [item.x + .5 - dx * inset, 2.16, item.y + .5 - dy * inset];
}

const points = (project: Project, vertices: Vertex[]) =>
  vertices.map(vertex => { const p = project(...vertex); return `${p.x},${p.y}`; }).join(" ");

const ink = "#173b3b";
const steel = ["#52747a", "#78979c", "#b8d2d0"] as const;
// Recover the orthographic scale from both floor axes, including edge-on views.
function scaleOf(project: Project) {
  const origin = project(0, 0, 0);
  return Math.hypot(project(1, 0, 0).x - origin.x, project(0, 0, 1).x - origin.x);
}
const offsetProject = (project: Project, x: number, y: number): Project =>
  (localX, elevation, localY) => project(x + localX, elevation, y + localY);

function Cabinet({ project, x, y, base, height, width, depth, colors = steel }: {
  project: Project; x: number; y: number; base: number; height: number; width: number; depth: number;
  colors?: readonly [string, string, string];
}) {
  const l = x - width / 2, r = x + width / 2, b = y - depth / 2, f = y + depth / 2, top = base + height;
  const origin = project(0, 0, 0);
  const side = project(1, 0, 0).y > origin.y ? r : l;
  const front = project(0, 0, 1).y > origin.y ? f : b;
  return <g stroke={ink} strokeWidth={scaleOf(project) * .018} strokeLinejoin="round">
    <polygon points={points(project, [[side, top, b], [side, base, b], [side, base, f], [side, top, f]])} fill={colors[0]} />
    <polygon points={points(project, [[l, top, front], [r, top, front], [r, base, front], [l, base, front]])} fill={colors[1]} />
    <polygon points={points(project, [[l, top, b], [r, top, b], [r, top, f], [l, top, f]])} fill={colors[2]} />
  </g>;
}

const airRadii: Readonly<Partial<Record<string, number>>> = {
  "SIM-AIR-01": .115,
  "SJ-DF16E350": .135,
  "SIM-AIR-03": .155,
};

const round = (vertexAt: (sin: number, cos: number) => Vertex) =>
  Array.from({ length: 20 }, (_, i) => {
    const angle = i * Math.PI / 10;
    return vertexAt(Math.sin(angle), Math.cos(angle));
  });

function FloorShadow({ project, width, depth }: { project: Project; width: number; depth: number }) {
  return <polygon fill="#172a27" opacity=".19"
    points={points(project, round((s, c) => [.035 + width * s, .012, .035 + depth * c]))} />;
}

export function RoomAirModel({ item, project, flat, running, animate }: {
  item: KqWarehouseAirPlacement; project: Project; flat: boolean; running: boolean; animate: boolean;
}) {
  const [x, height, y] = airAnchor(item);
  const [dx, dy] = item.mount ? direction[item.mount.face] : [0, 1];
  const view: Project = (u, v, w) => project(x + u * dy + w * dx, height + v, y - u * dx + w * dy);
  const radius = airRadii[item.code] ?? .135;
  const length = item.code === "SIM-AIR-03" ? .43 : .32;
  const cut = view(0, 0, 1).y < view(0, 0, 0).y ? -1 : 1;
  const rim = (depth: number, r: number) => round((s, c) => [r * s, r * c, depth * cut]);
  const ring = (depth: number, r: number) => points(view, rim(depth, r));
  const band = (start: number, end: number, r: number, fill: string) => {
    const backRing = rim(start, r), frontRing = rim(end, r);
    const low = project(0, 0, 0), high = project(0, 1, 0);
    const p = frontRing.map(vertex => view(...vertex));
    const behind = view(0, 0, start * cut), ahead = view(0, 0, end * cut);
    const axisX = ahead.x - behind.x, axisY = ahead.y - behind.y;
    const perpendicular = p.map(point => -axisY * point.x + axisX * point.y);
    const a = perpendicular.indexOf(Math.min(...perpendicular)), b = perpendicular.indexOf(Math.max(...perpendicular));
    return <g strokeWidth={Math.abs(high.y - low.y) * .022}>
      <polygon points={points(view, backRing)} fill={fill} />
      <polygon points={points(view, [backRing[a], frontRing[a], frontRing[b], backRing[b]])} fill={fill} />
      <polygon points={points(view, frontRing)} fill={fill} />
    </g>;
  };
  const face = view(0, 0, length / 2 * cut);
  const right = view(radius * .7, 0, length / 2 * cut), down = view(0, -radius * .7, length / 2 * cut);
  const cutaway = item.mount && (flat || item.mount.partitionId || cut < 0);
  return <g data-warehouse-model={item.code}>
    {!item.mount && <FloorShadow project={offsetProject(project, x, y)} width={.19} depth={.24} />}
    {!item.mount && <Cabinet project={project} x={x} y={y} base={0} height={height - radius + .02} width={.29} depth={.23} />}
    {cutaway && <Cabinet project={project} x={x - dx * .13} y={y - dy * .13}
      base={flat ? 0 : .28} height={flat ? 2.2 : 1.92} width={.07} depth={.07} />}
    {item.mount && <Cabinet project={project} x={x - dx * .13} y={y - dy * .13}
      base={2} height={.33} width={dx ? .12 : .39} depth={dx ? .39 : .12} />}
    <g stroke={ink} strokeLinejoin="round" strokeWidth={scaleOf(project) * .018}>
      {band(-length / 2, length / 2 - .028, radius * .84, "#5da9aa")}
      {band(-length / 2 + .06, length / 2 - .06, radius, "#247a7b")}
      {band(length / 2 - .052, length / 2, radius * .9, "#8bceca")}
      <polygon points={ring(length / 2, radius * .72)} fill="#183c43" />
    </g>
    <g transform={`matrix(${right.x-face.x} ${right.y-face.y} ${down.x-face.x} ${down.y-face.y} ${face.x} ${face.y})`}>
      <path data-air-rotor={running ? "running" : "still"} data-air-moving={running && animate || undefined}
        fill={running ? "#f9ecc4" : "#a2cbbe"}
        d="M0 0Q-.8-.25-.21-.89Q.21-.88.14-.24Q.55-.72.94-.15Q.95.2.28.14Q.73.53.15.84Q-.22.83-.18.27Q-.67.74-.95.15Q-.91-.17-.25-.14Z" />
      <circle r=".19" fill="#e2c181" />
    </g>
  </g>;
}

export function RoomAirFlow({ item, cells, project, moving }: {
  item: KqWarehouseAirPlacement; cells: Point[]; project: Project; moving: boolean;
}) {
  const [dx, dy] = item.mount ? direction[item.mount.face] : [0, 0];
  const [x, height, y] = airAnchor(item);
  const rays = item.mount ? [[dx, dy]] : [[0, -1], [1, 0], [0, 1], [-1, 0]];
  return <g data-air-flow={item.mount?.face ?? "radial"} data-flow-motion={moving || undefined}>
    {rays.map(([vx, vy]) => {
      const distance = cells.reduce((max, cell) => {
        const x = cell.x - item.x, y = cell.y - item.y;
        return x * vy === y * vx ? Math.max(max, x * vx + y * vy) : max;
      }, 0);
      if (distance === 0) return null;
      const start = project(x + vx * .26, .045, y + vy * .26);
      const length = Math.min(2.3, distance);
      const end = project(x + vx * length, .045, y + vy * length);
      const mouth = project(x + vx * .21, height, y + vy * .21);
      const bend = project(x + vx * .74, height * .65, y + vy * .74);
      const tail = item.mount ? `M${mouth.x} ${mouth.y}Q${bend.x} ${bend.y} ${start.x} ${start.y}L${end.x} ${end.y}`
        : `M${start.x} ${start.y}L${end.x} ${end.y}`;
      const arrow = "M-7-4 0 0-7 4";
      const tip = { x: (2 * start.x + end.x) / 3, y: (2 * start.y + end.y) / 3 };
      const angle = Math.atan2(start.y - end.y, start.x - end.x) * 180 / Math.PI;
      const turn = `translate(${tip.x} ${tip.y}) rotate(${angle})`;
      return <g key={vx + "," + vy}>
        <path data-flow-halo d={tail} />
        <path data-flow-halo d={arrow} transform={turn} />
        <path data-flow-track d={tail} />
        <path d={arrow} transform={turn} />
      </g>;
    })}
  </g>;
}

export function stationAnchor(item: KqWarehouseStationPlacement): Vertex {
  return [item.x + .5, item.code === "SIM-HYGIENE-03" ? 1.42 : .6, item.y + .5];
}

function Pipe({ project, vertices, color = "#7ec1c5", diameter = .052, flowing = false }: {
  project: Project; vertices: Vertex[]; color?: string; diameter?: number; flowing?: boolean;
}) {
  const path = points(project, vertices), unit = scaleOf(project);
  return <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <polyline points={path} stroke={ink} strokeWidth={diameter * unit} />
    <polyline points={path} stroke={color} strokeWidth={diameter * unit * .67} />
    {flowing && <polyline points={path} stroke="#fff0b1" strokeWidth={diameter * unit * .32} data-irrigation-flow />}
  </g>;
}

type IrrigationTank = KqWarehouseIrrigationNetwork["stations"][number];
function Tank({ project, tank }: { project: Project; tank?: IrrigationTank }) {
  // Sample from the left silhouette to the right, keeping the visible
  // semicircle on the viewer's side throughout the camera orbit.
  const origin = project(0, 0, 0), scale = scaleOf(project) || 1;
  const cos = (project(1, 0, 0).x - origin.x) / scale, sin = (origin.x - project(0, 0, 1).x) / scale;
  const ring = (height: number, radius: number) => round((s, c) =>
    [-.15 + radius * (s * sin - c * cos), height, -.10 + radius * (s * cos + c * sin)]);
  const bottom = ring(.13, .244);
  const shoulder = ring(.83, .267);
  const neck = ring(.95, .215);
  const side = (near: Vertex[], far: Vertex[], fill: string) => <polygon fill={fill}
    points={points(project, [...near.slice(0, 11), ...far.slice(0, 11).reverse()])} />;
  const fraction = tank && tank.capacityLitres > 0 ? Math.min(1, Math.max(0, tank.remainingLitres / tank.capacityLitres)) : undefined;
  const gauge = (height: number): Vertex => [-.26, height, .16];
  return <g stroke={ink} strokeWidth={scaleOf(project) * .018} strokeLinejoin="round">
    <polygon points={points(project, bottom)} fill="#195b80" />
    {side(bottom, shoulder, "#287eaa")}
    {side(shoulder, neck, "#4d9dbc")}
    <polygon points={points(project, neck)} fill="#83c0d1" />
    {[.34, .67].map(height => <g key={height}>
      {side(ring(height, .268), ring(height + .032, .27), "#226889")}
    </g>)}
    {side(ring(.953, .082), ring(.995, .082), "#244653")}
    <polygon points={points(project, ring(.995, .082))} fill="#526d74" />
    <g data-irrigation-tank-level={tank?.remainingLitres} data-irrigation-tank-capacity={tank?.capacityLitres}
      visibility={-.11 * sin + .26 * cos < 0 ? "hidden" : undefined}>
      <Pipe project={project} vertices={[gauge(.24), gauge(.83)]} color="#c7d7ca" diameter={.062} />
      {fraction !== undefined && fraction > 0 && <Pipe project={project} vertices={[gauge(.24), gauge(.24 + .59 * fraction)]}
        color={tank?.recipe === "nutrition" ? "#e5aa3f" : "#31ced2"} diameter={.051} />}
      {[.24, .43, .63, .83].map(height =>
        <polyline key={height} points={points(project, [[-.218, height, .16], [-.182, height, .16]])} stroke="#f4e3ba" />)}
    </g>
  </g>;
}

function Injector({ project }: { project: Project }) {
  return <g data-irrigation-injector="">
    <Pipe project={project} vertices={[[-.12, .48, .06], [.18, .48, .06]]} color="#e9b451" diameter={.11} />
    <Pipe project={project} vertices={[[-.003, .48, .06], [-.003, .61, .06], [-.19, .64, .06], [-.19, .22, .06]]}
      color="#eed098" diameter={.038} />
    <Cabinet project={project} x={-.19} y={.06} base={.033} height={.193} width={.174} depth={.14}
      colors={["#9b702f", "#dab46b", "#efd395"]} />
  </g>;
}

function HandSprayer({ project }: { project: Project }) {
  return <g data-irrigation-sprayer="">
    <FloorShadow project={project} width={.38} depth={.35} />
    <Cabinet project={project} x={-.072} y={.02} base={.027} height={.54} width={.34} depth={.29}
      colors={["#97623b", "#dba94f", "#f7d58a"]} />
    <Pipe project={project} vertices={[[-.15, .55, .02], [-.15, .7, .02], [.01, .7, .02], [.01, .57, .02]]}
      color="#2a5551" diameter={.071} />
    <Pipe project={project} vertices={[[.046, .52, .12], [.24, .37, .25], [.26, .07, .27], [.36, .12, .22], [.36, .52, .14]]}
      color="#526f61" />
    <Pipe project={project} vertices={[[.36, .45, .14], [.36, .83, .14], [.34, .869, .22]]} color="#b4c7b9" />
  </g>;
}

function DripKit({ project }: { project: Project }) {
  return <g data-irrigation-line-kit="">
    <FloorShadow project={project} width={.39} depth={.33} />
    {[.33, .28, .23, .18].map(radius => <Pipe key={radius} project={project}
      vertices={round((s, c) => [radius * s, .05, radius * c]).concat([[0, .05, radius]])}
      color="#6ba699" diameter={.043} />)}
    <Pipe project={project} vertices={[[.29, .07, .15], [.34, .07, .22], [.43, .07, .22]]} color="#e9b451" diameter={.084} />
  </g>;
}

function IrrigationStation({ project, preparing, running, animate, injector, tank }: {
  project: Project; preparing: boolean; running: boolean; animate: boolean; injector: boolean; tank?: IrrigationTank;
}) {
  const flow = (preparing || running) && animate;
  return <g data-irrigation-preparing={preparing || undefined} data-irrigation-station-active={running || undefined} data-irrigation-station-status={tank?.status}>
    <FloorShadow project={project} width={.47} depth={.43} />
    {[-.31, .31].map(y =>
      <Cabinet key={y} project={project} x={0} y={y} base={.012} height={.077} width={.89} depth={.095} />)}
    <Cabinet project={project} x={0} y={0} base={.085} height={.042} width={.88} depth={.83} />
    <Cabinet project={project} x={.29} y={-.28} base={.127} height={.83} width={.074} depth={.071} />
    <Tank project={project} tank={tank} />
    <Cabinet project={project} x={.261} y={-.276} base={.75} height={.26} width={.24} depth={.121}
      colors={["#6d827d", "#c0d4c2", "#dbebcc"]} />
    <polygon points={points(project, [[.166, .97, -.213], [.353, .97, -.213], [.353, .87, -.213], [.166, .87, -.213]])}
      fill={preparing ? "#f6c359" : running ? "#7ce6d0" : tank?.status === "unpowered" ? "#536160" : "#204e5a"} />
    <Pipe project={project} vertices={[[.20, .82, -.212], [.22, .82, -.212]]} diameter={.041} color="#20967e" />
    <Pipe project={project} vertices={[[.288, .82, -.212], [.308, .82, -.212]]} diameter={.041} color="#f4b34f" />
    <Pipe project={project} vertices={[[.29, .75, -.243], [.29, .38, -.243], [.23, .38, -.16], [.23, .29, -.08]]}
      color="#698282" diameter={.026} />
    <Pipe project={project} vertices={[[-.19, .22, .145], [-.19, .22, .261], [-.118, .205, .326], [.05, .205, .326]]}
      flowing={flow} />
    <g data-irrigation-filter="">
      <Pipe project={project} vertices={[[-.157, .205, .29], [-.157, .33, .29]]} color="#e6c27a" diameter={.12} />
      <Pipe project={project} vertices={[[-.157, .193, .29], [-.157, .226, .29]]} color="#b5c8b3" diameter={.104} />
    </g>
    <Cabinet project={project} x={.217} y={.253} base={.134} height={.062} width={.36} depth={.234} />
    <Cabinet project={project} x={.217} y={.228} base={.177} height={.194} width={.31} depth={.255}
      colors={["#25494f", "#355c63", "#679095"]} />
    <Pipe project={project} vertices={[[.065, .314, .353], [.351, .314, .353]]} diameter={.025} color="#e2a053" />
    {[.215, .27, .325].map(x => <Pipe key={x} project={project} vertices={[[x, .216, .358], [x, .274, .358]]}
      diameter={.022} color="#89aca9" />)}
    <Pipe project={project} vertices={[[.33, .363, .196], [.33, .44, .196], [.407, .484, .196], [.407, .48, -.26]]}
      flowing={flow} diameter={.065} />
    {injector && <g data-irrigation-injector>
      <Pipe project={project} vertices={[[.407, .48, .071], [.407, .48, -.083]]} color="#e9b451" diameter={.134} />
      <Pipe project={project} vertices={[[.397, .48, -.006], [.305, .54, -.006], [.19, .55, -.006], [.19, .35, -.006]]}
        color="#e9b451" diameter={.038} />
      <Cabinet project={project} x={.156} y={-.002} base={.136} height={.199} width={.15} depth={.126}
        colors={["#9b702f", "#dab46b", "#efd395"]} />
    </g>}
    <Pipe project={project} vertices={[[.407, .48, -.248], [.407, .48, -.353]]} color="#b6d0c9" diameter={.101} />
    <Pipe project={project} vertices={[[.363, .55, -.225], [.443, .55, -.225]]} color="#efac50" diameter={.052} />
    <g data-irrigation-manifold="">
      {[-.33, -.24, -.15].map(z => <Pipe key={z} project={project}
        vertices={[[.405, .48, z], [.454, .48, z]]} color="#edc881" diameter={.052} />)}
    </g>
  </g>;
}

function HygieneStation({ project }: { project: Project }) {
  const gold = ["#946334", "#cb9551", "#f5cf83"] as const;
  return <>
    <FloorShadow project={project} width={.46} depth={.46} />
    <Cabinet project={project} x={0} y={0} base={.01} height={.052} width={.9} depth={.92} />
    <Cabinet project={project} x={0} y={0} base={.062} height={.025} width={.72} depth={.73}
      colors={["#294a49", "#395a51", "#517763"]} />
    {[-.26, -.13, 0, .13, .26].map(y => <Pipe key={y} project={project} vertices={[[-.28, .09, y], [.28, .09, y]]}
      diameter={.028} color="#a1be8b" />)}
    {[-.37, .37].map(x => <g key={x}>
      <Cabinet project={project} x={x} y={-.32} base={.08} height={1.06} width={.071} depth={.075} />
      <Cabinet project={project} x={x} y={.31} base={.08} height={1.06} width={.071} depth={.075} />
      <Pipe project={project} vertices={[[x, 1.139, -.36], [x, 1.139, .355]]} diameter={.086} color="#e6b870" />
    </g>)}
    <Cabinet project={project} x={.349} y={-.22} base={.93} height={.36} width={.192} depth={.27} colors={gold} />
    <Pipe project={project} vertices={[[.35, 1.058, -.078], [.35, .97, -.078]]} color="#a6c4b4" diameter={.03} />
  </>;
}

export function RoomStationModel({ item, project, preparing, running = false, animate, injector = false, tank }: {
  item: KqWarehouseStationPlacement; project: Project; preparing: boolean; running?: boolean; animate: boolean; injector?: boolean; tank?: IrrigationTank;
}) {
  const [x, , y] = stationAnchor(item);
  const local = offsetProject(project, x, y);
  return <g data-warehouse-model={item.code}>
    {item.code === "SIM-HYGIENE-03" ? <HygieneStation project={local} />
      : <IrrigationStation project={local} preparing={preparing} running={running} animate={animate} injector={injector} tank={tank} />}
  </g>;
}

export function hasWarehouseEquipmentModel(code: string) {
  return ["SIM-WATER-01", "SIM-WATER-02", "SIM-WATER-03", "SIM-HYGIENE-03", "WAREHOUSE-INJECTOR"].includes(code) || Object.hasOwn(airRadii, code);
}

export function WarehouseEquipmentIllustration({ code, className, injector, x, y, width, height, label }: {
  code: string; className?: string; injector?: boolean;
  x?: number; y?: number; width?: number; height?: number; label?: string;
}) {
  if (!hasWarehouseEquipmentModel(code)) return null;
  const air = Object.hasOwn(airRadii, code);
  const scale = air ? 137 : code === "SIM-HYGIENE-03" ? 61 : 72;
  const iconProject: Project = (u, v, w) =>
    projectRoomPoint(u - .5, v + CAMERA_HEIGHT, w - .5, OVERVIEW, scale, 104, 156);
  return <svg x={x} y={y} width={width} height={height} viewBox="0 0 104 104"
    className={className} data-warehouse-product-artwork={code} aria-hidden={label ? undefined : true}
    role={label ? "img" : undefined} aria-label={label} focusable="false">
    {air ? <RoomAirModel item={{ id: code, code, x: 0, y: 0 }} project={iconProject} flat={false} running={false} animate={false} />
      : (code === "SIM-WATER-03" || code === "SIM-HYGIENE-03") &&
        <RoomStationModel item={{ id: code, code, x: 0, y: 0 }} project={iconProject} preparing={false} animate={false} injector={injector} />}
    {code === "SIM-WATER-01" && <HandSprayer project={offsetProject(iconProject, .5, .5)} />}
    {code === "SIM-WATER-02" && <DripKit project={offsetProject(iconProject, .5, .5)} />}
    {code === "WAREHOUSE-INJECTOR" && <Injector project={offsetProject(iconProject, .5, .5)} />}
  </svg>;
}
