import joinery from "./KqEstranJoinery.module.css";
import styles from "./KqWarehousePostHarvest.module.css";

/** Vector game renderings based on the model photos listed in the design proof. */
export function KqDryerMachineDrawing({ code, running = false, mounted = true, animate = false }: { code: string; running?: boolean; mounted?: boolean; animate?: boolean }) {
  const pilot = running ? "#f8ce62" : "#59615d";
  return <g aria-hidden="true" data-dryer-machine-drawing={code} stroke="#243832" strokeWidth=".92" strokeLinejoin="round" strokeLinecap="round">
    {mounted && <ellipse cx="1" cy="2" rx="8.5" ry="3" fill="#28483b" opacity=".27" stroke="none" />}
    {code === "KQ-DRY-FAN" && <>
      {/* Steel stand is a scene fixture, not part of the retail clip fan. */}
      {mounted && <path d="M-5 0L1-2l5 2-6 2Z M0 0v-8" fill="#7b8886" />}
      <path d="M-2-9l4 1 1 4-4 1-3-1 1-4Z" fill="#2656a2"/>
      <path d="M-2-6l3 .1m-2 2 3-.1" stroke="#7198d5" strokeWidth=".6"/>
      <circle cx="1.25" cy="-15" r="7.45" fill="#24468a"/>
      <circle cx="-.25" cy="-15" r="7.5" fill="#d5ddde" stroke="#234f9a"/>
      <path className={animate && running ? joinery.blades : undefined} d="M-.2-15c-5.7-1.6-4.9-5.7-2.2-5.6 2.4.1 3.5 2.7 2.9 5.2 4.7-3.1 6.7.4 4.9 2.4-1.5 1.8-4.5 .4-5.5-1.1 .4 5.7-3.6 6.1-4.8 3.7-1-2 1.6-4.4 4.7-4.6Z" fill="#2d61b7" stroke="none"/>
      <g fill="none" stroke="#234c89" strokeWidth=".38">
        <circle cx="-.25" cy="-15" r="5.6"/><circle cx="-.25" cy="-15" r="4.25"/>
        <path d="M-7.3-15h14m-7-7v14m-5-12 10 10m0-10-10 10"/>
      </g>
      <circle cx="-.25" cy="-15" r="1.7" fill="#f3f4e9" stroke="#335493" strokeWidth=".43"/>
    </>}
    {code === "KQ-DRY-HEAT-TUBE" && <>
      <path d="M8-4q5-2 5 1t-2 4" fill="none" stroke="#373d3c" strokeWidth=".75"/>
      <path d="M-10-4l-2 3 2 1 2-2M7-1 5 2l2 1 3-2" fill="#353d3c"/>
      <path d="M-12-9L9-5q3 2 0 5L-12-4Z" fill="#24994d"/>
      <path d="M-10-8L7-4.7" fill="none" stroke="#82cd76" strokeWidth=".9"/>
      <path d="M-11-9l2 .4v4.8l-2-.25q-3-.6-2-3.2zM7-5.4l3 .7q3 2 .3 5.3L7-.2q2-2.8 0-5.2Z" fill="#414744"/>
      <path d="M-9-3.8 7-.6" stroke="#1b7542" strokeWidth=".55"/>
    </>}
    {code === "KQ-DRY-HEAT-BLOWER" && <>
      <path d="M-4-20v-1.5q0-2 2-2h6q2 0 2 2v2" fill="none" stroke="#353c3b" strokeWidth="1.8"/>
      <path d="M-8-17l5-3 13 3-4 3Z" fill="#63c28d"/>
      <path d="M-8-17l4 3v15l-4-3Z" fill="#168463"/>
      <path d="M-4-14 9-17 9-1-4 2Z" fill="#2aa772"/>
      <path d="M-2.8-13 7.6-15.5v4.2L-2.8-9Z" fill="#d4d7cb"/>
      <circle cx="-.65" cy="-11.55" r="1.15" fill="#333b3a"/><circle cx="5.45" cy="-12.9" r="1.15" fill="#333b3a"/>
      <path d="M-2.7-8.5L7.5-11v8L-2.7-.5Z" fill="#343936"/>
      <path d="M-1-9v8m2-8.5v8m2-8.5v8m2-8.5v8M-2-6l9-2.2m-9 5 9-2.2" fill="none" stroke="#9ea7a0" strokeWidth=".54"/>
      {running && <circle cx="2.7" cy="-12.6" r=".55" fill={pilot} stroke="none"/>}
    </>}
    {code === "KQ-DRY-DEHU" && <>
      <path d="M-7-18L-2-21 8-20l1 2v14L4 2-7-1Z" fill="#e1dfd3"/>
      <path d="M-7-18L-2-21 8-20 4-17Z" fill="#c6c6ba"/>
      <path d="M-7-18Q-1-18 4-17L4 2Q-4 1-7-1Z" fill="#545b63"/>
      <path d="M4-17l4-3 1 2v14L4 2Z" fill="#abaca4"/>
      <path d="M-5.3-17.35 2.5-16.5v17" fill="none" stroke="#747e84" strokeWidth=".6"/>
      <path d="M-3.65-15.15L.5-14.65v2.55l-4.15-.45Z" fill="#2e3842"/>
      <path d="M6-17.25l1.8-.85v1.25l-1.8 .8Z" fill="#e9e7da" strokeWidth=".5"/>
      {running && <path d="M-2.8-14l2 .2" fill="none" stroke={pilot} strokeWidth=".62"/>}
    </>}
    {code === "KQ-DRY-EXTRACT" && <>
      <ellipse cx="0" cy="0" rx="6.8" ry="3.3" fill="#d0d2c8"/>
      <path d="M-8-3q-2-2-.1-5.4 .9-2.5 4-4.5v-2.8h8.2v2.8q3.7 2.4 4.2 5.1Q10-4 8-2.8 3 .3 0 .25q-4 0-8-3.25Z" fill="#efefe3"/>
      <path d="M-8-5.9q7 2.5 16-.15" fill="none" stroke="#a3a99f" strokeWidth=".72"/>
      <path d="M-4-12.6q4 1.05 8 0" fill="none" stroke="#a6aca2" strokeWidth=".57"/>
      <ellipse cx="0" cy="-15.8" rx="4.15" ry="1.8" fill="#dce0d4"/>
      <ellipse cx="0" cy="-15.8" rx="2.95" ry="1.02" fill="#666f66" strokeWidth=".55"/>
      <path d="M-3.1-10.1q2.9 .3 6.5-.55v4q-3.6 .8-6.5 .6Z" fill="#3f4643" strokeWidth=".55"/>
      <circle cx="-1.5" cy="-8.35" r=".69" fill="#e2bb4c" strokeWidth=".4"/>
      <circle cx="1.8" cy="-8.6" r=".66" fill="#a3a89d" strokeWidth=".4"/>
    </>}
  </g>;
}

export function KqDryerMachineThumbnail({ code }: { code: string }) {
  return <svg viewBox="-16 -25 32 31" className={styles.dryerMachineThumb} aria-hidden="true">
    <KqDryerMachineDrawing code={code} mounted={false} />
  </svg>;
}
