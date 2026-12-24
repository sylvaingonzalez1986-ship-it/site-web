import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createServer} from "vite";
const out=resolve(process.env.KQ_OUTPUT??"../stage2-recipe");await mkdir(out,{recursive:true});
const {webkit,chromium}=await import(process.env.KQ_PLAYWRIGHT_MODULE);
const chrome=(await import(process.env.KQ_CHROME_MODULE)).default;
const server=await createServer({configFile:false,resolve:{alias:{"@":resolve("src")}},server:{host:"127.0.0.1",port:0,strictPort:true},define:{"process.env.NODE_ENV":JSON.stringify("development")},plugins:[{
 name:"fixture-image",resolveId(id){if(id==="next/image")return "\0fixture-image";},load(id){if(id==="\0fixture-image")return 'import{createElement}from"react";export default p=>createElement("img",p)';}}]});
const offline=process.env.KQ_OFFLINE_HTML;
if(!offline)await server.listen();const base=offline?pathToFileURL(resolve(offline)).href:"http://127.0.0.1:"+server.httpServer.address().port,results=[];
for(const [kind,bType] of [["webkit",webkit],["chromium",chromium]]){
 let browser;
 try{
  browser=kind==="webkit"?await bType.launch({headless:true}):await bType.launch({executablePath:await chrome.executablePath(),args:["--disable-gpu","--no-sandbox","--disable-dev-shm-usage"],headless:true});
  for(const [width,height] of [[320,640],[390,844],[844,390],[1440,900]]){
   const page=await browser.newPage({viewport:{width,height},isMobile:width<845,hasTouch:width<845,reducedMotion:"reduce"}),errors=[],writes=[],network=[],failed=[];
   page.on("pageerror",e=>errors.push(String(e)));page.on("request",r=>{if(r.method()!=="GET")writes.push(r.url());if(offline&&/^https?:/.test(r.url()))network.push(r.url());});page.on("requestfailed",r=>failed.push(r.url()));
   await page.goto(offline?base:base+"/scripts/kq-incident-calendar-v2-fixture/index.html",{waitUntil:"domcontentloaded"});
   const press=async s=>{const el=page.locator(s);if(width<845)await el.tap();else await el.click();};
   await page.locator("[data-incident-intensity=limited]").waitFor({state:"visible"});
   await press("[data-situation=marked]");
   await page.locator("[data-incident-intensity=marked]").waitFor({state:"visible"});
   await press("[data-response=strong]");assert.match(await page.locator("[data-sim-charges]").innerText(),/1 \/ 4/);
   await page.locator("[data-incident-pending]").waitFor({state:"visible"});
   await press("[data-day='1']");
   await press("[data-day='1']");
   await press("[data-situation=quiet]");
   assert.match(await page.locator("[data-living-incidents]").innerText(),/Aucun signe inhabituel/);
   await press("[data-situation=light]");
   const layout=await page.evaluate(()=>({w:innerWidth,scroll:document.documentElement.scrollWidth}));
   assert.equal(layout.w,layout.scroll);assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);if(offline){assert.deepEqual(network,[]);assert.deepEqual(failed,[]);}
   if(width===390)await page.screenshot({path:resolve(out,`${kind}-390.png`),fullPage:true});
   results.push({kind,width,height,layout,errors,writes,network,failed});console.log(results.at(-1));await page.close();
  }
 }catch(e){results.push({kind,error:String(e)});console.error(kind,e);}
 finally{await browser?.close();}
}
await server.close();await writeFile(resolve(out,"report.json"),JSON.stringify(results,null,2));if(results.some(r=>r.error))process.exitCode=1;
