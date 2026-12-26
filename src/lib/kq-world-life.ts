/**
 * Read-only evidence for daily world moments. No fetch, mutation, award calculation,
 * timestamp projection from browser clock, or persistence. An absent/malformed
 * source is unknown, never a zero. The owner must use the current game scope
 * (account + save generation) and monotone accepted-read sequence, not request finish order.
 */
export type KqWorldLifeSource = {
  scope: string;
  sequence: number;
  storage?: {
    serverNow: string;
    dryingTransfers?: readonly { flowerId: string; varietyName: string; units: number; readyAt: string }[];
    lots?: readonly { flowerId: string; varietyName: string; flowerStatus: string; projection: { stage: string; readyAt: string } }[];
  } | null;
  commerce?: {
    revision: number; clients: number;
    prospectedShops?: readonly { id: string; name: string; city: string }[];
  } | null;
  missions?: {
    missions: readonly { code: string; track: string; target: number; progress: number; claimed: boolean; unlocked: boolean; claimable: boolean; rewardAvailable: boolean }[];
  } | null;
};

export type KqWorldLifeKind = "drying" | "storage" | "mission" | "shop" | "clients";
export type KqWorldLifeEntry = { key: string; kind: KqWorldLifeKind; title: string; detail: string; href: string };
type Known<T> = T[] | null;
type Drying = { id:string; name:string; ready:boolean };
type Stored = { id:string; name:string; ready:boolean };
type Shop = { id:string; name:string; city:string };
type Mission = { id:string; track:string; claimable:boolean; claimed:boolean };
const id = (v:unknown): v is string => typeof v === "string" && v.trim().length > 0;
const int = (v:unknown):v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const date = (v:unknown) => typeof v === "string" ? Date.parse(v) : NaN;
const bool = (v:unknown):v is boolean => typeof v==="boolean";

/** Keep only the last accepted version per feed, never a copy of the data.
 * A failed read clears the displayed feed without lowering its version. */
export type KqWorldReadVersion = { scope: string; revision?: number; time?: number };
export function checkKqWorldRead(
  previous: KqWorldReadVersion | null,
  scope: string,
  owner: string,
  receivedOwner: string | null,
  source: { revision: unknown } | { serverNow: unknown },
): KqWorldReadVersion | null {
  if (!id(scope) || !id(owner) || receivedOwner !== owner) return null;
  const last = previous?.scope === scope ? previous : { scope };
  if ("revision" in source) {
    const revision = source.revision;
    if (!int(revision) || (last.revision !== undefined && revision < last.revision)) return null;
    return { ...last, revision };
  }
  const time = date(source.serverNow);
  if (!Number.isFinite(time) || (last.time !== undefined && time < last.time)) return null;
  return { ...last, time };
}

const safeRows = <T>(rows: unknown, map:(row:Record<string,unknown>)=>T|null, key:(row:T)=>string):Known<T> => {
  if(!Array.isArray(rows)) return null;
  const keys=new Set<string>(), result:T[]=[];
  for(const row of rows){
    if(!row || typeof row!=="object" || Array.isArray(row)) return null;
    const value=map(row as Record<string,unknown>);
    if(!value || keys.has(key(value))) return null;
    keys.add(key(value)); result.push(value);
  }
  return result;
};
const lotHref=(section:"drying"|"storage", key:string)=>`/arene/placard?view=workshop&section=${section}&flower=${encodeURIComponent(key)}`;
const missionHref=(track:string)=>`/arene/placard?view=missions&missionTrack=${encodeURIComponent(track)}`;
const shopHref=(key:string)=>`/arene/placard?view=market&section=sales&contact=${encodeURIComponent(key)}`;

export function readKqWorldLife(source:KqWorldLifeSource) {
  const valid=id(source.scope)&&int(source.sequence);
  const time=date(source.storage?.serverNow);
  const revision=int(source.commerce?.revision)?source.commerce.revision:null;
  const clients=int(source.commerce?.clients)?source.commerce.clients:null;
  const lots=Number.isFinite(time)?safeRows<Stored>(source.storage?.lots,row=>{
    const proj=row.projection as {stage?:unknown;readyAt?:unknown}|null;
    if(!id(row.flowerId)||!id(row.varietyName)||!id(row.flowerStatus)||!proj||!["curing","ready"].includes(String(proj.stage)))return null;
    // Do not infer completion from an elapsed date; the server must say ready.
    const ready=proj.stage==="ready"&&row.flowerStatus==="available";
    if(ready&&(!Number.isFinite(date(proj.readyAt))||date(proj.readyAt)>time))return null;
    return {id:row.flowerId,name:row.varietyName,ready};
  },row=>row.id):null;
  const dryingRaw=Number.isFinite(time)?safeRows<Drying>(source.storage?.dryingTransfers,row=>
    id(row.flowerId)&&id(row.varietyName)&&int(row.units)&&row.units>0&&Number.isFinite(date(row.readyAt))
      ?{id:row.flowerId,name:row.varietyName,ready:date(row.readyAt)<=time}:null,row=>row.id):null;
  // A transfer shown in storage must not also appear at the dryer. Both lists
  // are required to know whether a transferable record is truly outstanding.
  const drying=lots!==null&&dryingRaw!==null?dryingRaw.filter(row=>!lots.some(lot=>lot.id===row.id)):null;
  const shops=revision!==null?safeRows<Shop>(source.commerce?.prospectedShops,row=>
    id(row.id)&&id(row.name)&&id(row.city)?{id:row.id,name:row.name,city:row.city}:null,row=>row.id):null;
  const missions=safeRows<Mission>(source.missions?.missions,row=>{
    if(!id(row.code)||!id(row.track)||!int(row.target)||row.target===0||!int(row.progress)||
      !bool(row.claimed)||!bool(row.claimable)||!bool(row.unlocked)||!bool(row.rewardAvailable))return null;
    return {id:row.code,track:row.track,claimed:row.claimed,
      claimable:!row.claimed&&row.claimable&&row.unlocked&&row.rewardAvailable&&row.progress>=row.target};
  },row=>row.id);
  const available:KqWorldLifeEntry[]=[];
  if(valid){
    for(const row of drying??[]) if(row.ready) available.push({key:`drying:${row.id}`,kind:"drying",title:"Lot prêt à transférer",detail:row.name,href:lotHref("drying",row.id)});
    for(const row of lots??[]) if(row.ready) available.push({key:`storage:${row.id}`,kind:"storage",title:"Affinage terminé",detail:row.name,href:lotHref("storage",row.id)});
    for(const row of missions??[]) if(row.claimable) available.push({key:`mission:${row.id}`,kind:"mission",title:"Récompense à récupérer",detail:"Mission validée par le jeu",href:missionHref(row.track)});
  }
  return {valid,scope:source.scope,sequence:source.sequence,time,revision,clients,drying,lots,shops,missions,available};
}
export type KqWorldLifeSnapshot = ReturnType<typeof readKqWorldLife>;

/** De-duplicate only exact identities already offered elsewhere in the quarter.
 * The daily "ready:N" market count has no storage flower identity, so it
 * cannot suppress unrelated maturation receipts. */
export function kqWorldLifeOmitKeys({missionKeys=[],pinnedMission,lotKeys=[],primaryFlowerId}:{
  missionKeys?: readonly string[]; pinnedMission?:string|null; lotKeys?: readonly string[]; primaryFlowerId?:string;
}):string[] {
  const keys=new Set(missionKeys);
  if(pinnedMission){keys.add("mission:"+pinnedMission);keys.add("claimed:"+pinnedMission);}
  for(const key of lotKeys){
    if(key.startsWith("exposed:")||key.startsWith("matured:"))keys.add("storage:"+key.slice(key.indexOf(":")+1));
  }
  if(primaryFlowerId)keys.add("storage:"+primaryFlowerId);
  return [...keys];
}

/** Remove an announcement when its confirming source disappears. A later
 * successful read may establish a new baseline, never revive a cached notice. */
export function retainKqWorldLifeChanges(entries:readonly KqWorldLifeEntry[],snapshot:KqWorldLifeSnapshot):KqWorldLifeEntry[] {
  return entries.filter(entry => {
    if(entry.kind==="drying")return snapshot.drying!==null&&snapshot.available.some(item=>item.key===entry.key);
    if(entry.kind==="storage")return snapshot.lots!==null&&snapshot.available.some(item=>item.key===entry.key);
    if(entry.kind==="shop")return snapshot.shops?.some(shop=>("shop:"+shop.id)===entry.key)===true;
    if(entry.kind==="clients")return snapshot.clients!==null&&entry.key===("clients:"+snapshot.revision);
    if(entry.key.startsWith("claimed:"))return snapshot.missions?.some(mission=>mission.claimed&&("claimed:"+mission.id)===entry.key)===true;
    return snapshot.missions!==null&&snapshot.available.some(item=>item.key===entry.key);
  });
}

/** An older source cannot become the reference for a following update. Keep
 * other source families intact, but require a new accepted baseline for the
 * regressed source before announcing further changes. */
export function nextKqWorldLifeBaseline(previous:KqWorldLifeSnapshot|null,current:KqWorldLifeSnapshot):KqWorldLifeSnapshot {
  if(!previous?.valid || previous.scope!==current.scope)return current;
  const olderStorage=Number.isFinite(previous.time)&&Number.isFinite(current.time)&&current.time<previous.time;
  const olderCommerce=previous.revision!==null&&current.revision!==null&&current.revision<previous.revision;
  return {...current,
    ...(olderStorage ? {
      time: NaN, drying: null, lots: null,
      available: current.available.filter(row => row.kind !== "storage" && row.kind !== "drying"),
    } : {}),
    ...(olderCommerce?{revision:null,shops:null,clients:null}:{}),
  };
}

/** Only confirmed, named transitions in successive accepted snapshots. The very
 * first read (including after a reload / background resume) is never an event.
 * Missing source in either snapshot also cannot create an event. No reward amount
 * is inferred from mission catalog: a claim's amount belongs to its actual receipt. */
export function confirmedKqWorldLifeChanges(previous:KqWorldLifeSnapshot|null,current:KqWorldLifeSnapshot):KqWorldLifeEntry[] {
  if(!previous?.valid||!current.valid||previous.scope!==current.scope||current.sequence<=previous.sequence)return [];
  const result:KqWorldLifeEntry[]=[];
  if(Number.isFinite(previous.time)&&Number.isFinite(current.time)&&current.time>previous.time){
    for(const kind of ["drying","storage"] as const){
      const before=kind==="drying"?previous.drying:previous.lots;
      const after=kind==="drying"?current.drying:current.lots;
      if(before===null||after===null)continue;
      for(const row of after){
        if(!row.ready||before.find(old=>old.id===row.id)?.ready!==false)continue;
        const entry=current.available.find(item=>item.key===`${kind}:${row.id}`);
        if(entry)result.push(entry);
      }
    }
  }
  if(previous.revision!==null&&current.revision!==null&&current.revision>previous.revision){
    if(previous.shops!==null&&current.shops!==null){
      const old=new Set(previous.shops.map(row=>row.id));
      for(const row of current.shops)if(!old.has(row.id))result.push({key:`shop:${row.id}`,kind:"shop",title:"Nouveau contact boutique",detail:`${row.name} · ${row.city}`,href:shopHref(row.id)});
    }
    if(previous.clients!==null&&current.clients!==null&&current.clients>previous.clients){
      const delta=current.clients-previous.clients;
      result.push({key:`clients:${current.revision}`,kind:"clients",title:"Clientèle en progression",detail:`+ ${delta.toLocaleString("fr-FR")} (solde de clients)`,href:"/arene/placard?view=market&section=sales"});
    }
  }
  if(previous.missions!==null&&current.missions!==null){
    for(const row of current.missions){
      const old=previous.missions.find(mission=>mission.id===row.id);
      if(!old)continue;
      if(row.claimed&&!old.claimed) result.push({key:`claimed:${row.id}`,kind:"mission",title:"Récompense déjà acquise",detail:"Réclamation confirmée · aucun gain supplémentaire",href:missionHref(row.track)});
      else if(row.claimable&&!old.claimable&&!old.claimed){
        const entry=current.available.find(item=>item.key===`mission:${row.id}`);if(entry)result.push(entry);
      }
    }
  }
  return result;
}
