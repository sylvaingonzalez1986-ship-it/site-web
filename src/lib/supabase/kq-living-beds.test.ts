import { PGlite } from "@electric-sql/pglite";
import { mkdtempSync,readFileSync,rmSync,writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { afterAll,beforeAll,expect,it,vi } from "vitest";
import { openPlacardIsolatedPostgres } from "../../../scripts/lib/placard-isolated-postgres.mjs";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import { KQ_MEDIUM_ACCOUNT,getKqBedCyclesBeforeFeed,getKqBedMixVolume,isKqSameBedDosage,parseKqMediumRequest,type KqBedArthropodLife,type KqBedHabitat,type KqBedMixQuote,type KqBedWormLife,type KqMediumSnapshot } from "../kq-medium-recipes";

import { POST as postStorage } from "@/app/api/arena/placard/storage/route";
import { GET as getMedium, POST as postMedium } from "@/app/api/arena/placard/warehouse/medium/route";
import { privateBedCycle, type CycleFixture } from "../kq-private-bed-cycle";
import type { KqStorageLot } from "../kanab-quest-storage";
import type { KqDryingTransferReceipt } from "../kanab-quest-api";
import { applyKqPlayerRunAction,applyKqRunAction } from "./kanab-quest-backend";
import { createKqIndoorIncidents } from "./kq-indoor-incidents";
import { kqSettledIncidentRuns } from "../kanab-quest-incident-schedule";
import { isKqIncidentState } from "../kanab-quest-incidents";
import { startKqGame,type KqGameState } from "../kanab-quest-game";
import { getKqBuddieCultivationProfile } from "../kanab-quest-buddie-cultivation";
import { kqSoloDryingTransferReadyAt } from "../kq-drying-method";
import { createKqCultureCycle } from "../kanab-quest-culture-cycle";
import { kqBedFoliage } from "../kq-bed-foliage";
import { isKqBedResources,type KqBedResources } from "../kq-bed-resources";
import { createKqWarehouseStarter,getKqWarehouseQuote,getKqWarehouseRunSnapshot } from "../kanab-quest-warehouse";

const rehearsal=vi.hoisted(()=>({client:vi.fn(),session:vi.fn(),now:""}));
vi.mock("./admin",()=>({createSupabaseServiceClient:rehearsal.client}));
vi.mock("./kanab-quest-culture-cycle-backend",()=>({settleKqCultureCycles:async()=>({serverNow:rehearsal.now,businessStartedAt:null})}));
vi.mock("./kanab-quest-staff-backend",()=>({settleKqStaffIfAvailable:async()=>undefined}));

vi.mock("@/lib/customer-backend",()=>({getCurrentCustomerSessionByBackend:rehearsal.session}));
vi.mock("@/lib/kanab-quest-player-request-access",()=>({isKqGameRequestEnabled:async()=>true}));
vi.mock("@/lib/security-rate-limit",()=>({getRequestIp:()=>"127.0.0.1",
 hitRateLimit:async()=>({allowed:true,retryAfterSeconds:0}),logRateLimitRejection:vi.fn()}));

const database=mkdtempSync(join(tmpdir(),"kq-bac-stock-"));
let db: PGlite;
let native: Awaited<ReturnType<typeof openPlacardIsolatedPostgres>> | undefined;
const onNative = process.env.KQ_TEST_POSTGRES_NATIVE === "1";
const concurrent = () => {
 if (!native) throw new Error("Missing isolated PostgreSQL");
 return native.open() as unknown as PGlite;
};
const user=randomUUID(), other=randomUUID();
const zones=[
 {id:"bac",name:"Bac",active:true,x:3,y:4,width:1,height:1,optionCodes:["SIM-SUBSTRATE-01"]},
 {id:"table",name:"Table",active:true,x:7,y:4,width:1,height:1,optionCodes:["SIM-SUBSTRATE-02"]},
];
const layout={version:1,floor:{columns:10,rows:10},zones,stationPlacements:[]};
const read=(name:string)=>readFileSync(`supabase/migrations/${name}.sql`,"utf8");
async function call(command?:object,key:string|null=command?randomUUID():null,id:string=user,session=db){
 return (await session.query<{s:KqMediumSnapshot}>("SELECT rpc_kq_medium($1,$2,$3) s",[id,key,command??null])).rows[0].s;
}
const bed=async()=>(await call()).livingSoil!.beds.bac;
async function sow(zone="bac",id=user){
 const run=randomUUID();
 const state={warehouse:{activeAreaM2:1,preparationVersion:2},warehousePreparations:{[zone]:{used:{}}},stageIndex:1,phase:"prepare"};
 await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,$3,$4,now(),75,now())",[run,id,zone,state]);
 return run;
}
const finish=async(run:string)=>db.query("UPDATE kq_runs SET status='completed' WHERE id=$1",[run]);
const fill={action:"bed-fill",zoneId:"bac",expectedArea:1,expectedCents:12900};

beforeAll(async()=>{
 if(onNative){
  native=await openPlacardIsolatedPostgres({acceptJsonText:true});
  db=concurrent();
 }else db=new PGlite(database);
 await installWarehouseCareFixture(db,{cleaning:true,network:true});

 const calendar=read("20261205001600_kq_culture_play_windows");
 for(const fn of ["kq_retime_culture_deadline","kq_game_elapsed_deadline","kq_game_elapsed_seconds"]){
  const def=calendar.match(new RegExp("CREATE FUNCTION public\\."+fn+"\\([\\s\\S]*?\\$\\$;"))?.[0];
  if(!def)throw new Error("Missing "+fn);
  await db.exec(def);
 }
 await db.exec("CREATE FUNCTION rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS $$SELECT now()-interval '1 day'$$");
 for(const n of ["20261208000700_kq_medium_recipes","20261208000400_kq_tco_workbench","20261208000800_kq_seed_kit_recipes","20261208000900_kq_passive_olla","20261208001100_kq_terralba_containers","20261208001700_kq_terralba_biochar"])
  await db.exec(read(n));
 await db.exec(read("20261209000100_kq_living_beds"));
 await db.exec(read("20261209000200_kq_living_bed_blends"));
 await db.exec(read("20261209000300_kq_bed_capacity_guidance"));
 await db.exec(read("20261211162200_kq_bed_shop_kit_quantity"));
 for(const id of [user,other]){
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,layout]);
 }
},30000);
afterAll(async()=>{try{if(native)await native.close();else await db?.close();}finally{rmSync(database,{recursive:true,force:true});}});

it("parses exact commands and never trusts a client-supplied volume",()=>{
 const key=randomUUID();
 expect(parseKqMediumRequest({...fill,requestKey:key,volumeMl:1})?.command).toEqual(fill);
 expect(parseKqMediumRequest({...fill,requestKey:key,expectedCents:0})).not.toBeNull();
 expect(parseKqMediumRequest({action:"bed-feed",requestKey:key,zoneId:"bac",expectedRevision:-1})).toBeNull();
});
it("only fills a saved bac, quotes actual stock, leaves private inventories intact and cannot debit twice",async()=>{
 const payment=randomUUID();
 await expect(call({...fill,zoneId:"table"},payment)).rejects.toThrow("kq_bed_unavailable");
 await expect(call({...fill,expectedArea:2},payment)).rejects.toThrow("kq_bed_plan_changed");
 await db.query("INSERT INTO kq_medium_ingredient_stock VALUES($1,'TERREAUH10',12500)",[user]);
 await expect(call({...fill,expectedCents:1},payment)).rejects.toThrow("kq_medium_price");
 expect((await call(fill,payment)).cashCents).toBe(187100);
 const repeated=await call(fill,payment);
 expect(repeated.cashCents).toBe(187100);
 expect(repeated.inventory.TERREAUH10).toBe(12500);
 expect(repeated.livingSoil!.beds.bac).toMatchObject({volumeMl:250000,reserve:3,cycles:0,careDue:false});
 expect((await call(undefined,null,other)).livingSoil!.beds).toEqual({});
 await expect(call(fill)).rejects.toThrow("kq_bed_already");
 await expect(call({action:"reserve-pots",zoneId:"bac",model:"root-brown-38",expectedArea:1})).rejects.toThrow("kq_bed_already");
});
it("keeps a legacy pot culture, forces tidy after harvest, and reuses the same soil",async()=>{
 await db.query("INSERT INTO kq_pot_stock VALUES($1,'gron-black-4',1)",[other]);
 await call({action:"reserve-pots",zoneId:"bac",model:"gron-black-4",expectedArea:1},undefined,other);
 await expect(call(fill,undefined,other)).rejects.toThrow("kq_bed_plan_changed");
 const legacy=await sow("bac",other);
 expect((await db.query("SELECT warehouse_pot_model AS code FROM kq_runs WHERE id=$1",[legacy])).rows).toEqual([{code:"gron-black-4"}]);
 const run=await sow();
 await expect(call({action:"bed-tidy",zoneId:"bac",expectedRevision:(await bed()).revision,cover:true})).rejects.toThrow("kq_bed_unavailable");
 await finish(run);await finish(run);
 expect(await bed()).toMatchObject({careDue:true,cycles:1,reserve:2});
 await expect(sow()).rejects.toThrow("kq_bed_needs_care");
 const tidy={action:"bed-tidy",zoneId:"bac",expectedRevision:(await bed()).revision,cover:true};
 const key=randomUUID();const maintained=await call(tidy,key);
 expect((await call(tidy,key)).livingSoil).toEqual(maintained.livingSoil);
 expect(maintained.livingSoil!.beds.bac).toMatchObject({covered:true,careDue:false,volumeMl:250000});
 expect(maintained.cashCents).toBe(187100);
 const restarted=await sow();
 expect((await db.query("SELECT warehouse_medium_rate_percent AS rate,warehouse_pot_model AS model FROM kq_runs WHERE id=$1",[restarted])).rows).toEqual([{rate:85,model:null}]);
 expect((await call()).inventory.TERREAUH10).toBe(12500);
 await finish(restarted);
});
it("only spends free compost, uses the game clock, and retains soil across sessions",async()=>{
 await call({action:"bed-tidy",zoneId:"bac",expectedRevision:(await bed()).revision,cover:true});
 const feed=()=>({action:"bed-feed",zoneId:"bac",expectedRevision:0});
 await expect(call({...feed(),expectedRevision:(await bed()).revision})).rejects.toThrow("kq_bed_compost");
 await db.query("INSERT INTO kq_warehouse_input_stock(user_id,code,quantity,issued,remaining_units) VALUES($1,'CARE-TERRALBA-LC1',0,2,'{[0,2)}')",[user]);
 await call({action:"bed-fauna",zoneId:"bac",expectedRevision:(await bed()).revision,expectedCents:450});
 const fed=await call({...feed(),expectedRevision:(await bed()).revision});
 expect(fed.livingSoil?.compostFree).toBe(1);
 expect(fed.livingSoil?.beds.bac.springtails).toBe(true);
 const ready=Date.parse(fed.livingSoil!.beds.bac.feedReadyAt!);
 expect((ready-Date.now())/3600000).toBeCloseTo(4,1);
 await expect(call({...feed(),expectedRevision:(await bed()).revision})).rejects.toThrow("kq_bed_feed_unused");
 await db.query("UPDATE kq_living_beds SET feed_ready_at=now()-interval '1 hour' WHERE user_id=$1",[user]);
 expect(await bed()).toMatchObject({reserve:3,feedReadyAt:null});
 const run=await sow();await finish(run);
 expect(await bed()).toMatchObject({reserve:2,feedReadyAt:null,cycles:3});
});
it("requires explicit emptying before destroying the installation, and grants no player access",async()=>{
 const changed={...layout,zones:[{...zones[0],width:2},zones[1]]};
 await expect(db.query("UPDATE kq_warehouse_layouts SET state=$1 WHERE user_id=$2",[changed,user])).rejects.toThrow("kq_bed_protect_plan");
 await call({action:"bed-remove",zoneId:"bac",expectedRevision:(await bed()).revision});
 await db.query("UPDATE kq_warehouse_layouts SET state=$1 WHERE user_id=$2",[changed,user]);
 expect((await call()).livingSoil!.beds).toEqual({});
 expect((await db.query("SELECT has_function_privilege('authenticated','public.rpc_kq_medium(uuid,uuid,jsonb)','execute') AS fn,has_table_privilege('authenticated','public.kq_living_beds','select') AS stock")).rows).toEqual([{fn:false,stock:false}]);
});

it("quotes crossed fits, snapshots the physical result and pays only once for a free blend",async()=>{
 const mixedUser=randomUUID(), wetUser=randomUUID();
 const wide={...layout,zones:[{...zones[0],width:2},zones[1]]};
 for(const [id,p] of [[mixedUser,wide],[wetUser,layout]] as const){
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,p]);
  await db.query("INSERT INTO kq_medium_ingredient_stock VALUES($1,'KIT-STRUCTURE',200000),($1,'KIT-COMPOST',40000)",[id]);
 }
 async function quote(dosage:{verm:number;structure:number;compost:number;biochar:number},id=mixedUser,zoneArea=2){
  const cmd={action:"bed-mix-quote",zoneId:"bac",expectedArea:zoneArea,dosage};
  return (await db.query<{s:{mixQuote:import("../kq-medium-recipes").KqBedMixQuote}}>("SELECT rpc_kq_medium($1,$2,$3) s",[id,randomUUID(),cmd])).rows[0].s.mixQuote;
 }
 const drain=await quote({verm:0,structure:55,compost:0,biochar:0});
 const retain=await quote({verm:50,structure:0,compost:0,biochar:650});
 const extreme=await quote({verm:110,structure:0,compost:40,biochar:2500},wetUser,1);
 expect(isKqSameBedDosage(drain.dosage,retain.dosage)).toBe(false);
 expect(isKqSameBedDosage(retain.dosage,{...retain.dosage})).toBe(true);
 expect(drain.profile.scores.wet).toBeGreaterThan(retain.profile.scores.wet);
 expect(retain.profile.scores.fast).toBeGreaterThan(drain.profile.scores.fast);
 expect(extreme.profile.rootStress).toBeGreaterThan(drain.profile.rootStress);
 expect(retain.rows).toContainEqual(expect.objectContaining({code:"BIOCHAR1",required:1300,packs:2,unit:"g"}));
 expect(retain.rows).toContainEqual(expect.objectContaining({code:"VERMICULITE5",required:100000,packs:20,unit:"mL"}));
 expect(retain.volumeMl).toEqual(500000);
 expect(retain.biocharVolumeMl).toBe(6500);
 expect(retain.baseMl).toBe(393500);
 expect(retain.baseMl!+retain.biocharVolumeMl!+100000).toBe(retain.volumeMl);
 const rules=(await call(undefined,null,mixedUser)).livingSoil!.mixCapacity!;
 const want=getKqBedMixVolume(retain.dosage,rules);
 expect(want.baseMl*2).toBe(retain.baseMl);
 expect(want.valid).toBe(true);
 const strict={verm:150,structure:50,compost:0,biochar:1000};
 expect(getKqBedMixVolume(strict,rules)).toMatchObject({baseMl:45000,valid:false,maxNow:{biochar:0}});
 await expect(quote(strict)).rejects.toThrow("kq_bed_mix_invalid");
 expect(getKqBedMixVolume({verm:150,structure:45,compost:0,biochar:1000},rules)).toMatchObject({baseMl:50000,valid:true});
 expect((await call(undefined,null,mixedUser)).cashCents).toBe(200000);
 const req={action:"bed-mix",zoneId:"bac",expectedArea:2,dosage:retain.dosage,quoteKey:retain.quoteKey};
 await expect(call({...req,quoteKey:"fake"},undefined,mixedUser)).rejects.toThrow("kq_bed_mix_quote_changed");
 const payment=randomUUID();
 const state=await call(req,payment,mixedUser);
 expect(state.cashCents).toBe(200000-retain.costCents);
 expect((await call(req,payment,mixedUser)).cashCents).toBe(state.cashCents);
 expect(state.inventory.BIOCHAR1).toBe(700);
 expect(state.livingSoil!.beds.bac.mix?.dosage).toEqual(retain.dosage);
 const qBad={action:"bed-mix",zoneId:"bac",expectedArea:1,dosage:extreme.dosage,quoteKey:extreme.quoteKey};
 await call(qBad,undefined,wetUser);
 const run=await sow("bac",wetUser);
 const saved=(await db.query<{state:{livingBedRootStress:{zoneId:string;lossPercent:number}},rate:number}>(
  "SELECT state,warehouse_medium_rate_percent AS rate FROM kq_runs WHERE id=$1",[run])).rows[0];
 expect(saved.rate).toBe(extreme.profile.dryRate);
 expect(saved.state.livingBedRootStress).toEqual({zoneId:"bac",lossPercent:extreme.profile.rootStress});
 const {startKqGame,getKqHarvestBreakdown,resolveKqStage,advanceKqStage}=await import("../kanab-quest-game");
 const {createKqWarehouseStarter,getKqWarehouseRunSnapshot}=await import("../kanab-quest-warehouse");
 const starter=createKqWarehouseStarter();
 starter.zones[0].id="bac";
 starter.zones[0].buddieCode="HH2026-003";
 const warehouse=getKqWarehouseRunSnapshot(starter,1,"bac");
 const initial=startKqGame(300,{warehouse,varietyCode:"HH2026-003"});
 const finishControlled=(stress:typeof saved.state.livingBedRootStress)=>{
  let state={...initial,livingBedRootStress:stress} as ReturnType<typeof startKqGame>;
  while(state.phase!=="complete")state=advanceKqStage(resolveKqStage({...state,dice:[4,5,6],phase:"rolled"}));
  return getKqHarvestBreakdown(state);
 };
 const good=finishControlled({zoneId:"bac",lossPercent:drain.profile.rootStress});
 const bad=finishControlled(saved.state.livingBedRootStress);
 expect(good.finalHarvestGrams).toBeGreaterThan(bad.finalHarvestGrams);
 expect(good.grossHarvestGrams).toBe(bad.grossHarvestGrams);
 console.log(JSON.stringify({retention:retain.profile,drainage:drain.profile,excess:extreme.profile,good:good.finalHarvestGrams,bad:bad.finalHarvestGrams}));
});


it("gives different nutrition horizons to mixes with identical water and air profiles",async()=>{
 const physical={verm:9,structure:0,compost:0,biochar:0};
 const nutritive={verm:0,structure:0,compost:20,biochar:0};
 async function setup(dosage:typeof physical) {
  const id=randomUUID();
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,layout]);
  await db.query("INSERT INTO kq_medium_ingredient_stock VALUES($1,'KIT-COMPOST',30000)",[id]);
  const cmd={action:"bed-mix-quote",zoneId:"bac",expectedArea:1,dosage};
  const q=(await call(cmd,undefined,id) as KqMediumSnapshot&{mixQuote:import("../kq-medium-recipes").KqBedMixQuote}).mixQuote;
  await call({...cmd,action:"bed-mix",quoteKey:q.quoteKey},undefined,id);
  await finish(await sow("bac",id));
  return {id,q,bed:(await call(undefined,null,id)).livingSoil!.beds.bac};
 }
 const a=await setup(physical),b=await setup(nutritive);
 for(const key of ["holding","air","dryRate","rootStress"] as const)expect(a.q.profile[key]).toBe(b.q.profile[key]);
 expect([a.q.profile.reserve,b.q.profile.reserve]).toEqual([3,4]);
 expect([getKqBedCyclesBeforeFeed(a.q.profile.reserve),getKqBedCyclesBeforeFeed(b.q.profile.reserve)]).toEqual([1,2]);
 expect([a.bed.reserve,b.bed.reserve]).toEqual([2,3]);
 for(const x of [a,b])await call({action:"bed-tidy",zoneId:"bac",expectedRevision:x.bed.revision,cover:true},undefined,x.id);
 const feed=(x:typeof a)=>call({action:"bed-feed",zoneId:"bac",expectedRevision:x.bed.revision+1},undefined,x.id);
 await db.query("INSERT INTO kq_warehouse_input_stock(user_id,code,quantity,issued,remaining_units) VALUES($1,'CARE-TERRALBA-LC1',0,1,'{[0,1)}')",[a.id]);
 expect((await feed(a)).livingSoil!.beds.bac.feedReadyAt).not.toBeNull();
 await expect(feed(b)).rejects.toThrow("kq_bed_feed_unused");
});

it("projects the same available reserve after a reconnect, then settles one amendment only once",async()=>{
 const regularly=randomUUID(),away=randomUUID();
 const snapshot=async(id:string)=>(await call(undefined,null,id)).livingSoil!;
 for(const id of [regularly,away]){
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,layout]);
  await db.query("INSERT INTO kq_warehouse_input_stock(user_id,code,quantity,issued,remaining_units) VALUES($1,'CARE-TERRALBA-LC1',0,2,'{[0,2)}')",[id]);
  await call(fill,undefined,id);
  await finish(await sow("bac",id));
  const b=(await snapshot(id)).beds.bac;
  const tidy=await call({action:"bed-tidy",zoneId:"bac",expectedRevision:b.revision,cover:true},undefined,id);
  const cmd={action:"bed-feed",zoneId:"bac",expectedRevision:tidy.livingSoil!.beds.bac.revision};
  const key=randomUUID();
  await call(cmd,key,id);await call(cmd,key,id);
 }
 const before=(await snapshot(regularly));
 expect(before.beds.bac.reserve).toBe(2);
 expect(before.beds.bac.feedReadyAt).not.toBeNull();
 expect(before.compostFree).toBe(1);
 expect(await snapshot(regularly)).toEqual(before);
 // Move just the saved timer on both fictional bacs, to avoid a wall-clock wait.
 await db.query("UPDATE kq_living_beds SET feed_ready_at='2026-01-01' WHERE user_id IN ($1,$2)",[regularly,away]);
 const readAfter=await snapshot(regularly);
 expect(readAfter.beds.bac).toMatchObject({reserve:4,feedReadyAt:null});
 expect(await snapshot(regularly)).toEqual(readAfter);
 const stored=await db.query("SELECT reserve,feed_ready_at IS NOT NULL AS pending FROM kq_living_beds WHERE user_id=$1",[regularly]);
 expect(stored.rows).toEqual([{reserve:2,pending:true}]); // GET did not settle or recharge.
 for(const id of [regularly,away])await finish(await sow("bac",id));
 const one=await snapshot(regularly),two=await snapshot(away);
 expect(one.beds.bac).toEqual(two.beds.bac);
 expect(one.beds.bac).toMatchObject({reserve:3,feedReadyAt:null,cycles:2,careDue:true});
 expect(one.compostFree).toBe(1);
 expect(two.compostFree).toBe(1);
});

it("retires new fabric purchases without breaking a saved reservation, and preserves the starting bed price",async()=>{
 const id=randomUUID();
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,layout]);
 const purchase={action:"buy-pots",offer:"31-2323",expectedCents:280};
 const key=randomUUID();
 await call(purchase,key,id);
 await call({action:"reserve-pots",model:"root-brown-38",zoneId:"table",expectedArea:1},undefined,id);
 await db.exec(read("20261209000400_kq_jardiflo_and_retire_fabric_pots"));
 expect((await db.query("SELECT kq_warehouse_retail_price('SIM-SUBSTRATE-01') AS bed")).rows).toEqual([{bed:4139}]);
 await expect(call(purchase,undefined,id)).rejects.toThrow("kq_pot_retired");
 const existing=await call(purchase,key,id);
 expect(existing.cashCents).toBe(199720);
 expect(existing.pots?.offers).toEqual({});
 expect(existing.pots?.zones.table.nextModel).toBe("root-brown-38");
 expect(existing.pots?.stock["root-brown-38"]?.total).toBe(1);
 const ready=await call(fill,undefined,id);
 expect(ready.livingSoil?.beds.bac.volumeMl).toBe(250000);
 expect((await db.query("SELECT has_function_privilege('service_role','public.kq_medium_before_fabric_retirement(uuid,uuid,jsonb)','execute') AS old,has_function_privilege('service_role','public.rpc_kq_medium(uuid,uuid,jsonb)','execute') AS current")).rows).toEqual([{old:false,current:true}]);
});

it("requires soil for newly installed beds, preserves historic zones and keeps the guard after emptying",async()=>{
 const fresh=randomUUID();
 const oldLayout={...layout,zones:[{...zones[0],optionCodes:[]}, {...zones[1],id:"ancien",optionCodes:["SIM-SUBSTRATE-01"]}]};
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[fresh]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[fresh,oldLayout]);
 await db.exec(read("20261209000500_kq_require_prepared_new_living_beds"));
 expect((await call(undefined,null,fresh)).livingSoil!.requiredZoneIds).toEqual([]);
 const oldRun=await sow("ancien",fresh);await finish(oldRun);
 const installed={...oldLayout,zones:[zones[0],oldLayout.zones[1]]};
 await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[fresh,installed]);
 const before=await call(undefined,null,fresh);
 expect(before.livingSoil!.requiredZoneIds).toEqual(["bac"]);
 await expect(sow("bac",fresh)).rejects.toThrow("kq_bed_unfilled");
 expect((await db.query<{n:number}>("SELECT count(*)::int AS n FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='bac'",[fresh])).rows[0].n).toBe(0);
 expect((await call(undefined,null,fresh)).cashCents).toBe(200000);
 const payment=randomUUID();
 expect((await call(fill,payment,fresh)).cashCents).toBe(187100);
 expect((await call(fill,payment,fresh)).cashCents).toBe(187100);
 const run=await sow("bac",fresh);
 await expect(sow("bac",fresh)).rejects.toThrow("kq_bed_needs_care");
 await finish(run);
 await expect(sow("bac",fresh)).rejects.toThrow("kq_bed_needs_care");
 const after=await call(undefined,null,fresh);
 await call({action:"bed-remove",zoneId:"bac",expectedRevision:after.livingSoil!.beds.bac.revision},undefined,fresh);
 await expect(sow("bac",fresh)).rejects.toThrow("kq_bed_unfilled");
 await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[fresh,oldLayout]);
 expect((await call(undefined,null,fresh)).livingSoil!.requiredZoneIds).toEqual([]);
 await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[fresh,installed]);
 await expect(sow("bac",fresh)).rejects.toThrow("kq_bed_unfilled");
 const initialized=randomUUID();
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[initialized]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[initialized,installed]);
 expect((await call(undefined,null,initialized)).livingSoil!.requiredZoneIds).toEqual(["ancien","bac"]);
 await expect(sow("bac",initialized)).rejects.toThrow("kq_bed_unfilled");
});

it("recycles real harvest residues once, without double-counting springtails or opening the screen",async()=>{
 const migration="20261209143107_kq_living_bed_worms";
 const snapshot=async(id:string)=>(await call(undefined,null,id)).livingSoil!.beds.bac;
 const setup=async()=>{
  const id=randomUUID();
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,layout]);
  await call(fill,undefined,id);
  await db.query("INSERT INTO kq_warehouse_input_stock(user_id,code,quantity,issued,remaining_units) VALUES($1,'CARE-TERRALBA-LC1',0,1,'{[0,1)}')",[id]);
  return id;
 };
 const ids=await Promise.all([setup(),setup(),setup(),setup()]);
 await db.exec(read(migration));
 await db.exec(read("20261209172000_kq_restore_bed_mix_capacity"));
 const updated = (await call(undefined,null,ids[0])).livingSoil!;
 expect(updated.mixCapacity).toMatchObject({capacityMlPerM2:250000,minBaseMlPerM2:50000,biocharMlPerGram:5});
 expect(updated.wormPriceCents).toBe(750);
 const action=async(id:string,name:string,extra:object={},key?:ReturnType<typeof randomUUID>)=>{
  const b=await snapshot(id);
  return call({action:name,zoneId:"bac",expectedRevision:b.revision,...extra},key,id);
 };
 const rows=[];
 for(const [index,id] of ids.entries()){
  expect(await snapshot(id)).toMatchObject({worms:false,residueUnits:0,reserve:3});
  await expect(action(id,"bed-worms",{expectedCents:750})).rejects.toThrow("kq_bed_worm_habitat");
  await finish(await sow("bac",id));
  await action(id,"bed-tidy",{cover:true});
  expect(await snapshot(id)).toMatchObject({cycles:1,reserve:2,residueUnits:2,wormHabitatReady:true});
  if(index===1||index===3) await action(id,"bed-fauna",{expectedCents:450});
  if(index>=2){
   const b=await snapshot(id),key=randomUUID();
   const buy={action:"bed-worms",zoneId:"bac",expectedRevision:b.revision,expectedCents:750};
   await expect(call({...buy,expectedCents:1},key,id)).rejects.toThrow("kq_medium_price");
   const installed=await call(buy,key,id);
   expect((await call(buy,key,id)).cashCents).toBe(installed.cashCents);
   const rev=(await snapshot(id)).revision;
   const recycle={action:"bed-recycle",zoneId:"bac",expectedRevision:rev}, recycleKey=randomUUID();
   await call(recycle,recycleKey,id);
   expect((await call(recycle,recycleKey,id)).livingSoil!.beds.bac).toMatchObject({residueUnits:0,reserve:2,feedCredit:1,feedSource:"residues"});
   await expect(action(id,"bed-feed")).rejects.toThrow("kq_bed_feed_unused");
   await expect(action(id,"bed-recycle")).rejects.toThrow("kq_bed_recycle_unavailable");
   // Advance the stored deadline in the fictitious fixture, not through GET.
   await db.query("UPDATE kq_living_beds SET feed_ready_at='2026-01-01' WHERE user_id=$1",[id]);
   expect(await snapshot(id)).toMatchObject({reserve:3,feedReadyAt:null});
   expect(await snapshot(id)).toMatchObject({reserve:3,feedReadyAt:null});
   expect((await db.query("SELECT reserve,feed_credit FROM kq_living_beds WHERE user_id=$1",[id])).rows).toEqual([{reserve:2,feed_credit:1}]);
  }else await expect(action(id,"bed-recycle")).rejects.toThrow("kq_bed_recycle_unavailable");
  await finish(await sow("bac",id));
  await action(id,"bed-tidy",{cover:true});
  const after=await call(undefined,null,id), bed=after.livingSoil!.beds.bac;
  expect(bed.cycles).toBe(2);
  expect(after.livingSoil!.compostFree).toBe(1);
  rows.push({reserve:bed.reserve,residues:bed.residueUnits,cash:after.cashCents});
 }
 expect(rows).toEqual([
  {reserve:1,residues:4,cash:187100},{reserve:1,residues:4,cash:186650},
  {reserve:2,residues:2,cash:186350},{reserve:2,residues:2,cash:185900},
 ]);
 const [dry,abandoned]=await Promise.all([setup(),setup()]);
 await finish(await sow("bac",dry));
 await action(dry,"bed-tidy",{cover:true});
 await db.query("UPDATE kq_living_beds SET mix='{\"profile\":{\"air\":25}}'::jsonb WHERE user_id=$1",[dry]);
 expect((await snapshot(dry)).wormHabitatReady).toBe(false);
 await expect(action(dry,"bed-worms",{expectedCents:750})).rejects.toThrow("kq_bed_worm_habitat");
 const run=await sow("bac",abandoned);
 await db.query("DELETE FROM kq_runs WHERE id=$1",[run]);
 await action(abandoned,"bed-tidy",{cover:true});
 expect(await snapshot(abandoned)).toMatchObject({residueUnits:0,cycles:0,covered:false});
 expect((await db.query("SELECT has_function_privilege('authenticated','public.kq_living_bed_worm_habitat(boolean,jsonb)','execute') AS exposed")).rows).toEqual([{exposed:false}]);
},30000);

it("projects resident colonies without writes, controls real compost speed and uses the existing receipt/work ledger",async()=>{
 const get=async(id:string)=>(await call(undefined,null,id)).livingSoil!.beds.bac;
 const setup=async()=>{
  const id=randomUUID();
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,layout]);
  await call(fill,undefined,id);return id;
 };
 const [stable,sparse,over,without]=await Promise.all([setup(),setup(),setup(),setup()]);
 await db.query("UPDATE kq_living_beds SET reserve=2,covered=true,residue_units=2, worms=true,springtails=true WHERE user_id=$1",[stable]);
 await db.exec(read("20261210224000_kq_bed_colonies"));
 expect(await get(stable)).toMatchObject({colonies:{worms:{points:3,capacity:4,status:"steady"},springtails:{status:"steady"}},reserve:2});
 expect(await get(without)).toMatchObject({colonies:{worms:{points:0,status:"absent"},springtails:{points:0,status:"absent"}},reserve:3});
 for(const id of [sparse,over,without]){
  await db.query("UPDATE kq_living_beds SET reserve=2,covered=true,residue_units=2,worms=$2,springtails=$2 WHERE user_id=$1",[id,id!==without]);
 }
 for(const [id,n] of [[sparse,1],[over,7]] as const) await db.query("UPDATE kq_living_beds SET worm_points=$2,spring_points=$2 WHERE user_id=$1",[id,n]);
 for(const id of [stable,sparse,over,without])await db.query("INSERT INTO kq_warehouse_input_stock(user_id,code,quantity,issued,remaining_units) VALUES($1,'CARE-TERRALBA-LC1',0,1,'{[0,1)}')",[id]);
 const delay=async(id:string)=>Number((await db.query<{s:number}>(
  "SELECT round(kq_game_elapsed_seconds(now(),feed_ready_at,rpc_kq_game_clock_cutover())) AS s FROM kq_living_beds WHERE user_id=$1",[id])).rows[0].s);
 const before=await get(over);
 const action={action:"bed-relocate-fauna",zoneId:"bac",expectedRevision:before.revision};
 const raw=await db.query("SELECT revision,colony_day,worm_points,spring_points FROM kq_living_beds WHERE user_id=$1",[over]);
 expect(await get(over)).toEqual(before);
 expect((await db.query("SELECT revision,colony_day,worm_points,spring_points FROM kq_living_beds WHERE user_id=$1",[over])).rows).toEqual(raw.rows);
 expect(before.colonies).toMatchObject({worms:{points:7,status:"excess"},springtails:{points:7,status:"excess"},canRelocate:true,recycleSteady:false});
 const command=async(id:string,name:string,key?:string)=>call({action:name,zoneId:"bac",expectedRevision:(await get(id)).revision},key,id);
 await expect(command(sparse,"bed-recycle")).rejects.toThrow("kq_bed_recycle_unavailable");
 await expect(command(over,"bed-recycle")).rejects.toThrow("kq_bed_recycle_unavailable");
 await expect(command(stable,"bed-relocate-fauna")).rejects.toThrow("kq_bed_no_colony_excess");
 for(const id of [stable,sparse,over,without])await command(id,"bed-feed");
 expect(await delay(stable)).toBeCloseTo(43200,-2);
 for(const id of [sparse,over,without]) expect(await delay(id)).toBeCloseTo(86400,-2);
 for(const id of [stable,sparse,over,without]) expect(await get(id)).toMatchObject({reserve:2,feedCredit:2});
 const current=await get(over), key=randomUUID(), cash=(await call(undefined,null,over)).cashCents;
 const shift={...action,expectedRevision:current.revision};
 const work=async()=>Number((await db.query<{h:string}>(
  "SELECT coalesce((SELECT state->'playerWorkDays'->kq_player_work_day($1)::text->>'usedHours' FROM kq_staff_accounts WHERE user_id=$1),'0') AS h",[over])).rows[0].h);
 const initialWork=await work();
 const result=await call(shift,key,over);
 expect(await work()).toBe(initialWork+.5);
 expect(result.cashCents).toBe(cash);
 expect(result.livingSoil!.beds.bac).toMatchObject({colonies:{worms:{points:4,status:"steady"},springtails:{points:4,status:"steady"},canRelocate:false},reserve:2,residueUnits:2,feedReadyAt:current.feedReadyAt});
 expect((await call(shift,key,over)).livingSoil).toEqual(result.livingSoil);
 expect(await work()).toBe(initialWork+.5);
 await expect(call({...shift,expectedRevision:shift.expectedRevision+1},key,over)).rejects.toThrow("kq_medium_replay");
 await expect(call(shift,randomUUID(),over)).rejects.toThrow("kq_bed_plan_changed");
 expect(await get(sparse)).toMatchObject({colonies:{worms:{status:"low"},springtails:{status:"low"}}});
 const steps=(await db.query<{stable:boolean}>(
  "SELECT kq_bed_colony_move(kq_bed_colony_move(1,4,2),4,3)=kq_bed_colony_move(1,4,5) AS stable")).rows[0];
 expect(steps.stable).toBe(true);
 const liveId=await sow("bac",over);
 await db.query("UPDATE kq_living_beds SET worm_points=8 WHERE user_id=$1",[over]);
 const liveRun=await db.query("SELECT state,warehouse_water_percent,warehouse_medium_rate_percent FROM kq_runs WHERE id=$1",[liveId]);
 await db.query("SELECT kq_player_work_charge($1,11.5)",[over]);
 await expect(command(over,"bed-relocate-fauna")).rejects.toThrow("player_work_exhausted");
 expect((await get(over)).colonies?.worms.points).toBe(8);
 await db.query("UPDATE kq_staff_accounts SET state=jsonb_set(state,'{playerWorkDays}', '{}'::jsonb) WHERE user_id=$1",[over]);
 await command(over,"bed-relocate-fauna");
 expect((await db.query("SELECT state,warehouse_water_percent,warehouse_medium_rate_percent FROM kq_runs WHERE id=$1",[liveId])).rows).toEqual(liveRun.rows);
 expect((await get(over)).colonies?.worms.points).toBe(4);
 expect((await db.query("SELECT has_function_privilege('authenticated','public.rpc_kq_medium(uuid,uuid,jsonb)','execute') AS exposed")).rows).toEqual([{exposed:false}]);
 expect(parseKqMediumRequest({...shift,requestKey:key,colonyPoints:12})?.command).toEqual(shift);
},30000);

it("raccorde cinq paillages : travail, stock, reçu, faune, eau jusqu’à l’expiration seulement",async()=>{
 await db.exec(read("20261210230000_kq_bed_mulch"));
 const ids=[randomUUID(),randomUUID(),randomUUID(),randomUUID()];
 const [a,b,two,low]=ids;
 const inspect=(id:string)=>call(undefined,null,id);
 const get=async(id:string)=>(await inspect(id)).livingSoil!.beds.bac;
 for(const id of ids){
  const area=id===two?2:1;
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,{...layout,zones:[{...zones[0],width:area},zones[1]]}]);
  await call({...fill,expectedArea:area,expectedCents:12900*area},undefined,id);
 }
 const c=async(id:string,command:object)=>({zoneId:"bac",expectedRevision:(await get(id)).revision,...command});
 const set=async(id:string,command:object,key?:string)=>call(await c(id,command),key,id);
 const stock=async(id:string,code:string)=>Number((await db.query<{n:number}>(
  "SELECT coalesce((SELECT units FROM kq_bed_mulch_stock WHERE user_id=$1 AND code=$2),0) n",[id,code])).rows[0].n);
 const buy={action:"bed-mulch",material:"leaves",origin:"buy",expectedCents:500,expectedMinutes:30};
 const hand={action:"bed-mulch",material:"leaves",origin:"collect",expectedCents:0,expectedMinutes:150};
 expect(Object.keys((await inspect(a)).livingSoil!.mulchOptions!).sort()).toEqual(["chips","jute","leaves","residues","straw"]);
 await expect(set(a,{...buy,expectedMinutes:15})).rejects.toThrow("kq_medium_price");
 const draft=await c(a,buy),key=randomUUID();
 const receipt=await call(draft,key,a);
 expect(receipt.cashCents).toBe(186600);
 expect((await call(draft,key,a)).cashCents).toBe(186600);
 expect((await inspect(a)).livingSoil?.mulchWorkMinutes).toBe(690);
 await expect(set(a,buy)).rejects.toThrow("kq_bed_mulch_present");
 await expect(call(draft,key,b)).resolves.toMatchObject({cashCents:186600}); // idem key scoped per user
 const remove={action:"bed-mulch-remove",expectedCents:0,expectedMinutes:30};
 await set(b,remove);
 const free=await set(b,hand);
 expect(free.cashCents).toBe(186600);
 expect(free.livingSoil!.mulchWorkMinutes).toBe(510);
 const layers=(await db.query<{days:number;code:string}>(
  "SELECT round(kq_game_elapsed_seconds(mulch_since,mulch_until,rpc_kq_game_clock_cutover())/86400)::int days,mulch_code code FROM kq_living_beds WHERE user_id=ANY($1::uuid[])",
  [[a,b]])).rows;
 expect(layers).toEqual([{days:10,code:"leaves"},{days:10,code:"leaves"}]);
 await expect(set(two,{...buy,origin:"stock",expectedCents:0,expectedMinutes:30})).rejects.toThrow("kq_medium_stock");
 expect((await inspect(two)).livingSoil!.mulchWorkMinutes).toBe(720);
 const supply={action:"bed-mulch-store",material:"chips",origin:"collect",expectedCents:0,expectedMinutes:180};
 const prep=await c(two,supply),prepKey=randomUUID();
 await call(prep,prepKey,two);await call(prep,prepKey,two);
 expect(await stock(two,"chips")).toBe(2);
 await set(two,{action:"bed-mulch",material:"chips",origin:"stock",expectedCents:0,expectedMinutes:30});
 expect(await stock(two,"chips")).toBe(0);
 expect((await inspect(two)).livingSoil!.mulchWorkMinutes).toBe(510);
 await db.query("SELECT kq_player_work_charge($1,12)",[low]);
 await expect(set(low,buy)).rejects.toThrow("player_work_exhausted");
 expect((await inspect(low)).cashCents).toBe(187100);
 expect((await get(low)).mulch).toBeNull();
 await db.query("UPDATE kq_staff_accounts SET state=jsonb_set(state,'{playerWorkDays}','{}'::jsonb) WHERE user_id=$1",[low]);
 await db.query("UPDATE kq_equipment_wallets SET cash_cents=499 WHERE user_id=$1",[low]);
 await expect(set(low,buy)).rejects.toThrow("kq_medium_cash");
 expect((await inspect(low)).livingSoil!.mulchWorkMinutes).toBe(720);
 expect((await get(low)).mulch).toBeNull();

 // A live worm/springtail colony derives a distinct carrying capacity from
 // a nourishing layer, without mistaking jute for food.
 await db.query("UPDATE kq_living_beds SET worms=true,springtails=true WHERE user_id=ANY($1::uuid[])",[[a,low]]);
 await db.query("UPDATE kq_equipment_wallets SET cash_cents=1000 WHERE user_id=$1",[low]);
 await set(low,{action:"bed-mulch",material:"jute",origin:"buy",expectedCents:950,expectedMinutes:30});
 expect((await get(a)).colonies?.worms.capacity).toBe(4);
 expect((await get(low)).colonies?.worms.capacity).toBe(2);
 expect((await get(low)).mulchMatter).toBe(0);


 // Compare drying before / across / after the deadline on the sowing snapshot.
 const run=await sow("bac",a);
 const water=await db.query<{base:number;before:number;part:number;bare:number;after:number;control:number}>(
  `WITH r AS (SELECT state,warehouse_medium_rate_percent AS base FROM kq_runs WHERE id=$1), f AS (SELECT * FROM r CROSS JOIN LATERAL
   (SELECT (state#>>'{livingBedMulch,until}')::timestamptz e) boundary)
  SELECT base,
   kq_medium_water_percent(95,e-interval '2 hours',1,e, state,'bac',base) AS before,
   kq_medium_water_percent(95,e-interval '1 hour',1,e+interval '1 hour',state,'bac',base) AS part,
   kq_medium_water_percent(95,e-interval '1 hour',1,e+interval '1 hour',state-'livingBedMulch','bac',base) AS bare,
   kq_medium_water_percent(95,e,1,e+interval '2 hours',state,'bac',base) AS after,
   kq_medium_water_percent(95,e,1,e+interval '2 hours',state-'livingBedMulch','bac',base) AS control FROM f`,[run]);
 const row=water.rows[0];
 expect(row.base).toBe(100);
 expect(Number(row.before)).toBeGreaterThan(Number(row.part));
 expect(Number(row.part)).toBeGreaterThan(Number(row.bare));
 expect(row.after).toBe(row.control);
 await expect(set(a,remove)).rejects.toThrow("kq_bed_plan_changed");

 // Simulate elapsed time on the isolated layer, without writing on reads.
 await db.query("UPDATE kq_living_beds SET mulch_since=clock_timestamp()-interval '10 days',mulch_until=clock_timestamp()-interval '1 day' WHERE user_id=$1",[a]);
 const expired=await get(a);
 expect(expired).toMatchObject({covered:false,mulch:{active:false},mulchMatter:2,reserve:3});
 expect(await get(a)).toEqual(expired);
 await finish(run);
 const tidy=await c(a,{action:"bed-tidy",cover:false}),tidyKey=randomUUID();
 await call(tidy,tidyKey,a);await call(tidy,tidyKey,a);
 expect(await stock(a,"residues")).toBe(1);
 await set(a,remove);
 expect((await get(a))).toMatchObject({mulchMatter:2,covered:false,reserve:2});
 expect(await stock(a,"leaves")).toBe(0);
 expect((await db.query("SELECT has_table_privilege('authenticated','public.kq_bed_mulch_stock','select') ok")).rows).toEqual([{ok:false}]);
 const noOverride=parseKqMediumRequest({...buy,requestKey:randomUUID(),zoneId:"bac",expectedRevision:2,slow:90,duration:1});
 expect(noOverride?.command).toEqual({...buy,zoneId:"bac",expectedRevision:2});
},30000);

it("garde les relevés d’eau et d’air du bac hors ligne, puis libère les bénéfices après deux relevés équilibrés",async()=>{
 await db.exec(read("20261210231500_kq_bed_habitat_history"));
 const [dry,wet,near]=[randomUUID(),randomUUID(),randomUUID()];
 const origin=(await db.query<{t:string}>("SELECT (clock_timestamp()-interval '22 hours')::text t")).rows[0].t;
 const setup=async(id:string,level:number)=>{
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,layout]);
  await call(fill,undefined,id);
  await db.query("UPDATE kq_living_beds SET reserve=2,covered=true,residue_units=2,worms=true,springtails=true WHERE user_id=$1",[id]);
  await db.query("INSERT INTO kq_warehouse_input_stock(user_id,code,quantity,issued,remaining_units) VALUES($1,'CARE-TERRALBA-LC1',0,1,'{[0,1)}')",[id]);
  const run=randomUUID();
  await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,'bac',$3,$4,$5,$4)",
   [run,id,{warehouse:{activeAreaM2:1,preparationVersion:2,zones:[{id:"bac",optionCodes:["SIM-SUBSTRATE-01"]}]},warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare"},origin,level]);
  // Explicit fixture time origin: migration itself never invents historical readings.
  await db.query("UPDATE kq_bed_habitat_history SET since=$2 WHERE user_id=$1",[id,origin]);
  return run;
 };
 const dr=await setup(dry,36),wr=await setup(wet,95),nr=await setup(near,69);
 const sample=async(id:string,h:number)=> (await db.query<{x:NonNullable<KqMediumSnapshot["livingSoil"]>["beds"][string]["colonies"]}>(
  "SELECT kq_bed_colony_benefits(b,$2::timestamptz+make_interval(hours=>$3::int)) x FROM kq_living_beds b WHERE user_id=$1",
  [id,origin,h])).rows[0].x;
 const charge=async(run:string,h:number,w:number)=>db.query(
  "SELECT kq_warehouse_care_apply_water($1,$2::timestamptz+make_interval(hours=>$3::int),28,$4,1,1)",[run,origin,h,w]);
 expect(await sample(dry,6)).toMatchObject({habitat:{pressure:"none",dry:3,samples:3},fastCompost:true});
 const drought=await sample(dry,8);
 expect(drought).toMatchObject({habitat:{pressure:"dry",dry:4,samples:4},worms:{status:"steady"},fastCompost:false,recycleSteady:false,canRelocate:false});
 expect(await sample(dry,8)).toEqual(drought);
 expect((await db.query<{slot:number}>("SELECT slot FROM kq_bed_habitat_history WHERE user_id=$1",[dry])).rows[0]).toEqual({slot:0});
 // Settle via the existing water transaction, then test the exact same timeline
 // with only queries versus several persisted transitions at anchor times.
 await charge(dr,8,69);
 expect(await sample(dry,10)).toMatchObject({habitat:{pressure:"dry",balanced:1,samples:5},fastCompost:false});
 await charge(dr,10,69);
 expect(await sample(dry,12)).toMatchObject({habitat:{pressure:"none",balanced:2,samples:6},fastCompost:true});
 const row=async(id:string)=>(await db.query("SELECT slot,pressure FROM kq_bed_habitat_history WHERE user_id=$1",[id])).rows[0];
 expect(await row(dry)).toEqual({slot:5,pressure:"dry"});
 for(const hour of [2,4,6,8]){await charge(wr,hour,95); await charge(nr,hour,69);}
 expect(await sample(wet,8)).toMatchObject({habitat:{pressure:"air",air:4,samples:4,water:95},fastCompost:false,recycleSteady:false});
 expect(await sample(near,8)).toMatchObject({habitat:{pressure:"none",balanced:2,samples:4},fastCompost:true,recycleSteady:true});
 expect(await row(wet)).toEqual({slot:4,pressure:"air"});
 // Current healthy water is not a reason to clear a persistent pressure immediately.
 await charge(wr,9,65);
 expect(await sample(wet,9)).toMatchObject({habitat:{pressure:"air",water:65},fastCompost:false});
 // A read with no anchor update does not write or debit account resources.
 const before=await row(near);
 await call(undefined,null,near);await call(undefined,null,near);
 expect(await row(near)).toEqual(before);
 // When the irrigation window closes, even an active record no longer ages its history.
 await db.query(`UPDATE kq_runs SET state=state||'{"cultureDead":true}'::jsonb WHERE id=$1`,[nr]);
 const closedNear=(await call(undefined,null,near)).livingSoil!.beds.bac.colonies?.habitat;
 expect(closedNear?.active).toBe(false);
 expect((await sample(near,500))?.habitat).toEqual(closedNear);
 // Compare normal compost credit once the cycle ends while a dry pressure is recorded.
 await db.query("UPDATE kq_runs SET status='completed' WHERE id=$1",[dr]);
 const snapshot=async(id:string)=>(await call(undefined,null,id)).livingSoil!.beds.bac;
 expect((await snapshot(dry)).colonies?.habitat).toMatchObject({active:false,pressure:"dry"});
 await call({action:"bed-tidy",zoneId:"bac",expectedRevision:(await snapshot(dry)).revision,cover:false},undefined,dry);
 await expect(call({action:"bed-recycle",zoneId:"bac",expectedRevision:(await snapshot(dry)).revision},undefined,dry)).rejects.toThrow("kq_bed_recycle_unavailable");
 const feed=await call({action:"bed-feed",zoneId:"bac",expectedRevision:(await snapshot(dry)).revision},undefined,dry);
 expect(feed.livingSoil!.beds.bac).toMatchObject({reserve:1,feedCredit:2});
 expect(Number((await db.query<{s:number}>(
  "SELECT round(kq_game_elapsed_seconds(now(),feed_ready_at,rpc_kq_game_clock_cutover())) AS s FROM kq_living_beds WHERE user_id=$1",[dry])).rows[0].s)).toBeCloseTo(86400,-2);
 expect((await db.query("SELECT has_table_privilege('authenticated','public.kq_bed_habitat_history','select') ok")).rows).toEqual([{ok:false}]);
},30000);

it("releases the bed only on a frozen dryer booking, preserving its biology and the old lot",async()=>{
 const install=async(file:string,fn:string,as=fn)=>{
  const def=read(file).match(new RegExp("CREATE (?:OR REPLACE )?FUNCTION public\\."+fn+"\\([\\s\\S]*?\\$\\$;","i"))?.[0];
  if(!def)throw new Error("Missing "+fn);
  await db.exec(def.replace("public."+fn+"(","public."+as+"("));
 };
 const zoneFile="20261013000100_kq_zone_cultures";
 await db.exec(`
  ALTER TABLE kq_runs ADD COLUMN buddie_card_definition_id uuid,ADD COLUMN deck_codes text[],ADD COLUMN completed_at timestamptz;
  CREATE TABLE lottery_card_definitions(id uuid PRIMARY KEY,code text);
  CREATE TABLE kq_flowers(id uuid PRIMARY KEY,owner_id uuid,run_id uuid,status text);
  CREATE TABLE kq_storage_lots(flower_id uuid PRIMARY KEY,original_units integer);
  CREATE TABLE kq_staff_trim_lots(flower_id uuid PRIMARY KEY,user_id uuid,total_grams numeric,completed_grams numeric,
    completed_work numeric,mode text,completed_at timestamptz);
  CREATE FUNCTION kq_warehouse_snapshot_before_zone_runs(uuid) RETURNS jsonb LANGUAGE sql AS 'SELECT ''{}''::jsonb';
  CREATE FUNCTION kq_warehouse_device(text) RETURNS jsonb LANGUAGE sql AS $$
    SELECT jsonb_build_object('kind','drying','priceCents',4490,'zoneLayout',jsonb_build_object('unitsPerM2',1,'capacityGramsPerUnit',1000))
  $$;
  CREATE FUNCTION kq_staff_production_reservation(uuid) RETURNS jsonb LANGUAGE sql AS 'SELECT null::jsonb';
  CREATE FUNCTION kq_drying_requires_transfer(jsonb) RETURNS boolean LANGUAGE sql AS 'SELECT true';
  CREATE FUNCTION kq_storage_harvest_units(uuid) RETURNS int LANGUAGE sql AS 'SELECT 2500';
  CREATE UNIQUE INDEX uq_kq_active_zone_run ON kq_runs(user_id,warehouse_zone_id)
   WHERE status='active' AND warehouse_zone_id IS NOT NULL;
 `);
 await install(zoneFile,"kq_zone_run_identity");
 await install(zoneFile,"kq_zone_reserved_harvest");
 await install(zoneFile,"kq_warehouse_snapshot","kq_warehouse_snapshot_before_storage_climate");
 await install("20261203000100_kq_equipment_for_next_cycle","kq_warehouse_validate_busy_zones");
 await install("20261012000900_kq_warehouse_equipment_tiers","kq_warehouse_drying_capacity_grams");
 await db.exec(read("20261208001400_kq_drying_climate").split("-- Carry the frozen quality adjustment")[0]+"COMMIT;");
 await db.exec(read("20261208001500_kq_drying_load"));
 await install("20261108000100_kq_shared_trim","kq_staff_trim_after_harvest");
 await db.exec("CREATE TRIGGER kq_trim_receipt AFTER INSERT ON public.kq_flowers FOR EACH ROW EXECUTE FUNCTION public.kq_staff_trim_after_harvest()");
 await db.exec(read("20261209000700_kq_manual_drying_methods"));
 await db.exec("CREATE TRIGGER kq_zone_run_identity BEFORE INSERT OR UPDATE ON kq_runs FOR EACH ROW EXECUTE FUNCTION kq_zone_run_identity()");
 const [player,buddie,nextBuddie,oldRun,nextRun]=Array.from({length:5},()=>randomUUID());
 const initialLayout={...layout,postHarvestLayout:1,dryingClimate:{heat:false,dehumidify:false,airflow:true},
  zones:[{...zones[0],buddieCode:"test-one"},zones[1]],
  serviceZones:[{id:"filet",kind:"drying",deviceCode:"SJ-DRYIT90",x:1,y:1,width:1,height:1}]};
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,'test-one'),($2,'test-two')",[buddie,nextBuddie]);
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[player]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[player,initialLayout]);
 await call(fill,undefined,player);
 await db.query("UPDATE kq_living_beds SET reserve=3,residue_units=2,worms=true,springtails=true WHERE user_id=$1",[player]);
 const snap=async()=>(await call(undefined,null,player)).livingSoil!.beds.bac;
 await call({action:"bed-mulch",zoneId:"bac",expectedRevision:(await snap()).revision,material:"leaves",
  origin:"buy",expectedCents:500,expectedMinutes:30},undefined,player);
 const occupancy=async()=>(await db.query<{active_run:string|null}>("SELECT active_run FROM kq_living_beds WHERE user_id=$1",[player])).rows[0].active_run;
 const physical=async()=>(await db.query("SELECT to_jsonb(b)-'active_run'-'care_due'-'residue_pending'-'reserve'-'cycles'-'revision' b FROM kq_living_beds b WHERE user_id=$1",[player])).rows[0];
 const iso=new Date().toISOString();
 const state={warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2,estimatedHarvestGrams:1100},
  warehousePreparations:{bac:{used:{}}},stageIndex:4,phase:"resolved",varietyCode:"test-one",cultureCycle:{spedUpAt:iso}};
 const launch=(run:string,card:string,data:object)=>db.query(
  "INSERT INTO kq_runs(id,user_id,buddie_card_definition_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,$3,'bac',$4,now(),70,now())",
  [run,player,card,data]);
 await db.exec(read("20261210233000_kq_release_living_bed_at_dryer"));
 await launch(oldRun,buddie,{...state,bedReleasedForDrying:true});
 const run=async()=>(await db.query<{status:string;state:Record<string,unknown>;warehouse_zone_id:string}>("SELECT status,state,warehouse_zone_id FROM kq_runs WHERE id=$1",[oldRun])).rows[0];
 expect((await run()).state.bedReleasedForDrying).toBeUndefined();
 expect(await occupancy()).toBe(oldRun);
 expect((await call(undefined,null,player)).zones.find(z=>z.id==="bac")?.running).toBe(true);
 const before=await snap(), previousPhysics=await physical();
 const book=(data:typeof state)=>db.query("UPDATE kq_runs SET state=$2 WHERE id=$1",
  [oldRun,{...data,bedReleasedForDrying:true,requestedDryingMethod:"net-dry-trim",stageIndex:5,phase:"prepare",
   cultureCycle:{...data.cultureCycle,harvestedAt:iso,dryingReadyAt:iso}}]);
 await expect(book(state)).rejects.toThrow("kq_drying_method_no_space");
 expect((await snap()).revision).toBe(before.revision);
 expect((await run()).state).toMatchObject({stageIndex:4});
 const actual={...state,warehouse:{...state.warehouse,estimatedHarvestGrams:250}};
 await db.query("UPDATE kq_runs SET state=$2 WHERE id=$1",[oldRun,actual]);
 await book(actual);
 expect(await run()).toMatchObject({status:"active",warehouse_zone_id:"bac",state:{bedReleasedForDrying:true,stageIndex:5,
  cultureCycle:{dryingMethod:{code:"net-dry-trim",reservedGrams:250}}}});
 expect(await snap()).toMatchObject({careDue:true,cycles:before.cycles+1,reserve:before.reserve-1,revision:before.revision+1});
 expect(await physical()).toEqual(previousPhysics);
 expect(await occupancy()).toBeNull();
 expect((await call(undefined,null,player)).zones.find(z=>z.id==="bac")?.running).toBe(false);
 const warehouse=async()=>(await db.query("SELECT kq_warehouse_snapshot_before_storage_climate($1)->'activeRuns' AS runs",[player])).rows[0];
 expect(await warehouse()).toMatchObject({runs:[{runId:oldRun,zoneId:"bac",bedReleasedForDrying:true}]});
 const after=await snap();
 await db.query("UPDATE kq_runs SET state=state-'bedReleasedForDrying' WHERE id=$1",[oldRun]);
 expect((await snap()).revision).toBe(after.revision);
 expect((await run()).state.bedReleasedForDrying).toBe(true);
 await call({action:"bed-tidy",zoneId:"bac",expectedRevision:after.revision,cover:false},undefined,player);
 await expect(launch(nextRun,buddie,{...actual,stageIndex:1,phase:"prepare"})).rejects.toThrow("kq_buddie_busy");
 await db.query("UPDATE kq_warehouse_layouts SET state=jsonb_set(state,'{zones,0,buddieCode}','\"test-two\"') WHERE user_id=$1",[player]);
 await launch(nextRun,nextBuddie,{...actual,varietyCode:"test-two",stageIndex:1,phase:"prepare"});
 const reseeded=await snap();
 expect(await occupancy()).toBe(nextRun);
 await finish(oldRun);
 expect(await occupancy()).toBe(nextRun);
 expect(await snap()).toMatchObject({revision:reseeded.revision,cycles:reseeded.cycles,reserve:reseeded.reserve});
},30000);

it("raccorde la décomposition au même bac, sans refaire les échéances d’un paillis en place",async()=>{
 const setup=async()=>{
  const id=randomUUID();
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,layout]);
  await call(fill,undefined,id);return id;
 };
 const [historic,control,colony,jute]=await Promise.all([setup(),setup(),setup(),setup()]);
 const get=async(id:string)=>(await call(undefined,null,id)).livingSoil!.beds.bac;
 const buy=async(id:string,material:"leaves"|"jute"="leaves")=>call({action:"bed-mulch",zoneId:"bac",expectedRevision:(await get(id)).revision,
   material,origin:"buy",expectedCents:material==="leaves"?500:950,expectedMinutes:30},undefined,id);
 const introduce=async(id:string,key?:string)=>{const cmd={action:"bed-woodlice",zoneId:"bac",expectedRevision:(await get(id)).revision};return {cmd,result:await call(cmd,key,id)};};
 await buy(historic);
 const old=await get(historic);
 await db.exec(read("20261211062613_kq_bed_decomposers"));
 expect(await get(historic)).toMatchObject({mulch:old.mulch,colonies:{woodlice:{points:0,status:"absent"},decomposers:{breakdownUntil:null,breakdownMode:null}}});
 await expect(introduce(control)).rejects.toThrow("kq_bed_woodlouse_habitat");
 await buy(jute,"jute");
 await expect(introduce(jute)).rejects.toThrow("kq_bed_woodlouse_habitat");
 expect((await get(jute)).colonies?.decomposers).toMatchObject({fungi:"absent",breakdownUntil:null});
 await buy(colony);
 const initial=(await call(undefined,null,colony));const key=randomUUID();
 const {cmd,result}=await introduce(colony,key);
 const work=async()=>Number((await db.query<{h:string}>(
  "SELECT state->'playerWorkDays'->kq_player_work_day($1)::text->>'usedHours' h FROM kq_staff_accounts WHERE user_id=$1",[colony])).rows[0].h);
 expect(await work()).toBe(1);
 expect(result.cashCents).toBe(initial.cashCents);
 expect((await call(cmd,key,colony)).livingSoil).toEqual(result.livingSoil);
 expect(await work()).toBe(1);
 await expect(call({...cmd,expectedRevision:cmd.expectedRevision+1},key,colony)).rejects.toThrow("kq_medium_replay");
 await expect(introduce(colony)).rejects.toThrow("kq_bed_woodlouse_habitat");
 expect(parseKqMediumRequest({...cmd,requestKey:key,woodlouse_points:12})?.command).toEqual(cmd);
 expect((await get(colony)).colonies?.decomposers?.breakdownMode).toBe("fungi");
 const remove=async(id:string)=>call({action:"bed-mulch-remove",zoneId:"bac",expectedRevision:(await get(id)).revision,expectedCents:0,expectedMinutes:30},undefined,id);
 await remove(colony); await buy(control); await buy(colony);
 const A=await get(control),B=await get(colony);
 expect(B).toMatchObject({reserve:A.reserve,volumeMl:A.volumeMl,colonies:{woodlice:{points:3,status:"steady"},decomposers:{breakdownMode:"both"}}});
 expect(A.colonies?.decomposers).toMatchObject({fungi:"forming",breakdownMode:"fungi"});
 expect((await get(historic)).colonies?.woodlice?.points).toBe(0);
 async function sample(id:string,ratio:number){
  return (await db.query<{matter:number;forecast:number;covered:boolean}>(
    `SELECT kq_bed_mulch_matter(b,mulch_since+(mulch_until-mulch_since)*$2::float) AS matter,
    extract(epoch FROM mulch_breakdown_until-mulch_since)::float/extract(epoch FROM mulch_until-mulch_since)::float AS forecast,
    kq_bed_mulch_covered(b,mulch_since+(mulch_until-mulch_since)*$2::float) AS covered FROM kq_living_beds b WHERE user_id=$1`,[id,ratio])).rows[0];
 }
 expect(await sample(historic,.35)).toMatchObject({matter:0,covered:true,forecast:null});
 expect(await sample(control,.35)).toMatchObject({matter:0,covered:true});
 expect(await sample(colony,.35)).toMatchObject({matter:1,covered:true});
 expect((await sample(control,.39)).forecast).toBeCloseTo(.8,2);
 expect((await sample(colony,.39)).forecast).toBeCloseTo(.6,2);
 for(const id of [historic,control,colony])expect(await sample(id,1)).toMatchObject({matter:2,covered:false});
 const readRow=()=>db.query("SELECT revision,woodlouse_points,colony_day FROM kq_living_beds WHERE user_id=$1",[colony]).then(x=>x.rows);
 const row=await readRow();await get(colony);expect(await readRow()).toEqual(row);
 const fungiLater=(await db.query<{state:string}>(`SELECT kq_bed_colony_benefits(b,kq_game_elapsed_deadline(mulch_since,259200,rpc_kq_game_clock_cutover()))#>>'{decomposers,fungi}' state FROM kq_living_beds b WHERE user_id=$1`,[colony])).rows[0].state;
 expect(fungiLater).toBe("active");
 await db.query("UPDATE kq_living_beds SET woodlouse_points=8 WHERE user_id=$1",[colony]);
 const excess=await get(colony);
 expect(excess.colonies).toMatchObject({canRelocate:true,woodlice:{status:"excess"}});
 const relieved=(await call({action:"bed-relocate-fauna",zoneId:"bac",expectedRevision:excess.revision},undefined,colony)).livingSoil!.beds.bac;
 expect(relieved.colonies).toMatchObject({canRelocate:false,woodlice:{points:4,status:"steady"}});
 expect(relieved.mulch).toEqual(B.mulch);
 const [run,card]=[randomUUID(),randomUUID()];
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,'test-decomposers')",[card]);
 await db.query("UPDATE kq_warehouse_layouts SET state=jsonb_set(state,'{zones,0,buddieCode}','\"test-decomposers\"') WHERE user_id=$1",[control]);
 await db.query("INSERT INTO kq_runs(id,user_id,buddie_card_definition_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,$3,'bac',$4,now(),70,now())",
 [run,control,card,{warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},warehousePreparations:{bac:{used:{}}},varietyCode:"test-decomposers",stageIndex:1,phase:"prepare"}]);
 await expect(introduce(control)).rejects.toThrow("kq_bed_woodlouse_habitat");
 await finish(run);
 expect((await get(control)).colonies?.decomposers?.breakdownUntil).toBe(A.colonies?.decomposers?.breakdownUntil);
 expect((await db.query("SELECT has_function_privilege('authenticated','public.rpc_kq_medium(uuid,uuid,jsonb)','execute') AS exposed")).rows).toEqual([{exposed:false}]);
 if(process.env.KQ_DECOMPOSERS_SEED){
  const {writeFileSync}=await import("node:fs");
  writeFileSync(process.env.KQ_DECOMPOSERS_SEED,Buffer.from(await (await db.dumpDataDir("gzip")).arrayBuffer()));
  writeFileSync(process.env.KQ_DECOMPOSERS_METADATA!,JSON.stringify({historic,control,colony,jute}));
 }
},30000);

it("takes an empty saved bed from missing ingredients to a paid mix without duplicate debit",async()=>{
 const id=randomUUID(),key=randomUUID();
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,layout]);
 const dosage={verm:5,structure:5,compost:3,biochar:1};
 const order={action:"buy-seed-kit",quantity:3,expectedCents:5970};
 const request={action:"bed-mix-quote",zoneId:"bac",expectedArea:1,dosage};
 const initial=await call(request,undefined,id) as KqMediumSnapshot & {mixQuote?:KqBedMixQuote};
 expect(initial.mixQuote?.available).toBe(false);
 expect((await call(undefined,null,id)).cashCents).toBe(200000);
 await expect(call({...order,quantity:-1},key,id)).rejects.toThrow("kq_medium_invalid");
 await expect(call({...order,quantity:"3"},key,id)).rejects.toThrow("kq_medium_invalid");
 await expect(call({...order,expectedCents:1990},key,id)).rejects.toThrow("kq_medium_price");
 expect(parseKqMediumRequest({...order,requestKey:key})?.command).toEqual(order);
 const purchased=await call(order,key,id);
 expect(purchased.cashCents).toBe(194030);
 expect(purchased.inventory).toMatchObject({TERREAUH10:30000,"KIT-COMPOST":6000,"KIT-STRUCTURE":6000});
 expect((await call(order,key,id)).inventory).toEqual(purchased.inventory);
 const next=await call(request,undefined,id) as KqMediumSnapshot & {mixQuote?:KqBedMixQuote};
 expect(next.mixQuote).toMatchObject({available:true,dosage});
 expect(next.mixQuote?.quoteKey).not.toBe(initial.mixQuote?.quoteKey);
 const fillOrder={...request,action:"bed-mix",quoteKey:next.mixQuote!.quoteKey};
 const fillKey=randomUUID(),result=await call(fillOrder,fillKey,id);
 expect(result.cashCents).toBe(194030-next.mixQuote!.costCents);
 expect((await call(fillOrder,fillKey,id)).cashCents).toBe(result.cashCents);
 expect(result.livingSoil!.beds.bac).toMatchObject({volumeMl:250000,mix:{dosage}});
 expect((await call(undefined,null,id)).livingSoil!.beds.bac).toEqual(result.livingSoil!.beds.bac);
});

it("introduces worms in a fresh or occupied bed and gains air without changing water or past readings",async()=>{
 await db.exec(read("20261211184000_kq_worms_aerate"));
 const create=async()=>{
  const id=randomUUID();
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,layout]);
  await call(fill,undefined,id);
  await db.query("UPDATE kq_living_beds SET mix=jsonb_build_object('profile',jsonb_build_object('air',34,'dryRate',100,'rootStress',0)) WHERE user_id=$1",[id]);
  return id;
 };
 const get=async(id:string)=>(await call(undefined,null,id)).livingSoil!.beds.bac;
 const buy=async(id:string)=>({action:"bed-worms",zoneId:"bac",expectedCents:750,expectedRevision:(await get(id)).revision});
 const [newBed,planted,twin]=await Promise.all([create(),create(),create()]);
 await call(await buy(newBed),undefined,newBed);
 expect(await get(newBed)).toMatchObject({worms:true,covered:false,residueUnits:0,colonies:{worms:{points:3}}});
 const card=randomUUID(),code="test-worm-air";
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
 const modelRun=async(id:string)=>{
  const run=randomUUID();
  await db.query("UPDATE kq_warehouse_layouts SET state=jsonb_set(state,'{zones,0,buddieCode}',to_jsonb($2::text)) WHERE user_id=$1",[id,code]);
  await db.query("INSERT INTO kq_runs(id,user_id,buddie_card_definition_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,$3,'bac',$4,now(),75,now())",
   [run,id,card,{warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},warehousePreparations:{bac:{used:{}}},varietyCode:code,stageIndex:1,phase:"prepare"}]);
  return run;
 };
 const run=await modelRun(planted);
 await modelRun(twin);
 const command=await buy(planted),key=randomUUID(),before=await call(undefined,null,planted);
 await expect(call({...command,expectedCents:1},undefined,planted)).rejects.toThrow("kq_medium_price");
 const after=await call(command,key,planted);
 expect(after.cashCents).toBe(before.cashCents-750);
 expect((await call(command,key,planted)).cashCents).toBe(after.cashCents);
 expect((await get(twin)).worms).toBe(false);
 await expect(call(await buy(planted),undefined,planted)).rejects.toThrow("kq_bed_worm_habitat");
 await expect(call({action:"bed-remove",zoneId:"bac",expectedRevision:(await get(planted)).revision},undefined,planted)).rejects.toThrow("kq_bed_unavailable");
 const {rows:[r]}=await db.query(`SELECT active_run::text, ARRAY[
   kq_bed_worm_air(b,70,worm_galleries_since-interval '1 second'),
   kq_bed_worm_air(b,70,worm_galleries_since),
   kq_bed_worm_air(b,70,kq_game_elapsed_deadline(worm_galleries_since,43201,rpc_kq_game_clock_cutover())),
   kq_bed_worm_air(b,70,kq_game_elapsed_deadline(worm_galleries_since,86401,rpc_kq_game_clock_cutover())),
   kq_bed_worm_air(b,95,kq_game_elapsed_deadline(worm_galleries_since,86401,rpc_kq_game_clock_cutover())),
   kq_bed_worm_air(b,35,kq_game_elapsed_deadline(worm_galleries_since,86401,rpc_kq_game_clock_cutover()))
 ] bonus FROM kq_living_beds b WHERE user_id=$1`,[planted]);
 expect(r).toEqual({active_run:run,bonus:[0,0,3,6,0,0]});
 const {rows:[comparison]}=await db.query(`SELECT b.colonies->'habitat'->>'water' AS water, b.colonies->'habitat'->>'wormAirBonus' AS bonus
  FROM (SELECT kq_bed_colony_benefits(b,statement_timestamp()) colonies FROM kq_living_beds b WHERE user_id=$1) b`,[planted]);
 expect(comparison).toEqual({water:"75",bonus:"0"});
 expect((await get(planted)).colonies?.habitat?.samples).toBe(0);
 // Project both real histories across multiple intervals strictly before
 // release. Only the treated bed now has worms, but none then.
 const {rows:[past]}=await db.query<{treated:{slot:number;air_last:number;pressure:string};control:{slot:number;air_last:number;pressure:string}}>(`WITH cutoff AS (
  SELECT worm_galleries_since-interval '1 second' AS at FROM kq_living_beds WHERE user_id=$1
 ), projected AS (
  SELECT h.user_id,to_jsonb(public.kq_bed_habitat_project(
   jsonb_populate_record(h,jsonb_build_object('since',c.at-interval '1 day')),
   r,34,c.at))-'user_id'-'run_id' AS report
  FROM kq_bed_habitat_history h JOIN kq_runs r ON r.id=h.run_id CROSS JOIN cutoff c WHERE h.user_id IN ($1,$2)
 ) SELECT a.report treated,b.report control FROM projected a,projected b WHERE a.user_id=$1 AND b.user_id=$2`,[planted,twin]);
 expect(past.treated.slot).toBeGreaterThan(0);
 expect(past.treated).toEqual(past.control);
 // No mulch means low population, not zero galleries. Keep this
 // separate from the conditions for the compost-recycling bonus.
 await db.query("UPDATE kq_living_beds SET worm_points=1 WHERE user_id=$1",[planted]);
 expect((await get(planted)).colonies).toMatchObject({worms:{points:1,capacity:1,status:"low"},recycleSteady:false});

 // The same irrigation at the comparison instant keeps the experiment in the
 // useful moisture range rather than measuring the deliberately disabled dry case.
 await db.query(`UPDATE kq_runs SET warehouse_water_percent=75,warehouse_water_at=(
  SELECT kq_game_elapsed_deadline(worm_galleries_since,86401,rpc_kq_game_clock_cutover()) FROM kq_living_beds WHERE user_id=$1
 ) WHERE user_id IN ($1,$2)`,[planted,twin]);
 const {rows:[result]}=await db.query<{treated:{airIndex:number;water:number;wormAirBonus:number};control:{airIndex:number;water:number;wormAirBonus:number}}>(`WITH observed AS (
  SELECT kq_game_elapsed_deadline(worm_galleries_since,86401,rpc_kq_game_clock_cutover()) AS at FROM kq_living_beds WHERE user_id=$1
 ) SELECT public.kq_bed_habitat_summary(w,o.at) treated,public.kq_bed_habitat_summary(c,o.at) control
 FROM kq_living_beds w,kq_living_beds c,observed o WHERE w.user_id=$1 AND c.user_id=$2`,[planted,twin]);
 expect(result.treated.water).toBe(result.control.water);
 expect(result.treated.airIndex-result.control.airIndex).toBe(6);
 expect(result.treated.wormAirBonus).toBe(6);
 expect(result.control.wormAirBonus).toBe(0);

},30000);

it("restitue des nutriments différents pour les cinq paillages, sans les compter deux fois ni toucher à la réserve",async()=>{
 const make=async()=>{
  const id=randomUUID();
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,layout]);
  await call(fill,undefined,id);return id;
 };
 const get=async(id:string)=>(await call(undefined,null,id)).livingSoil!.beds.bac;
 async function place(id:string,material:string,cents:number){
  if(material==="residues")await db.query("INSERT INTO kq_bed_mulch_stock VALUES($1,'residues',1)",[id]);
  return call({action:"bed-mulch",zoneId:"bac",expectedRevision:(await get(id)).revision,
   material,origin:material==="residues"?"stock":"buy",expectedCents:cents,expectedMinutes:30},undefined,id);
 }
 const legacy=await make();await place(legacy,"leaves",500);
 const before=await get(legacy);
 await db.exec(read("20261212201500_kq_mulch_nutrient_profiles"));
 const zero={n:0,p:0,k:0};
 expect(await get(legacy)).toMatchObject({mulch:before.mulch,reserve:before.reserve,
  mulchNutrients:{layer:null,returned:zero}});
 const profiles=[
  ["residues",0,{n:8,p:5,k:5}],["leaves",500,{n:6,p:3,k:7}],["straw",450,{n:2,p:2,k:9}],
  ["chips",650,{n:1,p:1,k:2}],["jute",950,{n:0,p:0,k:0}]
 ] as const;
 const decomp:number[]=[];
 for(const [code,cost,potential] of profiles){
  const id=await make();const snapshot=(await place(id,code,cost)).livingSoil!;
  expect(snapshot.mulchOptions?.[code].nutrients).toEqual(potential);
  expect(snapshot.beds.bac.mulchNutrients?.returned).toEqual(zero);
  const measure=async(ratio:number)=>(await db.query<{s:NonNullable<KqMediumSnapshot["livingSoil"]>["beds"][string]["mulchNutrients"]}>(`
   SELECT kq_bed_mulch_nutrients(b,kq_game_elapsed_deadline(mulch_since,
    kq_game_elapsed_seconds(mulch_since,coalesce(mulch_breakdown_until,mulch_until),rpc_kq_game_clock_cutover()) * $2::numeric,
    rpc_kq_game_clock_cutover())) s FROM kq_living_beds b WHERE user_id=$1`,[id,ratio])).rows[0].s!;
  const half=await measure(.5);
  if(code==="jute")expect(half).toEqual({layer:null,returned:zero});
  else {
   decomp.push(half.layer!.decomposedPercent);
   expect(half.returned).toEqual(half.layer!.released);
   for(const axis of ["n","p","k"] as const)expect(half.returned[axis]+half.layer!.remaining[axis]).toBe(potential[axis]);
   if(code==="straw")expect(half.returned.k).toBeGreaterThan(half.returned.n+half.returned.p);
  }
  expect((await measure(1)).returned).toEqual(potential);
  expect(await measure(3)).toEqual(await measure(1));
  // Restore a historical complete layer without invoking placement again.
  await db.query(`UPDATE kq_living_beds SET mulch_since=now()-interval '31 days',mulch_until=now()-interval '1 day',
   mulch_breakdown_until=CASE WHEN mulch_breakdown_mode IS NULL THEN NULL ELSE now()-interval '2 days' END WHERE user_id=$1`,[id]);
  const expired=await get(id);
  expect(expired.mulchNutrients?.returned).toEqual(potential);
  const cmd={action:"bed-mulch-remove",zoneId:"bac",expectedRevision:expired.revision,expectedCents:0,expectedMinutes:30};
  const key=randomUUID();
  for(let i=0;i<2;i++)expect((await call(cmd,key,id)).livingSoil!.beds.bac).toMatchObject({
   reserve:expired.reserve,mulch:null,mulchNutrients:{returned:potential,layer:null}});
  // New cover starts its own release clock and does not recreate the previous credits.
  expect((await place(id,"leaves",500)).livingSoil!.beds.bac.mulchNutrients?.returned).toEqual(potential);
 }
 expect(new Set(decomp).size).toBe(4);
 const early=await make();await place(early,"straw",450);
 await db.query(`UPDATE kq_living_beds SET mulch_since=now()-interval '2 days',mulch_until=now()+interval '3 days',
  mulch_breakdown_until=now()+interval '2 days' WHERE user_id=$1`,[early]);
 const beforeRemoval=await get(early);
 expect(beforeRemoval.mulchNutrients!.returned.k).toBeGreaterThan(0);
 expect(beforeRemoval.mulchNutrients!.returned.k).toBeLessThan(9);
 const removed=(await call({action:"bed-mulch-remove",zoneId:"bac",expectedRevision:beforeRemoval.revision,
  expectedCents:0,expectedMinutes:30},undefined,early)).livingSoil!.beds.bac;
 expect(removed.mulchNutrients).toEqual({layer:null,returned:beforeRemoval.mulchNutrients!.returned});
 const farFuture=(await db.query<{s:typeof removed.mulchNutrients}>(`
  SELECT kq_bed_mulch_nutrients(b,now()+interval '1 year') s FROM kq_living_beds b WHERE user_id=$1`,[early])).rows[0].s;
 expect(farFuture).toEqual(removed.mulchNutrients);
 expect((await get(legacy)).mulchNutrients?.returned).toEqual(zero);
},30000);

it("tarife les habitants selon la surface et attribue le profil au seul lot de son bac",async()=>{
 await db.exec(read("20261213124500_kq_bed_flower_profile"));
 const player=randomUUID(), outsider=randomUUID(), one=randomUUID(), two=randomUUID(), cardA=randomUUID(), cardB=randomUUID();
 const wide={...layout,zones:[{...zones[0],buddieCode:"eco-a"},{...zones[0],id:"grand",name:"Grand bac",x:6,width:2,buddieCode:"eco-b"}]};
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,'eco-a'),($2,'eco-b')",[cardA,cardB]);
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000),($2,200000)",[player,outsider]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[player,wide]);
 for(const [zoneId,area] of [["bac",1],["grand",2]] as const){
  const prepared=await call({...fill,zoneId,expectedArea:area,expectedCents:12900*area},undefined,player);
  expect(prepared.livingSoil!.faunaPricesPerM2).toBe(true);
  const view=prepared.livingSoil!.beds[zoneId], key=randomUUID();
  await expect(call({action:"bed-worms",zoneId,expectedRevision:view.revision,expectedCents:1},key,player)).rejects.toThrow("kq_medium_price");
  const order={action:"bed-worms",zoneId,expectedRevision:view.revision,expectedCents:750*area};
  const bought=await call(order,key,player);expect(bought.cashCents).toBe(prepared.cashCents-750*area);
  expect((await call(order,key,player)).cashCents).toBe(bought.cashCents);
  const bed=bought.livingSoil!.beds[zoneId];
  const covered=await call({action:"bed-mulch",zoneId,expectedRevision:bed.revision,material:"leaves",
    origin:"buy",expectedCents:500*area,expectedMinutes:30*area},undefined,player);
  const grow=covered.livingSoil!.beds[zoneId];
  if(area===2) await expect(call({action:"bed-fauna",zoneId,expectedRevision:grow.revision,expectedCents:450},undefined,player)).rejects.toThrow("kq_bed_plan_changed");
  const fauna=await call({action:"bed-fauna",zoneId,expectedRevision:grow.revision,expectedCents:450*area},undefined,player);
  expect(fauna.cashCents).toBe(covered.cashCents-450*area);
  const run=area===1?one:two;
  const state={warehouse:{version:2,zoneId,activeAreaM2:area,preparationVersion:2},warehousePreparations:{[zoneId]:{used:{}}},stageIndex:4,phase:"rolled",rulesVersion:3,varietyCode:area===1?"eco-a":"eco-b"};
  await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,$3,$4,$5,now(),70,now())",[run,player,zoneId,area===1?cardA:cardB,state]);
 }
 // Verify the actual sampler, not only the calculation from already recorded counts.
 const observed=await db.query(`WITH x AS (
  SELECT b, jsonb_populate_record(r,jsonb_build_object('warehouse_water_percent',70,'warehouse_water_at',now()-interval '122 minutes')) AS r,
  jsonb_populate_record(h,jsonb_build_object('since',now()-interval '122 minutes','slot',0)) AS h
  FROM kq_living_beds b JOIN kq_runs r ON r.id=b.active_run
  JOIN kq_bed_habitat_history h ON h.run_id=r.id WHERE r.id=$1
 ) SELECT (kq_bed_habitat_project(h,r,65,now())).flower_fit AS fit FROM x`,[one]);
 // The native actions are dated now, so the current layer could not have helped an earlier sample.
 expect(observed.rows).toEqual([{fit:0}]);
 await db.query("UPDATE kq_living_beds SET mulch_since=now()-interval '12 hours',worm_galleries_since=now()-interval '12 hours' WHERE active_run=$1",[one]);
 const collected=await db.query(`WITH x AS (
  SELECT jsonb_populate_record(r,jsonb_build_object('warehouse_water_percent',70,'warehouse_water_at',now()-interval '122 minutes')) AS r,
  jsonb_populate_record(h,jsonb_build_object('since',now()-interval '122 minutes','slot',0)) AS h
  FROM kq_runs r JOIN kq_bed_habitat_history h ON h.run_id=r.id WHERE r.id=$1
 ) SELECT (kq_bed_habitat_project(h,r,65,now())).flower_fit AS fit,
 (kq_bed_habitat_project(h,r,65,now())).flower_active AS active FROM x`,[one]);
 expect(collected.rows).toEqual([{fit:1,active:1}]);
 // Replay native near-boundary habitat projections with a controlled mature/healthy period.
 await db.query(`UPDATE kq_bed_habitat_history SET since=now()-interval '16 hours 1 second',slot=8,
  flower_fit=CASE WHEN zone_id='bac' THEN 8 ELSE 0 END,
  flower_active=CASE WHEN zone_id='bac' THEN 8 ELSE 0 END WHERE user_id=$1`,[player]);
 const profile=async(owner:string,run:string)=>(await db.query<{p:unknown}>("SELECT rpc_kq_bed_flower_bonus($1,$2) p",[owner,run])).rows[0].p;
 expect(await profile(player,one)).toMatchObject({zoneId:"bac",area:1,terpenes:6,cannabinoids:4});
 expect(await profile(player,two)).toMatchObject({zoneId:"grand",area:2,terpenes:0,cannabinoids:0});
 expect(await profile(outsider,one)).toBeNull();
 expect(await profile(player,one)).toEqual(await profile(player,one));
 expect((await db.query("SELECT has_function_privilege('authenticated','public.rpc_kq_bed_flower_bonus(uuid,uuid)','execute') AS fn")).rows).toEqual([{fn:false}]);
},30000);

it("transfère deux récoltes comparables au Stockage une seule fois après le Séchoir",async()=>{
 const install=async(file:string,fn:string)=>{
  const def=read(file).match(new RegExp("CREATE (?:OR REPLACE )?FUNCTION public\\."+fn+"\\([\\s\\S]*?\\$\\$;","i"))?.[0];
  if(!def)throw new Error("Missing "+fn);
  // The shared warehouse fixture stores run status as text.
  await db.exec(fn==="rpc_kq_update_run_state" ? def.replaceAll("::public.kq_run_status","::text") : def);
 };
 await db.exec(`
   ALTER TABLE kq_runs ADD COLUMN integrity_code text;
   ALTER TABLE kq_flowers ALTER COLUMN id SET DEFAULT gen_random_uuid(),ALTER COLUMN status SET DEFAULT 'available',
    ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
    ADD COLUMN variety_code text,ADD COLUMN variety_name text,ADD COLUMN quality smallint,
    ADD COLUMN traits text[],ADD COLUMN combos text[],ADD COLUMN battle_stats jsonb,ADD COLUMN rules_version smallint,
    ADD COLUMN cannabinoid_report jsonb,ADD COLUMN cultivation_profile jsonb,ADD COLUMN terpene_report jsonb;
   CREATE UNIQUE INDEX uq_rehearsal_one_flower_per_run ON kq_flowers(run_id);
 `);
 await install("20261010000100_kq_culture_care","kq_care_state_valid");
 await install("20261010000100_kq_culture_care","rpc_kq_update_run_state");
 await db.exec("ALTER FUNCTION rpc_kq_update_run_state(uuid,uuid,timestamptz,text,jsonb,jsonb) RENAME TO kq_update_run_before_campaign");
 await install("20261013000200_kq_shared_campaigns","rpc_kq_update_run_state");
 await install("20261204000100_kq_incident_persistence","kq_record_incident_flower_terpenes");
 await db.exec("DROP FUNCTION kq_drying_requires_transfer(jsonb)");
 await install("20261209001200_kq_dryer_thermostat","kq_drying_transfer_ready_at");
 await install("20261209000600_kq_shared_postharvest_routes","kq_drying_requires_transfer");
 await install("20261209000600_kq_shared_postharvest_routes","kq_drying_pending_transfers");
 // The fixture uses the real transfer, allocator, and lot constructor; only
 // the surrounding shell tables and the clock are local to the test.
 await db.exec(`
  ALTER TABLE kq_flowers ADD COLUMN burned_at timestamptz;
  ALTER TABLE kq_storage_lots ADD COLUMN user_id uuid,ADD COLUMN state jsonb,
   ADD COLUMN revision bigint DEFAULT 1,ADD COLUMN overflow_sold_units int DEFAULT 0;
  ALTER TABLE kq_storage_lots ALTER COLUMN original_units SET DEFAULT 0;
  CREATE TABLE kq_storage_accounts(user_id uuid PRIMARY KEY,default_method_code text DEFAULT 'STORAGE-GLASS',
   owned_method_codes text[] DEFAULT ARRAY['STORAGE-GLASS'],capacity_initialized boolean DEFAULT false);
  CREATE TABLE kq_storage_containers(user_id uuid,container_code text,quantity int,PRIMARY KEY(user_id,container_code));
  CREATE TABLE kq_market_lots(flower_id uuid,status text,harvest_grams numeric);
  CREATE TABLE kq_commerce_batches(flower_id uuid);
  CREATE TABLE kq_commerce_stock(id uuid,flower_id uuid,remaining_units int,equivalent_units int,initial_units int);
  CREATE TABLE kq_online_listings(user_id uuid,stock_id uuid,remaining_packets int,format_grams int);
  CREATE TABLE fixture_storage_clock(at_time timestamptz NOT NULL);
  INSERT INTO fixture_storage_clock VALUES(now());
  CREATE FUNCTION fixture_storage_now() RETURNS timestamptz LANGUAGE sql STABLE
   AS $$ SELECT at_time FROM public.fixture_storage_clock $$;
  DROP FUNCTION kq_storage_harvest_units(uuid);
 `);
 for(const [file,names] of [
  ["20261010000200_storage_curing",["kq_storage_method","kq_storage_create_lot"]],
  ["20261010000300_storage_capacity",["kq_storage_container","kq_storage_initialize","kq_storage_remaining","kq_storage_harvest_units","kq_storage_settle","kq_storage_allocate"]],
  ["20261012000500_kq_warehouse_service_zones",["kq_warehouse_installed_containers","kq_warehouse_usable_containers","kq_warehouse_storage_capacity_units",
   "kq_warehouse_reserved_storage_units","kq_warehouse_packed_stock_units","kq_warehouse_free_service_slots"]],
  ["20261012000300_kq_warehouse_storage",["kq_is_warehouse_flower"]],
 ] as const) for(const name of names) await install(file,name);
 await db.exec("ALTER FUNCTION kq_storage_create_lot(uuid) RENAME TO kq_storage_create_lot_without_capacity");
 await install("20261010000300_storage_capacity","kq_storage_create_lot");
 await db.exec(read("20261010000700_storage_curing_six_hours"));
 const migrationSection=(file:string,start:string,end:string,bodyOpen:string)=>{
  const sql=read(file), a=sql.indexOf(start),b=sql.indexOf(end,a+start.length);
  if(a<0||b<a)throw new Error("Missing migration slice: "+file);
  return bodyOpen+sql.slice(a,b)+"END $$;";
 };
 await db.exec(migrationSection("20261029000300_kq_curing_before_jury","DO $$ DECLARE body TEXT; fragment TEXT; BEGIN",
  "END $$;",""));
 await db.exec(migrationSection("20261012000300_kq_warehouse_storage",
  " SELECT pg_get_functiondef('public.kq_storage_allocate"," SELECT pg_get_functiondef('public.kq_storage_sell_overflow",
  "DO $$ DECLARE body TEXT; fragment TEXT; BEGIN\n"));
 await db.exec(migrationSection("20261012000500_kq_warehouse_service_zones",
  " SELECT pg_get_functiondef('public.kq_storage_allocate"," SELECT pg_get_functiondef('public.kq_validate_warehouse_run_start",
  "DO $$ DECLARE body TEXT; fragment TEXT; BEGIN\n"));
 await install("20261208001600_kq_drying_transfer","kq_storage_after_harvest");
 await install("20261208001600_kq_drying_transfer","rpc_kq_transfer_dried_lot");
 await db.exec(`
  CREATE TRIGGER kq_storage_after_harvest AFTER INSERT OR UPDATE OF status ON kq_flowers
   FOR EACH ROW WHEN(NEW.status='available') EXECUTE FUNCTION kq_storage_after_harvest();
  DO $$ DECLARE body text; BEGIN
   body:=pg_get_functiondef('public.rpc_kq_transfer_dried_lot(uuid,uuid)'::regprocedure);
   EXECUTE replace(replace(body,$s$(source#>>'{cultureCycle,dryingReadyAt}')::timestamptz$s$,
     'public.kq_drying_transfer_ready_at(source)::timestamptz'),'now()','public.fixture_storage_now()');
   body:=pg_get_functiondef('public.kq_storage_create_lot_without_capacity(uuid)'::regprocedure);
   EXECUTE replace(body,'now()','public.fixture_storage_now()');
  END $$;
  REVOKE ALL ON FUNCTION public.rpc_kq_transfer_dried_lot(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
  GRANT EXECUTE ON FUNCTION public.rpc_kq_transfer_dried_lot(uuid,uuid) TO service_role;
 `);
 await db.exec(`
  CREATE TRIGGER kq_record_incident_flower_terpenes BEFORE INSERT ON kq_flowers FOR EACH ROW EXECUTE FUNCTION kq_record_incident_flower_terpenes();
  DO $$ DECLARE body text; BEGIN
   body:=pg_get_functiondef('public.kq_update_run_before_campaign(uuid,uuid,timestamptz,text,jsonb,jsonb)'::regprocedure);
   EXECUTE replace(body,$s$'state',p_next_state,'flower'$s$,$s$'state',(SELECT r.state FROM public.kq_runs r WHERE r.id=p_run_id),'flower'$s$);
  END $$;
 `);
 await db.exec(read("20261213141000_kq_harvest_origin"));
 await db.exec(read("20261218121000_kq_harvest_mass_receipt"));
 await db.exec(read("20261218170000_kq_drying_transfer_receipt_replay"));
 const [{user_id:owner,bac,grand}]= (await db.query<{user_id:string;bac:string;grand:string}>(`
  SELECT user_id,max(run_id::text) FILTER(WHERE zone_id='bac') bac,max(run_id::text) FILTER(WHERE zone_id='grand') grand
  FROM kq_bed_habitat_history WHERE flower_fit=8 OR zone_id='grand' GROUP BY user_id HAVING count(DISTINCT zone_id)=2`)).rows;
 const starter=createKqWarehouseStarter();
 const template=starter.zones[0];
 const plan=getKqWarehouseQuote({...starter,preparedAreaM2:5,postHarvestLayout:1 as const,dryingClimate:{heat:false,dehumidify:false,airflow:true},
  zones:[{...template,optionCodes:["SIM-SUBSTRATE-01"],id:"bac",name:"Bac",x:3,y:4,width:1,height:1},{...template,optionCodes:["SIM-SUBSTRATE-01"],id:"grand",name:"Grand",x:6,y:4,width:2,height:1}],
  serviceZones:[{id:"filet",name:"Filet",kind:"drying" as const,deviceCode:"SJ-DRYIT90",x:1,y:1,width:1,height:1}]},starter).nextState;
 await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[owner,plan]);
 const readRun=async(run:string,user:string)=>(await db.query<{state:KqGameState;status:string;updated_at:string}>(
  "SELECT state,status,warehouse_zone_id,updated_at::text FROM kq_runs WHERE id=$1 AND user_id=$2",[run,user])).rows[0];
 const rpcNames:string[]=[];
 rehearsal.client.mockReturnValue({
  from(table:string) {
   const filter:Record<string,string>={};
   const chain={select:()=>chain,eq:(key:string,value:string)=>{filter[key]=value;return chain},
    maybeSingle:async()=>{if(table!=="kq_runs")throw Error("unexpected table: "+table);return {data:await readRun(filter.id,filter.user_id),error:null}},
    in:async(_key:string,ids:string[])=>{if(table!=="kq_flowers")throw Error("unexpected table: "+table);
      return {data:(await db.query("SELECT id,run_id,status,created_at::text FROM kq_flowers WHERE owner_id=$1 AND run_id=ANY($2::uuid[])",[filter.owner_id,ids])).rows,error:null}}};
   return chain;
  },
  async rpc(name:string,args:Record<string,unknown>) {
   rpcNames.push(name);
   const parameters=name==="rpc_kq_bed_flower_bonus"?[args.p_user_id,args.p_run_id]:
    name==="rpc_kq_record_harvest_mass_receipt"?[args.p_user_id,args.p_run_id,args.p_expected_updated_at,args.p_receipt]:
    name==="rpc_kq_update_run_state"?[args.p_user_id,args.p_run_id,args.p_expected_updated_at,args.p_action,args.p_next_state,args.p_flower]:
    name==="rpc_kq_transfer_dried_lot"?[args.p_user_id,args.p_flower_id]:
    // This historical fixture has not installed V3 yet. Let the real DB
    // return function-not-found, as it would during a rolling deployment.
    name==="rpc_kq_recycling_v3_cutoff"?[args.p_user_id,args.p_zone_id]:null;
   if(!parameters)throw Error("unexpected RPC: "+name);
   try{return {data:(await db.query<{result:unknown}>(`SELECT ${name}(${parameters.map((_,i)=>"$"+(i+1)).join(",")}) result`,parameters)).rows[0].result,error:null}}
   catch(error){return {data:null,error:{message:String(error)}}}
  },
 });
 const instant=Date.now(), iso=(t:number)=>new Date(t).toISOString();
 const base=startKqGame(93051,{deckCodes:[]});
 const profile=getKqBuddieCultivationProfile(base.varietyCode);
 const details={terpenes:68,cannabinoidExpression:65};
 const tracked:Record<string,{flowerId:string;bookedAt:string;readyAt:string;harvest:[number,number];dried:[number,number];grams:number}>={};
 for(const [zone,run] of [["bac",bac],["grand",grand]] as const) {
  const appointment=instant+(zone==="grand"?8*3600000:0);
  rehearsal.now=iso(appointment);
  const cycle=createKqCultureCycle({profile,plantedAt:appointment-21*86400000,businessStartedAt:iso(instant-22*86400000),accelerated:true});
  const warehouse=getKqWarehouseRunSnapshot(plan,0,zone,2,2,2,undefined,2);
  let seed=startKqGame(93051,{deckCodes:[],varietyCode:base.varietyCode,warehouse,cultivationProfile:profile});
  for(let n=0;n<4;n++){seed=applyKqRunAction({...seed,phase:"rolled",dice:[5,5,5]},"resolve");seed=applyKqRunAction(seed,"advance");}
  const state:KqGameState={...seed,care:{...seed.care!,...details},incidentVersion:1,phase:"rolled",dice:[5,5,5],
   cultureCycle:{...cycle,events:cycle.events.map((event,i)=>i===4?{...event,status:"available",openedAt:iso(appointment-1000),closesAt:iso(appointment+60000)}:event)}};
  await db.query("UPDATE kq_runs SET state=$2 WHERE id=$1",[run,state]);
  const before=await readRun(run,owner), calls=rpcNames.length;
  await expect(applyKqPlayerRunAction(owner,run,"resolve",{expectedStageIndex:4,expectedZoneId:zone==="bac"?"grand":"bac"}))
   .rejects.toThrow("ne correspond plus à la zone");
  expect(await readRun(run,owner)).toEqual(before);
  expect(rpcNames).toHaveLength(calls);
  const harvest=await applyKqPlayerRunAction(owner,run,"resolve",{expectedStageIndex:4,expectedZoneId:zone});
  expect(harvest.state.livingBedFlowerProfile).toMatchObject({zoneId:zone,terpenes:zone==="bac"?6:0,cannabinoids:zone==="bac"?4:0});
  await expect(applyKqPlayerRunAction(owner,run,"resolve",{expectedStageIndex:4})).rejects.toThrow();
  const options={expectedStageIndex:4,expectedZoneId:zone,dryingMethod:"net-dry-trim" as const};
  const book=await applyKqPlayerRunAction(owner,run,"advance",options);
  const massReceipt=book.state.harvestMassReceipt;
  expect(massReceipt).toMatchObject({version:1,basis:"flowers-only",lotId:run,zoneId:zone,varietyCode:base.varietyCode});
  expect(massReceipt!.initialFreshGrams).toBeCloseTo(massReceipt!.dryReferenceGrams+massReceipt!.initialWaterGrams,1);
  await expect(applyKqPlayerRunAction(owner,run,"advance",{...options,expectedZoneId:"inconnue"})).rejects.toThrow("ne correspond plus à la zone");
  const booking=book.state.cultureCycle?.dryingMethod;
  expect(booking).toMatchObject({code:"net-dry-trim",aromaLoss:2});
  const reload=await applyKqPlayerRunAction(owner,run,"advance",options);
  expect(reload).toMatchObject({state:book.state,replayed:true});
  await expect(applyKqPlayerRunAction(owner,run,"resolve",{expectedStageIndex:5})).rejects.toThrow("encore au séchoir");
  rehearsal.now=iso(Date.parse(book.state.cultureCycle!.dryingReadyAt!)+1000);
  // Start the final dryer dice at a reproducible roll, then use the real resolution/finalization entry points.
  await db.query("UPDATE kq_runs SET state=state||'{\"phase\":\"rolled\",\"dice\":[5,5,5]}' WHERE id=$1",[run]);
  await applyKqPlayerRunAction(owner,run,"resolve",{expectedStageIndex:5});
  const final=await applyKqPlayerRunAction(owner,run,"advance",{expectedStageIndex:5});
  const retry=await applyKqPlayerRunAction(owner,run,"advance",{expectedStageIndex:5});
  expect(final.persistedFlower).not.toBeNull();
  expect(final.state.harvestMassReceipt).toEqual(massReceipt);
  expect(retry).toMatchObject({state:final.state,persistedFlower:{id:final.persistedFlower!.id,status:"available"},replayed:true});
  expect(Date.parse(retry.persistedFlower!.createdAt)).toBe(Date.parse(final.persistedFlower!.createdAt));
  expect((await db.query("SELECT kq_drying_pending_transfers($1) lots",[owner])).rows[0]).toMatchObject({
   lots:expect.arrayContaining([expect.objectContaining({flowerId:final.persistedFlower!.id,varietyName:base.varietyName,
    readyAt:book.state.cultureCycle!.dryingReadyAt,units:Math.round(final.state.harvestGrams!*10),source:"manual",
    origin:expect.objectContaining({source:"manual",zoneId:zone,soil:harvest.state.livingBedFlowerProfile})})]),
  });
  const saved=(await db.query<{terpene:number;cannabinoid:number;variety:string}>("SELECT (terpene_report->>'score')::int terpene,(cannabinoid_report->>'score')::int cannabinoid,variety_code variety FROM kq_flowers WHERE run_id=$1",[run])).rows;
  expect(saved).toEqual([{terpene:final.state.care!.terpenes,cannabinoid:final.state.care!.cannabinoidExpression,variety:base.varietyCode}]);
  tracked[zone]={flowerId:final.persistedFlower!.id,bookedAt:book.state.cultureCycle!.harvestedAt!,readyAt:book.state.cultureCycle!.dryingReadyAt!,harvest:[harvest.state.care!.terpenes,harvest.state.care!.cannabinoidExpression],
   dried:[saved[0].terpene,saved[0].cannabinoid],grams:final.state.harvestGrams!};
 }
 expect(Date.parse(tracked.grand.bookedAt)-Date.parse(tracked.bac.bookedAt)).toBe(8*3600000);
 expect(Date.parse(tracked.grand.readyAt)).toBeGreaterThan(Date.parse(tracked.bac.readyAt));
 const clock=async(ms:number)=>db.query("UPDATE fixture_storage_clock SET at_time=$1",[iso(ms)]);
 const queued=async(id=owner)=>(await db.query<{lots:{flowerId:string}[]}>("SELECT kq_drying_pending_transfers($1) lots",[id])).rows[0].lots;
 const move=async(flowerId:string,expectedStatus=200)=>{
  const response=await postStorage(new Request("http://fixture.test/api/arena/placard/storage",{
   method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"transfer-dried",flowerId}),
  }));
  expect(response.status).toBe(expectedStatus);
  expect(response.headers.get("cache-control")).toContain("no-store");
  return response.json();
 };
 const rows=async()=>(await db.query<{state:KqStorageLot;revision:number;original_units:number}>(
  "SELECT state,revision::int,original_units FROM kq_storage_lots WHERE user_id=$1 ORDER BY flower_id",[owner])).rows;
 // Optional browser rehearsal snapshot: the same fictional pair, both
 // registered but not moved. Each browser action will rerun native SQL.
 if(process.env.KQ_PRIVATE_STOCK_FIXTURE){
  await db.exec("CREATE TABLE fixture_stock_scenario(data jsonb NOT NULL)");
  await db.query("INSERT INTO fixture_stock_scenario VALUES($1)",[{owner,tracked,initialAt:iso(Date.parse(tracked.bac.readyAt)-60000)}]);
  const dump=await db.dumpDataDir("gzip");
  writeFileSync(process.env.KQ_PRIVATE_STOCK_FIXTURE,Buffer.from(await dump.arrayBuffer()));
 }
 rehearsal.session.mockResolvedValue({customerId:owner,customer:{email:"fixture@example.test"}});
 const first=tracked.bac;
 await clock(Date.parse(first.readyAt)-1);
 expect(await move(first.flowerId,400)).toMatchObject({error:expect.stringContaining("pas fini de sécher")});
 expect(await rows()).toEqual([]);
 const ready=Math.max(...Object.values(tracked).map(lot=>Date.parse(lot.readyAt)));
 await clock(ready);
 expect(await move(first.flowerId,400)).toMatchObject({error:expect.stringContaining("reste au Séchoir")});
 expect(await rows()).toEqual([]);
 expect(await queued()).toHaveLength(2);
 rehearsal.session.mockResolvedValue({customerId:other,customer:{email:"other@example.test"}});
 expect(await queued(other)).toEqual([]);
 expect(await move(first.flowerId,400)).toMatchObject({error:expect.stringContaining("pas disponible")});
 rehearsal.session.mockResolvedValue({customerId:owner,customer:{email:"fixture@example.test"}});
 const storage={id:"pots",name:"Bocaux",kind:"storage",deviceCode:"BROR-JARS-48",x:1,y:6,width:2,height:1};
 await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[owner,{...plan,serviceZones:[...(plan.serviceZones??[]),storage]}]);
 await db.query("INSERT INTO kq_storage_accounts(user_id,capacity_initialized) VALUES($1,true)",[owner]);
 await db.query("INSERT INTO kq_storage_containers VALUES($1,'GLASS-1L',96)",[owner]);
 const stored:Record<string,number[]>={};
 // Reverse the order: the first stored lot isn't from the favorable bed.
 for(const zone of ["grand","bac"]){
  const lot=tracked[zone];
  const [receipt,retry]=await Promise.all([move(lot.flowerId),move(lot.flowerId)]) as KqDryingTransferReceipt[];
  expect(receipt).toMatchObject({flowerId:lot.flowerId,units:Math.round(lot.grams*10)});
  expect(Date.parse(receipt.transferredAt)).toBe(ready);
  expect(receipt.replayed).toBe(false);
  expect(retry).toEqual({...receipt,replayed:true});
  const saved=(await rows()).find(row=>row.state.flowerId===lot.flowerId)!;
  expect(saved.original_units).toBe(receipt.units);
  expect(saved.state.origin).toMatchObject({source:"manual",zoneId:zone,
   soil:{terpenes:zone==="bac"?6:0,cannabinoids:zone==="bac"?4:0}});
  expect(saved.state.capacity?.allocations.reduce((n,a)=>n+a.storedUnits,0)).toBe(receipt.units);
  expect(saved.state.capacity?.automaticOverflowSale).toBe(false);
  expect(Date.parse(saved.state.readyAt)-Date.parse(saved.state.curingStartedAt)).toBe(6*3600000);
  stored[zone]=[saved.state.baseline.care.terpenes,saved.state.baseline.care.cannabinoidExpression];
  expect(stored[zone]).toEqual(lot.dried);
  expect((await queued()).some(entry=>entry.flowerId===lot.flowerId)).toBe(false);
 }
 expect(await rows()).toHaveLength(2);
 expect(await queued()).toEqual([]);
 expect(stored.bac.map((score,i)=>score-stored.grand[i])).toEqual([6,4]);
 const persisted=await rows();
 await db.close();
 db=native?concurrent():new PGlite(database);
 await clock(ready+3600000);
 expect(await queued()).toEqual([]);
 expect(await move(first.flowerId)).toEqual({...persisted.find(row=>row.state.flowerId===first.flowerId)?.state.dryingTransfer,replayed:true});
 expect(await rows()).toEqual(persisted);
 const dryAt=iso(instant);
 for(const version of [1,2,3,4,5,6]){
  const cultureCycle={dryingClimate:{version},dryingReadyAt:dryAt};
  const {ready}=(await db.query<{ready:string|null}>("SELECT kq_drying_transfer_ready_at($1) ready",[{cultureCycle}])).rows[0];
  expect(kqSoloDryingTransferReadyAt(cultureCycle) ?? null).toBe(ready);
 }
 expect(rpcNames.filter(n=>n==="rpc_kq_bed_flower_bonus")).toHaveLength(2);
 expect(tracked.bac.dried.map((score,i)=>score-tracked.grand.dried[i])).toEqual([6,4]);
 console.info("Comparatif reproductible (indices et g de jeu):", JSON.stringify(Object.fromEntries(Object.entries(tracked).map(([zone,{harvest,dried,grams}])=>[zone,{harvest,dried,stored:stored[zone],grams}]))));
},30000);

it("part d’un bac vide et joue les cinq rendez-vous jusqu’au lot rangé sans injecter de score",async()=>{
 // Only the wall-clock interfaces of this isolated database are remapped.
 await db.exec(`
  DO $$ DECLARE body text; fn regprocedure; BEGIN
   FOR fn IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND (p.proname LIKE ANY(ARRAY['kq_medium_%','kq_bed_%','kq_living_bed_%','kq_worm_%'])
      OR p.proname IN ('rpc_kq_medium','rpc_kq_bed_flower_bonus'))
   LOOP
    body:=pg_get_functiondef(fn);
    IF body ~ '(statement_timestamp|clock_timestamp|now)\\(\\)' THEN
     EXECUTE regexp_replace(body,'(statement_timestamp|clock_timestamp|now)\\(\\)','public.fixture_storage_now()','g');
    END IF;
   END LOOP;
  END $$;
  CREATE TABLE fixture_cycle_scenario(data jsonb NOT NULL);
  CREATE TABLE fixture_cutover(at_time timestamptz NOT NULL);
  INSERT INTO fixture_cutover VALUES(now()-interval '1 day');
  CREATE OR REPLACE FUNCTION rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE
   AS $$ SELECT at_time FROM public.fixture_cutover $$;
 `);
 await db.exec(read("20261010000600_kq_care_explicit_problems"));
 const [{x:start}]=(await db.query<{x:string}>("SELECT date_trunc('milliseconds',now())::text x")).rows;
 const starter=createKqWarehouseStarter();
 const template=starter.zones[0];
 const plan=getKqWarehouseQuote({...starter,preparedAreaM2:5,postHarvestLayout:1 as const,dryingClimate:{heat:false,dehumidify:false,airflow:true},
  zones:[{...template,optionCodes:["SIM-SUBSTRATE-01"],id:"bac",name:"Bac",buddieCode:"HH2026-022",x:3,y:4,width:1,height:1}],
  serviceZones:[{id:"filet",name:"Filet",kind:"drying" as const,deviceCode:"SJ-DRYIT90",x:1,y:1,width:1,height:1},
   {id:"claie",name:"Claie",kind:"drying" as const,deviceCode:"SIM-DRYING-02",x:2,y:1,width:1,height:1}]},starter).nextState;
 const setup=async():Promise<CycleFixture>=>{
  const [owner,run,card]=Array.from({length:3},()=>randomUUID());
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,'HH2026-022')",[card]);
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,plan]);
  return {owner,run,card,start,plan};
 };
 const sample=await setup();
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[start]);
 await db.query("INSERT INTO fixture_cycle_scenario VALUES($1)",[sample]);
 if(process.env.KQ_PRIVATE_CYCLE_FIXTURE){
  const dump=await db.dumpDataDir("gzip");
  writeFileSync(process.env.KQ_PRIVATE_CYCLE_FIXTURE,Buffer.from(await dump.arrayBuffer()));
 }
 const play=async(f:CycleFixture,care:boolean,dry:"net"|"rack")=>{
  const c=privateBedCycle(db,f), act=(kind:Parameters<typeof c.action>[0])=>c.action(kind,randomUUID());
  await db.query("UPDATE fixture_storage_clock SET at_time=$1",[start]);
  await expect(act("sow")).rejects.toThrow("Remplis");
  await act("fill");
  if(care){await act("worms");await act("mulch");}
  await act("sow");
  expect((await c.status()).state?.stageIndex).toBe(0);
  for(let i=0;i<5;i++){
   await act(care?"water-next":"next");
   expect((await c.status()).state?.stageIndex).toBe(i);
   await act("roll");
   expect((await c.status()).state?.dice).toHaveLength(3);
   await act("resolve");
  }
  const picked=await c.status();
  expect(picked.state?.livingBedFlowerProfile?.slots).toBeGreaterThanOrEqual(8);
  expect(picked.state?.livingBedFlowerProfile?.zoneId).toBe("bac");
  await act(dry);
  expect((await c.status()).state?.cultureCycle?.dryingMethod?.code).toBe(dry==="net"?"net-dry-trim":"rack-wet-trim");
  await expect(act("roll")).rejects.toThrow("séchoir");
  await act("dry");await act("roll");await act("resolve");await act("finish");
  await expect(act("store")).rejects.toThrow("drying_transfer_no_space");
  await act("shelf");
  const receipt=await act("store");
  expect(receipt).toMatchObject({units:Math.round((await c.status()).state!.harvestGrams!*10)});
  expect(receipt?.replayed).toBe(false);
  expect(await act("store")).toEqual({...receipt,replayed:true});
  const end=await c.status();
  expect(end.lot?.baseline.care.terpenes).toBe(end.state?.care?.terpenes);
  expect(end.bed?.cycles).toBe(1);
  return {soil:picked.state?.livingBedFlowerProfile,units:receipt?.units};
 };
 const [handled,bare,alternate]=[await play(sample,true,"net"),await play(await setup(),false,"net"),await play(await setup(),true,"rack")];
 expect(handled.soil!.terpenes).toBeGreaterThan(bare.soil!.terpenes);
 expect(handled.soil!.cannabinoids).toBeGreaterThan(bare.soil!.cannabinoids);
 expect(alternate.soil).toEqual(handled.soil);
 console.info("Cycle complet (résultats fictifs):",JSON.stringify({handled,bare,alternate}));
},30000);

it("fait pousser et conserve les galeries sans pénaliser une absence longue",async()=>{
 await db.exec(read("20261213163000_kq_manual_bed_gallery_timeline"));
 const [player,run,card]=Array.from({length:3},()=>randomUUID());
 const anchor=(await db.query<{t:string}>("SELECT (clock_timestamp()-interval '10 minutes')::text t")).rows[0].t;
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[anchor]);
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,'eco-galeries')",[card]);
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[player]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[player,{
   ...layout,zones:[{...zones[0],buddieCode:"eco-galeries"}],
 }]);
 await call(fill,undefined,player);
 await db.query(`UPDATE kq_living_beds SET worms=true,worm_galleries_since=$2::timestamptz-interval '2 hours',
  mulch_code='leaves',mulch_since=$2::timestamptz-interval '2 hours',mulch_until=$2::timestamptz+interval '2 days'
  WHERE user_id=$1`,[player,anchor]);
 const state={warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
  warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:"eco-galeries"};
 await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
  VALUES($1,$2,'bac',$3,$4,$5,80,$5)`,[run,player,card,state,anchor]);
 const describe=async()=>{
  const [{early,wet,dry,visited}]=(await db.query<{early:Record<string,number>;wet:Record<string,number>;dry:Record<string,number>;visited:unknown}>(`
   WITH RECURSIVE inputs AS (
    SELECT jsonb_populate_record(h,jsonb_build_object('since',$2::timestamptz,'slot',0)) h,
      jsonb_populate_record(r,jsonb_build_object('warehouse_water_percent',83,'warehouse_water_at',$2::timestamptz,
        'warehouse_olla_start',$2::timestamptz,'warehouse_olla_end',$2::timestamptz+interval '13 hours',
        'warehouse_olla_ml',3000,'warehouse_olla_area',1)) r
    FROM kq_bed_habitat_history h JOIN kq_runs r ON r.id=h.run_id WHERE h.run_id=$1
   ), progressive(i, h) AS (
    SELECT 0,h FROM inputs UNION ALL
    SELECT i+1,public.kq_bed_habitat_project(progressive.h,inputs.r,55,
      public.kq_game_elapsed_deadline($2,(i+1)*21600,public.rpc_kq_game_clock_cutover())) FROM progressive,inputs WHERE i<160
   )
   SELECT to_jsonb(public.kq_bed_habitat_project(h,r,55,public.kq_game_elapsed_deadline($2,21600,public.rpc_kq_game_clock_cutover()))) early,
    to_jsonb(public.kq_bed_habitat_project(h,r,55,public.kq_game_elapsed_deadline($2,172800,public.rpc_kq_game_clock_cutover()))) wet,
    to_jsonb(public.kq_bed_habitat_project(h,r,55,public.kq_game_elapsed_deadline($2,3456000,public.rpc_kq_game_clock_cutover()))) dry,
    (SELECT to_jsonb(progressive.h) FROM progressive WHERE i=160) visited FROM inputs
  `,[run,anchor])).rows;return {early,wet,dry,visited};
 };
 const {early,wet,dry,visited}=await describe();
 expect(early).toMatchObject({gallery_top:3,gallery_mid:0,gallery_deep:0,slot:1});
 expect(wet.gallery_mid).toBeGreaterThan(0);
 expect(wet.gallery_deep).toBeGreaterThan(0);
 expect(dry).toEqual(visited);
 expect(dry).toMatchObject({pressure:"dry",slot:160,gallery_top:0,gallery_mid:0,gallery_deep:0});
 expect(dry.flower_fit).toBeGreaterThan(0);
 if(process.env.KQ_GALLERY_RECIPE_OUTPUT)writeFileSync(process.env.KQ_GALLERY_RECIPE_OUTPUT,JSON.stringify({early,wet,dry,visited}));
 // Opening the readout didn't save a checkpoint or age the bed.
 expect((await db.query("SELECT slot,gallery_top FROM kq_bed_habitat_history WHERE run_id=$1",[run])).rows[0]).toEqual({slot:0,gallery_top:0});
 // The real checkpoint trigger saves the last soil state at the next watering.
 const past=new Date(Date.now()-6*3600000).toISOString();
 await db.query("UPDATE kq_bed_habitat_history SET since=$2,gallery_top=6,gallery_mid=4,gallery_deep=2 WHERE run_id=$1",[run,past]);
 await db.query("UPDATE kq_runs SET warehouse_water_at=clock_timestamp(),warehouse_water_percent=72 WHERE id=$1",[run]);
 expect((await db.query<{slot:number}>("SELECT slot FROM kq_bed_habitat_history WHERE run_id=$1",[run])).rows[0].slot).toBeGreaterThan(0);
 await db.query("UPDATE kq_runs SET status='completed' WHERE id=$1",[run]);
 const retained=(await db.query("SELECT gallery_top,gallery_mid,gallery_deep FROM kq_bed_habitat_history WHERE run_id=$1",[run])).rows[0];
 const afterHarvest=(await call(undefined,null,player)).livingSoil!.beds.bac;
 await call({action:"bed-tidy",zoneId:"bac",expectedRevision:afterHarvest.revision,cover:false},undefined,player);
 const next=randomUUID();
 await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,'bac',$3,$4,now(),70,now())",[next,player,card,state]);
 expect((await db.query("SELECT gallery_top,gallery_mid,gallery_deep FROM kq_bed_habitat_history WHERE run_id=$1",[next])).rows[0]).toEqual(retained);
},30000);

it("fait reprendre le paillage après réhydratation, sans doubler les apports ni avancer à la lecture",async()=>{
 await db.exec(read("20261213171500_kq_manual_bed_reactive_mulch"));
 const player=randomUUID(),run=randomUUID(),card=randomUUID(),neighbour=randomUUID();
 const anchor=(await db.query<{t:string}>("SELECT (clock_timestamp()-interval '48 hours')::text t")).rows[0].t;
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[anchor]);
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,'eco-habitat-mulch')",[card]);
 for(const id of [player,neighbour]){
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,{
    ...layout,zones:[{...zones[0],buddieCode:"eco-habitat-mulch"}],
  }]);
  const bedNew=(await call(fill,undefined,id)).livingSoil!.beds.bac;
  const mulch=await call({action:"bed-mulch",zoneId:"bac",expectedRevision:bedNew.revision,material:id===player?"leaves":"jute",
    origin:"buy",expectedCents:id===player?500:950,expectedMinutes:30},undefined,id);
  expect(mulch.livingSoil!.beds.bac.mulchNutrients?.layer?.reactive??false).toBe(id===player);
 }
 // Store only a dated mould layer and natural initial bed/lot. Projection does not need screen polling.
 await db.query("UPDATE kq_living_beds SET mulch_since=$2::timestamptz-interval '50 minutes' WHERE user_id=$1",[player,anchor]);
 const state={warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
  warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:"eco-habitat-mulch"};
 await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
  VALUES($1,$2,'bac',$3,$4,$5,80,$5)`,[run,player,card,state,anchor]);
 type Progress={mulch_work:number;slot:number;water_last:number};
 const [{wet,dry,rewet,stepwise}]=(await db.query<{wet:Progress;dry:Progress;rewet:Progress;stepwise:Progress}>(`
  WITH RECURSIVE x AS (
   SELECT jsonb_populate_record(h,jsonb_build_object('since',$2::timestamptz,'slot',0)) h,
    jsonb_populate_record(r,jsonb_build_object('warehouse_water_percent',83,'warehouse_water_at',$2::timestamptz,
      'warehouse_olla_start',$2::timestamptz,'warehouse_olla_end',$2::timestamptz+interval '13 hours',
      'warehouse_olla_ml',3000,'warehouse_olla_area',1)) wet_run,
    jsonb_populate_record(r,jsonb_build_object('warehouse_water_percent',28,'warehouse_water_at',$2::timestamptz)) dry_run,
    jsonb_populate_record(r,jsonb_build_object('warehouse_water_percent',83,
      'warehouse_water_at',public.kq_game_elapsed_deadline($2,8*21600,public.rpc_kq_game_clock_cutover()))) rewet_run
   FROM kq_bed_habitat_history h JOIN kq_runs r ON r.id=h.run_id WHERE h.run_id=$1
  ), marks AS (
   SELECT i,public.kq_game_elapsed_deadline($2,i*21600,public.rpc_kq_game_clock_cutover()) t FROM generate_series(1,12) i
  ), states AS (
   SELECT public.kq_bed_habitat_project(h,wet_run,55,(SELECT t FROM marks WHERE i=8)) wet,
    public.kq_bed_habitat_project(h,dry_run,55,(SELECT t FROM marks WHERE i=8)) dry,rewet_run FROM x
  ), stepped(i,h) AS (
   SELECT 0,h FROM x UNION ALL
   SELECT m.i,public.kq_bed_habitat_project(s.h,CASE WHEN m.i<=8 THEN x.dry_run ELSE x.rewet_run END,55,m.t)
    FROM stepped s JOIN marks m ON m.i=s.i+1 CROSS JOIN x
  )
  SELECT to_jsonb(wet) wet,to_jsonb(dry) dry,to_jsonb(public.kq_bed_habitat_project(dry,rewet_run,55,(SELECT t FROM marks WHERE i=12))) rewet,
    (SELECT to_jsonb(h) FROM stepped WHERE i=12) stepwise FROM states
 `,[run,anchor])).rows;
 expect(wet.mulch_work).toBeGreaterThan(0);
 expect(dry).toMatchObject({mulch_work:0,slot:8});
 expect(rewet.mulch_work).toBeGreaterThan(dry.mulch_work);
 expect(rewet).toEqual(stepwise);
 expect((await db.query("SELECT slot,mulch_work FROM kq_bed_habitat_history WHERE run_id=$1",[run])).rows[0]).toEqual({slot:0,mulch_work:0});

 // Seal the control's rehydrated checkpoint; compare receipts, not only raw counters.
 await db.query(`UPDATE kq_bed_habitat_history h SET slot=$2,mulch_work=$3,mulch_work_since=b.mulch_since,
  mulch_work_code=b.mulch_code,closed_at=$4 FROM kq_living_beds b
  WHERE h.run_id=$1 AND h.user_id=b.user_id AND h.zone_id=b.zone_id`,[run,rewet.slot,rewet.mulch_work,anchor]);
 await db.query("UPDATE kq_runs SET status='completed' WHERE id=$1",[run]);
 const dayLater=new Date(Date.parse(anchor)+86400000).toISOString();
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[dayLater]);
 const snap=async()=>(await call(undefined,null,player)).livingSoil!.beds.bac;
 const before=await snap(), reported=before.mulchNutrients!;
 expect(reported.layer?.reactive).toBe(true);
 expect(reported.layer!.decomposedPercent).toBeGreaterThan(0);
 expect(reported.layer!.decomposedPercent).toBeLessThan(100);
 expect((await snap()).mulchNutrients).toEqual(reported);
 expect(reported.layer!.released.k+reported.layer!.remaining.k).toBe(7);
 const key=randomUUID(),remove={action:"bed-mulch-remove",zoneId:"bac",expectedRevision:before.revision,expectedCents:0,expectedMinutes:30};
 const removed=(await call(remove,key,player)).livingSoil!.beds.bac;
 expect(removed.mulchNutrients?.layer).toBeNull();
 expect(removed.mulchNutrients?.returned).toEqual(reported.returned);
 expect((await call(remove,key,player)).livingSoil!.beds.bac.mulchNutrients?.returned).toEqual(reported.returned);
 expect((await call(undefined,null,neighbour)).livingSoil!.beds.bac.mulchNutrients?.returned).toEqual({n:0,p:0,k:0});
 if(process.env.KQ_REACTIVE_MULCH_WITNESS)writeFileSync(process.env.KQ_REACTIVE_MULCH_WITNESS,JSON.stringify({wet,dry,rewet,reported,removed:removed.mulchNutrients}));
},30000);

it("redistribue la faune du bac par poche sans produire d’eau ni de population",async()=>{
 await db.exec(read("20261213175500_kq_manual_bed_local_habitat"));
 type Pockets={water:number[];worms:number[];springtails:number[];woodlice:number[]};
 const {rows:[match]}=await db.query<{leaves:Pockets;bare:Pockets;dry:Pockets}>(`
  WITH RECURSIVE p(i,fed,bare,dry) AS (
   SELECT 0,NULL::jsonb,NULL::jsonb,NULL::jsonb UNION ALL
   SELECT i+1,public.kq_bed_pockets_step(fed,56,100,ARRAY[12,12,12],ARRAY[12,8],false),
    public.kq_bed_pockets_step(bare,56,0,ARRAY[12,12,12],ARRAY[12,8],false),
    public.kq_bed_pockets_step(dry,20,100,ARRAY[12,12,12],ARRAY[12,8],true)
   FROM p WHERE i<8
  ) SELECT fed leaves,bare,dry FROM p WHERE i=8
 `);
 expect(match.leaves.woodlice).toEqual([11,1,0]);
 expect(match.leaves.springtails[0]).toBe(11);
 expect(match.bare.woodlice).toEqual([0,12,0]);
 expect(match.dry.woodlice[0]).toBe(0);
 for(const [sample,mean] of [[match.leaves,56],[match.bare,56],[match.dry,20]] as const){
  expect(sample.water.reduce((a,b)=>a+b)).toBe(mean*3);
  for(const key of ["worms","springtails","woodlice"] as const)expect(sample[key].reduce((a,b)=>a+b)).toBe(12);
 }
 const player=randomUUID(),run=randomUUID(),card=randomUUID();
 const anchor=(await db.query<{t:string}>("SELECT (clock_timestamp()-interval '48 hours')::text t")).rows[0].t;
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[anchor]);
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,'eco-habitat-pockets')",[card]);
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[player]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[player,{
  ...layout,zones:[{...zones[0],buddieCode:"eco-habitat-pockets"}],
 }]);
 const bed=(await call(fill,undefined,player)).livingSoil!.beds.bac;
 await call({action:"bed-mulch",zoneId:"bac",expectedRevision:bed.revision,material:"leaves",
  origin:"buy",expectedCents:500,expectedMinutes:30},undefined,player);
 await db.query("UPDATE kq_living_beds SET mulch_since=$2::timestamptz-interval '50 minutes',woodlouse_points=5,springtails=true WHERE user_id=$1",[player,anchor]);
 const state={warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
  warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:"eco-habitat-pockets"};
 await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
  VALUES($1,$2,'bac',$3,$4,$5,80,$5)`,[run,player,card,state,anchor]);
 type Tick={slot:number;pockets:Pockets;water_last:number};
 const {rows:[flow]}=await db.query<{before:Tick;after:Tick;long:Tick;replayed:Tick}>(`
  WITH RECURSIVE x AS (
   SELECT jsonb_populate_record(h,jsonb_build_object('since',$2::timestamptz,'slot',0)) h,
    jsonb_populate_record(r,jsonb_build_object('warehouse_water_percent',58,
      'warehouse_water_at',$2::timestamptz,'warehouse_medium_rate_percent',30)) before_run,
    jsonb_populate_record(r,jsonb_build_object('warehouse_water_percent',72,
      'warehouse_water_at',public.kq_game_elapsed_deadline($2,6*21600,public.rpc_kq_game_clock_cutover()))) after_run
   FROM kq_bed_habitat_history h JOIN kq_runs r ON r.id=h.run_id WHERE h.run_id=$1
  ), frames AS (
   SELECT i,public.kq_game_elapsed_deadline($2,i*21600,public.rpc_kq_game_clock_cutover()) t FROM generate_series(1,160) i
  ), baseline AS (
   SELECT public.kq_bed_habitat_project(h,before_run,55,(SELECT t FROM frames WHERE i=6)) prior,after_run FROM x
  ), stepped(i,h) AS (
   SELECT 6,prior FROM baseline UNION ALL
   SELECT f.i,public.kq_bed_habitat_project(s.h,b.after_run,55,f.t)
   FROM stepped s JOIN frames f ON f.i=s.i+1 CROSS JOIN baseline b
  )
  SELECT to_jsonb(prior) before,to_jsonb(public.kq_bed_habitat_project(prior,after_run,55,(SELECT t FROM frames WHERE i=7))) after,
   to_jsonb(public.kq_bed_habitat_project(prior,after_run,55,(SELECT t FROM frames WHERE i=160))) long,
   (SELECT to_jsonb(h) FROM stepped WHERE i=160) replayed FROM baseline
 `,[run,anchor]);
 expect(flow.long).toEqual(flow.replayed);
 expect(flow.after.pockets.water[0]).toBeGreaterThan(flow.after.pockets.water[2]);
 expect(flow.after.pockets.water.reduce((a,b)=>a+b)).toBe(flow.after.water_last*3);
 expect(flow.before.pockets.woodlice.some(Boolean)).toBe(true);
 expect((await db.query<{pockets:unknown}>("SELECT pockets FROM kq_bed_habitat_history WHERE run_id=$1",[run])).rows[0].pockets).toBeNull();
 // A real watering checkpoint stores the prior state; the normal snapshot serves it.
 await db.query("UPDATE kq_bed_habitat_history SET since=$2 WHERE run_id=$1",[run,anchor]);
 await db.query("UPDATE kq_runs SET warehouse_water_at=clock_timestamp(),warehouse_water_percent=72 WHERE id=$1",[run]);
 const saved=(await db.query<{pockets:Pockets}>("SELECT pockets FROM kq_bed_habitat_history WHERE run_id=$1",[run])).rows[0].pockets;
 expect(saved).toBeTruthy();
 const snap=(await call(undefined,null,player)).livingSoil!.beds.bac;
 expect(snap.colonies?.habitat?.pockets).toEqual(saved);
 if(process.env.KQ_POCKETS_WITNESS)writeFileSync(process.env.KQ_POCKETS_WITNESS,JSON.stringify({match,flow,bed:snap}));
},30000);

it("conserve le même réseau avant et après un arrosage du bac témoin",async()=>{
 const player=randomUUID(),run=randomUUID(),card=randomUUID();
 const anchor=(await db.query<{t:string}>("SELECT (clock_timestamp()-interval '18 hours')::text t")).rows[0].t;
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[anchor]);
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,'eco-same-bed-water')",[card]);
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[player]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[player,{
  ...layout,zones:[{...zones[0],buddieCode:"eco-same-bed-water"}],
 }]);
 const filled=await call(fill,undefined,player);
 await call({action:"bed-mulch",zoneId:"bac",expectedRevision:filled.livingSoil!.beds.bac.revision,material:"leaves",
  origin:"buy",expectedCents:500,expectedMinutes:30},undefined,player);
 await db.query(`UPDATE kq_living_beds SET mulch_since=$2::timestamptz-interval '50 minutes',
  worms=true,worm_galleries_since=$2::timestamptz-interval '15 minutes',springtails=true,woodlouse_points=5 WHERE user_id=$1`,[player,anchor]);
 const state={warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
  warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:"eco-same-bed-water"};
 await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,
  warehouse_water_percent,warehouse_water_at,warehouse_medium_rate_percent)
  VALUES($1,$2,'bac',$3,$4,$5,83,$5,100)`,[run,player,card,state,anchor]);
 await db.query("UPDATE kq_bed_habitat_history SET since=$2 WHERE run_id=$1",[run,anchor]);
 const at=async(slot:number)=>(await db.query<{t:string}>(`SELECT
  kq_game_elapsed_deadline($1,$2*21600,public.rpc_kq_game_clock_cutover())::text t`,[anchor,slot])).rows[0].t;
 const action=await at(7), next=await at(8);
 type Bed=NonNullable<KqMediumSnapshot["livingSoil"]>["beds"][string];
 type Habitat=NonNullable<NonNullable<Bed["colonies"]>["habitat"]>;
 const get=async(t:string)=>(await db.query<{view:Habitat}>(`SELECT public.kq_bed_habitat_summary(b,$2) view
  FROM public.kq_living_beds b WHERE user_id=$1 AND zone_id='bac'`,[player,t])).rows[0].view;
 // Give the network time to develop using actual watering writes, not gallery fixtures.
 for(let i=1;i<=6;i++){
  const t=await at(i), mark=await get(t);
  await db.query("SELECT public.kq_warehouse_care_apply_water($1,$2,$3,78,1,1)",[run,t,mark.water]);
 }
 const before=await get(action), unwatered=await get(next);
 console.log("Galeries avant arrosage :",JSON.stringify({before,unwatered}));
 expect(before.galleries?.top).toBeGreaterThan(0);
 expect(before.galleries?.mid).toBeGreaterThan(0);
 expect(before.water).toBeLessThan(85);
 // Exercise the game's watering write and its checkpoint trigger; do not
 // overwrite gallery counts or change account, zone, run or time scale.
 await db.query("SELECT public.kq_warehouse_care_apply_water($1,$2,$3,85,1,1)",[run,action,before.water]);
 const justAfter=await get(action), later=await get(next);
 expect(justAfter.galleries).toEqual(before.galleries);
 expect(justAfter.pockets).toEqual(before.pockets); // first local update is the next 6 h sample
 expect(justAfter.water).toBe(85);
 expect(later.water).toBeGreaterThan(unwatered.water!);
 expect(later.pockets?.water[0]).toBeGreaterThan(before.pockets!.water[0]);
 expect(later.pockets?.water[0]).toBeGreaterThan(later.pockets!.water[2]);
 expect(later.pockets!.water.reduce((a,b)=>a+b)).toBe(later.pocketWater!*3);
 for(const depth of ["top","mid","deep"] as const)expect(later.galleries?.[depth]).toBeGreaterThanOrEqual(before.galleries![depth]);
 const {rows:[persisted]}=await db.query("SELECT slot,gallery_top,gallery_mid,gallery_deep FROM kq_bed_habitat_history WHERE run_id=$1",[run]);
 expect(persisted).toEqual({slot:7,gallery_top:before.galleries!.top,gallery_mid:before.galleries!.mid,gallery_deep:before.galleries!.deep});
 const saved=(await call(undefined,null,player)).livingSoil!.beds.bac;
 if(process.env.KQ_WATER_GALLERY_WITNESS)writeFileSync(process.env.KQ_WATER_GALLERY_WITNESS,
  JSON.stringify({before,justAfter,later,unwatered,bed:{area:saved.area,volumeMl:saved.volumeMl,covered:saved.covered,
    mix:saved.mix?.dosage,mulch:saved.mulch}}));
},30000);

let witnessWormLife: { run: string; id: string; anchor: string } | undefined;

it("achète et simule séparément épigés, endogés et anéciques dans le bac du joueur",async()=>{
 await db.exec(read("20261213183000_kq_manual_bed_worm_guilds"));
 const guilds=["epigeic","endogeic","anecic"] as const;
 const code="eco-worm-guilds",card=randomUUID();
 const anchor=(await db.query<{t:string}>("SELECT (clock_timestamp()-interval '18 hours')::text t")).rows[0].t;
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[anchor]);
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
 const half=(await db.query<{t:string}>(`SELECT kq_game_elapsed_deadline($1,21600*6,
  public.rpc_kq_game_clock_cutover())::text t`,[anchor])).rows[0].t;
 const make=async(groups:ReadonlyArray<typeof guilds[number]>)=>{
  const id=randomUUID(),run=randomUUID();
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,{
   ...layout,zones:[{...zones[0],buddieCode:code}],
  }]);
  const filled=await call(fill,undefined,id);
  const c=await call({action:"bed-mulch",zoneId:"bac",expectedRevision:filled.livingSoil!.beds.bac.revision,material:"leaves",
   origin:"buy",expectedCents:500,expectedMinutes:30},undefined,id);
  let balance=c.cashCents;
  for(const guild of groups){
   const bed=(await call(undefined,null,id)).livingSoil!.beds.bac;
   const cmd={action:"bed-worms",zoneId:"bac",expectedRevision:bed.revision,expectedCents:750,guild};
   const key=randomUUID();
   expect(parseKqMediumRequest({...cmd,requestKey:key})?.command).toEqual(cmd);
   expect(parseKqMediumRequest({...cmd,requestKey:key,guild:"unknown"})).toBeNull();
   await expect(call({...cmd,guild:"unknown"},undefined,id)).rejects.toThrow("kq_medium_invalid");
   rehearsal.session.mockResolvedValue({customerId:id,customer:{email:"worm-fixture@example.test"}});
   rehearsal.client.mockReturnValue({rpc:async(name:string,args:{p_user_id:string;p_request_key:string;p_command:object})=>{
    if(name!=="rpc_kq_medium")throw Error("unexpected RPC");
    try{return {data:await call(args.p_command,args.p_request_key,args.p_user_id),error:null};}
    catch(error){return {data:null,error:{message:String(error)}};}
   }});
   const send=(account:string)=>postMedium(new Request("http://fixture.test/api/arena/placard/warehouse/medium",{
    method:"POST",headers:{"Content-Type":"application/json",[KQ_MEDIUM_ACCOUNT]:account},body:JSON.stringify({...cmd,requestKey:key}),
   }));
   expect((await send(user)).status).toBe(409);
   const response=await send(id);expect(response.status).toBe(200);
   const next=await response.json() as KqMediumSnapshot;balance-=750;
   expect(next.cashCents).toBe(balance);
   expect((await call(cmd,key,id)).cashCents).toBe(balance);
   await expect(call({...cmd,expectedRevision:next.livingSoil!.beds.bac.revision},undefined,id)).rejects.toThrow("kq_bed_worm_habitat");
   expect(next.livingSoil!.beds.bac.colonies?.wormGuilds?.[guild]).toBe(true);
  }
  await db.query(`UPDATE public.kq_living_beds SET mulch_since=$2::timestamptz-interval '2 hours',
   worm_guild_since=CASE WHEN worm_guild_since IS NOT NULL THEN $2::timestamptz-interval '1 hour' END,
   worm_galleries_since=CASE WHEN worms THEN $2::timestamptz-interval '1 hour' END,
   worm_endogeic_since=CASE WHEN worm_endogeic_since IS NOT NULL THEN $2::timestamptz-interval '1 hour' END,
   worm_anecic_since=CASE WHEN worm_anecic_since IS NOT NULL THEN $2::timestamptz-interval '1 hour' END,
   colony_day=public.kq_bed_colony_day($2::timestamptz) WHERE user_id=$1`,[id,anchor]);
  const state={warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
   warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code};
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,
   warehouse_water_percent,warehouse_water_at,warehouse_olla_start,warehouse_olla_end,warehouse_olla_ml,warehouse_olla_area)
   VALUES($1,$2,'bac',$3,$4,$5,80,$5,$5,$5::timestamptz+interval '18 hours',3000,1)`,[run,id,card,state,anchor]);
  await db.query("UPDATE kq_bed_habitat_history SET since=$2 WHERE run_id=$1",[run,anchor]);
  const out=(await db.query<{
   h:{gallery_top:number;gallery_mid:number;gallery_deep:number;mulch_work:number;pockets:{worms:number[];water:number[];wormLayers?:Record<string,number[]>}};
   observed:unknown;
  }>(`SELECT to_jsonb(public.kq_bed_habitat_project(h,r,55,$2)) h,
    public.kq_bed_colony_benefits(b,$2) observed
   FROM kq_bed_habitat_history h JOIN kq_runs r ON r.id=h.run_id JOIN kq_living_beds b
    ON b.user_id=h.user_id AND b.zone_id=h.zone_id WHERE h.run_id=$1`,[run,half])).rows[0];
  expect((await db.query<{slot:number}>("SELECT slot FROM kq_bed_habitat_history WHERE run_id=$1",[run])).rows[0].slot).toBe(0);
  return {...out,run,id};
 };
 const bare=await make([]), epi=await make(["epigeic"]), endo=await make(["endogeic"]), ane=await make(["anecic"]), mixed=await make(guilds);
 witnessWormLife={run:mixed.run,id:mixed.id,anchor};
 expect(bare.h).toMatchObject({gallery_top:0,gallery_mid:0,gallery_deep:0});
 expect(epi.h.gallery_top).toBeGreaterThan(0);
 expect(epi.h.gallery_deep).toBe(0);
 expect(epi.h.mulch_work).toBeGreaterThan(bare.h.mulch_work);
 expect(endo.h.gallery_mid).toBeGreaterThan(0);
 expect(endo.h.gallery_top+endo.h.gallery_deep).toBe(0);
 expect(endo.h.mulch_work).toBe(bare.h.mulch_work);
 expect(ane.h.gallery_deep).toBeGreaterThan(0);
 expect(ane.h.mulch_work).toBe(bare.h.mulch_work);
 expect(Object.keys(mixed.h.pockets.wormLayers??{}).sort()).toEqual([...guilds].sort());
 expect(mixed.h.pockets.worms.reduce((a,b)=>a+b)).toBeGreaterThan(6);
 expect(ane.h.pockets.water.reduce((a,b)=>a+b)).toBe(bare.h.pockets.water.reduce((a,b)=>a+b));
 // Same previous water distribution, same new total, two actual snapshots.
 // Deep connectors let more of the recorded supply reach the lower layer.
 const {rows:[wet]}=await db.query<{plain:number[];connected:number[]}>(`
  WITH p AS (
   SELECT user_id,public.kq_bed_pockets_sample(
    jsonb_populate_record(NULL::public.kq_bed_habitat_history,$3::jsonb||jsonb_build_object(
     'pockets',jsonb_build_object('water',ARRAY[35,45,50]))),b,80,$4,false)->'water' connected
   FROM kq_living_beds b WHERE user_id=$1
  ), q AS (
   SELECT public.kq_bed_pockets_sample(
    jsonb_populate_record(NULL::public.kq_bed_habitat_history,$5::jsonb||jsonb_build_object(
     'pockets',jsonb_build_object('water',ARRAY[35,45,50]))),b,80,$4,false)->'water' plain
   FROM kq_living_beds b WHERE user_id=$2
  ) SELECT p.connected,q.plain FROM p,q
 `,[ane.id,bare.id,ane.h,half,bare.h]);
 expect(wet.connected[2]).toBeGreaterThan(wet.plain[2]);
 expect(wet.connected.reduce((a,b)=>a+b)).toBe(240);
 expect(wet.plain.reduce((a,b)=>a+b)).toBe(240);
 const {rows:[resume]}=await db.query<{after:unknown;stepwise:unknown}>(`
  WITH RECURSIVE x AS (
   SELECT h,r FROM kq_bed_habitat_history h JOIN kq_runs r ON r.id=h.run_id WHERE h.run_id=$1
  ), stepped(i,h) AS (
   SELECT 0,h FROM x UNION ALL
   SELECT i+1,public.kq_bed_habitat_project(s.h,r,55,public.kq_game_elapsed_deadline($2,(i+1)*21600,public.rpc_kq_game_clock_cutover()))
   FROM stepped s CROSS JOIN x WHERE i<160
  ) SELECT to_jsonb(public.kq_bed_habitat_project(h,r,55,public.kq_game_elapsed_deadline($2,160*21600,public.rpc_kq_game_clock_cutover()))) after,
   (SELECT to_jsonb(h) FROM stepped WHERE i=160) stepwise FROM x`,[mixed.run,anchor]);
 expect(resume.after).toEqual(resume.stepwise);
 if(process.env.KQ_WORM_GUILD_WITNESS)writeFileSync(process.env.KQ_WORM_GUILD_WITNESS,JSON.stringify(
  Object.fromEntries(Object.entries({bare,epi,endo,ane,mixed}).map(([k,v])=>[k,{h:v.h,observed:v.observed}]))));
},30000);

let extinctWormWitness: string | undefined;
let restedWaterWitness: string | undefined;
let arthropodsDeadAt: string | undefined;

it("change le paillage en culture et garde les traces après absence, récolte et rangement",async()=>{
 await db.exec(read("20261213191500_kq_manual_bed_live_mulch"));
 await db.exec(read("20261213200000_kq_worm_life_transition"));
 await db.exec(read("20261213200500_kq_worm_life_habitat"));
 // The established local rehearsal remaps only wall time. The new migration
 // extends those same functions and retains their remapped clock calls.
 const start=(await db.query<{x:string}>("SELECT date_trunc('milliseconds',clock_timestamp())::text x")).rows[0].x;
 const starter=createKqWarehouseStarter();
 const template=starter.zones[0];
 const plan=getKqWarehouseQuote({...starter,preparedAreaM2:5,postHarvestLayout:1 as const,dryingClimate:{heat:false,dehumidify:false,airflow:true},
  zones:[{...template,optionCodes:["SIM-SUBSTRATE-01"],id:"bac",name:"Bac",buddieCode:"HH2026-022",x:3,y:4,width:1,height:1}],
  serviceZones:[{id:"filet",name:"Filet",kind:"drying" as const,deviceCode:"SJ-DRYIT90",x:1,y:1,width:1,height:1}]},starter).nextState;
 const clock=async(when:string)=>db.query("UPDATE fixture_storage_clock SET at_time=$1",[when]);
 const runState=async(run:string)=>(await db.query<{water:number;version:string;state:KqGameState&{livingBedMulch?:unknown}}>(`
  SELECT round(public.kq_bed_habitat_water(r,fixture_storage_now()),5)::float AS water,updated_at::text version,state
  FROM kq_runs r WHERE id=$1`,[run])).rows[0];
 const play=async(covered:boolean,inspect:boolean)=>{
  const [owner,run,card]=Array.from({length:3},()=>randomUUID());
  await clock(start);
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,'HH2026-022')",[card]);
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,plan]);
  const c=privateBedCycle(db,{owner,run,card,start,plan});
  rehearsal.session.mockResolvedValue({customerId:owner,customer:{email:"continuity-fixture@example.test"}});
  rehearsal.client.mockReturnValue({rpc:async(name:string,args:{p_user_id:string;p_request_key:string;p_command:object})=>{
   try{
    if(name==="rpc_kq_medium")return {data:await call(args.p_command,args.p_request_key,args.p_user_id),error:null};
    if(name==="rpc_kq_warehouse_care_orders")return {data:(await db.query<{x:unknown}>("SELECT public.rpc_kq_warehouse_care_orders($1,$2) x",
     [args.p_user_id,args.p_command])).rows[0].x,error:null};
    throw Error("unexpected RPC");
   }catch(error){return {data:null,error:{message:String(error)}};}
  }});
  const mediumRoute=async(cmd:object,key:string)=>{
   const response=await postMedium(new Request("http://fixture.test/api/arena/placard/warehouse/medium",{
    method:"POST",headers:{"Content-Type":"application/json",[KQ_MEDIUM_ACCOUNT]:owner},body:JSON.stringify({...cmd,requestKey:key}),
   }));
   const payload=await response.json() as KqMediumSnapshot;
   expect(response.status,JSON.stringify(payload)).toBe(200);
   return payload;
  };
  const act=(kind:Parameters<typeof c.action>[0])=>c.action(kind,randomUUID());
  await act("fill");
  for(const guild of ["worms-epigeic","worms-endogeic","worms-anecic"] as const)await act(guild);
  await act("sow");
  const original=await runState(run);
  const initial=await c.status();
  expect(initial.bed?.colonies?.wormGuilds).toEqual({epigeic:true,endogeic:true,anecic:true});
  if(covered){
   await mediumRoute({action:"bed-mulch",zoneId:"bac",expectedRevision:initial.bed!.revision,
    material:"leaves",origin:"buy",expectedCents:500,expectedMinutes:30},randomUUID());
   const installed=await runState(run);
   expect(installed.water).toBe(original.water);
   expect(installed.version).not.toBe(original.version);
   expect(installed.state.livingBedMulch).toBeTruthy();
   expect((await c.status()).cash).toBe(initial.cash-500);
  }
  for(let i=0;i<5;i++){
   await act("water-next");
   if(inspect)expect((await c.status()).state?.stageIndex).toBe(i);
   await act("roll");await act("resolve");
   if(i===1){
    const pre=await runState(run);
    const before=(await c.status()).bed!;
    if(covered){
     const key=randomUUID();
     const cmd={action:"bed-mulch-remove",zoneId:"bac",expectedRevision:before.revision,expectedCents:0,expectedMinutes:30};
     const first=await mediumRoute(cmd,key);
     const post=await runState(run);
     expect(post.water).toBe(pre.water);
     expect(post.state.livingBedMulch).toBeUndefined();
     expect(first.livingSoil!.beds.bac.mulchNutrients!.returned).toEqual(before.mulchNutrients!.returned);
     expect((await mediumRoute(cmd,key)).livingSoil!.beds.bac).toEqual(first.livingSoil!.beds.bac);
     await expect(call({...cmd,expectedRevision:before.revision},undefined,owner)).rejects.toThrow("kq_bed_plan_changed");
    }
   }
  }
  const picked=await c.status();
  await act("net");await act("dry");await act("roll");await act("resolve");await act("finish");await act("shelf");
  const receipt=await act("store");
  expect(receipt?.units).toBeGreaterThan(0);
  expect(receipt?.replayed).toBe(false);
  expect(await act("store")).toEqual({...receipt,replayed:true});
  const end=await c.status();
  if(!covered) extinctWormWitness=owner;
  if(covered&&inspect) restedWaterWitness=owner;
  expect(end.bed?.cycles).toBe(1);
  expect(end.lot?.baseline.care.terpenes).toBe(end.state?.care?.terpenes);
  expect(end.lot?.origin?.soil?.terpenes).toBe(picked.state?.livingBedFlowerProfile?.terpenes);
  expect(end.lot?.origin?.soil?.cannabinoids).toBe(picked.state?.livingBedFlowerProfile?.cannabinoids);
  return {units:receipt!.units,care:end.lot!.baseline.care,soil:end.lot!.origin!.soil,
    nutrients:end.bed!.mulchNutrients!.returned,pockets:end.bed?.colonies?.habitat?.pockets,
    gallery:end.bed?.colonies?.habitat?.galleries,life:end.bed?.colonies?.habitat?.wormLife,cash:end.cash};
 };
 const followed=await play(true,true);
 const absent=await play(true,false);
 const bare=await play(false,false);
 expect(followed).toEqual(absent);
 expect(followed.life?.epigeic).toBeDefined();
 expect(followed.nutrients.k).toBeGreaterThan(bare.nutrients.k);
 expect(bare.nutrients).toEqual({n:0,p:0,k:0});
 if(process.env.KQ_CONTINUITY_WITNESS)writeFileSync(process.env.KQ_CONTINUITY_WITNESS,JSON.stringify({followed,absent,bare}));
 console.info("Cycle vivant avec intervention, absence et témoin :",JSON.stringify({followed,absent,bare}));
},120000);

it("conserve l’identité et les décès des vers dans le calcul natif du bac et au rattrapage",async()=>{
 if(!witnessWormLife)throw Error("missing prepared witness");
 const {run,id,anchor}=witnessWormLife;
 type Reading={worm_life:Required<KqBedWormLife>;pockets:{worms:number[]}};
 const {rows:[result]}=await db.query<{early:Reading;after:Reading;stepwise:Reading}>(`
  WITH RECURSIVE x AS (
   SELECT h,r,b FROM kq_bed_habitat_history h JOIN kq_runs r ON r.id=h.run_id
   JOIN kq_living_beds b ON b.user_id=h.user_id AND b.zone_id=h.zone_id WHERE h.run_id=$1
  ), stepped(i,h) AS (
   SELECT 0,h FROM x UNION ALL
   SELECT i+1,public.kq_bed_habitat_project(s.h,r,55,public.kq_game_elapsed_deadline($2,(i+1)*21600,public.rpc_kq_game_clock_cutover()))
   FROM stepped s CROSS JOIN x WHERE i<160
  ) SELECT (SELECT to_jsonb(h) FROM stepped WHERE i=6) early,
   to_jsonb(public.kq_bed_habitat_project(h,r,55,public.kq_game_elapsed_deadline($2,160*21600,public.rpc_kq_game_clock_cutover()))) after,
   (SELECT to_jsonb(h) FROM stepped WHERE i=160) stepwise FROM x`,[run,anchor]);
 expect(result.after).toEqual(result.stepwise);
 expect(result.early.worm_life.epigeic.animals[0]).toMatchObject({id:1,stage:"adult",layer:0,age:22});
 expect(result.after.worm_life.endogeic).toMatchObject({animals:[],deaths:2});
 expect(result.after.pockets.worms).toEqual([0,0,0]);
 const {rows:[revised]}=await db.query<{at:string}>(`
  UPDATE kq_runs SET warehouse_water_at=public.kq_game_elapsed_deadline($2,160*21600,public.rpc_kq_game_clock_cutover()),warehouse_water_percent=80
  WHERE id=$1 RETURNING warehouse_water_at::text at`,[run,anchor]);
 const {rows:[saved]}=await db.query<{worm_life:KqBedWormLife;snapshot:KqBedWormLife}>(`
  SELECT h.worm_life,public.kq_bed_habitat_summary(b,$3)->'wormLife' snapshot
  FROM kq_bed_habitat_history h JOIN kq_living_beds b USING (user_id,zone_id)
  WHERE h.run_id=$1 AND h.user_id=$2`,[run,id,revised.at]);
 expect(saved.worm_life).toEqual(result.after.worm_life);
 expect(saved.snapshot).toEqual(saved.worm_life);
},30000);

it("réintroduit une famille éteinte après la récolte sans ressusciter les anciens ni payer deux fois",async()=>{
 await db.exec(read("20261213201000_kq_worm_life_reseed"));
 const owner=extinctWormWitness;
 if(!owner)throw Error("missing post-harvest witness");
 const before=await call(undefined,null,owner);
 const original=before.livingSoil!.beds.bac;
 const eph=original.colonies?.habitat?.wormLife?.epigeic;
 expect(eph).toMatchObject({animals:[],births:0,deaths:2});
 expect(original.colonies?.recycleSteady).toBe(false);
 const blocked={action:"bed-worms",zoneId:"bac",expectedRevision:original.revision,expectedCents:750,guild:"epigeic"};
 await expect(call(blocked,undefined,owner)).rejects.toThrow("kq_bed_worm_habitat");
 const tidied=await call({action:"bed-tidy",zoneId:"bac",expectedRevision:original.revision,cover:true},undefined,owner);
 const cmd={...blocked,expectedRevision:tidied.livingSoil!.beds.bac.revision};
 await expect(call({...cmd,expectedCents:749},undefined,owner)).rejects.toThrow("kq_medium_price");
 await expect(call({...cmd,guild:"endogeic"},undefined,owner)).rejects.toThrow("kq_bed_worm_habitat");
 const key=randomUUID();
 const result=await call(cmd,key,owner);
 const bed=result.livingSoil!.beds.bac;
 expect(result.cashCents).toBe(tidied.cashCents-750);
 expect(bed.colonies?.habitat?.wormLife?.epigeic).toMatchObject({
  births:0,deaths:2,animals:[{id:3,stage:"adult"},{id:4,stage:"adult"}],
 });
 expect(bed.colonies?.habitat?.wormLife?.endogeic).toEqual(original.colonies?.habitat?.wormLife?.endogeic);
 expect(bed.colonies?.habitat?.galleries).toEqual(original.colonies?.habitat?.galleries);
 expect((await call(cmd,key,owner)).cashCents).toBe(result.cashCents);
 expect((await call(undefined,null,owner)).livingSoil!.beds.bac.colonies?.habitat?.wormLife).toEqual(bed.colonies?.habitat?.wormLife);
 await expect(call(cmd,undefined,owner)).rejects.toThrow("kq_bed_plan_changed");
 await expect(call({...cmd,expectedRevision:bed.revision},undefined,owner)).rejects.toThrow("kq_bed_worm_habitat");
},30000);

it("fait vivre le bac entre deux cultures et transmet son état au nouveau semis, sans modifier l’ancienne récolte",async()=>{
 await db.exec(read("20261213202000_kq_bed_rest_timeline"));
 await db.exec(`DO $$ BEGIN EXECUTE replace(pg_get_functiondef('public.kq_bed_rest_before_change()'::regprocedure),
    'clock_timestamp()','public.fixture_storage_now()'); END $$;`);
 const owner=extinctWormWitness;
 if(!owner)throw Error("missing post-harvest witness");
 const {rows:[out]}=await db.query<{single:unknown;stepwise:unknown;early:{water_last:number;rest_slot:number};initial:{water_last:number;rest_slot:number};run_id:string;deadline:string}>(`
  WITH RECURSIVE x AS (
   SELECT h,b,h.run_id,public.kq_game_elapsed_deadline(h.closed_at,(h.rest_slot+160)*21600,public.rpc_kq_game_clock_cutover()) deadline
    FROM kq_bed_habitat_history h JOIN kq_living_beds b USING(user_id,zone_id) WHERE h.user_id=$1
  ), stepped(i,h) AS (
   SELECT (h).rest_slot,h FROM x UNION ALL
   SELECT i+1,public.kq_bed_rest_project(s.h,b,public.kq_game_elapsed_deadline((x.h).closed_at,(i+1)*21600,public.rpc_kq_game_clock_cutover()))
   FROM stepped s CROSS JOIN x WHERE i<(x.h).rest_slot+160
  ) SELECT to_jsonb(h) initial,run_id,deadline::text,
   to_jsonb(public.kq_bed_rest_project(h,b,deadline)) single,
   (SELECT to_jsonb(s.h) FROM stepped s WHERE i=(x.h).rest_slot+1) early,
   (SELECT to_jsonb(s.h) FROM stepped s WHERE i=(x.h).rest_slot+160) stepwise FROM x`,[owner]);
 expect(out.single).toEqual(out.stepwise);
 expect(out.early.rest_slot).toBe(out.initial.rest_slot+1);
 expect(out.early.water_last).toBeLessThan(out.initial.water_last);
 const {rows:[previous]}=await db.query<{r:unknown}>(`SELECT to_jsonb(kq_runs) r FROM kq_runs WHERE id=$1`,[out.run_id]);
 const readRest=async()=>(await db.query<{summary:KqBedHabitat;stored:number}>(`
  SELECT public.kq_bed_habitat_summary(b,$2) summary,h.rest_slot stored
  FROM kq_living_beds b JOIN kq_bed_habitat_history h USING(user_id,zone_id) WHERE b.user_id=$1`,[owner,out.deadline])).rows[0];
 const preview=await readRest();
 expect(await readRest()).toEqual(preview);
 expect(preview.stored).toBe(out.initial.rest_slot);
 expect(preview.summary).toMatchObject({active:false,restSamples:out.initial.rest_slot+160,water:0});
 expect(preview.summary.wormLife?.epigeic).toMatchObject({animals:[],deaths:4});
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[out.deadline]);
 const next=randomUUID();
 const {rows:[beforeSow]}=await db.query<{new_run:unknown}>(`
  SELECT jsonb_build_object('warehouse',jsonb_build_object('version',2,'zoneId','bac','activeAreaM2',b.area),
   'stageIndex',1,'phase','prepare','rulesVersion',3,'varietyCode',r.state->>'varietyCode') new_run
  FROM kq_runs r JOIN kq_living_beds b ON b.user_id=r.user_id WHERE r.id=$1`,[out.run_id]);
 await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at)
  SELECT $1,user_id,'bac',buddie_card_definition_id,$3,$4 FROM kq_runs WHERE id=$2`,[next,out.run_id,beforeSow.new_run,out.deadline]);
 const {rows:[resumed]}=await db.query<{rest_slot:number;run_id:string;worm_life:KqBedWormLife}>(`
  SELECT rest_slot,run_id,worm_life FROM kq_bed_habitat_history WHERE user_id=$1`,[owner]);
 expect(resumed).toMatchObject({rest_slot:0,run_id:next,worm_life:preview.summary.wormLife});
 expect((await db.query<{r:unknown}>(`SELECT to_jsonb(kq_runs) r FROM kq_runs WHERE id=$1`,[out.run_id])).rows[0]).toEqual(previous);
},30000);

it("arrose un bac sans culture, sans effacer les galeries, ressusciter ni compter le geste deux fois",async()=>{
 await db.exec(read("20261213202500_kq_bed_rest_water"));
 await db.exec(`DO $$ BEGIN EXECUTE replace(pg_get_functiondef('public.rpc_kq_medium(uuid,uuid,jsonb)'::regprocedure),
    'clock_timestamp()','public.fixture_storage_now()'); END $$;`);
 const owner=restedWaterWitness;
 if(!owner)throw Error("missing covered bed witness");
 const offset=await db.query<{at:string}>(`
  UPDATE fixture_storage_clock SET at_time=public.kq_game_elapsed_deadline(h.closed_at,15*3600,public.rpc_kq_game_clock_cutover())
  FROM kq_bed_habitat_history h WHERE h.user_id=$1 RETURNING at_time::text at`,[owner]);
 const at=offset.rows[0].at;
 const readHab=async(then=at)=>(await db.query<{hab:KqBedHabitat}>(`
  SELECT public.kq_bed_habitat_summary(b,$2) hab FROM kq_living_beds b WHERE b.user_id=$1`,[owner,then])).rows[0].hab;
 const work=async()=>Number((await db.query<{h:string}>(`
  SELECT coalesce((SELECT state->'playerWorkDays'->public.kq_player_work_day($1,$2)::text->>'usedHours'
  FROM kq_staff_accounts WHERE user_id=$1),'0') h`,[owner,at])).rows[0].h);
 const before=await readHab();
 expect((before.galleries?.top??0)+(before.galleries?.mid??0)+(before.galleries?.deep??0)).toBeGreaterThan(0);
 const worked=await work();
 const existing=await call(undefined,null,owner);
 const cmd={action:"bed-water-rest",zoneId:"bac",expectedRevision:existing.livingSoil!.beds.bac.revision,expectedMinutes:30};
 const key=randomUUID();
 expect(parseKqMediumRequest({...cmd,requestKey:key})?.command).toEqual(cmd);
 expect(parseKqMediumRequest({...cmd,requestKey:key,expectedMinutes:29})).toBeNull();
 await expect(call({...cmd,expectedMinutes:60},undefined,owner)).rejects.toThrow("kq_medium_price");
 const after=await call(cmd,key,owner);
 const wet=await readHab();
 expect(wet).toMatchObject({water:Math.min(72,before.water!+24),restSamples:before.restSamples});
 expect(wet.galleries).toEqual(before.galleries);
 expect(wet.wormLife).toEqual(before.wormLife);
 expect(wet.pockets?.water.reduce((sum,n)=>sum+n)).toBe(3*wet.water!);
 expect(after.cashCents).toBe(existing.cashCents);
 expect((await call(cmd,key,owner)).cashCents).toBe(after.cashCents);
 expect(await work()).toBe(worked+.5);
 const bed=after.livingSoil!.beds.bac;
 await expect(call(cmd,undefined,owner)).rejects.toThrow("kq_bed_plan_changed");
 if(wet.water===72)await expect(call({...cmd,expectedRevision:bed.revision},undefined,owner)).rejects.toThrow("kq_bed_rest_wet");
 const {rows:[later]}=await db.query<{short:string;next:string}>(`SELECT
  public.kq_game_elapsed_deadline($1,3*3600,public.rpc_kq_game_clock_cutover())::text short,
  public.kq_game_elapsed_deadline($1,6*3600,public.rpc_kq_game_clock_cutover())::text next`,[at]);
 expect((await readHab(later.short)).water).toBe(wet.water);
 const next=await readHab(later.next);
 expect(next.restSamples).toBe((wet.restSamples??0)+1);
 expect(next.water).toBeLessThan(wet.water!);
},30000);

it("donne un cycle de vie distinct aux collemboles et cloportes et préserve le rattrapage du bac",async()=>{
 await db.exec(read("20261213203500_kq_bed_arthropod_life"));
 const live=await db.query<{kind:keyof KqBedArthropodLife;state:NonNullable<KqBedArthropodLife["woodlice"]>}>(`
  WITH RECURSIVE trajectories(kind,day,life) AS (
   SELECT kind,0,NULL::jsonb FROM (VALUES ('springtails'),('woodlice')) kinds(kind)
   UNION ALL SELECT kind,day+1,public.kq_bed_arthropod_step(life,kind,ARRAY[65,59,48],true,1,false)
   FROM trajectories WHERE day<24
  ) SELECT kind,life state FROM trajectories WHERE day=24 ORDER BY kind`);
 const [spring,wood]=live.rows;
 expect(spring.state.births).toBeGreaterThan(0);
 expect(wood.state.births).toBeGreaterThan(0);
 expect(spring.state.animals[0]).toMatchObject({id:1,activity:"litter"});
 expect(wood.state.animals[0]).toMatchObject({id:1,activity:"fragment"});
 expect(wood.state.animals.some(a=>a.stage==="juvenile")).toBe(true);
 const owner=restedWaterWitness;
 if(!owner)throw Error("missing covered witness");
 await db.query("UPDATE kq_living_beds SET springtails=true,woodlouse_points=3 WHERE user_id=$1",[owner]);
 const {rows:[out]}=await db.query<{end:unknown;steps:unknown;early:{arthropod_life:KqBedArthropodLife;rest_slot:number};final:KqBedArthropodLife;t:string}>(`
  WITH RECURSIVE original AS (
   SELECT h,b,h.rest_slot base,coalesce(h.rest_anchor_at,h.closed_at) a,h.rest_anchor_slot ag
   FROM kq_bed_habitat_history h JOIN kq_living_beds b USING(user_id,zone_id) WHERE h.user_id=$1
  ), steps(i,h) AS (
   SELECT base,h FROM original
   UNION ALL SELECT i+1,public.kq_bed_rest_project(steps.h,b,public.kq_game_elapsed_deadline(a,(i+1-ag)*21600,public.rpc_kq_game_clock_cutover()))
   FROM steps CROSS JOIN original WHERE i<base+160
  ), final AS (
   SELECT public.kq_bed_rest_project(h,b,public.kq_game_elapsed_deadline(a,(base+160-ag)*21600,public.rpc_kq_game_clock_cutover())) h,
    base,public.kq_game_elapsed_deadline(a,(base+160-ag)*21600,public.rpc_kq_game_clock_cutover())::text t
   FROM original
  ) SELECT to_jsonb(h) "end",(h).arthropod_life final,t,
   (SELECT to_jsonb(s.h) FROM steps s WHERE i=base+2) early,
   (SELECT to_jsonb(s.h) FROM steps s WHERE i=base+160) steps FROM final`,[owner]);
 expect(out.end).toEqual(out.steps);
 expect(out.early.arthropod_life.springtails?.animals.map(a=>a.id)).toEqual([1,2]);
 expect(out.early.arthropod_life.woodlice?.animals.map(a=>a.id)).toEqual([1,2]);
 expect(out.final.springtails).toMatchObject({animals:[],deaths:2});
 expect(out.final.woodlice).toMatchObject({animals:[],deaths:2});
 await db.query("SELECT public.kq_bed_rest_checkpoint(b,$2) FROM kq_living_beds b WHERE user_id=$1",[owner,out.t]);
 const {rows:[p]}=await db.query<{life:KqBedArthropodLife;read:KqBedArthropodLife}>(`
  SELECT h.arthropod_life life,public.kq_bed_habitat_summary(b,$2)->'arthropodLife' read
  FROM kq_living_beds b JOIN kq_bed_habitat_history h USING (user_id,zone_id) WHERE b.user_id=$1`,[owner,out.t]);
 expect(p.life).toEqual(out.final);
 expect(p.read).toEqual(p.life);
 arthropodsDeadAt=out.t;
},30000);

it("réintroduit les deux familles éteintes au repos sans effacer le recensement",async()=>{
 await db.exec(read("20261213204000_kq_bed_arthropod_reseed"));
 await db.exec(`DO $$ BEGIN EXECUTE replace(pg_get_functiondef('public.rpc_kq_medium(uuid,uuid,jsonb)'::regprocedure),
    'clock_timestamp()','public.fixture_storage_now()'); END $$;`);
 const owner=restedWaterWitness, instant=arthropodsDeadAt;
 if(!owner||!instant)throw Error("missing dead witness");
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[instant]);
 const state=()=>call(undefined,null,owner);
 const initial=await state();
 const bedOf=(s:KqMediumSnapshot)=>s.livingSoil!.beds.bac;
 const act=async(cmd:object,key?:string)=>call({zoneId:"bac",expectedRevision:bedOf(await state()).revision,...cmd},key,owner);
 expect(bedOf(initial).colonies?.habitat?.arthropodLife?.woodlice?.deaths).toBe(2);
 const start={action:"bed-arthropod-reseed",kind:"springtails",expectedCents:450,expectedMinutes:0};
 expect(parseKqMediumRequest({...start,zoneId:"bac",expectedRevision:2,requestKey:randomUUID()})?.command).toMatchObject(start);
 await expect(act(start)).rejects.toThrow("kq_bed_arthropod_reseed_habitat");
 await act({action:"bed-tidy",cover:false});
 await act({action:"bed-mulch",material:"leaves",origin:"buy",expectedCents:500,expectedMinutes:30});
 await expect(act(start)).rejects.toThrow("kq_bed_arthropod_reseed_water");
 await act({action:"bed-water-rest",expectedMinutes:30});
 await act({action:"bed-water-rest",expectedMinutes:30});
 const before=await state();
 const command={...start,zoneId:"bac",expectedRevision:bedOf(before).revision};
 const key=randomUUID();
 const spring=await call(command,key,owner);
 expect(spring.cashCents).toBe(before.cashCents-450);
 expect(bedOf(spring).colonies?.habitat?.arthropodLife?.springtails).toMatchObject({deaths:2,animals:[{id:3},{id:4}]});
 expect((await call(command,key,owner)).cashCents).toBe(spring.cashCents);
 await expect(act(start)).rejects.toThrow("kq_bed_arthropod_reseed_population");
 const wood=await act({action:"bed-arthropod-reseed",kind:"woodlice",expectedCents:0,expectedMinutes:30});
 expect(wood.cashCents).toBe(spring.cashCents);
 expect(bedOf(wood).colonies?.habitat?.arthropodLife?.woodlice).toMatchObject({deaths:2,animals:[{id:3},{id:4}]});
 expect(bedOf(wood).colonies?.habitat?.galleries).toEqual(bedOf(before).colonies?.habitat?.galleries);
},30000);

it("fait avancer le mycélium par couche sous couvert et résorbe le réseau en sécheresse",async()=>{
 await db.exec(read("20261213205000_kq_bed_mycelium_layers"));
 // This new explicit read uses the same fixed clock as the prepared gameplay witness.
 await db.exec(`DO $$ BEGIN EXECUTE replace(pg_get_functiondef('public.kq_living_bed_snapshot(uuid)'::regprocedure),
    'statement_timestamp()','public.fixture_storage_now()'); END $$;`);
 const {rows:[result]}=await db.query<{surface:number[];middle:number[];deep:number[];dry:number[];drySingle:number[]}>(`
  WITH RECURSIVE wet(i,m) AS (
   SELECT 0,NULL::smallint[] UNION ALL
   SELECT i+1,public.kq_bed_mycelium_step(m,ARRAY[65,59,48],true,1,false) FROM wet WHERE i<12
  ), dry(i,m) AS (
   SELECT 0,m FROM wet WHERE i=12 UNION ALL
   SELECT i+1,public.kq_bed_mycelium_step(m,ARRAY[10,12,15],false,1,true) FROM dry WHERE i<20
  ) SELECT (SELECT m FROM wet WHERE i=2) surface,(SELECT m FROM wet WHERE i=6) middle,
   (SELECT m FROM wet WHERE i=12) deep,(SELECT m FROM dry WHERE i=20) dry,
   public.kq_bed_mycelium_step((SELECT m FROM wet WHERE i=12),ARRAY[10,12,15],false,20,true) "drySingle"`);
 expect(result.surface).toEqual([6,0,0]);
 expect(result.middle[1]).toBeGreaterThan(0);
 expect(result.middle[2]).toBe(0);
 expect(result.deep[2]).toBeGreaterThan(0);
 expect(result.dry).toEqual([0,0,0]);
 expect(result.drySingle).toEqual(result.dry);
 const owner=restedWaterWitness;
 if(!owner)throw Error("missing covered witness");
 const {rows:[s]}=await db.query<{next:{mycelium:number[]};old:{mycelium:number[]|null};deadline:string}>(`
  SELECT to_jsonb(h) old,to_jsonb(public.kq_bed_rest_project(h,b,p.t)) next,p.t::text deadline
  FROM kq_bed_habitat_history h JOIN kq_living_beds b USING(user_id,zone_id)
   CROSS JOIN LATERAL (SELECT public.kq_game_elapsed_deadline(h.rest_anchor_at,6*21600,public.rpc_kq_game_clock_cutover()) t) p
  WHERE h.user_id=$1`,[owner]);
 expect(s.old.mycelium).toBeNull();
 expect(s.next.mycelium[0]).toBeGreaterThan(0);
 await db.query("SELECT public.kq_bed_rest_checkpoint(b,$2) FROM kq_living_beds b WHERE user_id=$1",[owner,s.deadline]);
 const {rows:[snapshot]}=await db.query<{m:number[]}>(`
  SELECT public.kq_bed_habitat_summary(b,$2)->'mycelium' m FROM kq_living_beds b WHERE b.user_id=$1`,[owner,s.deadline]);
 expect(snapshot.m).toEqual(s.next.mycelium);
 const {rows:[hours]}=await db.query<{remaining:number}>(`SELECT 720-coalesce((
  SELECT (state->'playerWorkDays'->public.kq_player_work_day($1,fixture_storage_now())::text->>'usedHours')::numeric*60
  FROM kq_staff_accounts WHERE user_id=$1),0) remaining`,[owner]);
 expect((await call(undefined,null,owner)).livingSoil!.mulchWorkMinutes).toBe(Number(hours.remaining));

},30000);

it("S6 : refuse le retrait fantôme et supprime ses effets sur le nouveau paillage",async()=>{
 const owner=restedWaterWitness;
 if(!owner)throw Error("missing covered witness");
 // Restore the production anchor in the isolated fixture before loading the
 // unmodified migration. Synchronize its command clock and the work register.
 const shift=(from:string,to:string)=>db.exec(`DO $$ BEGIN EXECUTE replace(
    pg_get_functiondef('public.kq_medium_before_mulch(uuid,uuid,jsonb)'::regprocedure),
    '${from}','${to}'); END $$;`);
 await shift("public.fixture_storage_now()","statement_timestamp()");
 await db.exec(read("20261214134000_kq_bed_population_authority"));
 await shift("statement_timestamp()","public.fixture_storage_now()");
 await db.exec(`DO $$ BEGIN EXECUTE replace(pg_get_functiondef('public.kq_player_work_charge(uuid,numeric)'::regprocedure),
    'now()','public.fixture_storage_now()'); END $$;`);
 const move=(d:number)=>db.query("UPDATE fixture_storage_clock SET at_time=kq_game_elapsed_deadline(at_time,$1,public.rpc_kq_game_clock_cutover())",[d*86400]);
 const state=()=>call(undefined,null,owner);
 const current=async()=> (await state()).livingSoil!.beds.bac;
 const act=async(cmd:object)=>call({...cmd,zoneId:"bac",expectedRevision:(await current()).revision},undefined,owner);
 const remove={action:"bed-mulch-remove",expectedMinutes:30,expectedCents:0};
 const leaves={action:"bed-mulch",material:"leaves",origin:"buy",expectedCents:500,expectedMinutes:30};
 await move(40);
 const dead={epigeic:"extinct",anecic:"extinct",endogeic:"extinct",springtails:"extinct",woodlice:"extinct"};
 expect((await current()).colonies).toMatchObject({observation:dead,canRelocate:false,fastCompost:false,recycleSteady:false});
 await act(remove);await act(leaves);
 for(let i=0;i<3;i++)await act({action:"bed-water-rest",expectedMinutes:30});
 await move(3);
 await act(remove);
 const before=await state(), x=before.livingSoil!.beds.bac, key=randomUUID();
 const absent={points:0,status:"absent",capacity:1};
 expect(x.colonies).toMatchObject({worms:absent,springtails:absent,woodlice:absent,observation:dead,
  canRelocate:false,fastCompost:false,recycleSteady:false,habitat:{water:60}});
 const raw=await db.query<{s:boolean}>(`SELECT (kq_bed_colony_state(b,kq_bed_colony_day(fixture_storage_now()))->>'canRelocate')::boolean s
  FROM kq_living_beds b WHERE user_id=$1`,[owner]);
 expect(raw.rows[0].s).toBe(true); // proves the historical false positive is actually present
 const cmd={action:"bed-relocate-fauna",zoneId:"bac",expectedRevision:x.revision};
 rehearsal.session.mockResolvedValue({customerId:owner,customer:{email:"fauna-fixture@example.test"}});
 rehearsal.client.mockReturnValue({rpc:async(name:string,args:{p_user_id:string;p_request_key:string;p_command:object})=>{
  if(name!=="rpc_kq_medium")throw Error("unexpected RPC");
  try{return {data:await call(args.p_command,args.p_request_key,args.p_user_id),error:null};}
  catch(error){return {data:null,error:{message:String(error)}};}
 }});
 const send=()=>postMedium(new Request("http://fixture.test/api/arena/placard/warehouse/medium",{
  method:"POST",headers:{"Content-Type":"application/json",[KQ_MEDIUM_ACCOUNT]:owner},body:JSON.stringify({...cmd,requestKey:key}),
 }));
 const response=await send();
 expect(response.status).toBe(409);expect(await response.json()).toMatchObject({error:expect.stringContaining("plus d’excédent")});
 await expect(call(cmd,key,owner)).rejects.toThrow("kq_bed_no_colony_excess");
 expect((await state()).livingSoil).toEqual(before.livingSoil);
 expect((await db.query("SELECT FROM kq_medium_receipts WHERE user_id=$1 AND request_key=$2",[owner,key])).rows).toHaveLength(0);
 const placed=await act(leaves);
 expect(placed.cashCents).toBe(before.cashCents-500);
 expect(placed.livingSoil!.mulchWorkMinutes).toBe(before.livingSoil!.mulchWorkMinutes!-30);
 const meta=await db.query(`SELECT kq_game_elapsed_seconds(mulch_since,mulch_until,rpc_kq_game_clock_cutover())::int seconds,
   mulch_breakdown_mode AS mode FROM kq_living_beds WHERE user_id=$1`,[owner]);
 expect(meta.rows).toEqual([{seconds:864000,mode:"fungi"}]);
 const revive={action:"bed-arthropod-reseed",zoneId:"bac",expectedRevision:(await current()).revision,
   kind:"springtails",expectedCents:450,expectedMinutes:0};
 const freshKey=randomUUID(), fresh=await call(revive,freshKey,owner);
 expect(fresh.cashCents).toBe(placed.cashCents-450);
 expect(fresh.livingSoil!.beds.bac.colonies).toMatchObject({observation:{...dead,springtails:"tracked"},
  fastCompost:true,habitat:{arthropodLife:{springtails:{deaths:4,animals:[{id:5},{id:6}]}}}});
 expect((await call(revive,freshKey,owner)).cashCents).toBe(fresh.cashCents);
 await expect(call(revive,undefined,owner)).rejects.toThrow("kq_bed_plan_changed");
 await db.close();db=native?concurrent():new PGlite(database);
 expect(await current()).toEqual(fresh.livingSoil!.beds.bac);
},120000);

it("garde les introductions sans relevé et le retrait légitime sans double débit",async()=>{
 const id=randomUUID();
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,layout]);
 const soil=await call(fill,undefined,id);
 const place=await call({action:"bed-mulch",zoneId:"bac",expectedRevision:soil.livingSoil!.beds.bac.revision,
  material:"leaves",origin:"buy",expectedCents:500,expectedMinutes:30},undefined,id);
 const group=await call({action:"bed-worms",zoneId:"bac",expectedRevision:place.livingSoil!.beds.bac.revision,
   guild:"endogeic",expectedCents:750},undefined,id);
 expect(group.livingSoil!.beds.bac.colonies).toMatchObject({wormGuilds:{endogeic:true},
   observation:{endogeic:"introduced",epigeic:"absent",anecic:"absent"},canRelocate:false});
 expect(group.livingSoil!.beds.bac.colonies?.habitat).toBeUndefined();
 const spring=await call({action:"bed-fauna",zoneId:"bac",expectedRevision:group.livingSoil!.beds.bac.revision,expectedCents:450},undefined,id);
 expect(spring.livingSoil!.beds.bac.colonies).toMatchObject({fastCompost:true,observation:{springtails:"introduced"}});
 const bare=await call({action:"bed-mulch-remove",zoneId:"bac",expectedRevision:spring.livingSoil!.beds.bac.revision,
   expectedCents:0,expectedMinutes:30},undefined,id);
 expect(bare.livingSoil!.beds.bac.colonies).toMatchObject({springtails:{status:"excess"},canRelocate:true});
 const cmd={action:"bed-relocate-fauna",zoneId:"bac",expectedRevision:bare.livingSoil!.beds.bac.revision};
 const key=randomUUID(), moved=await call(cmd,key,id);
 expect(moved.livingSoil!.beds.bac.colonies).toMatchObject({springtails:{points:1},canRelocate:false});
 expect(moved.livingSoil!.mulchWorkMinutes).toBe(bare.livingSoil!.mulchWorkMinutes!-30);
 expect((await call(cmd,key,id)).livingSoil).toEqual(moved.livingSoil);
 await expect(call(cmd,undefined,id)).rejects.toThrow("kq_bed_plan_changed");
 await expect(call({...cmd,expectedRevision:cmd.expectedRevision+1},key,id)).rejects.toThrow("kq_medium_replay");
},30000);

it("S6 bis : seule une famille vivante est plafonnée ; l'autre peut être réintroduite",async()=>{
 const owner=restedWaterWitness!;
 const state=()=>call(undefined,null,owner);
 const current=async()=> (await state()).livingSoil!.beds.bac;
 const act=async(cmd:object)=>call({...cmd,zoneId:"bac",expectedRevision:(await current()).revision},undefined,owner);
 const remove={action:"bed-mulch-remove",expectedMinutes:30,expectedCents:0};
 const leaves={action:"bed-mulch",material:"leaves",origin:"buy",expectedCents:500,expectedMinutes:30};
 const bare=await act(remove);
 expect(bare.livingSoil!.beds.bac.colonies).toMatchObject({
  canRelocate:true,observation:{springtails:"tracked",woodlice:"extinct",epigeic:"extinct"},
  worms:{points:0,status:"absent"},springtails:{points:4,status:"excess"},woodlice:{points:0,status:"absent"}});
 const cmd={action:"bed-relocate-fauna",zoneId:"bac",expectedRevision:bare.livingSoil!.beds.bac.revision};
 const key=randomUUID(), moved=await call(cmd,key,owner);
 expect(moved.livingSoil!.beds.bac.colonies).toMatchObject({canRelocate:false,
  springtails:{points:1},woodlice:{points:0},habitat:{arthropodLife:{springtails:{animals:[{id:5},{id:6}]}}}});
 expect(moved.livingSoil!.mulchWorkMinutes).toBe(bare.livingSoil!.mulchWorkMinutes!-30);
 expect((await call(cmd,key,owner)).livingSoil).toEqual(moved.livingSoil);
 const placed=await act(leaves);
 expect(placed.livingSoil!.beds.bac.colonies?.decomposers?.canIntroduce).toBe(false);
 await expect(act({action:"bed-woodlice"})).rejects.toThrow("kq_bed_woodlouse_habitat");
 const revived=await act({action:"bed-arthropod-reseed",kind:"woodlice",expectedCents:0,expectedMinutes:30});
 expect(revived.livingSoil!.beds.bac.colonies).toMatchObject({observation:{woodlice:"tracked"},
  habitat:{arthropodLife:{woodlice:{deaths:4,animals:[{id:5},{id:6}]}}}});
 const newCover=await act(remove);
 const next=await act(leaves);
 expect(newCover.livingSoil!.beds.bac.colonies?.canRelocate).toBe(true);
 expect(next.livingSoil!.beds.bac.colonies?.decomposers?.breakdownMode).toBe("both");
},60000);

it("S2–S3 : une moyenne sèche n’efface plus un refuge ; un arrosage ne réécrit pas le passé",async()=>{
 await db.exec(read("20261214141500_kq_bed_layer_refuges"));
 const owner=restedWaterWitness!;
 const project=async()=> (await call(undefined,null,owner)).livingSoil!.beds.bac;
 const tick=async(n:number)=>db.query("UPDATE fixture_storage_clock SET at_time=kq_game_elapsed_deadline(at_time,$1*21600,rpc_kq_game_clock_cutover())",[n]);
 const snapshots:Record<string,Awaited<ReturnType<typeof project>>>={};
 for (const [label,water] of Object.entries({fond:[12,45,69],surface:[69,45,12],uniforme:[42,42,42]})){
  await db.exec("BEGIN");
  try{
   // Boundary probe: identical global level and substrate; no real user data.
   await db.query(`UPDATE kq_bed_habitat_history SET rest_anchor_at=fixture_storage_now(),rest_anchor_slot=0,rest_slot=0,
     gallery_top=0,gallery_mid=0,gallery_deep=0,water_last=42,pressure='none',
     worm_life='{}',arthropod_life=NULL,mycelium=ARRAY[9,5,0]::smallint[],mulch_work=0,
     pockets=jsonb_build_object('water',$2::int[]) WHERE user_id=$1`,[owner,water]);
   await tick(1);
   const one=snapshots[label]=await project();
   const h=one.colonies!.habitat!;
   expect(h).toMatchObject({water:41,waterExact:41,dryNow:true,pressure:"dry",restSamples:1});
   expect(h.pockets!.water.reduce((a,b)=>a+b,0)).toBe(123);
   expect((await project()).colonies?.habitat).toEqual(h);
   if(label==="fond"){
    const key=randomUUID();
    const cmd={action:"bed-water-rest",zoneId:"bac",expectedMinutes:30,expectedRevision:one.revision};
    const receipt=await call(cmd,key,owner);
    const watered=snapshots.arrose=receipt.livingSoil!.beds.bac;
    expect(watered.colonies!.habitat).toMatchObject({water:65,waterExact:65,restSamples:1,
     wormLife:h.wormLife,arthropodLife:h.arthropodLife,mycelium:h.mycelium});
    expect((await call(cmd,key,owner)).livingSoil).toEqual(receipt.livingSoil);
    await tick(1);snapshots.apres=await project();
    expect(snapshots.apres.colonies!.habitat).toMatchObject({water:64,restSamples:2});
   }
  }finally{await db.exec("ROLLBACK");}
 }
 if(process.env.KQ_REFUGE_FIXTURES)writeFileSync(join(process.env.KQ_REFUGE_FIXTURES,"refuges.json"),JSON.stringify(snapshots,null,2));
 const h=snapshots.fond.colonies!.habitat!, inverse=snapshots.surface.colonies!.habitat!;
 expect(h.pockets!.water).toEqual([12,45,66]);
 expect(inverse.pockets!.water).toEqual([63,45,15]);
 expect(h.wormLife?.anecic?.animals[0].health).toBe(83);
 expect(inverse.wormLife?.anecic?.animals[0].health).toBe(75);
 expect(h.wormLife?.epigeic?.animals[0].health).toBe(75);
 expect(inverse.wormLife?.epigeic?.animals[0].health).toBe(83);
 expect(h.mycelium).toEqual([8,7,0]);
 expect(inverse.mycelium).toEqual([12,7,0]);
 expect(h.arthropodLife?.springtails?.animals[0]).toMatchObject({layer:1,health:79});
 expect(inverse.arthropodLife?.springtails?.animals[0]).toMatchObject({layer:0,health:79});
},60000);

it("S1–S3 : même pas pour les trois familles, couches conservées et rattrapage exact à 40 jours de jeu",async()=>{
 // Exercise the final definitions, not an earlier stage of the migration history.
 const rows=await db.query<{label:string;rest:boolean;i:number;same:boolean;water:number;layers:number[];
  epi:string|null;ane:string|null;spring:string|null;mycelium:number[];deaths:number}>(`
 WITH RECURSIVE profiles(label,levels,level) AS (VALUES
   ('edge',ARRAY[20,51,82],51),('old',NULL::int[],51),('wet',ARRAY[93,75,57],75),('dry',ARRAY[42,42,42],42)),
 initial AS (
  SELECT label,rest,fixture_storage_now() t, rpc_kq_game_clock_cutover() cut,b,
   jsonb_populate_record(h,jsonb_build_object('closed_at',CASE WHEN rest THEN fixture_storage_now() END,
    'since',fixture_storage_now(),'slot',0,'rest_anchor_at',fixture_storage_now(),'rest_anchor_slot',0,'rest_slot',0,
    'water_last',level,'pockets',CASE WHEN levels IS NOT NULL THEN jsonb_build_object('water',levels) END,
    'gallery_tracked',true,'gallery_top',0,'gallery_mid',0,'gallery_deep',0,'worm_life','{}'::jsonb,
    'arthropod_life',NULL,'mycelium',ARRAY[9,5,0],'mulch_work',0)) ini,
   jsonb_populate_record(NULL::kq_runs,jsonb_build_object('id',h.run_id,'user_id',h.user_id,
    'warehouse_zone_id','bac','warehouse_water_percent',level,'warehouse_water_at',fixture_storage_now(),
    'warehouse_medium_rate_percent',100,'warehouse_pot_rate_percent',100,'started_at',fixture_storage_now(),
    'state',jsonb_build_object('stageIndex',0))) r
  FROM kq_bed_habitat_history h JOIN kq_living_beds b USING(user_id,zone_id)
   CROSS JOIN profiles CROSS JOIN (VALUES(true),(false)) modes(rest) WHERE h.user_id=$1
 ), stepped(label,rest,i,current_h) AS (
  SELECT label,rest,0,ini FROM initial
  UNION ALL SELECT label,rest,i+1,CASE WHEN rest THEN kq_bed_rest_project(current_h,b,kq_game_elapsed_deadline(t,(i+1)*21600,cut))
   ELSE kq_bed_habitat_project(current_h,r,50,kq_game_elapsed_deadline(t,(i+1)*21600,cut)) END
  FROM stepped JOIN initial USING(label,rest) WHERE i<160
 )
 SELECT label,rest,i,(current_h).water_last water,(current_h).pockets->'water' layers,
  (current_h).mycelium,(current_h).worm_life#>>'{epigeic,animals,0,health}'::text[] AS epi,
  (current_h).worm_life#>>'{anecic,animals,0,health}'::text[] AS ane,
  (current_h).arthropod_life#>>'{springtails,animals,0,health}'::text[] AS spring,
  ((current_h).worm_life#>>'{anecic,deaths}')::int AS deaths,
  current_h IS NOT DISTINCT FROM CASE WHEN rest THEN kq_bed_rest_project(ini,b,kq_game_elapsed_deadline(t,i*21600,cut))
   ELSE kq_bed_habitat_project(ini,r,50,kq_game_elapsed_deadline(t,i*21600,cut)) END AS same
 FROM stepped JOIN initial USING(label,rest) WHERE i IN (1,4,16,40,160) ORDER BY label,rest,i
 `,[restedWaterWitness]);
 expect(rows.rows).toHaveLength(40);
 for(const x of rows.rows){
  expect(x.same,x.label+" "+x.rest+" "+x.i).toBe(true);
  expect(x.layers.reduce((a,b)=>a+b,0)).toEqual(x.water*3);
  expect(x.layers.every(w=>w>=0&&w<=100)).toBe(true);
  if(x.i===160)expect(x.deaths).toBeGreaterThanOrEqual(2);
 }
 const first=(label:string)=>rows.rows.find(x=>x.label===label&&!x.rest&&x.i===1);
 expect(first("wet")).toMatchObject({water:65,layers:[66,69,60],epi:"83",ane:"83",mycelium:[12,7,0]});
 expect(first("edge")).toMatchObject({water:41,layers:[3,41,79],epi:"75",ane:"83",spring:"79",mycelium:[8,4,0]});
 expect(first("old")).toMatchObject({water:41,layers:[41,41,41]});
},120000);

it("S2 : zéro mycélium n’est ni un relevé manquant, ni un réseau actif",async()=>{
 const owner=restedWaterWitness!;
 const {projectBedSpatial}=await import("../kq-bed-spatial");
 await db.exec("BEGIN");
 try{
  await db.query(`UPDATE kq_bed_habitat_history SET rest_anchor_at=fixture_storage_now(),rest_anchor_slot=0,rest_slot=0,
   water_last=65,pressure='none',worm_life='{"epigeic":{"animals":[],"deaths":2}}',arthropod_life='{}',
   mycelium=ARRAY[0,0,0]::smallint[],mulch_work=0,pockets='{"water":[65,65,65]}' WHERE user_id=$1`,[owner]);
  const bed=(await call(undefined,null,owner)).livingSoil!.beds.bac;
  expect(bed.colonies!.habitat!.mycelium).toEqual([0,0,0]);
  const scene=projectBedSpatial(bed,"bac");
  expect(scene.cells).toHaveLength(24);
  expect(scene.cells.every(cell=>cell.mycelium===0)).toBe(true);
  const {rows}=await db.query<{start:number;work:number}>(`
   SELECT x.start,(public.kq_bed_rest_project(
    jsonb_populate_record(h,jsonb_build_object('mycelium',ARRAY[x.start,0,0])),b,
    public.kq_game_elapsed_deadline(fixture_storage_now(),21600,public.rpc_kq_game_clock_cutover()))).mulch_work work
   FROM kq_bed_habitat_history h JOIN kq_living_beds b USING(user_id,zone_id)
   CROSS JOIN (VALUES(0),(5)) x(start) WHERE h.user_id=$1 ORDER BY x.start`,[owner]);
  expect(rows).toEqual([{start:0,work:3},{start:5,work:4}]);
 }finally{await db.exec("ROLLBACK");}
},60000);

it("S3 : nouveau bilan sans crédit rétroactif",async()=>{
 const owner=restedWaterWitness!;
 const before=(await call(undefined,null,owner)).livingSoil!.beds.bac;
 await db.exec(read("20261214150000_kq_bed_nitrogen").replaceAll("statement_timestamp()","public.fixture_storage_now()"));
 const after=(await call(undefined,null,owner)).livingSoil!.beds.bac;
 expect(after).toEqual({...before,nitrogen:{released:0,available:0,absorbed:0,threshold:12,lastSaved:false,tracking:false}});
 if(process.env.KQ_NITROGEN_WITNESS) writeFileSync(process.env.KQ_NITROGEN_WITNESS+"-legacy.json",JSON.stringify(after));
},60000);
it("Mémoire : anciennes sauvegardes sans faux historique, pas de réécriture à l’ouverture",async()=>{
 const owner=restedWaterWitness!;
 const before=(await call(undefined,null,owner)).livingSoil!.beds.bac;
 await db.exec(read("20261214160000_kq_bed_timeline").replaceAll("clock_timestamp()","public.fixture_storage_now()"));
 const after=(await call(undefined,null,owner)).livingSoil!.beds.bac;
 expect(after).toEqual({...before,timeline:{events:[]}});
 expect((await db.query("SELECT * FROM kq_bed_timeline")).rows).toEqual([]);
 const counts=await db.query(`SELECT kq_bed_log_count('null') missing,kq_bed_log_count('[]') empty,
   kq_bed_log_count('[{},{}]') known`);
 expect(counts.rows[0]).toEqual({missing:null,empty:0,known:2});
},60000);

it("N du paillage : deux apports, une substitution au transfert confirmé, puis cycle sans apport",async()=>{
 const [owner,card]=Array.from({length:2},()=>randomUUID());
 const initial=(await db.query<{x:string}>("SELECT date_trunc('milliseconds',clock_timestamp())::text x")).rows[0].x;
 const starter=createKqWarehouseStarter();
 const plan=getKqWarehouseQuote({...starter,preparedAreaM2:5,postHarvestLayout:1 as const,dryingClimate:{heat:false,dehumidify:false,airflow:true},
  zones:[{...starter.zones[0],optionCodes:["SIM-SUBSTRATE-01"],id:"bac",name:"Bac",buddieCode:"HH2026-022",x:3,y:4,width:1,height:1}],
  serviceZones:[{id:"filet",name:"Filet",kind:"drying" as const,deviceCode:"SJ-DRYIT90",x:1,y:4,width:1,height:1}]},starter).nextState;
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[initial]);
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,'HH2026-022')",[card]);
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,plan]);
 const results:Record<string,unknown>={};
 const snap=async(k:string)=>{
  const view=await call(undefined,null,owner);
  const b=view.livingSoil!.beds.bac;
  const n=b.nitrogen!;
  expect(n.available).toBeGreaterThanOrEqual(0);
  expect(n.released).toBe(n.absorbed+n.available);
  results[k]={cash:view.cashCents,bed:b};
  if(process.env.KQ_NITROGEN_WITNESS) writeFileSync(process.env.KQ_NITROGEN_WITNESS+"-cycle.json",JSON.stringify(results));
  return b;
 };
 for(const i of [1,2,3]){
  const run=randomUUID();
  const start=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
  const c=privateBedCycle(db,{owner,run,card,start,plan});
  const act=(k:Parameters<typeof c.action>[0])=>c.action(k,randomUUID());
  if(i===1){await act("fill");await snap("before");}
  if(i>1){
   const key=randomUUID();
   const remove=()=>c.action("remove-mulch",key);
   await remove();
   const now=await snap("removed"+i);
   expect(now.nitrogen).toMatchObject({tracking:false,released:6*(i-1),available:i===2?6:0});
  }
  if(i<3){await act("mulch");expect((await snap("placed"+i)).nitrogen?.tracking).toBe(true);}
  await act("sow");
  for(let j=0;j<5;j++){await act("water-next");await act("roll");await act("resolve");}
  const picked=await snap("picked"+i);
  expect(picked.nitrogen).toMatchObject({released:i===1?6:12,absorbed:i===3?12:0,lastSaved:i===3});
  const read=(await db.query<{eligible:boolean;fit:number}>(`SELECT nitrogen_cut_run IS NOT DISTINCT FROM run_id eligible,
   flower_fit fit FROM kq_bed_habitat_history WHERE run_id=$1`,[run])).rows[0];
  expect(read.eligible,JSON.stringify(read)).toBe(i===2);
  if(i===2){
   // Artificial boundary states. Same actual run at its successful harvest.
   for(const [fit,reserve,prior,eligible] of [[7,2,6,false],[8,2,5,false],[8,3,6,false],[8,2,6,true],[8,1,6,true]] as const){
    await db.exec("BEGIN");
    try{
     await db.query("UPDATE kq_living_beds SET reserve=$2,nitrogen_sealed=$3 WHERE user_id=$1",[owner,reserve,prior]);
     await db.query("UPDATE kq_bed_habitat_history SET closed_at=null,flower_fit=$2,flower_active=0,nitrogen_cut_run=null,nitrogen_cut_total=null WHERE run_id=$1",[run,fit]);
     await db.query("UPDATE kq_bed_habitat_history SET closed_at=fixture_storage_now() WHERE run_id=$1",[run]);
     const check=await db.query<{ok:boolean}>("SELECT nitrogen_cut_run IS NOT DISTINCT FROM run_id ok FROM kq_bed_habitat_history WHERE run_id=$1",[run]);
     expect(check.rows[0].ok).toBe(eligible);
     // A late credit after harvest cannot retroactively qualify the cut.
     await db.query("UPDATE kq_living_beds SET nitrogen_sealed=30 WHERE user_id=$1",[owner]);
     await act("net");
     const end=(await c.status()).bed!;
     expect(end.nitrogen!.absorbed).toBe(eligible?12:0);
     expect(end.reserve).toBe(reserve-(eligible?0:1));
    }finally{await db.exec("ROLLBACK");}
   }
  }
  if(i>=2){
   await db.exec("BEGIN");
   try{
    await db.query("DELETE FROM kq_runs WHERE id=$1",[run]);
    expect((await snap("abort"+i)).nitrogen).toEqual(picked.nitrogen);
   }finally{await db.exec("ROLLBACK");}
  }
  await act("net");
  const released=await snap("released"+i);
  expect(released.reserve).toBe(i===3?1:2);
  expect(released.nitrogen).toMatchObject({released:i===1?6:12,available:i===1?6:0,absorbed:i===1?0:12,lastSaved:i===2});
  await db.query("UPDATE kq_runs SET state=state WHERE id=$1",[run]);
  expect((await snap("replay"+i)).nitrogen).toEqual(released.nitrogen);
  await act("dry");await act("roll");await act("resolve");await act("finish");
  const end=await snap("finished"+i);
  expect(end.nitrogen).toEqual(released.nitrogen);
  expect(end.cycles).toBe(i);
  const key=randomUUID(),cmd={action:"bed-tidy",zoneId:"bac",expectedRevision:end.revision,cover:false};
  for(let n=0;n<2;n++) expect((await call(cmd,key,owner)).livingSoil!.beds.bac.nitrogen).toEqual(released.nitrogen);
 }
},180000);
it("N du paillage : cinq couverts, témoins sec et arrosé, contrôle des anciens compteurs et du retrait",async()=>{
 const initial=(await db.query<{x:string}>("SELECT date_trunc('milliseconds',clock_timestamp())::text x")).rows[0].x;
 const starter=createKqWarehouseStarter();
 const plan=getKqWarehouseQuote({...starter,preparedAreaM2:5,postHarvestLayout:1 as const,dryingClimate:{heat:false,dehumidify:false,airflow:true},
  zones:[{...starter.zones[0],optionCodes:["SIM-SUBSTRATE-01"],id:"bac",name:"Bac",buddieCode:"HH2026-022",x:3,y:4,width:1,height:1}],
  serviceZones:[{id:"filet",name:"Filet",kind:"drying" as const,deviceCode:"SJ-DRYIT90",x:1,y:4,width:1,height:1}]},starter).nextState;
 const pairs=[];
 for(const [code,cost,potential,tracking] of [["residues",0,8,false],["leaves",500,6,true],["straw",450,2,true],["chips",650,1,true],["jute",950,0,false]] as const){
  const [owner,card,run]=[randomUUID(),randomUUID(),randomUUID()];
  await db.query("UPDATE fixture_storage_clock SET at_time=$1",[initial]);
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,'HH2026-022')",[card]);
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,plan]);
  const c=privateBedCycle(db,{owner,run,card,start:initial,plan});
  const act=(k:Parameters<typeof c.action>[0])=>c.action(k,randomUUID());
  await act("fill");
  const base=(await c.status()).bed!;
  if(code==="residues")await db.query("INSERT INTO kq_bed_mulch_stock VALUES($1,'residues',1)",[owner]);
  await db.query("UPDATE kq_living_beds SET mulch_n_returned=100 WHERE user_id=$1",[owner]);
  const key=randomUUID();
  const cmd={action:"bed-mulch",zoneId:"bac",expectedRevision:base.revision,material:code,origin:code==="residues"?"stock":"buy",expectedCents:cost,expectedMinutes:30};
  const placed=await call(cmd,key,owner);
  expect((await call(cmd,key,owner)).cashCents).toBe(placed.cashCents);
  expect(placed.livingSoil!.beds.bac.nitrogen).toMatchObject({tracking,released:0,available:0,absorbed:0});
  await act("sow");
  await db.exec("BEGIN");
  try{
   await db.query("UPDATE kq_runs SET warehouse_water_percent=28 WHERE id=$1",[run]);
   await db.query("UPDATE fixture_storage_clock SET at_time=public.kq_game_elapsed_deadline($1,77*21600,public.rpc_kq_game_clock_cutover())",[initial]);
   const dry=(await c.status()).bed!;
   expect(dry.nitrogen).toMatchObject({available:0,released:0});
   expect(dry.mulchNutrients!.returned.n).toBe(100);
  }finally{await db.exec("ROLLBACK");}
  for(let j=0;j<5;j++){await act("water-next");await act("roll");await act("resolve");}
  const picked=(await c.status()).bed!;
  const n=picked.nitrogen!;
  const actual=picked.mulchNutrients!.returned.n-100;
  expect(actual).toBeLessThanOrEqual(potential);
  expect(n.available).toBe(tracking?actual:0);
  expect(n.absorbed).toBe(0);
  if(code==="leaves"||code==="residues")expect(actual).toBe(potential);
  expect((await c.status()).bed!.nitrogen).toEqual(n);
  pairs.push({code,cost,dry:0,actual,n,watered:picked.mulchNutrients!.layer});
  if(process.env.KQ_NITROGEN_WITNESS) writeFileSync(process.env.KQ_NITROGEN_WITNESS+"-variants.json",JSON.stringify(pairs));
 }
},180000);

type BedLogEntry={kind:string;at:string;detail?:string;count?:number;from?:string;worms?:number;water?:number;springtails?:number;woodlice?:number};
const withLog=(s:KqMediumSnapshot,zone="bac")=>s.livingSoil!.beds[zone] as import("../kq-medium-recipes").KqLivingBed & {
 timeline:{events:BedLogEntry[];checkpoint?:Omit<BedLogEntry,"kind">}
};

it("Mémoire : reçus, eau réellement appliquée, coupure, absence, reprise et nouveau semis",async()=>{
 const [owner,card,run]=[randomUUID(),randomUUID(),randomUUID()];
 const start=(await db.query<{x:string}>("SELECT date_trunc('milliseconds',clock_timestamp())::text x")).rows[0].x;
 const starter=createKqWarehouseStarter();
 const plan=getKqWarehouseQuote({...starter,preparedAreaM2:5,postHarvestLayout:1 as const,dryingClimate:{heat:false,dehumidify:false,airflow:true},
  zones:[{...starter.zones[0],optionCodes:["SIM-SUBSTRATE-01"],id:"bac",name:"Bac",buddieCode:"HH2026-022",x:3,y:4,width:1,height:1}],
  serviceZones:[{id:"filet",name:"Filet",kind:"drying" as const,deviceCode:"SJ-DRYIT90",x:1,y:4,width:1,height:1}]},starter).nextState;
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[start]);
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,'HH2026-022')",[card]);
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,plan]);
 const c=privateBedCycle(db,{owner,run,card,start,plan});
 const act=(k:Parameters<typeof c.action>[0])=>c.action(k,randomUUID());
 const readBed=async()=>withLog(await call(undefined,null,owner));
 const advance=async(n:number)=>db.query("UPDATE fixture_storage_clock SET at_time=kq_game_elapsed_deadline(at_time,$1*21600,rpc_kq_game_clock_cutover())",[n]);
 const snapshots:Record<string,Awaited<ReturnType<typeof readBed>>>={};
 const capture=async(tag:string)=>{
  const b=snapshots[tag]=await readBed();
  if(process.env.KQ_TIMELINE_FIXTURE)writeFileSync(process.env.KQ_TIMELINE_FIXTURE,JSON.stringify(snapshots,null,2));
  return b;
 };
 await act("fill");
 expect((await capture("neuf")).timeline).toEqual({events:[]});
 for(const guild of ["worms-epigeic","worms-endogeic","worms-anecic"] as const)await act(guild);
 const placed=await capture("vers");
 expect(placed.timeline.events.map(e=>e.detail)).toEqual(["epigeic","endogeic","anecic"]);
 expect(placed.timeline.checkpoint?.worms).toBeUndefined();
 await act("sow");
 const seeded=await capture("semis");
 expect(seeded.timeline.events.at(-1)).toMatchObject({kind:"sow"});
 const key=randomUUID();
 const cmd={action:"bed-mulch",material:"leaves",zoneId:"bac",origin:"buy",expectedCents:500,expectedMinutes:30,expectedRevision:seeded.revision};
 await expect(call({...cmd,expectedCents:1},undefined,owner)).rejects.toThrow("kq_medium_price");
 expect((await readBed()).timeline).toEqual(seeded.timeline);
 const reply=withLog(await call(cmd,key,owner));
 expect(reply.timeline.events.at(-1)).toMatchObject({kind:"mulch",detail:"leaves"});
 expect(withLog(await call(cmd,key,owner)).timeline).toEqual(reply.timeline);
 await db.query("SELECT kq_warehouse_care_apply_water($1,fixture_storage_now(),40,69,0,1)",[run]);
 expect((await readBed()).timeline).toEqual(reply.timeline);
 for(let j=0;j<5;j++){await act("water-next");await act("roll");await act("resolve");}
 const picked=await capture("coupe");
 expect(picked.timeline.events.map(e=>e.kind)).toEqual(["introduce","introduce","introduce","sow","mulch","water","close"]);
 const group=picked.timeline.events.at(-2)!;
 expect(group.detail).toBe("crop");
 expect(group.count).toBeGreaterThan(1);
 expect(Date.parse(group.at)).toBeGreaterThan(Date.parse(group.from!));
 const counts=(b:typeof picked)=>Object.values(b.colonies!.habitat!.wormLife!).reduce((sum,g)=>sum+g.animals.length,0);
 expect(picked.timeline.checkpoint?.worms).toBe(counts(picked));
 expect(picked.timeline.checkpoint?.worms).toBeGreaterThan(0);
 await act("net");
 const resting=await capture("repos");
 expect(resting.timeline).toEqual(picked.timeline);
 const row=async()=>(await db.query("SELECT xmin::text version,events FROM kq_bed_timeline WHERE user_id=$1",[owner])).rows;
 const stored=await row();
 await advance(160);
 const away=await capture("absence");
 expect(away.timeline).toEqual(picked.timeline);
 expect(counts(away)).toBeLessThan(counts(picked));
 expect(away.colonies?.habitat?.water).toBe(0);
 expect((await readBed()).timeline).toEqual(away.timeline);
 expect(await row()).toEqual(stored);
 const waterCmd={action:"bed-water-rest",zoneId:"bac",expectedRevision:away.revision,expectedMinutes:30};
 const token=randomUUID();
 const watered=withLog(await call(waterCmd,token,owner));
 expect(watered.timeline.events.at(-1)).toMatchObject({kind:"water",detail:"rest",water:24, worms:counts(away)});
 expect(withLog(await call(waterCmd,token,owner)).timeline).toEqual(watered.timeline);
 await capture("arrose");
 await act("dry");await act("roll");await act("resolve");await act("finish");
 await call({action:"bed-tidy",zoneId:"bac",expectedRevision:watered.revision,cover:false},undefined,owner);
 const second=privateBedCycle(db,{owner,run:randomUUID(),card,start,plan});
 await second.action("sow",randomUUID());
 const again=await capture("reprise");
 expect(again.timeline.events.slice(0,-1)).toEqual(watered.timeline.events);
 expect(again.timeline.events.at(-1)?.kind).toBe("sow");
},120000);

it("Mémoire : isolation des comptes et des zones, plafond à 16, retour arrière, suppression et réinstallation",async()=>{
 const a=randomUUID(),b=randomUUID();
 const two={...layout,zones:zones.map(z=>({...z,optionCodes:["SIM-SUBSTRATE-01"]}))};
 for(const owner of [a,b]){
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,two]);
  await call(fill,undefined,owner);
 }
 await call({...fill,zoneId:"table"},undefined,a);
 const state=async(owner:string,zone="bac")=>withLog(await call(undefined,null,owner),zone);
 const change=async(i:number)=>{
  const prior=await state(a);
  const fields=i%2===0?{action:"bed-mulch",material:"leaves",origin:"buy",expectedCents:500}
                    :{action:"bed-mulch-remove",expectedCents:0};
  return withLog(await call({...fields,expectedRevision:prior.revision,zoneId:"bac",expectedMinutes:30},undefined,a));
 };
 const roles=await db.query<{role:string;access:boolean;write:boolean;direct:boolean}>(`
  SELECT role,has_table_privilege(role,'kq_bed_timeline','SELECT') access,
   has_table_privilege(role,'kq_bed_timeline','INSERT') AS write,
   has_function_privilege(role,'kq_bed_log_action(uuid,text,text,text,timestamptz)','EXECUTE') AS direct
  FROM unnest(ARRAY['service_role','anon','authenticated']) r(role)`);
 for(const row of roles.rows)expect(row).toMatchObject({access:false,write:false,direct:false});
 await db.exec("BEGIN; SET LOCAL ROLE service_role");
 try{
  expect((await change(0)).timeline.events).toHaveLength(1);
 }finally{await db.exec("ROLLBACK");}
 expect((await state(a)).timeline).toEqual({events:[]});
 const events=[];
 for(let i=0;i<18;i++){
  await db.query("UPDATE fixture_storage_clock SET at_time=at_time+interval '1 minute'");
  const updated=await change(i);
  events.push(updated.timeline.events.at(-1)!);
  expect(updated.timeline.events).toEqual(events.slice(-16));
 }
 expect((await state(b)).timeline).toEqual({events:[]});
 expect((await state(a,"table")).timeline).toEqual({events:[]});
 const now=await state(a);
 await call({action:"bed-remove",zoneId:"bac",expectedRevision:now.revision},undefined,a);
 expect((await db.query("SELECT FROM kq_bed_timeline WHERE user_id=$1",[a])).rows).toEqual([]);
 expect(withLog(await call(fill,undefined,a)).timeline).toEqual({events:[]});
},60000);

it("Mémoire : un rattrapage antérieur n'antidate pas les relevés ni ne remplace le dernier état",async()=>{
 const first={kind:"sow",at:"2026-03-01T10:00:00Z"};
 const current={kind:"mulch",at:"2026-03-02T10:00:00Z",detail:"chips",worms:7,water:65};
 const delayed={kind:"water",detail:"crop",at:"2026-03-01T11:00:00Z"};
 const out=(await db.query<{entries:BedLogEntry[]}>("SELECT kq_bed_log_push($1::jsonb,$2::jsonb) entries",
  [JSON.stringify([first,current]),{...delayed,water:99,worms:43,woodlice:18,springtails:2}])).rows[0].entries;
 expect(out).toEqual([first,delayed,current]);
});

it("Galeries : conserve les contours hérités et fermés sans inventer de creusement",async()=>{
 await db.exec(read("20261215172000_kq_bed_gallery_geometry"));
 const owner=randomUUID(),run=randomUUID();
 const {rows:[result]}=await db.query<{legacy:unknown[];closed:unknown[];cap:unknown[];unknown:unknown}>(`
  WITH p AS (
   SELECT jsonb_populate_record(NULL::public.kq_bed_habitat_history,
    jsonb_build_object('user_id',$1::uuid,'run_id',$2::uuid,'zone_id','bac','gallery_tracked',true,
     'gallery_top',4,'gallery_mid',0,'gallery_deep',0)) h
  ), inherited AS (SELECT public.kq_bed_sync_gallery(h,true) h FROM p)
  SELECT (h).gallery_segments legacy,
   (public.kq_bed_sync_gallery(jsonb_populate_record(h,'{"gallery_top":0}'),false)).gallery_segments closed,
   (public.kq_bed_sync_gallery(jsonb_populate_record(h,'{"gallery_top":24,"gallery_mid":24,"gallery_deep":24}'),false)).gallery_segments cap,
   (public.kq_bed_sync_gallery(jsonb_populate_record(h,'{"gallery_tracked":false,"gallery_segments":null}'),true)).gallery_segments unknown
  FROM inherited`,[owner,run]);
 expect(result.legacy).toEqual([
  expect.objectContaining({id:"0-0",inherited:true,progress:1,open:1}),
  expect.objectContaining({id:"0-1",inherited:true,progress:.333333,open:.333333})
 ]);
 expect(result.closed).toEqual(result.legacy.map(g=>({...g as object,open:0})));
 expect(result.cap).toHaveLength(24);
 expect(result.unknown).toBeNull();
},60000);


it("Galeries : même rattrapage, checkpoint d’arrosage, repos puis nouveau semis",async()=>{
 const savedClock=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
 try{
  const owner=randomUUID(),run=randomUUID(),next=randomUUID(),card=randomUUID(),code="eco-gallery-history";
  const anchor=(await db.query<{t:string}>("SELECT (clock_timestamp()-interval '18 hours')::text t")).rows[0].t;
  async function clock(t:string){await db.query("UPDATE fixture_storage_clock SET at_time=$1",[t]);}
  async function at(origin:string,slots:number){
   return (await db.query<{t:string}>("SELECT kq_game_elapsed_deadline($1,$2*21600,rpc_kq_game_clock_cutover())::text t",[origin,slots])).rows[0].t;
  }
  await clock(anchor);
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,{...layout,zones:[{...zones[0],buddieCode:code}]}]);
  const filled=await call(fill,undefined,owner);
  const cover=await call({action:"bed-mulch",zoneId:"bac",expectedRevision:filled.livingSoil!.beds.bac.revision,material:"leaves",
   origin:"buy",expectedCents:500,expectedMinutes:30},undefined,owner);
  const guild=await call({action:"bed-worms",zoneId:"bac",expectedRevision:cover.livingSoil!.beds.bac.revision,
   expectedCents:750,guild:"epigeic"},undefined,owner);
  expect(guild.livingSoil!.beds.bac.colonies?.wormGuilds?.epigeic).toBe(true);
  await db.query(`UPDATE public.kq_living_beds SET mulch_since=$2::timestamptz-interval '2 hours',
   worm_guild_since=$2::timestamptz-interval '1 hour',worm_galleries_since=$2::timestamptz-interval '1 hour',
   colony_day=public.kq_bed_colony_day($2::timestamptz) WHERE user_id=$1`,[owner,anchor]);
  const state={warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
   warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code};
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,
   warehouse_water_percent,warehouse_water_at,warehouse_olla_start,warehouse_olla_end,warehouse_olla_ml,warehouse_olla_area)
   VALUES($1,$2,'bac',$3,$4,$5,80,$5,$5,$5::timestamptz+interval '18 hours',3000,1)`,[run,owner,card,state,anchor]);
  await db.query("UPDATE kq_bed_habitat_history SET since=$2 WHERE run_id=$1",[run,anchor]);
  type Segment=NonNullable<KqBedHabitat["gallerySegments"]>[number];
  const stored=async()=>(await db.query<{run_id:string;slot:number;closed_at:string|null;gallery_segments:Segment[]|null}>(`
   SELECT run_id,slot,closed_at::text,gallery_segments FROM kq_bed_habitat_history WHERE user_id=$1 AND zone_id='bac'`,[owner])).rows[0];
  const readAt=async(t:string)=>(await db.query<{hab:KqBedHabitat}>(`
   SELECT public.kq_bed_habitat_summary(b,$2) hab FROM kq_living_beds b WHERE user_id=$1 AND zone_id='bac'`,[owner,t])).rows[0].hab;
  const hydrated=await at(anchor,6);
  const dryEnd=await at(anchor,80);
  const before=await stored();
  const early=await readAt(hydrated);
  expect(early.gallerySegments!.length).toBeGreaterThan(0);
  expect(early.gallerySegments!.every(s=>!s.inherited)).toBe(true);
  expect(await stored()).toEqual(before);
  await clock(hydrated);
  await db.query("SELECT public.kq_warehouse_care_apply_water($1,$2,60,85,1,1)",[run,hydrated]);
  expect((await stored()).gallery_segments).toEqual(early.gallerySegments);
  const {rows:[later]}=await db.query<{single:Segment[];steps:Segment[];waterIdentical:boolean}>(`
   WITH RECURSIVE initial AS (
    SELECT h,r,h.slot n,h.since t,public.rpc_kq_game_clock_cutover() cut,
     coalesce((b.mix#>>'{profile,air}')::int,50) air
    FROM kq_bed_habitat_history h JOIN kq_runs r ON r.id=h.run_id JOIN kq_living_beds b ON b.user_id=h.user_id AND b.zone_id=h.zone_id
    WHERE h.run_id=$1
   ), sampled(i,next) AS (
    SELECT n,h FROM initial UNION ALL
    SELECT i+1,public.kq_bed_habitat_project(s.next,r,air,public.kq_game_elapsed_deadline(t,(i+1)*21600,cut))
    FROM sampled s CROSS JOIN initial WHERE i<80
   ), final AS (
    SELECT public.kq_bed_habitat_project(h,r,air,$2) single,(SELECT next FROM sampled WHERE i=80) stepwise FROM initial
   )
   SELECT (single).gallery_segments single,(stepwise).gallery_segments steps,
    (single).pockets->'water'=(stepwise).pockets->'water' "waterIdentical" FROM final`,[run,dryEnd]);
  expect(later.single).toEqual(later.steps);
  expect(later.waterIdentical).toBe(true);
  expect(later.single).toEqual(expect.arrayContaining(early.gallerySegments!.map(({id,x1,y1,x2,y2})=>
   expect.objectContaining({id,x1,y1,x2,y2}))));
  expect(later.single.some(s=>s.progress>0&&s.open===0)).toBe(true);
  await clock(dryEnd);
  await finish(run);
  const closed=await stored();
  expect(closed.closed_at).not.toBeNull();
  expect(closed.gallery_segments).toEqual(later.single);
  const rest=await at(closed.closed_at!,4);
  await clock(rest);
  const rested=await readAt(rest);
  expect(rested.active).toBe(false);
  expect(rested.gallerySegments).toEqual(closed.gallery_segments);
  const oldBed=(await call(undefined,null,owner)).livingSoil!.beds.bac;
  const tidied=await call({action:"bed-tidy",zoneId:"bac",expectedRevision:oldBed.revision,cover:true},undefined,owner);
  expect(tidied.livingSoil!.beds.bac.careDue).toBe(false);
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
   VALUES($1,$2,'bac',$3,$4,$5,80,$5)`,[next,owner,card,state,rest]);
  const resumed=await stored();
  expect(resumed).toMatchObject({run_id:next,slot:0,closed_at:null,gallery_segments:rested.gallerySegments});
  expect((await readAt(rest)).gallerySegments).toEqual(rested.gallerySegments);
 }finally{await clockRestore(savedClock);}
 async function clockRestore(t:string){await db.query("UPDATE fixture_storage_clock SET at_time=$1",[t]);}
},60000);

it("Compagnes : reprise, compartiments, débit unique, taille et bilan de matière",async()=>{
 const previousClock=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
 try{
  await db.exec(read("20261215173000_kq_bed_companions")
   .replaceAll("clock_timestamp()","public.fixture_storage_now()")
   .replaceAll("statement_timestamp()","public.fixture_storage_now()"));
  const owner=randomUUID(), outsider=randomUUID(), card=randomUUID(), code="eco-companion-history";
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000),($2,200000)",[owner,outsider]);
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$3),($2,$3)",[owner,outsider,{...layout,zones:[{...zones[0],buddieCode:code},zones[1]]}]);
  type CompanionBed=ReturnType<typeof withLog> & {companions?:{id:string;stage:string;container:string;position:number;biomass:number;water:number|null}[];
   companionLitter?:{fresh:number;processed:number}};
  const readBed=(s:KqMediumSnapshot)=>s.livingSoil!.beds.bac as CompanionBed;
  const refresh=async()=>readBed(await call(undefined,null,owner));
  const tick=async(n:number)=>db.query("UPDATE fixture_storage_clock SET at_time=kq_game_elapsed_deadline(at_time,$1*14400,rpc_kq_game_clock_cutover())",[n]);
  await call(fill,undefined,outsider);
  const old=readBed(await call(fill,undefined,owner));
  expect(old.companions).toBeUndefined();
  expect(await refresh()).toEqual(old);
  const pot={action:"bed-companion-plant",zoneId:"bac",species:"alyssum",container:"pot",position:0,expectedRevision:old.revision,expectedPriceCents:900};
  const key=randomUUID();
  await expect(call({...pot,expectedPriceCents:899},key,owner)).rejects.toThrow("kq_medium_price");
  const plantingSession=native?concurrent():null;
  const [planted,replayed]=plantingSession
   ? await Promise.all([call(pot,key,owner),call(pot,key,owner,plantingSession)])
   : [await call(pot,key,owner),null];
  if(replayed)expect(replayed.cashCents).toBe(planted.cashCents);
  expect(planted.cashCents).toBe(186200);
  expect(readBed(planted).companions).toMatchObject([{id:key,stage:"seedling",biomass:12,water:72}]);
  expect((await call(pot,key,owner)).cashCents).toBe(planted.cashCents);
  await expect(call({...pot,position:1},key,owner)).rejects.toThrow("kq_medium_replay");
  await expect(call({...pot,expectedRevision:readBed(planted).revision},undefined,owner)).rejects.toThrow("kq_bed_companion_slot");
  const wide=await call({...pot,species:"basil",container:"bed",position:1,expectedRevision:readBed(planted).revision,expectedPriceCents:500},undefined,owner);
  expect(readBed(wide).companions?.[1].water).toBeNull();
  const rawBefore=(await db.query("SELECT companion_state FROM kq_living_beds WHERE user_id=$1",[owner])).rows;
  await tick(6);
  const grown=await refresh();
  expect(grown.companions).toMatchObject([{id:key,stage:"flowering",biomass:54,water:54},{container:"bed",biomass:12,water:null}]);
  expect((await db.query("SELECT companion_state FROM kq_living_beds WHERE user_id=$1",[owner])).rows).toEqual(rawBefore);
  const prune={action:"bed-companion-prune",zoneId:"bac",companionId:key,expectedRevision:grown.revision};
  const pruning=randomUUID();
  const pruningSession=native?concurrent():null;
  const [cut,pruningReplay]=pruningSession
   ? await Promise.all([call(prune,pruning,owner),call(prune,pruning,owner,pruningSession)])
   : [await call(prune,pruning,owner),null];
  if(pruningReplay)expect(readBed(pruningReplay).companionLitter).toEqual(readBed(cut).companionLitter);
  const cutBed=readBed(cut);
  expect(cutBed.companions?.[0]).toMatchObject({biomass:36,stage:"growing"});
  expect(cutBed.companionLitter).toEqual({fresh:18,processed:0});
  expect(readBed(await call(prune,pruning,owner)).companionLitter).toEqual(cutBed.companionLitter);
  await expect(call(prune,undefined,owner)).rejects.toThrow("kq_bed_plan_changed");
  await expect(call({...prune,expectedRevision:readBed(await call(undefined,null,outsider)).revision},undefined,outsider)).rejects.toThrow("kq_bed_companion_missing");
  const potWatered=readBed(await call({...prune,action:"bed-companion-water",expectedRevision:cutBed.revision},undefined,owner));
  expect(potWatered.companions).toMatchObject([{water:72},{water:null}]);
  expect(potWatered.nitrogen).toEqual(old.nitrogen);
  await db.query(`UPDATE kq_living_beds SET companion_state=companion_state || '{"sharedWater":65,"sharedAir":50}' WHERE user_id=$1`,[owner]);
  const {rows:[cmp]}=await db.query<{identical:boolean}>(`
   WITH RECURSIVE initial AS (
    SELECT companion_state s,fixture_storage_now() t,rpc_kq_game_clock_cutover() c FROM kq_living_beds WHERE user_id=$1
   ), stepped AS (
    SELECT 0 n,s FROM initial UNION ALL
    SELECT n+1,kq_bed_companion_project(stepped.s,kq_game_elapsed_deadline(t,(n+1)*14400,c))
    FROM stepped CROSS JOIN initial WHERE n<10
   )
   SELECT stepped.s=kq_bed_companion_project(initial.s,kq_game_elapsed_deadline(t,144000,c)) identical
   FROM stepped CROSS JOIN initial WHERE n=10`,[owner]);
  expect(cmp.identical).toBe(true);
  const {rows:[late]}=await db.query<{mass:number}>(`
   WITH b AS (SELECT companion_state s,fixture_storage_now() t,rpc_kq_game_clock_cutover() c FROM kq_living_beds WHERE user_id=$1)
   SELECT (kq_bed_companion_project(jsonb_set(s,'{plants,0,plantedAt}',to_jsonb(kq_game_elapsed_deadline(t,14300,c))),
      kq_game_elapsed_deadline(t,14400,c))#>>'{plants,0,biomass}')::int mass FROM b`,[owner]);
  expect(late.mass).toBe(36);
  // A stale event sample may not decompose litter when there is no native habitat.
  await tick(4);
  const stillUnknown=await refresh();
  expect(stillUnknown.companionLitter).toEqual({fresh:18,processed:0});
  expect(stillUnknown.companions?.[1].biomass).toBe(12);
  const cycleId=randomUUID();
  await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,'bac',$3,$4,fixture_storage_now(),92,fixture_storage_now())",
   [cycleId,owner,card,{warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code}]);
  await finish(cycleId);
  await db.query(`UPDATE kq_bed_habitat_history SET closed_at=fixture_storage_now(),rest_anchor_at=fixture_storage_now(),rest_anchor_slot=0,rest_slot=0,
   water_last=72,air_last=58,pockets='{"water":[72,72,72],"woodlice":[2,0,0]}',mycelium=ARRAY[4,0,0]::smallint[],worm_life='{}' WHERE user_id=$1`,[owner]);
  await tick(4);
  const processed=await refresh();
  expect(processed.companionLitter).toEqual({fresh:0,processed:18});
  expect(processed.companions?.[1].biomass).toBeGreaterThan(12);
  await tick(32);
  const dry=await refresh();
  expect(dry.companions?.[1].water).toBeLessThan(38);
  expect(dry.companions?.[1].biomass).toBeLessThan(100);
  expect(dry.nitrogen).toEqual(old.nitrogen);
  const gone=readBed(await call({action:"bed-companion-remove",zoneId:"bac",companionId:key,expectedRevision:dry.revision},undefined,owner));
  expect(gone.companions).toHaveLength(1);
  expect(gone.companionLitter?.fresh).toBe((dry.companionLitter?.fresh??0)+(dry.companions?.[0].biomass??0));
  expect((await db.query(`SELECT has_function_privilege('authenticated','public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)','execute') perf`)).rows).toEqual([{perf:false}]);
 }finally{await db.query("UPDATE fixture_storage_clock SET at_time=$1",[previousClock]);}
},60000);

it("Basilic : relève la présence à l’arrivée, conserve le reçu à la taille et protège le règlement CAS",async()=>{
 const saved=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
 try{
  const integrity=read("20261212075458_kq_incident_snapshot_integrity");
  await db.exec("CREATE OR REPLACE FUNCTION rpc_kq_incident_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS $$SELECT public.rpc_kq_game_clock_cutover()$$");
  await db.exec(integrity);
  await db.exec(read("20261215174000_kq_basil_arrival_evidence")
   .replaceAll("clock_timestamp()","public.fixture_storage_now()")
   .replaceAll("statement_timestamp()","public.fixture_storage_now()"));
  const [owner,outsider,card,basil]=Array.from({length:4},()=>randomUUID());
  const run="fac15d1d-6108-4fd8-afa5-212c2fd18103";
  const code="eco-basil-arrival";
  const setTime=async(t:string)=>db.query("UPDATE fixture_storage_clock SET at_time=$1",[t]);
  const anchor=(await db.query<{t:string}>("SELECT (clock_timestamp()-interval '10 minutes')::text t")).rows[0].t;
  await setTime(anchor);
  const moment=async(seconds:number)=>(await db.query<{t:string}>(
   "SELECT kq_game_elapsed_deadline($1,$2,rpc_kq_game_clock_cutover())::text t",[anchor,seconds])).rows[0].t;
  const due=await moment(4*14400),before=await moment(4*14400-10);
  // Use the ordinary server seed plan. The fixture has already switched to
  // accelerated time, so 12 real hours correspond to nine incident days.
  const planted=Date.parse(anchor);
  const cutover=Date.parse((await db.query<{t:string}>("SELECT rpc_kq_incident_clock_cutover()::text t")).rows[0].t);
  const initial=createKqIndoorIncidents(new Date(planted-12*3600_000).toISOString(),planted,cutover,14);
  const plan=initial.basilArrival!;
  expect(initial.day).toBe(10);
  expect(plan).toEqual({day:14,at:new Date(due).toISOString()});
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000),($2,200000)",[owner,outsider]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,{...layout,zones:[{...zones[0],buddieCode:code}]}]);
  const soil=(await call(fill,undefined,owner)).livingSoil!.beds.bac;
  const location={warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
   warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code};
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,'bac',$3,$4,$5,80,$5)`,[run,owner,card,{...location,incidentVersion:1,incidentSimulation:initial},anchor]);
  const testPlant={id:basil,species:"basil",position:0,container:"pot",stage:"growing",water:77,age:10,biomass:54,roots:46,cover:48,flowers:0,plantedAt:anchor};
  await db.query(`UPDATE kq_living_beds SET companion_state=$2 WHERE user_id=$1`,[owner,{plants:[testPlant],at:anchor,fresh:0,processed:0}]);
  const readEvidence=async(user:string)=>(await db.query<{payload:unknown[]}>("SELECT rpc_kq_basil_arrival_evidence($1) payload",[user])).rows[0].payload;
  const version=() => db.query<{updated_at:string}>("SELECT updated_at::text FROM kq_runs WHERE id=$1",[run]);
  const updatedAt=(await version()).rows[0].updated_at;
  const starter=createKqWarehouseStarter();
  const actualZone={...starter.zones[0],...zones[0]};
  const warehouseState=getKqWarehouseQuote({...starter,zones:[actualZone]}).nextState;
  const runState=startKqGame(442,{warehouse:getKqWarehouseRunSnapshot(warehouseState,0,"bac"),careInvestigations:true});
  const result=kqSettledIncidentRuns([{id:run,state:runState,updatedAt,plantedDay:10,simulation:{...initial,
    version:1,soilSchedule:true,extendedSchedule:true},basilEvidence:{day:14,eligible:true}}],14)[0].simulation;
  expect(result.basilArrival?.blocked).toBe(true);
  const settle=(simulation:object,version=updatedAt,session=db)=>session.query<{ok:boolean}>("SELECT rpc_kq_settle_incidents($1,$2) ok",
   [owner,JSON.stringify([{id:run,updatedAt:version,simulation}])]);
  await setTime(before);
  expect(await readEvidence(owner)).toEqual([]);
  expect((await settle(result)).rows[0].ok).toBe(false);
  await setTime(due);
  // A real command at the boundary can remove the plant without erasing
  // the evidence from the habitat before the command.
  await call({action:"bed-companion-remove",zoneId:"bac",companionId:basil,
   expectedRevision:(await call(undefined,null,owner)).livingSoil!.beds.bac.revision},undefined,owner);
  const evidence=[{runId:run,day:14,eligible:true}];
  expect(await readEvidence(owner)).toEqual(evidence);
  expect(await readEvidence(outsider)).toEqual([]);
  await expect(settle({...result,basilArrival:{...plan,day:15,blocked:true}})).rejects.toThrow("kq_incident_invalid_simulation");
  if(native){
   const aborted=concurrent();
   await aborted.query("BEGIN");
   try{expect((await settle(result,updatedAt,aborted)).rows[0].ok).toBe(true);}
   finally{await aborted.query("ROLLBACK");}
   expect((await db.query("SELECT updated_at::text AS updated_at FROM kq_runs WHERE id=$1",[run])).rows[0]).toEqual({updated_at:updatedAt});
   expect((await call(undefined,null,owner)).livingSoil!.beds.bac.timeline?.events.some(e=>e.kind==="basil-arrival-blocked")??false).toBe(false);
   const rival=concurrent(), inspector=concurrent();
   const pid=(session:PGlite)=>session.query<{pid:number}>("SELECT pg_backend_pid() AS pid");
   const [first,second]=await Promise.all([pid(db),pid(rival)]);
   expect(first.rows[0].pid).not.toBe(second.rows[0].pid);
   await db.query("BEGIN");
   let race: ReturnType<typeof settle> | undefined;
   try{
    expect((await settle(result)).rows[0].ok).toBe(true);
    race=settle(result,updatedAt,rival);
    const blockers=async()=>(await inspector.query<{waiting:boolean}>(
     "SELECT $1::integer=ANY(pg_blocking_pids($2::integer)) AS waiting",[first.rows[0].pid,second.rows[0].pid])).rows[0].waiting;
    await expect.poll(blockers,{timeout:3000}).toBe(true);
    await db.query("COMMIT");
   }finally{await db.query("ROLLBACK");}
   expect((await race!).rows[0].ok).toBe(false);
  }else expect((await settle(result)).rows[0].ok).toBe(true);
  expect((await settle(result)).rows[0].ok).toBe(false);
  expect(await readEvidence(owner)).toEqual(evidence);
  expect((await db.query("SELECT COUNT(*)::int n FROM kq_basil_arrival_evidence WHERE run_id=$1",[run])).rows[0]).toEqual({n:1});
  const game=(await call(undefined,null,owner)).livingSoil!.beds.bac;
  const history=game.timeline?.events.filter(e=>e.kind==="basil-arrival-blocked");
  expect(history).toHaveLength(1);
  expect(history?.[0].water).toBeUndefined();
  expect((await db.query("SELECT (state#>>'{incidentSimulation,basilArrival,blocked}')::bool blocked FROM kq_runs WHERE id=$1",[run])).rows[0]).toEqual({blocked:true});
  expect(soil.companions).toBeUndefined();
  // Same real run creation and due time, but no basil before exposure.
  const ownerB=randomUUID(),runB=randomUUID();
  await setTime(anchor);
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[ownerB]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[ownerB,{...layout,zones:[{...zones[0],buddieCode:code}]}]);
  await call(fill,undefined,ownerB);
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,'bac',$3,$4,$5,80,$5)`,[runB,ownerB,card,{...location,incidentVersion:1,incidentSimulation:initial},anchor]);
  await setTime(due);
  expect(await readEvidence(ownerB)).toEqual([{runId:runB,day:14,eligible:false}]);
  const nothing=await call(undefined,null,ownerB);
  await call({action:"bed-companion-plant",zoneId:"bac",species:"basil",container:"pot",position:0,
   expectedRevision:nothing.livingSoil!.beds.bac.revision,expectedPriceCents:800},undefined,ownerB);
  expect(await readEvidence(ownerB)).toEqual([{runId:runB,day:14,eligible:false}]);
 }catch(error){await db.exec("ROLLBACK");throw error;}
 finally{await db.query("UPDATE fixture_storage_clock SET at_time=$1",[saved]);}
},60000);

it("Olla du bac : pas d’eau créée à la pose, débit progressif et reçu unique",async()=>{
 const saved=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
 try{
  // Compare before/after at a fractional reserve, on the real medium RPC.
  await db.exec(`DO $$DECLARE f text:=pg_get_functiondef('public.kq_medium_before_pots(uuid,uuid,jsonb)'::regprocedure);
   BEGIN EXECUTE replace(f,'clock_timestamp()','public.fixture_storage_now()'); END $$;`);
  const at=(await db.query<{t:string}>("SELECT clock_timestamp()::text t")).rows[0].t;
  const card=randomUUID(),code="eco-olla-water";
  await db.query("UPDATE fixture_storage_clock SET at_time=$1",[at]);
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
  const setup=async(container?:"bed"|"pot")=>{
   const owner=randomUUID(),run=randomUUID(),key=randomUUID();
   await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
   await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,
    {...layout,zones:[{...zones[0],buddieCode:code},zones[1]]}]);
   let soil=(await call(fill,undefined,owner)).livingSoil!.beds.bac;
   if(container){
    soil=(await call({action:"bed-companion-plant",zoneId:"bac",species:"thyme",container,position:0,
     expectedRevision:soil.revision,expectedPriceCents:container==="pot"?1000:700},undefined,owner)).livingSoil!.beds.bac;
    expect(soil).toBeDefined();
   }
   await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,'bac',$3,$4,$5,48.4,$5)`,[run,owner,card,{warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
     warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code},at]);
   await call({action:"buy-olla",model:"terr-bottle-1",expectedCents:1890},undefined,owner);
   const fillOlla=(session=db)=>call({action:"fill-olla",model:"terr-bottle-1",zoneId:"bac"},key,owner,session);
   const readRun=(when:string)=>db.query<{level:string;exact:string;dry:string;capacity:number|null}>(
    `SELECT warehouse_water_percent::text level,kq_bed_habitat_water(r,$2)::text exact,
     kq_bed_habitat_water(jsonb_populate_record(r,'{"warehouse_olla_start":null,"warehouse_olla_end":null,
      "warehouse_olla_ml":null,"warehouse_olla_area":null}'),$2)::text dry,
     warehouse_olla_ml capacity FROM kq_runs r WHERE id=$1`,[run,when]).then(out=>out.rows[0]);
   return {owner,key,fillOlla,readRun};
  };
  const legacy=await setup();
  const prior=await legacy.readRun(at);
  expect(Number(prior.exact)).toBeCloseTo(48.4,8);
  await legacy.fillOlla();
  expect(Number((await legacy.readRun(at)).exact)).toBe(48); // before the fix, water vanished at placement
  await db.exec(read("20261215180500_kq_bed_olla_water_anchor"));

  const outputs=[];
  for(const container of [undefined,"bed","pot"] as const){
   const test=await setup(container);
   const before=await test.readRun(at);
   expect(Number(before.exact)).toBeCloseTo(48.4,8);
   if(native)await Promise.all([test.fillOlla(),test.fillOlla(concurrent())]);
   else{await test.fillOlla();await test.fillOlla();}
   const after=await test.readRun(at);
   expect(Number(after.level)).toBeCloseTo(48.4,8);
   expect(Number(after.exact)).toBeCloseTo(Number(before.exact),8);
   expect(after.capacity).toBe(1000);
   expect((await db.query("SELECT count(*)::int n FROM kq_medium_receipts WHERE user_id=$1 AND request_key=$2",
    [test.owner,test.key])).rows).toEqual([{n:1}]);
   const later=(await db.query<{t:string}>("SELECT ($1::timestamptz+interval '1 second')::text t",[at])).rows[0].t;
   const projected=await test.readRun(later);
   expect(Number(projected.exact)).toBeGreaterThan(Number(projected.dry));
   expect(projected.level).toBe(after.level);
   // Direct snapshot projection (no wall clock or ordering side effects).
   const readout=await db.query<{exact:string}>(`SELECT
    kq_bed_habitat_summary(b,$2)->>'waterExact' exact FROM kq_living_beds b WHERE user_id=$1 AND zone_id='bac'`,[test.owner,later]);
   expect(Number(readout.rows[0].exact)).toBeCloseTo(Number(projected.exact),8);
   expect((await db.query("SELECT water FROM kq_warehouse_care_needs($1,$2) WHERE zone_id='bac'",[test.owner,later])).rows)
    .toEqual([{water:Math.round(Number(projected.exact))}]);
   outputs.push(Number(projected.exact));
  }
  // Existing behavior: same-bed placement does not deduct root demand yet.
  // Never claim that these equal curves demonstrate actual resource sharing.
  expect(new Set(outputs).size).toBe(1);
 }catch(error){await db.exec("ROLLBACK");throw error;}
 finally{await db.query("UPDATE fixture_storage_clock SET at_time=$1",[saved]);}
},60000);

it("Eau partagée : une compagne en bac puise dans la même mesure ; le pot reste indépendant",async()=>{
 const saved=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
 try{
  await db.exec(read("20261215191500_kq_bed_companion_water_share"));
  const at=(await db.query<{t:string}>("SELECT clock_timestamp()::text t")).rows[0].t;
  const setTime=async(t:string)=>db.query("UPDATE fixture_storage_clock SET at_time=$1",[t]);
  const moment=async(day:number)=>(await db.query<{t:string}>(
   "SELECT kq_game_elapsed_deadline($1,$2::numeric*14400,rpc_kq_game_clock_cutover())::text t",[at,day])).rows[0].t;
  const planted=await moment(1),next=await moment(2),later=await moment(3);
  const card=randomUUID(),code="eco-shared-reserve";
  await setTime(at);
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
  const setup=async()=>{
   const owner=randomUUID(),run=randomUUID();
   await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
   await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,
    {...layout,zones:[{...zones[0],buddieCode:code},zones[1]]}]);
   await call(fill,undefined,owner);
   await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,'bac',$3,$4,$5,78.4,$5)`,[run,owner,card,{warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
     warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code},at]);
   return {owner,run};
  };
  const bare=await setup(),shared=await setup(),pot=await setup(),removed=await setup();
  const provision=async(who:typeof bare,container:"bed"|"pot",companionId:string)=>{
   const revision=(await call(undefined,null,who.owner)).livingSoil!.beds.bac.revision;
   const command={action:"bed-companion-plant",zoneId:"bac",species:"thyme",container,position:0,
    expectedRevision:revision,expectedPriceCents:container==="pot"?1000:700};
   if(native&&who===shared)await Promise.all([db,concurrent()].map(session=>call(command,companionId,who.owner,session)));
   else await call(command,companionId,who.owner);
  };
  const exact=async(who:typeof bare,t:string)=>Number((await db.query<{n:string}>(
   "SELECT kq_bed_habitat_water(r,$2)::text n FROM kq_runs r WHERE id=$1",[who.run,t])).rows[0].n);
  const measure=async(who:typeof bare,t:string)=>Number((await db.query<{n:string}>(
   "SELECT kq_bed_habitat_summary(b,$2)->>'waterExact' n FROM kq_living_beds b WHERE user_id=$1 AND zone_id='bac'",[who.owner,t])).rows[0].n);
  const stored=async(who:typeof bare)=>(await db.query(
   "SELECT warehouse_water_percent::text w,warehouse_water_at::text anchor FROM kq_runs WHERE id=$1",[who.run])).rows[0];
  const id=randomUUID(),removedId=randomUUID();
  await setTime(planted);
  const starting=await stored(shared);
  await provision(shared,"bed",id);
  await provision(pot,"pot",randomUUID());
  await provision(removed,"bed",removedId);
  expect(await exact(shared,at)).toBeCloseTo(await exact(bare,at),8);
  expect(await exact(shared,planted)).toBeCloseTo(await exact(bare,planted),8);
  expect(await stored(shared)).toEqual(starting);
  const atNext=await exact(shared,next);
  expect(await exact(bare,next)-atNext).toBeCloseTo(1,8);
  expect(await exact(pot,next)).toBeCloseTo(await exact(bare,next),8);
  expect(await measure(shared,next)).toBeCloseTo(atNext,8);
  expect((await db.query("SELECT water FROM kq_warehouse_care_needs($1,$2) WHERE zone_id='bac'",[shared.owner,next])).rows)
   .toEqual([{water:Math.round(atNext)}]);
  expect((await db.query("SELECT count(*)::int n FROM kq_bed_root_water_windows WHERE user_id=$1 AND plant_id=$2",[shared.owner,id])).rows)
   .toEqual([{n:1}]);
  expect((await db.query("SELECT count(*)::int n FROM kq_bed_root_water_windows WHERE user_id=$1",[pot.owner])).rows).toEqual([{n:0}]);
  expect((await db.query("SELECT has_table_privilege('authenticated','public.kq_bed_root_water_windows','select') allowed")).rows)
   .toEqual([{allowed:false}]);

  await setTime(next);
  await call({action:"bed-companion-remove",zoneId:"bac",expectedRevision:(await call(undefined,null,removed.owner)).livingSoil!.beds.bac.revision,
   companionId:removedId},undefined,removed.owner);
  expect(await exact(bare,later)-await exact(removed,later)).toBeCloseTo(1,8);
  expect(await exact(bare,later)-await exact(shared,later)).toBeCloseTo(2,8);
  expect(await stored(shared)).toEqual(starting); // reads and placement didn't rebase the water clock
  expect(await measure(shared,later)).toBeCloseTo(await exact(shared,later),8);

  // The actual watering routine anchors once; yesterday's root draw no
  // longer applies. Compare a later read with and without intermediate reads.
  for(const who of [bare,shared,pot]){
   const w=Math.round(await exact(who,next));
   await db.query("SELECT kq_warehouse_care_apply_water($1,$2,$3,80,1,1)",[who.run,next,w]);
   expect(await exact(who,next)).toBeCloseTo(80,8);
  }
  expect(await measure(shared,next)).toBeCloseTo(80,8);
  expect(await exact(bare,later)-await measure(shared,later)).toBeCloseTo(1,8);
  expect(await exact(pot,later)).toBeCloseTo(await exact(bare,later),8);
  expect(await measure(shared,later)).toBeCloseTo(await measure(shared,later),8);
  expect((await db.query<{n:string}>("SELECT kq_bed_root_water_demand($1,'bac',$2,$3)::text n",
   [shared.owner,planted,await moment(24)])).rows.map(r=>Number(r.n))).toEqual([12]);
  expect(await exact(shared,await moment(30))).toBeGreaterThanOrEqual(28);
  const low=await db.query<{n:string}>(`SELECT
   kq_bed_water_with_companions(r,28.4,$2,1,$3)::text n FROM kq_runs r WHERE id=$1`,
   [shared.run,next,await moment(2.1)]);
  expect(Number(low.rows[0].n)).toBe(28);

  // The actual stage trigger must re-anchor the post-draw curve, not restore
  // the demand consumed during the preceding stage. Only its clock is mocked.
  await db.exec(`DO $$DECLARE f text:=pg_get_functiondef('public.kq_warehouse_water_before_stage()'::regprocedure);
   BEGIN EXECUTE replace(f,'clock_timestamp()','public.fixture_storage_now()'); END $$;`);
  await setTime(later);
  for(const who of [bare,shared,pot]){
   const atBoundary=await exact(who,later);
   await db.query("UPDATE kq_runs SET state=jsonb_set(state,'{stageIndex}','2') WHERE id=$1",[who.run]);
   expect(await exact(who,later)).toBeCloseTo(atBoundary,8);
  }
  expect(await exact(bare,await moment(4))-await exact(shared,await moment(4))).toBeCloseTo(2,8);
  const history=async(who:typeof bare)=>db.query<{n:number}>(`SELECT count(*)::int n
   FROM kq_bed_timeline t,jsonb_array_elements(t.events) e WHERE t.user_id=$1 AND e->>'kind'='water'`,[who.owner]).then(r=>r.rows[0].n);
  expect(await history(shared)).toBe(1);

  // Resume from the same rested natural samples without mutating the bed.
  // Stored integer rest slots use a cumulative difference for fractional demand.
  await setTime(later);
  for(const who of [bare,shared,pot]){
   await finish(who.run);
   await db.query(`UPDATE kq_bed_habitat_history SET closed_at=$2,rest_anchor_at=$2,rest_anchor_slot=0,rest_slot=0,
    water_last=55,air_last=58,pockets='{"water":[55,55,55]}',mycelium=ARRAY[0,0,0]::smallint[],worm_life='{}'
    WHERE user_id=$1 AND zone_id='bac'`,[who.owner,later]);
  }
  const rest1=await moment(4.5),rest3=await moment(7.5);
  const rest=async(who:typeof bare)=>db.query<{fold:number;step:number}>(`SELECT
   (kq_bed_rest_project(h,b,$3)).water_last fold,
   (kq_bed_rest_project(kq_bed_rest_project(h,b,$2),b,$3)).water_last step
   FROM kq_living_beds b JOIN kq_bed_habitat_history h USING(user_id,zone_id)
   WHERE b.user_id=$1 AND b.zone_id='bac'`,[who.owner,rest1,rest3]).then(r=>r.rows[0]);
  const [without,withRoots,separate]=await Promise.all([rest(bare),rest(shared),rest(pot)]);
  expect(withRoots.fold).toBe(withRoots.step);
  expect(without.fold-withRoots.fold).toBe(4);
  expect(separate).toEqual(without);

  // Run the unmodified migration against the real textual definition, then
  // re-inject the test clock in the rewritten checkpoint trigger.
  const checkpointClock=async(from:string,to:string)=>db.exec(`DO $$
   DECLARE f text:=pg_get_functiondef('public.kq_bed_companion_checkpoint()'::regprocedure);
   BEGIN EXECUTE replace(f,'${from}','${to}'); END $$;`);
  await checkpointClock("public.fixture_storage_now()","clock_timestamp()");
  await db.exec(read("20261215194000_kq_bed_companion_root_lifecycle"));
  await checkpointClock("clock_timestamp()","public.fixture_storage_now()");
  const demand=async(who:typeof bare,from:string,to:string)=>Number((await db.query<{n:string}>(
   "SELECT kq_bed_root_water_demand($1,'bac',$2,$3)::text n",[who.owner,from,to])).rows[0].n);
  expect(await demand(shared,planted,await moment(220))).toBeCloseTo(12,8); // v1 never extended
  await setTime(at);
  const lifecycle=await setup(),drought=await setup(),newPot=await setup(),planned=await setup();
  const lifecycleId=randomUUID(),droughtId=randomUUID();
  await setTime(planted);
  await provision(lifecycle,"bed",lifecycleId);
  await provision(drought,"bed",droughtId);
  await provision(newPot,"pot",randomUUID());
  await provision(planned,"bed",randomUUID());
  expect(await demand(newPot,planted,await moment(220))).toBe(0);
  expect(await demand(lifecycle,planted,await moment(13))).toBeCloseTo(12,8);
  expect(await demand(lifecycle,await moment(12.5),await moment(13.5))).toBeCloseTo(0.75,8);
  expect(await demand(lifecycle,await moment(13),await moment(14))).toBeCloseTo(0.5,8);
  expect(await demand(lifecycle,await moment(109),await moment(110))).toBeCloseTo(0.5,8);
  expect(await demand(lifecycle,await moment(110),await moment(220))).toBe(0);
  expect(await demand(lifecycle,planted,await moment(220))).toBeCloseTo(60.5,8);
  // Drought fixture: the previous day left a living plant with one point of
  // biomass, on an observed dry layer. A confirmed refill sees the death first.
  const day15=await moment(15),day16=await moment(16);
  await setTime(day15);
  await db.query(`UPDATE kq_living_beds SET companion_state=companion_state||jsonb_build_object(
   'at',$2::timestamptz,'plants',jsonb_build_array((companion_state#>'{plants,0}')||
   '{"age":14,"biomass":1,"stage":"seedling"}'::jsonb)) WHERE user_id=$1`,[drought.owner,day15]);
  await db.query("UPDATE kq_bed_habitat_history SET water_last=28,pockets=jsonb_set(pockets,'{water}','[28,28,28]') WHERE user_id=$1",
   [drought.owner]);
  expect(await demand(drought,day16,await moment(20))).toBeCloseTo(2,8);
  await setTime(day16);
  await db.query("SELECT kq_warehouse_care_apply_water($1,$2,$3,80,1,1)",[drought.run,day16,Math.round(await exact(drought,day16))]);
  const dead=(await db.query<{stage:string}>("SELECT companion_state#>>'{plants,0,stage}' stage FROM kq_living_beds WHERE user_id=$1",[drought.owner])).rows[0];
  expect(dead.stage).toBe("senescent");
  expect(await exact(drought,day16)).toBeCloseTo(80,8);
  expect(await demand(drought,day16,await moment(20))).toBe(0);
  expect(await demand(drought,day15,day16)).toBeCloseTo(0.5,8);

  await db.query(`UPDATE kq_living_beds SET companion_state=companion_state||jsonb_build_object(
   'at',$2::timestamptz,'plants',jsonb_build_array((companion_state#>'{plants,0}')||
   '{"age":15,"biomass":65,"stage":"growing"}'::jsonb)) WHERE user_id=$1`,[lifecycle.owner,day16]);
  const pruneId=randomUUID();
  const prune={action:"bed-companion-prune",zoneId:"bac",companionId:lifecycleId,
   expectedRevision:(await call(undefined,null,lifecycle.owner)).livingSoil!.beds.bac.revision};
  const trim=await call(prune,pruneId,lifecycle.owner);
  const replay=await call(prune,pruneId,lifecycle.owner);
  expect(replay.livingSoil!.beds.bac.companionLitter!.fresh).toBe(trim.livingSoil!.beds.bac.companionLitter!.fresh);
  expect(await demand(lifecycle,day16,await moment(17))).toBeCloseTo(0.5,8); // the plant and its roots remain
  await call({action:"bed-companion-remove",zoneId:"bac",companionId:lifecycleId,
   expectedRevision:replay.livingSoil!.beds.bac.revision},undefined,lifecycle.owner);
  expect(await demand(lifecycle,day15,day16)).toBeCloseTo(0.5,8);
  expect(await demand(lifecycle,day16,await moment(17))).toBe(0);

  // The actual planner queues visits and the real settle runner executes them,
  // using the same continuous curve. No page-open or direct watering call.
  const workday=read("20261205001800_kq_clock_workday").match(/CREATE OR REPLACE FUNCTION public\.kq_player_work_day\([\s\S]*?\$\$;/)?.[0];
  if(!workday)throw new Error("Missing authoritative workday");
  await db.exec(workday);
  await db.exec(read("20261215102500_kq_manual_water_schedule"));
  await db.exec(read("20261215200000_kq_bed_water_profiles"));
  const order=randomUUID();
  await db.query("SELECT kq_manual_water_plan($1,$2,$3,$4,$5)",[planned.owner,layout,
   {action:"schedule-water",zoneId:"bac",count:2,actorId:"player",intervalDays:3},order,day16]);
  const settledAt=await moment(22.8);
  await setTime(settledAt);
  const settle=()=>db.query("SELECT kq_warehouse_care_settle($1,$2,$3,true)",[planned.owner,layout,settledAt]);
  const visitState=()=>db.query<{s:string;reason:string;at:string}>(`SELECT care_status s,reason,care_resolved_at::text at
   FROM kq_warehouse_cleaning_work WHERE user_id=$1 AND order_id=$2 ORDER BY care_planned_at`,[planned.owner,order]).then(r=>r.rows);
  const used=()=>db.query<{n:string}>(`SELECT coalesce(sum((d->>'usedHours')::numeric),0)::text n
   FROM kq_staff_accounts a,jsonb_each(a.state->'playerWorkDays') p(k,d) WHERE a.user_id=$1`,[planned.owner]).then(r=>Number(r.rows[0].n));
  const baselineHours=await used();
  await settle();
  const paid=await visitState(),watered=await stored(planned);
  expect(paid.map(p=>p.s),JSON.stringify(paid)).toEqual(["completed","completed"]);
  expect(await history(planned)).toBe(1); // timeline groups consecutive waterings
  const waterEvents=()=>db.query(`SELECT e->>'count' n FROM kq_bed_timeline t,jsonb_array_elements(t.events) e
   WHERE t.user_id=$1 AND e->>'kind'='water'`,[planned.owner]).then(r=>r.rows);
  expect(await waterEvents()).toEqual([{n:"2"}]);
  expect(await used()-baselineHours).toBe(1);
  const passage=()=>db.query<{pair:{before:number[];after:number[]}}>(`SELECT e->'waterLayers' pair
   FROM kq_bed_timeline t,jsonb_array_elements(t.events) e WHERE t.user_id=$1 AND e->>'kind'='water'`,
   [planned.owner]).then(r=>r.rows[0]?.pair);
  const savedPair=await passage();
  expect(savedPair?.before).toHaveLength(3);
  expect(savedPair?.after).toHaveLength(3);
  expect(savedPair?.before).not.toEqual(savedPair?.after);
  await settle();
  expect(await passage()).toEqual(savedPair);
  const delayed=await db.query<{x:Array<Record<string,unknown>>}>(`SELECT kq_bed_log_push(
   $1::jsonb,$2::jsonb) x`,[[{kind:"water",detail:"crop",at:settledAt,waterLayers:savedPair}],
   {kind:"water",detail:"crop",at:day16,waterLayers:savedPair}]);
  expect(delayed.rows[0].x.map(x=>x.waterLayers)).toEqual([undefined,savedPair]);
  expect(await stored(planned)).toEqual(watered);
  expect(await visitState()).toEqual(paid);
  expect(await waterEvents()).toEqual([{n:"2"}]);
  expect(await used()-baselineHours).toBe(1);

  const restingBefore=(await call(undefined,null,shared.owner)).livingSoil!.beds.bac;
  const restingKey=randomUUID(),restingOrder={action:"bed-water-rest",zoneId:"bac",expectedMinutes:30,
   expectedRevision:restingBefore.revision};
  const wateredRest=(await call(restingOrder,restingKey,shared.owner)).livingSoil!.beds.bac;
  const restWater=wateredRest.timeline?.events.filter(x=>x.kind==="water"&&x.detail==="rest");
  expect(restWater).toHaveLength(1);
  expect(restWater?.[0].waterLayers?.before).toEqual(restingBefore.colonies?.habitat?.pockets?.water);
  expect(restWater?.[0].waterLayers?.after).toEqual(wateredRest.colonies?.habitat?.pockets?.water);
  expect(restWater?.[0].waterLayers?.before).not.toEqual(restWater?.[0].waterLayers?.after);
  expect((await call(restingOrder,restingKey,shared.owner)).livingSoil!.beds.bac.timeline).toEqual(wateredRest.timeline);
 }catch(error){await db.exec("ROLLBACK");throw error;}
 finally{await db.query("UPDATE fixture_storage_clock SET at_time=$1",[saved]);}
},60000);


it("Azote des compagnes : verse une seule fois la matière réellement transformée",async()=>{
 const saved=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
 try{
  await db.exec(read("20261215201000_kq_bed_companion_litter_nitrogen"));
  const owner=randomUUID(),older=randomUUID(),key=randomUUID(),code="eco-litter-nitrogen";
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000),($2,200000)",[owner,older]);
  for(const id of [owner,older]){
   await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,{...layout,zones:[{...zones[0],buddieCode:code},zones[1]]}]);
   await call(fill,undefined,id);
  }
  const state=(await call(undefined,null,owner)).livingSoil!.beds.bac;
  await call({action:"bed-companion-plant",zoneId:"bac",species:"thyme",container:"bed",position:0,
   expectedPriceCents:700,expectedRevision:state.revision},key,owner);
  const started=(await call(undefined,null,owner)).livingSoil!.beds.bac;
  const card=randomUUID(),run=randomUUID();
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,'bac',$3,$4,fixture_storage_now(),92,fixture_storage_now())`,
   [run,owner,card,{warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
    warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code}]);
  await finish(run);
  await db.query(`UPDATE kq_living_beds SET companion_state=companion_state||'{"fresh":18}'::jsonb WHERE user_id=$1`,[owner]);
  await db.query(`UPDATE kq_bed_habitat_history SET closed_at=fixture_storage_now(),rest_anchor_at=fixture_storage_now(),
   rest_anchor_slot=0,rest_slot=0,water_last=72,air_last=58,pockets='{"water":[72,72,72]}',
   mycelium=ARRAY[4,0,0]::smallint[],worm_life='{}' WHERE user_id=$1`,[owner]);
  const check=async(id:string)=>(await call(undefined,null,id)).livingSoil!.beds.bac;
  await db.query("UPDATE fixture_storage_clock SET at_time=kq_game_elapsed_deadline(at_time,6*14400,rpc_kq_game_clock_cutover())");
  const projection=await check(owner);
  expect(projection.companionLitter).toEqual({fresh:0,processed:18,nitrogenCredited:0});
  expect(projection.nitrogen?.released).toBe(started.nitrogen?.released);
  const command={action:"bed-water-rest",zoneId:"bac",expectedMinutes:30,expectedRevision:projection.revision};
  const actionId=randomUUID();
  const after=(await call(command,actionId,owner)).livingSoil!.beds.bac;
  expect(after.companionLitter).toEqual({fresh:0,processed:18,nitrogenCredited:1});
  expect(after.nitrogen?.released).toBe((started.nitrogen?.released??0)+1);
  expect(after.nitrogen?.available).toBe((started.nitrogen?.available??0)+1);
  expect((await call(command,actionId,owner)).livingSoil!.beds.bac.nitrogen).toEqual(after.nitrogen);
  expect((await db.query("SELECT remainder n FROM kq_bed_companion_nitrogen WHERE user_id=$1 AND zone_id='bac'",[owner])).rows).toEqual([{n:6}]);

  await db.query(`UPDATE kq_living_beds SET companion_state=jsonb_build_object('at',fixture_storage_now(),
   'fresh',0,'processed',120,'plants','[]'::jsonb) WHERE user_id=$1`,[older]);
  expect((await check(older)).companionLitter?.nitrogenCredited).toBe(0);
  expect((await check(older)).nitrogen?.released).toBe(0);
 }catch(error){await db.exec("ROLLBACK");throw error;}
 finally{await db.query("UPDATE fixture_storage_clock SET at_time=$1",[saved]);}
},60000);


it("Racines locales : même eau totale, couche différente, et aucune réserve prise par un pot",async()=>{
 const saved=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
 try{
  await db.exec(read("20261215203500_kq_bed_local_root_water").replaceAll("statement_timestamp()","public.fixture_storage_now()"));
  const at=(await db.query<{t:string}>("SELECT clock_timestamp()::text t")).rows[0].t;
  const time=async(day:number)=>(await db.query<{t:string}>(
   "SELECT kq_game_elapsed_deadline($1,$2::numeric*14400,rpc_kq_game_clock_cutover())::text t",[at,day])).rows[0].t;
  const setTime=(t:string)=>db.query("UPDATE fixture_storage_clock SET at_time=$1",[t]);
  await setTime(at);
  const card=randomUUID(),code="root-profile-witness";
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
  const setup=async(species:"basil"|"marigold",container:"bed"|"pot")=>{
   const user=randomUUID(),id=randomUUID(),run=randomUUID();
   await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[user]);
   await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[user,
    {...layout,zones:[{...zones[0],buddieCode:code},zones[1]]}]);
   await call(fill,undefined,user);
   await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,'bac',$3,$4,$5,90,$5)`,[run,user,card,{warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
     warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code},at]);
   const revision=(await call(undefined,null,user)).livingSoil!.beds.bac.revision;
   const cmd={action:"bed-companion-plant",zoneId:"bac",species,position:0,container,expectedRevision:revision,
    expectedPriceCents:(species==="basil"?500:800)+(container==="pot"?300:0)};
   await call(cmd,id,user);
   return {id,user,run,cmd};
  };
  const shared=await setup("basil","bed"),pot=await setup("marigold","pot");
  const persisted=()=>db.query<{phase:number;root_layer:number}>(`SELECT phase,root_layer FROM kq_bed_root_water_windows
    WHERE user_id=$1 AND plant_id=$2 ORDER BY phase`,[shared.user,shared.id]).then(r=>r.rows);
  expect(await persisted()).toEqual([{phase:1,root_layer:0},{phase:2,root_layer:1}]);
  expect((await db.query("SELECT count(*)::int n FROM kq_bed_root_water_windows WHERE user_id=$1",[pot.user])).rows).toEqual([{n:0}]);
  await call(shared.cmd,shared.id,shared.user);
  expect(await persisted()).toHaveLength(2);
  const moisture=async(t:string)=>db.query<{p:{water:number[]}}>(`SELECT kq_bed_root_redistribute($1,'bac',
   '{"water":[60,60,60]}',55,$2) p`,[shared.user,t]).then(r=>r.rows[0].p.water);
  expect(await moisture(await time(4))).toEqual([51,60,60]);
  expect(await moisture(await time(15))).toEqual([60,55,60]);
  const day15=await time(15);
  // Same run, same event time, same scalar water. Only the depth assigned
  // to the established segment changes in the synthetic comparison.
  const real=async()=>db.query<{p:number[];w:number}>(`SELECT
   kq_bed_habitat_summary(b,$2)#>'{pockets,water}' p,
   (kq_bed_habitat_summary(b,$2)->>'waterExact')::numeric::float w
   FROM kq_living_beds b WHERE user_id=$1`,[shared.user,day15]).then(r=>r.rows[0]);
  const day13=await time(13);
  await setTime(day13);
  await db.query("SELECT kq_warehouse_care_apply_water($1,$2,28,80,1,1)",[shared.run,day13]);
  await setTime(day15);
  const local=await real();
  await db.query("UPDATE kq_bed_root_water_windows SET root_layer=0 WHERE user_id=$1 AND phase=2",[shared.user]);
  const shallow=await real();
  await db.query("UPDATE kq_bed_root_water_windows SET root_layer=1 WHERE user_id=$1 AND phase=2",[shared.user]);
  expect(local.w).toBe(shallow.w);
  expect(local.p.reduce((s,n)=>s+n)).toBe(shallow.p.reduce((s,n)=>s+n));
  expect(local.p).not.toEqual(shallow.p);
  expect(local.p[1]).toBeLessThan(shallow.p[1]);
  const first=(await call(undefined,null,shared.user)).livingSoil!.beds.bac;
  const resumed=(await call(undefined,null,shared.user)).livingSoil!.beds.bac;
  expect(first.companions).toEqual(resumed.companions);
  expect(first.companions?.[0]).toMatchObject({rootLayer:1,water:local.p[1]});
  expect((await call(undefined,null,pot.user)).livingSoil!.beds.bac.companions?.[0].rootLayer).toBeUndefined();
  const day16=await time(16);
  await db.query("SELECT kq_warehouse_care_apply_water($1,$2,$3,80,1,1)",[shared.run,day15,Math.round(local.w)]);
  const exemplar={id:shared.id,species:"basil",position:0,container:"bed",stage:"growing",localRoots:true,
   roots:60,water:60,age:15,biomass:60,cover:54,flowers:0,plantedAt:at};
  const growth=async(other:"thyme"|"marigold")=>db.query<{mass:number}>(`SELECT
   (kq_bed_companion_project($2,$3,b)#>>'{plants,0,biomass}')::int mass
   FROM kq_living_beds b WHERE user_id=$1`,[shared.user,{at:day15,sharedWater:65,sharedAir:50,fresh:0,processed:0,
    plants:[exemplar,{...exemplar,id:pot.id,position:1,species:other}]},day16]).then(r=>r.rows[0].mass);
  expect(await growth("thyme")).toBe(66);
  expect(await growth("marigold")).toBe(64);
  await db.exec(read("20261215204500_kq_bed_companion_litter_food_chain"));
  const step=async(fresh:number,frag:number,done:number,fungi:number,fauna:number)=>
   (await db.query<{l:{fresh:number;fragments:number;processed:number}}>(
    "SELECT kq_bed_companion_litter_step($1,$2,$3,$4,$5) l",[fresh,frag,done,fungi,fauna])).rows[0].l;
  const absent=await step(12,0,0,0,0),withFauna=await step(12,0,0,0,2);
  expect(absent).toEqual({fresh:9,fragments:0,processed:3});
  expect(withFauna).toEqual({fresh:5,fragments:4,processed:3});
  expect(await step(withFauna.fresh,withFauna.fragments,withFauna.processed,0,0))
   .toEqual({fresh:2,fragments:0,processed:10});
  for(const sample of [absent,withFauna,await step(12,0,0,1,100)]){
   expect(sample.fresh+sample.fragments+sample.processed).toBe(12);
  }
  // Fragment stock enters the existing nitrogen account only after an
  // authoritative environmental write; a dry layer can't process any.
  const projected=async(water:number)=>db.query<{x:{fresh:number;fragments:number;processed:number}}>(
   "SELECT kq_bed_companion_project($1,$2) x",
   [{at:day15,litterVersion:2,fresh:9,fragments:3,processed:0,plants:[],sharedWater:water,sharedAir:50},day16]).then(r=>r.rows[0].x);
  expect(await projected(20)).toMatchObject({fresh:9,fragments:3,processed:0});
  expect(await projected(60)).toMatchObject({fresh:6,fragments:0,processed:6});
  const observed=await call(undefined,null,shared.user);
  expect(observed.livingSoil!.beds.bac.companionLitter?.fragments).toBeUndefined(); // no retroactive stage rewrite
  // At less than one resting-habitat step, the settled native pocket is
  // authoritative. Change only a measured, living group in that pocket.
  await finish(shared.run);
  await db.query(`UPDATE kq_bed_habitat_history SET closed_at=$2,rest_anchor_at=$2,rest_slot=0,rest_anchor_slot=0,
   water_last=65,air_last=58,pockets='{"water":[65,65,65],"woodlice":[0,0,0]}',
   mycelium=ARRAY[0,0,0]::smallint[] WHERE user_id=$1 AND zone_id='bac'`,[shared.user,day15]);
  const observedFauna=async(n:number)=>{
   const animals=n?[{id:1,age:30,stage:"adult",layer:0,health:90,activity:"fragment"}]:[];
   await db.query(`UPDATE kq_bed_habitat_history SET pockets=jsonb_set(pockets,'{woodlice}',$2::jsonb),
    arthropod_life=$3 WHERE user_id=$1 AND zone_id='bac'`,
    [shared.user,[n,0,0],{woodlice:{animals,serial:1,births:0,deaths:0,cooldown:0}}]);
   return (await db.query<{x:{fresh:number;fragments:number;processed:number}}>(`SELECT
    kq_bed_companion_project($2,$3,b) x FROM kq_living_beds b WHERE user_id=$1`,
    [shared.user,{at:day15,litterVersion:2,fresh:12,fragments:0,processed:0,plants:[exemplar],sharedWater:65,sharedAir:50},day16])).rows[0].x;
  };
  const without=await observedFauna(0),withWoodlice=await observedFauna(1);
  expect(withWoodlice.fragments-without.fragments).toBe(2);
  expect(withWoodlice.processed).toBe(without.processed);
  expect(withWoodlice.fresh+withWoodlice.fragments+withWoodlice.processed).toBe(12);



 }catch(error){await db.exec("ROLLBACK");throw error;}
 finally{await db.query("UPDATE fixture_storage_clock SET at_time=$1",[saved]);}
},60000);

it("place et confirme dans le bac réel : position persistante, collision refusée et reçu unique",async()=>{
 const saved=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
 try{
  await db.exec(read("20261215214900_kq_bed_companion_placement"));
  await db.exec(read("20261215215000_kq_bed_fauna_placement").replaceAll("clock_timestamp()","public.fixture_storage_now()"));
  await db.exec(read("20261216163000_kq_bed_release_origin"));
  const at=(await db.query<{t:string}>("SELECT clock_timestamp()::text t")).rows[0].t;
  await db.query("UPDATE fixture_storage_clock SET at_time=$1",[at]);
  const owner=randomUUID(),card=randomUUID(),code="cutaway-place";
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,
   {...layout,zones:[{...zones[0],buddieCode:code},zones[1]]}]);
  const fillBed=await call(fill,undefined,owner);
  const plantedAt={x:355,layer:0};
  const plant={action:"bed-companion-plant",zoneId:"bac",species:"thyme",container:"bed",position:0,
   expectedPriceCents:700,expectedRevision:fillBed.livingSoil!.beds.bac.revision,placement:plantedAt};
  const key=randomUUID();
  const planted=await call(plant,key,owner);
  expect(planted.livingSoil!.beds.bac.companions?.[0].placement).toEqual(plantedAt);
  expect((await call(plant,key,owner)).cashCents).toEqual(planted.cashCents);
  await expect(call({...plant,placement:{x:405,layer:0}},key,owner)).rejects.toThrow("kq_medium_replay");
  await expect(call({...plant,expectedRevision:planted.livingSoil!.beds.bac.revision,position:1,placement:{x:405,layer:0}},
   undefined,owner)).rejects.toThrow("kq_bed_companion_slot");
  const covered=await call({action:"bed-mulch",zoneId:"bac",material:"leaves",origin:"buy",expectedCents:500,expectedMinutes:30,
   expectedRevision:planted.livingSoil!.beds.bac.revision},undefined,owner);
  const site={x:617,y:423,layer:1};
  const introduce={action:"bed-worms",zoneId:"bac",guild:"endogeic",expectedRevision:covered.livingSoil!.beds.bac.revision,
   expectedCents:750,placement:site};
  const wormsKey=randomUUID(),introduced=await call(introduce,wormsKey,owner);
  const replay=await call(introduce,wormsKey,owner);
  const release=introduced.livingSoil!.beds.bac.faunaPlacements!.endogeic!;
  expect(release).toMatchObject(site);
  expect(replay.livingSoil!.beds.bac.faunaPlacements!.endogeic).toEqual(release);
  expect(covered.cashCents-introduced.cashCents).toBe(750);
  expect(replay.cashCents).toBe(introduced.cashCents);
  await expect(call({...introduce,placement:{...site,x:735}},wormsKey,owner)).rejects.toThrow("kq_medium_replay");
  expect(parseKqMediumRequest({...introduce,requestKey:wormsKey})?.command).toEqual(introduce);
  expect(parseKqMediumRequest({...introduce,requestKey:wormsKey,placement:{x:617,y:423,layer:0}})).toBeNull();
  const run=randomUUID();
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,'bac',$3,$4,$5,80,$5)`,[run,owner,card,{warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
     warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code},at]);
  // The cutaway also introduces a new guild after sowing; no reset or second debit.
  const active=await call(undefined,null,owner);
  expect(active.zones.find(z=>z.id==="bac")?.running).toBe(true);
  expect(active.livingSoil).toMatchObject({activeFaunaPlacement:true});
  const oldSite=active.livingSoil!.beds.bac.faunaPlacements!.endogeic;
  // Project elapsed slots under the PREVIOUS state before either release.
  await db.query("UPDATE kq_bed_habitat_history SET since=$2::timestamptz-interval '4 hours' WHERE run_id=$1",[run,at]);
  const activeKey=randomUUID(), laterSite={x:815,y:250,layer:0};
  const activeAddition={action:"bed-worms",zoneId:"bac",guild:"epigeic",expectedRevision:active.livingSoil!.beds.bac.revision,
   expectedCents:750,placement:laterSite};
  const added=await call(activeAddition,activeKey,owner);
  expect(added.cashCents).toBe(active.cashCents-750);
  expect(added.livingSoil!.beds.bac.faunaPlacements?.epigeic).toMatchObject(laterSite);
  expect(added.livingSoil!.beds.bac.faunaPlacements?.endogeic).toEqual(oldSite);
  expect((await call(activeAddition,activeKey,owner)).cashCents).toBe(added.cashCents);
  expect((await db.query<{active_run:string}>("SELECT active_run::text FROM kq_living_beds WHERE user_id=$1 AND zone_id='bac'",[owner])).rows[0].active_run).toBe(run);
  const instant=added.livingSoil!.beds.bac.colonies?.habitat;
  expect(instant?.wormLife?.epigeic?.animals[0]).toMatchObject({age:16,release:laterSite});
  expect(instant?.gallerySegments?.some(g=>g.guild==="epigeic")??false).toBe(false);
  const fauna={action:"bed-fauna",zoneId:"bac",expectedCents:450,expectedRevision:added.livingSoil!.beds.bac.revision,
   placement:{x:815,y:125,layer:0}};
  const springKey=randomUUID(),spring=await call(fauna,springKey,owner);
  expect(spring.livingSoil!.beds.bac.faunaPlacements?.springtails).toMatchObject(fauna.placement);
  expect(spring.livingSoil!.beds.bac.colonies?.habitat?.arthropodLife?.springtails?.animals[0])
   .toMatchObject({age:8,release:fauna.placement,layer:0});
  expect(spring.cashCents).toBe(added.cashCents-450);
  expect((await call(fauna,springKey,owner)).cashCents).toBe(spring.cashCents);
  const wood={action:"bed-woodlice",zoneId:"bac",expectedRevision:spring.livingSoil!.beds.bac.revision,
   placement:{x:713,y:355,layer:1}};
  const woodKey=randomUUID(),woodResult=await call(wood,woodKey,owner);
  expect(woodResult.livingSoil!.beds.bac.faunaPlacements?.woodlice).toMatchObject(wood.placement);
  expect((await call(wood,woodKey,owner)).livingSoil!.beds.bac.revision).toBe(woodResult.livingSoil!.beds.bac.revision);
  const checkpoint=(await db.query<{slot:number;prior:boolean}>(`SELECT slot,
   coalesce(arthropod_life ?| ARRAY['springtails','woodlice'],false) prior FROM kq_bed_habitat_history WHERE run_id=$1`,[run])).rows[0];
  expect(checkpoint.slot).toBeGreaterThan(0);
  expect(checkpoint.prior).toBe(true);
  expect(woodResult.livingSoil!.beds.bac.colonies?.habitat?.arthropodLife?.woodlice?.animals[0])
   .toMatchObject({age:16,release:wood.placement,layer:1});
  type Actor={id:number;age:number;release?:{x:number;y:number;introducedAt:string}};
  type Census={animals:Actor[]};
  const observe=async(slots:number)=>(await db.query<{worms:Census;spring:Census;wood:Census;segments:{x1:number;y1:number;guild:string}[]}>(`
   WITH projected AS MATERIALIZED (
    SELECT kq_bed_habitat_project(h,r,50,kq_game_elapsed_deadline(h.since,(h.slot+$2::int)*21600,rpc_kq_game_clock_cutover())) as v
    FROM kq_bed_habitat_history h JOIN kq_runs r ON r.id=h.run_id WHERE h.run_id=$1
   ) SELECT (v).worm_life->'endogeic' worms,(v).arthropod_life->'springtails' spring,
     (v).arthropod_life->'woodlice' wood,(v).gallery_segments segments FROM projected`,[run,slots])).rows[0];
  const first=await observe(1),next=await observe(2);
  expect(first.spring.animals[0]).toMatchObject({age:9,release:fauna.placement});
  expect(first.wood.animals[0]).toMatchObject({age:17,release:wood.placement});
  expect(first.worms.animals[0].release).toMatchObject(site);
  expect(first.segments.find(g=>g.guild==="endogeic")).toMatchObject({x1:.617,y1:.423});
  expect(first.segments.find(g=>g.guild==="epigeic")).toMatchObject({x1:.815,y1:.250});
  for(const kind of ["spring","wood","worms"] as const){
   expect(next[kind].animals[0].release).toEqual(first[kind].animals[0].release);
   expect(next[kind].animals[0].age).toBe(first[kind].animals[0].age+1);
   expect(first[kind].animals[0].release?.introducedAt).toBeTruthy();
  }
  expect(await observe(2)).toEqual(next);
  const births=(await db.query<{worm:Census;spring:Census}>(`SELECT
   kq_worm_life_step($1::jsonb||'{"cooldown":0}'::jsonb,'endogeic',62,true,1,false) worm,
   kq_bed_arthropod_step($2::jsonb||'{"cooldown":0}'::jsonb,'springtails',ARRAY[58,58,58],true,1,false) spring`,
   [first.worms,first.spring])).rows[0];
  for(const cohort of [births.worm,births.spring]){
   expect(cohort.animals[2]).toMatchObject({age:0,id:3});
   expect(cohort.animals[2].release).toBeUndefined();
  }
  const geometry=await db.query<{segments:{id:string;x1:number;y1:number}[]}>(`WITH staged AS (
   SELECT jsonb_populate_record(h,'{"gallery_tracked":true,"gallery_top":0,"gallery_mid":6,"gallery_deep":0,
    "gallery_segments":[{"id":"1-0","guild":"endogeic","x1":0.2,"x2":0.25,"y1":0.4,"y2":0.4,"progress":1,"open":1,"inherited":true}]}'::jsonb) h
   FROM kq_bed_habitat_history h WHERE run_id=$1
  ) SELECT (kq_bed_sync_gallery(h,false)).gallery_segments segments FROM staged`,[run]);
  expect(geometry.rows[0].segments).toMatchObject([{id:"1-0",x1:.2,y1:.4},{id:"1-1",x1:.617,y1:.423}]);
  await db.exec(read("20261216173000_kq_bed_fauna_reinforcement")
   .replaceAll("clock_timestamp()","public.fixture_storage_now()"));
  const priceBook=(await call(undefined,null,owner)).livingSoil!.faunaReinforcementCentsPerM2!;
  expect(priceBook).toMatchObject({epigeic:750,endogeic:750,anecic:750,springtails:450,woodlice:500});
  const now= (await db.query<{t:string}>(`SELECT kq_game_elapsed_deadline(h.since,(h.slot+1)*21600,rpc_kq_game_clock_cutover())::text t
    FROM kq_bed_habitat_history h WHERE run_id=$1`,[run])).rows[0].t;
  await db.query("UPDATE fixture_storage_clock SET at_time=$1",[now]);
  const stock=await call(undefined,null,owner), current=stock.livingSoil!.beds.bac;
  const old= current.colonies!.habitat!.wormLife!.epigeic!;
  const reinforcement={action:"bed-fauna-reinforce",zoneId:"bac",kind:"epigeic",expectedRevision:current.revision,
   expectedCents:priceBook.epigeic,placement:{x:901,y:286,layer:0}};
  const reinforcementKey=randomUUID(), reinforced=await call(reinforcement,reinforcementKey,owner);
  const recent=reinforced.livingSoil!.beds.bac;
  expect(reinforced.cashCents).toBe(stock.cashCents-750);
  expect(recent.faunaPlacements!.epigeic).toEqual(current.faunaPlacements!.epigeic);
  const after=recent.colonies!.habitat!.wormLife!.epigeic!;
  expect(after.animals.slice(0,old.animals.length)).toEqual(old.animals);
  expect(after.animals.at(-1)).toMatchObject({id:(old.serial??-1)+1,age:16,release:reinforcement.placement});
  expect(recent.colonies!.habitat!.gallerySegments).toEqual(current.colonies!.habitat!.gallerySegments);
  expect((await call(reinforcement,reinforcementKey,owner)).cashCents).toBe(reinforced.cashCents);
  await expect(call({...reinforcement,placement:{x:825,y:286,layer:0}},reinforcementKey,owner)).rejects.toThrow("kq_medium_replay");
  await expect(call(reinforcement,undefined,owner)).rejects.toThrow("kq_bed_plan_changed");
  await expect(call({...reinforcement,expectedCents:1,expectedRevision:recent.revision},undefined,owner)).rejects.toThrow("kq_medium_price");
  await expect(call({...reinforcement,kind:"anecic",expectedRevision:recent.revision},undefined,owner)).rejects.toThrow("kq_bed_reinforce_population");
  // Keep the test bed hydrated after purchase so the next progression
  // actually opens a new segment (a dry habitat is not allowed to dig).
  await db.query("SELECT public.kq_warehouse_care_apply_water($1,$2,60,85,1,1)",[run,now]);
  const segments=(await observe(5)).segments;
  expect(segments).toEqual(expect.arrayContaining([expect.objectContaining({guild:"epigeic",x1:.901,y1:.286,actorId:(old.serial??-1)+1})]));
  expect(segments).toEqual(expect.arrayContaining((recent.colonies!.habitat!.gallerySegments??[]).map(({id,x1,y1,x2,y2})=>
   expect.objectContaining({id,x1,y1,x2,y2}))));
  let post=reinforced;
  for(let i=after.animals.length;i<6;i++) post=await call({...reinforcement,
   expectedRevision:post.livingSoil!.beds.bac.revision},undefined,owner);
  await expect(call({...reinforcement,expectedRevision:post.livingSoil!.beds.bac.revision},undefined,owner))
   .rejects.toThrow("kq_bed_reinforce_capacity");
  expect((await call(undefined,null,owner)).cashCents).toBe(post.cashCents);
  for(const [kind,x] of [["springtails",764],["woodlice",766]] as const){
   const current=post.livingSoil!.beds.bac;
   const before=current.colonies!.habitat!.arthropodLife![kind]!;
   post=await call({...reinforcement,kind,placement:{x,y:252,layer:0},
    expectedCents:priceBook[kind],expectedRevision:current.revision},undefined,owner);
   const after=post.livingSoil!.beds.bac.colonies!.habitat!.arthropodLife![kind]!;
   expect(after.animals.slice(0,-1)).toEqual(before.animals);
   expect(after.animals.at(-1)).toMatchObject({id:(before.serial??-1)+1,release:{x,y:252,layer:0}});
  }
 }catch(error){await db.exec("ROLLBACK");throw error;}
 finally{await db.query("UPDATE fixture_storage_clock SET at_time=$1",[saved]);}
},60000);

it("Endomycorhize : livraison, dose unique aux racines et accès borné au phosphore du paillis",async()=>{
 const saved=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
 try{
  // The compact fixture lacks unrelated production PBI/run-inventory wrappers.
  // Install their real delivery tables and trigger definitions here.
  for(const name of ["20261210225000_kq_sciarid_auxiliary","20261215082803_kq_inputs_delivery"])
   await db.exec(read(name).split("DO $migration$")[0]+"COMMIT;");
  await db.exec(read("20261216183000_kq_bed_mycorrhiza").replaceAll("clock_timestamp()","public.fixture_storage_now()"));
  const at=new Date().toISOString();
  await db.query("UPDATE fixture_storage_clock SET at_time=$1",[at]);
  const owner=randomUUID(),card=randomUUID(),code="mycorrhiza-test",sku="CARE-TERRALBA-RI1",run=randomUUID();
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,
   {...layout,zones:[{...zones[0],buddieCode:code},zones[1]]}]);
  const filled=(await call(fill,undefined,owner)).livingSoil!.beds.bac;
  const command=(revision:number)=>({action:"bed-mycorrhiza-inoculate",zoneId:"bac",expectedRevision:revision});
  await expect(call(command(filled.revision),undefined,owner)).rejects.toThrow("kq_bed_mycorrhiza_roots");
  await call({action:"bed-mulch",zoneId:"bac",material:"leaves",origin:"buy",expectedCents:500,
   expectedMinutes:30,expectedRevision:filled.revision},undefined,owner);
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
   VALUES($1,$2,'bac',$3,$4,$5,80,$5)`,[run,owner,card,{warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
    warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code},at]);
  const view=(await call(undefined,null,owner)).livingSoil!;
  expect(view).toMatchObject({mycorrhizaAvailable:true,beds:{bac:{mycorrhizaCanInoculate:true}}});
  await expect(call(command(view.beds.bac.revision),undefined,owner)).rejects.toThrow("kq_bed_mycorrhiza_stock");
  const buyKey=randomUUID(),wallet=(await call(undefined,null,owner)).cashCents;
  await db.query("SELECT rpc_kq_warehouse_preparation_command($1,$2,$3)",[owner,buyKey,
   {action:"purchasePack",code:sku,quantity:1,expectedCents:690,requestKey:buyKey}]);
  const {rows:[delivery]}=await db.query<{at:string}>(
   "SELECT available_from::text at FROM kq_warehouse_live_batches WHERE user_id=$1 AND code=$2",[owner,sku]);
  expect(delivery.at).toBeTruthy();
  await expect(call(command(view.beds.bac.revision),undefined,owner)).rejects.toThrow("kq_bed_mycorrhiza_stock");
  await db.query("UPDATE fixture_storage_clock SET at_time=$1::timestamptz+interval '1 minute'",[delivery.at]);
  // Explicit fixture arrival leaves application independent from execution speed.
  await db.query("UPDATE kq_warehouse_live_batches SET available_from=clock_timestamp()-interval '1 minute' WHERE user_id=$1 AND code=$2",[owner,sku]);
  const key=randomUUID(), applied=await call(command(view.beds.bac.revision),key,owner);
  expect(applied.cashCents).toBe(wallet-690);
  expect(applied.livingSoil!.beds.bac).toMatchObject({mycorrhizaCanInoculate:false,
   mycorrhiza:{runId:run,state:"inoculated",progress:0,mobilizedP:0}});
  const replay=await call(command(view.beds.bac.revision),key,owner);
  expect(replay.livingSoil!.beds.bac).toEqual(applied.livingSoil!.beds.bac);
  await expect(call(command(applied.livingSoil!.beds.bac.revision),undefined,owner)).rejects.toThrow("kq_bed_mycorrhiza_roots");
  const {rows:[stock]}=await db.query<{quantity:number;receipts:number}>(`SELECT quantity::int AS quantity,(SELECT count(*)::int
   FROM kq_medium_receipts WHERE user_id=$1 AND command->>'action'='bed-mycorrhiza-inoculate') receipts
   FROM kq_warehouse_input_stock WHERE user_id=$1 AND code=$2`,[owner,sku]);
  expect(stock).toMatchObject({quantity:0,receipts:1});

  // Fix the cursor at identical simulated soil conditions, varying only the
  // symbiosis establishment or the available release, never adding P.
  const {rows:[p]}=await db.query<{established:{eligibleP:number;mobilizedP:number};unready:{mobilizedP:number};
    dry:{mobilizedP:number;state:string};released:number}>(`
   WITH subjects AS (
    SELECT jsonb_populate_record(h,jsonb_build_object('pockets',jsonb_build_object('water',ARRAY[65,65,65]),
      'mulch_work_since',b.mulch_since,'mulch_work_code','leaves','mulch_work',5000,
      'mycorrhiza',h.mycorrhiza||jsonb_build_object('sampledLayer',b.mulch_since::text,'progress',4))) h,
      b,r,fixture_storage_now()+interval '10 minutes' at_time,rpc_kq_game_clock_cutover() cut
    FROM kq_bed_habitat_history h JOIN kq_living_beds b USING(user_id,zone_id)
    JOIN kq_runs r ON r.id=h.run_id WHERE h.run_id=$1)
   SELECT kq_bed_mycorrhiza_step(h,b,r,at_time,60,1,cut) established,
    kq_bed_mycorrhiza_step(jsonb_populate_record(h,jsonb_build_object('mycorrhiza',(h).mycorrhiza||'{"progress":2}')),b,r,at_time,60,1,cut) unready,
    kq_bed_mycorrhiza_step(h,b,r,at_time,0,20,cut) dry,
    kq_bed_mycorrhiza_p(h,b,at_time,cut) released FROM subjects`,[run]);
  expect(p.released).toBeGreaterThan(0);
  expect(p.established.eligibleP).toBe(p.released);
  expect(p.established.mobilizedP).toBe(Math.floor(p.released/2));
  expect(p.unready.mobilizedP).toBe(0);
  expect(p.dry).toMatchObject({mobilizedP:0,state:"stalled"});
  const {rows:[trace]}=await db.query<{single:unknown;split:unknown;decomposerBefore:unknown;decomposerAfter:unknown}>(`
   WITH subjects AS (
    SELECT h,r,kq_game_elapsed_deadline(h.since,21600*8,rpc_kq_game_clock_cutover()) mid,
      kq_game_elapsed_deadline(h.since,21600*16,rpc_kq_game_clock_cutover()) stop
    FROM kq_bed_habitat_history h JOIN kq_runs r ON r.id=h.run_id WHERE h.run_id=$1)
   SELECT (kq_bed_habitat_project(h,r,50,stop)).mycorrhiza single,
    (kq_bed_habitat_project(kq_bed_habitat_project(h,r,50,mid),r,50,stop)).mycorrhiza split,
    (kq_bed_habitat_project(jsonb_populate_record(h,'{"mycorrhiza":null}'),r,50,stop)).mycelium "decomposerBefore",
    (kq_bed_habitat_project(h,r,50,stop)).mycelium "decomposerAfter"
   FROM subjects`,[run]);
  expect(trace.single).toEqual(trace.split);
  expect(trace.decomposerBefore).toEqual(trace.decomposerAfter);

  await db.query("UPDATE kq_runs SET status='completed' WHERE id=$1",[run]);
  expect((await call(undefined,null,owner)).livingSoil!.beds.bac).toMatchObject({
   mycorrhizaCanInoculate:false,mycorrhiza:{runId:run,state:"ended"}});
  // Confirm the inherited habitat row resets only the symbiosis on a new run.
  const nextRun=randomUUID();
  await db.query(`UPDATE kq_living_beds SET care_due=false WHERE user_id=$1 AND zone_id='bac'`,[owner]);
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
   VALUES($1,$2,'bac',$3,$4,fixture_storage_now(),80,fixture_storage_now())`,[nextRun,owner,card,
   {warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},warehousePreparations:{bac:{used:{}}},
    stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code}]);
  const next=(await call(undefined,null,owner)).livingSoil!.beds.bac;
  expect(next.mycorrhizaCanInoculate).toBe(true);
  expect(next.mycorrhiza).toBeUndefined();

 }catch(error){await db.exec("ROLLBACK");throw error;}
 finally{await db.query("UPDATE fixture_storage_clock SET at_time=$1",[saved]);}
},60000);

it("sème le trèfle une fois, ralentit sa levée sous paille et rend l’azote après décomposition seulement",async()=>{
 const saved=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
 try{
  await db.exec(read("20261216190000_kq_bed_white_clover").replaceAll("statement_timestamp()","public.fixture_storage_now()"));
  const at=(await db.query<{t:string}>("SELECT clock_timestamp()::text t")).rows[0].t;
  const time=async(day:number)=>(await db.query<{t:string}>(
   "SELECT kq_game_elapsed_deadline($1,$2::numeric*14400,rpc_kq_game_clock_cutover())::text t",[at,day])).rows[0].t;
  await db.query("UPDATE fixture_storage_clock SET at_time=$1",[at]);
  const owner=randomUUID(),key=randomUUID();
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,layout]);
  const initial=await call(fill,undefined,owner);
  const readBed=(s:KqMediumSnapshot)=>s.livingSoil!.beds.bac;
  const cmd={action:"bed-companion-plant",zoneId:"bac",species:"white-clover",container:"bed",position:1,
   expectedPriceCents:250,expectedRevision:readBed(initial).revision,placement:{x:306,layer:0}};
  expect(initial.livingSoil?.companionOptions?.prices["white-clover"]).toBe(250);
  expect(parseKqMediumRequest({...cmd,requestKey:key})?.command).toEqual(cmd);
  expect(parseKqMediumRequest({...cmd,container:"pot",requestKey:key})).toBeNull();
  await expect(call({...cmd,container:"pot"},key,owner)).rejects.toThrow("kq_bed_companion_invalid");
  const planted=await call(cmd,key,owner);
  expect(initial.cashCents-planted.cashCents).toBe(250);
  expect(readBed(await call(cmd,key,owner)).companions).toEqual(readBed(planted).companions);
  expect(readBed(planted).companions?.[0]).toMatchObject({id:key,species:"white-clover",stage:"seedling",placement:cmd.placement});
  expect(readBed(planted).nitrogen).toEqual(readBed(initial).nitrogen);
  // Controlled moisture and aeration, without a native layer history in this fixture.
  // Read the same surface water through the whole-bed fallback in both variants.
  const day1=await time(1),day2=await time(2),day7=await time(7),day12=await time(12),day20=await time(20);
  const {rows:[p]}=await db.query<{bare:number;mulched:number;fresh:boolean;settled:boolean;identical:boolean;grown:unknown}>(`
   WITH b AS (SELECT jsonb_set(companion_state||'{"sharedWater":65,"sharedAir":60}','{plants,0,localRoots}','false') s,
    jsonb_populate_record(NULL::kq_living_beds,jsonb_build_object('mulch_code','straw','mulch_since',$2::timestamptz,
    'mulch_until',$7::timestamptz)) straw,rpc_kq_game_clock_cutover() cut FROM kq_living_beds WHERE user_id=$1)
   SELECT (kq_bed_companion_project(s,$4)#>>'{plants,0,biomass}')::int bare,
    (kq_bed_companion_project(s,$4,straw)#>>'{plants,0,biomass}')::int mulched,
    kq_bed_clover_shaded(straw,$3,cut) fresh,kq_bed_clover_shaded(straw,$5,cut) settled,
    kq_bed_companion_project(kq_bed_companion_project(s,$4),$6)=kq_bed_companion_project(s,$6) identical,
    kq_bed_companion_project(s,$6) grown FROM b`,[owner,at,day1,day2,day7,day12,day20]);
  expect(p).toMatchObject({bare:24,mulched:16,fresh:true,settled:false,identical:true,grown:{fresh:0,processed:0}});
  // Same controlled aged clover saved into the test bed. No production save is touched.
  await db.query("UPDATE fixture_storage_clock SET at_time=$1",[day12]);
  await db.query("UPDATE kq_living_beds SET companion_state=$2 WHERE user_id=$1",[owner,p.grown]);
  const adult=readBed(await call(undefined,null,owner));
  expect(adult.companions?.[0]).toMatchObject({stage:"flowering",biomass:84,cover:84});
  const prune={action:"bed-companion-prune",zoneId:"bac",companionId:key,expectedRevision:adult.revision};
  const cutKey=randomUUID(),cut=readBed(await call(prune,cutKey,owner));
  expect(cut.companions?.[0].biomass).toBe(62);
  expect(cut.companionLitter).toMatchObject({fresh:22,processed:0,nitrogenCredited:0});
  expect(cut.nitrogen).toEqual(adult.nitrogen);
  expect(readBed(await call(prune,cutKey,owner)).companionLitter).toEqual(cut.companionLitter);
  // Persist the controlled transformation through the same settlement trigger; the ledger credits only once.
  await db.query(`UPDATE kq_living_beds SET companion_state=kq_bed_companion_project(companion_state,$2)
    WHERE user_id=$1`,[owner,day20]);
  await db.query("UPDATE fixture_storage_clock SET at_time=$1",[day20]);
  const after=readBed(await call(undefined,null,owner));
  expect(after.companionLitter).toMatchObject({fresh:0,processed:22,nitrogenCredited:1});
  await db.query(`UPDATE kq_living_beds SET companion_state=kq_bed_companion_project(companion_state,$2)
    WHERE user_id=$1`,[owner,day20]);
  expect(readBed(await call(undefined,null,owner)).companionLitter).toEqual(after.companionLitter);
 }catch(error){await db.exec("ROLLBACK");throw error;}
 finally{await db.query("UPDATE fixture_storage_clock SET at_time=$1",[saved]);}
},60000);
it("Apports organiques : choix du catalogue, dépôt en culture, reprise, humidité et bilan unique",async()=>{
 const migration=read("20261217101500_kq_organic_surface_inputs");
 await db.exec(migration);
 const initial=(await db.query<{x:string}>("SELECT date_trunc('milliseconds',clock_timestamp())::text x")).rows[0].x;
 const starter=createKqWarehouseStarter();
 const plan=getKqWarehouseQuote({...starter,preparedAreaM2:5,postHarvestLayout:1 as const,dryingClimate:{heat:false,dehumidify:false,airflow:true},
  zones:[{...starter.zones[0],optionCodes:["SIM-SUBSTRATE-01"],id:"bac",name:"Bac",buddieCode:"HH2026-022",x:3,y:4,width:1,height:1}],
  serviceZones:[{id:"filet",name:"Filet",kind:"drying" as const,deviceCode:"SJ-DRYIT90",x:1,y:4,width:1,height:1}]},starter).nextState;
 const outcomes=[];
 for(const [code,n,p,k] of [["kitchen-compost",8,6,7],["garden-greens",5,2,6],["coffee-compost",9,2,3]] as const){
  const [owner,card,run,key]=[randomUUID(),randomUUID(),randomUUID(),randomUUID()];
  await db.query("UPDATE fixture_storage_clock SET at_time=$1",[initial]);
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,'HH2026-022')",[card]);
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,plan]);
  const c=privateBedCycle(db,{owner,run,card,start:initial,plan});
  const act=(step:Parameters<typeof c.action>[0])=>c.action(step,randomUUID());
  await act("fill");
  const waiting=(await call(undefined,null,owner)).livingSoil!;
  const rule=waiting.mulchOptions![code];
  expect(rule.nutrients).toEqual({n,p,k});
  const work=Math.ceil(((rule.collectMinutes??0)+15)/30)*30;
  await call({action:"bed-mulch-store",zoneId:"bac",expectedRevision:waiting.beds.bac.revision,
   material:code,origin:"collect",expectedCents:0,expectedMinutes:work},undefined,owner);
  await act("sow");
  const before=await call(undefined,null,owner);
  expect(before.livingSoil!.mulchStock?.[code]).toBe(1);
  const cmd={action:"bed-mulch",zoneId:"bac",expectedRevision:before.livingSoil!.beds.bac.revision,
   material:code,origin:"stock",expectedCents:0,expectedMinutes:30};
  expect(parseKqMediumRequest({...cmd,requestKey:key})?.command).toEqual(cmd);
  const placed=await call(cmd,key,owner);
  const placedBed=placed.livingSoil!.beds.bac;
  expect(placed.cashCents).toBe(before.cashCents);
  expect(placed.livingSoil!.mulchStock?.[code]??0).toBe(0);
  expect(placedBed.mulch?.code).toBe(code);
  expect(placedBed.nitrogen).toMatchObject({tracking:true,released:0,absorbed:0});
  expect((await call(cmd,key,owner)).livingSoil!.beds.bac.revision).toBe(placedBed.revision);
  await expect(call({...cmd,expectedRevision:placedBed.revision},randomUUID(),owner)).rejects.toThrow("kq_bed_mulch_present");
  await db.exec("BEGIN");
  try{
   await db.query("UPDATE kq_runs SET warehouse_water_percent=20 WHERE id=$1",[run]);
   await db.query("UPDATE fixture_storage_clock SET at_time=public.kq_game_elapsed_deadline($1,77*21600,public.rpc_kq_game_clock_cutover())",[initial]);
   const dry=(await c.status()).bed!;
   expect(dry.mulchNutrients!.layer).toMatchObject({decomposedPercent:0,released:{n:0,p:0,k:0}});
  }finally{await db.exec("ROLLBACK");}
  for(let j=0;j<5;j++){await act("water-next");await act("roll");await act("resolve");}
  const seen=(await c.status()).bed!;
  const layer=seen.mulchNutrients!.layer!;
  expect(layer.decomposedPercent).toBeGreaterThan(0);
  expect(layer.released.n).toBeGreaterThan(0);
  expect(layer.released.n).toBeLessThanOrEqual(n);
  expect(layer.released.p).toBeLessThanOrEqual(p);
  expect(layer.released.k).toBeLessThanOrEqual(k);
  expect((await c.status()).bed!.mulchNutrients).toEqual(seen.mulchNutrients);
  outcomes.push({code,n,p,k,layer});
 }
 if(process.env.KQ_ORGANIC_WITNESS)writeFileSync(process.env.KQ_ORGANIC_WITNESS,JSON.stringify(outcomes));
},180000);

it("Rayon Terralba : quatre prix par sachet, décomposition et achat unique en culture",async()=>{
 await db.exec(read("20261217103000_kq_terralba_surface_inputs"));
 const rootBalance=read("20261216203000_kq_root_phosphore_potassium").match(/CREATE FUNCTION public\.kq_root_pk_balance\([\s\S]*?\$\$;/)?.[0];
 if(!rootBalance)throw new Error("Missing authoritative root balance");
 await db.exec(rootBalance);
 const initial=(await db.query<{x:string}>("SELECT date_trunc('milliseconds',clock_timestamp())::text x")).rows[0].x;
 const starter=createKqWarehouseStarter();
 const plan=getKqWarehouseQuote({...starter,preparedAreaM2:5,postHarvestLayout:1 as const,dryingClimate:{heat:false,dehumidify:false,airflow:true},
  zones:[{...starter.zones[0],optionCodes:["SIM-SUBSTRATE-01"],id:"bac",name:"Bac",buddieCode:"HH2026-022",x:3,y:4,width:1,height:1}],
  serviceZones:[{id:"filet",name:"Filet",kind:"drying" as const,deviceCode:"SJ-DRYIT90",x:1,y:4,width:1,height:1}]},starter).nextState;
 const outcomes=[];
 for(const [code,cost,n,p,k] of [["terralba-alfalfa",490,8,3,5],["terralba-nettle",590,7,2,6],
                                ["terralba-horsetail",690,1,1,3],["terralba-comfrey",790,5,4,8]] as const){
  const [owner,card,run,key]=[randomUUID(),randomUUID(),randomUUID(),randomUUID()];
  await db.query("UPDATE fixture_storage_clock SET at_time=$1",[initial]);
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,'HH2026-022')",[card]);
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,plan]);
  const c=privateBedCycle(db,{owner,run,card,start:initial,plan});
  const act=(step:Parameters<typeof c.action>[0])=>c.action(step,randomUUID());
  await act("fill"); await act("sow");
  const before=await call(undefined,null,owner);
  const rule=before.livingSoil!.mulchOptions![code];
  expect(rule).toMatchObject({priceCents:cost,collectMinutes:null,nutrients:{n,p,k}});
  const cmd={action:"bed-mulch",zoneId:"bac",expectedRevision:before.livingSoil!.beds.bac.revision,
   material:code,origin:"buy",expectedCents:cost,expectedMinutes:30};
  await expect(call({...cmd,expectedCents:cost-1},randomUUID(),owner)).rejects.toThrow("kq_medium_price");
  await expect(call({...cmd,origin:"collect",expectedCents:0},randomUUID(),owner)).rejects.toThrow("kq_bed_mulch_origin");
  expect((await call(undefined,null,owner)).cashCents).toBe(before.cashCents);
  const placed=await call(cmd,key,owner);
  expect(placed.cashCents).toBe(before.cashCents-cost);
  expect(placed.livingSoil!.beds.bac).toMatchObject({mulch:{code},mulchNutrients:{layer:{decomposedPercent:0}}});
  expect((await call(cmd,key,owner)).cashCents).toBe(placed.cashCents);
  expect((await call(undefined,null,owner)).livingSoil!.mulchStock?.[code]??0).toBe(0);
  // Same individual, same three wet layers and clock. Change only the
  // presence of the commercial organic material on the real server bed.
  const fed=await db.query<{food:unknown;bare:unknown}>(`
   WITH b AS (SELECT x AS bed,x.mulch_since+interval '2 hours' AS at
    FROM kq_living_beds x WHERE x.user_id=$1 AND x.zone_id='bac'),
   trial AS (SELECT b.*,jsonb_populate_record(NULL::kq_bed_habitat_history,
    '{"pockets":{"water":[66,66,66]},"arthropod_life":{"woodlice":{"animals":[{"id":41,"age":21,"health":76,"layer":0}]}}}') AS h FROM b)
   SELECT (kq_bed_arthropods_advance(h,bed,at,1,false)).arthropod_life#>'{woodlice,animals,0}' food,
    (kq_bed_arthropods_advance(h,jsonb_populate_record(bed,'{"covered":false,"mulch_code":null}'),at,1,false)).arthropod_life#>'{woodlice,animals,0}' bare
    FROM trial`,[owner]);
  expect(fed.rows[0]).toMatchObject({food:{id:41,health:79,activity:"fragment"},bare:{id:41,health:75,activity:"refuge"}});
  for(let j=0;j<5;j++){await act("water-next");await act("roll");await act("resolve");}
  const layer=(await c.status()).bed!.mulchNutrients!.layer!;
  expect(layer.decomposedPercent).toBeGreaterThan(0);
  expect(layer.released.k).toBeGreaterThan(0);
  expect(layer.released.k).toBeLessThanOrEqual(k);
  // Feed this actual release into the exact function used by the stage
  // checkpoint. The no-deposit witness has the same previous root balance.
  const uptake=await db.query<{corrected:unknown;unfed:unknown}>(`
   SELECT kq_root_pk_balance(0,$1,'{"remaining":3,"observedReturn":0}',4,fixture_storage_now(),false) corrected,
    kq_root_pk_balance(0,0,'{"remaining":3,"observedReturn":0}',4,fixture_storage_now(),false) unfed`,[layer.released.k]);
  expect(uptake.rows[0]).toMatchObject({corrected:{credited:layer.released.k,taken:4,status:"covered"},
   unfed:{credited:0,taken:3,status:"short"}});
  outcomes.push({code,watered:layer,fauna:fed.rows[0],rootK:uptake.rows[0]});
 }
 if(process.env.KQ_TERRALBA_SURFACE_WITNESS)writeFileSync(process.env.KQ_TERRALBA_SURFACE_WITNESS,JSON.stringify(outcomes));
},180000);

it("suit la consoude du même bac jusqu’au prélèvement et au feuillage, avec témoins",async()=>{
 const getSql=(file:string,name:string)=>{
  const def=read(file).match(new RegExp("CREATE (?:OR REPLACE )?FUNCTION public\\."+name+"\\([\\s\\S]*?\\$\\$;"))?.[0];
  if(!def)throw new Error("Missing "+name);
  return def;
 };
 const beforeClock=(await db.query<{x:string}>("SELECT at_time::text x FROM fixture_storage_clock")).rows[0].x;
 // Only time is substituted. Deposits, water, habitat, release and root
 // checkpoints all use the project's SQL on the same living bed and run.
 for(const fn of ["kq_culture_event_window","rpc_kq_settle_culture_cycle"]){
  const def=getSql("20261205001600_kq_culture_play_windows",fn);
  await db.exec(def.replaceAll("clock_timestamp()","public.fixture_storage_now()"));
 }
 await db.exec("ALTER TABLE public.kq_runs ADD COLUMN IF NOT EXISTS warehouse_nutrition_extra_minutes smallint NOT NULL DEFAULT 0");
 await db.exec(getSql("20261202000100_kq_manual_nutrition_dosage","kq_warehouse_care_complete_input"));
 await db.exec(read("20261216201500_kq_root_nitrogen_checkpoint"));
 const root=read("20261216203000_kq_root_phosphore_potassium");
 await db.exec(root.replace(/CREATE FUNCTION public\.kq_root_pk_balance\([\s\S]*?\$\$;/,"")
   .replaceAll("clock_timestamp()","public.fixture_storage_now()"));
 await db.exec(read("20261217104500_kq_root_soil_nitrogen"));
 const faunaReseedMigration=read("20261217110000_kq_bed_fauna_active_reseed");
 await db.exec(faunaReseedMigration);
 await db.exec(faunaReseedMigration);
 const surfaceMigration=read("20261217111000_kq_bed_topdress");
 await db.exec(surfaceMigration.replace("at_time:=clock_timestamp();","at_time:=public.fixture_storage_now();"));

 const initial=(await db.query<{x:string}>("SELECT date_trunc('milliseconds',clock_timestamp())::text x")).rows[0].x;
 const starter=createKqWarehouseStarter();
 const plan=getKqWarehouseQuote({...starter,preparedAreaM2:5,postHarvestLayout:1 as const,dryingClimate:{heat:false,dehumidify:false,airflow:true},
  zones:[{...starter.zones[0],optionCodes:["SIM-SUBSTRATE-01"],id:"bac",name:"Bac",buddieCode:"HH2026-022",x:3,y:4,width:1,height:1}],
 serviceZones:[{id:"filet",name:"Filet",kind:"drying" as const,deviceCode:"SJ-DRYIT90",x:1,y:4,width:1,height:1}]},starter).nextState;
 const outcomes=[];
 try{
 for(const mode of ["bare","comfrey","comfrey-woodlice","comfrey-root-only","topdress"] as const){
  const [owner,card,run,key]=[randomUUID(),randomUUID(),randomUUID(),randomUUID()];
  await db.query("UPDATE fixture_storage_clock SET at_time=$1",[initial]);
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,'HH2026-022')",[card]);
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,plan]);
  const c=privateBedCycle(db,{owner,run,card,start:initial,plan,rootCheckpoints:true});
  const act=(step:Parameters<typeof c.action>[0])=>c.action(step,randomUUID());
  await act("fill");
  if(mode==="topdress"){
   const cover=await c.status();
   await call({action:"bed-mulch",zoneId:"bac",expectedRevision:cover.bed!.revision,
     material:"jute",origin:"buy",expectedCents:950,expectedMinutes:30},randomUUID(),owner);
  }
  await act("sow");
  await act("water-next"); await act("roll"); await act("resolve"); // baseline without credit
  const baseline=await c.status();
  expect(baseline.state?.cultureCycle?.events[0].rootPK?.k).toMatchObject({credited:0,observedReturn:0});
  // Same seven conserved points from former deposits in both comparison
  // branches. The current layer's five are created only by the real engine.
  if(mode==="comfrey"||mode==="comfrey-root-only")await db.query(
   "UPDATE kq_living_beds SET nitrogen_sealed=7 WHERE user_id=$1 AND zone_id='bac'",[owner]);
  let placement=null;
  let deposited=null;
  if(mode!=="bare"){
   const cmd={action:mode==="topdress"?"bed-topdress":"bed-mulch",zoneId:"bac",expectedRevision:baseline.bed!.revision,
     material:"terralba-comfrey",origin:"buy",expectedCents:790,expectedMinutes:30};
   const s=await call(cmd,key,owner);
   const replay=await call(cmd,key,owner);
   expect(replay.cashCents).toBe(baseline.cash-790);
   expect(replay.livingSoil!.beds.bac.revision).toBe(s.livingSoil!.beds.bac.revision);
   placement=s.livingSoil!.beds.bac.mulch;
   if(mode==="topdress"){
    expect(parseKqMediumRequest({requestKey:key,...cmd})?.command).toEqual(cmd);
    expect(parseKqMediumRequest({requestKey:key,...cmd,material:"jute"})).toBeNull();
    expect(parseKqMediumRequest({requestKey:key,...cmd,dose:10})).toBeNull();
    expect(s.livingSoil!.topdressAvailable).toBe(true);
    expect(s.livingSoil!.beds.bac.mulch).toEqual(baseline.bed!.mulch);
    expect(s.livingSoil!.beds.bac.topdress).toMatchObject({code:"terralba-comfrey",layer:{
      decomposedPercent:0,released:{n:0,p:0,k:0},remaining:{n:5,p:4,k:8}}});
    await expect(call({...cmd,expectedRevision:s.livingSoil!.beds.bac.revision},randomUUID(),owner)).rejects.toThrow("kq_bed_topdress_present");
    await expect(call({...cmd,expectedCents:1},key,owner)).rejects.toThrow("kq_medium_replay");
    expect((await call(undefined,null,owner)).cashCents).toBe(s.cashCents);
   }else expect(s.livingSoil!.beds.bac.mulchNutrients?.layer?.released.k).toBe(0);
   if(mode==="comfrey-woodlice"){
    await call({action:"bed-woodlice",zoneId:"bac",expectedRevision:s.livingSoil!.beds.bac.revision,
     placement:{x:750,layer:0}},randomUUID(),owner);
   }
  }
  const atDeposit=await c.status();
  if(mode==="comfrey-woodlice"){
   deposited={at:placement?.since,layer:atDeposit.bed?.mulchNutrients?.layer};
   expect(deposited.layer?.decomposedPercent).toBe(0);
  }
  expect(kqBedFoliage(atDeposit.state?.cultureCycle,true)).toEqual(kqBedFoliage(baseline.state?.cultureCycle,true));
  const endpoint="http://fixture.test/api/arena/placard/warehouse/medium";
  async function readFromRoute(zoneId:string,now:string){
   rehearsal.now=now;
   rehearsal.session.mockResolvedValue({customerId:owner,customer:{email:"nutrition-fixture@example.test"}});
   const dbCalls:string[]=[];
   rehearsal.client.mockReturnValue({
    rpc:async(name:string,args:{p_user_id:string;p_request_key:string;p_command:object})=>{
     dbCalls.push(name);
     if(name==="rpc_kq_medium")return {data:await call(args.p_command,args.p_request_key,args.p_user_id),error:null};
     if(name==="rpc_kq_warehouse_care_orders")return {data:(await db.query<{x:unknown}>(
      "SELECT public.rpc_kq_warehouse_care_orders($1,$2) x",[args.p_user_id,args.p_command])).rows[0].x,error:null};
     throw Error("Unexpected RPC: "+name);
    },
    from:(table:string)=>{
     expect(table).toBe("kq_runs");
     const filters=new Map<string,unknown>();
     const query={
      select(){return query;},
      eq(k:string,v:unknown){filters.set(k,v);return query;},
      is(k:string,v:unknown){filters.set(k,v);return query;},
      async limit(n:number){
       expect(filters.get("user_id")).toBe(owner);
       expect(filters.get("warehouse_zone_id")).toBe(zoneId);
       expect(filters.get("status")).toBe("active");
       expect(filters.has("campaign_id")).toBe(true);
       expect(filters.get("campaign_id")).toBeNull();
       const {rows}=await db.query(`SELECT id,state->'cultureCycle' cycle,state->>'incidentVersion' "incidentVersion",
         state->'incidentSimulation' simulation FROM kq_runs
         WHERE user_id=$1 AND warehouse_zone_id=$2 AND status=$3 AND campaign_id IS NULL LIMIT $4`,
        [filters.get("user_id"),filters.get("warehouse_zone_id"),filters.get("status"),n]);
       return {data:rows,error:null};
      },
     };
     return query;
    },
   });
   const response=await getMedium(new Request(endpoint+"?habitat=1&zone="+zoneId));
   const snapshot=await response.json() as KqMediumSnapshot;
   expect(response.status,JSON.stringify(snapshot)).toBe(200);
   expect(response.headers.get(KQ_MEDIUM_ACCOUNT)).toBe(owner);
   expect(response.headers.get("Cache-Control")).toContain("no-store");
   expect(dbCalls).toEqual(["rpc_kq_warehouse_care_orders","rpc_kq_medium"]);
   return snapshot;
  }
  const history=[];
  for(let i=1;i<=3;i++){
   if(i===3&&mode!=="comfrey-root-only"&&mode!=="topdress"){
    // Isolate P/K for the foliage: equal verified N delivery in every
    // scenario via the same completing function as manual irrigation.
    const ready="WAREHOUSE-NUTRITION-BASE";
    await db.query("INSERT INTO kq_warehouse_input_stock(user_id,code,quantity,issued,remaining_units) VALUES($1,$2,1,1,'{[0,1)}')",[owner,ready]);
    await db.query(`SELECT public.kq_warehouse_care_complete_input($1,
      jsonb_populate_record(NULL::public.kq_warehouse_cleaning_work,
       jsonb_build_object('run_id',$2::text,'ends_at',fixture_storage_now(),'nutrition_product',$3::text,'input_units','{[0,1)}')))`,[owner,run,ready]);
    expect((await db.query("SELECT quantity::int AS quantity FROM kq_warehouse_input_stock WHERE user_id=$1 AND code=$2",[owner,ready])).rows[0]).toEqual({quantity:0});
   }
   await act("water-next");
   const crop=await c.status();
   const event=crop.state!.cultureCycle!.events[i];
   const released=mode==="topdress"?crop.bed?.topdress?.layer:crop.bed?.mulchNutrients?.layer;
   const account=crop.bed?.nitrogen;
   expect(account?.released).toBe((account?.available??0)+(account?.absorbed??0));
   const k=event.rootPK?.k;
   expect(k).toBeDefined();
   expect(k!.observedReturn).toBe(crop.bed?.mulchNutrients?.returned?.k??0);
   const population=crop.bed?.colonies?.habitat?.arthropodLife?.woodlice;
   let routeSnapshot:KqMediumSnapshot|undefined;
   if(mode==="comfrey-root-only"&&i>=2){
    routeSnapshot=await readFromRoute("bac",crop.now);
    expect(routeSnapshot.livingSoil?.beds.bac.cultureObservation?.cycle.events[i].rootNitrogen).toEqual(event.rootNitrogen);
    expect(routeSnapshot.livingSoil?.beds.bac.cultureObservation?.at).toBe(crop.now);
    expect(routeSnapshot.livingSoil?.beds.bac.nitrogen).toEqual(account);
    expect((await readFromRoute("bac",crop.now)).livingSoil?.beds.bac.cultureObservation)
      .toEqual(routeSnapshot.livingSoil?.beds.bac.cultureObservation);
    expect((await readFromRoute("table",crop.now)).livingSoil?.beds.bac.cultureObservation).toBeUndefined();
    rehearsal.session.mockResolvedValueOnce(null);
    const rejected=await getMedium(new Request(endpoint+"?habitat=1&zone=bac"));
    expect(rejected.status).toBe(401);
    expect(await rejected.json()).not.toHaveProperty("livingSoil");
    const plain=await getMedium(new Request(endpoint));
    expect((await plain.json()).livingSoil.beds.bac.cultureObservation).toBeUndefined();
    expect((await c.status()).bed?.nitrogen).toEqual(account);
   }
   history.push({stage:event.kind,released,account,routeSnapshot,woodlice:population?.animals.map(a=>({activity:a.activity,health:a.health})),
     habitat:mode==="comfrey-woodlice"?crop.bed?.colonies?.habitat:undefined,
     p:event.rootPK?.p,k,n:event.rootNitrogen,foliage:kqBedFoliage(crop.state?.cultureCycle,true)});
   expect((await c.status()).state?.cultureCycle?.events[i].rootPK?.k).toEqual(k);
   await act("roll"); await act("resolve");
  }
  const beforeCut=(await c.status()).bed!.nitrogen;
  let harvest;
  if(mode==="comfrey"||mode==="comfrey-root-only"){
   // Isolate the cut rule's 1–2 reserve gate using the same two units in
   // both witnesses, after all root readings are frozen.
   await db.query("UPDATE kq_living_beds SET reserve=2 WHERE user_id=$1 AND zone_id='bac'",[owner]);
   await act("water-next"); await act("roll"); await act("resolve");
   const cut=(await db.query<{eligible:boolean;fit:number}>(`SELECT nitrogen_cut_run IS NOT DISTINCT FROM run_id eligible,
    flower_fit fit FROM kq_bed_habitat_history WHERE run_id=$1`,[run])).rows[0];
   expect(cut.fit).toBeGreaterThanOrEqual(8);
   expect(cut.eligible).toBe(mode==="comfrey");
   const key=randomUUID();
   await c.action("net",key);
   const after=(await c.status()).bed!;
   await db.query("UPDATE kq_runs SET state=state WHERE id=$1",[run]);
   expect((await c.status()).bed!.nitrogen).toEqual(after.nitrogen);
   expect(after.nitrogen).toMatchObject(mode==="comfrey"
    ?{released:12,absorbed:12,available:0,lastSaved:true}
    :{released:12,absorbed:5,available:7,lastSaved:false});
   harvest={cut,beforeCut,after:after.nitrogen};
  }
  if(mode==="topdress"){
   const before=await c.status();
   expect(before.bed?.mulch?.code).toBe("jute");
   expect(before.bed?.topdress?.layer.released.k).toBeGreaterThan(0);
   expect(before.bed?.nitrogen?.absorbed).toBeGreaterThan(0);
   expect(before.bed?.mulchNutrients?.returned.k).toBe(before.bed?.topdress?.layer.released.k);
   expect(history.some(x=>(x.n?.surfaceTaken??0)>0)).toBe(true);
   expect(history.some(x=>(x.k?.credited??0)>0)).toBe(true);
   await db.query("UPDATE fixture_storage_clock SET at_time=at_time+interval '20 days'");
   const spent=(await call(undefined,null,owner)).livingSoil!.beds.bac;
   expect(spent.topdress?.layer).toMatchObject({decomposedPercent:100,released:{n:5,p:4,k:8}});
   const replace={action:"bed-topdress",zoneId:"bac",expectedRevision:spent.revision,
    material:"garden-greens",origin:"collect",expectedCents:0,expectedMinutes:90};
   const next=(await call(replace,randomUUID(),owner)).livingSoil!.beds.bac;
   expect(next.topdress).toMatchObject({code:"garden-greens",layer:{decomposedPercent:0,released:{n:0,p:0,k:0}}});
   expect(next.mulchNutrients?.returned).toEqual(spent.mulchNutrients?.returned);
   expect(next.nitrogen).toEqual(spent.nitrogen);
  }
  outcomes.push({mode,placement:placement?.code??null,deposited,history,harvest});
 }
 if(process.env.KQ_CONTINUOUS_BED_WITNESS)writeFileSync(process.env.KQ_CONTINUOUS_BED_WITNESS,JSON.stringify(outcomes,null,2));
 const [bare,mulch,animals,soilOnly]=outcomes;
 expect(bare.history[2].k?.status).toBe("short");
 expect(mulch.history.some(x=>(x.released?.released.k??0)>0)).toBe(true);
 expect(animals.history.some(x=>x.woodlice?.some(a=>a.activity==="fragment"))).toBe(true);
 expect(animals.history.some((x,i)=>(x.released?.decomposedPercent??0)>(mulch.history[i].released?.decomposedPercent??0))).toBe(true);
 expect(animals.history[2].k?.taken).toBeGreaterThan(bare.history[2].k?.taken??0);
 expect(outcomes.slice(0,3).every(x=>x.history[2].n?.status==="covered"&&x.history[2].n?.credited===8)).toBe(true);
 expect(bare.history[2].foliage).toMatchObject({tone:"watch",label:expect.stringMatching(/P, K/)});
 expect(mulch.history[2].foliage.tone).toBe("neutral");
 expect(animals.history[2].foliage.tone).toBe("neutral");
 expect(soilOnly.history[0].n?.surfaceTaken).toBe(0);
 expect(soilOnly.history[2].n).toMatchObject({availableBefore:2,credited:0,surfaceTaken:5,taken:7,remaining:0,status:"covered"});
 expect(soilOnly.history[2].foliage.tone).toBe("neutral");
 } finally{
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[beforeClock]);
 }
},180000);

it("Réintroduction active : origine, historique, paillis récents et paiement unique",async()=>{
 const saved=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
 try{
  const owner=randomUUID(),card=randomUUID(),run=randomUUID(),code="reseed-active",at=new Date().toISOString();
  await db.query("UPDATE fixture_storage_clock SET at_time=$1",[at]);
  await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,
   {...layout,zones:[{...zones[0],buddieCode:code},zones[1]]}]);
  const stock=async()=>call(undefined,null,owner);
  const bed=async()=> (await stock()).livingSoil!.beds.bac;
  const {revision}= (await call(fill,undefined,owner)).livingSoil!.beds.bac;
  await call({action:"bed-mulch",zoneId:"bac",material:"garden-greens",origin:"collect",
   expectedCents:0,expectedMinutes:90,expectedRevision:revision},undefined,owner);
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,'bac',$3,$4,$5,70,$5)`,[run,owner,card,{warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
     warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code},at]);
  const placement={x:819,y:266,layer:0};
  const command=(kind:string,rev:number,expectedCents:number,expectedMinutes=0)=>({action:"bed-fauna-reseed",
   kind,zoneId:"bac",expectedRevision:rev,expectedCents,expectedMinutes,placement});
  expect((await stock()).livingSoil?.activeFaunaReseed).toBe(true);
  await expect(call(command("epigeic",(await bed()).revision,750),undefined,owner)).rejects.toThrow("kq_bed_arthropod_reseed_population");
  // Put the evidence for three already-tracked extinct colonies at the same
  // sampling boundary; everything after the fixture is the production RPC.
  await db.query(`UPDATE kq_bed_habitat_history SET water_last=34,
    worm_life='{"epigeic":{"animals":[],"serial":8,"births":3,"deaths":8,"cooldown":1}}',
    arthropod_life='{"springtails":{"animals":[],"serial":5,"births":3,"deaths":5,"cooldown":1},
     "woodlice":{"animals":[],"serial":6,"births":4,"deaths":6,"cooldown":1}}' WHERE run_id=$1`,[run]);
  const before=await stock();
  await db.query("UPDATE kq_runs SET warehouse_water_percent=34 WHERE id=$1",[run]);
  await expect(call(command("woodlice",(await bed()).revision,0,30),undefined,owner)).rejects.toThrow("kq_bed_arthropod_reseed_water");
  await db.query("UPDATE kq_runs SET warehouse_water_percent=68 WHERE id=$1",[run]);
  await expect(call(command("epigeic",(await bed()).revision,700),undefined,owner)).rejects.toThrow("kq_medium_price");
  for(const [kind,cash,minutes,serial] of [["epigeic",750,0,8],["springtails",450,0,5],["woodlice",0,30,6]] as const){
   const current=await stock();
   const cmd=command(kind,current.livingSoil!.beds.bac.revision,cash,minutes),key=randomUUID();
   expect(parseKqMediumRequest({...cmd,requestKey:key})?.command).toEqual(cmd);
   expect(parseKqMediumRequest({...cmd,requestKey:key,placement:undefined})).toBeNull();
   const after=await call(cmd,key,owner);
   const reading=after.livingSoil!.beds.bac.colonies!.habitat!;
   const colony=kind==="epigeic"?reading.wormLife?.epigeic:reading.arthropodLife?.[kind];
   expect(colony).toMatchObject({serial:serial+2,deaths:serial,animals:[
    {id:serial+1,release:placement},{id:serial+2,release:placement}]});
   expect((await call(cmd,key,owner)).livingSoil!.beds.bac.revision).toBe(after.livingSoil!.beds.bac.revision);
   expect(after.cashCents).toBe(current.cashCents-cash);
   expect(after.livingSoil!.mulchWorkMinutes).toBe((current.livingSoil!.mulchWorkMinutes??0)-minutes);
   await expect(call({...cmd,placement:{...placement,x:777}},key,owner)).rejects.toThrow("kq_medium_replay");
   await expect(call(cmd,undefined,owner)).rejects.toThrow("kq_bed_plan_changed");
   await expect(call({...cmd,expectedRevision:after.livingSoil!.beds.bac.revision},undefined,owner))
    .rejects.toThrow("kq_bed_arthropod_reseed_population");
  }
  expect((await stock()).cashCents).toBe(before.cashCents-1200);
  // Both paid paths share this bed. Taking the cover off does not remove
  // the distinct amendment, change its date, or credit its nitrogen again.
  const seeded=await bed(),pay=randomUUID();
  const topdress={action:"bed-topdress",zoneId:"bac",material:"terralba-comfrey",origin:"buy",
   expectedRevision:seeded.revision,expectedCents:790,expectedMinutes:30};
  const deposited=await call(topdress,pay,owner);
  const twoLayers=deposited.livingSoil!.beds.bac;
  expect(twoLayers.mulch).toEqual(seeded.mulch);
  expect(twoLayers.topdress).toMatchObject({code:"terralba-comfrey",layer:{decomposedPercent:0}});
  const time=(await db.query<{x:string}>(`SELECT (topdress_since+(topdress_until-topdress_since)*.5)::text x
   FROM kq_living_beds WHERE user_id=$1 AND zone_id='bac'`,[owner])).rows[0].x;
  await db.query("UPDATE fixture_storage_clock SET at_time=$1",[time]);
  const observed=await bed();
  expect(observed.topdress?.layer.released.n).toBeGreaterThan(0);
  const remove={action:"bed-mulch-remove",zoneId:"bac",expectedRevision:observed.revision,expectedCents:0,expectedMinutes:30};
  const unwrapped=(await call(remove,randomUUID(),owner)).livingSoil!.beds.bac;
  expect(unwrapped.mulch).toBeNull();
  expect(unwrapped.topdress).toEqual(observed.topdress);
  expect(unwrapped.mulchNutrients?.returned).toEqual(observed.mulchNutrients?.returned);
  expect(unwrapped.nitrogen).toEqual(observed.nitrogen);
  const replay=await call(topdress,pay,owner);
  expect(replay.cashCents).toBe(deposited.cashCents);
  expect(replay.livingSoil!.beds.bac.topdress).toEqual(observed.topdress);

 }finally{await db.query("UPDATE fixture_storage_clock SET at_time=$1",[saved]);}
},60000);

it("déplacement individuel : seul le vivant choisi quitte le bac, actif ou au repos, sans décès ni double débit",async()=>{
 const migration=read("20261217112000_kq_bed_individual_relocation").replace(
  "at_time:=clock_timestamp();","at_time:=public.fixture_storage_now();");
 await db.exec(migration);
 await db.exec(migration); // DDL replay does not rename wrappers twice.
 const [owner,neighbor,card,run]=[randomUUID(),randomUUID(),randomUUID(),randomUUID()];
 const code="relocate-one-fixture",at=new Date().toISOString();
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[at]);
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
 for(const id of [owner,neighbor]){
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,
   {...layout,zones:[{...zones[0],buddieCode:code},zones[1]]}]);
  await call(fill,undefined,id);
 }
 await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,'bac',$3,$4,$5,70,$5)`,[run,owner,card,{warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
     warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code},at]);
 const worms={
  animals:[{id:7,age:2,stage:"juvenile",layer:0,health:67},{id:8,age:19,stage:"adult",layer:1,health:83},
   {id:9,age:20,stage:"adult",layer:2,health:87}],
  serial:9,births:8,deaths:6,cooldown:3,
 };
 const springs={
  animals:[{id:4,age:2,stage:"juvenile",layer:0,health:77,activity:"refuge"},
   {id:5,age:19,stage:"adult",layer:1,health:88,activity:"litter"},
   {id:6,age:20,stage:"adult",layer:2,health:89,activity:"litter"}],
  serial:6,births:5,deaths:4,cooldown:3,
 };
 const gallery=[{id:"0-0",guild:"epigeic",actorId:8,x1:.2,y1:.1,x2:.27,y2:.133,progress:1,open:1,inherited:false}];
 await db.query(`UPDATE kq_bed_habitat_history SET worm_life=$2,arthropod_life=$3,
  gallery_segments=$4,since=$5,pockets='{"water":[66,67,68],"worms":[1,1,1],"springtails":[1,1,1],"woodlice":[0,0,0]}'
  WHERE run_id=$1`,[run,{epigeic:worms},{springtails:springs},JSON.stringify(gallery),at]);
 await db.query("UPDATE kq_living_beds SET worm_points=5,spring_points=4 WHERE user_id=$1",[owner]);
 const readBed=(id=owner)=>call(undefined,null,id);
 const snapshot=async()=> (await readBed()).livingSoil!.beds.bac;
 const before=await readBed(),rev=before.livingSoil!.beds.bac.revision;
 expect(before.livingSoil).toHaveProperty("individualFaunaRelocation",true);
 const command={action:"bed-fauna-relocate-one",zoneId:"bac",expectedRevision:rev,kind:"epigeic",individualId:8};
 const key=randomUUID();
 const raw=async()=> (await db.query<{worms:typeof worms;springs:typeof springs;gallery:typeof gallery}>(`SELECT
  worm_life->'epigeic' worms,arthropod_life->'springtails' springs,gallery_segments gallery FROM kq_bed_habitat_history WHERE run_id=$1`,[run])).rows[0];
 await expect(call({...command,individualId:"8"},undefined,owner)).rejects.toThrow("kq_medium_invalid");
 await expect(call({...command,individualId:2147483648},undefined,owner)).rejects.toThrow("kq_medium_invalid");
 await expect(call({...command,zoneId:"table"},undefined,owner)).rejects.toThrow("kq_bed_unavailable");
 await expect(call({...command,expectedRevision:(await readBed(neighbor)).livingSoil!.beds.bac.revision},undefined,neighbor))
  .rejects.toThrow("kq_bed_relocate_individual");
 await expect(call({...command,individualId:16},undefined,owner)).rejects.toThrow("kq_bed_relocate_individual");
 expect(await raw()).toEqual({worms,springs,gallery});
 expect((await readBed()).livingSoil!.mulchWorkMinutes).toBe(before.livingSoil!.mulchWorkMinutes);
 const replayConnection=native?concurrent():null;
 const moved=replayConnection?(await Promise.all([
  call(command,key,owner),call(command,key,owner,replayConnection),
 ]).then(([left,right])=>{expect(left).toEqual(right);return left;})):await call(command,key,owner);
 const after=moved.livingSoil!.beds.bac;
 const kept={...worms,animals:[worms.animals[0],worms.animals[2]]};
 expect(await raw()).toEqual({worms:kept,springs,gallery});
 expect(after.colonies).toMatchObject({worms:{points:4},springtails:{points:4}});
 expect(moved.cashCents).toBe(before.cashCents);
 expect(moved.livingSoil!.mulchWorkMinutes).toBe(before.livingSoil!.mulchWorkMinutes!-30);
 expect(after.revision).toBe(rev+1);
 expect((await snapshot()).colonies?.habitat?.wormLife?.epigeic?.animals.map(a=>a.id)).toEqual([7,9]);
 expect((await call(command,key,owner)).livingSoil!.mulchWorkMinutes).toBe(moved.livingSoil!.mulchWorkMinutes);
 await expect(call({...command,individualId:9},key,owner)).rejects.toThrow("kq_medium_replay");
 await expect(call(command,randomUUID(),owner)).rejects.toThrow("kq_bed_plan_changed");
 await expect(call({...command,expectedRevision:after.revision},randomUUID(),owner)).rejects.toThrow("kq_bed_relocate_individual");
 const another=await call({...command,expectedRevision:after.revision,individualId:9},undefined,owner);
 const last=another.livingSoil!.beds.bac;
 await expect(call({...command,expectedRevision:last.revision,individualId:7},undefined,owner)).rejects.toThrow("kq_bed_relocate_last");
 expect((await raw()).worms).toEqual({...worms,animals:[worms.animals[0]]});
 expect((await readBed()).livingSoil!.mulchWorkMinutes).toBe(moved.livingSoil!.mulchWorkMinutes!-30);
 expect((await db.query<{n:number}>(`SELECT count(*)::int n FROM kq_bed_timeline
  CROSS JOIN LATERAL jsonb_array_elements(events) e
  WHERE user_id=$1 AND zone_id='bac' AND e->>'kind'='relocate' AND e->>'detail'='epigeic:8'`,[owner])).rows[0].n).toBe(1);

 // Enter the exact persisted rest state without moving any other participant.
 await finish(run);
 await db.query(`UPDATE fixture_storage_clock SET at_time=greatest(at_time,
  (SELECT closed_at FROM kq_bed_habitat_history WHERE run_id=$1))`,[run]);
 const justClosed=await snapshot();
 expect(justClosed.careDue).toBe(true);
 await expect(call({...command,expectedRevision:justClosed.revision,kind:"springtails",individualId:5},undefined,owner))
  .rejects.toThrow("kq_bed_plan_changed");
 await call({action:"bed-tidy",zoneId:"bac",expectedRevision:justClosed.revision,cover:false},undefined,owner);
 const restBefore=await readBed();
 const restCommand={...command,expectedRevision:restBefore.livingSoil!.beds.bac.revision,kind:"springtails",individualId:5};
 const restAfter=await call(restCommand,undefined,owner);
 expect(await raw()).toEqual({worms:{...worms,animals:[worms.animals[0]]},springs:{...springs,animals:[springs.animals[0],springs.animals[2]]},gallery});
 expect(restAfter.livingSoil!.beds.bac.colonies).toMatchObject({worms:{points:last.colonies?.worms.points},springtails:{points:3}});
 expect(restAfter.cashCents).toBe(restBefore.cashCents);
 expect(restAfter.livingSoil!.mulchWorkMinutes).toBe(restBefore.livingSoil!.mulchWorkMinutes!-30);
 expect((await db.query<{b:boolean}>(`SELECT has_function_privilege('authenticated','public.rpc_kq_medium(uuid,uuid,jsonb)','execute') b`)).rows[0].b).toBe(false);
},60000);

it("retrait de groupe PBI : réservé à la vraie dose au bon jour, et le reçu ne débite qu’une fois",async()=>{
 const migration=read("20261217113000_kq_bed_pbi_withdrawal").replace(
  "at_time:=clock_timestamp();","at_time:=public.fixture_storage_now();");
 await db.exec(migration);
 await db.exec(migration);
 // The warehouse fixture has no care service. Populate its authoritative
 // receipt relation with the already-purchased doses of this test.
 await db.exec(`CREATE TABLE IF NOT EXISTS public.kq_care_interventions(user_id uuid,request_key uuid,
  run_id uuid,product_code text,PRIMARY KEY(user_id,request_key));`);
 const [owner,card,neighborCard,run,neighbor,a,b,pending,hidden,legacy,unbacked]=Array.from({length:11},()=>randomUUID());
 const at=new Date().toISOString(),code="pbi-withdraw-fixture",neighborCode="pbi-withdraw-neighbor",product="CARE-ORIUS";
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[at]);
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2),($3,$4)",[card,code,neighborCard,neighborCode]);
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents,created_at) VALUES($1,200000,$2::timestamptz-interval '100 hours')",[owner,at]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,
  {...layout,zones:[{...zones[0],buddieCode:code},{...zones[1],buddieCode:neighborCode,optionCodes:["SIM-SUBSTRATE-01"]}]}]);
 for(const id of ["bac","table"])await call({...fill,zoneId:id},undefined,owner);
 const clock=(await db.query<{day:number}>(`SELECT 1+floor(public.kq_game_elapsed_seconds(
  coalesce(c.business_started_at,w.created_at),public.fixture_storage_now(),public.rpc_kq_incident_clock_cutover())/14400)::int AS day
  FROM public.kq_equipment_wallets w LEFT JOIN public.kq_commerce_accounts c USING(user_id) WHERE w.user_id=$1`,[owner])).rows[0].day;
 expect(clock).toBeGreaterThan(11);
 const releaseDay=clock-10;
 const cohort=(receipt:string,zoneId:string)=>({version:2,receipt,zoneId,code:product,day:releaseDay,
  energy:80,fedDays:6,developed:10,foodBudgetVersion:1,foodLimited:true});
 const focus=(id:string,zoneId:string)=>({id,zoneId,cause:"THRIPS",pressure:23,appearedDay:releaseDay-1,lastDay:clock,
  isolationUntil:-1,protectUntil:releaseDay+3,trend:"stable",permanent:{yieldLoss:1,qualityLoss:2,cbdLoss:0,terpeneLoss:0},recoverableStress:4});
 const intervention=(key:string,incidentId:string,effect:string)=>({
  id:`${key}:${incidentId}`,incidentId,action:product,day:releaseDay,dueDay:releaseDay+2,effect,
 });
 const brood={...cohort(a,"bac"),energy:0,parentEndedDay:clock-1,broodDay:clock-4,broodProgress:4,broodEnergy:71};
 const simulation={version:1,day:clock,lastGeneratedId:0,incidents:[focus("focal","bac")],
  interventions:[intervention(a,"focal","effective"),intervention(pending,"focal","effective"),
   intervention(legacy,"focal","effective"),intervention(unbacked,"focal","effective")],
  unfocusedInterventions:[
   {id:b+":sector",target:{zoneId:"bac",x:0,y:0},action:product,day:releaseDay,dueDay:releaseDay+2,order:1,effect:"unmatched"},
   {id:pending+":sector",target:{zoneId:"bac",x:0,y:0},action:product,day:clock,dueDay:clock+2,order:2,effect:"pending"},
  ],
  pbiCohorts:[brood,cohort(b,"bac"),cohort(pending,"bac"),
   {...cohort(legacy,"bac"),version:1,developed:6,foodBudgetVersion:undefined,foodLimited:undefined},cohort(unbacked,"bac")],
 };
 const neighborSimulation={...simulation,incidents:[focus("neighbor","table")],
  interventions:[intervention(hidden,"neighbor","effective")],unfocusedInterventions:undefined,pbiCohorts:[cohort(hidden,"table")]};
 for(const [id,zone,active] of [[run,"bac",simulation],[neighbor,"table",neighborSimulation]] as const){
  const state={warehouse:{version:2,zoneId:zone,activeAreaM2:1,preparationVersion:2},warehousePreparations:{[zone]:{used:{}}},
   stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:zone==="bac"?code:neighborCode,incidentVersion:1,incidentSimulation:active};
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,$3,$4,$5,$6,70,$6)`,[id,owner,zone,zone==="bac"?card:neighborCard,state,at]);
 }
 for(const [receipt,source] of [[a,run],[b,run],[pending,run],[legacy,run],[hidden,neighbor]])await db.query(
  "INSERT INTO kq_care_interventions(user_id,request_key,run_id,product_code) VALUES($1,$2,$3,$4)",[owner,receipt,source,product]);
 await db.query(`INSERT INTO kq_warehouse_input_stock(user_id,code,quantity,issued,remaining_units)
  VALUES($1,$2,2,7,'{[5,7)}')`,[owner,product]);
 const stock=async()=> (await db.query<{quantity:number;units:string}>(`SELECT quantity::int AS quantity,remaining_units::text units
  FROM kq_warehouse_input_stock WHERE user_id=$1 AND code=$2`,[owner,product])).rows[0];
 const stored=async(id=run)=>(await db.query<{sim:typeof simulation; revision:string; whole:unknown}>(`
  SELECT state->'incidentSimulation' sim,updated_at::text revision,state-'incidentSimulation' whole FROM kq_runs WHERE id=$1`,[id])).rows[0];
 const before=await call(undefined,null,owner),driver=await stored(),other=await stored(neighbor);
 expect(before.livingSoil).toHaveProperty("pbiWithdrawal",true);
 expect(isKqIncidentState(driver.sim)).toBe(true);
 expect(isKqIncidentState(other.sim)).toBe(true);
 const zoneId="bac",expectedRevision=before.livingSoil!.beds.bac.revision,key=randomUUID();
 const command={action:"bed-pbi-withdraw",zoneId,expectedRevision,releaseKey:a};
 for(const releaseKey of [hidden,legacy,unbacked,randomUUID()]) await expect(call({...command,releaseKey},undefined,owner))
  .rejects.toThrow("kq_bed_pbi_missing");
 await expect(call({...command,releaseKey:pending},undefined,owner)).rejects.toThrow("kq_bed_pbi_pending");
 await expect(call({...command,expectedRevision:expectedRevision+1},undefined,owner)).rejects.toThrow("kq_bed_plan_changed");
 await db.query(`UPDATE fixture_storage_clock SET at_time=public.kq_game_elapsed_deadline(
  at_time,14400,public.rpc_kq_incident_clock_cutover())`);
 await expect(call(command,key,owner)).rejects.toThrow("kq_bed_plan_changed");
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[at]);
 expect((await call(undefined,null,owner)).livingSoil!.mulchWorkMinutes).toBe(before.livingSoil!.mulchWorkMinutes);
 expect(await stored()).toEqual(driver);

 const replayConnection=native?concurrent():null;
 const acted=replayConnection?(await Promise.all([
  call(command,key,owner),call(command,key,owner,replayConnection),
 ]).then(([left,right])=>{expect(left).toEqual(right);return left;})):await call(command,key,owner);
 expect(acted.cashCents).toBe(before.cashCents);
 expect(acted.livingSoil!.mulchWorkMinutes).toBe(before.livingSoil!.mulchWorkMinutes!-30);
 expect(acted.livingSoil!.beds.bac.revision).toBe(expectedRevision+1);
 const after=await stored();
 expect(after.revision).not.toBe(driver.revision);
 expect(isKqIncidentState(after.sim)).toBe(true);
 expect(after.whole).toEqual(driver.whole);
 expect(after.sim).toEqual({...driver.sim,pbiCohorts:driver.sim.pbiCohorts.map((x,i)=>{
  if(i) return x;
  const {foodLimited,...previous}=brood;
  expect(foodLimited).toBe(true);
  return {...previous,energy:0,broodEnergy:0,endedDay:clock,endReason:"removed"};
 })});
 expect(await stored(neighbor)).toEqual(other);
 expect((await call(command,key,owner)).livingSoil!.mulchWorkMinutes).toBe(acted.livingSoil!.mulchWorkMinutes);
 await expect(call({...command,releaseKey:b},key,owner)).rejects.toThrow("kq_medium_replay");
 await expect(call({...command,expectedRevision:expectedRevision+1},undefined,owner)).rejects.toThrow("kq_bed_pbi_missing");
 expect((await db.query<{ok:boolean}>("SELECT rpc_kq_settle_incidents($1,$2) ok",[owner,JSON.stringify([
  {id:run,updatedAt:driver.revision,simulation:driver.sim},{id:neighbor,updatedAt:other.revision,simulation:other.sim},
 ])])).rows[0].ok).toBe(false); // A pre-removal settlement cannot resurrect the cohort.

 const blind=await call({...command,releaseKey:b,expectedRevision:expectedRevision+1},undefined,owner);
 expect(blind.cashCents).toBe(acted.cashCents);
 expect((await stored()).sim.pbiCohorts[1]).toMatchObject({receipt:b,energy:0,endedDay:clock,parentEndedDay:clock,endReason:"removed"});
 expect((await stored()).sim.pbiCohorts[1]).not.toHaveProperty("broodEnergy");
 expect(isKqIncidentState((await stored()).sim)).toBe(true);
 expect(await stock()).toEqual({quantity:2,units:"{[5,7)}"});
 expect((await db.query<{receipts:number}>("SELECT count(*)::int receipts FROM kq_care_interventions WHERE user_id=$1",[owner])).rows[0].receipts).toBe(5);
 expect((await db.query<{n:number}>(`SELECT count(*)::int n FROM kq_bed_timeline
  CROSS JOIN LATERAL jsonb_array_elements(events) e
  WHERE user_id=$1 AND zone_id='bac' AND e->>'kind'='relocate' AND e->>'detail'='pbi'`,[owner])).rows[0].n).toBe(2);
 expect((await db.query<{b:boolean}>(`SELECT has_function_privilege('authenticated','public.rpc_kq_medium(uuid,uuid,jsonb)','execute') b`)).rows[0].b).toBe(false);
},60000);

it("une famille déplacée au complet ne renaît pas sans apport et se réintroduit en culture ou au repos",async()=>{
 const migration=read("20261217114000_kq_bed_fauna_vacancy");
 await db.exec(migration);
 await db.exec(migration);
 const [owner,card,run,nextRun]=[randomUUID(),randomUUID(),randomUUID(),randomUUID()];
 const code="vacate-fauna-fixture",at=new Date().toISOString();
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[at]);
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,
  {...layout,zones:[{...zones[0],buddieCode:code},zones[1]]}]);
 await call(fill,undefined,owner);
 const readBed=()=>call(undefined,null,owner);
 const bed=async()=> (await readBed()).livingSoil!.beds.bac;
 await call({action:"bed-mulch",zoneId:"bac",material:"garden-greens",origin:"collect",expectedRevision:(await bed()).revision,
   expectedCents:0,expectedMinutes:90},undefined,owner);
 const sow=(id:string)=>db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,'bac',$3,$4,public.fixture_storage_now(),70,public.fixture_storage_now())`,[id,owner,card,{
  warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},warehousePreparations:{bac:{used:{}}},
  stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code}]);
 await sow(run);
 const families=["epigeic","endogeic","anecic","springtails","woodlice"] as const;
 const family=(id:number,layer:number)=>({animals:[{id,age:30,stage:"adult",layer,health:90,activity:"refuge"}],
  serial:id,births:2,deaths:0,cooldown:3});
 const [epigeic,endogeic,anecic,springtails,woodlice]=families.map((_,i)=>family(7+i,i%3));
 const gallery=[{id:"vacancy-0",guild:"epigeic",actorId:7,x1:.2,y1:.1,x2:.27,y2:.133,progress:1,open:1,inherited:false}];
 await db.query(`UPDATE kq_bed_habitat_history SET worm_life=$2,arthropod_life=$3,
  gallery_segments=$4,since=$5,water_last=68,pockets='{"water":[66,67,68],"worms":[1,1,1],"springtails":[1,0,0],"woodlice":[0,1,0]}'
  WHERE run_id=$1`,[run,{epigeic,endogeic,anecic},{springtails,woodlice},JSON.stringify(gallery),at]);
 await db.query(`UPDATE kq_living_beds SET worm_points=4,spring_points=4,woodlouse_points=4 WHERE user_id=$1`,[owner]);
 const initial=await readBed();
 expect(initial.livingSoil).toHaveProperty("canVacateFauna",true);
 if(process.env.KQ_TEST_HABITANTS_HTTP_BROWSER==="1"){
  rehearsal.now=at;
  rehearsal.session.mockResolvedValue({customerId:owner,customer:{email:"fauna-fixture@example.test"}});
  rehearsal.client.mockReturnValue({
   rpc:async(name:string,args:{p_user_id:string;p_request_key:string|null;p_command:object})=>{
    if(args.p_user_id!==owner)throw Error("Not the isolated fixture account");
    try{
     if(name==="rpc_kq_medium")return {data:await call(args.p_command,args.p_request_key,owner),error:null};
     if(name==="rpc_kq_warehouse_care_orders")return {data:(await db.query<{x:unknown}>(
      "SELECT public.rpc_kq_warehouse_care_orders($1,$2) x",[owner,args.p_command])).rows[0].x,error:null};
     throw Error("Unexpected RPC: "+name);
    }catch(error){return {data:null,error:{message:String(error)}};}
   },
   // This scenario owns only one active run and has no PBI release.
   from:(table:string)=>{
    if(table!=="kq_runs")throw Error("Unexpected table: "+table);
    const query={select:()=>query,eq:()=>query,is:()=>query,limit:async()=>({data:[],error:null})};
    return query;
   },
  });
  await db.exec("BEGIN");
  try{
   const writes=await exerciseMediumOnPhone(["bed-fauna-relocate-one","bed-fauna-reseed"],{KQ_TEST_VACATE_ONLY:"1"});
   expect(writes.map(x=>[x.action,x.status])).toEqual([["bed-fauna-relocate-one",200],["bed-fauna-relocate-one",200],["bed-fauna-reseed",200]]);
   expect(writes[0].key).toBe(writes[1].key);
   expect(writes[2].key).not.toBe(writes[0].key);
   const fromBrowser=await readBed();
   expect(fromBrowser.cashCents).toBe(initial.cashCents-750);
   expect(fromBrowser.livingSoil!.mulchWorkMinutes).toBe(initial.livingSoil!.mulchWorkMinutes!-30);
   expect(fromBrowser.livingSoil!.beds.bac.colonies).toMatchObject({observation:{epigeic:"tracked"},
    habitat:{gallerySegments:gallery,wormLife:{epigeic:{animals:[{id:8},{id:9}],serial:9,deaths:0}}}});
   console.log("Habitants téléphone → route HTTP → SQL : 30 min une seule fois, 7,50 € de jeu à la réintroduction, galeries et historique conservés.");
  }finally{
   await db.exec("ROLLBACK");
  }
 }
 const key=randomUUID();
 const remove={action:"bed-fauna-relocate-one",zoneId:"bac",expectedRevision:(await bed()).revision,kind:"epigeic",individualId:7};
 const removed=await call(remove,key,owner);
 expect(removed.cashCents).toBe(initial.cashCents);
 expect(removed.livingSoil!.mulchWorkMinutes).toBe(initial.livingSoil!.mulchWorkMinutes!-30);
 expect((await call(remove,key,owner)).livingSoil!.mulchWorkMinutes).toBe(removed.livingSoil!.mulchWorkMinutes);
 expect((await bed()).colonies).toMatchObject({observation:{epigeic:"vacated",endogeic:"tracked"},
  habitat:{wormLife:{epigeic:{animals:[],serial:7,births:2,deaths:0,relocatedEmpty:true}}},
  worms:{points:0,status:"absent"}});
 const raw=async()=> (await db.query<{worm_points:number;spring_points:number;woodlouse_points:number;gallery:unknown}>(
  `SELECT worm_points,spring_points,woodlouse_points,h.gallery_segments gallery
     FROM kq_living_beds JOIN kq_bed_habitat_history h USING(user_id,zone_id) WHERE user_id=$1`,[owner])).rows[0];
 expect(await raw()).toEqual({worm_points:0,spring_points:4,woodlouse_points:4,gallery});
 // Test both ecology reducers, without mutating the bed's previous deaths or births.
 const steps=await db.query<{worm:unknown;bug:unknown}>(`SELECT
  public.kq_worm_life_step($1,'epigeic',68,true,1,false) worm,
  public.kq_bed_arthropod_step($1,'springtails',ARRAY[68,68,68],true,1,false) bug`,
   [{...epigeic,animals:[],relocatedEmpty:true}]);
 expect(steps.rows[0].worm).toEqual({...epigeic,animals:[],relocatedEmpty:true});
 expect(steps.rows[0].bug).toEqual(steps.rows[0].worm);
 const active={action:"bed-fauna-reseed",zoneId:"bac",kind:"epigeic",expectedRevision:(await bed()).revision,
  expectedCents:750,expectedMinutes:0,placement:{x:819,y:266,layer:0}};
 const activeKey=randomUUID(),rescued=await call(active,activeKey,owner);
 expect(rescued.cashCents).toBe(removed.cashCents-750);
 expect((await call(active,activeKey,owner)).cashCents).toBe(rescued.cashCents);
 expect((await bed()).colonies).toMatchObject({observation:{epigeic:"tracked"},worms:{points:3},habitat:{
  wormLife:{epigeic:{animals:[{id:8,release:active.placement},{id:9,release:active.placement}],serial:9,births:2,deaths:0}}}});
 expect((await bed()).colonies?.habitat?.wormLife?.epigeic).not.toHaveProperty("relocatedEmpty");
 expect((await raw()).gallery).toEqual(gallery);

 await finish(run);
 await db.query(`UPDATE fixture_storage_clock SET at_time=greatest(at_time,
  (SELECT closed_at FROM kq_bed_habitat_history WHERE run_id=$1))`,[run]);
 await call({action:"bed-tidy",zoneId:"bac",expectedRevision:(await bed()).revision,cover:true},undefined,owner);
 for(const [kind,id] of [["springtails",10],["woodlice",11],["endogeic",8],["anecic",9]] as const) {
  await call({...remove,expectedRevision:(await bed()).revision,kind,individualId:id},undefined,owner);
 }
 expect((await bed()).colonies).toMatchObject({observation:{
  epigeic:"tracked",endogeic:"vacated",anecic:"vacated",springtails:"vacated",woodlice:"vacated"}});
 expect(await raw()).toMatchObject({spring_points:0,woodlouse_points:0});
 await expect(call({action:"bed-woodlice",zoneId:"bac",expectedRevision:(await bed()).revision},undefined,owner))
  .rejects.toThrow("kq_bed_woodlouse_habitat"); // First introduction cannot bypass a deliberate reseed.
 for(const [kind,id,cents,minutes] of [["springtails",10,450,0],["woodlice",11,0,30]] as const) {
  const prior=await readBed(),reseedKey=randomUUID();
  const cmd={action:"bed-arthropod-reseed",kind,zoneId:"bac",expectedRevision:prior.livingSoil!.beds.bac.revision,
   expectedCents:cents,expectedMinutes:minutes};
  const settled=await call(cmd,reseedKey,owner);
  expect(settled.cashCents).toBe(prior.cashCents-cents);
  expect(settled.livingSoil!.mulchWorkMinutes).toBe(prior.livingSoil!.mulchWorkMinutes!-minutes);
  expect((await call(cmd,reseedKey,owner)).cashCents).toBe(settled.cashCents);
  expect((await bed()).colonies?.habitat?.arthropodLife?.[kind]).toMatchObject({
   animals:[{id:id+1},{id:id+2}],serial:id+2,births:2,deaths:0});
  expect((await bed()).colonies?.habitat?.arthropodLife?.[kind]).not.toHaveProperty("relocatedEmpty");
 }
 await call({action:"bed-worms",zoneId:"bac",expectedRevision:(await bed()).revision,expectedCents:750,guild:"endogeic"},undefined,owner);
 await sow(nextRun);
 await db.query(`UPDATE fixture_storage_clock SET at_time=greatest(at_time,
  (SELECT since FROM kq_bed_habitat_history WHERE run_id=$1))`,[nextRun]);
 expect((await bed()).colonies).toMatchObject({observation:{endogeic:"tracked",anecic:"vacated",springtails:"tracked",woodlice:"tracked"},
  habitat:{wormLife:{endogeic:{serial:10,animals:[{id:9},{id:10}],deaths:0},anecic:{animals:[],deaths:0,relocatedEmpty:true}}}});

 for(const file of ["20261216205000_kq_root_magnesium_receipts","20261218090000_kq_bed_transaction_integrity"])
  await db.exec(read(file).replaceAll("clock_timestamp()","public.fixture_storage_now()"));

 // A relocation settles the whole habitat at the same instant, including the
 // symbiosis that has advanced since the last saved slot.
 await db.exec(read("20261218090001_kq_bed_relocation_mycorrhiza"));
 await db.query("UPDATE kq_runs SET state=jsonb_set(state,'{stageIndex}','2') WHERE id=$1",[nextRun]);
 await db.query(`UPDATE kq_bed_habitat_history SET pockets='{"water":[70,70,70]}',
  mycorrhiza=jsonb_build_object('runId',run_id,'appliedAt',since,'state','established',
    'progress',5,'sampledP',0,'eligibleP',0,'mobilizedP',0) WHERE run_id=$1`,[nextRun]);
 await db.query(`UPDATE fixture_storage_clock SET at_time=(SELECT kq_game_elapsed_deadline(since,21601,rpc_kq_game_clock_cutover())
  FROM kq_bed_habitat_history WHERE run_id=$1)`,[nextRun]);
 const projected=await bed();
 expect(projected.mycorrhiza?.progress).toBe(6);
 const moveKey=randomUUID(),move={...remove,kind:"endogeic",individualId:9,expectedRevision:projected.revision};
 await call(move,moveKey,owner);
 expect((await bed()).mycorrhiza).toEqual(projected.mycorrhiza);
 await call(move,moveKey,owner);
 expect((await bed()).mycorrhiza).toEqual(projected.mycorrhiza);
 expect((await bed()).colonies?.habitat?.wormLife?.endogeic?.animals.map(a=>a.id)).toEqual([10]);
},60000);

it("conserve les quatre ressources du bac au fil des cultures", async () => {
 await db.exec(read("20261218091000_kq_bed_resource_ledger"));
 const { exerciseResourceLedger } = await import("./kq-resource-ledger-fixture");
 await exerciseResourceLedger(db,layout,native ? concurrent : undefined);
},60000);

it("relie le carbone des deux apports, la litière, les organismes et le coût de la symbiose",async()=>{
 await db.exec(read("20261218092000_kq_bed_food_web"));
 await db.exec(read("20261219150000_kq_bed_feeding_readout"));
 await db.exec(read("20261219160000_kq_bed_bacteria"));
 await db.exec(read("20261219165000_kq_bed_activity_review"));
 const {exerciseFoodWeb}=await import("./kq-bed-food-web-fixture");
 await exerciseFoodWeb(db);
},60000);

it("ralentit la restitution à sec, protège le dépôt et immobilise les 12 N d’entretien",async()=>{
 const {exerciseReactiveTopdress}=await import("./kq-resource-ledger-fixture");
 await exerciseReactiveTopdress(db,layout);
},60000);

it("avance un seul P déjà en réserve pour le besoin restant au rattrapage",async()=>{
 const {exerciseMycoLedger}=await import("./kq-resource-ledger-fixture");
 await exerciseMycoLedger(db,layout);
},60000);

it("ajuste une seule fois les quatre prélèvements au couvert au prochain bilan",async()=>{
 await db.exec(read("20261218195000_kq_plant_root_stage_demand"));
 const {exercisePlantRootDemand}=await import("./kq-plant-root-demand-fixture");
 await exercisePlantRootDemand(db,layout);
},60000);

it("ollas par zone · surface, devis, pose, débit fini et complément sans double débit",async()=>{
 await db.exec(read("20261219140000_kq_zone_ollas").replaceAll("clock_timestamp()","public.fixture_storage_now()"));
 await db.exec(read("20261219170000_kq_zone_olla_review"));
 const card=randomUUID(),code="zone-olla-6";
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
 const owner=randomUUID(),key=randomUUID(),at=new Date().toISOString();
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[at]);
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,{...layout,zones:[{...zones[0],buddieCode:code},{...zones[1],optionCodes:zones[0].optionCodes}]}]);
 await call(fill,undefined,owner);
 const initial=await call({...fill,zoneId:"table"},undefined,owner);
 for(const [area,expected] of [[1,[2,1,1,1]],[5,[10,5,3,2]],[10,[20,10,5,4]]] as const){
  const offers=(await db.query<{v:{units:number}[]}>("select kq_zone_olla_offers($1) v",[area])).rows[0].v;
  expect(offers.map(a=>a.units)).toEqual(expected);
 }
 const cmd={action:"bed-olla-install",litres:6,x:450,zoneId:"bac",expectedCents:2600,expectedRevision:initial.livingSoil!.beds.bac.revision};
 expect(parseKqMediumRequest({...cmd,requestKey:key})?.command).toEqual(cmd);
 await expect(call({...cmd,expectedCents:1},undefined,owner)).rejects.toThrow("kq_medium_price");
 await call(cmd,key,owner);
 const installed=await call(cmd,key,owner);
 expect(installed.cashCents).toBe(initial.cashCents-2600);
 expect(installed.zoneOllas!.table.installed).toBeNull();
 expect(installed.zoneOllas!.bac.installed).toMatchObject({units:1,remainingMl:0});
 const run=randomUUID();
 await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,'bac',$3,$4,$5,75,$5)`,[run,owner,card,{warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
     warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code},at]);
 const readZone=()=>call(undefined,null,owner);
 const refill=async()=>call({action:"bed-olla-refill",zoneId:"bac",expectedRevision:(await readZone()).livingSoil!.beds.bac.revision},undefined,owner);
 await db.query("UPDATE fixture_storage_clock SET at_time=now()+interval '1 minute'");
 const water=async()=>Number((await db.query<{w:number}>("select kq_bed_habitat_water(r,fixture_storage_now()) w from kq_runs r where id=$1",[run])).rows[0].w);
 const before=await water();
 expect((await refill()).zoneOllas!.bac.installed!.remainingMl).toBe(6000);
 expect(await water()).toBeCloseTo(before,2);
 await db.exec("UPDATE fixture_storage_clock SET at_time=at_time+interval '2 hours'");
 const partial=(await readZone()).zoneOllas!.bac.installed!.remainingMl;
 expect(partial).toBeLessThan(6000);expect(partial).toBeGreaterThan(0);
 expect((await readZone()).zoneOllas!.bac.installed!.remainingMl).toBe(partial);
 const midway=await water();
 expect(midway).toBeGreaterThan(62);
 await refill();
 expect(await water()).toBeCloseTo(midway,2);
 expect(Number((await db.query<{s:number}>("select ceil(supplied) s from kq_zone_ollas where user_id=$1",[owner])).rows[0].s)).toBe(12000-partial);
 // The final minutes of a small reserve still belong to the interval
 // *before* a refill. Its habitat sample must match the one seen by a reader.
 for(const close of ["refill","finish","delete"] as const){
  await db.exec("BEGIN");
  try{
   await db.exec(`DO $$DECLARE f text:=pg_get_functiondef('public.kq_bed_habitat_checkpoint()'::regprocedure);
    BEGIN EXECUTE replace(f,'clock_timestamp()','public.fixture_storage_now()'); END $$;`);
   await db.query("update kq_zone_ollas set remaining=330 where user_id=$1",[owner]);
   await db.query(`update fixture_storage_clock set at_time=(select kq_game_elapsed_deadline(
    since,(slot+1)*21600+1,rpc_kq_game_clock_cutover()) from kq_bed_habitat_history where run_id=$1)`,[run]);
   const projection=(await db.query<{water:number;slot:number}>(`select (p).water_last water,(p).slot slot from (
    select kq_bed_habitat_project(h,r,coalesce((b.mix#>>'{profile,air}')::int,50),fixture_storage_now()) p
    from kq_bed_habitat_history h join kq_runs r on r.id=h.run_id
    join kq_living_beds b on b.active_run=r.id where r.id=$1) a`,[run])).rows[0];
   const shown=(await readZone()).zoneOllas!.bac.installed!.remainingMl;
   if(close==="delete")await db.query("delete from kq_runs where id=$1",[run]);
   else if(close==="finish")await finish(run);
   else await refill();
   const persisted=(await db.query<{water:number;slot:number}>("select water_last water,slot from kq_bed_habitat_history where run_id=$1",[run])).rows[0];
   const settled=(await readZone()).zoneOllas!.bac.installed!.remainingMl;
   expect(shown).toBeLessThan(330);
   expect(persisted).toEqual(projection);
   expect(settled).toBe(close==="refill"?6000:shown);
  }finally{await db.exec("ROLLBACK");}
 }
 // Compare the same 24 hours in 15-minute steps. Count the initial refill too.
 const gestures=async(equipped:boolean)=>{
  await db.exec("BEGIN");
  try{
   if(!equipped)await db.query("delete from kq_zone_ollas where user_id=$1",[owner]);
   await db.query("update kq_runs set warehouse_water_percent=75,warehouse_water_at=fixture_storage_now() where id=$1",[run]);
   let taps=equipped?1:0;
   for(let i=0;i<96;i++){
    await db.exec("update fixture_storage_clock set at_time=at_time+interval '15 minutes'");
    if(await water()<=60){
     taps++;
     await db.query("update kq_runs set warehouse_water_percent=75,warehouse_water_at=fixture_storage_now() where id=$1",[run]);
    }
   }
   return taps;
  }finally{await db.exec("ROLLBACK");}
 };
 const manual=await gestures(false),assisted=await gestures(true);
 console.log("24 h, gestes sans / avec ollas",manual,assisted);
 expect(assisted).toBeLessThan(manual);
 await db.exec("UPDATE fixture_storage_clock SET at_time=at_time+interval '100 hours'");
 expect((await readZone()).zoneOllas!.bac.installed!.remainingMl).toBe(0);
},60000);

it("débite la réserve commune à partir de la vraie croissance au repos, puis la conserve au semis",async()=>{
 const migration="20261220123806_kq_shared_mineral_rest";
 await db.exec(read(migration));
 await db.exec(read("20261220131635_kq_companion_mineral_root_order"));
 await db.exec(read("20261220132025_kq_companion_mineral_retained_growth"));
 await db.exec(read("20261220132208_kq_companion_minerals_rest_worker"));
 await db.exec(read("20261220132816_kq_companion_mineral_cutover"));
 await db.exec(read("20261220132923_kq_companion_mineral_credit_order"));
 await db.exec(read("20261221111000_kq_companion_uptake_reading"));
 const saved=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
 const anchor=new Date(Date.now()-10*86_400_000).toISOString();
 const next=(n:number)=>db.query<{t:string}>(`select public.kq_game_elapsed_deadline($1,$2*14400,
   public.rpc_kq_game_clock_cutover())::text t`,[anchor,n]).then(r=>r.rows[0].t);
 const owner=randomUUID(), buddy=randomUUID(), oldRun=randomUUID(), basil=randomUUID(), pot=randomUUID();
 const snapshot=()=>db.query<{j:import("../kq-bed-resources").KqBedResources}>(
  "SELECT resource_ledger j FROM kq_living_beds WHERE user_id=$1 AND zone_id='bac'",[owner]).then(r=>r.rows[0].j);
 const settle=(t:string,session=db)=>session.query<{v:{status:string;ticks:number}}>(
  "SELECT kq_settle_rest_companion_minerals_v1($1,'bac',$2) v",[owner,t]).then(r=>r.rows[0].v);
 async function clock(t:string){await db.query("UPDATE fixture_storage_clock SET at_time=$1",[t]);}
 const setBuddie=()=>db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[buddy,"companion-mineral-recipe"]);
 const runState=(plantedAt:string)=>({stageIndex:1,phase:"prepare",varietyCode:"companion-mineral-recipe",
   warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
   warehousePreparations:{bac:{used:{}}},cultureCycle:{rootNitrogenVersion:1,rootPKVersion:1,rootMgVersion:1,plantedAt,
   events:Array.from({length:5},()=>({status:"upcoming"}))}});
 const start=(id:string,t:string)=>db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,
   started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,'bac',$3,$4,$5,70,$5)`,[id,owner,buddy,runState(t),t]);
 const greenery={id:basil,species:"basil",position:0,container:"bed",plantedAt:anchor,age:1,biomass:17,water:null,
  stage:"seedling",flowers:0,cover:15,roots:14};
 try{
  await clock(anchor); await setBuddie();
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,250000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)",[owner,
   {...layout,zones:[{...zones[0],buddieCode:"companion-mineral-recipe"},zones[1]]}]);
  await db.query("INSERT INTO kq_living_beds(user_id,zone_id,reserve,area) VALUES($1,'bac',4,1)",[owner]);
  await start(oldRun,anchor);
  await db.query("UPDATE kq_runs SET status='completed' WHERE id=$1",[oldRun]);
  await db.query(`UPDATE kq_bed_habitat_history SET closed_at=$2,rest_anchor_at=$2,rest_slot=0,rest_anchor_slot=0,
   water_last=70,air_last=58,pockets='{"water":[70,70,70]}' WHERE user_id=$1 AND zone_id='bac'`,[owner,anchor]);
  await db.query(`UPDATE kq_living_beds SET companion_state=$2,companion_mineral_at=$3 WHERE user_id=$1 AND zone_id='bac'`,
   [owner,{at:anchor,sharedWater:70,sharedAir:58,fresh:0,processed:0,fragments:0,plants:[greenery,
    {...greenery,id:pot,container:"pot",position:1,water:70}]},anchor]);
  const firstDay=await next(1);
  const startedAt=new Date((Date.parse(anchor)+Date.parse(firstDay))/2).toISOString();
  await db.query("UPDATE kq_living_beds SET companion_mineral_started_at=$2 WHERE user_id=$1 AND zone_id='bac'",[owner,startedAt]);
  const startStock=await snapshot(), target=await next(3);
  await clock(target);
  const a=await settle(target);
  expect(a).toMatchObject({status:"ok",ticks:3});
  const after=await snapshot();
  expect(after.companionUptake!.n).toBeGreaterThan(0);
  expect(after.available.n+after.companionUptake!.n).toBe(startStock.available.n);
  const {rows:[receipts]}=await db.query<{r:{plants:{id:string}[]}[]}>(`SELECT jsonb_agg(receipt ORDER BY at_time) r
   FROM kq_bed_companion_mineral_receipts WHERE user_id=$1`,[owner]);
  expect(receipts.r.flatMap(x=>x.plants).every(x=>x.id===basil)).toBe(true);
  expect(receipts.r[0].plants).toEqual([]);
  const visual=async(id:string)=>(await db.query<{v:import("../kq-medium-recipes").KqLivingBed["companionMineralReading"]}>(`
   SELECT (public.kq_living_bed_snapshot($1)#>'{beds,bac,companionMineralReading}') v`,[id])).rows[0].v;
  const observed=await visual(owner);
  expect(Date.parse(observed!.at)).toBe(Date.parse(target));
  expect(observed!.plants).toEqual(receipts.r.at(-1)!.plants.map(p=>({id:p.id,taken:(p as {taken?:unknown}).taken})));
  expect(observed!.plants.some(p=>p.id===pot)).toBe(false);
  expect(await visual(randomUUID())).toBeNull();
  const access=(await db.query<{player:boolean;service:boolean;table_read:boolean}>(`
    SELECT has_function_privilege('authenticated','public.kq_living_bed_snapshot(uuid)','EXECUTE') player,
     has_function_privilege('service_role','public.rpc_kq_medium(uuid,uuid,jsonb)','EXECUTE') service,
     has_table_privilege('service_role','public.kq_bed_companion_mineral_receipts','SELECT') table_read`)).rows[0];
  expect(access).toEqual({player:false,service:true,table_read:false});
  // A later sealed empty sample suppresses the previous positive animation.
  const emptyAt=new Date(Date.parse(target)+1000).toISOString();
  await db.query("INSERT INTO kq_bed_companion_mineral_receipts VALUES($1,'bac',$2,$3)",[owner,emptyAt,{version:1,plants:[]}]);
  expect((await visual(owner))?.plants).toEqual([]);
  await db.query("DELETE FROM kq_bed_companion_mineral_receipts WHERE user_id=$1 AND at_time=$2",[owner,emptyAt]);
  expect(await snapshot()).toEqual(after);
  if(native){
   const concurrentAt=await next(4);
   await clock(concurrentAt);
   const otherSession=concurrent();
   const paired=await Promise.all([settle(concurrentAt),settle(concurrentAt,otherSession)]);
   expect(paired.map(x=>x.ticks).sort()).toEqual([0,1]);
  }else expect(await settle(target)).toMatchObject({status:"ok",ticks:0});
  const planted=await next(5), run=randomUUID();
  await clock(planted);
  await settle(planted);
  const sealed=await snapshot();
  await db.query("UPDATE kq_living_beds SET care_due=false,residue_pending=false WHERE user_id=$1",[owner]);
  await start(run,planted);
  await db.query(`WITH guard AS MATERIALIZED(SELECT set_config('kq.culture_cycle_settling',$1::text,true))
    UPDATE kq_runs SET state=jsonb_set(state,'{cultureCycle,events,0}',$2) FROM guard WHERE id=$1::uuid`,
    [run,{status:"available",openedAt:planted,irrigation:{runId:run,zoneId:"bac",waterPercent:70}}]);
  const {rows:[first]}=await db.query<{n:{availableBefore:number}}>(`SELECT state#>'{cultureCycle,events,0,rootNitrogen}' n
    FROM kq_runs WHERE id=$1`,[run]);
  expect(first.n.availableBefore).toBe(sealed.available.n);
  expect((await snapshot()).companionUptake).toEqual(sealed.companionUptake);
  const watered=await next(6);
  await clock(watered);
  await db.query("UPDATE kq_runs SET warehouse_water_percent=73,warehouse_water_at=$2 WHERE id=$1",[run,watered]);
  const {rows:[queued]}=await db.query<{seen:boolean}>(`SELECT
   companion_state->'mineralIntervals' ? extract(epoch FROM $2::timestamptz)::text seen
   FROM kq_living_beds WHERE user_id=$1 AND zone_id='bac'`,[owner,watered]);
  expect(queued.seen).toBe(true);
  const growing=await next(7);
  await clock(growing);
  const openNext=()=>db.query(`WITH guard AS MATERIALIZED(SELECT set_config('kq.culture_cycle_settling',$1::text,true))
    UPDATE kq_runs SET state=jsonb_set(state,'{cultureCycle,events,1}',$2) FROM guard WHERE id=$1::uuid`,
    [run,{status:"available",openedAt:growing,irrigation:{runId:run,zoneId:"bac",waterPercent:70}}]);
  await openNext();
  const active=await snapshot();
  const {rows:[reports]}=await db.query<{past:{availableBefore:number}; current:{availableBefore:number}}>(`SELECT
   state#>'{cultureCycle,events,0,rootNitrogen}' past,state#>'{cultureCycle,events,1,rootNitrogen}' current
   FROM kq_runs WHERE id=$1`,[run]);
  expect(reports.past).toEqual(first.n);
  expect(active.companionUptake!.n).toBeGreaterThan(sealed.companionUptake!.n);
  expect(reports.current.availableBefore).toBeLessThan(sealed.available.n);
  await openNext();
  expect(await snapshot()).toEqual(active);
  const {exerciseMgGameTrial}=await import("./kq-mg-game-trial-fixture");
  await exerciseMgGameTrial(db,layout,anchor,next,clock);
  if(process.env.KQ_MINERAL_ACTIVATION_WITNESS){
   // Synthetic record only; no owner, zone or run identifiers are included.
   writeFileSync(process.env.KQ_MINERAL_ACTIVATION_WITNESS,JSON.stringify({
    resting:startStock, beforeSowing:sealed, active, earlierRoot:reports.past, activeRoot:reports.current,
   },null,2)+"\n");
  }
 }finally{await clock(saved);}
},60000);

// Local browser rehearsal only. Both gestures use the same lost-response test against the actual route.
async function exerciseMediumOnPhone(allowed:string[],flags:Record<string,string>){
 const {createServer}=await import("node:http");
 const {spawn}=await import("node:child_process");
 const {createRequire}=await import("node:module");
 const {once}=createRequire(import.meta.url)("node:events") as {
  once:(emitter:NodeJS.EventEmitter,event:string)=>Promise<unknown[]>;
 };
 const writes:{action:string;key:string|null;status:number}[]=[];
 const endpoint="/api/arena/placard/warehouse/medium";
 const server=createServer(async(req,res)=>{
  try{
   if(new URL(req.url??"/","http://127.0.0.1").pathname!==endpoint||!["GET","POST"].includes(req.method??"")){
    res.writeHead(404).end();return;
   }
   const write=req.method==="POST",chunks:Buffer[]=[];
   let size=0;
   for await(const c of req){size+=c.length;if(size>4096){res.writeHead(413).end();return;}chunks.push(c);}
   const body=write?Buffer.concat(chunks).toString():undefined;
   const cmd=body?JSON.parse(body):null;
   if(write&&!allowed.includes(cmd?.action)){res.writeHead(400).end();return;}
   const headers=new Headers();
   for(const [k,v] of Object.entries(req.headers))if(typeof v==="string")headers.set(k,v);
   const request=new Request("http://127.0.0.1"+req.url,{method:req.method,headers,body});
   const result=await (write?postMedium(request):getMedium(request));
   if(write)writes.push({action:cmd.action,key:cmd.requestKey,status:result.status});
   // Lose the first response only after the actual route has committed the mutation.
   if(write&&writes.length===1&&result.ok){
    res.writeHead(503,{"Content-Type":"application/json"}).end(JSON.stringify({error:"Réponse perdue (test)"}));return;
   }
   res.writeHead(result.status,Object.fromEntries(result.headers)).end(await result.text());
  }catch(error){console.error("Local browser bridge:",error);res.writeHead(500).end();}
 });
 try{
  server.listen(0,"127.0.0.1");await once(server,"listening");
  const address=server.address();
  if(!address||typeof address==="string")throw Error("No isolated loopback port");
  const child=spawn(process.execPath,["scripts/audit-kq-active-bed-worms.mjs"],{
   env:{...process.env,KQ_TEST_MEDIUM_LOOPBACK_PORT:String(address.port),KQ_TEST_BED_PORT:"3705",...flags},
   stdio:"inherit",
  });
  const deadline=setTimeout(()=>child.kill(),45_000);
  try{const [code]=await once(child,"exit");expect(code).toBe(0);}finally{clearTimeout(deadline);}
  return writes;
 }finally{
  await new Promise<void>(resolve=>{server.close(()=>resolve());server.closeAllConnections();});
 }
}

// These scenarios intentionally run after the real shared-mineral migrations.
it("migre les paillages en place sans verser à nouveau de matière ou de minéraux",async()=>{
 // Compare a controlled active and resting bed at the same timestamp.
 // Scanning all earlier scenarios projects months of unrelated history.
 const active=await mulchTrial();
 const resting=await mulchTrial();
 await resting.advance(2);
 await db.query("UPDATE kq_runs SET status='completed' WHERE id=$1",[resting.run]);
 await resting.advance(2);
 const existing=async()=>(await db.query<{active_run:string|null}>(`SELECT b.user_id,b.zone_id,b.active_run,b.resource_ledger,b.mulch_since,b.mulch_until,
  b.companion_mineral_at,kq_bed_mulch_release(b,fixture_storage_now()) layer,
  kq_bed_mulch_matter(b,fixture_storage_now()) matter,kq_bed_mulch_nutrients(b,fixture_storage_now()) totals
  FROM kq_living_beds b WHERE b.user_id IN ($1,$2) AND b.mulch_code IS NOT NULL ORDER BY b.user_id,b.zone_id`,
  [active.owner,resting.owner])).rows;
 const before=await existing();
 expect(before).toHaveLength(2);
 expect(before.map(row=>row.active_run).sort()).toEqual([active.run,null].sort());
 await db.exec(read("20261220163000_kq_bed_mulch_topup"));
 expect(await existing()).toEqual(before);
 expect((await db.query(`SELECT has_function_privilege('service_role','rpc_kq_medium(uuid,uuid,jsonb)','execute') api,
  has_function_privilege('authenticated','rpc_kq_medium(uuid,uuid,jsonb)','execute') direct,
  has_function_privilege('service_role','kq_medium_before_mulch_topup(uuid,uuid,jsonb)','execute') bypass,
  has_function_privilege('service_role','kq_bed_mulch_topup_quote(kq_living_beds,jsonb,timestamptz)','execute') quote,
  has_table_privilege('service_role','kq_bed_mulch_stock','update') stock`)).rows[0])
  .toEqual({api:true,direct:false,bypass:false,quote:false,stock:false});
 // Only substitute the fixture's wall clock after testing the unmodified SQL.
 await db.exec(`DO $$ DECLARE fn regprocedure; BEGIN
  FOREACH fn IN ARRAY ARRAY['public.rpc_kq_medium(uuid,uuid,jsonb)'::regprocedure,
   'public.kq_bed_gallery_before_care()'::regprocedure,'public.kq_living_bed_snapshot(uuid)'::regprocedure,
   'public.kq_living_bed_snapshot_before_companions(uuid)'::regprocedure] LOOP
    EXECUTE replace(replace(pg_get_functiondef(fn),'clock_timestamp()','public.fixture_storage_now()'),
     'statement_timestamp()','public.fixture_storage_now()');
  END LOOP;
 END $$;
 CREATE TABLE fixture_mulch_expenses(owner_id uuid,ref text PRIMARY KEY,cents bigint);
 CREATE OR REPLACE FUNCTION kq_treasury_pair(uuid,text,text,timestamptz,text,text,bigint,text DEFAULT NULL)
 RETURNS void LANGUAGE sql AS $$ INSERT INTO public.fixture_mulch_expenses VALUES($1,$3,$7) $$;`);
},60000);

async function mulchTrial({shared=false,legacyClock=false,area=1,plantId=randomUUID(),firstOpensAt="2026-12-24T12:00:00Z"}={}){
 const owner=randomUUID(),run=randomUUID(),card=randomUUID();
 const at="2026-12-10T12:00:00Z";
 const advance=async(n:number)=>db.query(`UPDATE fixture_storage_clock SET at_time=
   kq_game_elapsed_deadline(at_time,$1*21600,rpc_kq_game_clock_cutover())`,[n]);
 const now=async()=>(await db.query<{at:string}>("SELECT fixture_storage_now()::text at")).rows[0].at;
 const read=()=>call(undefined,null,owner);
 const current=async()=>(await read()).livingSoil!.beds.bac;
 const water=async(percent:number)=>db.query("UPDATE kq_runs SET warehouse_water_percent=$2,warehouse_water_at=fixture_storage_now() WHERE id=$1",[run,percent]);
 const open=async(i:number,openedAt?:string)=>db.query(`WITH guard AS MATERIALIZED(SELECT set_config('kq.culture_cycle_settling',$1::text,true))
  UPDATE kq_runs SET state=jsonb_set(state,$2,$3) FROM guard WHERE id=$1::uuid`,
  [run,["cultureCycle","events",String(i)],{status:"available",openedAt:openedAt??await now(),irrigation:{runId:run,zoneId:"bac",waterPercent:70}}]);
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[at]);
 await db.query("UPDATE fixture_cutover SET at_time=$1",[legacyClock?"2027-01-01T00:00:00Z":"2026-12-09T00:00:00Z"]);
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,'eco-feuilles')",[card]);
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
 await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)",[owner,
  {...layout,zones:[{...zones[0],width:area,buddieCode:"eco-feuilles"}]}]);
 await call({...fill,expectedArea:area,expectedCents:12900*area},undefined,owner);
 if(shared){
  const plant={id:plantId,species:"basil",position:0,container:"bed",plantedAt:at,age:1,biomass:17,water:null,
   stage:"seedling",flowers:0,cover:15,roots:14};
  await db.query("UPDATE kq_living_beds SET companion_state=$2,companion_mineral_at=$3 WHERE user_id=$1",
   [owner,{at,sharedWater:70,sharedAir:58,fresh:0,processed:0,fragments:0,plants:[plant]},at]);
 }
 const state={warehouse:{version:2,zoneId:"bac",activeAreaM2:area,preparationVersion:2},
  warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:"eco-feuilles",
  cultureCycle:{rootNitrogenVersion:1,rootPKVersion:1,rootMgVersion:1,plantedAt:at,
   events:Array.from({length:5},(_,i)=>({status:"upcoming",opensAt:i?`2026-12-${24+i}T12:00:00Z`:firstOpensAt}))}};
 await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
  VALUES($1,$2,'bac',$3,$4,$5,80,$5)`,[run,owner,card,state,at]);
 await call({action:"bed-mulch",zoneId:"bac",expectedRevision:(await current()).revision,material:"leaves",
  origin:"buy",expectedCents:500*area,expectedMinutes:30*Math.ceil((area+1)/2)},undefined,owner);
 const command=async(origin:"buy"|"collect"|"stock"="buy")=>{
  const b=await current(),q=b.mulchTopUp;
  if(!q||!("offers" in q)||!q.offers[origin])throw Error("Pas de devis "+JSON.stringify(q));
  return {action:"bed-mulch-topup" as const,zoneId:"bac",expectedRevision:b.revision,expectedSince:b.mulch!.since,
   expectedArea:b.area,expectedPercent:q.percent,material:b.mulch!.code,origin,expectedCents:q.offers[origin].cents,expectedMinutes:q.offers[origin].minutes};
 };
 type Protection={resource_ledger:KqBedResources;state:{cultureCycle:{events:{rootNitrogen?:{surfaceTaken:number};rootPK?:object;rootMg?:object}[]}}};
 const protectedState=async()=>(await db.query<Protection>(`SELECT b.resource_ledger,b.companion_mineral_at,b.companion_mineral_carry,
  b.companion_mineral_credit_fences,b.companion_state,b.nitrogen_floor,b.nitrogen_sealed,b.nitrogen_absorbed,b.mulch_pk_changed_at,
  b.mulch_n_returned,b.mulch_p_returned,b.mulch_k_returned,b.mulch_since,b.mulch_until,b.mulch_breakdown_until,
  b.topdress_since,b.topdress_until,b.topdress_n_sealed,b.topdress_count,b.reserve,r.state,r.warehouse_water_at,r.warehouse_water_percent,
  (SELECT count(*) FROM kq_bed_companion_mineral_receipts WHERE user_id=b.user_id) receipts
  FROM kq_living_beds b JOIN kq_runs r ON r.id=b.active_run WHERE b.user_id=$1`,[owner])).rows[0];
 return {owner,run,read,current,advance,open,water,protectedState,command};
}

it("attend le relevé racinaire à la borne et après son échéance, puis accepte la même clé",async()=>{
 const firstOpensAt="2026-12-10T16:00:00Z"; // 12 h de jeu après le semis
 const {owner,advance,command,read,open,protectedState}=await mulchTrial({firstOpensAt,shared:true});
 const key=randomUUID();
 const history=async()=>(await db.query(`SELECT h.slot,h.mulch_work,b.mulch_topups,
   EXISTS(SELECT FROM kq_medium_receipts WHERE user_id=$1 AND request_key=$2) paid
   FROM kq_bed_habitat_history h JOIN kq_living_beds b USING(user_id,zone_id) WHERE h.user_id=$1`,[owner,key])).rows[0];
 await advance(2);
 for(const delay of [0,1]){
  await advance(delay);
  const cmd=await command(),before=await read(),sealed=await protectedState(),cursor=await history();
  await expect(call(cmd,key,owner)).rejects.toThrow("kq_bed_mulch_root_pending");
  expect(await history()).toEqual(cursor);
  expect(await protectedState()).toEqual(sealed);
  expect(await read()).toEqual(before);
 }
 await open(0,firstOpensAt);
 const first=(await protectedState()).state.cultureCycle.events[0];
 expect(first).toMatchObject({rootNitrogen:expect.any(Object),rootPK:expect.any(Object),rootMg:expect.any(Object)});
 const cmd=await command(),paid=await call(cmd,key,owner);
 expect(await history()).toMatchObject({slot:3,paid:true});
 expect(await call(cmd,key,owner)).toEqual(paid);
 expect((await protectedState()).state.cultureCycle.events[0]).toEqual(first);
},60000);

it("ne compte pas la quantité d’un complément dans un relevé antérieur à sa pose",async()=>{
 const {owner,advance,command}=await mulchTrial();
 await advance(2);
 await call(await command(),undefined,owner);
 const {rows:[result]}=await db.query<{past:Record<string,unknown>;now:Record<string,unknown>}>(`
  SELECT kq_bed_mulch_release(b,(b.mulch_topups->0->>'at')::timestamptz-interval '1 microsecond') past,
         kq_bed_mulch_release(b,(b.mulch_topups->0->>'at')::timestamptz) now
  FROM kq_living_beds b WHERE user_id=$1`,[owner]);
 expect(result.now.addedPercent).toBeGreaterThan(0);
 expect(result.past.addedPercent).toBe(0);
 expect(result.now.remainingPercent).toBeGreaterThan(Number(result.past.remainingPercent));
 expect(result.past.released).toEqual(result.now.released);
},60000);

it("préserve 12 h de croissance et la demande minérale ultérieure du témoin en culture et au repos",async()=>{
 for(const rest of [false,true]){
  const plantId=randomUUID();
  const trial=async(topup:boolean)=>{
   const {owner,run,advance,command,current,open}=await mulchTrial({shared:true,plantId,firstOpensAt:"2026-12-10T20:00:00Z"});
   if(rest){
    await finish(run);
    await call({action:"bed-tidy",zoneId:"bac",expectedRevision:(await current()).revision,cover:false},undefined,owner);
   }
   // The first four-hour interval precedes the first six-hour habitat sample.
   await db.query(`UPDATE kq_bed_habitat_history SET water_last=70,air_last=58,
    pockets=coalesce(pockets,'{}')||'{"water":[70,70,70]}'::jsonb WHERE user_id=$1`,[owner]);
   const balance=async()=>(await db.query<{resource_ledger:KqBedResources;receipts:{plants:{demand:{n:number}}[];after:{n:number}}[]}>(
    `SELECT resource_ledger,companion_mineral_at,companion_mineral_carry,
     coalesce((SELECT jsonb_agg(receipt||jsonb_build_object('at',at_time) ORDER BY at_time)
      FROM kq_bed_companion_mineral_receipts WHERE user_id=$1),'[]') receipts
     FROM kq_living_beds WHERE user_id=$1`,[owner])).rows[0];
   await advance(2);
   const {rows:[before]}=await db.query<{mass:number;projected:{mineralIntervals:Record<string,{increase:number}[]>}}>(
    `SELECT (companion_state#>>'{plants,0,biomass}')::int mass,
      kq_bed_companion_project(companion_state,fixture_storage_now(),b) projected
     FROM kq_living_beds b WHERE user_id=$1`,[owner]);
   expect(before.mass).toBe(17);
   const witnesses=Object.values(before.projected.mineralIntervals);
   expect(witnesses).toHaveLength(3);
   expect(witnesses[0][0].increase).toBeGreaterThan(0);
   if(topup){
    const stock=await balance();
    expect(stock.receipts).toHaveLength(0);
    await call(await command(),undefined,owner);
    const {rows:[saved]}=await db.query(`SELECT companion_state,CASE WHEN active_run IS NULL THEN rest_slot ELSE slot END cursor_slot
     FROM kq_living_beds JOIN kq_bed_habitat_history USING(user_id,zone_id) WHERE user_id=$1`,[owner]);
    expect(saved).toEqual({companion_state:before.projected,cursor_slot:2});
    expect(await balance()).toEqual(stock);
   }
   await advance(2);
   if(rest)await db.query("SELECT kq_settle_rest_companion_minerals_v1($1,'bac',fixture_storage_now())",[owner]);
   else await open(0);
   const result=await balance();
   expect(result.receipts).toHaveLength(6);
   expect(result.receipts[0].plants[0].demand.n).toBeGreaterThan(0);
   if(!rest){
    const {rows:[root]}=await db.query<{n:number}>(`SELECT (state#>>'{cultureCycle,events,0,rootNitrogen,availableBefore}')::int n
     FROM kq_runs WHERE id=$1`,[run]);
    expect(root.n).toBe(result.receipts[5].after.n);
   }
   return result;
  };
  const control=await trial(false);
  expect(await trial(true)).toEqual(control);
 }
},60000);

function installMulchRouteFixture(owner:string){
 rehearsal.session.mockResolvedValue({customerId:owner});
 rehearsal.client.mockReturnValue({rpc:async(name:string,args:{p_user_id:string;p_request_key:string;p_command:object})=>{
  if(args.p_user_id!==owner)throw Error("Compte de test inattendu");
  if(name==="rpc_kq_warehouse_care_orders")return {data:(await db.query<{x:unknown}>(
   "SELECT rpc_kq_warehouse_care_orders($1,$2) x",[owner,args.p_command])).rows[0].x,error:null};
  if(name!=="rpc_kq_medium")throw Error("RPC inattendue");
  return {data:await call(args.p_command,args.p_request_key,owner),error:null};
 }});
}

it("complète par la route du bac, garde les racines, le dépôt solide et l’horloge commune après reconnexion",async()=>{
 const {owner,read,current,advance,open,water,protectedState,command}=await mulchTrial({shared:true,legacyClock:true});
 await call({action:"bed-topdress",zoneId:"bac",expectedRevision:(await current()).revision,material:"garden-greens",
  origin:"collect",expectedCents:0,expectedMinutes:90},undefined,owner);
 await advance(3);await water(78);await advance(3);await open(0);
 const before=await read(),initial=before.livingSoil!.beds.bac;
 const sealed=await protectedState();
 const firstRoot=sealed.state.cultureCycle.events[0];
 expect(firstRoot).toMatchObject({rootNitrogen:expect.any(Object),rootPK:expect.any(Object),rootMg:expect.any(Object)});
 expect(isKqBedResources(sealed.resource_ledger)).toBe(true);
 expect(initial.resources!.companionUptake!.n).toBeGreaterThan(0);
 expect(initial.topdress?.code).toBe("garden-greens");
 expect(initial.mulchNutrients!.returned.k).toBeGreaterThan(0);
 const cmd=await command(),key=randomUUID();
 expect(cmd.expectedPercent).toBe(initial.mulchNutrients!.layer!.decomposedPercent);
 expect(cmd).toMatchObject({expectedCents:500,expectedMinutes:30});
 installMulchRouteFixture(owner);
 const post=async()=>{
  const response=await postMedium(new Request("http://fixture.test/api/arena/placard/warehouse/medium",{method:"POST",
   headers:{"Content-Type":"application/json",[KQ_MEDIUM_ACCOUNT]:owner},body:JSON.stringify({...cmd,requestKey:key})}));
  const result=await response.json();
  expect(response.status,JSON.stringify(result)).toBe(200);
  return result as KqMediumSnapshot;
 };
 const paid=await post(),b=paid.livingSoil!.beds.bac;
 expect(await protectedState()).toEqual(sealed);
 expect(b).toMatchObject({revision:initial.revision+1,mulch:initial.mulch,topdress:initial.topdress,nitrogen:initial.nitrogen,
  resources:initial.resources,mulchMatter:initial.mulchMatter,mulchNutrients:{returned:initial.mulchNutrients!.returned,
   layer:{released:initial.mulchNutrients!.layer!.released,decomposedPercent:cmd.expectedPercent}},
  mulchTopUp:{remainingPercent:100,addedPercent:cmd.expectedPercent,reason:"full"}});
 expect(b.colonies?.habitat?.foodWeb).toEqual(initial.colonies?.habitat?.foodWeb);
 expect(paid.cashCents).toBe(before.cashCents-500);
 expect(paid.livingSoil!.mulchWorkMinutes).toBe(before.livingSoil!.mulchWorkMinutes!-30);
 expect(paid.livingSoil!.mulchStock!.leaves).toBe((100-cmd.expectedPercent)/100);
 await db.close();db=native?concurrent():new PGlite(database);
 expect(await post()).toEqual(paid);
 expect(await protectedState()).toEqual(sealed);
 expect((await db.query("SELECT cents::int FROM fixture_mulch_expenses WHERE ref=$1",["warehouse-mulch:"+key])).rows).toEqual([{cents:500}]);
 expect((await current()).timeline!.events.filter(e=>e.kind==="mulch-topup")).toHaveLength(1);
 await water(80);await advance(3);await open(1);
 const later=await protectedState();
 expect(later.state.cultureCycle.events[0]).toEqual(firstRoot);
 expect(later.state.cultureCycle.events[1]).toMatchObject({rootNitrogen:expect.any(Object),rootPK:expect.any(Object),rootMg:expect.any(Object)});
 expect(isKqBedResources(later.resource_ledger)).toBe(true);
 await open(1);
 expect(await protectedState()).toEqual(later);
 expect((await post()).livingSoil!.beds.bac).toEqual(await current());
 expect(await protectedState()).toEqual(later);
},60000);

it("refuse une couche pleine et tout devis périmé, falsifié ou sans budget, sans laisser de débit",async()=>{
 const {owner,read,current,advance,command}=await mulchTrial();
 const fresh=await current();
 expect(fresh.mulchTopUp).toEqual({remainingPercent:100,addedPercent:0,reason:"full"});
 await expect(call({action:"bed-mulch-topup",zoneId:"bac",expectedSince:fresh.mulch!.since,material:"leaves",
  origin:"buy",expectedArea:1,expectedRevision:fresh.revision,expectedPercent:1,expectedCents:500,expectedMinutes:30},
  undefined,owner)).rejects.toThrow("kq_bed_mulch_full");
 await advance(1);
 const stale=await command();
 await advance(2);
 const cmd=await command(),before=await read();
 expect(stale.expectedRevision).toBe(cmd.expectedRevision);
 expect(stale.expectedPercent).toBeLessThan(cmd.expectedPercent);
 for(const [changes,reason] of [
  [stale,"kq_bed_mulch_changed"],[{material:"straw"},"kq_bed_mulch_changed"],
  [{expectedSince:"2026-12-10T12:00:00.000001+00:00"},"kq_bed_mulch_changed"],
  [{expectedPercent:cmd.expectedPercent+1},"kq_bed_mulch_changed"],[{expectedArea:2},"kq_bed_plan_changed"],
  [{expectedRevision:0},"kq_bed_plan_changed"],[{expectedCents:0},"kq_medium_price"],
  [{expectedMinutes:60},"kq_medium_price"],[{origin:"stock",expectedCents:0},"kq_medium_stock"],
  [{quantity:100},"kq_medium_invalid"]
 ] as const)await expect(call({...cmd,...changes},undefined,owner)).rejects.toThrow(reason);
 expect(await read()).toEqual(before);
 await db.query("UPDATE kq_equipment_wallets SET cash_cents=499 WHERE user_id=$1",[owner]);
 await expect(call(cmd,undefined,owner)).rejects.toThrow("kq_medium_cash");
 await db.query("UPDATE kq_equipment_wallets SET cash_cents=$2 WHERE user_id=$1",[owner,before.cashCents]);
 await db.query("SELECT kq_player_work_charge($1,$2)",[owner,before.livingSoil!.mulchWorkMinutes!/60]);
 const spent=await read();
 expect(spent.livingSoil!.mulchWorkMinutes).toBe(0);
 await expect(call(cmd,undefined,owner)).rejects.toThrow("player_work_exhausted");
 expect(await read()).toEqual(spent);
 expect((await db.query("SELECT 1 FROM kq_medium_receipts WHERE user_id=$1 AND command->>'action'='bed-mulch-topup'",[owner])).rows).toEqual([]);
},60000);

it("ne facture qu’un complément pour deux appuis simultanés, avec la même clé ou deux clés",async()=>{
 // PGlite serialises calls. The same promises use independent connections on isolated native PostgreSQL.
 const second=native?concurrent():db;
 try{
  for(const sameKey of [true,false]){
   const {owner,read,current,advance,command}=await mulchTrial();
   await advance(6);
   const before=await read(),cmd=await command(),a=randomUUID(),b=sameKey?a:randomUUID();
   const outcomes=await Promise.allSettled([call(cmd,a,owner),call(cmd,b,owner,second)]);
   expect(outcomes.filter(o=>o.status==="fulfilled")).toHaveLength(sameKey?2:1);
   const after=await read();
   for(const result of outcomes){
    if(result.status==="fulfilled")expect(result.value).toEqual(after);
    else expect(String(result.reason)).toContain("kq_bed_plan_changed");
   }
   expect(after.cashCents).toBe(before.cashCents-500);
   expect(after.livingSoil!.mulchWorkMinutes).toBe(before.livingSoil!.mulchWorkMinutes!-30);
   expect(after.livingSoil!.mulchStock!.leaves).toBe((100-cmd.expectedPercent)/100);
   expect((await current()).revision).toBe(cmd.expectedRevision+1);
   const receipts=(await db.query<{key:string}>(`SELECT r.request_key::text key FROM kq_medium_receipts r
    JOIN fixture_mulch_expenses e ON e.owner_id=r.user_id AND e.ref='warehouse-mulch:'||r.request_key::text
    WHERE r.user_id=$1 AND r.command->>'action'='bed-mulch-topup'`,[owner])).rows;
   expect(receipts).toHaveLength(1);
   await expect(call({...cmd,expectedPercent:1},receipts[0].key,owner)).rejects.toThrow("kq_medium_replay");
   expect(await read()).toEqual(after);
  }
 }finally{if(native)await second.close();}
},60000);

it("borne les compléments, consomme les fractions de réserve et ne crédite que le travail ultérieur",async()=>{
 const {owner,run,read,current,advance,command,water}=await mulchTrial();
 await advance(6);
 const initial=await current(),cash=(await read()).cashCents;
 expect(initial.mulchTopUp).toMatchObject({remainingPercent:81,percent:19,quantity:.19,units:1});
 let total=0;
 const add=async(origin:"buy"|"collect"|"stock")=>{
  const before=await read(),b=before.livingSoil!.beds.bac;
  const cmd=await command(origin);
  expect(cmd.expectedPercent).toBe(Math.min(100-total,100-b.mulchTopUp!.remainingPercent));
  expect(cmd.expectedMinutes).toBe(origin==="collect"?150:30);
  const key=randomUUID();
  const paid=await call(cmd,key,owner),after=paid.livingSoil!.beds.bac;
  total+=cmd.expectedPercent;
  expect(total).toBeLessThanOrEqual(100);
  expect(paid.cashCents).toBe(cash-500);
  expect(paid.livingSoil!.mulchWorkMinutes).toBe(before.livingSoil!.mulchWorkMinutes!-cmd.expectedMinutes);
  const stock=Math.round((before.livingSoil!.mulchStock!.leaves??0)*100);
  expect(paid.livingSoil!.mulchStock!.leaves).toBe((stock+(origin==="stock"?0:100)-cmd.expectedPercent)/100);
  expect(after.mulchTopUp).toMatchObject({remainingPercent:b.mulchTopUp!.remainingPercent+cmd.expectedPercent,addedPercent:total});
  expect(after.mulch).toEqual(initial.mulch);
  expect(after.mulchNutrients!.returned).toEqual(b.mulchNutrients!.returned);
  expect(after.mulchMatter).toBe(b.mulchMatter);
  expect(after.nitrogen).toEqual(b.nitrogen);
  expect(after.resources).toEqual(b.resources);
  expect(after.colonies!.habitat!.foodWeb).toEqual(b.colonies!.habitat!.foodWeb);
  expect(await call(cmd,key,owner)).toEqual(paid);
  return cmd;
 };
 const first=await add("buy");
 expect((await read()).livingSoil!.mulchStock!.leaves).toBe(.81);
 await advance(2);
 const dry=await current();
 expect(dry.mulchTopUp).toMatchObject({remainingPercent:100,addedPercent:19,reason:"full"});
 expect(dry.mulchNutrients!.returned).toEqual(initial.mulchNutrients!.returned);
 expect(dry.colonies!.habitat!.foodWeb!.inputs).toBe(initial.colonies!.habitat!.foodWeb!.inputs+Math.floor(480*.19));
 expect(dry.colonies!.habitat!.foodWeb).not.toHaveProperty("topupC");
 for(let i=0;i<10&&total<100;i++){
  await water(80);await advance(3);
  await add(i===2?"collect":"stock");
 }
 expect(total).toBe(100);
 await water(80);await advance(3);
 const capped=await current();
 expect(capped.mulchTopUp).toMatchObject({reason:"limit",addedPercent:100});
 expect(capped.mulchTopUp!.remainingPercent).toBeLessThan(100);
 await expect(call({...first,expectedRevision:capped.revision},undefined,owner)).rejects.toThrow("kq_bed_mulch_unavailable");
 const inputs=capped.colonies!.habitat!.foodWeb!.inputs;
 for(let i=0;i<20;i++){await water(80);await advance(3);}
 const done=await current();
 expect(done.mulchTopUp).toEqual({remainingPercent:0,addedPercent:100,reason:"expired"});
 expect(done.mulchNutrients!.returned).toEqual({n:12,p:6,k:14});
 expect(done.mulchNutrients!.layer).toMatchObject({decomposedPercent:100,remaining:{n:0,p:0,k:0}});
 expect(done.mulchMatter).toBe(4);
 expect(done.colonies!.habitat!.foodWeb!.inputs).toBe(inputs);
 expect((await read()).livingSoil!.mulchStock!.leaves).toBe(1);
 // At a qualifying harvest, the existing trigger must be able to seal all 12 points, once.
 await db.query("UPDATE kq_living_beds SET reserve=1 WHERE user_id=$1",[owner]);
 await db.query(`UPDATE kq_runs SET state=state||'{"stageIndex":4,"phase":"resolved"}' WHERE id=$1`,[run]);
 await db.query(`UPDATE kq_bed_habitat_history SET closed_at=fixture_storage_now(),flower_tracked=true,flower_fit=8
  WHERE run_id=$1`,[run]);
 await finish(run);
 const harvested=await current();
 expect(harvested.nitrogen).toMatchObject({available:0,absorbed:12,lastSaved:true});
 expect(isKqBedResources(harvested.resources)).toBe(true);
 expect(harvested.resources!.savedN).toBe(12);
 await finish(run);
 expect((await current()).resources).toEqual(harvested.resources);
 await call({action:"bed-tidy",zoneId:"bac",cover:false,expectedRevision:harvested.revision},undefined,owner);
 const remove={action:"bed-mulch-remove",zoneId:"bac",expectedRevision:(await current()).revision,expectedCents:0,expectedMinutes:30};
 const key=randomUUID(),removed=await call(remove,key,owner),bare=removed.livingSoil!.beds.bac;
 expect(bare.mulchTopUp).toBeFalsy();
 expect(bare.mulchNutrients!.layer).toBeNull();
 expect(bare.mulchNutrients!.returned).toEqual(done.mulchNutrients!.returned);
 expect(bare.nitrogen).toMatchObject({released:12,absorbed:12,available:0});
 expect(bare.mulchMatter).toBe(4);
 expect(await call(remove,key,owner)).toEqual(removed);
 const next=await call({action:"bed-mulch",zoneId:"bac",material:"leaves",expectedRevision:bare.revision,
  origin:"stock",expectedCents:0,expectedMinutes:30},undefined,owner);
 expect(next.livingSoil!.mulchStock!.leaves).toBe(0);
 expect(next.livingSoil!.beds.bac.mulchTopUp).toEqual({remainingPercent:100,addedPercent:0,reason:"full"});
 expect(next.livingSoil!.beds.bac.mulchNutrients!.returned).toEqual(done.mulchNutrients!.returned);
},60000);

it("ne remet pas à disposition l’azote déjà prélevé et ne rejoue ni P ni K au retrait précoce",async()=>{
 const {owner,current,advance,command,open,water,protectedState}=await mulchTrial();
 // A depleted fictional bed. Transfer the opening available N to exports to keep the account balanced.
 await db.query(`UPDATE kq_living_beds SET resource_ledger=jsonb_set(jsonb_set(resource_ledger,
   '{exports,n}',resource_ledger#>'{available,n}'),'{available,n}','0') WHERE user_id=$1`,[owner]);
 for(let i=0;i<6;i++){await water(80);await advance(3);}
 await open(0);
 const before=await current(),sealed=await protectedState(),first=sealed.state.cultureCycle.events[0];
 expect(isKqBedResources(sealed.resource_ledger)).toBe(true);
 expect(first.rootNitrogen!.surfaceTaken).toBe(2);
 expect(before.nitrogen).toMatchObject({released:3,available:1,absorbed:2});
 expect(before.nitrogen!.absorbed).toBe(first.rootNitrogen!.surfaceTaken);
 expect(sealed.resource_ledger.surfaceTakenN).toBe(before.nitrogen!.absorbed);
 const {p,k}=before.mulchNutrients!.returned;
 expect(p).toBeGreaterThan(0);expect(k).toBeGreaterThan(0);
 expect(sealed.resource_ledger.observed).toEqual({p,k});
 const cmd=await command(),key=randomUUID();
 const top=(await call(cmd,key,owner)).livingSoil!.beds.bac;
 expect(top.nitrogen).toEqual(before.nitrogen);
 expect(await protectedState()).toEqual(sealed);
 const bare=(await call({action:"bed-mulch-remove",zoneId:"bac",expectedRevision:top.revision,
  expectedCents:0,expectedMinutes:30},undefined,owner)).livingSoil!.beds.bac;
 expect(bare.mulchNutrients!.returned).toEqual(before.mulchNutrients!.returned);
 expect(bare.nitrogen).toMatchObject({available:before.nitrogen!.available,absorbed:before.nitrogen!.absorbed});
 expect(bare.mulchMatter).toBe(before.mulchMatter);
 expect((await call(cmd,key,owner)).livingSoil!.beds.bac).toEqual(bare);
 await water(80);await advance(3);await open(1);
 const later=await protectedState();
 expect(later.state.cultureCycle.events[0]).toEqual(first);
 expect(later.resource_ledger.observed).toEqual({p,k});
 // Only the single point released but not yet used at removal is still spendable.
 expect(later.state.cultureCycle.events[1].rootNitrogen!.surfaceTaken).toBe(before.nitrogen!.available);
 expect(later.resource_ledger.inputs).toEqual({...sealed.resource_ledger.inputs,n:before.nitrogen!.released});
 expect(later.resource_ledger.surfaceTakenN).toBe(before.nitrogen!.released);
 expect((await current()).nitrogen).toMatchObject({released:3,absorbed:3,available:0});
 await advance(1);await open(2);
 const exhausted=await protectedState();
 expect(exhausted.state.cultureCycle.events[2].rootNitrogen!.surfaceTaken).toBe(0);
 expect(exhausted.resource_ledger.inputs).toEqual(later.resource_ledger.inputs);
 expect(isKqBedResources(later.resource_ledger)).toBe(true);
 expect((await current()).mulchNutrients!.returned).toEqual(before.mulchNutrients!.returned);
},60000);

it("garde les fractions au repos et au semis suivant, bloque le complément pendant l’entretien",async()=>{
 const {owner,run,current,advance,command,water}=await mulchTrial();
 await advance(3);
 const cmd=await command();
 const applied=(await call(cmd,undefined,owner)).livingSoil!.beds.bac;
 await water(80);await advance(3);await finish(run);
 const closed=await current();
 expect(closed.careDue).toBe(true);
 expect(closed.mulchTopUp).toMatchObject({reason:"care",addedPercent:cmd.expectedPercent});
 await expect(call({...cmd,expectedRevision:closed.revision},undefined,owner)).rejects.toThrow("kq_bed_mulch_unavailable");
 const tidy=await call({action:"bed-tidy",zoneId:"bac",expectedRevision:closed.revision,cover:false},undefined,owner);
 expect(tidy.livingSoil!.mulchStock!.residues).toBe(1);
 expect(tidy.livingSoil!.beds.bac.mulch).toEqual(applied.mulch);
 await advance(2);
 const rest=await current(),add=await command("stock");
 const topped=(await call(add,undefined,owner)).livingSoil!.beds.bac;
 expect(topped.mulchNutrients!.returned).toEqual(rest.mulchNutrients!.returned);
 expect(topped.mulchTopUp).toMatchObject({addedPercent:cmd.expectedPercent+add.expectedPercent,remainingPercent:100});
 await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
  SELECT $2,user_id,warehouse_zone_id,buddie_card_definition_id,state,fixture_storage_now(),70,fixture_storage_now()
  FROM kq_runs WHERE id=$1`,[run,randomUUID()]);
 const resown=await current();
 expect(resown.mulch).toEqual(applied.mulch);
 expect(resown.mulchTopUp).toEqual(topped.mulchTopUp);
 expect(resown.mulchNutrients).toEqual(topped.mulchNutrients);
 expect(isKqBedResources(resown.resources)).toBe(true);
},60000);

it("valide la quantité sur toute la surface et annule même un échec tardif de comptabilisation",async()=>{
 const {owner,advance,current,read,command}=await mulchTrial({area:6});
 await advance(6);
 const b=await current(),before=await read(),cmd=await command(),key=randomUUID();
 expect(b.mulchTopUp).toMatchObject({percent:19,quantity:1.14,units:2});
 expect(cmd).toMatchObject({expectedCents:1000,expectedMinutes:60,expectedArea:6});
 // Inject a late failure after work, spare stock and the wallet would have changed.
 const ref="warehouse-mulch:"+key;
 await db.query("INSERT INTO fixture_mulch_expenses VALUES($1,$2,0)",[owner,ref]);
 await expect(call(cmd,key,owner)).rejects.toThrow("fixture_mulch_expenses_pkey");
 expect(await read()).toEqual(before);
 await db.query("DELETE FROM fixture_mulch_expenses WHERE owner_id=$1 AND ref=$2",[owner,ref]);
 const paid=await call(cmd,key,owner);
 expect(paid.cashCents).toBe(before.cashCents-1000);
 expect(paid.livingSoil!.mulchWorkMinutes).toBe(before.livingSoil!.mulchWorkMinutes!-60);
 expect(paid.livingSoil!.mulchStock!.leaves).toBe(.86);
 expect(paid.livingSoil!.beds.bac.mulchTopUp).toMatchObject({remainingPercent:100,addedPercent:19});
},60000);

if(process.env.KQ_TEST_MULCH_HTTP_BROWSER==="1")it.each([320,390])("complète par le vrai panneau à %i px avec perte de réponse",async width=>{
 const {owner,advance,read,protectedState,command}=await mulchTrial();
 await advance(6);
 installMulchRouteFixture(owner);
 const initial=await read(),before=await protectedState(),expected=await command();
 const writes=await exerciseMediumOnPhone(["bed-mulch-topup"],{KQ_TEST_MULCH_WIDTH:String(width)});
 expect(writes).toHaveLength(2);
 expect(writes[0]).toMatchObject({key:expect.any(String),action:"bed-mulch-topup",status:200});
 expect(writes[1]).toEqual(writes[0]);
 expect((await db.query("SELECT command FROM kq_medium_receipts WHERE user_id=$1 AND request_key=$2",
  [owner,writes[0].key])).rows).toEqual([{command:expected}]);
 const after=await read();
 expect(after.cashCents).toBe(initial.cashCents-500);
 expect(after.livingSoil!.mulchWorkMinutes).toBe(initial.livingSoil!.mulchWorkMinutes!-30);
 expect(after.livingSoil!.mulchStock!.leaves).toBe(.81);
 expect(after.livingSoil!.beds.bac.mulchTopUp).toEqual({remainingPercent:100,addedPercent:19,reason:"full"});
 expect(await protectedState()).toEqual(before);
},60000);

it("crée le reçu Mg au vrai passage au séchoir et le restitue dans l’ordre des compagnes",async()=>{
 await db.exec(read("20261221125000_kq_mg_residue_receipts").replaceAll("clock_timestamp()","public.fixture_storage_now()"));
 const saved=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
 const anchor=new Date(Date.now()-10*86_400_000).toISOString();
 const next=(n:number)=>db.query<{t:string}>(`select public.kq_game_elapsed_deadline($1,$2*14400,
   public.rpc_kq_game_clock_cutover())::text t`,[anchor,n]).then(r=>r.rows[0].t);
 const clock=async(t:string)=>{await db.query("UPDATE fixture_storage_clock SET at_time=$1",[t]);};
 const {exerciseMgGameTrial}=await import("./kq-mg-game-trial-fixture");
 try{await exerciseMgGameTrial(db,layout,anchor,next,clock,true);}
 finally{await clock(saved);}
 expect((await db.query(`SELECT has_table_privilege('authenticated','public.kq_bed_magnesium_residue_receipts','select') player,
 has_table_privilege('service_role','public.kq_bed_magnesium_residue_receipts','select') service`)).rows[0])
  .toEqual({player:false,service:false});
},60000);

it("n’autorise le pilote Mg que sur son bac de recette et sur une nouvelle culture",async()=>{
 await db.exec(read("20261221135000_kq_mg_residue_trial_bed"));
 const saved=(await db.query<{t:string}>("SELECT at_time::text t FROM fixture_storage_clock")).rows[0].t;
 const anchor=new Date(Date.now()-10*86_400_000).toISOString();
 const next=(n:number)=>db.query<{t:string}>(`select public.kq_game_elapsed_deadline($1,$2*14400,
   public.rpc_kq_game_clock_cutover())::text t`,[anchor,n]).then(r=>r.rows[0].t);
 const clock=async(t:string)=>{await db.query("UPDATE fixture_storage_clock SET at_time=$1",[t]);};
 const {exerciseMgGameTrial}=await import("./kq-mg-game-trial-fixture");
 try{await exerciseMgGameTrial(db,layout,anchor,next,clock,true,true);}
 finally{await clock(saved);}
 expect((await db.query(`select
  has_table_privilege('authenticated','public.kq_mg_residue_trial_bed','select') as reader,
  has_table_privilege('service_role','public.kq_mg_residue_trial_bed','insert') as writer,
  has_function_privilege('service_role','public.rpc_kq_mg_residue_trial_cutoff(uuid,text)','execute') as service`)).rows[0])
  .toEqual({reader:false,writer:false,service:true});
},60000);

it("retire seulement l’excédent d'une famille en une heure, avec un reçu unique",async()=>{
 const migration=read("20261222111500_kq_bed_remove_excess");
 await db.exec(migration);await db.exec(migration);
 const owner=randomUUID(),card=randomUUID(),run=randomUUID();
 const at=new Date().toISOString(),code="bulk-removal-fixture";
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[at]);
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,$2)",[card,code]);
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,
  {...layout,zones:[{...zones[0],buddieCode:code},zones[1]]}]);
 await call(fill,undefined,owner);
 await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,buddie_card_definition_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,'bac',$3,$4,public.fixture_storage_now(),70,public.fixture_storage_now())`,[run,owner,card,{
  warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},warehousePreparations:{bac:{used:{}}},
  stageIndex:1,phase:"prepare",rulesVersion:3,varietyCode:code}]);
 const group=(first:number)=>({animals:[0,1,2,3].map(i=>({id:first+i,age:30,stage:"adult",layer:i%3,health:90,activity:"refuge"})),serial:first+3,births:2,deaths:0,cooldown:3});
 const springtails=group(6),woodlice=group(12);
 await db.query(`UPDATE kq_bed_habitat_history SET arthropod_life=$2,since=$3,water_last=68,
  pockets='{"water":[66,67,68],"worms":[0,0,0],"springtails":[2,1,1],"woodlice":[2,1,1]}' WHERE run_id=$1`,
  [run,{springtails,woodlice},at]);
 await db.query("UPDATE kq_living_beds SET spring_points=9,woodlouse_points=9 WHERE user_id=$1",[owner]);
 const snap=()=>call(undefined,null,owner);
 const before=await snap(),bed=before.livingSoil!.beds.bac;
 expect(before.livingSoil!.faunaBulkRemoval).toBe(true);
 expect(bed.colonies?.woodlice?.status).toBe("excess");
 const command={action:"bed-fauna-remove-excess",zoneId:"bac",expectedRevision:bed.revision,kind:"woodlice",expectedRemoval:3};
 const key=randomUUID();
 expect(parseKqMediumRequest({...command,requestKey:key})).toMatchObject({command,requestKey:key});
 expect(parseKqMediumRequest({...command,kind:"anecic",requestKey:key})).toBeNull();
 expect(parseKqMediumRequest({...command,individualId:12,requestKey:key})).toBeNull();
 await expect(call({...command,zoneId:"table"},undefined,owner)).rejects.toThrow("kq_bed_unavailable");
 await expect(call({...command,expectedRemoval:0},undefined,owner)).rejects.toThrow("kq_bed_plan_changed");
 expect((await snap()).livingSoil!.mulchWorkMinutes).toBe(before.livingSoil!.mulchWorkMinutes);
 const after=await call(command,key,owner);
 expect(after.livingSoil!.mulchWorkMinutes).toBe(before.livingSoil!.mulchWorkMinutes!-60);
 expect(after.cashCents).toBe(before.cashCents);
 expect(after.livingSoil!.beds.bac.colonies?.woodlice?.points).toBe(bed.colonies?.woodlice?.capacity);
 const raw=(await db.query<{life:Record<string,typeof woodlice>}>(`SELECT arthropod_life life FROM kq_bed_habitat_history WHERE run_id=$1`,[run])).rows[0].life;
 expect(raw.springtails).toEqual(springtails);
 expect(raw.woodlice).toEqual({...woodlice,animals:[woodlice.animals[0]]});
 expect((await call(command,key,owner)).livingSoil!.mulchWorkMinutes).toBe(after.livingSoil!.mulchWorkMinutes);
 await expect(call(command,randomUUID(),owner)).rejects.toThrow("kq_bed_plan_changed");
 await expect(call({...command,expectedRevision:after.livingSoil!.beds.bac.revision},randomUUID(),owner)).rejects.toThrow("kq_bed_no_colony_excess");
 expect((await db.query<{n:number}>(`SELECT count(*)::int n FROM kq_bed_timeline CROSS JOIN LATERAL jsonb_array_elements(events) e
 WHERE user_id=$1 AND zone_id='bac' AND e->>'detail'='woodlice:excess'`,[owner])).rows[0].n).toBe(1);
},60000);

it("aligne le crédit de compost et l’air des racines sur le bilan daté",async()=>{
 await db.exec(read("20261223160100_kq_root_stock_and_air").replaceAll("statement_timestamp()","public.fixture_storage_now()"));
 const {checkRootStock}=await import("./kq-root-stock-cases");
 await checkRootStock(db);
},90000);

it("relie la croissance et les restitutions des compagnes au budget du bac",async()=>{
 await db.exec(read("20261223160200_kq_companion_growth_budget"));
 const {checkCompanionGrowth}=await import("./kq-companion-growth-cases");
 await checkCompanionGrowth(db);
},90000);

it("vérifie la continuité des dosages et les durées des matières de surface",async()=>{
 await db.exec(read("20261223160300_kq_bed_inputs_consistency"));
 const {checkBedInputs}=await import("./kq-bed-inputs-cases");
 await checkBedInputs(db);
},90000);

it("intègre les relevés intermédiaires des nouvelles cultures et conserve les anciens bilans",async()=>{
 await db.exec(read("20261223160400_kq_root_access_period"));
 const {checkRootStock}=await import("./kq-root-stock-cases");
 await checkRootStock(db,true);
},90000);


it("conserve chaque reçu et le budget des compagnes en réutilisant le début du repos",async()=>{
 const {checkBedCatchup}=await import("./kq-bed-catchup-cases");
 const ids:string[]=[];
 const repeats=onNative&&process.env.KQ_TEST_CATCHUP_REPEATS==="3"?3:1;
 const baseline=onNative?await checkBedCatchup(db,ids,"before"):null;
 if(baseline)for(let i=1;i<repeats;i++)expect(await checkBedCatchup(db,ids,"before")).toEqual(baseline);
 await db.exec(read("20261223160500_kq_companion_rest_projection"));
 if(baseline)for(let i=0;i<repeats;i++)expect(await checkBedCatchup(db,ids,"after")).toEqual(baseline);
 const {checkCompanionGrowth}=await import("./kq-companion-growth-cases");
 await checkCompanionGrowth(db);
},120000);

it("garde le calcul intermédiaire du repos privé et préserve le projecteur historique",async()=>{
 const roles=await db.query<{allowed:boolean}>(`SELECT has_function_privilege(role_name,fn,'EXECUTE') allowed
  FROM unnest(ARRAY['anon','authenticated','service_role']) role_name
  CROSS JOIN unnest(ARRAY[
   'public.kq_bed_companion_project_from_v1(jsonb,timestamptz,public.kq_living_beds,public.kq_bed_habitat_history)',
   'public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
   'public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)']) fn`);
 expect(roles.rows).toHaveLength(9);
 expect(roles.rows.every(({allowed})=>allowed===false)).toBe(true);
 const {checkRootStock}=await import("./kq-root-stock-cases");
 await checkRootStock(db,true);
},90000);

it("ne prélève aucun résidu sur une couche vide quand la surface épuise la matière organique",async()=>{
 // La surface consomme les cinq unités disponibles. Seul un mycélium déjà présent en profondeur peut décroître.
 const settle=async(second:number)=>(await db.query(`WITH seed AS (
   SELECT '2026-01-02T00:00:00Z'::timestamptz t,ARRAY[8,$1::int,0] fungi,
    jsonb_populate_record(NULL::public.kq_living_beds,'{"springtails":false,"worms":false,"woodlouse_points":0}') b
 ), habitat AS (
   SELECT t,b,jsonb_populate_record(NULL::public.kq_bed_habitat_history,jsonb_build_object(
    'closed_at','2026-01-01T00:00:00Z','pockets','{"water":[70,70,70]}'::jsonb,'mycelium',fungi,
    'food_web',jsonb_build_object('fungi',fungi,'inputs',134+$1::int)||
     '{"version":1,"organic":5,"soil":120,"dormant":1,"fauna":0,"residues":0,"respired":0,"host":0,
       "symbiosis":0,"exports":0,"accessP":0,"grazed":0,"deaths":0,"droppings":0,"paid":0}'::jsonb)) h
   FROM seed
 ), settled AS MATERIALIZED (
   SELECT public.kq_bed_food_settle(public.kq_bed_feed(h,b,t,false,1),h,NULL,t,50,1) x FROM habitat
 )
 SELECT to_jsonb((x).mycelium) fungi,((x).food_web->>'residues')::int residues,
  public.kq_bed_food_valid((x).food_web) ok FROM settled`,[second])).rows[0];
 const existing={fungi:[10,0,0],residues:1,ok:true};
 await expect(settle(0)).rejects.toThrow("kq_bed_food_conservation");
 expect(await settle(1)).toEqual(existing);
 await db.exec(read("20261223170500_kq_bed_fungi_floor"));
 expect(await settle(0)).toEqual({fungi:[10,0,0],residues:0,ok:true});
 expect(await settle(1)).toEqual(existing);
});

it.skipIf(!onNative)("crédite un compost à échéance et débite un seul bilan concurrent, même après annulation",async()=>{
 const {checkRootConcurrency}=await import("./kq-root-stock-cases");
 const second=concurrent();
 try{await checkRootConcurrency(db,second);}finally{await second.close();}
},90000);

it.skipIf(!onNative)("réserve une seule fois les minéraux des compagnes quand deux sessions reprennent le bac",async()=>{
 const {checkCompanionConcurrency}=await import("./kq-companion-growth-cases");
 const second=concurrent();
 try{await checkCompanionConcurrency(db,second);}finally{await second.close();}
},90000);

it("retarde sans annuler l’effondrement des seules galeries entretenues sous couvert",async()=>{
 const migration=read("20261223180000_kq_bed_structure");
 await db.exec(migration);
 await db.exec(migration);
 // No retroactive protection, even on an already tracked bed.
 expect((await db.query("SELECT 1 FROM kq_bed_habitat_history WHERE gallery_support IS NOT NULL LIMIT 1")).rows).toEqual([]);
 const states=await db.query<{label:string;points:number[];remaining:(number|null)[];air:number;scoped:boolean}>(`
WITH RECURSIVE cases(label,protection,covered,moisture) AS (
 VALUES ('covered',ARRAY[0,0,0],true,60),('bare',ARRAY[0,0,0],false,60),
  ('dry',ARRAY[0,0,0],true,41),('legacy',NULL::int[],true,60)
), steps(label,covered,moisture,n,h) AS (
 SELECT label,covered,moisture,0,jsonb_populate_record(NULL::public.kq_bed_habitat_history,
  jsonb_build_object('gallery_top',0,'gallery_mid',0,'gallery_deep',0,'gallery_tracked',true,
   'gallery_support',protection,'worm_life','{"epigeic":{"animals":[{"stage":"adult","health":80}]}}'::jsonb))
 FROM cases
 UNION ALL
 SELECT label,covered,moisture,n+1,
  public.kq_bed_guild_galleries(h,
   jsonb_populate_record(NULL::public.kq_living_beds,jsonb_build_object('worms',n<25,
    'worm_points',CASE WHEN n<25 THEN 3 ELSE 0 END,'worm_galleries_since','2026-01-01T00:00:00Z')),
   CASE WHEN n<25 THEN 60 ELSE moisture END,n<25 OR covered,'2026-01-02T00:00:00Z',true)
 FROM steps WHERE n<61
)
SELECT label,
 jsonb_agg((h).gallery_top ORDER BY n) FILTER (WHERE n IN (24,25,26,28,38,43,61)) points,
 jsonb_agg((h).gallery_support[1] ORDER BY n) FILTER (WHERE n IN (24,25,26,28,38,43,61)) remaining,
 bool_and((h).gallery_mid=0 AND (h).gallery_deep=0 AND (h).gallery_top BETWEEN 0 AND 24) scoped,
 max(public.kq_bed_gallery_air(h,moisture)) FILTER (WHERE n=38) air
FROM steps GROUP BY label ORDER BY label`);
 const ordinary=[24,24,23,21,11,6,0], balance=[18,18,17,15,5,0,0];
 expect(states.rows).toEqual([
  {label:"bare",points:ordinary,remaining:balance,scoped:true,air:0},
  {label:"covered",points:[24,24,24,23,20,18,0],remaining:balance,scoped:true,air:1},
  {label:"dry",points:ordinary,remaining:balance,scoped:true,air:0},
  {label:"legacy",points:ordinary,remaining:Array(7).fill(null),scoped:true,air:0},
 ]);
 // The terminal drought shortcut must match one collapse at a time.
 const dry=await db.query(`SELECT
  public.kq_bed_structure_decay(ARRAY[18,12,5],5,2,0,2) folded,
  public.kq_bed_structure_decay(public.kq_bed_structure_decay(ARRAY[18,12,5],6,3,1,1),5,2,0,1) stepped,
  public.kq_bed_structure_decay(NULL,5,2,0,2) legacy,
  public.kq_bed_structure_decay(ARRAY[18,12,5],0,0,0,90) depleted`);
 expect(dry.rows[0]).toEqual({folded:[5,2,0],stepped:[5,2,0],legacy:null,depleted:[0,0,0]});
 const grants=await db.query(`SELECT 1 FROM unnest(ARRAY['anon','authenticated','service_role']) role_name
  WHERE has_function_privilege(role_name,'public.kq_bed_structure_decay(integer[],integer,integer,integer,integer)','EXECUTE')`);
 expect(grants.rows).toEqual([]);
},60000);

it("restitue seulement des points déjà absorbés, par étapes, sans crédit doublé",async()=>{
 await db.exec(read("20261223220000_kq_bed_mulch_mix_v3"));
 await db.exec(read("20261223221000_kq_bed_crop_recycling_v3").replaceAll("statement_timestamp()","public.fixture_storage_now()"));
 await db.exec(read("20261223222000_kq_companion_disposition_v3"));
 const {checkRecyclingV3}=await import("./kq-recycling-v3-cases");
 await checkRecyclingV3(db);
},90000);

it.skipIf(!onNative)("n’accorde qu’une seule restitution V3 après deux sessions concurrentes ou une annulation",async()=>{
 const {checkRecyclingV3Concurrency}=await import("./kq-recycling-v3-cases");
 const second=concurrent();
 try{await checkRecyclingV3Concurrency(db,second);}finally{await second.close();}
},90000);

it("Mémoire longue : le vrai RPC conserve les limites de cycles sans modifier la culture",async()=>{
 // Existing fictitious rows from preceding full-stack receipts are still
 // untouched when the additive migration is installed.
 const prior=(await db.query<{user_id:string;zone_id:string;events:{kind:string;at:string}[]}>(`
  SELECT user_id,zone_id,events FROM public.kq_bed_timeline
  WHERE EXISTS (SELECT FROM jsonb_array_elements(events) e WHERE e->>'kind'='close')
  AND EXISTS (SELECT FROM jsonb_array_elements(events) e WHERE e->>'kind'='sow') LIMIT 1`)).rows[0];
 expect(prior).toBeDefined();
 const before=await call(undefined,null,prior.user_id);
 await db.exec(read("20261224204000_kq_bed_cycle_memory"));
 const upgraded=await call(undefined,null,prior.user_id);
 const strip=(s:KqMediumSnapshot)=>({...s,livingSoil:s.livingSoil&&{...s.livingSoil,beds:Object.fromEntries(Object.entries(s.livingSoil.beds).map(([z,b])=>{
  const copy={...b};delete copy.cycleMemory;return [z,copy];
 }))}});
 expect(strip(upgraded)).toEqual(before);
 const memory=upgraded.livingSoil!.beds[prior.zone_id].cycleMemory;
 expect(memory).toEqual(prior.events.filter(e=>e.kind==="sow"||e.kind==="close"));
 const rows=async()=>(await db.query(`SELECT events,milestones FROM public.kq_bed_timeline WHERE user_id=$1 AND zone_id=$2`,[prior.user_id,prior.zone_id])).rows;
 const first=await rows();expect(first).toEqual([{events:prior.events,milestones:[]}]);
 expect(await call(undefined,null,prior.user_id)).toEqual(upgraded);
 expect(await rows()).toEqual(first);
 // Real receipt routine, with explicitly simulated timestamp, exercises the
 // actual trigger and the real RPC projection after the short log is evicted.
 await db.exec("BEGIN");try{
  const time=Date.parse(prior.events.at(-1)!.at);
  for(let i=1;i<=18;i++)await db.query("SELECT public.kq_bed_log_action($1,$2,'mulch','leaves',$3)",[prior.user_id,prior.zone_id,new Date(time+i*60_000).toISOString()]);
  const after=await call(undefined,null,prior.user_id);
  expect(after.livingSoil!.beds[prior.zone_id].timeline?.events).toHaveLength(16);
  expect(after.livingSoil!.beds[prior.zone_id].cycleMemory).toEqual(memory);
  expect(after.cashCents).toBe(upgraded.cashCents);
  expect(after.livingSoil!.beds[prior.zone_id].resources).toEqual(upgraded.livingSoil!.beds[prior.zone_id].resources);
 }finally{await db.exec("ROLLBACK");}
 expect(await rows()).toEqual(first);
},90000);

it("Journal graphique : le vrai RPC joint le coût validé au geste une seule fois",async()=>{
 // Install after the exact preceding fixture migration chain, on synthetic data only.
 await db.exec(read("20261224210000_kq_bed_journal_cost").replaceAll("clock_timestamp()","public.fixture_storage_now()"));
 const owner=randomUUID(),other=randomUUID(),two={...layout,zones:zones.map(z=>({...z,optionCodes:["SIM-SUBSTRATE-01"]}))};
 for(const id of [owner,other]){
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,two]);
  await call(fill,undefined,id);
 }
 await call({...fill,zoneId:"table"},undefined,owner);
 const before=await call(undefined,null,owner);
 const command={action:"bed-mulch",zoneId:"bac",expectedRevision:before.livingSoil!.beds.bac.revision,material:"leaves",origin:"buy",expectedCents:500,expectedMinutes:30};
 const token=randomUUID();
 const receiptCount=async()=>(await db.query<{n:number}>("SELECT count(*)::int n FROM public.kq_medium_receipts WHERE user_id=$1 AND request_key=$2",[owner,token])).rows[0].n;
 await expect(call({...command,expectedCents:499},token,owner)).rejects.toThrow();
 expect(await receiptCount()).toBe(0);
 expect(await call(undefined,null,owner)).toEqual(before);
 const after=await call(command,token,owner);
 const afterBed=after.livingSoil!.beds.bac;
 expect(after.cashCents).toBe(before.cashCents-500);
 expect(after.livingSoil!.mulchWorkMinutes).toBe(before.livingSoil!.mulchWorkMinutes!-30);
 expect(afterBed.timeline?.events.at(-1)).toMatchObject({kind:"mulch",cost:{cents:500,minutes:30}});
 expect(afterBed.timeline?.checkpoint).not.toHaveProperty("cost");
 expect(await receiptCount()).toBe(1);
 expect(await call(command,token,owner)).toEqual(after);
 expect(await call(undefined,null,owner)).toEqual(after);
 expect(await receiptCount()).toBe(1);
 expect(after.livingSoil!.beds.table.timeline?.events??[]).toEqual([]);
 expect((await call(undefined,null,other)).livingSoil!.beds.bac.timeline?.events??[]).toEqual([]);
 const remove={action:"bed-mulch-remove",zoneId:"bac",expectedRevision:afterBed.revision,expectedCents:0,expectedMinutes:30};
 const removed=await call(remove,undefined,owner);
 expect(removed.cashCents).toBe(after.cashCents);
 expect(removed.livingSoil!.mulchWorkMinutes).toBe(after.livingSoil!.mulchWorkMinutes!-30);
 expect(removed.livingSoil!.beds.bac.timeline?.events.at(-1)).toMatchObject({kind:"remove",cost:{cents:0,minutes:30}});
},90000);

it("Continuité : trois cycles successifs, mêmes réserves, stockage et mémoire sans doublon",async()=>{
 const {checkMulticycleContinuity}=await import("./kq-multicycle-continuity-fixture");
 await checkMulticycleContinuity(db);
},240000);

it("Comparaison recyclage : trois comptes fictifs, même horloge et reprise sans double crédit",async()=>{
 // Advance the existing authoritative wall-clock guard with the isolated fixture clock.
 await db.exec(`DO $$ DECLARE fn regprocedure:='public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)'::regprocedure;
 BEGIN EXECUTE replace(pg_get_functiondef(fn),'statement_timestamp()','public.fixture_storage_now()'); END $$;`);
 const {checkMulticycleContinuity}=await import("./kq-multicycle-continuity-fixture");
 const start=(await db.query<{x:string}>("SELECT date_trunc('milliseconds',clock_timestamp())::text x")).rows[0].x;
 const off=await checkMulticycleContinuity(db,{start,cycles:2,recycling:"off"});
 console.log("Comparaison : témoin OFF terminé");
 const outside=await checkMulticycleContinuity(db,{start,cycles:2,recycling:"outside"});
 console.log("Comparaison : sorties terminées");
 const kept=await checkMulticycleContinuity(db,{start,cycles:2,recycling:"kept"});
 const evidence={scope:"Fictitious game-point accounting, no real data or physical measurements",start,off,outside,kept};
 if(process.env.KQ_RECYCLING_COMPARISON_REPORT)writeFileSync(process.env.KQ_RECYCLING_COMPARISON_REPORT,JSON.stringify(evidence,null,2));
 expect(off.final.receipts).toHaveLength(0);
 expect(outside.final.receipts).toHaveLength(2);
 expect(kept.final.receipts).toHaveLength(2);
 expect(outside.final.receipts.every(r=>r.disposition==="outside"&&Object.values(r.released).every(v=>v===0))).toBe(true);
 expect(kept.snapshots[0].ready.receipts[0].disposition).toBe("kept");
 expect(kept.snapshots[1].sow.at).toBe(kept.snapshots[0].ready.at);
 expect(Object.values(kept.snapshots[1].sow.receipts[0].released).every(v=>v===0)).toBe(true);
 expect(kept.final.receipts[0].work).toBeGreaterThan(0);
 for(const result of [off,outside,kept]){
  expect(result.final.lots).toHaveLength(2);
  expect(result.final.markers).toHaveLength(4);
  for(const rec of result.final.receipts)for(const e of Object.keys(rec.points)){
   expect(rec.released[e]).toBeGreaterThanOrEqual(0);
   expect(rec.released[e]).toBeLessThanOrEqual(rec.points[e]);
  }
 }
},420000);
