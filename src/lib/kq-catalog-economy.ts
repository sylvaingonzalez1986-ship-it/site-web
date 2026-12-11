/** Integer cents and explicit units. A market scenario is never a sales forecast. */
export type CatalogPack = { key: string; cents: number; contents: Record<string,number> };
export function catalogPurchasePlan(
  demand: Record<string, number>, inventory: Record<string, number>,
  singles: Record<string, CatalogPack>, shared?: CatalogPack, forceSharedFor: readonly string[] = [],
) {
  const available={...inventory};
  const items:{key:string;count:number;cents:number}[]=[];
  const need=(code:string)=>Math.max(0,(demand[code]??0)-(available[code]??0));
  const take=(pack:CatalogPack,count:number)=>{
    if(!count)return;
    for(const [code,units] of Object.entries(pack.contents))available[code]=(available[code]??0)+units*count;
    items.push({key:pack.key,count,cents:pack.cents*count});
  };
  if(shared){
    const count=Math.max(0,...forceSharedFor.map(code=>shared.contents[code]>0?Math.ceil(need(code)/shared.contents[code]):0));
    take(shared,count);
  }
  for(const [code,value] of Object.entries(demand)){
    if(!Number.isSafeInteger(value)||value<0)return null;
    const remaining=need(code);
    if(!remaining)continue;
    const pack=singles[code],size=pack?.contents[code]??0;
    if(size<=0)return null;
    take(pack,Math.ceil(remaining/size));
  }
  const left=Object.fromEntries(Object.entries(available).map(([code,stock])=>[code,stock-(demand[code]??0)]));
  return {items,cashCents:items.reduce((sum,row)=>sum+row.cents,0),left};
}
export function breakEvenWholeGrams(costCents:number,netCentsPerGram:number):number|null{
  if(!Number.isSafeInteger(costCents)||costCents<0||!Number.isSafeInteger(netCentsPerGram)||netCentsPerGram<=0)return null;
  return Math.ceil(costCents/netCentsPerGram);
}

/** Standard replacement cost; no cost allocation for jointly priced kits. */
export function standaloneUseCost(demand:Record<string,number>,singles:Record<string,CatalogPack>):number|null{
  let total=0;
  for(const [code,units] of Object.entries(demand)){
    const pack=singles[code],size=pack?.contents[code]??0;
    if(size<=0||!Number.isSafeInteger(units)||units<=0)return null;
    total+=units*pack.cents/size;
  }
  return Math.round(total);
}
