import type { KqStaffPanelId } from "./KqStaffCarousel";
import { KqHempSprig } from "./KqEmblem";
import styles from "./KqEstranOfficeArt.module.css";

/** Small enamel pieces cut to the same die; no fetched icons or per-item images. */
const ink = "#122f2c", paper = "#fff4d8", brass = "#edb641", teal = "#469b87";
const stamps = {
  overview: <><path fill={paper} d="M8 3h16v23H6V5z"/><path fill={teal} d="M10 15h3v7h-3zm5-4h3v11h-3zm5-4h2v15h-2z"/><path d="M4 26h21v3H5z" fill="#bf7352"/></>,
  team: <><circle cx="16" cy="16" r="13" fill={teal}/><circle cx="16" cy="16" r="10" fill={paper}/><path d="M16 9v7l6 3M5 6l4-3M23 3l4 3" fill="none" strokeWidth="2.3"/></>,
  planning: <><path fill={paper} d="M3 7l26-1v22H4z"/><path d="M3 6h26v7H3z" fill="#de7e49"/><path strokeWidth="2" d="M10 3v6m12-6v6M8 17h3m3 0h3m3 0h3M8 22h3m3 0h3m3 0h3"/></>,
  production: <><path fill={paper} d="M3 13l13-9 13 9v14H3z"/><path fill={teal} d="M2 14l14-12 14 12-3 2-11-9-11 9z"/><path d="M10 27V16h12v11m-12-9 11 8m0-8-11 8" fill={brass}/></>,
  candidates: <><path d="M3 28q0-12 10-12t10 12z" fill={teal}/><circle cx="13" cy="10" r="6" fill={paper}/><path fill={brass} d="M23 11h4v5h4v4h-4v5h-4v-5h-5v-4h5z"/></>,
  payroll: <><path fill={paper} d="M2 9h28v18H2z"/><path fill="#dc9562" d="M2 9l14 11L30 9z"/><circle cx="16" cy="19" r="5" fill={brass}/><g transform="translate(11.9 14.8) scale(.23)"><KqHempSprig fill={teal}/></g></>,
  bank: <><path fill={paper} d="M5 12h22v14H5z"/><path fill={teal} d="M3 11l13-9 13 9v2H3zM2 25h28v4H2z"/><path d="M10 13v12m12-12v12"/><circle cx="16" cy="16" r="7" fill={brass}/><g transform="translate(10 9) scale(.33)"><KqHempSprig fill={paper}/></g></>,
  signal: <><path d="M7 16h6L26 6v20l-13-6H7z" fill={brass}/><path d="M6 13h8v9H6z" fill={teal}/><path fill={paper} d="M8 22h5l2 7h-5z"/><path d="M28 12q4 4 0 8" fill="none"/></>,
  story: <><path d="M3 5h25v18H14l-8 6v-6H3z" fill={paper}/><path d="M8 11h15M8 16h11"/></>,
  sponsors: <><path fill={paper} d="M4 5h20v22H4z"/><path d="M8 10h12M8 14h10m-9 6h5"/><path fill={teal} d="M16 25l2-7L27 8l4 4-10 10z"/></>,
};
export function KqDeskStamp({ kind, size = 27 }: { kind: KqStaffPanelId | "bank" | "story" | "signal" | "sponsors"; size?: number }) {
  return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 32 32" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">{stamps[kind]}</svg>;
}

/** An imaginary postcard of the port, not a chart, a simulated day or an achievement. */
export function KqHarbourPrint({ className }: { className?: string }) {
  return <svg viewBox="0 0 360 128" preserveAspectRatio="xMaxYMid meet" className={className} aria-hidden="true" focusable="false">
    <circle cx="225" cy="57" r="47" fill="#ffd47a"/>
    <path d="M124 38q6-8 21-4 5-15 23-10 9-6 21 3 19-1 22 11zm135 8q9-13 25-8 11-16 29-8 5-2 8 5 17 2 21 11z" fill={paper}/>
    <path d="M12 86q30-34 75-23 27-27 79-2l75 22 71-9 48-18v50H12z" fill="#7abaa0"/>
    <path d="M0 94q33-30 70-12l46-22q18-8 44 14l46 14 92-10 62 7v43H0z" fill="#437678"/>
    <path d="M0 89l360-2v41H0z" fill="#36878b"/>
    <path fill="#ffdf92" d="M197 87h58l-22 4 11 2-24 2 17 3-29 1 11-4-10-2 11-3z"/>
    <g stroke={ink} strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
      <g transform="translate(165 69)" className={styles.boat}>
        <path d="M-14 19h31l-6 6h-20z" fill="#c56c3b"/><path d="M2 18V-8L-11 15zM5 0l9 15h-9z" fill={paper}/>
      </g>
      <path d="M0 117l27-12 14-13 29 1 15-10 45 14 12 13-38 7-52-3zM219 109l13-9 15-1 10-14 24 2 20-9 20 8 39-12v38z" fill="#345865"/>
      <path d="M22 100l34-14 11-8 38 3 21 13-17 2-28-4-17 5zM237 98l15-12 25-7 12-5 24 4 47-8v22l-21 2-13-4-51-1z" fill="#83a663"/>
      {[{x:60,y:64,c:paper},{x:89,y:69,c:"#ffd993"},{x:307,y:60,c:paper},{x:339,y:63,c:"#ffc67a"}].map(({x,y,c})=>
        <g transform={`translate(${x} ${y})`} key={x}>
          <path fill={c} d="M-14 4l10-12h14l10 12v15h-34z"/>
          <path fill="#28445a" d="M-5-8h17L22 4H5z"/><path d="M-10 19V9h5v10M11 9h4v5h-4zM-6 2h2" fill={teal}/>
        </g>)}
      <path d="M260 86l6-52h16l6 52z" fill={paper}/><path d="M267 35h8l6 51h7l-6-52z" stroke="none" fill="#cfad78"/>
      <path d="M264 48h20l2 13h-24zM262 35h24v4h-24zM262 22l12-10 12 10z" fill="#cf5833"/>
      <path d="M265 22h18v13h-18z" fill="#ffb83c"/><path d="M274 12V6m-4 17v11m8-11v11m-7 52V72h6v14" fill="#28445a"/>
      <path d="M274 6l12 2-12 3z" fill={paper}/>
      <path className={styles.gulls} d="M186 46q6-4 10 2 4-7 12-5m-2-10q4-3 8 1 2-5 7-4M108 45q5-4 9 2 3-6 8-4" fill="none"/>
      <path d="M35 108l26-2 13-5 22 9 13-4m146-3 13-8 19 1 6-4 19 6 22 2 5-5 21 8" fill="none" stroke="#81a3a1"/>
    </g>
    <path d="M143 95h51m-41 4h23m16 6h22m-82 10h63m-14-4h14m-66 9h48m39-1h43m-33-6h69m-8 6h22" stroke="#bce0c7" strokeWidth="2" strokeLinecap="round"/>
    <path d="M0 124q24-6 56-3t80 7h224v-12l-60 2-29 7-23-4-30 5-71-3-48-4-55-3-44 3z" fill="#1e5b61"/>
  </svg>;
}
