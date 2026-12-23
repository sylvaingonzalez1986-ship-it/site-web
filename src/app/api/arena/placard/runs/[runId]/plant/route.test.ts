import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { getKqBuddieCultivationProfile } from "@/lib/kanab-quest-buddie-cultivation";
import { createKqCultureCycle } from "@/lib/kanab-quest-culture-cycle";
import { getKqCultureCycleBoundary, recordKqCultureCycleAction } from "@/lib/kanab-quest-culture-cycle-engine";
import { startKqGame, advanceKqStage } from "@/lib/kanab-quest-game";
import { encodeKqSave,parseKqGameSave } from "@/lib/kanab-quest-persistence";
import { getKqPlantView,prepareKqPlantCommand } from "@/lib/kq-plant-care";
import { createKqWarehouseStarter, getKqWarehouseRunSnapshot } from "@/lib/kanab-quest-warehouse";
import { GET, POST } from "./route";

const {session,client,clock,limit,logRejection}=vi.hoisted(()=>({session:vi.fn(),client:vi.fn(),clock:vi.fn(),limit:vi.fn(),logRejection:vi.fn()}));
vi.mock("@/lib/customer-backend",()=>({getCurrentCustomerSessionByBackend:session}));
vi.mock("@/lib/kanab-quest-player-request-access",()=>({isKqGameRequestEnabled:()=>true}));
vi.mock("@/lib/security-rate-limit",()=>({getRequestIp:()=>"127.0.0.1",hitRateLimit:limit,logRateLimitRejection:logRejection}));
vi.mock("@/lib/supabase/admin",()=>({createSupabaseServiceClient:client}));
vi.mock("@/lib/supabase/kanab-quest-culture-cycle-backend",()=>({settleKqCultureCycles:clock}));

const owner=randomUUID(),runId=randomUUID(),context={params:Promise.resolve({runId})};
const identity={customerId:owner,customer:{email:"player@example.test"}};
const url="http://localhost/api/arena/placard/runs/"+runId+"/plant";
const post=(body:unknown)=>POST(new Request(url,{method:"POST",body:JSON.stringify(body)}),context);
const command={expectedZoneId:"starter",expectedStageIndex:1,expectedTick:0,expectedRevision:0,expectedGeneration:"beta-tested",command:{kind:"orient" as const,key:"0",angle:.2}};

it("refuse avant la lecture du profil les requêtes anonymes, trop fréquentes, volumineuses ou enrichies",async()=>{
  session.mockResolvedValueOnce(null).mockResolvedValue(identity);
  limit.mockResolvedValueOnce({allowed:false,retryAfterSeconds:30}).mockResolvedValue({allowed:true});
  expect((await post(command)).status).toBe(401);
  const refused=await post(command);
  expect(refused.status).toBe(429);
  expect(refused.headers.get("Retry-After")).toBe("30");
  expect(logRejection).toHaveBeenCalledExactlyOnceWith({
    endpoint:"POST /api/arena/placard/runs/[runId]/plant",key:`kq_plant:${owner}:127.0.0.1`,ip:"127.0.0.1",
    retryAfterSeconds:30,maxHits:60,windowSeconds:60,
  });
  expect(client).not.toHaveBeenCalled();
  expect((await post("a".repeat(1024))).status).toBe(413);
  expect((await post({...command,expectedTick:undefined})).status).toBe(400);
  expect((await post({...command,plantCare:{}})).status).toBe(400);
  expect(clock).not.toHaveBeenCalled();
});

it.each([false,true])("dépasse 100 gestes dans la route et SQL, modèle nodal=%s, sans transport du journal",async(nodal)=>{
  const db=new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE kq_runs(id uuid PRIMARY KEY,user_id uuid,warehouse_zone_id text,campaign_id uuid,
        status text,updated_at timestamptz,state jsonb);
      CREATE TABLE kq_beta_reset_notices(user_id uuid PRIMARY KEY,version text NOT NULL);
    `);
    await db.exec(readFileSync("supabase/migrations/20261218110000_kq_plant_care.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/20261218194000_kq_plant_command_journal.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/20261223104000_kq_nodal_flower_cycle_guard.sql","utf8"));
    const privileges=await db.query(`SELECT has_function_privilege('authenticated',
      'public.rpc_kq_plant_command(uuid,uuid,timestamptz,text,text,bigint,integer,integer,jsonb,jsonb)','execute') player,
      has_function_privilege('service_role',
      'public.rpc_kq_plant_command(uuid,uuid,timestamptz,text,text,bigint,integer,integer,jsonb,jsonb)','execute') server,
      has_function_privilege('service_role',
      'public.rpc_kq_plant_care(uuid,uuid,timestamptz,integer,jsonb)','execute') old_server,
      has_table_privilege('service_role','public.kq_plant_command_journal','insert') direct`);
    expect(privileges.rows).toEqual([{player:false,server:true,direct:false,old_server:false}]);
    const profile=getKqBuddieCultivationProfile("HH2026-022",2);
    const now=Date.now(),businessStartedAt=new Date(now-100*86400000).toISOString();
    const planned=createKqCultureCycle({profile,businessStartedAt,plantedAt:now});
    const plantedAt=now-(Date.parse(planned.events[1].opensAt)-now)-60000;
    const cycle=createKqCultureCycle({profile,businessStartedAt,plantedAt});
    if(nodal)cycle.plantModelVersion=2;
    const warehouse=getKqWarehouseRunSnapshot(createKqWarehouseStarter(),1,"starter");
    let game=startKqGame(901,{warehouse,cultivationProfile:profile,varietyCode:profile.buddieCode,cultureCycle:cycle,deckCodes:[]});
    while(true) {
      const next=getKqCultureCycleBoundary(game,now);
      if(!next) break;
      game=next.state;
    }
    const serverNow=new Date(now).toISOString();
    await db.query("INSERT INTO kq_runs VALUES($1,$2,'starter',NULL,'active',$3,$4)",[runId,owner,serverNow,JSON.stringify(game)]);
    await db.query("INSERT INTO kq_beta_reset_notices VALUES($1,$2)",[owner,command.expectedGeneration]);
    const read=async()=> (await db.query<{state:typeof game;updated_at:string}>(
      "SELECT state,updated_at::text,warehouse_zone_id,status,campaign_id FROM kq_runs")).rows[0];
    const rpc=async(args:Record<string,unknown>)=>(await db.query<{r:unknown}>(
      "SELECT public.rpc_kq_plant_command($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) r",[
        args.p_user_id,args.p_run_id,args.p_expected_updated_at,args.p_generation,args.p_zone_id,args.p_expected_revision,
        args.p_stage,args.p_tick,JSON.stringify(args.p_command),args.p_care===null?null:JSON.stringify(args.p_care)
      ])).rows[0].r;
    session.mockResolvedValue(identity);
    limit.mockResolvedValue({allowed:true});
    clock.mockResolvedValue({serverNow});
    const filter={eq:vi.fn().mockReturnThis(),maybeSingle:async()=>({data:await read()})};
    const epoch={eq:vi.fn().mockReturnThis(),maybeSingle:async()=>({data:(await db.query("SELECT version FROM kq_beta_reset_notices")).rows[0]})};
    const call=vi.fn(async(name:string,args:Record<string,unknown>)=>{
      expect(name).toBe("rpc_kq_plant_command");
      return {data:await rpc(args)};
    });
    client.mockReturnValue({from:(tab:string)=>({select:()=>tab==="kq_beta_reset_notices"?epoch:filter}),rpc:call});

    expect((await post({...command,expectedGeneration:undefined})).status).toBe(409);
    expect((await post({...command,expectedGeneration:"beta-stale"})).status).toBe(409);
    expect((await post({...command,expectedTick:1})).status).toBe(409);
    const correct=prepareKqPlantCommand(game,now,command)!.plantCare;
    const wrong=JSON.parse(JSON.stringify(correct));
    for(const state of [wrong.checkpoint.study,wrong.checkpoint.control]){
      if(nodal)delete state.nodalFloral;
      else state.nodalFloral={version:1,sites:{}};
    }
    const beforeWrong=await read();
    // Generic state-replacing RPCs cannot change the version of an active run.
    const tampered=JSON.parse(JSON.stringify(game));
    if(nodal)delete tampered.cultureCycle.plantModelVersion;
    else tampered.cultureCycle.plantModelVersion=2;
    await expect(db.query("UPDATE kq_runs SET state=$1 WHERE id=$2",[JSON.stringify(tampered),runId])).rejects.toThrow("kq_plant_model_version_immutable");
    expect(await read()).toEqual(beforeWrong);
    expect(await rpc({p_user_id:owner,p_run_id:runId,p_expected_updated_at:beforeWrong.updated_at,
      p_generation:command.expectedGeneration,p_zone_id:command.expectedZoneId,p_expected_revision:0,
      p_stage:command.expectedStageIndex,p_tick:command.expectedTick,p_command:command.command,p_care:wrong})).toBeNull();
    expect(await read()).toEqual(beforeWrong);
    const mixed=JSON.parse(JSON.stringify(correct));
    mixed.checkpoint.control=wrong.checkpoint.control;
    expect(await rpc({p_user_id:owner,p_run_id:runId,p_expected_updated_at:beforeWrong.updated_at,
      p_generation:command.expectedGeneration,p_zone_id:command.expectedZoneId,p_expected_revision:0,
      p_stage:command.expectedStageIndex,p_tick:command.expectedTick,p_command:command.command,p_care:mixed})).toBeNull();
    expect(await read()).toEqual(beforeWrong);
    expect((await db.query("SELECT count(*)::int n FROM kq_plant_command_journal")).rows[0]).toEqual({n:0});
    const first=await post(command);
    expect(first.status).toBe(200);
    const result=await first.json();
    expect(result).toMatchObject({plantCare:{version:2,revision:1},serverNow,generation:"beta-tested",replayed:false});
    expect(filter.eq).toHaveBeenCalledWith("user_id",owner);
    expect(await (await post(command)).json()).toEqual({...result,replayed:true});
    const current=await read();
    expect(current.state).toEqual(JSON.parse(JSON.stringify({...game,plantCare:result.plantCare})));
    const wrongWholeState={...current.state,plantCare:wrong};
    await expect(db.query("UPDATE kq_runs SET state=$1 WHERE id=$2",[JSON.stringify(wrongWholeState),runId])).rejects.toThrow("kq_plant_model_checkpoint_mismatch");
    if(nodal){
      const dropped=JSON.parse(JSON.stringify(current.state));delete dropped.plantCare;
      await expect(db.query("UPDATE kq_runs SET state=$1 WHERE id=$2",[JSON.stringify(dropped),runId])).rejects.toThrow("kq_plant_model_history_immutable");
    }
    expect(await read()).toEqual(current);
    const write=call.mock.calls[0][1];
    expect(await rpc({...write,p_user_id:randomUUID()})).toBeNull();
    expect(await rpc({...write,p_generation:"beta-stale"})).toBeNull();

    // Two tabs issuing different intentions against the same revision cannot
    // both win even if both server handlers read it before the first commits.
    const race=await Promise.all([post({...command,expectedRevision:1,command:{kind:"orient",key:"0",angle:.4}}),
      post({...command,expectedRevision:1,command:{kind:"orient",key:"0",angle:-.4}})]);
    expect(race.map(r=>r.status).sort()).toEqual([200,409]);
    for(let revision=2;revision<112;revision++) {
      const next=await post({...command,expectedRevision:revision,command:{kind:"orient",key:"0",angle:revision%2?.123456789012345:-.123456789012345}});
      expect(next.status,"revision "+revision).toBe(200);
    }
    const final=await read();
    const persisted=final.state.plantCare;
    expect(persisted).toMatchObject({version:2,revision:112,checkpoint:{tick:0}});
    expect(persisted?.checkpoint.study.progress).toEqual(result.plantCare.checkpoint.study.progress);
    expect(JSON.stringify(persisted).length).toBeLessThan(1500);
    const journal=(await db.query<{n:number; bytes:number}>(`SELECT count(*)::int n,
      octet_length(jsonb_agg(jsonb_build_object('tick',tick,'command',command) ORDER BY revision)::text) bytes
      FROM kq_plant_command_journal`)).rows[0];
    expect(journal.n).toBe(112);
    expect(journal.bytes).toBeGreaterThan(8192);
    expect(await (await post(command)).json()).toMatchObject({plantCare:persisted,replayed:true});
    expect(await read()).toEqual(final);
    expect(await (await GET(new Request(url),context)).json()).toEqual({serverNow,cycle:game.cultureCycle,stageIndex:1,
      generation:"beta-tested",powerOutage:false,zoneId:"starter",plantCare:persisted});
    expect((await post({...command,command:{kind:"section",key:"0",level:1}})).status).toBe(409);
    await db.query("UPDATE kq_beta_reset_notices SET version='beta-next' WHERE user_id=$1",[owner]);
    expect((await post(command)).status).toBe(409);
    expect(await read()).toEqual(final);
    if(nodal){
      // A normal end-of-cycle rewrite and non-destructive archive are allowed.
      const end=Date.parse(cycle.events[4].closesAt)+86400000;
      let reached=final.state;
      while(true){const next=getKqCultureCycleBoundary(reached,end);if(!next)break;reached=next.state;}
      const dry=recordKqCultureCycleAction(reached,advanceKqStage(reached),"advance",end);
      expect(dry.plantReceipt).toBeDefined();
      await db.query("UPDATE kq_runs SET state=$1 WHERE id=$2",[JSON.stringify(dry),runId]);
      const paid=await read();
      const modified={...dry,plantReceipt:{...dry.plantReceipt,yieldPercent:20}};
      await expect(db.query("UPDATE kq_runs SET state=$1 WHERE id=$2",[JSON.stringify(modified),runId])).rejects.toThrow("kq_plant_model_history_immutable");
      expect(await read()).toEqual(paid);
      await db.query("UPDATE kq_runs SET status='archived' WHERE id=$1",[runId]);
      expect((await read()).state).toEqual(paid.state);
    }
  } finally {await db.close();}
},30000);

it("relit la plante conduite avec chacun des paillages du catalogue SQL, sans altérer la sauvegarde",async()=>{
 const db=new PGlite();
 try{
  // Exercise the real successive catalog definitions rather than duplicating
  // their numeric values in this fixture. No live database or player data.
  for(const migration of ["20261210230000_kq_bed_mulch","20261217101500_kq_organic_surface_inputs","20261217103000_kq_terralba_surface_inputs"]){
   const sql=readFileSync("supabase/migrations/"+migration+".sql","utf8");
   const catalog=sql.match(/CREATE(?: OR REPLACE)? FUNCTION public\.kq_bed_mulch_options\(\)[\s\S]*?\$\$;/)?.[0];
   expect(catalog,migration).toBeDefined();
   if(migration.includes("terralba_surface")){
    await db.exec("ALTER FUNCTION public.kq_bed_mulch_options() RENAME TO kq_bed_mulch_options_before_terralba");
   }
   await db.exec(catalog!);
  }
  const options=(await db.query<{code:string;slow:number}>("SELECT code,slow FROM public.kq_bed_mulch_options() ORDER BY code")).rows;
  expect(options).toHaveLength(12);
  expect(options).toContainEqual({code:"terralba-alfalfa",slow:5});
  const profile=getKqBuddieCultivationProfile("HH2026-022",2);
  const plantedAt=Date.UTC(2026,11,17,6);
  const cycle=createKqCultureCycle({profile,businessStartedAt:new Date(plantedAt).toISOString(),plantedAt});
  const growth=Date.parse(cycle.events[1].opensAt);
  const flower=Date.parse(cycle.events[2].opensAt);
  const warehouse=getKqWarehouseRunSnapshot(createKqWarehouseStarter(),1,"starter");
  let game=startKqGame(901,{warehouse,cultivationProfile:profile,varietyCode:profile.buddieCode,cultureCycle:cycle,deckCodes:[]});
  const advanceTo=(at:number)=>{
   while(true){const next=getKqCultureCycleBoundary(game,at);if(!next)break;game=next.state;}
  };
  advanceTo(growth);
  const view=getKqPlantView(game.cultureCycle!,growth);
  const saved=prepareKqPlantCommand(game,growth,{...command,expectedStageIndex:game.stageIndex,expectedTick:view.tick,command:{...command.command,kind:"orient"}});
  expect(saved).not.toBeNull();
  game={...game,plantCare:saved!.plantCare};
  advanceTo(flower);
  const serverNow=new Date(flower).toISOString();
  const until=new Date(Date.parse(cycle.events[4].opensAt)).toISOString();
  const rpc=vi.fn();
  const filter={eq:vi.fn().mockReturnThis(),maybeSingle:vi.fn()};
  const epoch={eq:vi.fn().mockReturnThis(),maybeSingle:vi.fn().mockResolvedValue({data:{version:"beta-tested"}})};
  session.mockResolvedValue(identity);
  limit.mockResolvedValue({allowed:true});
  clock.mockResolvedValue({serverNow});
  client.mockReturnValue({from:(tab:string)=>({select:()=>tab==="kq_beta_reset_notices"?epoch:filter}),rpc});
  const read=async(raw:unknown)=>{
   filter.maybeSingle.mockResolvedValue({data:{state:raw,status:"active",warehouse_zone_id:"starter",campaign_id:null,updated_at:serverNow}});
   return GET(new Request(url),context);
  };
  for(const {code,slow} of options){
   const state={...game,livingBedMulch:{zoneId:"starter",until,slow}};
   const snapshot=JSON.parse(JSON.stringify(state));
   expect(parseKqGameSave(encodeKqSave(state)),code).toEqual(snapshot);
   const answer=await read(state);
   expect(answer.status,code).toBe(200);
   expect(await answer.json()).toMatchObject({cycle:state.cultureCycle,zoneId:"starter",
    stageIndex:state.stageIndex,plantCare:saved!.plantCare,serverNow});
   expect(JSON.parse(JSON.stringify(state))).toEqual(snapshot);
  }
  for(const cover of [
   {zoneId:"wrong",until,slow:5},{zoneId:"starter",until:"invalid",slow:5},
   ...[-1,0,8,4.5,999,"5",null].map(slow=>({zoneId:"starter",until,slow}))
  ]){
   const state={...game,livingBedMulch:cover};
   expect(parseKqGameSave(encodeKqSave(state))).toBeNull();
   expect((await read(state)).status).toBe(409);
  }
  expect(filter.eq).toHaveBeenCalledWith("user_id",owner);
  expect(filter.eq).toHaveBeenCalledWith("id",runId);
  expect(rpc).not.toHaveBeenCalled();
 }finally{await db.close();}
},30000);
