/** Real Entrepôt and native irrigation / medium RPCs in one disposable PostgreSQL. No live APIs. */
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {mkdir,readFile,rm,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {PGlite} from "@electric-sql/pglite";
import puppeteer from "puppeteer-core";
import {installLivingBedSqlFixture} from "./lib/living-bed-sql-fixture.mjs";

const output=resolve("output/bed-water-return");await mkdir(output,{recursive:true});
const original=await readFile("scripts/audit-warehouse-pilotage.mjs","utf8");
const boundary=original.indexOf("if (preview) {\n  console.log('Soins manuels");
assert(boundary>0);
const src=original.slice(0,boundary)
 .replace("const contextual = preview || irrigation || process.argv.includes('--contextuel');","const contextual = true;")
 .replace("const fixtureOutput = preview ? await mkdtemp(resolve(output, 'essai-')) : output;","const fixtureOutput=resolve('output/bed-water-return');")
 .replace("'draftOwnerId={\"warehouse-pilotage-\"+query.get(\"scenario\")}'","'workspaceNavigation initialZoneId={query.get(\"zone\")} draftOwnerId={\"warehouse-pilotage-\"+query.get(\"scenario\")}'")
 .replace("name:'Culture ouest',buddieCode:'HH2026-002'", "name:'Culture ouest',buddieCode:'HH2026-002',optionCodes:['SIM-SUBSTRATE-01']")
 .replace("...(irrigationScenario || scenario==='repos' ? {optionCodes:['SIM-SUBSTRATE-02']} : {})", "optionCodes:['SIM-SUBSTRATE-01']")
 .replace("    window.fetch=async(url,init={})=>{",`    window.fetch=async(url,init={})=>{
      if(String(url).includes('/warehouse/medium')){
        const result=await window.bedMedium(scenario,window.__snapshot);
        return Response.json(result,{headers:{"X-Kq-Medium-Account":"test"}});
      }`)
 .replace(" && window.careRegister)"," && window.bedCare)")
 .replace('const result=await window.careRegister(scenario,window.__snapshot,init.body?JSON.parse(init.body):null);','const result=await window.bedCare(scenario,window.__snapshot,init.body?JSON.parse(init.body):null);');
assert(src.includes('await window.bedCare')&&src.includes('initialZoneId={query.get'));
const adapter=resolve("scripts/.kq-bed-water-adapter.mjs");
let server,origin,browser,db;const report=[];
try{
 await writeFile(adapter,src+"\nexport {server,origin};\n");
 ({server,origin}=await import(adapter));
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox","--disable-gpu"]});
 db=new PGlite();await installLivingBedSqlFixture(db);
 for(const migration of ["20261209000500_kq_require_prepared_new_living_beds","20261209143107_kq_living_bed_worms","20261210224000_kq_bed_colonies","20261210230000_kq_bed_mulch","20261210231500_kq_bed_habitat_history","20261211062613_kq_bed_decomposers","20261211184000_kq_worms_aerate"]){
  await db.exec(await readFile(resolve("supabase/migrations",migration+".sql"),"utf8"));
 }
 for(const [w,h] of [[667,375],[844,390]]){
  const owner=randomUUID(),page=await browser.newPage(),errors=[],commands=[];
  let seed;
  page.on("pageerror",e=>errors.push(e.message));
  const setup=shot=>seed??=(async()=>{
   const state=shot.state;
   await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,$2)",[owner,shot.cashCents]);
   await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,state]);
   for(const run of shot.activeRuns){
    const zone=state.zones.find(z=>z.id===run.zoneId),area=zone.width*zone.height, dry=zone.id==="starter";
    await db.query("INSERT INTO kq_living_beds(user_id,zone_id,area,covered,worms,springtails,residue_units) VALUES($1,$2,$3,true,$4,true,2)",[owner,zone.id,area,dry]);
    await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,$3,$4,now()-interval '10 hours',$5,now())",
      [run.runId,owner,zone.id,{stageIndex:2,phase:"ready",warehouse:{version:2,activeAreaM2:area,zoneId:zone.id,preparationVersion:2},warehousePreparations:{[zone.id]:{used:{}}}},dry?23:69]);
   }
   await db.query("UPDATE kq_bed_habitat_history SET since=now()-interval '10 hours' WHERE user_id=$1",[owner]);
   await db.query(`INSERT INTO kq_warehouse_irrigation_links(user_id,zone_id,station_id,line_units,geometry,connected)
     SELECT user_id,z->>'id','centrale',kq_irrigation_line_units(z),kq_irrigation_geometry(state,z->>'id','centrale'),true
     FROM kq_warehouse_layouts CROSS JOIN LATERAL jsonb_array_elements(state->'zones') z WHERE user_id=$1 AND z->>'id'='starter'`,[owner]);
   await db.query("INSERT INTO kq_warehouse_irrigation_tanks VALUES($1,'centrale','water',NULL,60,ARRAY['starter'])",[owner]);
  })();
  async function care(cmd=null){return (await db.query("SELECT rpc_kq_warehouse_care_orders($1,$2) AS x",[owner,cmd])).rows[0].x;}
  async function medium(){await care();return (await db.query("SELECT rpc_kq_medium($1,null,null) AS x",[owner])).rows[0].x;}
  const rows=async()=> (await db.query("SELECT warehouse_zone_id AS id,warehouse_water_percent AS water,warehouse_water_at AS at FROM kq_runs WHERE user_id=$1 ORDER BY warehouse_zone_id",[owner])).rows;
  await page.exposeFunction("bedMedium",async(_,shot)=>{await setup(shot);return medium();});
  await page.exposeFunction("bedCare",async(_,shot,cmd)=>{if(cmd)commands.push(cmd);try{await setup(shot);return {status:200,owner,body:await care(cmd)};}catch(e){return {status:409,owner,body:{error:e.message}};}});
  await page.setViewport({width:w,height:h,isMobile:true,hasTouch:true});
  await page.setRequestInterception(true);
  page.on("request",r=>void(r.url().startsWith(origin+"/")||r.url().startsWith("data:")?r.continue():r.abort()));
  const wait=sel=>page.waitForSelector(sel,{visible:true,timeout:12000});
  const tap=async(sel)=>{const a=await wait(sel);await a.evaluate(n=>n.scrollIntoView({block:"nearest"}));await a.tap();};
  const text=sel=>page.$eval(sel,n=>n.innerText);
  await page.goto(origin+"/?compact&scenario=cuve-pleine"+(w===667?"&zone=starter":""),{waitUntil:"domcontentloaded"});
  const enterBed=async()=>{if(w!==667)await tap('[data-plan-crop-hit="starter"]');await tap('[data-zone-soil="starter"]');};
  await enterBed();await wait('[data-living-bed="starter"] [data-bed-dashboard]');
  const before=await rows();
  const prior=(await medium()).livingSoil.beds;assert.equal(prior.starter.colonies.habitat.dryNow,true);
  await tap("[data-bed-open-water]");
  await wait('dialog[open][data-plan-care="starter"]');
  assert.match(await text('dialog[open][data-plan-care="starter"]'),/Zone 01/i);
  assert.deepEqual(await rows(),before);
  const stationAction=await page.waitForFunction(()=>[...document.querySelectorAll('dialog[open][data-plan-care] button')].find(el=>/^(Arroser via la centrale|Voir la cuve)$/.test(el.textContent.trim())&&el.getClientRects().length),{timeout:4500});
  await stationAction.asElement().tap();await stationAction.dispose();
  await tap("[data-irrigation-cycle]");
  const recap='[aria-label="Récapitulatif de la distribution"]';await wait(recap);
  assert.match(await text(recap),/Culture ouest/);assert.doesNotMatch(await text(recap),/Culture est/);
  assert.equal((await care()).network.history.filter(x=>x.kind==="distributed").length,0);
  await tap("[data-irrigation-confirm-cycle]");
  await page.waitForFunction(()=>document.querySelector("[data-station-links]")?.textContent.includes("54 / 60 L"),{timeout:35000});
  const receipts=async()=> (await care()).network.history.filter(x=>x.kind==="distributed").map(x=>[x.zoneId,x.waterLitres]);
  assert.deepEqual(await receipts(),[["starter",6]]);
  const after=await rows();assert.deepEqual(after.find(x=>x.id==="est"),before.find(x=>x.id==="est"));
  assert(after.find(x=>x.id==="starter").water>before.find(x=>x.id==="starter").water);
  await tap('dialog[open][data-plan-care] [aria-label="Revenir au bac"]');
  await page.waitForFunction(()=>!document.querySelector("dialog[open][data-plan-care]"));
  await wait('[data-living-bed="starter"] [data-bed-aquarium]');
  const final=(await medium()).livingSoil.beds;
  assert.equal(final.starter.colonies.habitat.dryNow,false);
  assert.equal(final.est.colonies.habitat.water,prior.est.colonies.habitat.water);
  await page.waitForFunction(()=>!document.querySelector("[data-bed-dashboard]")?.textContent.includes("Sol trop sec"));
  await tap('[data-bed-panel="life"]');await wait("[data-bed-habitat]");
  assert.match(await text("[data-bed-habitat]"),new RegExp(final.starter.colonies.habitat.water+" %"));
  await page.screenshot({path:resolve(output,`retour-${w}.png`)});
  await page.reload({waitUntil:"domcontentloaded"});await enterBed();
  await wait('[data-living-bed="starter"] [data-bed-aquarium]');
  assert.equal(await page.$("[data-bed-open-water]"),null);
  assert.deepEqual(await receipts(),[["starter",6]]);
  assert.deepEqual(commands.map(x=>x.action),["cycle"]);assert.deepEqual(errors,[]);
  report.push({w,h,entry:w===667?"direct":"plan",before,after,receipts:await receipts(),bacNeighborUntouched:true,habitAfter:final.starter.colonies.habitat});
  await db.query("DELETE FROM kq_runs WHERE user_id=$1",[owner]);await page.close();
 }
 await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report));
}finally{
 await browser?.close();await server?.close();await db?.close();await rm(adapter,{force:true});
}
