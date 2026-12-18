// Prototype privé : indices et durées fictifs, aucun barème agronomique ni bonus de concentration.
export type CanopyStage = "installation" | "croissance" | "transition" | "floraison";
export type CanopyContext = {stage:CanopyStage;vigor:number};
export type CanopyShoot = {id:string;parent:string|null;strip:0|1|2;height:number;leaves:number;tip:boolean;buds:number;wakeAt?:number};
export type CanopyState = {revision:number;slot:number;density:1|2|3;stress:number;support:"none"|"stake"|"net";nextId:number;shoots:CanopyShoot[]};
export type CanopyAction = {kind:"leaf"|"thin"|"tip";id:string}|{kind:"support";support:"stake"|"net"}|{kind:"tie";id:string;strip:0|1|2};
const clamp=(x:number)=>Math.max(0,Math.min(100,x));
export function startCanopy(density:CanopyState["density"]):CanopyState{
 return {revision:0,slot:0,density,stress:0,support:"none",nextId:4,shoots:[
  {id:"s1",parent:null,strip:1,height:2,leaves:4,tip:true,buds:2},
  {id:"s2",parent:"s1",strip:0,height:1,leaves:3,tip:true,buds:1},
  {id:"s3",parent:"s1",strip:1,height:0,leaves:3,tip:true,buds:1},
 ]};
}
export function readCanopy(state:CanopyState){
 const rows=state.shoots.map(shoot=>{
  const shade=state.shoots.filter(s=>s.strip===shoot.strip&&s.height>shoot.height).reduce((n,s)=>n+s.leaves,0);
  return {shoot,light:clamp(100-shade*(12+4*(state.density-1)))};
 });
 const lower=rows.filter(p=>p.shoot.height===0);
 return {
  leaves:state.shoots.reduce((n,s)=>n+s.leaves,0),stress:state.stress,
  lowerLight:lower.length?Math.round(lower.reduce((n,p)=>n+p.light,0)/lower.length):null,
  liveTips:state.shoots.filter(s=>s.tip).length,
  shootLight:Object.fromEntries(rows.map(p=>[p.shoot.id,p.light])),
  usefulLeaves:Math.round(rows.reduce((n,p)=>n+p.light*p.shoot.leaves,0)/100),
 };
}
export function planCanopy(state:CanopyState,action:CanopyAction,context:CanopyContext){
 const blocked=(reason:string)=>({ok:false as const,reason});
 const shoot="id" in action?state.shoots.find(s=>s.id===action.id):undefined;
 if("id" in action&&!shoot)return blocked("Ce point n’est plus disponible.");
 const live=state.shoots;
 let next:CanopyState={...state,revision:state.revision+1};
 let work=1;
 if(action.kind==="support"){
  if(state.support!=="none")return blocked("Ce bac a déjà un support.");
  work=action.support==="net"?3:1;
  next={...next,support:action.support};
 }else if(action.kind==="tie"&&shoot){
  if(action.strip<0||action.strip>2||!Number.isInteger(action.strip)||shoot.strip===action.strip)return blocked("Choisis un autre emplacement.");
  if(state.support!=="net")return blocked("Pose d’abord un filet pour répartir les branches.");
  if(context.stage==="floraison")return blocked("La branche n’est plus assez souple.");
  if(live.some(s=>s.strip===action.strip&&s.height===shoot.height))return blocked("Cet emplacement est déjà occupé à cette hauteur.");
  next={...next,shoots:live.map(s=>s.id===shoot.id?{...s,strip:action.strip}:s)};
 }else if(action.kind==="leaf"&&shoot){
  if(!shoot.leaves)return blocked("Il ne reste plus de feuille à cet endroit.");
  const leaves=live.reduce((n,s)=>n+s.leaves,0),fragile=context.stage==="installation"||context.vigor<45;
  next={...next,stress:clamp(state.stress+5+(fragile?10:0)+(leaves<6?10:0)),shoots:live.map(s=>s.id===shoot.id?{...s,leaves:s.leaves-1}:s)};
 }else if(action.kind==="thin"&&shoot){
  if(!shoot.parent)return blocked("Le tronc n’est pas une petite branche.");
  const removed=new Set([shoot.id]);
  for(const _ of live)for(const s of live)if(s.parent&&removed.has(s.parent))removed.add(s.id);
  work=2;
  next={...next,stress:clamp(state.stress+8*removed.size),shoots:live.filter(s=>!removed.has(s.id))};
 }else if(action.kind==="tip"&&shoot){
  if(!shoot.tip||shoot.wakeAt!==undefined||!shoot.buds)return blocked("Aucun départ disponible sous cette pointe.");
  if(context.stage!=="croissance"||context.vigor<45||state.stress>=55)return blocked("Pas assez de reprise avant le prochain stade.");
  if(live.length>17)return blocked("La plante a déjà beaucoup de départs à conduire.");
  work=2;
  next={...next,stress:clamp(state.stress+16),shoots:live.map(s=>s.id===shoot.id?{...s,tip:false,wakeAt:state.slot+2}:s)};
 }
 return {ok:true as const,work,before:readCanopy(state),after:readCanopy(next),next};
}
export function advanceCanopy(state:CanopyState,slot:number,context:CanopyContext):CanopyState{
 if(!Number.isSafeInteger(slot)||slot<=state.slot)return state;
 // A rattrapage spanning a change of state splits at the authoritative stage boundary.
 const stress=Math.max(0,state.stress-(slot-state.slot)*(context.vigor>=45?7:2));
 const shoots=[...state.shoots]; let nextId=state.nextId;
 const due=state.shoots.filter(s=>s.wakeAt!==undefined&&s.wakeAt<=slot).sort((a,b)=>a.wakeAt!-b.wakeAt!||a.id.localeCompare(b.id,"en"));
 for(const source of due){
  if(context.stage==="croissance"&&context.vigor<45)continue;
  const {wakeAt:_,...finished}=source;
  const count=context.stage==="croissance"?Math.min(2,source.buds,20-shoots.length):0;
  shoots[shoots.findIndex(s=>s.id===source.id)]={...finished,buds:source.buds-count};
  for(let i=0;i<count;i++){
   const strip=Math.max(0,Math.min(2,source.strip+(i===0?-1:1))) as 0|1|2;
   shoots.push({id:"s"+nextId++,parent:source.id,strip,height:source.height,leaves:1,tip:true,buds:1});
  }
 }
 return {...state,nextId,slot,stress,shoots,revision:state.revision+(slot-state.slot)};
}
