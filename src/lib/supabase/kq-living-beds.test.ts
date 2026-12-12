import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll,beforeAll,expect,it } from "vitest";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import { getKqBedCyclesBeforeFeed,getKqBedMixVolume,isKqSameBedDosage,parseKqMediumRequest,type KqBedMixQuote,type KqMediumSnapshot } from "../kq-medium-recipes";

const db=new PGlite(), user=randomUUID(), other=randomUUID();
const zones=[
 {id:"bac",name:"Bac",active:true,x:3,y:4,width:1,height:1,optionCodes:["SIM-SUBSTRATE-01"]},
 {id:"table",name:"Table",active:true,x:7,y:4,width:1,height:1,optionCodes:["SIM-SUBSTRATE-02"]},
];
const layout={version:1,floor:{columns:10,rows:10},zones,stationPlacements:[]};
const read=(name:string)=>readFileSync(`supabase/migrations/${name}.sql`,"utf8");
async function call(command?:object,key:string|null=command?randomUUID():null,id:string=user){
 return (await db.query<{s:KqMediumSnapshot}>("SELECT rpc_kq_medium($1,$2,$3) s",[id,key,command??null])).rows[0].s;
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
afterAll(async()=>{await db.close();});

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
 expect((await db.query("SELECT slot FROM kq_bed_habitat_history WHERE user_id=$1",[dry])).rows[0]).toEqual({slot:0});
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
