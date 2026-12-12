import {useState} from "react";
import type {kqBedVisualGrowth} from "@/lib/kq-bed-visual-growth";

type Frame=NonNullable<ReturnType<typeof kqBedVisualGrowth>>;
const mainRoot="M503 266C503 292 495 317 497 343C499 365 506 379 496 407S484 443 488 466Q493 493 482 522";
const branches=[
 [500,301,480,335,420,360,374,343,3],[500,313,529,337,593,346,627,373,5],[497,340,470,356,426,385,407,422,7],
 [497,350,533,363,597,381,654,397,8],[502,376,478,404,438,432,398,448,11],[502,387,526,414,552,430,569,473,12],
 [491,418,465,436,444,454,434,492,15],[487,440,512,466,541,480,531,518,17],
 [488,459,468,483,454,505,439,526,19],[490,485,510,495,511,514,506,533,21],
] as const;
// Composition and exact approved cutout media from the living-soil preview (4b4090d).
const flowerSites=[[8,-332,45,0],[4,-281,31,2],[-7,-255,28,5],[5,-220,32,1],[-8,-184,27,6],[9,-149,28,3],[-8,-116,24,7]] as const;
const flowerArt=["debut","formation","pleine","fin"] as const;
export function KqBedRootLayer({frame}:{frame:Frame}){
 return <g data-live-roots={frame.phase} data-root-extension={frame.primary.toFixed(3)} fill="none" strokeLinecap="round">
  <ellipse cx="503" cy="274" rx="4.7" ry="3" transform="rotate(-24 503 274)" opacity={frame.seed} fill="#b09773" stroke="#51412c" strokeWidth=".7"/>
  {([["#352512",5.4],["#ccad7b",3.55],["#f3d9ac",.85]] as const).map(([stroke,width])=><path key={stroke} d={mainRoot} stroke={stroke} strokeWidth={width} pathLength="1" strokeDasharray="1" strokeDashoffset={1-frame.primary}/>)}
  {branches.map(([x,y,bx,by,cx,cy,dx,dy,birth],i)=>{
    const amount=frame.branch(birth,17+i*.65);
    if(amount===0)return null;
    return <g key={y} data-live-root-branch=""><path d={`M${x} ${y}Q${bx} ${by} ${cx} ${cy}T${dx} ${dy}`} pathLength="1" strokeDasharray="1" strokeDashoffset={1-amount} stroke={i%2?"#c2a678":"#d6b98b"} strokeWidth={2.2-i*.13}/>
    {Array.from({length:5},(_,k)=>{
      const t=(k+2)/8;if(amount<t)return null;
      const fx=(1-t)*(1-t)*x+2*t*(1-t)*bx+t*t*cx,fy=(1-t)*(1-t)*y+2*t*(1-t)*by+t*t*cy;
      const side=dx>x?1:-1;
      const elongation=Math.min(1,4*(amount-t));
      const length=elongation*(17+k*4);
      const vertical=(k%2?1:-1)*elongation*(13+(k*17+i*7)%21);
      const endX=fx+side*length, endY=fy+vertical;
      const fine=Array.from({length:5},(_,j)=>{
        const u=(j+2)/7, curveX=fx+side*length*u,curveY=fy+vertical*(.35*u+.65*u*u);
        const fork=(j%2?1:-1)*(3+((i+j+k)*7)%11)*elongation;
        return `M${curveX.toFixed(1)} ${curveY.toFixed(1)}q${(length*side*.17).toFixed(1)} 0 ${(side*length*.32).toFixed(1)} ${fork.toFixed(1)}`;
      }).join("");
      return <g key={k} stroke="#efd6ac">
        <path d={`M${fx} ${fy}Q${fx+side*length*.5} ${fy+vertical*.175} ${endX} ${endY}`} strokeWidth="1.15" opacity=".87"/>
        <path d={fine} strokeWidth=".7" opacity=".72"/>
      </g>;
    })}</g>;
  })}
 </g>;
}
export function KqBedPlantLayer({frame}:{frame:Frame}){
 const growth=.12+.88*frame.shoot;
 const [stemError,setStemError]=useState(false);
 const [missing,setMissing]=useState<string[]>([]);
 if(frame.phase===0)return null;
 if(frame.phase===1)return <g data-live-plant={frame.phase} transform={`translate(502 239) scale(${.55+frame.shoot})`}>
  <path d="M0 0q1-16-2-32" fill="none" stroke="#667b42" strokeWidth="2.1"/>
  <path d="M-1-26Q-11-40-26-33Q-21-22-1-26M-1-26Q11-41 26-35Q22-23-1-26" fill="#809552" stroke="#456437" strokeWidth="1.1"/>
 </g>;
 return <g data-live-plant={frame.phase} transform={`translate(502 223) scale(${growth})`}>
  {stemError?<g data-botanical-fallback="">
    <path d="M0 0Q-8-98 5-182T0-342" stroke="#50652b" strokeWidth="5" fill="none"/>
    {Array.from({length:13},(_,i)=>{
      const side=i%2?-1:1, span=1-i/20;
      return <g key={i} transform={`translate(0 ${-54-i*21}) scale(${side*span} ${span})`}>
        <path d="M0 0Q29-26 60-29" fill="none" stroke="#51652a" strokeWidth="3"/>
        {[-2,-1,0,1,2].map(n=><g key={n} transform={`translate(60 -29) rotate(${n*27-12}) scale(${1-Math.abs(n)*.16})`}>
          <path d="M0 0Q20-13 30-7L28-5L38-5L35-3L53 0Q29 14 0 0" fill={i%3?"#487338":"#658c39"} stroke="#2d552a"/>
          <path d="M0 0Q24-2 51 0" fill="none" stroke="#aabe67" strokeWidth="1.3"/>
        </g>)}
      </g>;
    })}
  </g>:<image onError={()=>setStemError(true)} href="/placard/sol-vivant/plante-chanvre.webp" x="-120" y="-356" width="240" height="360"
    style={{filter:`saturate(${1-frame.late*.37})`}} />}
  {frame.phase>=3&&flowerSites.map(([x,y,size,delay],i)=>{
    const flower=frame.blossom(delay);
    return <g key={i} data-flower-site={i} transform={`translate(${x} ${y}) rotate(${i===0?0:i%2===0?-14:12})`}>
      {flowerArt.map((name,n)=>flower[n].opacity>0&&(missing.includes(name)?
       <g key={name} data-live-floral-art={name} opacity={flower[n].opacity} transform={`scale(${flower[n].scale*size/32})`}>
        {Array.from({length:16},(_,j)=><ellipse key={j} rx="5" ry="7" cx={Math.sin(j*2.7)*9} cy={-j*1.6} fill={n===3?"#957842":j%3?"#758833":"#c3cc72"} stroke="#526431"/>)}
       </g>:<image key={name} onError={()=>setMissing(list=>list.includes(name)?list:[...list,name])}
        href={`/placard/sol-vivant/floraison-${name}.webp`} data-live-floral-art={name}
        x={-size*.55} y={-size*.96} width={size*1.10} height={size*1.29}
        opacity={flower[n].opacity} transform={`scale(${flower[n].scale})`} preserveAspectRatio="xMidYMax meet"/>))}
    </g>;
  })}
 </g>;
}
