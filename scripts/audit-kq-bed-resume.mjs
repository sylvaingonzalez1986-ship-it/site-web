/** Read-only navigation regression: real Entrepôt/Mon bac, simulated account and culture screen destination. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFile,mkdir,writeFile,rm} from "node:fs/promises";
import {resolve} from "node:path";
import {PGlite} from "@electric-sql/pglite";
import {randomUUID} from "node:crypto";
import {installLivingBedSqlFixture} from "./lib/living-bed-sql-fixture.mjs";
const db=new PGlite(),id=randomUUID();
const zone={id:"starter",name:"Bac",active:true,x:1,y:1,width:1,height:1,optionCodes:["SIM-SUBSTRATE-01"]};
await installLivingBedSqlFixture(db);
await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,$2)",[id,1500000]);
await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,{version:1,floor:{columns:10,rows:10},zones:[zone],stationPlacements:[]}]);
const medium=(await db.query("SELECT rpc_kq_medium($1,$2,$3) s",[id,null,null])).rows[0].s;
assert(medium.livingSoil); medium.livingSoil.requiredZoneIds=[zone.id];
assert(!medium.livingSoil.beds[zone.id]);
const before=(process.argv.includes('--before')),onlyUnlit=process.argv.includes('--unlit-only'),out=resolve('output/kq-bed-resume',before?'before':'after'); await mkdir(out,{recursive:true});
let source=(await readFile('scripts/audit-placard-warehouse-v4.mjs','utf8')).split("if(process.argv.includes('--preview'))")[0];
source=source.replace("'output/warehouse-v4'",JSON.stringify(out)).replace('?? 3248','?? 3867')
 .replace("  optimizeDeps: {include: ['react', 'react-dom', 'react-dom/client', 'lucide-react']},", "  optimizeDeps: {noDiscovery: true,include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'lucide-react', '@vercel/analytics/react']},")
 .replace("export default function Link", "export const useLinkStatus=()=>({pending:false}); export default function Link")
 .replace("import {KqWarehouse} from '/src/components/placard/KqWarehouse';", "import {KqWarehouse} from '/src/components/placard/KqWarehouse'; import '/src/components/placard/kq-estran.css';")
 .replace("const fetchOriginal=window.fetch.bind(window);", `const med=${JSON.stringify(medium)};window.__snapshot.state.zones=[{...window.__snapshot.state.zones[0],optionCodes:['SIM-SUBSTRATE-01'],width:1,height:1,...(query.has('unlit')?{lightingCode:'UNLIT',active:false}:{})}];if(query.has('unlit'))window.__snapshot.state.airPlacements=[];const fetchOriginal=window.fetch.bind(window);`)
 .replace("window.__apiCalls.push({url:String(url),method:init.method??'GET'});", "window.__apiCalls.push({url:String(url),method:init.method??'GET'});if(init.method&&init.method!=='GET')return Response.json({error:'Lecture seule'},{status:403});if(String(url).includes('/warehouse/medium'))return Response.json(med,{headers:{'X-Kq-Medium-Account':'fixture-ux-resume'}});")
 .replace("embedded={!query.has('modal')}", "workspaceNavigation renderZoneCulture={(selection)=><section data-fixture-sem-is={selection.zoneId}>Destination semis · {selection.zoneId}</section>} embedded={!query.has('modal')}")
 .replace(".render(<Fixture/>);", ".render(<div data-kq-skin='estran'><Fixture/></div>);");
if(before){const original=execFileSync('git',['show','3cbb947fab2f9e29d0ffb1693c72ead3ae435389:src/components/placard/KqWarehouse.tsx'],{encoding:'utf8'});source=source.replace('async load(id){','async load(id){if(id.endsWith("/src/components/placard/KqWarehouse.tsx"))return '+JSON.stringify(original)+';');}
const file=resolve('scripts/.kq-bed-resume-fixture.mjs');await writeFile(file,source+'\nexport {server,origin,puppeteer,Launcher};\n');
let browser,server;const report=[];
try{
 const runtime=await import(file);server=runtime.server;
 browser=await runtime.puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const [w,h,mode] of before?[[390,844,'normal']]:onlyUnlit?[[390,844,'unlit']]:[[320,640,'normal'],[390,844,'normal'],[844,390,'normal'],[1440,900,'normal'],[390,844,'unlit']]){
  const page=await browser.newPage(),errors=[],external=[];page.on('pageerror',err=>errors.push(err.message));
  await page.setViewport({width:w,height:h,isMobile:w<1000,hasTouch:w<1000});
  await page.setRequestInterception(true);page.on('request',req=>{const url=new URL(req.url());if(['data:','blob:'].includes(url.protocol)||url.origin===runtime.origin&&!url.pathname.startsWith('/api/'))void req.continue();else{external.push(req.url());void req.abort();}});
  const tap=async(sel)=>{const e=await page.waitForSelector(sel,{visible:true,timeout:25000});await e.evaluate(n=>n.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));await(w<1000?e.tap():e.click());};
  try {
   await page.goto(runtime.origin+'/?compact'+(mode==='unlit'?'&unlit':''),{waitUntil:'domcontentloaded'});
   const link='[data-warehouse-bed-link="starter"]';await tap(link);
   await page.waitForSelector('[data-living-bed="starter"] [data-bed-compose-now]',{visible:true,timeout:25000});
   await tap('[data-bed-compose-now]');
   await page.screenshot({path:resolve(out,`${w}-${mode}-composition.png`)});
   await tap('dialog[open][data-app-dialog] > header button[aria-label="Fermer"]');
   await page.waitForSelector('[data-living-bed="starter"]',{hidden:true});
   await tap(link);
   await page.waitForSelector('[data-living-bed="starter"] [data-bed-compose-now]',{visible:true});
   await page.screenshot({path:resolve(out,`${w}-${mode}-reopen.png`)});
   const semis='dialog[open][data-warehouse-unified-zone="starter"] [data-zone-section="culture"]';
   const visible=await page.$eval(semis,e=>e.getClientRects().length>0).catch(()=>false);
   assert.equal(visible,!before,'Semis must remain available after reopening the bed');
   if(!before){await tap(semis);
     if(mode==='unlit'){await page.waitForSelector('[data-zone-semis-blocked]',{visible:true});assert.match(await page.$eval('[data-zone-semis-blocked]',n=>n.textContent),/lampe/);assert.equal(await page.$('[data-fixture-sem-is]'),null);}
     else await page.waitForSelector('[data-zone-culture-panel="starter"] [data-fixture-sem-is="starter"]',{visible:true});
     await page.screenshot({path:resolve(out,`${w}-${mode}-semis.png`)});
     await tap('dialog[open][data-warehouse-unified-zone="starter"] [data-zone-section="soil"]');await page.waitForSelector('[data-bed-compose-now]',{visible:true});
     await page.reload({waitUntil:'domcontentloaded'});await tap(link);await page.waitForSelector(semis,{visible:true});}
   assert.equal(await page.evaluate(()=>window.__apiCalls.filter(c=>c.method!=='GET').length),0);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   report.push({width:w,height:h,mode,semisVisible:visible,errors,external});console.log(`${w}×${h}: composition, fermeture, reprise, accès semis=${visible}, zéro écriture`);
  }catch(error){console.error({errors,external,body:(await page.evaluate(()=>document.body.innerText)).slice(0,2000),links:await page.$$eval('[data-warehouse-bed-link],[data-grow-pick],[data-plan-access-list],[data-plan-crop-hit]',els=>els.map(e=>({text:e.textContent,outer:e.outerHTML.slice(0,250)})))});await page.screenshot({path:resolve(out,`${w}-${mode}-error.png`)});throw error;}finally{await page.close();}
 }
 await writeFile(resolve(out,onlyUnlit?'unlit-report.json':'report.json'),JSON.stringify(report,null,2));
}finally{await browser?.close();await server?.close();await db.close();await rm(file,{force:true});}
