import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import { isKqRootNitrogen, type KqRootNitrogen, type KqRootMineral } from "../kq-root-nitrogen";
import type { KqWarehouseCareSnapshot } from "../kanab-quest-warehouse-care";

const sql=(name:string)=>readFileSync("supabase/migrations/"+name+".sql","utf8");
const base="WAREHOUSE-NUTRITION-BASE", mg="WAREHOUSE-NUTRITION-SUPPLEMENT";

it("conserve chaque apport de base livré, même entre deux relevés ou avant un supplément",async()=>{
 const db=new PGlite();
 try{
  await installWarehouseCareFixture(db,{network:true});
  await db.exec(`CREATE TABLE kq_living_beds(user_id uuid,zone_id text,active_run uuid,reserve int,mix jsonb,
   mulch_code text,mulch_since timestamptz,companion_state jsonb,mulch_reactive boolean default false);
   CREATE TABLE kq_bed_habitat_history(user_id uuid,zone_id text,run_id uuid,since timestamptz,closed_at timestamptz,slot int);
   CREATE FUNCTION rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql AS 'SELECT NULL::timestamptz';`);
  for(const [file,fn] of [["20261205001600_kq_culture_play_windows","game_elapsed_seconds"],
    ["20261210231500_kq_bed_habitat_history","bed_habitat_air"]]){
   const definition=sql(file).match(new RegExp("CREATE (?:OR REPLACE )?FUNCTION public.kq_"+fn+"[(][\\s\\S]*?\\$\\$;"))![0];
   await db.exec(definition);
  }
  for(const file of ["20261216201500_kq_root_nitrogen_checkpoint","20261216203000_kq_root_phosphore_potassium",
   "20261216205000_kq_root_magnesium_receipts","20261217104500_kq_root_soil_nitrogen"])
   await db.exec(sql(file));
  for(const [sequence,doses,nPoints,mgPoints] of [["B",1,8,0],["BB",1,16,0],["BM",1,8,3],["MB",1,8,3],["BB",2,32,0]] as const){
   const user=randomUUID(),run=randomUUID(),plantedAt=new Date(Date.now()-86400000).toISOString();
   const zone={id:"a",x:3,y:3,width:2,height:1,active:true};
   await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,250000)",[user]);
   await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)",[user,{floor:{columns:40,rows:25},zones:[zone],stationPlacements:[]}]);
   await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at) VALUES($1,$2,'a',$3,$4)",[run,user,{
    warehouse:{activeAreaM2:2,preparationVersion:1},warehousePreparations:{a:{used:{}}},stageIndex:1,phase:"prepare",
    cultureCycle:{rootNitrogenVersion:1,rootMgVersion:1,plantedAt,events:Array.from({length:5},()=>({status:"upcoming"}))}
   },plantedAt]);
   await db.query("INSERT INTO kq_living_beds VALUES($1,'a',$2,4,$3)",[user,run,{profile:{air:62}}]);
   for(const code of [base,mg])await db.query("INSERT INTO kq_warehouse_input_stock VALUES($1,$2,5,5,'{[0,5)}')",[user,code]);
   const care=async(command:object)=>(await db.query<{s:KqWarehouseCareSnapshot}>(
    "SELECT rpc_kq_warehouse_care_orders($1,$2) s",[user,command])).rows[0].s;
   for(const [i,product] of [...sequence].entries()){
    const choice={kind:"nutrition",zoneIds:["a"],productCode:product==="B"?base:mg,inputDoses:doses};
    const quote=(await care({...choice,action:"quote"})).quote!;
    expect(quote.targets[0]).toMatchObject({accepted:true,inputDoses:doses});
    const cmd={...choice,action:"enqueue",expectedQuoteKey:quote.quoteKey,requestKey:randomUUID()};
    await care(cmd);
    const offset=i===0?"8 hours":"1 second";
    await db.query(`UPDATE kq_warehouse_cleaning_work SET starts_at=now()-$2::interval-interval '20 seconds',
      works_at=now()-$2::interval-interval '13 seconds',ends_at=now()-$2::interval WHERE user_id=$1 AND care_status='active'`,[user,offset]);
    await care(cmd);
    await care(cmd);
   }
   // The first case plants and delivers before the upgrade. Its last
   // provable dose must still be credited once after the migration.
   if(sequence==="B")await db.exec(sql("20261218090000_kq_bed_transaction_integrity"));
   const stock=(await db.query<{quantity:number}>("SELECT quantity FROM kq_warehouse_input_stock WHERE user_id=$1 AND code=$2",[user,base])).rows[0];
   expect(Number(stock.quantity)).toBe(5-nPoints/8);
   const openedAt=new Date().toISOString();
   const open=async(i:number)=>(await db.query<{e:{rootNitrogen:KqRootNitrogen;rootMg:KqRootMineral}}>(
    `WITH guard AS MATERIALIZED(SELECT set_config('kq.culture_cycle_settling',$1::text,true))
      UPDATE kq_runs SET state=jsonb_set(state,$2,$3) FROM guard WHERE id=$1::uuid RETURNING state#>($2::text[]) e`,
    [run,["cultureCycle","events",String(i)],{status:"available",openedAt,irrigation:{runId:run,zoneId:"a",waterPercent:65}}])).rows[0].e;
   const first=await open(0);
   expect(isKqRootNitrogen(first.rootNitrogen)).toBe(true);
   expect(first.rootNitrogen.credited).toBe(nPoints);
   expect(first.rootMg.credited).toBe(mgPoints);
   expect(await open(0)).toEqual(first);
   expect(await open(1)).toMatchObject({rootNitrogen:{credited:0,availableBefore:first.rootNitrogen.remaining},rootMg:{credited:0}});
  }
 }finally{await db.close();}
},60000);
