/** Local SQL fixture shared by the warehouse and living-bed browser tests. */
import { readFileSync } from "node:fs";
import { installWarehouseCareFixture } from "./warehouse-care-fixture.mjs";

export async function installLivingBedSqlFixture(db) {
  const read=(name)=>readFileSync(`supabase/migrations/${name}.sql`,"utf8");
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
}
