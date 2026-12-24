/** Browser checks on game-only fictitious resource allocation. */
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer} from "vite";
import puppeteer from "puppeteer-core";
const out=resolve("output/kq-decision");await mkdir(out,{recursive:true});
const server=await createServer({root:process.cwd(),configFile:false,resolve:{alias:{"@":resolve("src")},dedupe:["react","react-dom"]},server:{host:"127.0.0.1",port:0,strictPort:true,hmr:false,watch:null},plugins:[{enforce:"pre",name:"fixture-image",resolveId(id){if(id==="next/image")return "\0fixture-image";},load(id){if(id==="\0fixture-image")return 'import{createElement}from"react";export default function Image({priority,fill,unoptimized,...props}){return createElement("img",props)}';}}]});
await server.listen();const base="http://127.0.0.1:"+server.httpServer.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox","--disable-gpu","--disable-dev-shm-usage"]});
const results=[];
try{
 for(const [width,height] of [[320,640],[390,844],[844,390],[1440,900]]){
  const page=await browser.newPage();await page.setViewport({width,height,deviceScaleFactor:1,isMobile:width<845,hasTouch:true});
  const errors=[],network=[];page.on("pageerror",e=>errors.push(String(e)));page.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base)||r.method()!=="GET")network.push(r.url())});
  const press=async sel=>{const el=await page.waitForSelector(sel,{visible:true,timeout:20000});await el.evaluate(e=>e.scrollIntoView({block:"center",inline:"center",behavior:"instant"}));const box=await el.boundingBox();const x=box.x+box.width/2,y=box.y+box.height/2;assert.ok(await el.evaluate((e,x,y)=>e.contains(document.elementFromPoint(x,y)),x,y),"Cible masquée: "+sel);await page.touchscreen.tap(x,y);};
  const get=sel=>page.$eval(sel,e=>e.textContent.replace(/\s+/g," ").trim());
  const count=()=>page.$$eval("[data-exercise-receipt]",e=>e.length);
  const check=async(cash,completed,receipts)=>{assert.equal(await get("[data-exercise-cash]"),cash);assert.equal(await get("[data-exercise-completed]"),completed+" / 2");assert.equal(await count(),receipts);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);};
  const disabled=sel=>page.$eval(sel,e=>e.disabled);
  await page.goto(base+"/scripts/kq-v4-decision-preview/index.html",{waitUntil:"domcontentloaded"});
  await page.waitForSelector('[data-mulch-origin="buy"]',{timeout:30000});
  await check("10 €",0,0);
  await press('[data-mulch-origin="buy"]');
  await page.waitForSelector("[data-exercise-confirm]");
  await check("10 €",0,0);
  const quote=await get("[data-bed-decision-budget]");assert.match(quote,/5 €/);
  if(width===390||width===320)await page.screenshot({path:resolve(out,width+"-confirmation.png")});
  await press("[data-exercise-cancel]");await check("10 €",0,0);
  await press('[data-mulch-origin="buy"]');
  // Two synchronous events occur against the same pending transaction.
  await page.$eval("[data-exercise-apply]",e=>{e.click();e.click()});
  await page.waitForFunction(()=>document.querySelector("[data-exercise-completed]")?.textContent.includes("1 / 2"));
  await check("5 €",1,1);
  assert.match(await get("[data-exercise-stock]"),/Feuilles 1/);
  await press('[data-mulch-origin="stock"]');await press("[data-exercise-apply]");await check("5 €",2,2);
  assert.match(await get("[data-exercise-stock]"),/Feuilles 0/);
  await press('[data-decision-case="cash"]');assert.equal(await disabled('[data-mulch-origin="buy"]'),true);assert.equal(await disabled('[data-mulch-origin="collect"]'),false);
  await press('[data-decision-case="time"]');assert.equal(await disabled('[data-mulch-origin="collect"]'),true);assert.equal(await disabled('[data-mulch-origin="stock"]'),false);
  await press('[data-decision-case="stock"]');assert.equal(await disabled('[data-mulch-origin="stock"]'),true);assert.equal(await disabled('[data-mulch-origin="buy"]'),false);
  await press('[data-decision-case="balanced"]');
  await press('[data-mulch-mix] summary');
  await page.waitForSelector("[data-bed-decision-budget]",{visible:true});
  assert.match(await get("[data-bed-decision-budget]"),/Trésorerie/);
  if(width===390||width===320)await page.screenshot({path:resolve(out,width+"-mix.png")});
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  results.push({width,height,scenarios:["cancel","duplicate-confirm","two-zones","cash-limit","time-limit","stock-limit","mix-quote"],errors,network});console.log(JSON.stringify(results.at(-1)));
  await page.close();
 }
}finally{await browser.close();await server.close();await writeFile(resolve(out,"report.json"),JSON.stringify(results,null,2));}
