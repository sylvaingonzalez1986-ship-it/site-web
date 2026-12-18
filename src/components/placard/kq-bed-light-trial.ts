import type {KqBedTraining,KqBedTrainingTarget} from "./kq-bed-training";

export type TrialLeaf="cover"|"outer";
export type LightTrial={removed:readonly TrialLeaf[]; observations:0|1|2};
export const initialLightTrial:LightTrial={removed:[],observations:0};
export const trialLeaf=(id:string|null):TrialLeaf|null=>id==="cover"||id==="outer"?id:null;
export function removeTrialLeaf(state:LightTrial,leaf:TrialLeaf):LightTrial {
 return state.removed.includes(leaf)?state:{...state,removed:[...state.removed,leaf],observations:leaf==="cover"?0:state.observations};
}
export function observeTrialLight(state:LightTrial):LightTrial {
 return state.removed.includes("cover")&&state.observations<2?{...state,observations:(state.observations+1) as 1|2}:state;
}
export function trialLightReading(state:LightTrial){
 const newLight=state.removed.includes("cover");
 return {newLight,extent:newLight?[0,.48,1][state.observations]:0};
}

type XY=readonly [number,number];
const x0=347,y0=-303,width=286,height=429;
const toWorld=([x,y]:XY)=>({x:x0+x*width,y:y0+y*height});
export const trainingArtTop=y0;
export const trainingArtPath="/placard/sol-vivant/botanique/conduite-plant-v3.webp";
export const geometry={
 cover:{pick:[.25,.226],poly:[[0,.184],[.32,.184],[.340,.22],[.289,.247],[.226,.255],[.157,.266],[.08,.332],[0,.334]]},
 outer:{pick:[.872,.296],poly:[[.76,.281],[.813,.26],[.86,.263],[.963,.278],[.999,.305],[.997,.39],[.958,.365],[.905,.327],[.827,.333],[.78,.311]]},
 apex:{pick:[.521,.115],poly:[[.39,0],[.68,0],[.67,.074],[.599,.099],[.548,.118],[.513,.121],[.48,.112],[.455,.088],[.395,.075]]},
 bud:[.233,.515],
 riseLeft:[.502,.164],riseRight:[.532,.142],
 anchorLeft:[.309,.581],anchorRight:[.739,.563]
} as const;
export const trainingArtPoint=(id:"apex"|TrialLeaf)=>toWorld(geometry[id].pick);
export function trialArtTargets(training:KqBedTraining,light:LightTrial):KqBedTrainingTarget[]{
 const marks:KqBedTrainingTarget[]=[];
 for(const id of ["cover","outer"] as const)if(!light.removed.includes(id))marks.push({id,tool:"leaf",...toWorld(geometry[id].pick),label:id==="cover"?"Feuille au-dessus du départ":"Feuille extérieure"});
 if(!training.apex)marks.push({id:"apex",tool:"tip",...toWorld(geometry.apex.pick),label:"Pointe principale"});
 if(training.stake&&!training.tied)marks.push({id:`branch/${training.stake}`,tool:"tie",...toWorld(training.stake===-1?geometry.anchorLeft:geometry.anchorRight),label:"Rameau près du tuteur"});
 return marks;
}
function polygon(c:CanvasRenderingContext2D,points:readonly XY[]){
 for(let i=0;i<points.length;i++){const {x,y}=toWorld(points[i]);if(i)c.lineTo(x,y);else c.moveTo(x,y);}
 c.closePath();
}
export function drawKqTrialPlant(c:CanvasRenderingContext2D,img:HTMLImageElement,training:KqBedTraining,light:LightTrial,pick:string|null,show:boolean){
 if(!img.complete||!img.naturalWidth)return;
 c.canvas.dataset.trialArt="ready";
 const from=toWorld(geometry.bud),{newLight,extent}=trialLightReading(light);
 const selectedLeaf=trialLeaf(pick);
 const anchor=training.stake?toWorld(training.stake===-1?geometry.anchorLeft:geometry.anchorRight):null;
 if(anchor){
  const px=x0+width*(training.stake===-1?.20:.86);
  c.save();c.lineCap="round";
  c.beginPath();c.moveTo(px,130);c.lineTo(px,anchor.y-62);c.lineWidth=7;c.strokeStyle="#5c4d2e";c.stroke();
  c.beginPath();c.moveTo(px-1,127);c.lineTo(px-1,anchor.y-62);c.lineWidth=3;c.strokeStyle="#c1a577";c.stroke();c.restore();
 }
 if(show&&(selectedLeaf||newLight)){
  c.save();c.translate(from.x-13,y0+12);c.rotate(-.07);c.scale(46,(from.y-y0)*1.12);
  const g=c.createRadialGradient(0,.52,0,0,.52,.51);
  g.addColorStop(0,newLight?"#ffdb854d":"#dbc98821");g.addColorStop(.51,newLight?"#fbe38b24":"#dbc9880e");g.addColorStop(1,"#f8e69600");
  c.fillStyle=g;c.fillRect(-.54,0,1.08,1.06);c.restore();
 }
 c.save();c.beginPath();c.rect(x0,y0,width,height);
 for(const id of light.removed)polygon(c,geometry[id].poly);
 if(training.apex)polygon(c,geometry.apex.poly);
 c.clip("evenodd");c.drawImage(img,x0,y0,width,height);c.restore();
 const sprout=(origin:{x:number;y:number},delta:number,side:number,length:number)=>{
  const end={x:origin.x+side*length*.53,y:origin.y-length*delta};
  c.save();c.lineCap="round";c.beginPath();c.moveTo(origin.x,origin.y);c.quadraticCurveTo(origin.x+side*length*.39,origin.y-length*.30,end.x,end.y);c.strokeStyle="#788f40";c.lineWidth=1.5+length/30;c.stroke();
  // Reuse a tiny photograph-like apex from the same texture: veins, serration and colour stay consistent.
  c.translate(end.x,end.y);c.rotate(side*.38);
  const blade=9+length*.48;
  c.drawImage(img,img.naturalWidth*.456,img.naturalHeight*.020,img.naturalWidth*.16,img.naturalHeight*.064,
    -blade*.49,-blade*.76,blade,blade*.82);
  c.restore();
 };
 sprout(from,.85,-1,6+extent*29);
 if(training.apex){
  const scar=toWorld(geometry.apex.pick);
  c.fillStyle="#d8c68b";c.beginPath();c.ellipse(scar.x,scar.y,3.8,2.1,0,0,Math.PI*2);c.fill();
  if(training.apex>=2){const n=training.apex===2?15:55;sprout(toWorld(geometry.riseLeft),.96,-1,n);sprout(toWorld(geometry.riseRight),.98,1,n*.86);}
 }
 if(training.tied&&anchor){
  const px=x0+width*(training.stake===-1?.20:.86);
  c.save();c.beginPath();c.moveTo(anchor.x,anchor.y);c.quadraticCurveTo((anchor.x+px)/2,anchor.y+6,px,anchor.y);c.strokeStyle="#e1cda3";c.lineWidth=2.9;c.stroke();c.restore();
 }
 if(show&&selectedLeaf){
  c.save();c.beginPath();polygon(c,geometry[selectedLeaf].poly);c.clip();c.globalAlpha=.46;c.filter="brightness(1.38) saturate(1.35)";c.drawImage(img,x0,y0,width,height);c.restore();
  if(selectedLeaf==="cover"){
   c.save();c.beginPath();c.arc(from.x,from.y,13,0,Math.PI*2);c.lineWidth=2.1;c.setLineDash([3,5]);c.strokeStyle="#ffe087";c.stroke();c.restore();
  }
 }
}
