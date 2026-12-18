import type {KqBedPbiCode} from "@/lib/kq-bed-pbi-reading";

type Pen=CanvasRenderingContext2D;
type Species={size:number;legs:3|4;reach:number;leg:string;joint:string};
const anatomy:Record<KqBedPbiCode,Species>={
 "CARE-ORIUS":{size:1.04,legs:3,reach:5.7,leg:"#6c5138",joint:"#aa8c61"},
 "CARE-COCCINELLA":{size:1.23,legs:3,reach:5.9,leg:"#342b28",joint:"#7f6251"},
 "CARE-APHIDIUS":{size:1.12,legs:3,reach:6.4,leg:"#765539",joint:"#c39a61"},
 "CARE-CHRYSOPERLA":{size:1.08,legs:3,reach:4.6,leg:"#775943",joint:"#b39166"},
 "CARE-PHYTOSEIULUS":{size:.82,legs:4,reach:8.1,leg:"#ae4d31",joint:"#ed9e65"},
 "CARE-SWIRSKII":{size:.76,legs:4,reach:6.8,leg:"#a28b64",joint:"#e0c895"},
 "CARE-STRATIOLAELAPS":{size:.87,legs:4,reach:7.3,leg:"#8b5b39",joint:"#c09c67"},
};

function ellipse(c:Pen,x:number,y:number,rx:number,ry:number,fill:string|CanvasGradient,angle=0){
 c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.fill();
}
function shade(c:Pen,x:number,y:number,rx:number,ry:number,colors:readonly [string,string,string],angle=0){
 const g=c.createRadialGradient(x-.32*rx,y-.46*ry,.02,x+.12*rx,y+.11*ry,.96*Math.max(rx,ry));
 g.addColorStop(0,colors[0]);g.addColorStop(.52,colors[1]);g.addColorStop(1,colors[2]);
 ellipse(c,x,y,rx,ry,g,angle);
}
function segment(c:Pen,x:number,y:number,bx:number,by:number,tx:number,ty:number,color:string,w:number){
 c.beginPath();c.moveTo(x,y);c.lineTo(bx,by);c.lineTo(tx,ty);c.lineWidth=w;c.strokeStyle=color;c.stroke();
}
function curve(c:Pen,x:number,y:number,bx:number,by:number,ex:number,ey:number,color:string,w:number){
 c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(bx,by,ex,ey);c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function grain(c:Pen,x:number,y:number,rx:number,ry:number,dark:string,light:string,n:number,seed:number){
 let state=seed>>>0;
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<n;i++){
  const t=rand()*Math.PI*2,r=Math.sqrt(rand())*.95,a=.023+rand()*.10;
  ellipse(c,x+Math.cos(t)*r*rx,y+Math.sin(t)*r*ry,a,a*.7,i%3?dark:light, t);
 }
}
function eye(c:Pen,x:number,y:number,rx:number,ry:number){
 shade(c,x,y,rx,ry,["#776055","#36261f","#140e0d"]);
 ellipse(c,x-.19,y-.21,rx*.26,ry*.19,"#e8cdb296");
}
function wings(c:Pen,side:number){
 c.save();c.scale(1,side);
 c.beginPath();c.moveTo(.4,.1);c.bezierCurveTo(-3,-.25,-8,-1.7,-9.6,-4.05);c.bezierCurveTo(-7.3,-5.7,-4,-4.9,.4,.1);c.closePath();
 const g=c.createLinearGradient(-7,-5,-5,-1);
 g.addColorStop(0,"#eef1dbae");g.addColorStop(.52,"#b2c1aa43");g.addColorStop(1,"#e5e9d896");
 c.fillStyle=g;c.fill();c.strokeStyle="#dbe4c59b";c.lineWidth=.14;c.stroke();
 curve(c,.4,.1,-5.2,-2.5,-8.7,-4.3,"#6b674b93",.17);
 curve(c,-4,-2.04,-6.0,-3.9,-6.2,-4.8,"#9f95728b",.14);
 curve(c,-5.5,-2.76,-6.0,-2.94,-8.5,-3.1,"#97916d8d",.11);
 c.restore();
}
function paintBody(c:Pen,code:KqBedPbiCode,form:"standard"|"young"|"mature"){
 c.lineCap="round";c.lineJoin="round";
 if(code==="CARE-APHIDIUS"&&form==="young"){
  shade(c,-2,0,6.1,3.8,["#ddbc7a","#b69a57","#6a532d"]);
  shade(c,4.2,0,2.4,2.0,["#c9ad6b","#937339","#614a2c"]);
  grain(c,-1,0,5,3,"#79603796","#f2da9b99",57,31432);
  return;
 }
 if((code==="CARE-ORIUS"||code==="CARE-COCCINELLA")&&form==="young"){
  const tones=code==="CARE-ORIUS"?["#efca7b","#c89653","#88523b"] as const:["#857968","#463d3a","#202023"] as const;
  const long=code==="CARE-COCCINELLA";
  for(let i=6;i>=0;i--){
   const x=3.3-i*(long?1.8:1.55),r=.95+Math.sin(i*.48)*1.48;
   shade(c,x,0,1.43,r,tones);
   if(long&&(i===1||i===4))for(const side of [-1,1])ellipse(c,x,side*r*.68,.55,.49,"#d98245");
   if(long)for(const side of [-1,1])curve(c,x,side*r,x-.43,side*(r+.51),x-.64,side*(r+.93),"#594b43",.17);
  }
  shade(c,5.08,0,1.4,1.58,tones);
  for(const side of [-1,1])eye(c,5.12,side*1.03,.44,.37);
  return;
 }
 if(code==="CARE-CHRYSOPERLA"&&form==="mature"){
  shade(c,-3,0,5.5,1.61,["#ccdf87","#78984d","#3f603a"]);
  shade(c,2.9,0,2.5,1.67,["#c4da78","#8eaa56","#4d743d"]);
  for(const side of [-1,1])wings(c,side);
  shade(c,5.44,0,1.7,1.64,["#d7e991","#9cbc59","#5d823e"]);
  for(const side of [-1,1])shade(c,5.5,side*1.1,.76,.58,["#f2cd72","#bc762b","#70401f"]);
  return;
 }
 if(code==="CARE-ORIUS"){
  shade(c,-2,0,6.6,3.8,["#7b6950","#3e3023","#181510"]);
  for(const s of [-1,1]){
   c.save();c.scale(1,s);
   c.beginPath();c.moveTo(2.45,.18);c.bezierCurveTo(-1.35,.35,-5.75,-1.9,-7.7,-1.3);
   c.quadraticCurveTo(-4.9,4.0,-.8,3.6);c.quadraticCurveTo(1.0,2.4,2.45,.18);c.closePath();
   const g=c.createLinearGradient(0,.1,-6,2.8);
   g.addColorStop(0,"#a38c64");g.addColorStop(.52,"#d4c199");g.addColorStop(1,"#514231");
   c.fillStyle=g;c.fill();c.strokeStyle="#332820";c.lineWidth=.17;c.stroke();
   curve(c,-.3,2.5,-2.8,2.3,-5,.93,"#a98b63",.24);
   curve(c,-4.12,.8,-5.5,1.05,-6.9,.66,"#dbc7ab78",.14);
   c.beginPath();c.moveTo(-3.3,2.61);c.lineTo(-5.1,2.75);c.lineTo(-4.3,1.83);c.fillStyle="#433527";c.fill();
   c.restore();
  }
  shade(c,2.6,0,2.3,2.75,["#8b745a","#45362a","#1b1612"]);
  shade(c,5.25,0,1.95,1.9,["#6d533a","#37271f","#1b130f"]);
  eye(c,5.0,-1.46,.86,.61);eye(c,5.0,1.46,.86,.61);
  grain(c,2.35,0,1.95,2.15,"#160d0946","#c0af8d86",85,3768);
  grain(c,-2,.15,4.8,2.0,"#241a1454","#f1dec278",142,376092);
  return;
 }
 if(code==="CARE-COCCINELLA"){
  shade(c,4.7,0,2.8,3.6,["#6c594d","#312620","#141010"]);
  shade(c,6.3,0,1.85,2.25,["#52443c","#282120","#120e10"]);
  for(const s of [-1,1])ellipse(c,5.0,s*2.35,1.19,.71,"#e5d4af",s*-.4);
  shade(c,-1.5,0,6.8,5.5,["#fcad70","#d65629","#641c16"]);
  curve(c,4.8,0,-1.7,.06,-8.28,.05,"#682b1d",.22);
  for(const s of [-1,1])for(const [x,y,a] of [[1.8,2.6,.83],[-1.28,3.26,.91],[-4.5,1.61,.91]])shade(c,x,y*s,a,a*.87,["#543630","#292021","#180e0d"]);
  shade(c,3.08,0,.81,.82,["#543630","#2c1d1b","#180e0d"]);
  curve(c,1.4,-3.61,-2.05,-5.7,-4.54,-3.8,"#fff4d180",.32);
  grain(c,-1.55,0,5.76,4.5,"#68211d77","#ffba874a",152,2844);
  eye(c,6.75,-1.46,.53,.42);eye(c,6.75,1.46,.53,.42);
  return;
 }
 if(code==="CARE-APHIDIUS"){
  shade(c,-.2,0,3.0,1.42,["#9f7a4e","#604325","#251a13"]);
  shade(c,-4.6,0,4.4,2.05,["#8b6445","#4c3328","#1f1615"]);
  for(const x of [-7,-5.75,-4.1,-2.5])curve(c,x,-1.43,x+.63,0,x,1.43,"#1b100d7f",.16);
  shade(c,2.15,0,2.65,2.05,["#765e46","#3c2b21","#191513"]);
  for(const s of [-1,1])wings(c,s);
  shade(c,5.33,0,1.66,1.62,["#6d513b","#342922","#140f0f"]);
  eye(c,5.55,-1.07,.92,.66);eye(c,5.55,1.07,.92,.66);
  grain(c,2.2,0,2.23,1.68,"#170d0949","#c2a16e64",80,9347);
  return;
 }
 if(code==="CARE-CHRYSOPERLA"){
  for(let i=8;i>=0;i--){
   const x=4.5-i*1.52;
   const ry=[1.92,2.33,2.63,2.75,2.47,2.12,1.72,1.18,.68][i];
   shade(c,x,0,1.49,ry,["#e6c997","#a77e53","#5e402a"]);
   if(i>0&&i<7)for(const s of [-1,1]){
    ellipse(c,x-.25,s*(ry*.65),.74,.41,"#6b463c99",s*.22);
    curve(c,x,ry*s,x+.15,s*(ry+.66),x-.53,s*(ry+.99),"#a18558b3",.16);
   }
   grain(c,x,0,1.05,ry*.78,"#754b316e","#edd29298",17,3003+i*1553);
  }
  shade(c,5.46,0,1.48,1.71,["#e1ba7f","#9b6946","#523420"]);
  for(const s of [-1,1]){
   curve(c,6.2,s*.98,8.52,s*1.56,9.20,s*.29,"#6b442b",.5);
   curve(c,6.3,s*.94,8.20,s*1.17,8.97,s*.36,"#bb8d58",.15);
   eye(c,5.9,s*1.28,.38,.32);
  }
  return;
 }
 const palettes={
  "CARE-PHYTOSEIULUS":["#f8a66c","#d76036","#8d3227"],
  "CARE-SWIRSKII":["#f4e3b4","#d0b882","#7a654b"],
  "CARE-STRATIOLAELAPS":["#d9aa70","#a57647","#543b2a"],
 } as const;
 const [hi,mid,lo]=palettes[code];
 const rib=code==="CARE-PHYTOSEIULUS"?3.06:3.58;
 c.beginPath();c.moveTo(5.2,0);
 c.bezierCurveTo(4,-rib*.75,.65,-rib,-3.15,-rib);
 c.bezierCurveTo(-8.1,-rib,-8.1,rib,-3.15,rib);
 c.bezierCurveTo(.65,rib,4,rib*.75,5.2,0);c.closePath();
 const g=c.createRadialGradient(-3.25,-1.5,.25,-2,0,7.15);
 g.addColorStop(0,hi);g.addColorStop(.59,mid);g.addColorStop(1,lo);
 c.fillStyle=g;c.fill();c.strokeStyle=lo;c.lineWidth=.17;c.stroke();
 shade(c,4.72,0,1.25,1.14,[hi,mid,lo]);
 grain(c,-1.55,-.03,4.65,rib*.72,`${lo}7d`,`${hi}a1`,140,395+code.length);
 for(const s of [-1,1]){
  curve(c,1.9,s*1.18,-.9,s*(rib*.93),-4.05,s*(rib*.74),`${hi}81`,.16);
  for(let i=0;i<5;i++){
   const x=1.6-i*1.36,y=s*(rib-.28+(i>2?-.4:0));
   curve(c,x,y,x-.15,y+s*.7,x-.75,y+s*.94,`${hi}ab`,.13);
  }
 }
}

export function createKqPbiPainter(){
 const bodies=new Map<string,HTMLCanvasElement>();
 function raster(code:KqBedPbiCode,form:"standard"|"young"|"mature"){
  const key=code+form;
  if(bodies.has(key))return bodies.get(key);
  const el=document.createElement("canvas"),ratio=8;
  el.width=24*ratio;el.height=14*ratio;
  const c=el.getContext("2d");if(!c)return;
  c.scale(ratio,ratio);c.translate(12,7);paintBody(c,code,form);bodies.set(key,el);
  return el;
 }
 return {
  paint(c:Pen,code:KqBedPbiCode,time:number,phase:number,x:number,y:number,angle:number,scale=1,form:"standard"|"young"|"mature"="standard"){
   const profile=anatomy[code];
   const larva=(code==="CARE-CHRYSOPERLA"&&form!=="mature")||(code==="CARE-COCCINELLA"&&form==="young");
   const lady=code==="CARE-COCCINELLA"&&form!=="young";
   const cocoon=code==="CARE-APHIDIUS"&&form==="young";
   const body=raster(code,form);
   c.save();c.translate(x,y);c.rotate(angle);c.scale(profile.size*scale,profile.size*scale);
   const sh=c.createRadialGradient(-1,1,.6,-1,1,9.7);
   sh.addColorStop(0,"#24180975");sh.addColorStop(.68,"#1f170946");sh.addColorStop(1,"#1f170900");
   ellipse(c,-.45,1.4,10.4,lady?6.6:4.35,sh);
   if(!cocoon)for(const side of [-1,1]){
    for(let i=0;i<profile.legs;i++){
     const hip=(larva?4.7:3.6)-i*(larva?1.64:profile.legs===4?1.72:2.86);
     const turn=(.60-i/(profile.legs-1))*8.7;
     const step=time*8.6+phase+i*Math.PI+(side===1?Math.PI:0);
     const reach=profile.reach*(i===0?1.10:1);
     const kneeX=hip+turn*.68+Math.sin(step)*.57;
     const kneeY=side*reach*.67;
     const footX=hip+turn+Math.sin(step)*1.48;
     const footY=side*(reach+Math.cos(step)*.35);
     segment(c,hip,side*.95,kneeX,kneeY,footX,footY,profile.leg,lady?.46:.39);
     curve(c,kneeX,kneeY,footX-.2,footY-.24*side,footX,footY,profile.joint,.16);
     ellipse(c,kneeX,kneeY,.23,.22,profile.joint);
    }
    if(profile.legs===3&&!larva){
     const n=code==="CARE-APHIDIUS"?5.9:lady?2.45:3.35;
     const base=lady?6.5:5.7,tip=base+n,sway=Math.sin(time*3+phase+side)*.46;
     const elbowY=side*(1.65+n*.23);
     segment(c,base,side*.76,base+n*.54,elbowY,tip,side*(2.5+n*.25)+sway,profile.leg,lady?.29:.21);
     if(lady)ellipse(c,tip,side*(2.5+n*.25)+sway,.45,.27,profile.leg,side*.38);
    }
   }
   if(body)c.drawImage(body,-12,-7,24,14);
   c.restore();
  },
  dispose(){
   for(const body of bodies.values())body.width=body.height=0;
   bodies.clear();
  },
 };
}
