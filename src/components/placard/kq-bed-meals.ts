import type {KqEcosystemHit,KqEcosystemScene} from "./kq-bed-ecosystem-render";
import type {KqBedPopulationGroup} from "@/lib/kq-medium-recipes";

type Pen=CanvasRenderingContext2D;
type Point={x:number;y:number};
type Group=KqBedPopulationGroup;
const ease=(t:number)=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u);};
const offset={epigeic:0,endogeic:4,anecic:7,woodlice:2,springtails:5};
const diets={
 epigeic:["Il avale des débris ramollis.","Il dépose un turricule."],
 anecic:["Il tire un débris dans sa galerie.","Il rejette de la terre mêlée de débris."],
 endogeic:["Il avale de la terre riche en humus.","Il laisse un agrégat dans sa galerie."],
 woodlice:["Il râpe la litière humide.","Il dépose une petite pelote."],
 springtails:["Il broute le mycélium.","Il laisse une pelote microscopique."]
} satisfies Record<Group,string[]>;

export function mealStage(group:Group,time:number,meal:NonNullable<KqEcosystemScene["feeding"]>){
 if(!meal.groups?.[group])return null;
 const cycle=Math.floor(time/16),t=(time-cycle*16)/10;
 const progress=(t-.84)/.76;
 const hypha=group==="springtails"&&(meal.grazed??0)>0;
 const returns=(meal.returned??0)>0;
 const action=t<.42?(group==="springtails"&&!hypha?"Il picore des débris.":diets[group][0])
   :t<.62||!returns?"Digestion des matières ingérées."
   :t<.84?diets[group][1]:progress<.28?"Les microbes respirent et rejettent du CO₂."
   :progress<.53?"L’azote peut devenir de l’ammonium."
   :"Le phosphore peut devenir du phosphate.";
 return {cycle,t,action,hypha,returns,progress};
}

function grain(c:Pen,x:number,y:number,r:number,angle:number){
 c.beginPath();c.ellipse(x,y,r,r*.75,angle,0,Math.PI*2);
 c.fillStyle="#633921";c.fill();c.strokeStyle="#291807";c.lineWidth=.48;c.stroke();
 c.beginPath();c.ellipse(x-r*.16,y-r*.27,r*.74,r*.35,angle,0,Math.PI*2);
 c.fillStyle="#b88557";c.fill();
 c.beginPath();c.ellipse(x-r*.34,y-r*.39,r*.27,r*.16,angle,0,Math.PI*2);
 c.fillStyle="#e1b987";c.fill();
}
function bite(c:Pen,group:Group,t:number,hypha:boolean){
 // Short advances with pauses between bites. The torn edge retreats into the mouth.
 const chewing=t*12,part=chewing%1;
 const left=1-ease((Math.floor(chewing)+ease(part)) / 5);
 if(left<=0)return;
 c.globalAlpha=ease(t*16)*ease(left*5);
 c.scale(left,.74+.26*left);
 if(hypha){
  c.strokeStyle="#f5e9c9";c.lineWidth=.48;c.beginPath();c.moveTo(0,0);
  c.quadraticCurveTo(4,-2,7,1);c.lineTo(11,0);c.moveTo(5,0);c.lineTo(8,-3);c.lineTo(10,-2);c.stroke();
 }else if(group==="endogeic"){
  for(let i=0;i<6;i++)grain(c,1+i*.94,Math.sin(i*4)*1.25,1.3,i);
 }else{
  c.rotate(.1*Math.sin(chewing*2*Math.PI));
  c.beginPath();c.moveTo(-.5,0);c.lineTo(3,-2.5);c.lineTo(4,-1.7);c.lineTo(6,-3.3);
  c.lineTo(9,-2.7);c.lineTo(12,-.4);c.lineTo(9,.3);c.lineTo(8,2);c.lineTo(6,1.7);c.lineTo(5,2.8);c.closePath();
  c.fillStyle="#a45523";c.fill();c.strokeStyle="#452511";c.lineWidth=.6;c.stroke();
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(6,0,11,-.6);
  c.moveTo(3,0);c.lineTo(6,-2.5);c.moveTo(5,0);c.lineTo(7,1.6);
  c.strokeStyle="#edb86c";c.lineWidth=.52;c.stroke();
 }
}

// A compressed replay of the last group meal. The server settles residues
// collectively. These examples neither count pellets nor create minerals.
export function createMealPainter(){
 const deposits=new Map<Group,Point&{cycle:number;id:string;at:string}>();
 return (c:Pen,s:KqEcosystemScene,hits:KqEcosystemHit[],time:number,selected?:string)=>{
  const meal=s.feeding;
  if(!meal){deposits.clear();return;}
  const seen=new Set<Group>();
  const chosen=hits.find(h=>h.id===selected);
  for(const h of chosen?[chosen,...hits]:hits){
   if(s.actorRefuge?.[h.id])continue;
   const group=h.id.split(":")[0] as Group;
   if(seen.has(group)||!Object.hasOwn(diets,group))continue;
   const stage=mealStage(group,time+offset[group],meal);
   if(!stage)continue;
   const {t,cycle,hypha,returns,action}=stage;
   // A springtail has no contact point during a jump. A deposited pellet
   // remains on the ground, even if another member of the group is moving.
   let d=deposits.get(group);
   if(d&&(d.cycle!==cycle||d.at!==meal.at))d=undefined;
   if(d&&d.id!==h.id&&hits.some(a=>a.id===d?.id))continue;
   if(!h.mouth&&!d)continue;
   seen.add(group);
   h.meal=action;
   const m=h.mouth,angle=m?Math.atan2(m.y-h.y,m.x-h.x):0;
   const size=(s.actorScale?.[h.id]??1)*(group==="springtails"?.33:group==="woodlice"?.8:1);
   if(t<.42&&m){
    c.save();c.translate(m.x,m.y);c.rotate(angle);c.scale(size,size);
    bite(c,group,t,hypha);c.restore();
   }
   if(!returns||t<.62)continue;
   if(!d||d.id!==h.id){
    if(!m)continue;
    const tail=h.body?.[h.body.length-1]??{x:2*h.x-m.x,y:2*h.y-m.y};
    d={x:tail.x-2*size*Math.cos(angle),y:tail.y+size,cycle,id:h.id,at:meal.at};
    deposits.set(group,d);
   }
   c.save();c.translate(d.x,d.y);c.scale(size,size);
   if(stage.progress>=0)h.deposit={x:d.x,y:d.y,progress:stage.progress};
   c.globalAlpha=1-ease((t-1.47)/.13);
   const count=group==="springtails"||group==="woodlice"?1:6;
   for(let j=0;j<count;j++){
    const r=ease((t-.62-.022*j)*21);
    if(r>0)grain(c,(j%3-1)*2.8,Math.floor(j/3)*-2.2+Math.sin(j)*.65,2.15*r*(1-.38*ease(stage.progress)),j*.42);
   }
   c.restore();
  }
 };
}

// Educational close-up only. The carbon ledger does not assay each pellet.
// Coordinates here are CSS pixels so labels remain legible across zoom levels.
export function drawMineralisation(c:Pen,deposit:Point&{progress:number},scale:number,ox:number,oy:number,dpr:number,beside:boolean,subjectLeft:boolean){
 const {progress:t}=deposit;
 const x=(deposit.x*scale+ox)/dpr,y=(deposit.y*scale+oy)/dpr;
 const w=c.canvas.width/dpr,h=c.canvas.height/dpr;
 const middle=beside?(subjectLeft?.27:.73)*w:w*.53;
 const compact=!beside&&h<590;
 const upper=beside?h*.27:compact?h*.18:h*.16;
 const lower=beside?Math.min(h*.70,h-111):compact?h*.315:h*.365;
 const spread=beside?Math.min(76,w*.105):Math.min(62,w*.147);
 const fade=ease(t*7)*(1-ease((t-.92)/.08));
 c.save();c.setTransform(dpr,0,0,dpr,0,0);
 c.lineCap="round";
 // A branching microbial halo grows out of the crumb before the mineral paths.
 for(let i=0;i<11;i++){
  const theta=i*2.4,r=(14+i%4*4)*ease(t*4-i*.035);
  c.globalAlpha=fade*(.51+.2*Math.sin(t*12+i));
  c.strokeStyle="#f6e1bb";c.lineWidth=1.1;c.beginPath();c.moveTo(x,y);
  const a=x+r*Math.cos(theta),b=y+r*Math.sin(theta);
  c.quadraticCurveTo(x+(a-x)*.35+3,y+(b-y)*.65,a,b);
  c.moveTo((x+a)/2,(y+b)/2);c.lineTo(a-6*Math.sin(theta),b+6*Math.cos(theta));
  c.stroke();
 }
 function trace(label:string,color:string,start:number,tx:number,ty:number,bend:number){
  const u=ease((t-start)/.25);
  if(!u)return;
  const cx=x+(tx-x)*.44+bend,cy=y+(ty-y)*.68;
  function point(v:number){
   const f=1-v;
   return {x:f*f*x+2*v*f*cx+v*v*tx,y:f*f*y+2*v*f*cy+v*v*ty};
  }
  const end=point(u);
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+(cx-x)*u,y+(cy-y)*u,end.x,end.y);
  c.globalAlpha=fade*.6;c.strokeStyle="#201707";c.lineWidth=3.8;c.stroke();
  c.strokeStyle=color;c.lineWidth=1.6;c.globalAlpha=fade*.95;c.stroke();
  const head=point(u*((t-start)*3%1));
  c.shadowBlur=6;c.shadowColor=color;c.fillStyle=color;
  c.beginPath();c.arc(head.x,head.y,2.7,0,Math.PI*2);c.fill();c.shadowBlur=0;
  c.globalAlpha=fade*ease((u-.48)*2);
  c.font="bold 13px system-ui";c.textAlign="center";c.textBaseline="middle";
  const length=c.measureText(label).width+16;
  c.fillStyle="#132a23";c.beginPath();c.roundRect(tx-length/2,ty-11,length,23,7);c.fill();
  c.lineWidth=1;c.stroke();c.fillStyle=color;c.fillText(label,tx,ty+.5);
 }
 trace("CO₂","#ddf6ff",.05,middle,upper,15);
 trace("Ammonium","#b5ee85",.22,middle-spread,lower,-13);
 trace("Phosphate","#ffce77",.39,middle+spread,lower,18);
 c.restore();
}
