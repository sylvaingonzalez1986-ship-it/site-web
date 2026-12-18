import {memo,useState} from "react";
import type {KqBedDosage} from "@/lib/kq-medium-recipes";
import type {KqMulchCode} from "@/lib/kq-bed-mulch";

/** Art-only seed: neither the game RNG nor the progression clock is touched. */
function grains(seed:number) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const random=grains(57103);
const freckles=Array.from({length:94},()=>`M${Math.round(random()*113)} ${Math.round(random()*61)}l${(random()*3+.6).toFixed(1)} ${(random()*2-1).toFixed(1)}`).join("");
const litter=Array.from({length:117},(_,i)=>({
  x:80+i%13*68+random()*55, y:118+Math.floor(i/13)*17+random()*12,
  scale:.6+random()*.84, angle:Math.round(random()*360), color:Math.floor(random()*4)
}));
const covers:Record<KqMulchCode,readonly string[]>={
  leaves:["#9c4d2e","#b56d31","#cf9146","#8a5939"],
  residues:["#796433","#665537","#b57f40","#9c884d"],
  straw:["#c19a49","#e5bf61","#aa7b34","#f5d485"],
  chips:["#a6653b","#71452e","#b98459","#daab68"],
  "terralba-alfalfa":["#596c36","#3a5028","#9a9655","#63723d"],
  "terralba-nettle":["#626d29","#435122","#838e41","#1f3c1f"],
  "terralba-horsetail":["#98985b","#676a36","#ada961","#707c3d"],
  "terralba-comfrey":["#60562d","#483d29","#867d41","#584c31"],
  "kitchen-compost":["#593620","#845531","#b38354","#815239"],
  "garden-greens":["#66823b","#8f9e48","#526431","#b09b52"],
  "coffee-compost":["#3b261f","#684130","#815736","#92623d"],
  jute:["#ca955d","#ac814f","#91693b","#c79759"],
};
const lightShaft="M-50 -390L85 -390L450 225H229Z M108 -390L148 -390L560 225H492Z";
export const KqBedBackdrop=memo(function KqBedBackdrop({id,top}:{id:string;top:number}){
  const [unpainted,setUnpainted]=useState(false);
  // Glazed workshop with sunset-coloured timber: scenic reflections only, not a weather reading.
  return <g aria-hidden="true">
    <defs>
      <radialGradient id={id+"window"} cx=".43" cy=".35" r=".65">
        <stop stopColor="#fff4c9"/><stop offset=".45" stopColor="#afc7a6"/><stop offset="1" stopColor="#36675f"/>
      </radialGradient>
      <linearGradient id={id+"sill"} x2="0" y2="1">
        <stop stopColor="#2b5b51"/><stop offset=".15" stopColor="#122f2c"/><stop offset="1" stopColor="#081d20"/>
      </linearGradient>
      <linearGradient id={id+"glass"} x2=".95" y2=".2">
        <stop stopColor="#b0e2d9" stopOpacity=".14"/><stop offset=".28" stopColor="#b9ffe1" stopOpacity="0"/>
        <stop offset=".74" stopColor="#bcffed" stopOpacity="0"/><stop offset="1" stopColor="#65aa96" stopOpacity=".16"/>
      </linearGradient>
      <linearGradient id={id+"bolt"} x2=".25" y2="1">
        <stop stopColor="#ffde8e"/><stop offset=".4" stopColor="#ae7634"/><stop offset="1" stopColor="#684320"/>
      </linearGradient>
      <pattern id={id+"dust"} width="113" height="61" patternUnits="userSpaceOnUse">
        <path d={freckles} stroke="#fff5be" strokeWidth="1.5" strokeLinecap="round" opacity=".24"/>
        <path d={freckles} transform="translate(-4 2)" stroke="#180f0e" strokeWidth="2" opacity=".5"/>
      </pattern>
      <g id={id+"brace"}>
        <path d="M0 0H44V15H19V44H0Z" fill="#143a39" stroke="#0a2222" strokeWidth="2"/>
        <path d="M2 42V2H42" stroke="#79a799" strokeWidth="1.5" fill="none"/>
        <circle cx="10" cy="10" r="6" fill={`url(#${id}bolt)`} stroke="#422913" strokeWidth="2"/>
        <path d="M7 13L13 7" stroke="#57391f" strokeWidth="2.5"/>
      </g>
    </defs>
    <path d={`M0 ${top}H1000V667H0Z`} fill={`url(#${id}sill)`}/>
    <path d={`M28 211V${top}H972V211Z`} fill={`url(#${id}window)`}/>
    <path d="M25 201V-240H975V201L772 108 591 125 480 95 310 165 186 67Z" fill="#e1f4bd" opacity=".16"/>
    <path d="M20 61Q101 78 193 130T369 170Q645 136 756 82T981 38V209H20Z" fill="#58806a" opacity=".38"/>
    <path d="M25 104Q190 201 360 177T653 160T975 85V213H25Z" fill="#245647" opacity=".48"/>
    <g fill="#183c37" opacity=".74">
      <path d="M27-390H49V201H27ZM951-390H973V201H951ZM206-310H222V201H206ZM778-310H794V201H778ZM30 49H970V58H30Z"/>
      <path d="M10 60L210-170H228L12 87ZM989 60L789-170H771L987 87Z"/>
    </g>
    <path d="M208-320V201M780-320V201M40 49H960" fill="none" stroke="#eff4c4" strokeWidth="3" opacity=".62"/>
    <path d={lightShaft} fill="#fff0b0" opacity=".19"/>
    <path d="M0 179H1000V225H0Z" fill="#213e39"/>
    <ellipse cx="505" cy="570" rx="480" ry="51" fill="#071b18" opacity=".85"/>
    {/* Oak and humus remain readable if the original photo study fails to decode. */}
    <path d="M26 253L171 138H843L969 253V584H26Z" fill="#bc814a" stroke="#5d351e" strokeWidth="5"/>
    <path d="M110 261H886V530H110ZM97 250L185 153H833L918 250Z" fill="#4a2d21"/>
    {unpainted?<g data-soil-fallback="">
      <path fill="#9b5b35" d="M37 275H90V553H37ZM909 275H961V553H909Z"/>
      <path d="M50 302V486M63 335V511M80 312V456M933 322V507M948 306V461M121 549H485M672 559H869" stroke="#ffce87" strokeWidth="4" opacity=".6" strokeLinecap="round"/>
      <path d="M110 261H886V530H110Z" fill="#38251a" stroke="#422913" strokeWidth="12"/>
      <path d="M110 266H886V334Q717 303 617 344T296 328T110 339Z" fill="#251a13"/>
      <path d="M110 442Q207 395 310 429T571 459T886 449V530H110Z" fill="#553827"/>
      <path d="M110 476Q279 504 410 491T734 471T886 486V530H110Z" fill="#714c39"/>
      <path d="M110 264H886V530H110ZM97 250L185 153H833L918 250Z" fill={`url(#${id}dust)`}/>
    </g>:<image href="/placard/sol-vivant/bac-vivant-v1.webp" width="1000" height="667" onError={()=>setUnpainted(true)}/>}
    <path d="M118 269H881V528H118Z" fill={`url(#${id}dust)`} opacity=".55"/>
    <path d="M120 266H879V530H120Z" fill={`url(#${id}glass)`}/>
    <use href={`#${id}brace`} transform="translate(24 253) scale(1.6)"/>
    <use href={`#${id}brace`} transform="translate(975 253) scale(-1.6 1.6)"/>
    <use href={`#${id}brace`} transform="translate(24 584) scale(1.6 -1.6)"/>
    <use href={`#${id}brace`} transform="translate(975 584) scale(-1.6)"/>
  </g>;
});

export function KqBedMinerals({mix}:{mix?:KqBedDosage}) {
  if(!mix)return null;
  // Illustrative grain density; quantities remain on the confirmed mix readout.
  const pigments={verm:"#e7b864",structure:"#ede0c1",compost:"#a86a41",biochar:"#161a19"};
  return <g>{(Object.keys(pigments) as (keyof KqBedDosage)[]).map((key,i)=>{
    const amount=mix[key];
    if(!amount)return null;
    const seed=grains(291+i);
    const d=Array.from({length:Math.min(96,Math.ceil(amount*(key==="biochar"?.065:1.55)))},()=>{
      const x=Math.floor(123+seed()*750),y=Math.floor(274+seed()*247),s=Math.round(1+seed()*3);
      return `M${x} ${y}l${s} ${-s} ${s} ${s} -1 2Z`;
    }).join("");
    return <path key={key} d={d} fill={pigments[key]} stroke="#231610" strokeWidth=".8" opacity=".82" data-bed-grains={key}/>;
  })}</g>;
}

export const KqBedLitter=memo(function KqBedLitter({id,cover,faded,decomposed}:{id:string;cover:KqMulchCode;faded:boolean;decomposed?:number}){
  const intact=decomposed===undefined?1:Math.min(1,Math.max(0,1-decomposed/100));
  const straw=cover==="straw",chip=cover==="chips",residue=cover==="residues";
  const shape=straw?"M-50 0L45-1L53 3L-51 3ZM-30-10L29 10L32 14L-32-7ZM-26 8L32-10L33-7L-26 11Z":chip?"M-31-10L6-12L32-5L18 10L-17 13L-36 4Z":"M-33 0Q-25-10-17-11L-12-17L-8-14Q10-24 34-1L20 7L13 6L10 11Q-16 20-33 0Z";
  return <g data-live-mulch={cover} data-mulch-decomposed={decomposed} clipPath={`url(#${id}cover)`} opacity={faded?.6:1}>
    <defs>
      <g id={id+"litter"}>
        <path d={shape} fill="#26160c" transform="translate(2 5)" opacity=".72"/>
        <path d={shape} fill="currentColor" stroke="#4e2f1e" strokeWidth="1.1"/>
        <path d={straw?"M-48 0H39M-26-8L28 10M-19 6L28-9":chip?"M-26-7L21-5M-31 2L22 4M-20 8L7 9":"M-40 1Q-10-4 31-1M-15-2L-9-11M-9-1L2 10M-2-2L7-13M7-2L18 5"} fill="none" stroke="#ffe0a2" strokeWidth="1.5" opacity=".64"/>
        {!chip&&!straw&&<path d="M-31 0Q-6-4 32-1Q-3 22-31 0" fill="#412413" opacity=".36"/>}
      </g>
      <pattern id={id+"weave"} width="17" height="9" patternUnits="userSpaceOnUse" patternTransform="skewX(-11)">
        <rect width="17" height="9" fill="#85542f"/><path d="M0 0H17M0 4H17M4 0V4M13 4V9" stroke="#d4ab71" strokeWidth="3"/>
      </pattern>
    </defs>
    <path d="M85 121H920V260H85Z" fill={cover==="jute"?`url(#${id}weave)`:"#4b3323"} opacity={cover==="jute"?1:intact}/>
    {cover!=="jute"&&litter.map(({x,y,scale,angle,color},i)=>((i*73)%117)/117<intact&&<use key={i} data-mulch-fragment="" href={`#${id}litter`} color={covers[cover][color]}
      transform={`translate(${x|0} ${y|0}) scale(${(scale*(straw?1.56:1.35)).toFixed(2)} ${(scale*(residue?.56:.97)).toFixed(2)}) rotate(${angle})`}/>)}
    <path d="M85 121H920V260H85Z" fill={`url(#${id}dust)`}/>
  </g>;
});
