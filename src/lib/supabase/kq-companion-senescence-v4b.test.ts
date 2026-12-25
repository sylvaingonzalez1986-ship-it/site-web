import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll,beforeAll,expect,it } from "vitest";
import { openPlacardIsolatedPostgres } from "../../../scripts/lib/placard-isolated-postgres.mjs";

type Db=Pick<PGlite,"query"|"exec"|"close">;
let db:Db, native:Awaited<ReturnType<typeof openPlacardIsolatedPostgres>>|undefined;
const source=(name:string)=>readFileSync(`supabase/migrations/${name}.sql`,"utf8");
async function functions(name:string,names:string[]){
 for(const fn of names){
  const sql=source(name).match(new RegExp("CREATE (?:OR REPLACE )?FUNCTION public\\."+fn+"\\([\\s\\S]*?\\$\\$;"))?.[0];
  if(!sql)throw new Error("Missing "+fn);
  await db.exec(sql);
 }
}
const vector={n:12,p:12,k:12,mg:12};
const anchor=new Date(Date.now()-60*60*1000).toISOString();
const plantId=randomUUID();
type Plant={id:string;species:string;container:string;position:number;stage:string;biomass:number;age:number;roots:number;cover:number;flowers:number;water:number;plantedAt:string};
type Book={live:Record<string,{mass:number;n:number}>;litterN:number;processedN:number;processed:number;litter:number};
type State={at:string;plants:Plant[];fresh:number;fragments:number;processed:number;organicV2:Book;organicStressLossNV4b?:number;[key:string]:unknown};
const initial=(mass:number,age:number,water:number,n:number):State=>({at:anchor,plants:[{id:plantId,species:"basil",container:"bed",position:0,stage:"growing",biomass:mass,age,roots:0,cover:0,flowers:0,water,plantedAt:new Date(Date.parse(anchor)-14*86400000).toISOString()}],
 fresh:5,fragments:0,processed:0,litterVersion:2,sharedWater:water,sharedAir:50,
 organicV2:{live:{[plantId]:{mass,n}},litterN:0,processedN:0,processed:0,litter:5}});
beforeAll(async()=>{
 if(process.env.KQ_TEST_POSTGRES_NATIVE==="1"){native=await openPlacardIsolatedPostgres({acceptJsonText:true});db=native.open() as unknown as Db;}else db=new PGlite();
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
 CREATE TABLE public.kq_living_beds(user_id uuid,zone_id text,active_run uuid,care_due boolean NOT NULL DEFAULT false,
  companion_state jsonb,companion_mineral_at timestamptz,companion_mineral_started_at timestamptz,
  companion_mineral_carry jsonb,companion_mineral_credit_fences jsonb,resource_ledger jsonb,mix jsonb,area int NOT NULL DEFAULT 1,revision int NOT NULL DEFAULT 0,nitrogen_sealed bigint NOT NULL DEFAULT 0,PRIMARY KEY(user_id,zone_id));
 CREATE TABLE public.kq_bed_habitat_history(user_id uuid,zone_id text,run_id uuid,closed_at timestamptz,since timestamptz,slot int,
  rest_anchor_at timestamptz,rest_anchor_slot int,rest_slot int,pockets jsonb,water_last int,air_last int,mycelium smallint[],worm_life jsonb);
 CREATE TABLE public.kq_runs(id uuid,user_id uuid,campaign_id uuid,status text,warehouse_water_at timestamptz);
 CREATE TABLE public.kq_bed_recycling_v3_receipts(user_id uuid,zone_id text,disposition text,next_at timestamptz,run_id uuid);
 CREATE FUNCTION public.rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS $$SELECT now()-interval '1 day'$$;
 -- Synthetic stable habitat readings; no real environment or calibration.
 CREATE FUNCTION public.kq_bed_rest_project(h public.kq_bed_habitat_history,b public.kq_living_beds,t timestamptz)
 RETURNS public.kq_bed_habitat_history LANGUAGE sql STABLE AS $$SELECT h$$;
 CREATE FUNCTION public.kq_bed_worm_has_adult(j jsonb,id text) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT false$$;`);
 await functions("20261205001600_kq_culture_play_windows",["kq_retime_culture_deadline","kq_game_elapsed_deadline","kq_game_elapsed_seconds"]);
 await functions("20261215173000_kq_bed_companions",["kq_bed_companion_catalog","kq_bed_companion_project"]);
 await functions("20261218091000_kq_bed_resource_ledger",["kq_resource_step","kq_resource_add"]);
 await functions("20261220123806_kq_shared_mineral_rest",["kq_companion_mineral_coefficients_v1"]);
 await functions("20261220132923_kq_companion_mineral_credit_order",["kq_companion_points_after_v1"]);
 await functions("20261215204500_kq_bed_companion_litter_food_chain",["kq_bed_companion_litter_step"]);
 // Apply just the original projector edits from the V3 migration chain;
 // unrelated functions in the large migrations are not silently mocked.
 const litter=source("20261215204500_kq_bed_companion_litter_food_chain").match(/DO \$apply\$[\s\S]*?END \$apply\$;/)?.[0];
 if(!litter)throw new Error("Missing litter migration projector block");
 await db.exec(litter.replace(") changes(fn,old_sql,new_sql)\n LOOP",") changes(fn,old_sql,new_sql)\n WHERE fn='public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)' LOOP"));
 await functions("20261220132025_kq_companion_mineral_retained_growth",["kq_companion_growth_witness_v1"]);
 const retained=source("20261220132025_kq_companion_mineral_retained_growth").match(/DO \$projector\$[\s\S]*?END \$projector\$;/)?.[0];
 if(!retained)throw new Error("Missing retained growth projector");
 await db.exec(retained);
 await functions("20261223160200_kq_companion_growth_budget",["kq_companion_funding_v2","kq_companion_limit_mass_v2","kq_companion_organic_v2"]);
 const growth=source("20261223160200_kq_companion_growth_budget").match(/DO \$growth\$[\s\S]*?EXECUTE def;/)?.[0];
 if(!growth)throw new Error("Missing funding projector");
 await db.exec(growth+"\nEND $growth$;");
 const rest=source("20261223160500_kq_companion_rest_projection").match(/DO \$migration\$[\s\S]*?END \$migration\$;/)?.[0];
 if(!rest)throw new Error("Missing rest projector");
 await db.exec(rest);
 await functions("20261223221000_kq_bed_crop_recycling_v3",["kq_bed_recycling_v3_plan"]);
 const recycle=source("20261223221000_kq_bed_crop_recycling_v3").match(/DO \$\$ DECLARE fn regprocedure:='public\.kq_bed_companion_project_from_v1[\s\S]*?END \$\$;/)?.[0];
 if(!recycle)throw new Error("Missing recycling projector");
 await db.exec(recycle);
 await db.exec(source("20261224203000_kq_companion_senescence_v4b"));
},30000);
afterAll(async()=>{if(native)await native.close();else await db?.close();});
async function create(state:State,optIn:boolean){
 const owner=randomUUID();
 await db.query("INSERT INTO kq_living_beds(user_id,zone_id,companion_state,companion_mineral_at,companion_mineral_started_at,resource_ledger) VALUES($1,'bac',$2,$3,$3,$4)",[owner,state,anchor,{available:vector}]);
 const water=state.sharedWater;
 await db.query(`INSERT INTO kq_bed_habitat_history(user_id,zone_id,closed_at,rest_anchor_at,rest_anchor_slot,rest_slot,pockets,water_last,air_last,mycelium,worm_life)
 VALUES($1,'bac',$2,$2,0,0,$3,$4,50,ARRAY[0,0,0]::smallint[],'{}')`,[owner,anchor,{water:[water,water,water]},water]);
 if(optIn)expect((await db.query("SELECT public.kq_companion_senescence_v4b_enroll($1,'bac') ok",[owner])).rows[0]).toEqual({ok:true});
 return owner;
}
async function project(owner:string,from:State,days:number){
 return (await db.query<{s:State}>(`SELECT public.kq_bed_companion_project_from_v1($2,public.kq_game_elapsed_deadline($3,$4*14400,
 public.rpc_kq_game_clock_cutover()),b,NULL) s FROM public.kq_living_beds b WHERE user_id=$1`,[owner,from,anchor,days])).rows[0].s;
}
const nTotal=(s:State)=>Object.values(s.organicV2.live).reduce((a,p)=>a+p.n,0)+s.organicV2.litterN+s.organicV2.processedN+(s.organicStressLossNV4b??0);
const matterTotal=(s:State)=>s.plants.reduce((a,p)=>a+p.biomass,0)+s.fresh+s.fragments+s.processed;
it("reproduces V3 false provenance on final stress loss; V4b opt-in records only a non-returnable loss",async()=>{
 const state=initial(1,20,20,160);
 const control=await create(state,false),pilot=await create(state,true);
 const old=await project(control,state,1),next=await project(pilot,state,1);
 expect(old.plants[0]).toMatchObject({stage:"senescent",biomass:0});
 expect(next.plants).toEqual(old.plants);
 expect(old.fresh).toBe(5);expect(next.fresh).toBe(5);
 expect(old.organicV2.litterN).toBe(160); // actual V3 stage-label defect
 expect(old).not.toHaveProperty("organicStressLossNV4b");
 expect(next.organicV2.litterN).toBe(0);
 expect(next.organicV2.live[plantId]).toEqual({mass:0,n:0});
 expect(next.organicStressLossNV4b).toBe(160);
 expect(nTotal(next)).toBe(160);
 expect(await project(pilot,next,1)).toEqual(next); // exact cursor replay
 const later=await project(pilot,next,10);
 expect(later.plants[0]).toMatchObject({stage:"senescent",biomass:0});
 expect(later.organicStressLossNV4b).toBe(160);
 expect(nTotal(later)).toBe(160);
});
it("natural senescence releases the same proven matter and N, then no resurrection or additional credit",async()=>{
 const state=initial(8,64,70,800);
 const control=await create(state,false),pilot=await create(state,true);
 const old=await project(control,state,4),next=await project(pilot,state,4);
 expect(old.plants[0]).toMatchObject({stage:"senescent",biomass:0});
 expect(next.plants).toEqual(old.plants);
 expect(next.organicV2).toEqual(old.organicV2);
 expect(next.organicStressLossNV4b).toBe(0);
 expect(nTotal(next)).toBe(800);
 expect(matterTotal(next)).toBe(13);
 const later=await project(pilot,next,20);
 expect(later.plants[0]).toMatchObject({stage:"senescent",biomass:0,roots:0,flowers:0,cover:0});
 expect(later.organicV2).toMatchObject({litterN:0,processedN:800});
 expect(nTotal(later)).toBe(800);expect(matterTotal(later)).toBe(13);
});

it("retains already deposited material, removes the dead slot once, and explicitly renews with a new identity",async()=>{
 // Exercise the existing medium command for the two actions, including
 // the real V3 disposition and root-water-window edits. Only unrelated
 // treasury/journal/snapshot services are reduced to local fixture stubs.
 await db.exec(`CREATE TABLE public.kq_equipment_wallets(user_id uuid PRIMARY KEY,cash_cents bigint,updated_at timestamptz);
 CREATE TABLE public.kq_staff_accounts(user_id uuid PRIMARY KEY);
 CREATE TABLE public.kq_warehouse_layouts(user_id uuid PRIMARY KEY,state jsonb);
 CREATE TABLE public.kq_medium_receipts(user_id uuid,request_key uuid,command jsonb,PRIMARY KEY(user_id,request_key));
 CREATE TABLE public.kq_bed_companion_nitrogen(user_id uuid,zone_id text,remainder int NOT NULL DEFAULT 0,
  credited bigint NOT NULL DEFAULT 0,PRIMARY KEY(user_id,zone_id));
 CREATE FUNCTION public.kq_medium_before_companions(p_user uuid,p_key uuid,p_command jsonb)
 RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT jsonb_build_object('state',companion_state,'cash',cash_cents,'revision',revision)
 FROM public.kq_living_beds b JOIN public.kq_equipment_wallets w USING(user_id) WHERE user_id=p_user AND zone_id='bac'$$;
 CREATE FUNCTION public.kq_treasury_initialize(uuid) RETURNS void LANGUAGE plpgsql AS $$BEGIN END$$;
 CREATE FUNCTION public.kq_treasury_pair(uuid,text,text,timestamptz,text,text,bigint,text) RETURNS void LANGUAGE plpgsql AS $$BEGIN END$$;
 CREATE FUNCTION public.kq_bed_log_action(uuid,text,text,text,timestamptz) RETURNS void LANGUAGE plpgsql AS $$BEGIN END$$;`);
 await functions("20261209000100_kq_living_beds",["kq_living_bed_installed"]);
 await functions("20261223160500_kq_companion_rest_projection",["kq_bed_companion_project"]);
 await functions("20261215173000_kq_bed_companions",["rpc_kq_medium"]);
 const water=source("20261215191500_kq_bed_companion_water_share");
 const windowTable=water.match(/CREATE TABLE public\.kq_bed_root_water_windows[\s\S]*?\n\);/)?.[0];
 const waterCommand=water.match(/DO \$apply\$[\s\S]*?EXECUTE replace\(body,needle,replacement\);/)?.[0];
 if(!windowTable||!waterCommand)throw new Error("Missing root-water command");
 await db.exec(windowTable);
 await db.exec(waterCommand+"\nEND $apply$;");
 const lifecycle=source("20261215194000_kq_bed_companion_root_lifecycle");
 const windowUpgrade=lifecycle.match(/ALTER TABLE public\.kq_bed_root_water_windows[\s\S]*?;\n/)?.[0];
 const lifecycleCommand=lifecycle.match(/DO \$apply\$[\s\S]*?EXECUTE replace\(body,needle,replacement\);/)?.[0];
 if(!windowUpgrade||!lifecycleCommand)throw new Error("Missing lifecycle command");
 await db.exec(windowUpgrade);
 await functions("20261215194000_kq_bed_companion_root_lifecycle",["kq_bed_checkpoint_root_water"]);
 await db.exec(lifecycleCommand+"\nEND $apply$;");
 const litter=source("20261215204500_kq_bed_companion_litter_food_chain").match(/DO \$apply\$[\s\S]*?END \$apply\$;/)?.[0];
 if(!litter)throw new Error("Missing new-plant litter version");
 await db.exec(litter.replace(") changes(fn,old_sql,new_sql)\n LOOP",") changes(fn,old_sql,new_sql)\n WHERE fn='public.rpc_kq_medium(uuid,uuid,jsonb)' LOOP"));
 await db.exec(source("20261215214900_kq_bed_companion_placement"));
 await db.exec("ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_reinforce;");
 await db.exec(source("20261223222000_kq_companion_disposition_v3"));
 await db.exec("CREATE FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RETURNS jsonb LANGUAGE sql AS $$SELECT public.kq_medium_before_reinforce($1,$2,$3)$$;");
 // Install the original companion snapshot under the same name it has in
 // production after the fauna wrapper, with only the unrelated base stubbed.
 await db.exec(`CREATE FUNCTION public.kq_living_bed_snapshot_before_companions(p_user uuid) RETURNS jsonb
 LANGUAGE sql STABLE AS $$SELECT jsonb_build_object('beds',coalesce(jsonb_object_agg(zone_id,jsonb_build_object('colonies',jsonb_build_object('habitat',jsonb_build_object('water',70)))),'{}'::jsonb)) FROM public.kq_living_beds WHERE user_id=p_user$$;`);
 const snapshotSql=source("20261215173000_kq_bed_companions").match(/CREATE FUNCTION public\.kq_living_bed_snapshot\([\s\S]*?\$\$;/)?.[0];
 if(!snapshotSql)throw Error("Missing companion snapshot");
 await db.exec(snapshotSql.replace("public.kq_living_bed_snapshot(","public.kq_living_bed_snapshot_before_fauna_placement("));
 await db.exec(source("20261225180000_kq_companion_cut_nutrient_reading"));

 await functions("20261223160200_kq_companion_growth_budget",["kq_bed_companion_nitrogen_checkpoint"]);
 await db.exec(`CREATE TRIGGER fixture_companion_nitrogen BEFORE UPDATE OF companion_state ON public.kq_living_beds
 FOR EACH ROW EXECUTE FUNCTION public.kq_bed_companion_nitrogen_checkpoint();`);
 const start=initial(8,64,70,800),owner=await create(start,true);
 const finished=await project(owner,start,20);
 // Compress this already-observed boundary into the command fixture's
 // current instant; the test does not alter a real player's time.
 const at=new Date().toISOString();
 const state={...finished,at,organicAccountV2:{purchased:1,returned:0,matured:0}};
 await db.query("UPDATE public.kq_living_beds SET companion_state=$2,companion_mineral_at=$3 WHERE user_id=$1",[owner,state,at]);
 await db.query("INSERT INTO public.kq_equipment_wallets VALUES($1,20000,now())",[owner]);
 await db.query("INSERT INTO public.kq_warehouse_layouts VALUES($1,$2)",[owner,{zones:[{id:"bac",active:true,width:1,height:1,optionCodes:["SIM-SUBSTRATE-01"]}]}]);
 await db.query("INSERT INTO public.kq_bed_root_water_windows(user_id,zone_id,plant_id,phase,starts_at,ends_at,demand_per_day) VALUES($1,'bac',$2,1,now()-interval '1 day',now()+interval '1 day',1)",[owner,plantId]);
 const key=randomUUID();
 const remove={action:"bed-companion-remove",zoneId:"bac",expectedRevision:0,companionId:plantId,residueDisposition:"outside"};
 const command=async(key:string,c:object)=>(await db.query<{s:{state:State;cash:number;revision:number}}>("SELECT public.rpc_kq_medium($1,$2,$3) s",[owner,key,c])).rows[0].s;
 const removed=await command(key,remove);
 expect(removed).toMatchObject({cash:20000,revision:1,state:{plants:[],fresh:finished.fresh,processed:finished.processed}});
 expect(removed.state.organicV2).toMatchObject({live:{},litterN:0,processedN:800});
 expect(await command(key,remove)).toEqual(removed);
 const oldWindow=(await db.query<{closed:boolean}>("SELECT ends_at<=now() closed FROM public.kq_bed_root_water_windows WHERE user_id=$1 AND plant_id=$2",[owner,plantId])).rows[0];
 expect(oldWindow.closed).toBe(true);
 const newId=randomUUID();
 const renew={action:"bed-companion-plant",zoneId:"bac",expectedRevision:1,species:"basil",container:"bed",position:0,expectedPriceCents:500};
 const planted=await command(newId,renew);
 expect(planted).toMatchObject({revision:2,cash:19500,state:{plants:[{id:newId,biomass:12,position:0,stage:"seedling"}]}});
 expect(planted.state.organicV2.live[newId]).toEqual({mass:12,n:0});
 expect(planted.state.organicV2).toMatchObject({litterN:0,processedN:800});
 expect(await command(newId,renew)).toEqual(planted);
 expect(await command(key,remove)).toEqual(planted); // old receipt can't remove the replacement
 const proof=(await db.query<{n:number}>("SELECT count(*)::int n FROM public.kq_medium_receipts WHERE user_id=$1",[owner])).rows[0];
 expect(proof.n).toBe(2);

 // The new reading is an observation of the existing funded book. It does
 // not add anything to the balance, nor credit a kept clipping immediately.
 const living={...initial(60,12,70,2400),fresh:0,
   organicAccountV2:{purchased:3,returned:0,matured:0}};
 const cutter=await create(living,true);
 await db.query("INSERT INTO public.kq_equipment_wallets VALUES($1,20000,now())",[cutter]);
 await db.query("INSERT INTO public.kq_warehouse_layouts VALUES($1,$2)",[cutter,{zones:[{id:"bac",active:true,width:1,height:1,optionCodes:["SIM-SUBSTRATE-01"]}]}]);
 await db.query("INSERT INTO public.kq_bed_root_water_windows(user_id,zone_id,plant_id,phase,starts_at,ends_at,demand_per_day) VALUES($1,'bac',$2,1,now()-interval '1 day',now()+interval '1 day',1)",[cutter,plantId]);
 const readCuts=async()=>(await db.query<{s:{previews:unknown[];history:unknown[]}}>("SELECT public.kq_living_bed_snapshot_before_fauna_placement($1)#>'{beds,bac,companionCuts}' s",[cutter])).rows[0].s;
 const initialReading=await readCuts();
 expect(initialReading).toMatchObject({previews:[{companionId:plantId,matterPoints:20,nitrogenMilliPoints:800}],history:[]});
 expect(await readCuts()).toEqual(initialReading); // read-only projection
 const cutKey=randomUUID(),cut={action:"bed-companion-prune",zoneId:"bac",expectedRevision:0,companionId:plantId,residueDisposition:"keep"};
 const cutCommand=async(key:string,c:object)=>(await db.query<{s:{state:State;cash:number;revision:number}}>("SELECT public.rpc_kq_medium($1,$2,$3) s",[cutter,key,c])).rows[0].s;
 const cutDone=await cutCommand(cutKey,cut);
 expect(cutDone).toMatchObject({cash:20000,revision:1,state:{fresh:20,organicV2:{litterN:800,processedN:0}}});
 expect(await cutCommand(cutKey,cut)).toEqual(cutDone);
 const afterCut=await readCuts();
 expect(afterCut).toMatchObject({previews:[{matterPoints:13,nitrogenMilliPoints:520}],history:[{id:cutKey,companionId:plantId,matterPoints:20,nitrogenMilliPoints:800,disposition:"keep"}]});
 const exported=await cutCommand(randomUUID(),{...cut,expectedRevision:1,residueDisposition:"outside"});
 expect(exported).toMatchObject({cash:20000,revision:2,state:{fresh:20,organicV2:{litterN:800},outsideCompanionN:520}});
 expect((await readCuts()).history).toMatchObject([{id:cutKey,nitrogenMilliPoints:800},{matterPoints:13,nitrogenMilliPoints:0,disposition:"outside"}]);
 expect((await db.query<{n:string}>("SELECT nitrogen_sealed::text n FROM public.kq_living_beds WHERE user_id=$1",[cutter])).rows[0].n).toBe("0");
 expect((await db.query<{v:unknown}>("SELECT public.kq_companion_cut_reading($1,false) v",[living])).rows[0].v).toMatchObject({previews:[{nitrogenMilliPoints:null}],history:[]});
},60000);
