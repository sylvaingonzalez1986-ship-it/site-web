/** Marques gravées du Quartier. Dimensions en unités d'une matrice de 36. */
/** One engraved hemp silhouette, shared at stamp scale. No raster dependency. */
export function KqHempSprig({ fill = "#8eb881" }: { fill?: string }) {
  return <g fill={fill} strokeWidth="1.15">
    <path d="M18 28v6m0-7L16 22l-2 2-1-3-3 1-1-3-3 1-3-4 5 1 1-2 3 2 1-2 3 4-2-5-3-2 1-1-3-3 1-1-3-4 5 3 1-1 2 4 1-1 1 5 1 5-1-7-1-3 1-2-1-3 2-4 2 4-1 3 1 2-1 3-1 7 1-5 1-5 1 1 2-4 1 1 5-3-3 4 1 1-3 3 1 1-3 2-2 5 3-4 1 2 3-2 1 2 5-1-3 4-3-1-1 3-3-1-1 3-2-2Z"/>
    <path fill="none" d="M18 27V7m0 20L11 9m7 18 7-18m-7 18L6 18m12 9 12-9"/>
  </g>;
}

const engravings = {
  menu: <><circle cx="18" cy="18" r="13.8" fill="#07594f" stroke="#f8efd3" /><path d="M18 1v6m0 22v6M1 18h6m22 0h6M9 9l2 2m14 14 2 2m0-18-2 2M11 25l-2 2" stroke="#f8efd3" /><path d="m25 7-5 14-9 7 4-13Z" fill="#e59257" stroke="#fff4d8" /><path d="m25 7-5 14-5-6Z" fill="#fff4d8" stroke="#fff4d8" /><circle cx="17.5" cy="18" r="2" fill="#125349"/></>,
  hub: <><path d="M3 29q4-3 8 0t8 0 8 0l6-1m-28 4 5 1m11 0 6-1M2 14l9-4m14 0 9 4" /><path d="M11 27l3-14h8l3 15" fill="#fff2cd"/><path d="M13 18h10l1 5H12ZM12 8l6-5 6 5Z" fill="#d2763f"/><path d="M12 14h12M15 8v5h6V8Z" fill="#f3ce6b"/></>,
  game: <><g transform="translate(2 -1) scale(.9)"><KqHempSprig /></g><path d="M4 28h28l-3 5H8z" fill="#cc8257"/><path d="M9 29h18" stroke="#fff4d8"/></>,
  livingBed: <>
    <path d="M3 19 8 15h25l-4 4Z" fill="#be8754"/><path d="M3 19h26v12H3Z" fill="#ae7047"/><path d="M7 21h18v7H7Z" fill="#543c34"/>
    <path d="M29 19l4-4v12l-4 4Z" fill="#806349"/><path d="M8 16h19" stroke="#f3bf6b"/>
    <g transform="translate(4 -4) scale(.65)"><KqHempSprig /></g>
    <path d="M16 20v4l-3 3m3-4 4 2 1 2m-5-3v4" stroke="#f8d297" strokeWidth="1.1"/>
    <path d="M8 25q1-2 2-1l1 1" stroke="#e98d74" strokeWidth="1.25"/>
  </>,
  rootCare: <>
    <path d="M4 20h28v12H4Z" fill="#8b644d"/><path d="M4 20q4-3 7-1t7 0 7 0 7 0" stroke="#e8ad66"/>
    <g transform="translate(3 -5) scale(.75)"><KqHempSprig /></g>
    <path d="M16 20v6l-4 4m4-6 7 2 2 4m-9-5v5" stroke="#ffe0a2" strokeWidth="1.2"/>
    <path d="M28 10c-1.6 3.2-5.3 5.2-5.3 8a4.9 4.9 0 0 0 9.8 0c0-2.8-3.5-4.8-4.5-8Z" fill="#91c5bc"/>
    <path d="M26 17q-2 3 .3 4" stroke="#fff4d8" strokeWidth="1.15"/>
  </>,
  harvests: <><path d="M6 17 16 6m14 11L20 6" /><path d="M6 17Q5 10 12 13q1-10 7-3 7-3 7 4 6-1 4 5" fill="#93b670" /><path d="M3 17h30l-5 14H8ZM6 23h24m-19-6 2 14m11-14-2 14" fill="#e1a669"/><path d="M3 17h30v4H3z" fill="#ffeac5"/></>,
  workshop: <><path d="M5 29V14l13-8 13 8v15Z" fill="#eccea1"/><path d="M2 15 18 3l16 12-3 2-13-9-13 9Z" fill="#59818b"/><path d="M10 29V17h16v12Zm0-12 16 12m0-12L10 29" fill="#c47b4e"/><path d="M16 13h4M3 30h30"/></>,
  market: <><path d="M6 14h24v16H6z" fill="#f8e9be"/><path d="M3 14 7 5h22l4 9q0 7-7.5 2-4 5-7.5 0-5 5-7.5 0Q3 21 3 14Z" fill="#df8959"/><path d="m13 6-2 8m7-8v8m5-8 2 8" stroke="#fff5ce" strokeWidth="3.6"/><path d="M5 24h15v6H5zm17 6v-9h5v9M3 31h30" fill="#80b7a3"/></>,
  treasury: <><path d="M3 12 18 4l15 8v3H3Z" fill="#709e9e"/><path d="M5 27h26v4H5zm3-12v12m4 0V15m4 0v12m4 0V15m4 0v12m4 0V15" fill="#dfab7f"/><circle cx="18" cy="10" r="2" fill="#fff4d8"/></>,
  staff: <><circle cx="12" cy="11" r="6" fill="#efb884"/><circle cx="25" cy="14" r="5" fill="#bd835a"/><path d="M18 30q-1-10 7-10t8 10Z" fill="#86af8a"/><path d="M2 30q0-12 10-12t10 12Z" fill="#68adae"/><path d="m8 19 4 5 4-5M4 10Q11 3 20 9" /></>,
  social: <><path d="M12 13h20v14h-3l1 5-9-5h-9Z" fill="#92c5bb"/><path d="M3 5h21v15H14l-7 5 1-5H3Z" fill="#fff2ce"/><path d="m9 12 1 .1m3-.1 1 .1m3-.1 1 .1" strokeWidth="3"/></>,
  missions: <><path d="M10 4v27m-6 1q7-4 14 0"/><path d="M10 6q4-3 11 0t11-1l-4 7 4 7q-6 3-12 0t-10 0Z" fill="#da834e"/><path d="m15 12 3 3 5-5" stroke="#fff4d8" strokeWidth="2.8"/></>,
  school: <><path d="M3 9q6-3 15 2 7-6 15-2v20q-6-3-15 1-9-4-15-1Z" fill="#fff4d8"/><path d="M18 11v19M21 15l8-2m-8 7 8-2m-8 7 7-2"/><g transform="translate(3 12) scale(.41)"><KqHempSprig /></g></>,
  shop: <><path d="M4 5h17v24H4Z" fill="#82acac" transform="rotate(-10 13 16)"/><g transform="rotate(10 22 18)"><path d="M13 6h17v24H13Z" fill="#fff4d8"/><path d="m21 10 2 6 4 2-4 2-2 6-2-6-4-2 4-2Z" fill="#d9864d"/></g></>,
  atelier: <><path d="M11 28 24 15a9 9 0 0 0 9-11l-6 5-3-3 4-4a9 9 0 0 0-11 10L4 24a5 5 0 1 0 7 4Z" fill="#98b9b5"/><circle cx="8" cy="26" r="2" fill="#fff4d8"/></>,
  drying: <><path d="M4 5v27M32 5v27M2 8h32M12 8v6m11-6v8"/><path d="M12 14q-8 5-3 10l3 4 4-7Q18 16 12 14Zm11 2q-7 4-4 9l4 5 4-6q1-6-4-8Z" fill="#84ad70"/></>,
  storage: <><path d="M9 9v4l-3 3v12q0 4 6 4h12q6 0 6-4V16l-3-3V9Z" fill="#d5efdf"/><path d="M8 5h20v5H8Z" fill="#d4904a"/><path d="M8 18q3-2 6 0t6 0 8 0v9q0 2-4 2H12q-4 0-4-2Z" fill="#9cb87b"/><path d="M12 16h12v10H12Z" fill="#fff4d8"/><g transform="translate(13 17) scale(.28)"><KqHempSprig /></g><path d="M10 15v4" stroke="white" /></>,
  watch: <><path d="M14 2h8v4h-8zM27 8l3-3" fill="#e69c56"/><circle cx="18" cy="20" r="13" fill="#8bbcaf"/><circle cx="18" cy="20" r="10" fill="#fff3d4"/><path d="M18 13v7l5 4M10 20h1m14 0h1m-8 7v1"/></>,
  plan: <><path d="M3 8l10-4 10 4 10-4v24l-10 4-10-4-10 4Z" fill="#b9dcc5"/><path d="M13 4v24M23 8v24" stroke="#528775"/><path d="m6 22 5-6 7 3 9-7" strokeDasharray="2 3"/><path d="m24 10 5 5m0-5-5 5" stroke="#a33b2a" /></>,
  mailbox: <><path d="M6 22h23v5H6Zm7 5h5v6h-5z" fill="#c69461"/><path d="M10 5h15q7 0 7 8v9H4v-9q0-8 6-8Z" fill="#83b7aa"/><path d="M4 13q0-8 6-8t6 8v9H4Z" fill="#3c625c"/><path d="M20 17V4h10v6H20Z" fill="#e37944"/><path d="M2 14h12v10H2zm0 0 6 6 6-6" fill="#fff4d8"/></>,
  care: <><path d="M8 16h18v13H8zM26 18C36 9 36 27 26 26M8 20 3 15l-1 4 6 8" fill="#7db5af"/><path d="M13 13C9 5 18 2 18 2s7 8 1 11q-3 2-6 0Z" fill="#82c7d7"/><path d="M12 20h10" stroke="#fff4d8"/></>,
  rest: <><path d="M3 10h22v11a10 10 0 0 1-10 10h-2A10 10 0 0 1 3 21ZM25 14q8-2 8 4t-8 6" fill="#78aca0"/><path d="M4 31h25M10 7q-3-3 0-5m7 5q-3-3 0-5"/><path d="M8 15v6" stroke="#fff4d8"/></>,
  dice: <><path d="m3 9 14-6 16 6v17l-15 7-15-7Z" fill="#fff4d8"/><path d="M3 9l15 7 15-7v17l-15 7-15-7Z" fill="#83b3a5"/><path d="M18 16v17"/><path d="M17 9h1M7 16h.1m6 8h.1m10-6h.1m6-2h.1m-6 10h.1m6-3h.1" strokeWidth="3.1"/></>,
  award: <><path d="M11 18 6 32l7-1 3 3 3-10 4 10 3-4 6 1-7-15Z" fill="#c15f43"/><circle cx="18" cy="13" r="11" fill="#edb641"/><path d="m18 6 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#fff4d8"/></>,
  arena: <><path d="M10 9H3q0 9 10 10M26 9h7q0 9-10 10M18 21v9M11 31h14"/><path d="M9 5h18q0 15-9 17Q9 20 9 5Z" fill="#edb641"/><path d="M14 9q0 5 3 7" stroke="#fff4d8"/></>,
};

export function KqEmblem({ kind, className }: { kind: keyof typeof engravings; className?: string }) {
  return <svg className={className} aria-hidden="true" focusable="false" width="30" height="30" data-kq-emblem={kind}
    viewBox="0 0 36 36" fill="none" stroke="#122f2c" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
    {engravings[kind]}
  </svg>;
}

/** Carrés de manœuvre : le trait garde son épaisseur, même en petit. */
const cuts = {
  close: "M5 5l14 14M19 5 5 19",
  back: "M20 12H3m8-8-8 8 8 8",
  tick: "M3 13l6 6L21 5",
  lock: "M4 10h16v11H4zM7 10V7a5 5 0 0 1 10 0v3M12 15v2",
  guide: "M3 4q4-2 9 1 5-3 9-1v15q-4-2-9 1-5-3-9-1ZM12 5v15",
};
export function KqCut({ kind, size = 18, className }: { kind: keyof typeof cuts; size?: number; className?: string }) {
  return <svg width={size} height={size} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={cuts[kind]}/></svg>;
}
