import {getKqMulchCultureDays,getKqMulchQuote,type KqMulchCode,type KqMulchNutrients,type KqMulchOption,type KqMulchOrigin} from "./kq-bed-mulch";

export const KQ_TOPDRESS_CHOICES=[
 "kitchen-compost","garden-greens","coffee-compost",
 "terralba-alfalfa","terralba-nettle","terralba-horsetail","terralba-comfrey",
] as const;
export type KqTopdressMineral=keyof KqMulchNutrients;
export type KqTopdressOffer={origin:KqMulchOrigin;cents:number;minutes:number;blocked:string|null};
export type KqTopdressChoice={code:typeof KQ_TOPDRESS_CHOICES[number];nutrients:KqMulchNutrients;days:number;releaseShape?:number;offers:KqTopdressOffer[]};

export function getKqTopdressChoices(options:Partial<Record<KqMulchCode,KqMulchOption>>|undefined,
 stock:Partial<Record<KqMulchCode,number>>|undefined,area:number,cash:number,work:number,fast=false):KqTopdressChoice[]{
 if(!Number.isSafeInteger(area)||area<1)return [];
 return KQ_TOPDRESS_CHOICES.flatMap(code=>{
  const rule=options?.[code],nutrients=rule?.nutrients;
  if(!rule||!nutrients||!Object.values(nutrients).every(n=>Number.isSafeInteger(n)&&n>=0))return [];
  const offers=(["stock","collect","buy"] as const).flatMap(origin=>{
   if(origin==="stock"&&(stock?.[code]??0)<area)return [];
   const q=getKqMulchQuote(rule,area,origin);
   if(!q)return [];
   return [{origin,...q,blocked:q.cents>cash?"Budget insuffisant":q.minutes>work?"Temps insuffisant":null}];
  });
  return offers.length?[{code,nutrients,days:getKqMulchCultureDays(rule,fast),releaseShape:rule.releaseShape,offers}]:[];
 });
}
/** Project a new deposit, never a credit. The RPC clocks exposure at 25%
 * in dry/unknown conditions and up to 100% in favourable conditions. */
export function estimateKqTopdressRelease(choice:KqTopdressChoice,daysToReading:number,dry=false):KqMulchNutrients|null {
 const {days,nutrients,releaseShape:shape}=choice;
 if(!Number.isFinite(daysToReading)||!Number.isFinite(days)||days<=0||
    shape===undefined||!Number.isFinite(shape)||shape<=0)return null;
 const t=Math.max(0,Math.min(1,daysToReading*(dry ? .25 : 1)/days));
 const release=(amount:number,lag:number)=>Math.floor(amount*Math.pow(Math.max(0,(t-lag)/(1-lag)),shape));
 return {n:release(nutrients.n,.15),p:release(nutrients.p,.10),k:release(nutrients.k,0)};
}
export function recommendKqTopdress(choices:readonly KqTopdressChoice[],element:KqTopdressMineral,missing:number,
 daysToReading?:number|null,dry=false){
 if(!Number.isFinite(missing)||missing<=0||daysToReading===null)return null;
 const ready=choices.flatMap(choice=>{
  const offer=choice.offers.find(x=>!x.blocked);
  // Only an explicit catalogue comparison uses the full-life totals.
  const estimated=daysToReading===undefined?choice.nutrients:estimateKqTopdressRelease(choice,daysToReading,dry);
  const amount=estimated?.[element];
  return amount!==undefined&&amount>0&&offer?[{choice,offer,amount}]:[];
 });
 return ready.sort((a,b)=>
  Math.min(b.amount,missing)-Math.min(a.amount,missing)
  ||a.offer.cents-b.offer.cents||a.offer.minutes-b.offer.minutes||a.choice.days-b.choice.days)[0]??null;
}

/** Match the *surface* exposure in kq_bed_topdress_work. Galleries can help
 * the roots but do not enter this particular air calculation. The SQL dry
 * flag means every pocket is below 38. A surface at 42 already excludes it. */
export function getKqTopdressSurface(h?:{active?:boolean;structure?:number;pockets?:{water?:readonly number[]}|null;dryNow?:boolean}|null){
 const water=h?.pockets?.water?.[0],structure=h?.structure;
 if(h?.active===false||water==null||!Number.isInteger(water)||water<0||water>100||
    structure==null||!Number.isFinite(structure))return {slow:true,reason:"Surface non mesurée"};
 if(water<42)return {slow:true,reason:"Surface sèche"};
 if(water>=90)return {slow:true,reason:"Surface saturée"};
 if(structure-Math.round(Math.max(0,water-65)*1.5)<30)return {slow:true,reason:"Surface peu aérée"};
 return {slow:false,reason:null};
}

const minerals=["n","p","k"] as const;
/** Show a trade-off, never replace the player's choice. Cap each dimension
 * at the actual gap. Surplus of one element cannot offset another. */
export function getKqTopdressAlternative(choices:readonly KqTopdressChoice[],primary:ReturnType<typeof recommendKqTopdress>|null,
 gap:KqMulchNutrients|null|undefined,days:number|null|undefined,slow=false){
 if(!primary||!gap||days==null||primary.offer.blocked||!minerals.every(k=>Number.isSafeInteger(gap[k])&&gap[k]>=0))return null;
 const first=estimateKqTopdressRelease(primary.choice,days,slow);
 if(!first)return null;
 const alternatives=choices.flatMap(choice=>{
  if(choice.code===primary.choice.code)return [];
  const offer=choice.offers.find(x=>!x.blocked);
  if(!offer||offer.origin!==primary.offer.origin||offer.minutes!==primary.offer.minutes||offer.cents!==primary.offer.cents)return [];
  const release=estimateKqTopdressRelease(choice,days,slow);
  if(!release)return [];
  const gain={n:0,p:0,k:0};
  for(const k of minerals)gain[k]=Math.min(gap[k],release[k])-Math.min(gap[k],first[k]);
  if(minerals.some(k=>gain[k]<0)||!minerals.some(k=>gain[k]>0))return [];
  const covered=minerals.filter(k=>gap[k]>0&&release[k]>=gap[k]).length;
  return [{choice,offer,gain,covered}];
 });
 return alternatives.sort((a,b)=>b.covered-a.covered||a.choice.days-b.choice.days)[0]??null;
}
