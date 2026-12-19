import {useId} from "react";
import type {KqBedCompanion} from "@/lib/kq-bed-companions";
import css from "./KqBedCompanions.module.css";

type Portrait = Pick<KqBedCompanion,"species"|"stage">;

// As in the cutaway, clover is drawn procedurally. Each leaf has three
// leaflets with a pale chevron. Flower heads only appear at flowering.
function Clover({stage}:Pick<Portrait,"stage">){
 const id=useId();
 const dry=stage==="senescent",young=stage==="seedling";
 const stems=young?[[26,44,-26,.86],[53,25,5,1.08],[78,48,25,.75]]:
  [[17,47,-38,.73],[34,26,-32,.96],[71,24,7,.93],[87,48,48,.71],[49,40,20,1],[29,55,-7,.88],[64,57,36,.9]];
 const veins=dry?"#85602e":"#2f622c";
 return <svg viewBox="0 0 106 82" aria-hidden="true" focusable="false">
  <defs>
   <linearGradient id={id+"tint"} x1="0" x2=".8" y1="0" y2="1">
    <stop stopColor={dry?"#e1c276":"#b9d765"}/><stop offset=".44" stopColor={dry?"#c79c53":"#71ac3d"}/><stop offset="1" stopColor={veins}/>
   </linearGradient>
   <g id={id+"leaf"}>
    <path d="M0 0 C-5-1-12-9-8-15 Q-5-19 0-17 Q7-20 9-13 C11-8 5-2 0 0Z" fill={`url(#${id}tint)`} stroke={veins} strokeWidth=".95"/>
    <path d="M0-16 Q-2-10 0-1 Q7-7 8-13 Q6-16 0-16" fill="#20431b" opacity=".19"/>
    <path d="M-8-12 Q-3-11 0-8 Q4-12 8-12 Q3-10 0-5 Q-4-10-8-12Z" fill="#e1eea5" opacity=".8"/>
    <path d="M0-1 Q-2-8 0-16 M-1-10L-5-14 M0-4L5-8" stroke="#f8efaf" opacity=".63" strokeWidth=".6" fill="none"/>
   </g>
  </defs>
  {stems.map(([x,y])=><g key={x}>
    <path d={`M51 78 Q${42+(x-48)*.84} 67 ${x} ${y}`} fill="none" stroke={veins} strokeWidth="2.5"/>
    <path d={`M51 78 Q${42+(x-48)*.84} 67 ${x} ${y}`} fill="none" stroke="#aec55b" strokeWidth="1"/>
  </g>)}
  {stems.map(([x,y,angle,size])=><g key={x} transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
   {[-107,107,0].map(a=><use key={a} href={"#"+id+"leaf"} transform={`rotate(${a})`}/>)}
  </g>)}
  {stage==="flowering"&&[[52,11],[82,32]].map(([x,y])=><g key={x}>
   <path d={`M52 77 Q${x-4} 45 ${x} ${y}`} fill="none" stroke={veins} strokeWidth="1.7"/>
   <g transform={`translate(${x} ${y})`}>{Array.from({length:18},(_,i)=>
     <ellipse key={i} rx="2.3" ry="4.1" cy={i<11?-6:-2} transform={`rotate(${i*32.7})`} stroke="#b09669" strokeWidth=".55" fill={i%3?"#fffee9":"#f5e1c7"}/>)}</g>
  </g>)}
 </svg>;
}

export function CompanionPortrait({species,stage}:Portrait){
 return <span aria-hidden="true" className={css.art} data-species={species} data-stage={stage}
   style={species==="white-clover"?undefined:{backgroundImage:`url("/placard/bed-companions/v1/${species}-${stage}.webp")`}}>
   {species==="white-clover"&&<Clover stage={stage}/>}
 </span>;
}
