import assert from "node:assert/strict";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer} from "vite";
import puppeteer from "puppeteer-core";
const root=process.cwd(), output=resolve("output/kq-continuity-preview");await mkdir(output,{recursive:true});
const evidence=JSON.parse(await readFile("scripts/kq-v4-continuity-preview/evidence.json","utf8"));
const server=await createServer({root,configFile:false,resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{host:"127.0.0.1",port:0,strictPort:true,hmr:false,watch:null}});
const results=[];await server.listen();const base="http://127.0.0.1:"+server.httpServer.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH??"/tmp/chromium",args:["--disable-gpu","--no-sandbox","--disable-dev-shm-usage"],headless:true});
try{
 for(const [width,height] of [[320,640],[390,844],[844,390],[1440,900]]){
  const page=await browser.newPage(),errors=[],external=[];page.on("pageerror",e=>errors.push(String(e)));page.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base)||r.method()!=="GET")external.push(r.url())});
  await page.setViewport({width,height,deviceScaleFactor:1,isMobile:width<845,hasTouch:true});
  const press=async sel=>{const el=await page.waitForSelector(sel,{visible:true,timeout:25000});await el.evaluate(e=>e.scrollIntoView({block:"center",inline:"center",behavior:"instant"}));const r=await el.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;assert.ok(await el.evaluate((e,x,y)=>e.contains(document.elementFromPoint(x,y)),x,y),"Cible masquée: "+sel);assert.ok(r.height>=44,"Cible trop petite: "+sel);await page.touchscreen.tap(x,y);};
  const get=sel=>page.$eval(sel,e=>e.textContent.replace(/\s+/g," ").trim());
  const check=async(i,phase)=>{
   const reading=evidence.snapshots[i][phase];
   assert.equal(await get("[data-continuity-lots]"),String(reading.lots.length));
   assert.equal(await get("[data-continuity-reserve]"),reading.reserve+"/4");
   assert.equal(await get("[data-continuity-total]"),(reading.lots.reduce((a,b)=>a+b.original_units,0)/10).toLocaleString("fr-FR",{maximumFractionDigits:1}).replace(/\s+/g," ")+" g");
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  };
  await page.goto(base+"/scripts/kq-v4-continuity-preview/index.html",{waitUntil:"domcontentloaded"});
  await page.waitForSelector("[data-continuity-lots]",{visible:true,timeout:30000});await check(0,"ready");
  for(const c of evidence.snapshots)assert.match(await get(`[data-reserve-cycle="${c.cycle}"]`),new RegExp(c.ready.reserve+"/4"));
  assert.ok(await page.$("[data-cycle-compare-unavailable]"));
  await press('[data-continuity-phase="sow"]');await check(0,"sow");
  await press('[data-continuity-cycle="2"]');await check(1,"sow");
  await press('[data-continuity-phase="stored"]');await check(1,"stored");
  assert.ok(await page.$("[data-bed-cycle-compare]"));
  await press('[data-continuity-cycle="3"]');await check(2,"stored");
  await press('[data-continuity-phase="ready"]');await check(2,"ready");
  await press("[data-bed-cycle-compare]>summary");
  await page.waitForSelector("[data-cycle-compare-row]",{visible:true});
  assert.equal(await page.$$eval("[data-cycle-compare-row]",els=>els.length),4);
  const recent=await get("[data-bed-cycle-compare] ."+(await page.$eval("[data-cycle-pair-older]",e=>e.parentElement.className)));
  assert.match(recent,/Paire 1 \/ 2/);
  if(width===390||width===320)await page.screenshot({path:resolve(output,width+"-comparison.png")});
  await press("[data-cycle-pair-older]");
  assert.ok((await page.$eval("[data-cycle-pair-newer]",e=>e.parentElement.textContent)).includes("2 / 2"));
  await press('[data-cycle-boundary="start"]');assert.equal(await page.$eval('[data-cycle-boundary="start"]',e=>e.getAttribute("aria-pressed")),"true");
  await press("[data-cycle-pair-newer]");
  await page.reload({waitUntil:"domcontentloaded"});await page.waitForSelector("[data-continuity-lots]",{visible:true,timeout:20000});await check(2,"ready");
  assert.equal(await page.$eval('[data-continuity-cycle="3"]',e=>e.getAttribute("aria-pressed")),"true");
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  results.push({width,height,provenance:evidence.provenance,checks:["cycle1","cycle2","cycle3","phase","compare","older/newer","boundary","reload"],errors,external});console.log(JSON.stringify(results.at(-1)));
  await page.close();
 }
}finally{await browser.close();await server.close();await writeFile(resolve(output,"report.json"),JSON.stringify(results,null,2));}
