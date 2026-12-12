import { useId } from "react";

/** Shapes fill the measured envelopes from getKqLabStationLayout. These are
 * silhouettes only: ownership, condition and activation stay in the scene. */
export function KqLabInstrument({model}: {model:string}) {
  const id = useId();
  const metal = `url(#${id})`;
  const mint = "#a9c7bc", green = "#255b55", black = "#142f35";
  const bolt = "#e7ae4b", white = "#fff6dc";
  const washer = model.startsWith("washer");
  const press = model.startsWith("press");
  const bench = model === "bench";
  const chamber = model === "separator";
  const iris = <><circle cx="40" cy="62" r="24" fill={metal}/><circle cx="40" cy="62" r="17" fill="#243f52"/>
    <path d="M29 64Q31 54 42 51M33 72l13-16" fill="none" stroke="#adf1eb" strokeWidth="4"/></>;
  return <svg viewBox="0 0 120 108" preserveAspectRatio="none" aria-hidden="true" focusable="false"
    stroke={black} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" fill="none">
    <defs>
      <linearGradient id={id}>
        <stop stopColor="#406377"/><stop offset=".18" stopColor="#acc7c2"/><stop offset=".36" stopColor={white}/>
        <stop offset=".67" stopColor="#87a2a3"/><stop offset=".93" stopColor="#35525b"/><stop offset="1" stopColor="#839a93"/>
      </linearGradient>
    </defs>
    <ellipse cx="57" cy="87" rx="55" ry="17" fill="#1c3439" opacity=".27" stroke="none"/>
    {bench || model==="sift" ? <>
      {bench && <path d="M10 35V79L17 83V38M104 35V79L111 75V33M56 49V103L64 106V49M17 66L56 85M64 85L104 64" fill={green} strokeWidth="5"/>}
      <g transform={bench?undefined:"translate(0 3) scale(1 1.67)"}>
        <path d="M2 28L60 2L118 28V37L60 61L2 37Z" fill="#ad6b38"/>
        <path d="M2 28L60 2L118 28L60 52Z" fill="#fad18a" />
        <path d="M60 52V60M24 39L78 11M44 45L95 20" stroke={bench?"#895431":black} strokeWidth="1.5"/>
        {!bench && <><path d="M17 28L60 9L101 28L60 45Z" fill={mint}/><path d="M35 21L72 39M50 14L86 32M35 34L75 16M50 40L92 23" strokeWidth="1.4" /></>}
      </g>
    </> : washer || model==="collector" ? <>
      {model==="washer-3" && <><path d="M6 80V27Q10 10 54 21V78Z" fill={metal}/><ellipse cx="30" cy="23" rx="24" ry="12" fill={mint}/></>}
      <g transform={model==="washer-3"?"translate(37) scale(.71 1)":undefined}>
        <path d="M24 64V91M60 73V102M94 61V91" strokeWidth="9" />
        <path d="M12 30V72C12 98 108 98 108 72V30" fill={metal}/>
        <ellipse cx="60" cy="29" rx="48" ry="23" fill={mint}/>
        <ellipse cx="60" cy="29" rx="37" ry="16" fill={washer?green:"#e2e4cd"}/>
        <path d="M17 65Q59 88 104 65" stroke={green} strokeWidth="8"/>
        {washer ? <><path d="M62 7L42 44M62 11V33" stroke={white} strokeWidth="6"/>
          <path d="M9 33L37 42V67L9 54Z" fill={green}/><circle cx="21" cy="47" r="4" fill={bolt}/></> :
          <path d="M12 51C17 73 97 74 108 52M12 60C17 82 97 83 108 61" stroke={green} strokeWidth="4"/>}
        <path d="M80 79v10h25" strokeWidth="7" stroke={black}/><path d="M80 78v10h24" stroke={mint}/>
      </g>
    </> : press ? <>
      <path d="M11 78L54 61L110 77V89L65 105L11 91Z" fill={green}/>
      <path d="M24 80V23L89 30V87" strokeWidth="16" stroke={black}/><path d="M24 80V23L89 30V87" strokeWidth="9" stroke={mint}/>
      <path d="M29 67L56 55L89 65V79L60 90L29 78Z" fill={metal}/>
      <path d="M29 47L56 35L89 45V58L60 69L29 57Z" fill={bolt}/>
      <path d="M60 47V12" strokeWidth="12"/><path d="M60 47V12" stroke={mint} strokeWidth="6"/>
      <path d="M13 18L41 6L101 17V33L79 41L13 34Z" fill={press&&model==="press-1"?green:"#bb5734"}/>
      <path d="M24 19L77 27L91 21" stroke={white}/><path d="M17 13L84 4" strokeWidth="6"/>
      {model!=="press-1" && <circle cx="99" cy="36" r="11" fill={white}/>}
    </> : <>
      <path d="M6 22L37 3L113 18V81L79 104L6 89Z" fill={metal}/>
      <path d="M6 22L79 36L113 18V81L79 104V36" fill={green}/>
      <path d="M11 21L39 7L101 18L78 30Z" fill={mint} stroke={white}/>
      {chamber?<><path d="M12 35L71 46V78L12 67Z" fill={black}/><path d="M22 39V68M41 42V72M59 46V75" stroke={mint} strokeWidth="5"/></>:iris}
      <path d="M88 64L105 55M88 72L105 63M88 81L105 72" stroke={mint}/><circle cx="96" cy="43" r="5" fill={bolt}/>
    </>}
  </svg>;
}
