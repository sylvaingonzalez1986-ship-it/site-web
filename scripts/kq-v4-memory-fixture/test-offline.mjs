import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {writeFile} from "node:fs/promises";
const {webkit,chromium}=await import(process.env.KQ_PLAYWRIGHT_MODULE);
const chrome=(await import(process.env.KQ_CHROME_MODULE)).default;
const file=pathToFileURL(resolve(process.env.KQ_OFFLINE_HTML??"output/bed-memory/Kanab-Quest-Mon-bac-V4.html")).href, results=[];
for(const [kind,bType] of [["webkit",webkit],["chromium",chromium]]){
 let browser;
 try{
  browser=kind==="webkit"?await bType.launch({headless:true}):await bType.launch({executablePath:await chrome.executablePath(),args:["--disable-gpu","--no-sandbox","--disable-dev-shm-usage"],headless:true});
  for(const [width,height] of [[320,640],[390,844],[844,390],[1440,900]]){
   const page=await browser.newPage({viewport:{width,height},isMobile:width<845,hasTouch:width<845,reducedMotion:"reduce"}),errors=[],network=[],failed=[];page.setDefaultTimeout(15000);
   page.on("pageerror",e=>errors.push(String(e)));page.on("request",r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
   page.on("requestfailed",r=>failed.push(r.url()));
   await page.goto(file,{waitUntil:"domcontentloaded"});
   const press=async s=>{const el=page.locator(s);await el.waitFor({state:"visible"});await el.evaluate(e=>e.scrollIntoView({block:"center",inline:"center",behavior:"instant"}));const r=await el.boundingBox();const x=r.x+r.width/2,y=r.y+r.height/2;assert.ok(await el.evaluate((e,{x,y})=>e.contains(document.elementFromPoint(x,y)),{x,y}),"Cible recouverte "+s);if(width<845)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);};
   await press("[data-bed-ecosystem-open]");
   const carousel=page.locator("[data-bed-command-carousel]");
   if(await carousel.count())for(let i=0;i<3;i++){if(await carousel.getAttribute("data-bed-command")==="journal")break;await press("[data-bed-command-next]");}
   await press("[data-bed-open-readings]");const memory=page.locator("[data-bed-cycle-memory]");
   await memory.waitFor({state:"visible"});assert.match(await memory.innerText(),/jusqu’à 48/);
   await press("[data-bed-cycle-memory] summary");assert.equal(await memory.locator("[data-memory-chapter]").count(),2);assert.match(await memory.innerText(),/Culture terminée/);
   await memory.locator("[data-memory-chapter]").last().evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
   if(width===390)await page.screenshot({path:resolve(process.env.KQ_OUTPUT??"output/bed-memory",`bac-offline-${kind}-390.png`)});
   const layout=await page.evaluate(()=>({w:innerWidth,scroll:document.documentElement.scrollWidth,posts:window.kqReceiptWrites,canvas:!!document.querySelector("dialog[open] canvas")}));
   assert.equal(layout.w,layout.scroll);assert.equal(layout.posts,0);assert.ok(layout.canvas);assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.deepEqual(failed,[]);
   results.push({kind,width,height,version:browser.version(),layout,errors,network,failed});console.log(results.at(-1));await page.close();
  }
 }catch(e){results.push({kind,error:String(e)});console.error(kind,e);}
 finally{await browser?.close();}
}
await writeFile(resolve(process.env.KQ_OUTPUT??"output/bed-memory","recette-bac-offline.json"),JSON.stringify(results,null,2));if(results.some(x=>x.error))process.exitCode=1;
