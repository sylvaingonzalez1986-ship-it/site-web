import {KQ_LEGACY_GAME_DAY_MS, kqGameElapsedMs} from "@/lib/kanab-quest-game-clock";

type Pen=CanvasRenderingContext2D;
const {sin,cos,PI,max,min}=Math;
const sat=(u:number)=>max(0,min(1,u));
const smooth=(u:number)=>sat(u)**2*(3-2*sat(u));
const surface=(x:number)=>124+4.4*sin(.024*x)+3.6*sin(.059*x)+1.4*sin(.241*x);
function rand(seed:number){let n=seed>>>0;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}
/** Display only. The first reading starts at 08:00 on the artistic dial.
 * Never infer the actual light exposure of a plant or mutate a clock. */
export function kqBedArtHour(cycle:{plantedAt:string;spedUpAt?:string}|undefined,at?:number) {
 if(!cycle||at===undefined||!Number.isFinite(at))return;
 const start=Date.parse(cycle.plantedAt),cut=cycle.spedUpAt?Date.parse(cycle.spedUpAt):Infinity;
 if(!Number.isFinite(start)||Number.isNaN(cut)||at<start)return;
 return (8+24*kqGameElapsedMs(start,at,cut)/KQ_LEGACY_GAME_DAY_MS)%24;
}
function light(hour?:number){
 const h=Number.isFinite(hour)?hour!:12;
 const altitude=sin((h-6)*PI/12);
 return {day:smooth((altitude+.31)/.85),dusk:Math.exp(-((altitude-.13)**2)/.085),x:500+355*sin((h-12)*PI/12)};
}
function haze(c:Pen,x:number,y:number,r:number,a:string,b:string){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,a);g.addColorStop(1,b);
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function lens(c:Pen,x:number,y:number,w:number,h:number,t:number,color:string){
 c.beginPath();c.ellipse(x,y,w,h,t,0,PI*2);c.fillStyle=color;c.fill();
}
// Sky is behind all specimens, with enough contrast for a young seedling.
export function kqBedSky(c:Pen,hour:number|undefined,t:number,seed:number){
 if(hour===undefined)return;
 const {day,dusk,x}=light(hour);
 c.save();c.beginPath();c.rect(0,-510,1000,655);c.clip();
 const evening=c.createLinearGradient(0,-340,0,141);
 evening.addColorStop(0,'#392c54');evening.addColorStop(.54,'#934b59');evening.addColorStop(.83,'#ffb25f');evening.addColorStop(1,'#365441');
 c.globalAlpha=.72*dusk;c.fillStyle=evening;c.fillRect(0,-510,1000,660);
 c.globalAlpha=.79*(1-day);
 const night=c.createLinearGradient(0,-356,0,148);
 night.addColorStop(0,'#061328');night.addColorStop(.46,'#0b2440');night.addColorStop(.87,'#205364');night.addColorStop(1,'#152d34');
 c.fillStyle=night;c.fillRect(0,-510,1000,660);
 c.globalAlpha=.6*day+.24*dusk;
 haze(c,x,-185,378,'#ffedabb8','#f4be5c00');
 c.globalAlpha=.2*(1-day);haze(c,697,-188,279,'#b0e5ffbd','#77cbe500');
 const rng=rand(seed+434);
 // Occluded edges frame the specimen without competing with its silhouette.
 for(const side of [0,1]){
  c.save();if(side){c.translate(1000,0);c.scale(-1,1)}
  c.globalAlpha=.23+.17*(1-day);
  for(let i=0;i<13;i++){
   const h=50+rng()*122,x0=-36+rng()*243,bend=rng()*92-28,w=6+rng()*15;
   c.beginPath();c.moveTo(x0-10,149);c.quadraticCurveTo(x0+bend*.28-w,149-h*.71,x0+bend,149-h);
   c.quadraticCurveTo(x0+bend*.24+w,149-h*.56,x0+4,149);
   c.fillStyle=i%3?'#0c332f':'#244e3a';c.fill()
  }
  c.restore();
 }
 c.globalAlpha=day*.14+dusk*.10;
 for(let j=0;j<4;j++){
  const cx=x-164+97*j,w=43+j*13;
  c.save();c.transform(1,0,(x-500)*-.0014,1,0,0);
  const g=c.createLinearGradient(cx,0,cx+w,0);g.addColorStop(0,'#fffada00');g.addColorStop(.35,'#fff4bf');g.addColorStop(1,'#ffe9a000');
  c.fillStyle=g;c.fillRect(cx,-456,w,588);c.restore();
 }
 for(let i=0;i<55;i++){
  const vx=rng()*1000,vy=rng()*410-305,k=rng(),a=rng()*6.28+.28*t;
  const px=vx+4.2*cos(a),py=vy+8*sin(a*.74);
  c.globalAlpha=(.1+.68*k*k)*(.55+.4*sin(a*.81)**2);
  if(k>.76)haze(c,px,py,4+k*6,'#ffe08864','#fff9bd00');
  lens(c,px,py,.55+1.25*k,.47+1.18*k,0,day>.4?'#fff5b4':'#c6fce3');
 }
 c.restore()
}
export function kqBedShade(c:Pen,hour:number|undefined,shoot:number|undefined,ollax?:number){
 if(hour===undefined)return;
 const {day,dusk,x}=light(hour);
 c.save();
 const sh=c.createLinearGradient(0,-260,0,445);
 sh.addColorStop(0,'#161334ba');sh.addColorStop(.52,'#0b1c39a6');sh.addColorStop(.68,'#1129447b');sh.addColorStop(1,'#1c173133');
 c.globalAlpha=.84*(1-day);c.fillStyle=sh;c.fillRect(0,-440,1000,960);
 c.globalAlpha=dusk*.18;
 const wash=c.createLinearGradient(0,-265,0,254);
 wash.addColorStop(0,'#fa934d00');wash.addColorStop(.69,'#ff9845');wash.addColorStop(1,'#cc612100');
 c.fillStyle=wash;c.fillRect(0,-296,1000,566);
 c.globalAlpha=.29*day;
 const dx=(500-x)/350;
 const shadow=(x0:number,w:number,reach:number)=>{
  c.save();c.translate(x0,126);c.scale(1,.17);
  haze(c,dx*reach,0,w,'#1d0c0a','#27150800');c.restore()
 };
 if(shoot&&shoot>0){const u=Math.sqrt(shoot);shadow(500,28+u*151,u*105)}
 if(ollax!==undefined)shadow(ollax,85,54);
 c.restore()
}
export function kqBedSeed(c:Pen,roots:number) {
 const z=sat((roots-.012)*22);
 c.save();c.translate(500,123);c.rotate(-.53);
 for(const dir of [-1,1]){
  c.save();c.translate(dir*z*3,-z);c.rotate(dir*z*.48);
  c.scale(dir,1);
  const g=c.createLinearGradient(0,-6,5,4);
  g.addColorStop(0,'#f5cb91');g.addColorStop(.38,'#a66838');g.addColorStop(1,'#482417');
  c.beginPath();c.moveTo(-.25,-8);c.bezierCurveTo(8,-5,9,6,.1,8);c.lineTo(.9,3);c.lineTo(.03,.6);c.lineTo(1,-2);c.closePath();
  c.fillStyle=g;c.fill();c.strokeStyle='#342011';c.lineWidth=.76;c.stroke();c.clip();
  for(let n=0;n<6;n++){
   c.beginPath();c.moveTo(6,n*2-6);c.quadraticCurveTo(3,n*2-6,1,n*2-9);
   c.strokeStyle=n%2?'#4c230fc0':'#fbe1a58f';c.lineWidth=.73;c.stroke()
  }
  c.restore();
 }
 if(z>.1)lens(c,0,-1,1.3*z,4.7*z,0,'#ffedb3');
 c.restore()
}
/** Art-only capillary fronts. Every painted drop stays inside a layer that
 * gained water in the observation. No readout is inferred from its location. */
export function kqBedInfiltration(c:Pen,t:number,bands:readonly number[]|undefined,seed:number) {
 if(!(t>0&&t<1)||!bands?.some(n=>n>0))return;
 c.save();
 for(let row=0;row<3;row++){
  if(!(bands[row]>0))continue;
  const r=rand(seed+33*row),y0=125+row*395/3,u=sat((t-row*.18)/.63),end=y0+smooth(u)*131.5,amp=min(1,bands[row]/24);
  if(!u)continue;
  c.save();c.beginPath();c.rect(0,y0,1000,395/3);c.clip();
  c.globalAlpha=amp*sin(PI*t)*(row?.19:.54);
  for(let j=0;j<27;j++){
   const x=j*39+r()*29;
   const len=min(131.5,(end-y0)*(.62+r()*.65));
   if(len<.1)continue;
   c.save();c.translate(x,y0);c.scale(1,len/54);
   haze(c,0,0,55,'#1b2435a0','#09263000');c.restore();
  }
  const m=c.getTransform?.();
  for(let j=0;j<96;j++){
   const x=r()*1010-5,a=6*r(),y=y0+(end-y0)*(.26+.72*r()),w=.37+r()*1.03;
   if(m?.a&&((x+18)*m.a+m.e<0||(x-18)*m.a+m.e>c.canvas.width))continue;
   const px=(q:number)=>x+5*sin(q*.14+a)+2*sin(q*.53+a);
   const from=max(row?y0:surface(x)+4,y-8-20*sin(PI*u));
   if(y<=from||u>=1)continue;
   c.globalAlpha=sin(PI*u)*amp*(.3+.46*sin(a)**2);
   c.beginPath();
   for(let q=from;q<y;q+=.85)c.lineTo(px(q),q);
   c.strokeStyle='#193343a8';c.lineWidth=w*2.7;c.stroke();
   c.strokeStyle='#82d5eb';c.lineWidth=w*.72;c.stroke();
   lens(c,px(y),y,w,w*1.6,-.12,'#8bd5e6');
   lens(c,px(y)-.32*w,y-.55*w,.44*w,.7*w,-.2,'#eeffff')
  }
  c.restore()
 }
 c.restore()
}
