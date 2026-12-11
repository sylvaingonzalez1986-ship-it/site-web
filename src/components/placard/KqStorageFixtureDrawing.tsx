import { KQ_STORAGE_FIXTURE_VISUAL, getKqStorageFixtureVisual } from "@/lib/kq-storage-fixture-visual";

const METRE_UP = 14;
const INK = "#263d36";

export function KqStorageFixtureDrawing({ code, column, row, point }: {
  code: string; column: number; row: number;
  point: (column: number, row: number) => { x: number; y: number };
}) {
  const visual = getKqStorageFixtureVisual(code);
  if (!visual) return null;
  const at = (x: number, z: number, h = 0) => {
    const p = point(column + x, row + z);
    return { x: p.x, y: p.y - h * METRE_UP };
  };
  const path = (x: number, z: number, h: number) => {
    const p = at(x, z, h);
    return `${p.x},${p.y}`;
  };
  function cylinder(x: number, z: number, bottom: number, tall: number, diameter: number, drum = false) {
    const base = at(x,z,bottom), top = at(x,z,bottom+tall);
    const rx = diameter * 8, ry = diameter * 3.8, ty = top.y-base.y;
    const foot = rx*.76, shoulder = ty + tall*METRE_UP*.27;
    const drumBody = `M${-rx} ${ty}L${-rx*.96} ${shoulder}L${-foot} 0a${foot} ${ry*.75} 0 0 0 ${2*foot} 0L${rx*.96} ${shoulder}L${rx} ${ty}Z`;
    return <g transform={`translate(${base.x},${base.y})`} stroke={INK} strokeWidth={drum ? .53 : .32}
      data-storage-vessel={drum ? "drum" : "jar"} data-base-m={bottom} data-height-m={tall}>
      <ellipse cx="0" cy=".2" rx={rx * 1.08} ry={ry} fill="#41574a" opacity=".35" stroke="none" />
      <path d={drum ? drumBody : `M${-rx} ${ty}v${tall*METRE_UP}a${rx} ${ry} 0 0 0 ${2*rx} 0v${-tall*METRE_UP}Z`}
        fill={drum ? "#dddccc" : "#c3d6c6"} />
      <path d={`M${-rx*.52} ${top.y-base.y+ry}v${tall*METRE_UP*.62}`} stroke="#fff9df" opacity=".85" strokeWidth={drum ? 1 : .52} />
      {drum && <>
        <path d={`M${-rx} ${ty}v.8q${rx} ${ry*1.8} ${2*rx} 0v-.8Z`} fill="#2c5e87" />
        <path d={`M${-rx*.74} ${shoulder}q.2 1.15 .85 1.13h.65q.6-.15 .67-1.08m${rx*.72} 0q.15 1.13 .8 .97h.62q.55-.16 .60-1.03`}
          fill="none" stroke="#212e2e" strokeWidth=".63" strokeLinecap="round" />
        <path d={`M${-foot} -.25q${foot} ${ry*1.3} ${2*foot} 0`} fill="none" stroke="#8a9385" strokeWidth=".45" />
      </>}
      <ellipse cx="0" cy={top.y-base.y} rx={rx * 1.03} ry={ry} fill={drum ? "#4379a2" : "#bc7549"} />
    </g>;
  }
  if (visual.kind === "drums") return <g aria-hidden="true" data-storage-furniture="drums">
    {[...visual.centres].sort((a, b) => at(a[0], a[1]).y - at(b[0], b[1]).y).map(([x, z]) =>
      <g key={`${x}:${z}`}>{cylinder(x, z, 0, visual.height, visual.diameter, true)}</g>)}
  </g>;

  const w = visual.width / 2, d = visual.depth / 2;
  const corners = [[-w,-d], [w,-d], [w,d], [-w,d]] as const;
  const deck = (h: number) => corners.map(([x,z]) => path(x,z,h)).join(" ");
  const { jar } = KQ_STORAGE_FIXTURE_VISUAL;
  return <g aria-hidden="true" data-storage-furniture="shelf">
    <polygon points={deck(0)} fill="#405846" opacity=".25" />
    {corners.slice(0,2).map(([x,z]) => <polyline key={x} points={`${path(x,z,0)} ${path(x,z,visual.height)}`} stroke="#273c37" strokeWidth="1.25" />)}
    {visual.levels.map(h => <g key={h} data-storage-shelf-level={h}>
      <polygon points={deck(h)} fill="#8f9b87" stroke={INK} strokeWidth=".65" />
      <polyline points={`${path(-w,d,h)} ${path(w,d,h)}`} stroke={INK} strokeWidth="1.1" />
      {Array.from({ length: visual.jarsPerLevel }, (_, i) => <g key={i}>
        {cylinder(-w + (i+.5)*visual.width/visual.jarsPerLevel, 0, h, jar.height, jar.diameter)}
      </g>)}
    </g>)}
    {corners.slice(2).map(([x,z]) => <polyline key={x} points={`${path(x,z,0)} ${path(x,z,visual.height)}`} stroke="#273c37" strokeWidth="1.25" />)}
    <polygon points={deck(visual.height)} fill="#56695e" stroke={INK} strokeWidth=".65" fillOpacity=".85" />
  </g>;
}
