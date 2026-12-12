/** Décor gravé, sans rapport avec la météo, l'heure ou un rang du joueur. */
export function KqEstranCoast() {
  return <svg viewBox="0 0 360 128" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false" fill="none">
    <g fill="#e1ba67">
      <circle cx="264" cy="68" r="44" />
      {Array.from({ length: 19 }, (_, i) =>
        <path key={i} d="M264 18v-14" stroke="#f8d68b" strokeWidth={i % 3 ? 1 : 2.5} transform={`rotate(${i * 10 - 90} 264 68)`} opacity=".55" />)}
    </g>
    <path d="M328 41h-43l14-4h39l-10 4ZM162 47h69l-10-4h-29ZM200 65h44l-9-3Z" fill="#fff1cd" />
    <path d="M36 100q42-3 78-14l26-4 31 8 20-5 45 4 22-4 29-8 26-5 29 9 18-11v58H36Z" fill="#54928b"/>
    <path d="M0 125l24-3 62-17 22-8 52-2 16 6h89l52-19 43 2v44H0Z" fill="#166864"/>
    <g fill="#122f2c" stroke="#122f2c" strokeWidth="2" strokeLinejoin="round">
      <path d="M254 97 261 42h18l6 55Z" fill="#ffefc9" />
      <path d="m271 45 8-2 5 53-11-3Z" fill="#c58644" stroke="none"/>
      <path d="M258 64h23l1 10h-25Z" fill="#c14b35" stroke="none"/>
      <path d="M255 41h30v4h-30zM270 17v8m-12 6 12-8 12 8Z"/>
      <path d="M262 32h16v9h-16Zm8 0v9" fill="#ffca48"/>
      <path d="M268 53v6m-2 20v7" strokeWidth="3" />
      <path d="M120 128l31-5 35-6 28-17 36-9 13-1 29 5 36-7 32 6v34Z" />
      <path d="M202 107V84l16-12 13 12v13l-12 3Zm-83-9V78l9-10 9 10v19Z" fill="#f3d09a"/>
      <path d="M231 84h17v11l-17 3Zm-93-6h22v21l-22-2Z" fill="#96754d"/>
      <path d="M199 86l19-16 20 1 11 13h-19l-12-11-17 14Zm-83-7 12-13h24l10 12h-25l-9-10Z" fill="#28445a"/>
      <path d="M219 88v9m-9-9v5m-82-12v5m19-2v5" strokeWidth="4" />
      <path d="M47 126q33-11 60-29l38-5 34 8-20 1-12 5h-31Z"/>
    </g>
    <path stroke="#bce9cf" strokeWidth="2" d="M79 119h26m13-5h32m5-5h17m-7-5h28m-91 19h36m6-4h22"/>
    <path stroke="#e1ba67" opacity=".8" d="m239 108 19-9 17 2m4 8 19-9m16-2 14-3 10 2m-126 19 14-7"/>
    <path d="m145 27 9 3 6-4m14 8 8 3 9-6m135 24 6 3 6-4" stroke="#ffedbf" strokeWidth="2.4" strokeLinejoin="round"/>
  </svg>;
}

export function KqEstranSeal({ mark = "ermine", size = 48 }: { mark?: "ermine" | "book" | "bell" | "ranking" | "pack" | "cash"; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round" stroke="#122f2c" strokeWidth="2.4">
    <path fill="#8b5125" d="M7 17 32 5l25 12v23L45 54l-13 8-14-8L7 40Z"/>
    <path fill="#edb641" d="M7 13 32 2l25 11v23L45 50l-13 8-14-8L7 36Z"/>
    <path fill="#07594f" stroke="#fff4d8" strokeWidth="1.5" d="M12 16 32 7l20 9v18L41 47l-9 6-9-6-11-13Z"/>
    <g fill="#ffdb7b" stroke="#122f2c" strokeWidth="1">
      {mark === "ermine" && <path d="m32 13-3 6 3 5 3-5Zm-8 7-5 3 5 3 6-3Zm16 0-6 3 6 3 5-3ZM32 25Q29 36 20 40l8 1 4 6 4-6 8-1Q35 36 32 25Z"/>}
      {mark === "book" && <path fill="#fff4d8" d="M17 19q8-2 15 3 7-5 15-3v20q-8-2-15 3-7-5-15-3Zm15 3v20M21 25l7 1m-7 4 7 1m8-5 7-1m-7 6 7-1"/>}
      {mark === "bell" && <path d="M19 36q5-3 5-10a8 8 0 0 1 16 0q0 7 5 10Zm9 2a4 4 0 0 0 8 0ZM32 14v4" strokeWidth="1.5"/>}
      {mark === "cash" && <><circle cx="32" cy="30" r="15"/><path d="M39 22C26 16 21 41 39 38M22 28h13m-13 5h11" fill="none" strokeWidth="3"/></>}
      {mark === "ranking" && <path d="M17 39V26h10v13Zm10 0V17h10v22Zm10 0v-8h10v8Z"/>}
      {mark === "pack" && <><path d="m17 20 17-5 7 23-17 5Z" fill="#de8653"/><path d="m29 15 18 5-6 23-18-5Z"/><path d="m31 29 5-4 4 6-6 3Z" fill="#122f2c"/></>}
    </g>
  </svg>;
}

/** Relais avant WebGL : pas d'image d'habillage, pas de joueur imaginaire. */
export function KqEstranStudio({ mode, occupied }: {
  mode: "hall" | "tournament" | "library" | "ranking";
  occupied: readonly boolean[];
}) {
  const view = { hall:"0 0 640 360", tournament:"0 40 410 249", library:"398 22 230 172", ranking:"262 28 158 120" }[mode];
  const books = ["#d14e32","#e6bd64","#5b9982","#314e64","#eadabe"];
  return <svg viewBox={view} preserveAspectRatio="xMidYMid meet" width="100%" height="100%" aria-hidden="true" focusable="false" stroke="#122f2c" strokeWidth="2" strokeLinejoin="round">
    <g transform="translate(22 60) skewY(-5)">
      <path d="M0 180h536l55 50H55Z" fill="#723e2f" transform="translate(0 10)"/>
      <path d="M0 180h536l55 50H55Z" fill="#dca163"/>
      {Array.from({ length: 19 }, (_,i) => <path key={i} d={`M${i*28} 180l55 50`} opacity=".55" strokeWidth="1"/>)}
      <path d="M0 0h370v180H0Z" fill="#153d3d"/>
      <path d="M3 17h284v158H3Z" fill="#07594f"/>
      {Array.from({ length: 8 },(_,i) => <path key={i} d={`M${17+i*37} 19h8l21 143h-40Z`} fill="#fff4d8" opacity=".06" stroke="none"/>)}
      {[0,248].map(i=><g key={i} transform={`translate(${i})`}>
        <path d="M0 2h36q-3 60-19 100l13 73H1Z" fill="#ad4333"/>
        <path d="M7 9q13 52 3 92l8 67M24 7q0 65-10 91" stroke="#782c24" fill="none"/>
        <path d="M0 98h20v7H0Z" fill="#edb641"/>
      </g>)}
      <path fill="#edb641" d="M0 0h287v11H0Z"/>
      <path fill="#edb641" d="M288 12h81v111h-81Z"/>
      <path fill="#122f2c" d="M292 16h73v103h-73Z"/>
      {[0,1,2].map(n=><g key={n} transform={`translate(303 ${40+n*26})`}><circle r="6" fill={books[1+n]}/><path d="M12 0h40" stroke="#fff4d8" strokeWidth="3" /></g>)}
      <circle cx="142" cy="69" r="44" fill="#122f2c" stroke="#edb641"/>
      {Array.from({ length: 20 },(_,i) => <path key={i} d="M142 31v-9" stroke="#edb641" transform={`rotate(${i*18} 142 69)`}/>)}
      <path d="m148 39-26 35h15l-4 24 29-37h-17Z" fill="#ffc34f" />
      {Array.from({ length:4 },(_,i)=><g key={i} transform={`translate(${18+i*68} 144)`}>
        <path d="M0 0h44l19 11v38H18L0 37Z" fill="#ad743f"/>
        <path d="M18 11h45v38H18Z" fill={occupied[i] ? "#edb641" : "#28445a"}/>
        <path d="M0 0h44l19 11H18Z" fill="#edb641"/>
        <ellipse cx="32" cy="3" rx="10" ry="5" fill="#ce472a"/>
        <text x="40" y="36" fontSize="18" fontWeight="bold" textAnchor="middle" stroke="none" fill={occupied[i] ? "#122f2c" : "#fff4d8"}>{i+1}</text>
      </g>)}
      {[0,1].map(n=><g key={n} transform={`translate(${373+n*83})`}>
        <path d="M0 180V31Q40-23 81 31v149Z" fill="#774831" stroke="#d89f57" strokeWidth="6"/>
        {Array.from({ length:4 },(_,i)=><g key={i} transform={`translate(5 ${56+i*38})`}>
          {Array.from({ length:8 },(_,j)=> <path key={j} d={`M${9*j} 0v-${17+(j*7+i*5+n*3)%15}h8V0Z`} fill={books[(i*3+j+n)%5]} strokeWidth="1"/>)}
          <path d="M-5 2h81" stroke="#e5b570" strokeWidth="5"/>
        </g>)}
      </g>)}
    </g>
  </svg>;
}
