import {randomUUID} from "node:crypto";
import type {PGlite} from "@electric-sql/pglite";
import {expect} from "vitest";
import type {KqBedMixProfile,KqBedMixQuote,KqMediumSnapshot} from "../kq-medium-recipes";
import {isKqBedResources,type ResourcePoints} from "../kq-bed-resources";
import {getKqMulchCultureDays,type KqMulchNutrients} from "../kq-bed-mulch";
import {estimateKqTopdressRelease,getKqTopdressChoices,recommendKqTopdress} from "../kq-bed-topdress-choice";

/** Run on the living-bed fixture after applying the 160300 migration. */
export async function checkBedInputs(db:PGlite) {
 const profiles=(await db.query<{profile:KqBedMixProfile}>(`
  SELECT kq_bed_mix_profile(0,0,c,0) profile FROM generate_series(0,150) c ORDER BY c`)).rows.map(x=>x.profile);
 const elements=["n","p","k","mg"] as const;
 expect(profiles[0].minerals).toEqual({available:{n:18,p:9,k:15,mg:6},slow:{n:18,p:9,k:15,mg:6},byStep:{}});
 expect(profiles[14].minerals?.available).toEqual(profiles[15].minerals?.available);
 expect(profiles[14].minerals?.slow).toEqual({n:35,p:17,k:29,mg:12});
 expect(profiles[15].minerals?.slow).toEqual({n:36,p:18,k:30,mg:12});
 expect(profiles[40]).toEqual(profiles[41]);
 expect(profiles[150].rootStress).toBeGreaterThan(profiles[40].rootStress);
 for(const element of elements){
  const total=profiles.map(({minerals})=>minerals!.available[element]+minerals!.slow[element]);
  expect(total.slice(1).every((n,i)=>n>=total[i]&&n-total[i]<=3)).toBe(true);
  expect(total.slice(15).every(n=>n===total[15])).toBe(true);
 }
 const old=(await db.query<{balance:{available:ResourcePoints;slow:ResourcePoints;nextStep:number}}>(`
  SELECT kq_resource_open(jsonb_populate_record(null::kq_living_beds,
   '{"reserve":3,"mix":{"dosage":{"compost":41},"profile":{"reserve":3}}}'),false) balance`)).rows[0].balance;
 expect(old).toMatchObject({available:profiles[0].minerals?.available,slow:profiles[0].minerals?.slow,nextStep:2});

 const owner=randomUUID(),zoneId="bac";
 const layout={version:1,floor:{columns:10,rows:10},zones:[{id:zoneId,name:"Bac",active:true,x:3,y:4,width:1,height:1,optionCodes:["SIM-SUBSTRATE-01"]}],stationPlacements:[]};
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,250000)",[owner]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,layout]);
 await db.query("INSERT INTO kq_medium_ingredient_stock VALUES($1,'KIT-COMPOST',7000)",[owner]);
 const act=async(cmd?:object,key:string|null=cmd?randomUUID():null)=>
  (await db.query<{s:KqMediumSnapshot&{mixQuote:KqBedMixQuote}}>("SELECT rpc_kq_medium($1,$2,$3) s",[owner,key,cmd??null])).rows[0].s;
 const command={action:"bed-mix-quote",zoneId,expectedArea:1,dosage:{verm:0,structure:0,compost:7,biochar:0}};
 const quote=(await act(command)).mixQuote;
 const fill={...command,action:"bed-mix",quoteKey:quote.quoteKey},key=randomUUID();
 const paid=await act(fill,key),replay=await act(fill,key);
 expect(paid.cashCents).toBe(250000-quote.costCents);
 expect(replay.cashCents).toBe(paid.cashCents);
 const living=paid.livingSoil!;
 let bed=living.beds.bac;
 expect(bed.resources!.available).toEqual(quote.profile.minerals!.available);
 expect(bed.resources!.slow).toEqual(quote.profile.minerals!.slow);
 expect(bed.resources!.nextStep).toBe(3);
 const opening=bed.resources!.opening;
 for(let i=0;i<3;i++){
  const run=randomUUID();
  const state={warehouse:{version:2,zoneId,activeAreaM2:1,preparationVersion:2},warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare"};
  await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,$3,$4,now(),65,now())",[run,owner,zoneId,state]);
  await db.query("UPDATE kq_runs SET status='completed' WHERE id=$1",[run]);
  bed=(await act()).livingSoil!.beds.bac;
  expect(isKqBedResources(bed.resources)).toBe(true);
  expect(bed.resources!.opening).toEqual(opening);
  expect(bed.resources!.nextStep).toBe(2-i);
  if(i<2)await act({action:"bed-tidy",zoneId,expectedRevision:bed.revision,cover:false});
 }
 expect(bed.resources!.slow).toEqual({n:0,p:0,k:0,mg:0});
 expect(bed.resources!.available).toEqual(opening);

 const options=living.mulchOptions!;
 expect(getKqMulchCultureDays(options.leaves)).toBe(60);
 const choices=getKqTopdressChoices(options,{},1,200000,720);
 expect(choices).toHaveLength(7);
 expect(recommendKqTopdress(choices,"p",2,33)?.choice.code).toBe("kitchen-compost");
 const curves=(await db.query<{code:string;d:number;dry:boolean;released:KqMulchNutrients}>(`
  WITH catalog AS (SELECT m.code,m.days,'2026-07-01'::timestamptz t,rpc_kq_game_clock_cutover() cut
    FROM kq_bed_mulch_options() m WHERE code=ANY($1::text[])),
  inputs AS (SELECT code,t,cut,dry,jsonb_populate_record(null::kq_living_beds,
    jsonb_build_object('user_id',gen_random_uuid(),'zone_id','bac','topdress_code',code,'topdress_since',t,
     'topdress_until',kq_game_elapsed_deadline(t,days*86400,cut),'topdress_reactive',dry)) b
    FROM catalog CROSS JOIN unnest(ARRAY[true,false]) dry)
  SELECT code,d,dry,kq_bed_topdress_layer(b,kq_game_elapsed_deadline(t,d*14400,cut))->'released' released
  FROM inputs CROSS JOIN unnest(ARRAY[0,7,21,33,48,84,360]) d`,[choices.map(x=>x.code)])).rows;
 expect(curves.length).toBe(98);
 for(const sample of curves){
  const choice=choices.find(c=>c.code===sample.code)!;
  expect(estimateKqTopdressRelease(choice,sample.d,sample.dry),JSON.stringify(sample)).toEqual(sample.released);
 }
}
