import { KqHempSprig } from "./KqEmblem";

const ink = "#122f2c";
export type KqHempPrintKind = "culture-desk" | "school-library" | "staff-production";
export function KqHempPrint({ kind }: { kind: KqHempPrintKind }) {
  const desks = {
    "culture-desk": { page:"#f8efd3", wall:"#477a67", line:"#86a18b" },
    "school-library": { page:"#f5e7bc", wall:"#35586b", line:"#638998" },
    "staff-production": { page:"#e2b87a", wall:"#794f39", line:"#aa7150" },
  }[kind];
  return <svg viewBox="0 0 360 152" role="presentation" focusable="false" width="360" height="152" data-kq-hemp-print={kind}>
    <rect width="360" height="152" fill={desks.wall}/>
    <path d="M0 108h360v44H0Z" fill="#946744" stroke={ink} strokeWidth="2"/>
    {[119,133,147].map(y=><path key={y} d={`M0 ${y}Q112 ${y-3} 210 ${y+1}T360 ${y-1}`} stroke="#d3a571" opacity=".6" fill="none"/>)}
    <path d="M7 16h346m-346 5h346M6 97h348" stroke={desks.line} fill="none"/>
    <g stroke={ink} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      {kind==="culture-desk" ? <>
        <path d="M48 22h159l21 8v101l-18 8H39V28Z" fill="#543c31"/>
        <path d="M49 24h159l14 7-6 101H47l-5-70Z" fill={desks.page}/>
        <path d="M58 103h147m-147 7h147m-147 7h120M94 41v52m46-52v52m46-52v52" stroke="#c7ad7d"/>
        {[0,1,2].map((i)=><g key={i} transform={`translate(${57+i*50} ${66-i*8}) scale(${.64+i*.2})`}><KqHempSprig /></g>)}
        <path d="M254 88h61l-7 33h-45z" fill="#af6949"/><path d="M250 85h69v8h-69z" fill="#e0a271"/>
        <g transform="translate(250 27) scale(1.9)"><KqHempSprig /></g>
        <path d="M275 41q5 6 8 15m5-20-5 17" stroke="#eecc70" fill="none"/>
      </> : kind==="school-library" ? <>
        <path d="M104 137V22q44 0 76 9 32-9 76-9v115q-46-4-76 6-30-10-76-6Z" fill="#a96c42"/>
        <path d="M109 19q39-8 71 8 32-16 71-8v107q-39-5-71 9-32-14-71-9Z" fill={desks.page}/>
        <path d="M180 28v107M190 46l44-6m-44 18 44-6m-44 18 34-4m-34 19 44-6m-44 18 29-3" stroke="#846a4f" fill="none"/>
        <g transform="translate(112 41) scale(1.78)"><KqHempSprig /></g>
        <path d="M41 112 27 31h38l14 81Zm222 4 25-74h37l-22 74Z" fill="#746f56"/>
        <path d="M29 36 42 110m4-74 13 74m237-66-22 71m35-71-22 71" stroke="#e8bf77"/>
      </> : <>
        <path d="M63 16v9m50-9v9m50-9v9m-105 0h110" stroke="#e9c28e" fill="none"/>
        {[0,1,2].map(i=><g key={i} transform={`translate(${55+50*i} 24)`}>
          <path d="M9 0v12Q-2 17 2 28l7 12 9-12q4-11-9-16" fill="#90aa6b"/>
          <path d="M9 12v23m-6-15 6 7 6-7" fill="none" stroke="#edcd7c"/>
        </g>)}
        <path d="M71 120V79l79-6 70 17v39l-78 13Z" fill="#cf9b61"/>
        <path d="M71 79l72 15 77-4m-77 4v48m-64-51v40m132-35v32" fill="none" stroke="#735236"/>
        <path d="M155 103h41v25h-41Z" fill={desks.page}/>
        <g transform="translate(168 104) scale(.57)"><KqHempSprig /></g>
        <ellipse cx="273" cy="114" rx="33" ry="15" fill="#e6c594"/><path d="M240 114V98q33-18 66 0v16m-66-15q34 15 66 0m-65 6q34 15 65 0m-65 6q34 15 65 0" fill="#c6a277"/>
        <ellipse cx="273" cy="97" rx="13" ry="5" fill="#725746"/>
        <path d="M302 116q22 0 21 9t-26 8l-24 5" stroke="#efcb9d" strokeWidth="3" fill="none"/>
      </>}
    </g>
    <path d="M7 7h346v138H7z" fill="none" stroke="#fff4d8" opacity=".38"/>
  </svg>;
}
