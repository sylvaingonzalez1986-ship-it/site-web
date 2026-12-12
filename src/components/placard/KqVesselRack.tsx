import { useId } from "react";
import type { KqStorageCell } from "@/lib/kq-storage-cell-view";

/** Read-only occupancy of the selected cell. Each seal = one occupied slot.
 * Contents aren't weighed here; authoritative mass and lot identity follow. */
export function KqVesselRack({cell}: {cell:KqStorageCell}) {
  const id = useId();
  const drum = cell.code === "CURTEC-60L";
  const across = Math.min(drum?4:12,cell.slots);
  const height = 28*Math.ceil(cell.slots/across)+3;
  const slots = cell.slots;
  return <figure data-rack-occupancy={cell.occupied} style={{margin:0}}>
    <svg aria-hidden="true" viewBox={`0 0 ${across*22+4} ${height}`} style={{display:"block",width:"100%",maxHeight:drum?64:112}}>
      <defs>
        <linearGradient id={id+"glass"}>
          <stop stopColor="#648884"/><stop offset=".25" stopColor="#fff7d9"/><stop offset=".63" stopColor="#afcbc2"/><stop offset="1" stopColor="#688b84"/>
        </linearGradient>
        {[false,true].map(full=><g key={String(full)} id={id+String(full)} stroke="#182f30" strokeWidth="1">
          <path d="M1 22H21V25H1Z" fill="#af7344"/>
          <path d={drum?"M4 5H18L17 22H5Z":"M5 5Q2 7 3 10V20L5 22H17L19 20V10Q20 7 17 5Z"} fill={`url(#${id}glass)`}/>
          {full && !drum && <path d="M4 19V12Q6 8 9 12Q11 6 13 12Q17 9 18 13V19Z" fill="#607f39" stroke="none"/>}
          <path d="M4 5V2H18V5Z" fill={drum?"#306294":"#b27344"}/>
          <path d="M6 9V17" stroke="#fff9dc" strokeWidth="1.5"/>
          {full && <path d="M13 1V11L15 9L17 11V1Z" fill="#efb741" strokeWidth=".65"/>}
        </g>)}
      </defs>
      {Array.from({length:slots},(_,i)=><use key={i} href={"#"+id+String(i<cell.occupied)} x={2+i%across*22} y={2+28*Math.floor(i/across)}/>)}
    </svg>
    <figcaption style={{textAlign:"center",fontSize:".8rem"}}>{cell.occupied} / {slots} {drum?"fûts":"bocaux"} occupés · scellé doré</figcaption>
  </figure>;
}
