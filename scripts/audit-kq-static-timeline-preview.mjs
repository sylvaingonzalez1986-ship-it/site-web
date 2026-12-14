/** Rejoue l'Entrepôt sur un export isolé contenant des relevés SQL fictifs. */
import assert from "node:assert/strict";
import {mkdir,readFile} from "node:fs/promises";
import puppeteer from "puppeteer-core";

const origin=process.env.KQ_TIMELINE_PREVIEW_ORIGIN??"http://127.0.0.1:3974";
assert.equal(new URL(origin).hostname,"127.0.0.1");
const fixtures=JSON.parse(await readFile("scripts/fixtures/kq-bed-timeline-outcomes.json","utf8"));
const expected=fixtures.followed.timeline.events.length;
assert(expected>0&&expected<=16);
await mkdir("output/kq-timeline-recipe",{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-gpu"]});
const panel="dialog[data-bed-ecosystem][open]";
try{
 let sameReceipt=null;
 for(const [width,height] of [[320,640],[667,375],[844,390]]){
  const isolated=await browser.createBrowserContext();
  const page=await isolated.newPage(),errors=[],missing=new Set();
  await page.setViewport({width,height,hasTouch:true,isMobile:true});
  page.on("pageerror",err=>errors.push(err.message));
  page.on("response",response=>{if(response.status()>=400)missing.add(response.url());});
  await page.evaluateOnNewDocument(()=>{
   let call=window.fetch.bind(window);
   window.__timelineRefreshReads=[];
   Object.defineProperty(window,"fetch",{
    configurable:true,
    get(){return call;},
    set(fn){const wrapped=(input,init)=>{if(String(input).includes("/warehouse/medium?habitat=1"))window.__timelineRefreshReads.push(String(input));return fn(input,init);};call=wrapped;},
   });
  });
  await page.setRequestInterception(true);
  page.on("request",r=>void(r.url().startsWith(origin+"/")||r.url().startsWith("data:")?r.continue():r.abort()));
  const tap=async(sel)=>(await page.waitForSelector(sel,{visible:true,timeout:14000})).tap();
  async function entry(id){
   const menu='dialog[data-warehouse-unified-zone="'+id+'"][open]';
   const list=await page.waitForSelector("[data-plan-access-list]",{visible:true});
   if(!await list.evaluate(e=>e.open))await tap("[data-plan-access-list] > summary");
   await tap('[data-grow-pick="'+id+'"]');
   await tap(menu+" [data-zone-section=soil]");
   await tap(menu+" [data-bed-ecosystem-open]");
   await page.waitForSelector(panel+" footer",{visible:true});
   const toggle=await page.evaluateHandle(sel=>[...document.querySelectorAll(sel+" footer button")].find(el=>el.textContent==="Journal"),panel);
   await toggle.asElement().tap();
   return menu;
  }
  await page.goto(origin+"/?faunaCase=journal",{waitUntil:"domcontentloaded"});
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(key=>key.startsWith("kq-bed-receipts")).length),0);
  const a=await entry("starter");
  const journal=panel+" [data-bed-timeline]";
  await page.waitForSelector(journal+" [data-bed-timeline-events] li:last-child");
  const rows=await page.$$eval(journal+" [data-bed-timeline-events] li",els=>els.map(el=>el.textContent));
  assert.equal(rows.length,expected);
  if(sameReceipt)assert.deepEqual(rows,sameReceipt);
  else sameReceipt=rows;
  assert(await page.$eval(journal,el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().bottom<=innerHeight));
  await page.screenshot({path:`output/kq-timeline-recipe/${width}x${height}-journal.png`});
  const device=await page.evaluateHandle(sel=>[...document.querySelectorAll(sel+" button")].find(el=>el.textContent==="Relevés de cet appareil"),journal);
  await device.asElement().tap();
  await page.waitForSelector(panel+' section[aria-label="Rejouer les relevés"]',{visible:true});
  assert.match(await page.$eval(panel+' section[aria-label="Rejouer les relevés"]',el=>el.textContent),/cet appareil/);
  const back=await page.evaluateHandle(sel=>[...document.querySelectorAll(sel+" button")].find(el=>el.textContent==="Retour au journal"),panel);
  await back.asElement().tap();
  await tap(journal+' button[aria-label="Fermer le journal"]');
  assert.equal(await page.$(journal),null);
  await tap(panel+" header button:last-child");
  await tap(a+' button[aria-label="Fermer"]');
  await entry("east");
  assert.match(await page.$eval(journal,el=>el.textContent),/Aucun événement enregistré/);
  if(width===844&&fixtures.afterWater){
   await page.goto(origin+"/?faunaCase=journal&vue=apres",{waitUntil:"domcontentloaded"});
   await entry("starter");
   const row=await page.$eval(journal+" [data-bed-timeline-events] li:first-child",el=>el.textContent);
   assert.match(row,/Arrosage au repos/);
   assert.match(row,new RegExp(fixtures.afterWater.timeline.checkpoint.water+"/100"));
   await page.screenshot({path:"output/kq-timeline-recipe/844x390-apres.png"});
  }
  assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
  assert.deepEqual(await page.evaluate(()=>window.__timelineRefreshReads),[]);
  assert.deepEqual(errors,[]);
  assert.deepEqual([...missing],[]);
  console.log(`${width}×${height} : historique identique sur un appareil vierge, relevés locaux séparés, autre zone vide, aucun appel d’écriture`);
  await isolated.close();
 }
}finally{await browser.close();}
