import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { getKqEquipmentLifetimeSeconds, KQ_MIN_EQUIPMENT_LIFETIME_SECONDS } from "./kq-equipment-lifetime-policy";
import { makeRoomLifeDb } from "../../scripts/fixtures/warehouse-room-life-db.mjs";

const repertoire = new URL("../../", import.meta.url);
const script = (file: string) => readFileSync(new URL(file, repertoire), "utf8");
const A = "184a94b9-c7ba-4e31-b471-007b72ad0a42", B = "a22ad13d-2865-4db4-b134-bbac919b082a";
const code = "SIM-CLIMATE-UNIT-01";
const at = (seconds: number) => new Date(Date.UTC(2026, 0, 1) + seconds * 1000).toISOString();
const event = (n: number) => `00000000-0000-4000-8000-${n.toString().padStart(12, "0")}`;
const plant = (id: string, x: number, y: number) => ({ id, x, y, width: 1, height: 1, active: true });
const item = (id: string, x: number, y: number) => ({ id: "fixture-" + id, assetId: id, code, x, y });
const asset = (id: string, quantity = 1) => ({ id, kind: "option", code, zoneId: null, quantity, wearPercent: 0, purchaseUnitCents: 28_999 });
const floor = { floor: { columns: 12, rows: 10 }, zones: [plant("nord", 2, 1), plant("sud", 9, 8)],
  roomEquipment: [item("a", 1, 1), item("b", 9, 7)] };
type View = { revision: number; usedSeconds: number; remainingSeconds: number; operational: boolean; paidCents?: number; replayed?: boolean };
async function select<T>(db: PGlite, sql: string, ...args: unknown[]) {
  return (await db.query<{ r: T }>(`select ${sql} r`, args)).rows[0].r;
}
async function setFloor(db: PGlite, who: string, plan: object, items: object[]) {
  await db.query("INSERT INTO public.kq_warehouse_layouts VALUES ($1,$2,$3) ON CONFLICT(user_id) DO UPDATE SET state=excluded.state,culture_assets=excluded.culture_assets", [
    who, JSON.stringify(plan), JSON.stringify(items),
  ]);
}
async function fixture() {
  const db = await makeRoomLifeDb();
  for (const [who, strength] of [[A, "handyperson"], [B, "merchant"]]) {
    await db.query("INSERT INTO auth.users VALUES ($1);", [who]);
    await db.query("INSERT INTO public.kq_equipment_wallets VALUES ($1);", [who]);
    await db.query("INSERT INTO public.arena_chanvrier_profiles(user_id,nickname,gender,clothing,skin,strength) VALUES($1,'temoin','male','teal','honey',$2);", [who,strength]);
    await setFloor(db, who, floor, [asset("a"), asset("b")]);
    for (const id of ["a", "b"]) await db.query("INSERT INTO public.kq_room_life_lab(user_id,asset_id,code,usable_seconds,enrolled_at) VALUES($1,$2,$3,100,$4)", [who,id,code,at(0)]);
  }
  return db;
}

it("une même machine ne s’use qu’une fois pendant le chevauchement, tombe en panne sans effacer le plan, et le bon exemplaire repart", async () => {
  const db = await fixture();
  try {
    const recordUsage = (who: string, id: string, n: number, x: number, y: number) =>
      select<View>(db, "public.kq_room_life_lab_use($1,$2,$3,$4,$5)", who,id,event(n),at(x),at(y));
    const repair = (who: string, id: string, version: number, n: number, t: number) =>
      select<View>(db, "public.kq_room_life_lab_repair($1,$2,$3,$4,$5)", who,id,version,event(n),at(t));
    const view = (who: string, id: string) => select<View>(db, "public.kq_room_life_lab_view($1,$2)", who,id);
    const service = () => select<Record<string,{ climateM2: number }>>(db, "public.kq_room_life_lab_service($1,(select state from public.kq_warehouse_layouts where user_id=$1))", A);
    expect((await service()).nord.climateM2).toBe(1);
    expect(await recordUsage(A,"a",1,0,45)).toMatchObject({ usedSeconds:45, revision:1 });
    expect(await recordUsage(A,"a",2,30,70)).toMatchObject({ usedSeconds:70, remainingSeconds:30, revision:2 });
    expect(await recordUsage(A,"a",1,0,45)).toMatchObject({ usedSeconds:70, revision:2 });
    await expect(recordUsage(A,"a",1,0,46)).rejects.toThrow("room_life_event_mismatch");
    expect(await recordUsage(A,"a",3,80,110)).toMatchObject({ usedSeconds:100, operational:false, revision:3 });
    expect((await service()).nord.climateM2).toBe(0);
    expect((await service()).sud.climateM2).toBe(1);
    expect(await select(db,"(select state from public.kq_warehouse_layouts where user_id=$1)",A)).toEqual(floor);
    expect(await view(A,"b")).toMatchObject({ usedSeconds:0, revision:0 });
    expect(await view(B,"a")).toMatchObject({ usedSeconds:0, revision:0 });
    await recordUsage(B,"a",1,0,105);
    await expect(repair(B,"a",1,9,110)).rejects.toThrow("room_life_handyperson_required");
    await expect(repair(A,"a",2,9,110)).rejects.toThrow("room_life_state_changed");

    await setFloor(db,A,{...floor,roomEquipment:[floor.roomEquipment[1]]},[asset("a"),asset("b")]);
    await expect(repair(A,"a",3,9,110)).rejects.toThrow("room_life_machine_unavailable");
    expect(await view(A,"a")).toMatchObject({ operational:false });
    await setFloor(db,A,{...floor,roomEquipment:[item("a", 2, 2),floor.roomEquipment[1]]},[asset("a",2),asset("b")]);
    await expect(repair(A,"a",3,9,110)).rejects.toThrow("room_life_machine_unavailable");
    await setFloor(db,A,{...floor,roomEquipment:[item("a", 2, 2),floor.roomEquipment[1]]},[asset("a"),asset("b")]);
    const receipt = await repair(A,"a",3,9,110);
    expect(receipt).toMatchObject({ operational:true, usedSeconds:0, remainingSeconds:100, paidCents:0, revision:4, replayed:false });
    expect((await service()).nord.climateM2).toBe(1);
    expect(await repair(A,"a",3,9,120)).toEqual({...receipt,replayed:true});
    await expect(repair(A,"b",3,9,120)).rejects.toThrow("room_life_repair_mismatch");
    expect(await recordUsage(A,"a",4,50,105)).toMatchObject({ usedSeconds:0, revision:4 });
    expect(await recordUsage(A,"a",5,108,116)).toMatchObject({ usedSeconds:6, revision:5 });
    expect(await view(A,"b")).toMatchObject({ usedSeconds:0, revision:0 });
    const privilege = await select(db,"has_function_privilege('authenticated','public.kq_room_life_lab_repair(uuid,text,integer,uuid,timestamptz)','execute')");
    expect(privilege).toBe(false);
  } finally { await db.close(); }
},30_000);

it("rattrape le même temps d’usage que le suivi régulier, sans créditer les intervalles non joués", async () => {
  const db = await fixture();
  try {
    const recordUsage = (id: string, n: number, x: number, y: number) =>
      select<View>(db, "public.kq_room_life_lab_use($1,$2,$3,$4,$5)", A,id,event(n),at(x),at(y));
    for (let n=0;n<10;n++) await recordUsage("a",n+1,n*5,n*5+5);
    for (let n=14;n<20;n++) await recordUsage("a",n+1,n*5,n*5+5);
    await recordUsage("b",21,0,50);
    const resumed = await recordUsage("b",22,70,100);
    const measured = await select<View>(db,"public.kq_room_life_lab_view($1,$2)",A,"a");
    expect(resumed.remainingSeconds).toBe(measured.remainingSeconds);
    expect(resumed.usedSeconds).toBe(80);
  } finally { await db.close(); }
},30_000);

it("utilise la même horloge que le jeu au changement de cadence", async () => {
  const db = await fixture();
  try {
    await db.query("INSERT INTO public.kq_game_clock_policy VALUES(true,$1)", [at(20)]);
    const read = await select<View>(db, "public.kq_room_life_lab_use($1,$2,$3,$4,$5)", A,"a",event(44),at(10),at(30));
    expect(read).toMatchObject({ usedSeconds:40, remainingSeconds:60 }); // 10 actuelles puis 10 × 3
  } finally { await db.close(); }
},30_000);

it("une panne du Pilotage ne coupe ni le Climat ni le Pilotage d’un autre local", async () => {
  const db = await fixture();
  try {
    const control = "SIM-CONTROL-UNIT-01";
    const controller = { ...item("pilot", 2, 2), code: control };
    const plan = { ...floor, roomEquipment: [...floor.roomEquipment,controller] };
    for (const who of [A,B]) {
      await setFloor(db,who,plan,[asset("a"),asset("b"),{...asset("pilot"),code:control,purchaseUnitCents:1649}]);
      await db.query("INSERT INTO public.kq_room_life_lab(user_id,asset_id,code,usable_seconds,enrolled_at) VALUES($1,'pilot',$2,100,$3)", [who,control,at(0)]);
    }
    const service = (who: string) => select<Record<string,{ climateM2: number; controlM2: number; cycleCostCents:number }>>(
      db,"public.kq_room_life_lab_service($1,(select state from public.kq_warehouse_layouts where user_id=$1))",who);
    const before = (await service(A)).nord;
    expect(before).toMatchObject({ climateM2:1, controlM2:1 });
    await select<View>(db, "public.kq_room_life_lab_use($1,$2,$3,$4,$5)", A,"pilot",event(50),at(0),at(100));
    const stopped = (await service(A)).nord;
    expect(stopped).toMatchObject({ climateM2:1, controlM2:0 });
    expect(stopped.cycleCostCents).toBeLessThan(before.cycleCostCents);
    expect((await service(B)).nord).toEqual(before);
    await select<View>(db, "public.kq_room_life_lab_repair($1,$2,$3,$4,$5)", A,"pilot",1,event(51),at(101));
    expect((await service(A)).nord).toEqual(before);
  } finally { await db.close(); }
},30_000);

it("attribue le service à la machine réellement retenue, sans faire vieillir le doublon à portée", async () => {
  const db = await fixture();
  try {
    const plan = { ...floor, zones: [plant("nord", 2, 1),plant("est", 2, 2),plant("sud", 9, 8)],
      roomEquipment: [item("a",1,1),item("spare",3,1),item("b",9,7)] };
    await setFloor(db,A,plan,[asset("a"),asset("b"),asset("spare")]);
    await db.query("INSERT INTO public.kq_room_life_lab(user_id,asset_id,code,usable_seconds,enrolled_at) VALUES($1,'spare',$2,100,$3)", [A,code,at(0)]);
    const json = JSON.stringify(plan);
    const canonical = await select(db,"public.kq_warehouse_room_equipment_service($1)",json);
    const allocation = await select<{service:unknown; cellsByFixture:unknown}>(db,"public.kq_room_life_lab_allocation($1)",json);
    expect(allocation.service).toEqual(canonical);
    expect(allocation.cellsByFixture).toEqual({"fixture-a":{nord:1,est:1},"fixture-b":{sud:1}});
    const close = (e:number, plan:object, active:string[], t0:number,t1:number) =>
      select<Record<string,View>>(db,"public.kq_room_life_lab_close_segment($1,$2,$3,$4,$5,$6)",A,event(e),JSON.stringify(plan),active,at(t0),at(t1));
    const first = await close(61,plan,["nord","est"],0,70);
    expect(first).toMatchObject({a:{usedSeconds:70}});
    expect(Object.keys(first)).toEqual(["a"]);
    expect(await close(62,plan,[],70,85)).toEqual({});
    const moved = {...plan,roomEquipment:[item("a",0,9),item("spare",3,1),item("b",9,7)]};
    await setFloor(db,A,moved,[asset("a"),asset("b"),asset("spare")]);
    const second = await close(63,moved,["nord","sud"],85,115);
    expect(second).toMatchObject({spare:{usedSeconds:30},b:{usedSeconds:30}});
    expect(Object.keys(second).sort()).toEqual(["b","spare"]);
    expect(await close(61,plan,["nord","est"],0,70)).toEqual(first);
    await expect(close(61,plan,["nord"],0,70)).rejects.toThrow("room_life_event_mismatch");
    expect(await select<View>(db,"public.kq_room_life_lab_view($1,$2)",A,"a")).toMatchObject({usedSeconds:70});
    expect(await select<View>(db,"public.kq_room_life_lab_view($1,$2)",B,"a")).toMatchObject({usedSeconds:0});
  } finally { await db.close(); }
},30_000);

it("dérive l’usage des transitions enregistrées en base, jamais de l’ouverture du plan", async () => {
  const db = await fixture();
  try {
    await db.exec("CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid NOT NULL,warehouse_zone_id text,status text NOT NULL);");
    // Functions reference one another; creation does not execute them.
    await db.exec(script("scripts/fixtures/sql/warehouse-room-life-transitions.sql"));
    await db.exec(script("scripts/fixtures/sql/warehouse-room-life-breakdowns.sql"));
    await db.query("INSERT INTO public.kq_room_life_lab_clock VALUES($1)",[at(0)]);
    const clock = (t:number) => db.query("UPDATE public.kq_room_life_lab_clock SET at=$1",[at(t)]);
    const status = (n:number,state:string) => db.query("UPDATE public.kq_runs SET status=$2 WHERE id=$1",[event(n),state]);
    const sow = (n:number,zone:string) => db.query("INSERT INTO public.kq_runs VALUES($1,$2,$3,'active')",[event(n),A,zone]);
    const usage = (id:string) => select<View>(db,"public.kq_room_life_lab_view($1,$2)",A,id);
    const plan = {...floor,zones:[plant("nord",2,1),plant("est",2,2),plant("sud",9,8)]};
    await setFloor(db,A,plan,[asset("a"),asset("b")]);
    await clock(5); await sow(81,"nord");
    await clock(15); await sow(82,"est");
    await clock(20); // Looking at the saved floor is a read, not a usage event.
    expect((await usage("a")).usedSeconds).toBe(10);
    await select(db,"(SELECT state FROM public.kq_warehouse_layouts WHERE user_id=$1)",A);
    expect((await usage("a")).usedSeconds).toBe(10);
    const liveAt = (t:number,id:string) => select<View>(db,"public.kq_room_life_lab_live_view($1,$2,$3)",A,id,at(t));
    expect(await liveAt(20,"a")).toMatchObject({usedSeconds:15,operational:true});
    expect(await liveAt(105,"a")).toMatchObject({usedSeconds:100,operational:false});
    expect((await usage("a")).usedSeconds).toBe(10); // observing did not save or advance the clock
    expect((await liveAt(20,"b")).usedSeconds).toBe(0);
    await clock(25); await status(81,"completed");
    await clock(35);
    await setFloor(db,A,{...plan,roomEquipment:[item("a",0,9),item("b",3,2)]},[asset("a"),asset("b")]);
    expect((await usage("a")).usedSeconds).toBe(30);
    expect((await usage("b")).usedSeconds).toBe(0);
    await clock(50); await status(82,"abandoned");
    expect((await usage("b")).usedSeconds).toBe(15);
    await clock(100); await status(82,"abandoned"); // duplicate status is a no-op
    expect((await usage("b")).usedSeconds).toBe(15);
    await clock(49); await expect(sow(83,"est")).rejects.toThrow("room_life_transition_out_of_order");
    expect((await db.query("SELECT id FROM public.kq_runs WHERE id=$1",[event(83)])).rows).toHaveLength(0);
    expect((await usage("b")).usedSeconds).toBe(15);
  } finally { await db.close(); }
},30_000);

it("impose deux ans d’usage minimum même si le réglage demande moins, à vitesse normale ou accélérée", async () => {
  const db = await fixture();
  try {
    expect(getKqEquipmentLifetimeSeconds(1)).toBe(730*14_400);
    expect(getKqEquipmentLifetimeSeconds(900)).toBe(900*14_400);
    for (const [who, multiplier] of [[A,1],[B,3]] as const) {
      if (multiplier === 3) await db.query("INSERT INTO public.kq_game_clock_policy VALUES(true,$1)",[at(0)]);
      await db.query("DELETE FROM public.kq_room_life_lab WHERE user_id=$1 AND asset_id='a'",[who]);
      expect(await select(db,"public.kq_room_life_lab_enroll($1,'a',$2,365)",who,at(0))).toBe(true);
      const n = KQ_MIN_EQUIPMENT_LIFETIME_SECONDS / multiplier;
      const recordWear = (id:number,from:number,to:number) =>
        select<View>(db,"public.kq_room_life_lab_use($1,'a',$2,$3,$4)",who,event(id),at(from),at(to));
      const idle = 30*14_400/multiplier;
      expect(await recordWear(101,idle,idle+n-14_400/multiplier)).toMatchObject({operational:true,remainingSeconds:14_400});
      expect(await recordWear(102,idle+n-14_400/multiplier,idle+n)).toMatchObject({operational:false,remainingSeconds:0});
      expect(await select(db,"public.kq_room_life_lab_enroll($1,'a',$2,900)",who,at(idle+n))).toBe(false);
    }
  } finally { await db.close(); }
},30_000);

it("coupe la couverture au seuil sans attendre la récolte et la rétablit après une réparation ciblée", async () => {
  const db = await fixture();
  try {
    await db.exec("CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid NOT NULL,warehouse_zone_id text,status text NOT NULL);");
    await db.exec(script("scripts/fixtures/sql/warehouse-room-life-transitions.sql"));
    await db.exec(script("scripts/fixtures/sql/warehouse-room-life-breakdowns.sql"));
    await db.query("INSERT INTO public.kq_room_life_lab_clock VALUES($1)",[at(0)]);
    const clock = (t:number) => db.query("UPDATE public.kq_room_life_lab_clock SET at=$1",[at(t)]);
    await db.query("INSERT INTO public.kq_runs VALUES($1,$2,'nord','active'),($3,$4,'nord','active')",[event(84),A,event(85),B]);
    await clock(120);
    const repair = (who:string, wanted:string, rev:number, request:number) =>
      select<View>(db,"public.kq_room_life_lab_repair_action($1,$2,$3,$4)",who,wanted,rev,event(request));
    await expect(repair(B,"a",0,86)).rejects.toThrow("room_life_handyperson_required");
    expect(await repair(A,"a",0,86)).toMatchObject({operational:true,usedSeconds:0,paidCents:0,replayed:false});
    expect(await repair(A,"a",0,86)).toMatchObject({replayed:true,paidCents:0});
    await expect(repair(A,"b",0,86)).rejects.toThrow("room_life_repair_mismatch");
    await clock(130);
    await db.query("UPDATE public.kq_runs SET status='completed' WHERE id=$1",[event(84)]);
    expect((await db.query("SELECT extract(epoch from (since-'2026-01-01T00:00:00Z'::timestamptz))::int AS since, extract(epoch from (until_at-'2026-01-01T00:00:00Z'::timestamptz))::int AS until_at,(service#>>'{nord,climateM2}')::int AS m2 FROM public.kq_room_life_lab_service_history WHERE user_id=$1 ORDER BY since",[A])).rows).toEqual([
      {since:0,until_at:100,m2:1},
      {since:100,until_at:120,m2:0},
      {since:120,until_at:130,m2:1},
    ]);
    expect(await select(db,"(SELECT state FROM public.kq_warehouse_layouts WHERE user_id=$1)",A)).toEqual(floor);
    expect(await select<View>(db,"public.kq_room_life_lab_view($1,'b')",A)).toMatchObject({usedSeconds:0});
  } finally { await db.close(); }
},30_000);

it("réalloue la couverture au second exemplaire à l’instant de la panne, même sans visite", async () => {
  const db = await fixture();
  try {
    await db.exec("CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid NOT NULL,warehouse_zone_id text,status text NOT NULL);");
    await db.exec(script("scripts/fixtures/sql/warehouse-room-life-transitions.sql"));
    await db.exec(script("scripts/fixtures/sql/warehouse-room-life-breakdowns.sql"));
    await db.query("INSERT INTO public.kq_room_life_lab_clock VALUES($1)",[at(0)]);
    const standby = {...floor,roomEquipment:[item("a",1,1),item("b",3,1)]};
    await setFloor(db,A,standby,[asset("a"),asset("b")]);
    await db.query("INSERT INTO public.kq_runs VALUES($1,$2,'nord','active')",[event(87),A]);
    await db.query("UPDATE public.kq_room_life_lab_clock SET at=$1",[at(150)]);
    await db.query("UPDATE public.kq_runs SET status='completed' WHERE id=$1",[event(87)]);
    expect(await select<View>(db,"public.kq_room_life_lab_view($1,'a')",A)).toMatchObject({usedSeconds:100,operational:false});
    expect(await select<View>(db,"public.kq_room_life_lab_view($1,'b')",A)).toMatchObject({usedSeconds:50,operational:true});
    expect((await db.query("SELECT (service#>>'{nord,climateM2}')::int AS m2 FROM public.kq_room_life_lab_service_history WHERE user_id=$1 ORDER BY since",[A])).rows).toEqual([{m2:1},{m2:1}]);
  } finally { await db.close(); }
},30_000);
