import type {KqLeafPattern} from "@/lib/kq-bed-leaf-pattern";
import type {Point} from "./kq-four-study";

type Pen=CanvasRenderingContext2D;
type Patch={image:HTMLCanvasElement;x:number;y:number};
const sat=(x:number)=>Math.max(0,Math.min(x,1));
const mix=(x:number,y:number,f:number)=>x+(y-x)*sat(f);
// A few midribs registered on the *existing* broad fan sprites.
// Coordinates in the fourth atlas pose, before any pruning or rotation.
const midribs=[
 [[212,273],[48,318],[71,390],[174,386],[245,334],[278,321]],
 [[410,278],[568,343],[497,381],[411,319],[340,350],[320,329]],
 [[290,345],[215,376],[258,413],[286,398],[334,391],[349,367]],
];
function vein(x:number,y:number,group:number){
 const [joint,...tips]=midribs[group];
 const dx=x-joint[0],dy=y-joint[1];
 let closest=200,band=0;
 for(const [u,v] of tips){
  const a=u-joint[0],b=v-joint[1],length=Math.hypot(a,b);
  const t=(dx*a+dy*b)/(length*length);
  if(t<0||t>1.08)continue;
  const off=(a*dy-b*dx)/length,across=off+Math.sin(Math.PI*t)*length*(group===2?.023:.042);
  if(Math.abs(across)>=closest)continue;
  closest=Math.abs(across);
  const lateral=Math.abs(Math.sin((length*t-closest*(.58+t*.74)+Math.sin(length*t*.23)*.9+Math.cos(closest*.28)*.74)*.282));
  band=sat((closest-.56)/4.3)*(.12+.88*sat(lateral*1.7-.45));
 }
 return band;
}
// Keep only the most recent palette and only the occupied rectangles.
// The neutral atlas, pruning masks, stems and gold selection stay untouched.
export function createFanPainter(){
 let signature="";
 const bank=new Map<HTMLCanvasElement,Map<number,Patch>>();
 return function paint(ctx:Pen,leaf:HTMLCanvasElement,mask:Point[],look:KqLeafPattern|undefined,age:number,group=-1){
  if(!look||!(look.n||look.k||look.p||look.mg)){ctx.drawImage(leaf,0,0);return;}
  const key=[look.n,look.p,look.k,look.mg].join("/");
  if(key!==signature){bank.clear();signature=key;}
  let variants=bank.get(leaf);
  if(!variants){variants=new Map();bank.set(leaf,variants);}
  let patch=variants.get(age);
  if(!patch){
   patch=paintPatch(leaf,mask,look,age,group);
   variants.set(age,patch);
  }
  ctx.drawImage(patch.image,patch.x,patch.y);
 };
}
function paintPatch(leaf:HTMLCanvasElement,mask:Point[],look:KqLeafPattern,age:number,group:number){
 const x0=Math.max(0,Math.floor(Math.min(...mask.map(p=>p[0])))-2);
 const y0=Math.max(0,Math.floor(Math.min(...mask.map(p=>p[1])))-2);
 const w=Math.min(leaf.width,Math.ceil(Math.max(...mask.map(p=>p[0])))+2)-x0;
 const h=Math.min(leaf.height,Math.ceil(Math.max(...mask.map(p=>p[1])))+2)-y0;
 const image=document.createElement("canvas");image.width=w;image.height=h;
 const pen=image.getContext("2d",{willReadFrequently:true})!;
 pen.drawImage(leaf,-x0,-y0);
 const frame=pen.getImageData(0,0,w,h),d=frame.data,source=d.slice();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=4*(y*w+x);
  if(!source[i+3])continue;
  const X=(x+x0)*610/720,Y=(y+y0-55)*445/526;
  const g=source[i+1],light=sat((g-45)/117);
  const noise=Math.sin(23.19*X+5.4*Y)*Math.cos(6.1*X+13.9*Y);
  const mottle=.5+.22*Math.sin(X*.13+Y*.23)+.14*Math.sin(X*.56-Y*.18)+noise*.14;
  const color=(r:number,g:number,b:number,q:number)=>{
   d[i]=mix(d[i],r,q);d[i+1]=mix(d[i+1],g,q);d[i+2]=mix(d[i+2],b,q);
  };
  if(look.n)color(84+173*light,91+125*light,23+58*light,look.n*age*(.81+.38*mottle));
  if(look.mg){
   const rib=group<0?.35+.58*Math.abs(Math.sin(X*.38+Y*.28)):vein(X,Y,group);
   const detail=sat(.6+(source[i+1+(x+1<w?4:0)]-g)/16);
   color(103+148*light,109+115*light,25+40*light,look.mg*(.24+.72*age)*rib*(.32+.53*detail+.56*mottle));
  }
  if(look.p){
   const field=Math.sin(X*.287+Math.cos(Y*.32))+Math.sin(Y*.32-X*.16)+.68*Math.cos(X*.47+Y*.79)+.18*noise;
   const severity=look.p*age;
   color(30+71*light,49+62*light,27+36*light,.54*severity);
   color(196,157,63,severity*sat((field-.98)*1.84));
   color(81+66*light,36+37*light,21+22*light,severity*sat((field-1.31)*3));
  }
  if(look.k){
   let edge=0;
   // Distance to the actual blade edge, not to the rectangular sprite.
   const radius=group<0?3:7;
   for(let j=1;j<=radius;j++){
    if(x<j||x+j>=w||y<j||y+j>=h||Math.min(source[i+3-j*4],source[i+3+j*4],source[i+3-j*w*4],source[i+3+j*w*4])<75){
     edge=1-(j-1)/radius;break;
    }
   }
   const band=edge*(.7+.66*mottle);
   color(166+93*light,112+97*light,28+24*light,look.k*age*sat(2.15*band)*sat((mottle-.21)*2.1));
   color(97+60*light,45+40*light,23+17*light,look.k*age*sat((band-.55)*3)*sat((mottle-.18)*2.2));
  }
 }
 pen.putImageData(frame,0,0);
 return {image,x:x0,y:y0};
}
