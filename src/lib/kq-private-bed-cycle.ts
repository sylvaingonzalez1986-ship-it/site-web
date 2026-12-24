/** Private rehearsal adapter, never imported by the public game. */
import type { PGlite } from "@electric-sql/pglite";
import {getKqBuddieCultivationProfile} from "./kanab-quest-buddie-cultivation";
import {kqHarvestMgCandidate} from "./kq-harvest-magnesium";
import {createKqCultureCycle,getKqCultureAgeDays,getKqCultureEventWindow} from "./kanab-quest-culture-cycle";
import {assertKqCultureCycleAction,assessKqCycleOpeningConditions,getKqCultureCycleBoundary,recordKqCultureCycleAction} from "./kanab-quest-culture-cycle-engine";
import {advanceKqStage,resolveKqStage,rollKqDice,startKqGame,type KqGameState} from "./kanab-quest-game";
import {applyKqBedFlowerProfile} from "./kq-bed-flower-profile";
import {createKqFlower} from "./kanab-quest-battle";
import {getKqWarehouseRunSnapshot,type KqWarehouseState} from "./kanab-quest-warehouse";
import type {KqMediumSnapshot} from "./kq-medium-recipes";
import type {KqStorageLot} from "./kanab-quest-storage";
import type {KqDryingTransferReceipt} from "./kanab-quest-api";

export type CycleFixture={owner:string;run:string;plan:KqWarehouseState;card:string;start:string;rootCheckpoints?:true;recyclingV3?:true};
export type CycleAction="fill"|"worms"|"worms-epigeic"|"worms-endogeic"|"worms-anecic"|"mulch"|"remove-mulch"|"sow"|"next"|"water-next"|"roll"|"resolve"|"net"|"rack"|"dry"|"finish"|"shelf"|"store";
const hour=3_600_000;
const iso=(ms:number)=>new Date(ms).toISOString();
export function privateBedCycle(db:PGlite, f:CycleFixture){
 const one=async<T>(sql:string,args:unknown[]=[]) => (await db.query<{x:T}>(sql,args)).rows[0]?.x;
 const run=()=>one<{state:KqGameState;updatedAt:string}>("SELECT jsonb_build_object('state',state,'updatedAt',updated_at::text) x FROM kq_runs WHERE id=$1 AND user_id=$2",[f.run,f.owner]);
 const time=()=>one<string>("SELECT at_time::text x FROM fixture_storage_clock");
 const setTime=(t:number)=>db.query("UPDATE fixture_storage_clock SET at_time=$1",[iso(t)]);
 const medium=(command:Record<string,unknown>|null=null,key:string|null=null)=>one<KqMediumSnapshot>("SELECT rpc_kq_medium($1,$2,$3) x",[f.owner,key,command]);
 const status=async()=>{
  const [record,soil,now,flower,lot,water]=await Promise.all([
   run(),medium(),time(),
   one<string>("SELECT id x FROM kq_flowers WHERE owner_id=$1 AND run_id=$2",[f.owner,f.run]),
   one<KqStorageLot>("SELECT state x FROM kq_storage_lots WHERE user_id=$1",[f.owner]),
   one<number>("SELECT round(kq_bed_habitat_water(r,fixture_storage_now()))::int x FROM kq_runs r WHERE id=$1",[f.run]),
  ]);
  const shelf=await one<boolean>("SELECT EXISTS(SELECT 1 FROM kq_storage_containers WHERE user_id=$1) x",[f.owner]);
  const cycle=record?.state.cultureCycle;
  const ageDays=cycle?getKqCultureAgeDays(cycle,Date.parse(now)):0;
  return {state:record?.state,ageDays,bed:soil.livingSoil?.beds.bac,cash:soil.cashCents,now,flower,lot,shelf,water};
 };
 async function action(kind:CycleAction,key:string){
  const view=await medium();
  const bed=view.livingSoil?.beds.bac;
  const revision=bed?.revision;
  const cmd={zoneId:"bac",expectedRevision:revision};
  if(kind==="fill"){if(bed)return;await medium({action:"bed-fill",zoneId:"bac",expectedArea:1,expectedCents:12900},key);return;}
  if(kind==="worms"){if(!bed)throw Error("Remplis d’abord le bac.");await medium({...cmd,action:"bed-worms",expectedCents:750},key);return;}
  if(kind==="worms-epigeic"||kind==="worms-endogeic"||kind==="worms-anecic"){
   if(!bed)throw Error("Remplis d’abord le bac.");
   await medium({...cmd,action:"bed-worms",expectedCents:750,guild:kind.slice(6)},key);return;
  }
  if(kind==="remove-mulch"){
   if(!bed)throw Error("Remplis d’abord le bac.");
   await medium({...cmd,action:"bed-mulch-remove",expectedCents:0,expectedMinutes:30},key);return;
  }
  if(kind==="mulch"){if(!bed)throw Error("Remplis d’abord le bac.");await medium({...cmd,action:"bed-mulch",material:"leaves",origin:"buy",expectedCents:500,expectedMinutes:30},key);return;}
  const stored=await run();
  const now=Date.parse(await time());
  if(kind==="sow"){
   if(stored)return;
   if(!bed)throw Error("Remplis d’abord le bac.");
   const profile=getKqBuddieCultivationProfile("HH2026-022",2);
   const cycle=createKqCultureCycle({profile,businessStartedAt:f.start,plantedAt:now,accelerated:true});
   const warehouse=getKqWarehouseRunSnapshot(f.plan,0,"bac",2,2,2,undefined,2);
   const seed=startKqGame(93051,{varietyCode:profile.buddieCode,warehouse,cultivationProfile:profile,cultureCycle:cycle,deckCodes:[],firstCultureRescue:true});
   await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,'bac',$3,$4,$5,70,$5)",[f.run,f.owner,f.card,{...seed,incidentVersion:1,...(f.rootCheckpoints?{cultureCycle:{...cycle,rootNitrogenVersion:1,rootPKVersion:1,...(f.recyclingV3?{rootMgVersion:1,rootHarvestVersion:2}: {})}}:{})},iso(now)]);
   return;
  }
  if(!stored)throw Error("Lance d’abord le semis.");
  const old=stored.state, cycle=old.cultureCycle;
  if(!cycle)throw Error("Culture de test introuvable.");
  if(kind==="shelf"){
   if(old.phase!=="complete")throw Error("Termine d’abord le lot.");
   await db.transaction(async(tx)=>{
    await tx.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[f.owner,{...f.plan,serviceZones:[...(f.plan.serviceZones??[]),{id:"bocaux",kind:"storage",deviceCode:"BROR-JARS-48",name:"Bocaux",x:1,y:7,width:1,height:1}]}]);
    await tx.query("INSERT INTO kq_storage_accounts(user_id,capacity_initialized) VALUES($1,true) ON CONFLICT DO NOTHING",[f.owner]);
    await tx.query("INSERT INTO kq_storage_containers VALUES($1,'GLASS-1L',48) ON CONFLICT DO NOTHING",[f.owner]);
   });return;
  }
  if(kind==="store"){
   const flower=await one<string>("SELECT id x FROM kq_flowers WHERE owner_id=$1 AND run_id=$2",[f.owner,f.run]);
   if(!flower)throw Error("Le lot n’a pas fini de sécher.");
   return one<KqDryingTransferReceipt>("SELECT rpc_kq_transfer_dried_lot($1,$2) x",[f.owner,flower]);
  }
  if(kind==="dry"){
   if(old.stageIndex!==5||!cycle.dryingReadyAt)throw Error("Choisis un support de séchage.");
   await setTime(Math.max(now,Date.parse(cycle.dryingReadyAt)));return;
  }
  if(kind==="next"||kind==="water-next"){
   const index=cycle.events.findIndex((e)=>e.status==="upcoming");
   if(old.stageIndex>=5||index<0||cycle.events.some(e=>e.status==="available"))throw Error("Termine le rendez-vous ouvert.");
   const at=Math.max(now, getKqCultureEventWindow(cycle,index).opensAt);
   if(kind==="water-next"){
    // Rehearsal compression: follow this bed between playable appointments.
    // These are actual watering checkpoints, not invented habitat counts.
    for(let visit=now;visit<at;visit+=2*hour){
     await setTime(visit);
     const water=await one<number>("SELECT round(kq_bed_habitat_water(r,$2))::int x FROM kq_runs r WHERE id=$1",[f.run,iso(visit)]);
     if(water<69)await db.query("SELECT kq_warehouse_care_apply_water($1,$2,$3,69,1,1)",[f.run,iso(visit),water]);
    }
   }
   await setTime(at);
   const point=getKqCultureCycleBoundary(old,at);
   if(point?.kind!=="open")throw Error("Rendez-vous indisponible.");
   if(f.rootCheckpoints){
    const changed=await one<{state:KqGameState}|null>("SELECT rpc_kq_settle_culture_cycle($1,$2,$3,$4,$5,$6,$7) x",
      [f.owner,f.run,stored.updatedAt,point.kind,point.index,point.at,point.state]);
    if(!changed)throw Error("La nouvelle lecture des racines n’a pas été enregistrée.");
   }else await db.query("UPDATE kq_runs SET state=$3,updated_at=greatest(now(),updated_at+interval '1 microsecond') WHERE id=$1 AND user_id=$2",[f.run,f.owner,point.state]);
   return;
  }
  if(old.phase==="complete")return;
  const step=kind==="net"||kind==="rack"||kind==="finish"?"advance":kind;
  assertKqCultureCycleAction(old,step,now);
  let next=recordKqCultureCycleAction(old,step==="roll"?rollKqDice(old):step==="resolve"?resolveKqStage(assessKqCycleOpeningConditions(old)):advanceKqStage(old),step,now);
  if(step==="resolve"&&old.stageIndex===4&&old.phase==="rolled"){
   next=applyKqBedFlowerProfile(next,await one("SELECT rpc_kq_bed_flower_bonus($1,$2) x",[f.owner,f.run]));
  }
  if((kind==="net"||kind==="rack")&&next.stageIndex===5)
   next={...next,...{requestedDryingMethod:kind==="rack"?"rack-wet-trim":"net-dry-trim"}};
  if(f.recyclingV3&&(kind==="net"||kind==="rack")&&next.stageIndex===5){
   const cutoff=await one<string|null>("SELECT rpc_kq_recycling_v3_cutoff($1,'bac')::text x",[f.owner]);
   const candidate=cutoff?kqHarvestMgCandidate(next,new Date(cutoff).toISOString(),true):undefined;
   if(candidate)next={...next,...{mgResidueCandidate:candidate}};
  }
  const flower=next.phase==="complete"&&!next.cultureDead?createKqFlower(next):null;
  try{await one("SELECT rpc_kq_update_run_state($1,$2,$3,$4,$5,$6) x",[f.owner,f.run,stored.updatedAt,step,next,flower?{
   varietyCode:next.varietyCode,varietyName:flower.variety,quality:next.quality,traits:flower.traits,combos:next.combos,
   battleStats:flower.stats,cannabinoidReport:flower.cannabinoidReport??null,integrityCode:flower.integrityCode,
  }:null]);}catch(e){
   throw new Error(`${kind} · ${old.stageIndex}/${old.phase}: ${(e as Error).message}`,{cause:e});
  }
 }
 return {status,action};
}
