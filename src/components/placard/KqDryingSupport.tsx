import type { KqDryingMethod } from "@/lib/kq-drying-method";

/** No lot is assigned to a specific map cell. Only show produce on its own
 * confirmed drying lot, never on a test or a room-wide forecast. */
export function KqDryingSupport({method,tall=false,loaded=false}: {method: KqDryingMethod; tall?: boolean; loaded?: boolean}) {
  const net = method === "net-dry-trim";
  const tiers = tall ? 6 : 4;
  return <g aria-hidden="true" data-air-support={method} stroke="#152f36" strokeWidth=".65" strokeLinejoin="round">
    <ellipse cx="1" cy=".9" rx="8.5" ry="3" fill="#192b3a" stroke="none" opacity=".24"/>
    {net ? <>
      <path d="M-6.2-18L0-24L6.2-18M0-24v-1" fill="none"/>
      <path d="M-6-18Q0-13 6-18V-2Q0 3-6-2Z" fill="#658783" fillOpacity=".42"/>
      {[-5,-2,2,5].map(x=><path key={x} d={`M${x}-18V-1`} strokeWidth=".36" opacity=".8"/>)}
    </> : <>
      <path d={`M-7 0V${-4*tiers}M4 2V${2-4*tiers}M7-2V${-2-4*tiers}M-4-4V${-4-4*tiers}`} strokeWidth="1.2"/>
      <path d="M-7-2L4-12M-7-14L4 0" fill="none" stroke="#3b6462"/>
    </>}
    {Array.from({length:tiers},(_,i)=><g key={i} transform={`translate(0 ${-4*i-2})`}>
      {net ? <ellipse rx="6.25" ry="2.65" fill="#356661" stroke="#152f36"/> :
        <path d="M-7 0L-4-4L7-2L4 2Z" fill="#f3d288"/>}
      <path d={net?"M-5-1Q1-3 5-1":"M-5-.3L4 1M-4-2L5-.4"} fill="none" stroke={net?"#94b6ae":"#8a693b"} strokeWidth=".48"/>
      {loaded && <path d="M-4 0Q-5-2-3-3L-2-2Q0-5 1-3L2-1Q4-4 5-2L4 0Z" fill="#a2af52" stroke="#30471e"/>}
    </g>)}
  </g>;
}
