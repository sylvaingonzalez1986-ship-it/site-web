/** Optional WPE/WebKit recipe for the existing warehouse fixture. Supply a local
 * Playwright module via KQ_WEBKIT_MODULE; no change to project dependencies. */
import assert from "node:assert/strict";
import {readFile,writeFile,mkdir,rm} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const modulePath=process.env.KQ_WEBKIT_MODULE;
assert.ok(modulePath,"KQ_WEBKIT_MODULE must point to an installed Playwright module");
const {webkit}=await import(pathToFileURL(modulePath).href);
const out=resolve("output/kq-layers-webkit");
await mkdir(out,{recursive:true});
const bootstrap=resolve("scripts/.kq-layers-webkit-bootstrap.mjs");
let source=(await readFile("scripts/audit-kq-bed-warehouse-immersion.mjs","utf8")).split("const browser=await puppeteer.launch")[0];
source=source.replace('?"scripts/.kq-bed-warehouse-baseline.mjs"','?"scripts/.kq-layers-webkit-fixture.mjs"')
 .replace('"scripts/.kq-bed-warehouse-fixture.mjs"','"scripts/.kq-layers-webkit-fixture.mjs"')
 .replaceAll("3396","3416");
await writeFile(bootstrap,source+"\nexport {server,origin,temp};\n");
let fixture,browser;
try{
 fixture=await import(pathToFileURL(bootstrap).href);
 browser=await webkit.launch({headless:true});
 const detailsOnly=process.argv.includes("--details");
 for(const [width,height,touch] of detailsOnly?[[390,844,true]]:[[320,568,true],[390,844,true],[844,390,true],[1280,800,false]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
  const errors=[];page.on("pageerror",error=>errors.push(error.message));
  const press=async selector=>{
   const el=page.locator(selector).first();await el.waitFor({state:"visible"});
   if(touch)await el.tap();else await el.click();
  };
  await page.goto(fixture.origin+"/?compact"+(detailsOnly?"&companions":""),{waitUntil:"domcontentloaded"});
  await press("[data-plan-access-list] > summary");
  await press('[data-grow-pick="starter"]');
  await press('dialog[data-warehouse-unified-zone="starter"][open] [data-zone-section=soil]');
  await press('[data-living-bed="starter"] [data-bed-ecosystem-open]');
  const dialog='dialog[data-bed-ecosystem][open]';
  for(let i=0;i<3&&!await page.locator(dialog+' [data-bed-command="indices"]').count();i++)await press(dialog+" [data-bed-command-next]");
  const entry=dialog+' [data-bed-command="indices"] [data-bed-command-action]';
  if(await page.locator(entry).count())await press(entry);
  else await page.locator(dialog+" footer button",{hasText:"Indices"}).click();
  const note=dialog+' [aria-label="Indices du sol"]';
  const heading=page.locator(note+" header strong");
  await heading.waitFor({state:"visible"});
  assert.equal(await heading.textContent(),"Indices du bac");
  for(const [layer,label,value] of [[0,"Surface",46],[1,"Milieu",53],[2,"Fond",57]]){
   const el=page.locator(note+` [data-bed-layer="${layer}"]`);
   assert.match(await el.getAttribute("aria-label"),new RegExp(label+" : "+value+" sur 100"));
   await press(note+` [data-bed-layer="${layer}"]`);
   await page.waitForFunction(([selector,text])=>document.querySelector(selector)?.textContent===text,[note+" header strong","Couche : "+label]);
   assert.equal(await el.getAttribute("aria-pressed"),"true");
  }
  const gauges=await page.locator(dialog+" [data-cutaway-dashboard] button").evaluateAll(els=>els.map(e=>{
   const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.top>=0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }));
  assert.ok(gauges.length===4&&gauges.every(Boolean),"Tous les cadrans accessibles");
  assert.ok(await page.locator(note).evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
  if(detailsOnly){
   const details=page.locator(note+" [data-bed-soil-details]");
   assert.equal(await details.getAttribute("open"),null);
   await press(note+" [data-bed-soil-details] summary");
   await page.locator(note+" [data-bed-food-chain]").waitFor({state:"visible"});
   assert.match(await page.locator(note+" [data-bed-food-chain]").textContent(),/12 fraîche · 4 fragmentée · 18 transformée/);
   assert.match(await page.locator(note+" [data-bed-gallery-segments]").textContent(),/1 segments relevés/);
   await press(note+" [data-bed-soil-details] summary");
   await page.locator(note+" [data-bed-food-chain]").waitFor({state:"hidden"});
   console.log("WebKit : détails de la litière et du réseau conservés, affichage à la demande.");
  }
  await page.screenshot({path:resolve(out,`webkit-${width}x${height}${detailsOnly?"-details":""}.png`)});
  await press(note+' button[aria-label="Fermer le relevé du sol"]');
  await page.locator(note).waitFor({state:"hidden"});
  await page.locator(dialog).waitFor({state:"visible"});
  if(await page.locator(entry).count())assert.ok(await page.locator(entry).evaluate(e=>e===document.activeElement));
  assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
  assert.deepEqual(errors,[]);
  console.log(`WebKit ${width}×${height} : trois couches exactes, 4 cadrans accessibles, fermeture et aucune écriture.`);
  await page.close();
 }
}finally{
 await browser?.close();
 await fixture?.server.close();
 await rm(bootstrap,{force:true});
 if(fixture?.temp)await rm(fixture.temp,{force:true});
}
