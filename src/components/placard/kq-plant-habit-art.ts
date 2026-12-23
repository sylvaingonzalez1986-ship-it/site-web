import type {KqLeafPattern} from "@/lib/kq-bed-leaf-pattern";
import type {Branch,Point,Study} from "./kq-four-study";
import {basalFans,collar,crown,low,leaflets,tipSpan,type FanPose} from "./kq-plant-habit";
type Pen=CanvasRenderingContext2D;
const gold="#ffbc42";
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const rgb=(r:number,g:number,b:number)=>`rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
function rib(c:Pen,p:Point,q:Point,w:number,select=false,end=w*.74) {
 const dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx,dy);
 if(!L)return;
 c.save();c.translate(...p);c.rotate(Math.atan2(dy,dx));
 c.beginPath();c.moveTo(-.12*w,-w*.5);c.lineTo(L,-end*.5);
 c.quadraticCurveTo(L+.35*end,0,L,end*.5);c.lineTo(-.12*w,.5*w);c.closePath();
 const g=c.createLinearGradient(0,-w*.5,0,w*.5);
 g.addColorStop(0,"#213719");g.addColorStop(.24,"#547322");g.addColorStop(.48,"#89a736");
 g.addColorStop(.62,"#afc756");g.addColorStop(.8,"#65882b");g.addColorStop(1,"#36511e");
 c.fillStyle=select?gold:g;c.fill();c.strokeStyle=select?"#a26819":"#1c321aa1";c.lineWidth=.68;c.stroke();
 if(w>=5&&!select){
  c.clip();
  for(let i=0;i<6;i++){
   const h=i/6-.44;
   c.beginPath();c.moveTo(0,h*w);c.quadraticCurveTo(L*.5,h*(w+end)*.5+.45*Math.sin(i),L,h*end);
   c.strokeStyle=i%2?"#dcdf7c40":"#35441458";c.lineWidth=.65;c.stroke();
  }
 }
 c.restore();
}

// Serrations, curved midrib and secondary veins follow each leaflet's own
// local frame. Damage marks are deterministic even when a different fan falls.
function blade(c:Pen,angle:number,L:number,bend:number,tone:number,selected:boolean,look?:KqLeafPattern,age=0){
 if(L<.4)return;
 c.save();c.rotate(angle);
 const width=L*((L>20?.106:.126)+.014*Math.sin(tone));
 const y=(t:number)=>L*bend*t*t*t;
 const span=(t:number)=>width*Math.sin(Math.PI*t)**.86*(1.12-.33*t)*(1+.047*Math.sin(16*t+tone));
 const n=Math.max(6,Math.min(22,Math.round(L/6.4)));
 c.beginPath();c.moveTo(0,0);
 for(let i=1;i<=n;i++){
  const t=(i-.64)/n,u=i/n;
  c.lineTo(t*L,y(t)-(.79+.065*Math.sin(tone+13*i))*span(t));c.lineTo(u*L,y(u)-span(u));
 }
 for(let i=n;i>=1;i--){
  const t=(i-.64)/n,u=(i-1)/n;
  c.lineTo(t*L,y(t)+(.81+.055*Math.sin(tone+9*i))*span(t));c.lineTo(u*L,y(u)+span(u));
 }
 c.closePath();
 const yellow=(look?.n??0)*age,fade=(look?.mg??0)*age;
 const light=14*Math.sin(tone)+34*(1-age)-7;
 const color=(r:number,g:number,b:number)=>rgb(r+light+yellow*103+fade*37,g+light+yellow*23+fade*17,b+light*.37);
 const gradient=c.createLinearGradient(L*.32,-width,L*.32-width*bend,width);
 gradient.addColorStop(0,color(117,146,69));gradient.addColorStop(.35,color(68,101,39));
 gradient.addColorStop(.52,color(118,141,59));gradient.addColorStop(.57,color(44,71,29));gradient.addColorStop(1,color(78,105,47));
 c.fillStyle=selected?gold:gradient;c.fill();c.strokeStyle=selected?"#995c17":"#162d18a1";
 c.lineWidth=Math.min(.83,L*.019);c.stroke();c.clip();
 if(L>9){
  c.beginPath();c.moveTo(0,0);c.bezierCurveTo(L*.333,0,L*.667,0,L,bend*L);
  c.lineWidth=Math.max(.46,L*.011);c.strokeStyle="#dae28885";c.stroke();
  for(const d of [-1,1]){
   c.beginPath();
   for(let i=1;i<n;i++){
    const t=i/n,u=t-.85/n;
    c.moveTo(u*L,y(u));c.quadraticCurveTo(t*L,y(u)+d*span(u)*.37,L*t,y(t)+d*.94*span(t));
   }
   c.lineWidth=Math.max(.48,L*.006);c.strokeStyle=d<0?"#d1df858c":"#c3d5886c";c.stroke();
  }
  if(!selected&&L>24){
   // A narrow fold follows the midrib. Vary pigment and side veins in
   // local coordinates so the texture stays registered as the blade grows.
   const sheen=c.createRadialGradient(L*.35,-width*.4,.1,L*.38,0,L*.58);
   sheen.addColorStop(0,"#edf6c425");sheen.addColorStop(.45,"#68863215");sheen.addColorStop(1,"#12301195");
   c.fillStyle=sheen;c.fillRect(0,-L,L,2*L);
   // Small folds, alternating highlights and shadows model the raised
   // tissue between veins. Coordinates stay attached to growing tissue.
   const shade=c.createLinearGradient(0,0,L*.31,0);
   shade.addColorStop(0,"#0a200ec4");shade.addColorStop(1,"#142c0c00");
   c.fillStyle=shade;c.fillRect(0,-L,L,2*L);
   for(const side of [-1,1]){
    for(let i=1;i<n;i++){
     const t=i/n,u=t-.85/n;
     c.beginPath();c.moveTo(u*L,y(u));
     c.quadraticCurveTo(t*L,y(u)+side*span(u)*.37,L*t,y(t)+side*span(t));
     c.quadraticCurveTo((u+.15/n)*L,y(u)+side*span(u)*.5,u*L,y(u));
     c.fillStyle=side*(Math.sin(tone)+.25)<0?"#edf4b935":"#162d1169";c.fill();
    }
    c.beginPath();
    for(let i=1;i<n;i++)for(let r=1;r<4;r++){
     const t=(i-.82+.22*r)/n,f=.19*r;
     c.moveTo(L*t,y(t)+side*span(t)*f);
     c.lineTo(L*(t-.35/n),y(t-.35/n)+side*span(t-.35/n)*(f+.24));
    }
    c.lineWidth=.51;c.strokeStyle=side<0?"#eff2be63":"#23461766";c.stroke();
   }
   for(let i=0;i<122;i++){
    const t=(i*.618033+.012)%1;
    c.fillStyle=i%3?"#14391246":"#c7e2774a";
    c.fillRect(t*L,y(t)+Math.sin(i*17.84+tone)*span(t)*.87,.77,.73);
   }
  }
  if(!selected&&(look?.p||look?.k||look?.mg)){
   for(let i=1;i<=24;i++){
    const t=i/25,side=i%2?1:-1;
    const p=(look.p||0)*age,k=(look.k||0)*age,m=(look.mg||0)*age;
    const edge=i%3===0;
    c.globalAlpha=clamp(edge?k:Math.max(p,m)*(.3+.65*Math.sin(i+tone)**2));
    c.fillStyle=edge?"#a05a20":p>=m?"#692f37":"#d6cc64";
    c.beginPath();c.arc(L*t,y(t)+side*span(t)*(edge?.96:.32+.38*Math.cos(17*t)**2),width*(edge?.34:.24),0,2*Math.PI);c.fill();
   }
  }
 }
 c.restore();
}
function fan(c:Pen,f:FanPose,selected:boolean,look?:KqLeafPattern){
 const {origin,joint,length:L,maturity}=f;
 // Slightly curved stalk and a small stipule at the attachment.
 const mid:Point=[origin[0]*.52+joint[0]*.48,origin[1]*.52+joint[1]*.48-L*.034];
 rib(c,origin,mid,Math.max(.9,L*.028),selected);
 rib(c,mid,joint,Math.max(.8,L*.023),selected);
 if(!selected&&L>43){
  c.save();c.translate(...origin);
  blade(c,-Math.PI*.5+f.side*.34,L*.096,.12*f.side,1,false,look,maturity*.58);
  c.restore();
 }
 c.save();c.translate(...joint);
 for(const a of leaflets(f))blade(c,a.angle,a.length,a.bend,a.tone,selected,look,.06+.92*maturity);
 if(!selected){
  c.beginPath();c.arc(0,0,Math.max(.5,L*.015),0,2*Math.PI);c.fillStyle="#a39845";c.fill();
 }
 c.restore();
}
export function drawFoot(c:Pen,state:Study,pick:string,look?:KqLeafPattern){
 rib(c,collar,low,18,false,15);rib(c,low,crown,15,false,12);
 for(const l of basalFans(state))fan(c,l.pose,l.id===pick,look);
}
export function drawShoot(c:Pen,b:Branch,pick:string,whole:boolean,look?:KqLeafPattern){
 const pose=b.pose!;
 const {width,line,heading}=pose;
 const level=pick===b.key+":1"?1:pick===b.key+":0"?0:-1;
 const selected=(i:number)=>whole||level>=0&&i>(level===1?pose.upper:0);
 for(let i=1;i<line.length;i++){
  const w=(j:number)=>Math.max(1,width*(1-.14*j));
  rib(c,line[i-1],line[i],w(i-1),whole||level>=0&&i>2+2*level,w(i));
 }
 for(const l of b.leaves)if(l.pose)fan(c,l.pose,pick===l.id||selected(l.tier!),look);
 c.save();c.translate(...b.tip);c.rotate(heading);
 if(b.cut){
  c.beginPath();c.ellipse(0,0,Math.max(2,width*.46),Math.max(1.3,width*.21),-.06,0,2*Math.PI);
  c.fillStyle=b.cut.readings>2?"#b99858":"#ffdc91";c.fill();c.lineWidth=1.3;c.strokeStyle="#533616";c.stroke();
 }else{
  // Young green tissue stays visible during the first floral readings.
  const reach=tipSpan(b)*(1-.72*clamp(b.bloom));
  c.rotate(.08*Math.sin(b.tip[0]+b.index));
  for(const side of [-1,1]){
   blade(c,-Math.PI/2+side*1.26,reach*(1.15+.09*side),side*.20,side+2,selected(3));
   blade(c,-Math.PI/2+side*.94,reach*(1.36-.04*side),side*.30,side,selected(3));
   blade(c,-Math.PI/2+side*.68,reach*(1.12+.05*side),side*.13,side+1,selected(3));
   blade(c,-Math.PI/2+side*.29,reach*(side===1?.88:1),-side*.10,side+1,selected(3));
  }
 }
 c.restore();
}

export function drawAxil(c:Pen,b:Branch,n:Branch["nodes"][number],selected:boolean){
 const size=(n.status==="waking"?14+13*n.wake:n.status==="growing"?6:7+1.4*b.progress)*Math.min(1,b.progress);
 c.save();c.translate(...n.p);c.rotate(b.angle);
 for(const delta of [.08,.44,.74]){
  blade(c,-Math.PI/2+n.side*delta,size*(delta===.44?1:.72),n.side*.085,b.index+delta,selected,undefined,.12);
 }
 c.restore();
}
