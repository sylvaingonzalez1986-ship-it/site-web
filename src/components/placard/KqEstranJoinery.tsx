import { memo, useId } from "react";
import { useKqSceneMotion } from "./useKqSceneMotion";
import styles from "./KqEstranJoinery.module.css";

type Projection = (x: number, y: number) => { x: number; y: number };
type Hall = { kind: "lab" | "storage" | "drying"; point: Projection; columns: number; rows: number; lift: number };
const wood = "#754831";
const seam = "#193735";
const head = "#ffd192";

/** A Breton casement. Same line work appears behind the till. */
export function KqEstuaryWindow() {
  const pattern = useId();
  return <g>
    <defs>
      <linearGradient id={pattern} x2="0" y2="1">
        <stop stopColor="#92d7d4" /><stop offset=".64" stopColor="#ffedbb" /><stop offset="1" stopColor="#efb46f" />
      </linearGradient>
    </defs>
    <path d="M0 0H280V139H0Z" fill={`url(#${pattern})`} stroke={seam} strokeWidth="18"/>
    <circle cx="181" cy="49" r="28" fill="#ffffda"/>
    <path d="M0 46Q22 26 45 38Q75 40 95 52H0 M214 36Q251 13 280 25V37" fill="#f3f5d6" />
    <path d="M0 67L36 58L78 78L121 61L166 84L246 61L280 65V125H0Z" fill="#649a87" />
    <path d="M0 85H280V139H0Z" fill="#4a9791"/>
    <path d="M106 113h53l13-10h34m-49 14h47l29-21h32M3 97h34M185 92h25M85 130h45" fill="none" stroke="#f8efbb" strokeWidth="4"/>
    <path d="M0 91L24 72L55 70L69 81L83 79L111 108H0 M223 139L246 109L280 97V139" fill="#275653" />
    <path d="M39 79L45 22H60L65 79Z" fill="#fff2bd" stroke={seam} strokeWidth="3" />
    <path d="M43 40H61L63 55H41Z" fill="#b44b2c"/>
    <path d="M39 22L52 9L65 22V31H39Z" fill={seam}/><path d="M47 22h11v6H47z" fill="#ffcc5f"/>
    <path d="M104 23l10 5 10-7m8 17l8 3 6-5" fill="none" stroke={seam} strokeWidth="3"/>
    <path d="M0 0H280V139H0V0M93 0V139M187 0V139M0 56H280" fill="none" stroke={wood} strokeWidth="9" />
    <path d="M6 4H274M98 4V135M192 4V135M5 61H275" fill="none" stroke={head} strokeWidth="3" />
    <path d="M-15 139H294V154H-15Z" fill="#a96c3e" stroke={seam} strokeWidth="4"/>
  </g>;
}

/** All planes use the game's projection. Never project a hit target a second time. */
export const KqEstranJoinery = memo(function KqEstranJoinery({kind, point, columns, rows, lift}: Hall) {
  const uid = useId();
  const {ref, motionEnabled} = useKqSceneMotion<SVGGElement>();
  const o = point(0,0), x = point(columns,0), y = point(0,rows), bottom = point(columns,rows);
  const a = x.x-o.x, b = x.y-o.y, c = y.x-o.x, d = y.y-o.y;
  const wall = (dx:number, dy:number) => `matrix(${dx / 1000},${dy / 1000},0,${lift/500},${o.x},${o.y-lift})`;
  const timber = kind === "storage";
  const wallTone = timber ? "#b98456" : kind === "lab" ? "#d5d8bb" : "#7eb2af";
  const floor = timber ? "#d8ad76" : kind === "lab" ? "#e4d7b4" : "#c2cfbf";
  const field = `${o.x},${o.y} ${x.x},${x.y} ${bottom.x},${bottom.y} ${y.x},${y.y}`;
  const step = lift/16;
  const boards = `url(#${uid}planks)`;
  return <g ref={ref} data-kq-hall={kind} aria-hidden="true" pointerEvents="none">
    <defs>
      <linearGradient id={uid+"light"} x2=".82" y2=".9">
        <stop stopColor="#1f4542" stopOpacity=".56"/><stop offset=".6" stopColor="#fff8d8" stopOpacity=".12"/><stop offset="1" stopColor="#ffd697" stopOpacity=".35"/>
      </linearGradient>
      <pattern id={uid+"planks"} width="176" height="96" patternUnits="userSpaceOnUse">
        <path d="M0 0H176M0 48H176M0 0V48M89 48V96" fill="none" stroke={seam} strokeOpacity=".33" strokeWidth="4" />
        <path d="M4 5H172M4 53H172" stroke="#fff1cb" strokeOpacity=".46" strokeWidth="3" />
        <path d="M8 32q26-8 43-2t79-6M35 77q13-6 28 1m53 7 28-2" stroke={wood} strokeOpacity=".19" strokeWidth="2" fill="none"/>
      </pattern>
      <pattern id={uid+"deck"} width="1" height="1" patternUnits="userSpaceOnUse" patternTransform={`matrix(${a/columns} ${b/columns} ${c/rows} ${d/rows} ${o.x} ${o.y})`}>
        <rect width="1" height="1" fill={floor}/>
        <path d={timber ? "M0 .33H1M0 .66H1M0 0H1V1H0Z" : "M0 0H1V1H0ZM.5 0V1M0 .5H1"} fill="none" stroke="#4d4b37" strokeWidth=".018" strokeOpacity=".52"/>
        <path d="M.03 .97V.03H.96M.1 .84H.28M.41 .22H.62" fill="none" stroke="#fffce1" strokeOpacity=".58" strokeWidth=".025"/>
      </pattern>
      <g id={uid+"wall"}>
        <rect width="1000" height="500" fill={wallTone} stroke={seam} strokeWidth="24"/>
        <rect y="336" width="1000" height="164" fill={kind==="drying"?"#30576a":"#155a51"}/>
        <rect width="1000" height="500" fill={boards}/>
        <path d="M0 323H1000M0 481H1000M0 20H1000" stroke={seam} strokeWidth="36"/>
        <path d="M0 319H1000M0 472H1000M0 14H1000" stroke="#487064" strokeWidth="20"/>
        <path d="M0 305H1000M0 461H1000M0 3H1000" stroke="#ecd29b" strokeWidth="6"/>
        {[12,488,990].map(x=><g key={x} transform={`translate(${x})`}>
          <path d="M0 0V500M0 115L84 26M0 115L-84 26" stroke={seam} strokeWidth="29" fill="none"/>
          <path d="M-5 0V500M-5 115L79 26M-5 115L-89 26" stroke="#3b756b" strokeWidth="17" fill="none"/>
          <path d="M-12 0V500" stroke="#92b8a4" strokeWidth="4"/>
          <path d="M-16 420H16V494H-16Z" fill="#283f42"/><circle cy="439" r="5" fill="#ffce74"/>
        </g>)}
      </g>
    </defs>
    <polygon points={field} transform={`translate(0 ${step*2.7})`} fill="#082d30" opacity=".3"/>
    <polygon points={field} transform={`translate(0 ${step*1.65})`} fill="#143734" stroke={seam} strokeWidth={step*.84}/>
    <polygon points={field} transform={`translate(0 ${step*.6})`} fill="#b67a46" stroke={wood} strokeWidth={step*.75}/>
    <polygon points={field} fill={`url(#${uid}deck)`} stroke={seam} strokeWidth={step*.62}/>
    <polygon points={field} fill={`url(#${uid}light)`}/>
    <g transform={wall(c,d)}>
      <use href={"#"+uid+"wall"}/>
      <path d="M0 0H1000V500H0" fill="#233937" opacity=".18"/>
      <path d="M639 496V111Q752 43 864 111V496Z" fill="#165750" stroke={seam} strokeWidth="20"/>
      <path d="M660 490V127Q753 76 842 127V490M667 347H841M667 456H841M690 448L815 359" stroke="#338779" strokeWidth="13" fill="none"/>
      <circle cx="749" cy="210" r="62" fill="#efd086" stroke={seam} strokeWidth="11"/>
      <circle cx="749" cy="210" r="45" fill="#7dc4be" stroke={wood} strokeWidth="8"/>
      <path d="M719 220L760 182M741 233L779 198" stroke="#fffae4" strokeWidth="11"/>
      <circle cx="676" cy="310" r="15" fill="#ffd880" stroke={seam} strokeWidth="6"/>
      <path d="M83 250H437L419 270H89Z" fill="#bd7a3d" stroke={seam} strokeWidth="7" />
      {[116,180,244,308,372].map((x,i)=><g key={x} transform={`translate(${x} 242)`}>
        <rect x="-24" y={-75-i%3*12} width="46" height={75+i%3*12} fill={i%2?"#d4b67f":"#b77a40"} stroke={wood} strokeWidth="6"/>
        <path d="M-13-38H12V-18H-13Z" fill="#fff2c2"/>
      </g>)}
    </g>
    <g transform={wall(a,b)}>
      <use href={"#"+uid+"wall"}/>
      <g transform="translate(560 89) scale(1.35)"><KqEstuaryWindow/></g>
      <path d="M93 25V116H377V23" fill="none" stroke={seam} strokeWidth="8"/>
      <path d="M65 85H405L427 136H43Z" fill="#184b4a" stroke={seam} strokeWidth="9"/>
      <path d="M58 141H413" stroke="#ffce6b" strokeWidth="17"/><path d="M75 143H394" stroke="#fffdda" strokeWidth="8"/>
      <path d="M55 155H421L490 470H0Z" fill="#fff2ac" opacity=".23"/>
      <g transform="translate(234 243)" fill={seam}><circle cy="-29" r="13"/><circle cx="-29" r="12"/><circle cx="29" r="12"/><path d="M0 1L41 58L12 49L0 69L-12 49L-41 58Z"/></g>
    </g>
    <g transform={`matrix(${a/1000} ${b/1000} ${c/1000} ${d/1000} ${o.x} ${o.y})`} className={motionEnabled?styles.sun:undefined} opacity=".32">
      {[0,1,2].map(n=><path key={n} d={`M${580+n*123} 5h110l-118 423h-110Z`} fill="#fff6b8"/>)}
    </g>
  </g>;
});
