import { useId } from "react";
import { KqEstuaryWindow } from "./KqEstranJoinery";
import styles from "./KqEstranJoinery.module.css";
import { useKqSceneMotion } from "./useKqSceneMotion";

/** The machine for sale stays dark. The display is lit only if the shop's
 * actual activity is known. The lot seals are illustrations, not inventory. */
export function KqCounterArt({computer, active}: {computer:boolean; active?:boolean}) {
  const id = useId();
  const {ref,motionEnabled} = useKqSceneMotion<SVGSVGElement>();
  return <svg ref={ref} viewBox="0 0 480 290" aria-hidden="true" focusable="false" data-kq-counter={computer?"computer":"scale"}
    stroke="#152f30" strokeWidth="4" strokeLinejoin="round" fill="none">
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop stopColor="#173c42"/><stop offset="1" stopColor="#3b776d"/>
      </linearGradient>
      <linearGradient id={id+"lamp"} x2=".2" y2=".84"><stop stopColor="#ffc463" stopOpacity=".84"/><stop offset="1" stopColor="#ffe99d" stopOpacity="0"/></linearGradient>
      <pattern id={id+"wood"} width="120" height="27" patternUnits="userSpaceOnUse">
        <rect width="120" height="27" fill="#c08550" stroke="none"/>
        <path d="M0 0H120M57 0V27M19 11l28 3M85 17l26-4" stroke="#794936" strokeWidth="2"/>
        <path d="M0 3H120M61 7h17" stroke="#f8d18b" strokeWidth="2"/>
      </pattern>
    </defs>
    <path d="M0 0H480V290H0Z" fill={`url(#${id})`} stroke="none"/>
    <g transform="translate(139 -5) scale(1.13)"><KqEstuaryWindow/></g>
    <path d="M0 4H480V19H0M105 0H124V218H105ZM459 0H480V220H459" fill={`url(#${id}wood)`}/>
    <path d="M155 2L443 6L310 256H28Z" stroke="none" fill="#fff1ba" opacity=".17" className={motionEnabled?styles.sun:undefined}/>
    <path d="M0 195H480V290H0Z" fill={`url(#${id}wood)`}/>
    <path d="M0 243H480V253H0Z" fill="#edc483"/>
    <path d="M0 261H480V290H0Z" fill="#5a3727"/>
    <path d="M0 258H480V272H0Z" fill="#965333"/>
    <path d="M61 0V50M52 56H70V70H52Z" strokeWidth="8" fill="#dca143"/>
    <path d="M14 90Q18 52 61 54T109 90Z" fill="#147268"/>
    <ellipse cx="62" cy="90" rx="49" ry="10" fill="#ffe591"/>
    <path d="M15 90H109L188 248H0V135" fill={`url(#${id}lamp)`} stroke="none"/>
    <ellipse cx="235" cy="223" rx="220" ry="16" stroke="none" fill="#482713" opacity=".35"/>
    <g transform="translate(363 125)">
      <path d="M-5 24L28 5H102L110 103H-7Z" fill="#ad6b37"/>
      <path d="M-6 28L98 21L110 103L0 110Z" fill="#dd9c55"/>
      <path d="M47 25L75 24L80 106L52 107Z" fill="#f3ce89" stroke="#9e612e" strokeWidth="2"/>
      <path d="M5 38L39 35L41 58L6 60Z" fill="#fff2cb"/><path d="M11 45L33 43M11 51L25 50" strokeWidth="2"/>
    </g>
    <g transform="translate(25 140) rotate(-8 44 67)">
      <path d="M2 14L18 2H68L83 11V84L4 84Z" fill="#e1ae6d"/>
      <path d="M13 16H76V75H13Z" fill="#fcf1ce"/>
      <path d="M41 6H68V22H41Z" fill="#23766b"/><path d="M20 36H66M20 48H49M20 59H56" strokeWidth="3" stroke="#a58257"/>
    </g>
    {computer ? <>
      <path d="M205 165H250L266 207H188Z" fill="#497874"/><rect x="176" y="202" width="103" height="9" rx="4" fill="#c2dbca"/>
      <rect x="118" y="67" width="220" height="123" rx="12" fill="#bdcfc2"/>
      <rect x="127" y="76" width="202" height="96" rx="5" fill={active?"#ffedbc":"#17363c"}/>
      <path d="M137 79H225L184 169H137Z" fill="#d0ffee" opacity=".14" stroke="none"/>
      {active&&<g transform="translate(191 86)" fill="#307765">
        <path d="M4 23H68V77H4Z" fill="#a2c6af"/><path d="M10 4H62L73 29H0Z" fill="#efb95b"/>
        <path d="M32 4L29 29M51 4L53 29M14 35H29V75H14ZM39 35H60V56H39Z"/>
      </g>}
      <circle cx="318" cy="181" r="3" fill={active?"#75dc9e":"#183a34"} stroke="none"/>
      <path d="M159 215H283L302 237H140Z" fill="#e3e3bb"/>
      <path d="M162 222H281M156 229H292" stroke="#285653" strokeDasharray="9 3"/>
      <ellipse cx="326" cy="226" rx="17" ry="12" fill="#b9d1c6"/>
    </>:<>
      <path d="M180 104H249L266 212H160Z" fill="#203d37"/>
      <path d="M129 196H296L321 221V237H108V221Z" fill="#207364"/>
      <path d="M97 80H335Q320 113 280 113H152Q115 113 97 80Z" fill="#93b9b2"/>
      <ellipse cx="216" cy="80" rx="119" ry="11" fill="#d6e4cc"/>
      <circle cx="216" cy="160" r="62" fill="#166459"/>
      <circle cx="216" cy="160" r="53" fill="#efb958"/>
      <circle cx="216" cy="160" r="45" fill="#fff1cf"/>
      <path d="M216 160V119" stroke="#af3824"/><circle cx="216" cy="160" r="6" fill="#b57837"/>
      <path d="M183 144l7 3M195 130l4 6M235 136l5-6M246 147l7-3" strokeWidth="3"/>
      <path d="M108 225H320" stroke="#6eb595"/>
    </>}
    <path d="M431 6Q455 43 420 75T381 120M458 28Q398 23 363 80" stroke="#31502d" strokeWidth="6"/>
    {[[415,31,43],[388,52,-55],[438,50,45],[413,78,25],[391,96,55],[405,100,-45],[377,70,25]].map(([x,y,a])=>
      <path key={x} transform={`translate(${x} ${y}) rotate(${a})`} d="M0 0Q-25 7 0 33Q26 10 0 0Z" fill="#8aa852" strokeWidth="3"/>)}
  </svg>;
}

export function KqLotSeal({raw}: {raw:boolean}) {
  return <svg viewBox="0 0 56 60" aria-hidden="true" fill="none" stroke="#1b3833" strokeLinejoin="round" strokeWidth="2.1">
    <ellipse cx="28" cy="54" rx="24" ry="4" fill="#122f2c" opacity=".25" stroke="none"/>
    {raw ? <>
      <rect x="8" y="12" width="40" height="42" rx="9" fill="#b2d8ca"/>
      <path d="M11 43Q13 23 21 29Q27 11 34 29Q40 21 45 42L40 50H16Z" fill="#6d903f"/>
      <path d="M12 12V6Q28 1 44 6V12Z" fill="#d69341"/><path d="M14 21V39" stroke="#fffcdd" strokeWidth="4"/>
    </> : <>
      <path d="M10 7H44L46 20L51 48L44 55H9L5 49L11 20Z" fill="#d6a467"/>
      <path d="M10 15H45M7 48H49M39 21L44 46" stroke="#825233"/>
    </>}
    <path d="M17 25H40V44H17Z" fill="#fff1cc"/>
    <path d="M28 42Q16 24 28 33Q29 19 31 33Q46 23 28 42" strokeWidth="1.3" fill="#387255"/>
  </svg>;
}
