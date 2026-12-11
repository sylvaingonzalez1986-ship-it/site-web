import type {kqBedVisualGrowth} from "@/lib/kq-bed-visual-growth";

type Frame=NonNullable<ReturnType<typeof kqBedVisualGrowth>>;
const mainRoot="M503 266C503 292 495 317 497 343C499 365 506 379 496 407S484 443 488 466Q493 493 482 522";
const branches=[
 [500,301,480,335,420,360,374,343,3],[500,313,529,337,593,346,627,373,5],[497,340,470,356,426,385,407,422,7],
 [497,350,533,363,597,381,654,397,8],[502,376,478,404,438,432,398,448,11],[502,387,526,414,552,430,569,473,12],
 [491,418,465,436,444,454,434,492,15],[487,440,512,466,541,480,531,518,17],
 [488,459,468,483,454,505,439,526,19],[490,485,510,495,511,514,506,533,21],
] as const;
const sites=[[2,-261,1],[-45,-170,.77],[45,-149,.77],[-68,-122,.70],[68,-116,.68],[-38,-205,.63],[29,-204,.65]] as const;
const leaf="M0 0C11-10 23-22 40-20L33-18L34-16L28-16L29-13L23-13L24-10L18-10L18-8L13-8Q8-3 0 0Z";
export function KqBedRootLayer({frame}:{frame:Frame}){
 return <g data-live-roots={frame.phase} fill="none" strokeLinecap="round">
  <ellipse cx="503" cy="274" rx="4.7" ry="3" transform="rotate(-24 503 274)" opacity={frame.seed} fill="#b09773" stroke="#51412c" strokeWidth=".7"/>
  {([["#352512",5.4],["#ccad7b",3.55],["#f3d9ac",.85]] as const).map(([stroke,width])=><path key={stroke} d={mainRoot} stroke={stroke} strokeWidth={width} pathLength="1" strokeDasharray="1" strokeDashoffset={1-frame.primary}/>)}
  {branches.map(([x,y,bx,by,cx,cy,dx,dy,birth],i)=>{
    const amount=frame.branch(birth,17+i*.65);
    if(amount===0)return null;
    return <g key={y}><path d={`M${x} ${y}Q${bx} ${by} ${cx} ${cy}T${dx} ${dy}`} pathLength="1" strokeDasharray="1" strokeDashoffset={1-amount} stroke={i%2?"#c2a678":"#d6b98b"} strokeWidth={2.2-i*.13}/>
    {Array.from({length:5},(_,k)=>{
      const t=(k+2)/8;if(amount<t)return null;
      const fx=(1-t)*(1-t)*x+2*t*(1-t)*bx+t*t*cx,fy=(1-t)*(1-t)*y+2*t*(1-t)*by+t*t*cy;
      const side=dx>x?1:-1,endX=fx+side*(14+k*2),endY=fy+(k%2?18:-12);
      return <path key={k} d={`M${fx} ${fy}Q${fx+side*7} ${fy+4} ${endX} ${endY}`} stroke="#e4cda5" strokeWidth=".76" opacity=".8"/>;
    })}</g>;
  })}
 </g>;
}
export function KqBedPlantLayer({frame}:{frame:Frame}){
 const growth=.12+.68*frame.shoot, stems=frame.phase!==0, flowers=frame.phase>=3;
 if(!stems)return null;
 if(frame.phase===1)return <g data-live-plant={frame.phase} transform={`translate(502 257) scale(${.55+frame.shoot})`}>
  <path d="M0 0q1-16-2-32" fill="none" stroke="#667b42" strokeWidth="2.1"/>
  <path d="M-1-26Q-11-40-26-33Q-21-22-1-26M-1-26Q11-41 26-35Q22-23-1-26" fill="#809552" stroke="#456437" strokeWidth="1.1"/>
 </g>;
 return <g data-live-plant={frame.phase} transform={`translate(502 257) scale(${growth})`} strokeLinecap="round" strokeLinejoin="round">
  <path d="M0 0Q5-79 0-152T2-263M0-87Q-39-101-68-122M0-107Q38-106 68-116M0-121Q-28-145-45-170M0-137Q26-137 45-149M0-157Q-23-182-38-205M0-182Q21-180 29-204" stroke="#233f29" strokeWidth="6.8" fill="none"/>
  <path d="M0 0Q5-79 0-152T2-263M0-87Q-39-101-68-122M0-107Q38-106 68-116M0-121Q-28-145-45-170M0-137Q26-137 45-149M0-157Q-23-182-38-205M0-182Q21-180 29-204" stroke="#809452" strokeWidth="2.8" fill="none"/>
  {[[0,-63,.98],...sites].map(([x,y,k],i)=><g key={y} transform={`translate(${x} ${y}) scale(${k})`}>
   {[-1,1].flatMap(side=>[0,25,48].map((r,j)=><g key={`${side}:${r}`} transform={`scale(${side} 1) rotate(${-r}) scale(${1-j*.16})`}><path d={leaf} fill={["#5d7e46","#749148","#97a962"][(i+j)%3]} stroke="#355631" strokeWidth="1.1"/><path d="M0 0Q18-13 35-18" fill="none" stroke="#a9ab65" strokeWidth=".75"/></g>))}
   {flowers&&<g transform={`scale(${.36+.64*frame.flower})`} data-flower-site={i}>
    {Array.from({length:frame.phase===3?4:frame.phase===4?8:15},(_,j)=>{
      const cx=(j*17%27)-13,cy=-5-(j*11%41),rx=3.1+(j*13%8)*.68;
      return <g key={j} transform={`translate(${cx} ${cy}) rotate(${(j*31)%65-32})`}>
       <ellipse rx={rx} ry={rx*1.35} fill={["#7b9252","#a39c64","#667c42","#8a8b56"][j%4]} stroke="#51633d" strokeWidth=".9"/>
       <path d={`M-1 0q1-4 -1 -6M2 0q4-6 2-8`} fill="none" stroke={frame.late>.5?"#b58251":"#f2dfbd"} strokeWidth=".75"/>
       {j%2===0&&<circle cx="1" cy="-2" r="1" fill="#ddd49f"/>}
      </g>;
    })}
   </g>}
  </g>)}
 </g>;
}
