import {getKqMulchQuote,type KqMulchCode,type KqMulchNutrients,type KqMulchOption,type KqMulchOrigin} from "./kq-bed-mulch";

export const KQ_TOPDRESS_CHOICES=[
 "kitchen-compost","garden-greens","coffee-compost",
 "terralba-alfalfa","terralba-nettle","terralba-horsetail","terralba-comfrey",
] as const;
export type KqTopdressMineral=keyof KqMulchNutrients;
export type KqTopdressOffer={origin:KqMulchOrigin;cents:number;minutes:number;blocked:string|null};
export type KqTopdressChoice={code:typeof KQ_TOPDRESS_CHOICES[number];nutrients:KqMulchNutrients;days:number;offers:KqTopdressOffer[]};

export function getKqTopdressChoices(options:Partial<Record<KqMulchCode,KqMulchOption>>|undefined,
 stock:Partial<Record<KqMulchCode,number>>|undefined,area:number,cash:number,work:number):KqTopdressChoice[]{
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
  return offers.length?[{code,nutrients,days:rule.days,offers}]:[];
 });
}
export function recommendKqTopdress(choices:readonly KqTopdressChoice[],element:KqTopdressMineral,missing:number){
 if(!Number.isFinite(missing)||missing<=0)return null;
 const ready=choices.flatMap(choice=>{
  const offer=choice.offers.find(x=>!x.blocked);
  return choice.nutrients[element]>0&&offer?[{choice,offer}]:[];
 });
 return ready.sort((a,b)=>
  Math.min(b.choice.nutrients[element],missing)-Math.min(a.choice.nutrients[element],missing)
  ||a.offer.cents-b.offer.cents||a.choice.days-b.choice.days||a.offer.minutes-b.offer.minutes)[0]??null;
}
