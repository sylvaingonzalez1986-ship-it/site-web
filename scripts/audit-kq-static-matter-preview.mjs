/** Isolated static export recipe. Run against a localhost file server, never a real game. */
import assert from "node:assert/strict";
import {readFile,mkdir} from "node:fs/promises";
import puppeteer from "puppeteer-core";
const origin=process.env.KQ_MATTER_PREVIEW_ORIGIN??"http://127.0.0.1:3974";
assert.equal(new URL(origin).hostname,"127.0.0.1");
const values=JSON.parse(await readFile("scripts/fixtures/kq-bed-matter-outcomes.json","utf8"));
await mkdir("output/kq-matter-recipe",{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-gpu"]});
try {
 for(const [w,h] of [[320,640],[844,390]]) {
  const page=await browser.newPage(),errors=[],failed=new Set();
  await page.setViewport({width:w,height:h,isMobile:true,hasTouch:true});
  page.on("pageerror",err=>errors.push(err.message));
  page.on("response",r=>{if(r.status()>=400)failed.add(r.url().replace(origin,""));});
  await page.setRequestInterception(true);
  page.on("request",r=>void(r.url().startsWith(origin+"/")||r.url().startsWith("data:")?r.continue():r.abort()));
  const tap=async sel=>(await page.waitForSelector(sel,{visible:true,timeout:14000})).tap();
  for(const [stage,id,input] of [["avant","starter",values.avant],["disponible","starter",values.disponible],["absorbe","starter",values.absorbe],["avant","east",values.ancien]]){
   await page.goto(origin+"/?faunaCase=matiere&etat="+stage,{waitUntil:"domcontentloaded"});
   await tap("[data-plan-access-list] > summary");
   await tap('[data-grow-pick="'+id+'"]');
   const dialog='[data-warehouse-unified-zone="'+id+'"][open]';
   await tap(dialog+" [data-zone-section=soil]");
   await tap(dialog+' [data-bed-panel="mulch"]');
   await tap(dialog+" [data-mulch-nutrients] summary");
   const ledger=dialog+" [data-bed-nitrogen-ledger]";
   await page.waitForSelector(ledger,{visible:true});
   const {released,available,absorbed,lastSaved,tracking}=input.nitrogen;
   for(const [label,num] of Object.entries({released,available,absorbed})){
    assert.equal(await page.$eval(ledger+' [data-nitrogen-'+label+']',e=>e.textContent),num+" pts");
   }
   assert.equal(!!await page.$(ledger+" [data-nitrogen-result]"),lastSaved);
   if(id==="east"&&!tracking)assert.match(await page.$eval(ledger,e=>e.textContent),/ancien|résidus|jute/i);
   await page.$eval(ledger,e=>{
    e.scrollIntoView({block:"start"});
    const tabs=e.closest("dialog")?.querySelector('[data-zone-section="soil"]');
    const parent=Array.from((function*(node){while(node.parentElement){node=node.parentElement;yield node;}})(e))
     .find(node=>/(auto|scroll)/.test(getComputedStyle(node).overflowY)&&node.scrollHeight>node.clientHeight);
    if(tabs&&parent)parent.scrollTop+=e.getBoundingClientRect().top-tabs.getBoundingClientRect().bottom-8;
   });
   assert(await page.$eval(ledger,e=>e.scrollWidth<=e.clientWidth+1), "Le bilan ne doit pas déborder");
   await page.screenshot({path:`output/kq-matter-recipe/${w}x${h}-${stage}-${id}.png`});
   if(lastSaved){
    await tap(dialog+' [data-bed-panel="reserve"]');
    assert.match(await page.$eval(dialog+" [data-bed-reserve-saved]",e=>e.textContent),/1 point de réserve/);
   }
   assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual([...failed],[]);
  console.log(`${w}×${h} : 4 états contrôlés, chiffres concordants, aucun appel d’écriture ni fichier manquant`);
  await page.close();
 }
} finally {await browser.close();}
