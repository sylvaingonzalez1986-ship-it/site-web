import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { makeRoomLifeDb } from "../../scripts/fixtures/warehouse-room-life-db.mjs";
import { advanceKqStage, resolveKqStage, startKqGame } from "./kanab-quest-game";
import { createKqFlower } from "./kanab-quest-battle";
import { encodeKqSave, parseKqGameSave } from "./kanab-quest-persistence";
import { createKqWarehouseStarter, getKqWarehouseQuote, getKqWarehouseRunSnapshot } from "./kanab-quest-warehouse";
import { projectKqRoomCropAdjustment } from "./kq-room-life-crop";

function farm() {
  const start = createKqWarehouseStarter();
  const code = "SIM-CLIMATE-UNIT-03";
  const fixtures = [{ id:"head",assetId:"a",code,x:1,y:0 }];
  const layout = getKqWarehouseQuote({...start,roomEquipment:fixtures},start).nextState;
  const warehouse = getKqWarehouseRunSnapshot(layout,1,"starter");
  return {layout,warehouse,fixtures};
}
function atLastAction(warehouse: ReturnType<typeof getKqWarehouseRunSnapshot>) {
  let game = startKqGame(300,{warehouse});
  for(let stage=0; stage<=5; stage++) {
    game=resolveKqStage({...game,phase:"rolled",dice:[6,6,6]});
    if(stage<5) game=advanceKqStage(game);
  }
  return game;
}

it("une demi-culture sans climat réduit le résultat sans changer la réservation et la facture de départ",() => {
  const {warehouse}=farm();
  const service=warehouse.sourceState.roomEquipmentService!.starter;
  const straight={zoneId:"starter",totalSeconds:120,periods:[{coverage:service,seconds:120}]};
  const interrupted={...straight,periods:[{coverage:service,seconds:60},{coverage:{},seconds:60}]};
  const adjustment=projectKqRoomCropAdjustment(warehouse,interrupted)!;
  expect(adjustment.estimatedServiceCents).toBe(Math.round(service.cycleCostCents/2));
  expect(adjustment.potentialGrams).toBeLessThan(warehouse.estimatedHarvestGrams);
  expect(projectKqRoomCropAdjustment(warehouse,straight)).toMatchObject({potentialGrams:warehouse.estimatedHarvestGrams,missingQualityPoints:0});
  expect(projectKqRoomCropAdjustment(warehouse,{...straight,totalSeconds:121})).toBeNull();
  const before=atLastAction(warehouse);
  const control=advanceKqStage(before);
  const harvested=advanceKqStage(before,undefined,adjustment);
  expect(harvested.harvestGrams).toBeLessThan(control.harvestGrams!);
  expect(harvested.quality).toBeLessThanOrEqual(control.quality);
  expect(harvested.warehouse).toBe(before.warehouse);
  expect(harvested.energy).toBe(before.energy);
  expect(createKqFlower(harvested).stats).toBeDefined();
  expect(parseKqGameSave(encodeKqSave(harvested))).toEqual(harvested);
  expect(advanceKqStage(harvested,undefined,adjustment)).toBe(harvested);
});

it("le serveur fige le service à la coupe ; l’absence et le temps au Séchoir ne le prolongent pas",async()=>{
  const db=await makeRoomLifeDb();
  const owner="a5a7db7b-8bee-425d-aa83-11c1d367015c", run="5871f231-97b5-48a5-b473-89512445e357";
  try{
    await db.exec("CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid NOT NULL,warehouse_zone_id text,status text NOT NULL,state jsonb NOT NULL);");
    await db.exec(readFileSync("supabase/migrations/20261214063000_kq_room_life_preview.sql","utf8"));
    await db.exec("CREATE TABLE public.room_crop_test_time(t timestamptz NOT NULL);CREATE OR REPLACE FUNCTION public.kq_room_life_now() RETURNS timestamptz LANGUAGE sql VOLATILE SET search_path='' AS $$ SELECT t FROM public.room_crop_test_time $$;");
    await db.query("INSERT INTO public.room_crop_test_time VALUES('2026-01-01T00:00:00Z')");
    const {layout,warehouse,fixtures}=farm();
    await db.query("INSERT INTO auth.users VALUES($1)",[owner]);
    await db.query("INSERT INTO public.kq_room_life_preview_accounts VALUES($1)",[owner]);
    await db.query("INSERT INTO public.kq_warehouse_layouts VALUES($1,$2,$3)",[owner,JSON.stringify(layout),JSON.stringify(
      fixtures.map(f=>({id:f.assetId,code:f.code,kind:"option",zoneId:null,quantity:1,wearPercent:0})))]);
    const seed={warehouse,stageIndex:0,cultureCycle:{}};
    await db.query("INSERT INTO public.kq_runs VALUES($1,$2,'starter','active',$3)",[run,owner,JSON.stringify(seed)]);
    await db.query("UPDATE public.kq_room_life SET usable_seconds=120 WHERE user_id=$1",[owner]); // accelerated threshold witness only
    await db.query("UPDATE public.room_crop_test_time SET t=t+interval '240 seconds'");
    await db.query("UPDATE public.kq_runs SET state=$2 WHERE id=$1",[run,JSON.stringify({...seed,stageIndex:5})]);
    const read=async()=> (await db.query<{r:unknown}>("SELECT public.rpc_kq_room_life_crop_service($1,$2) r",[owner,run])).rows[0].r;
    const delivery=await read();
    expect(delivery).toMatchObject({zoneId:"starter",totalSeconds:240,periods:[expect.objectContaining({seconds:120}),expect.objectContaining({seconds:120})]});
    expect(projectKqRoomCropAdjustment(warehouse,delivery)?.potentialGrams).toBeLessThan(warehouse.estimatedHarvestGrams);
    await db.query("UPDATE public.room_crop_test_time SET t=t+interval '7 days'");
    await db.query("UPDATE public.kq_runs SET state=$2,status='completed' WHERE id=$1",[run,JSON.stringify({...seed,stageIndex:5})]);
    expect(await read()).toEqual(delivery);
    expect((await db.query("SELECT zones FROM public.kq_room_life_cursor WHERE user_id=$1",[owner])).rows).toEqual([{zones:[]}]);
  } finally {await db.close();}
},30_000);
