import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer} from "vite";
const root=process.cwd(), output=resolve(process.env.KQ_OUTPUT??"../recette-captures");
await mkdir(output,{recursive:true});
const server=await createServer({root,configFile:false,define:{"process.env.NODE_ENV":JSON.stringify("development")},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},optimizeDeps:{exclude:["next/image"]},server:{host:"127.0.0.1",port:0,strictPort:true,hmr:false,watch:null},plugins:[{
 enforce:"pre",name:"mock-next-image",resolveId(id){if(id==="next/image")return "\0kq-test-next-image";},
 load(id){if(id==="\0kq-test-next-image")return 'import {createElement} from "react"; export default p=>createElement("img",p);';}
}]});
const {webkit}=await import(process.env.KQ_PLAYWRIGHT_MODULE);
const results=[];
await server.listen();const url="http://127.0.0.1:"+server.httpServer.address().port+"/scripts/kq-v4-memory-fixture/index.html";
for(const which of ["webkit"]){
 let browser,debugPage;
 try{
  browser=await webkit.launch({headless:true});
  for(const [width,height] of [[320,640],[390,844],[844,390],[1440,900]]){
   const context=await browser.newContext({viewport:{width,height},isMobile:width<845,hasTouch:width<845,reducedMotion:"reduce"});
   const page=await context.newPage(),errors=[],external=[];debugPage=page;page.setDefaultTimeout(15000);
   page.on("pageerror",e=>errors.push(String(e)));page.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url.split("/scripts/")[0]))external.push(r.url())});
   await page.goto(url+"?state=reprise&archive",{waitUntil:"domcontentloaded"});console.log(which,width,"page loaded");
   const press=async s=>{const el=page.locator(s);await el.waitFor({state:"visible"});await el.evaluate(e=>e.scrollIntoView({block:"center",inline:"center",behavior:"instant"}));const r=await el.boundingBox();const x=r.x+r.width/2,y=r.y+r.height/2;assert.ok(await el.evaluate((e,{x,y})=>e.contains(document.elementFromPoint(x,y)),{x,y}),"Cible recouverte: "+s);if(width<845)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);};
   await press("[data-bed-ecosystem-open]");console.log(which,width,"bac ouvert");
   // Actual nested Mon bac commands: either carousel or direct journal (legacy).
   const carousel=page.locator("[data-bed-command-carousel]");
   if(await carousel.count())for(let step=0;step<3;step++){if(await carousel.getAttribute("data-bed-command")==="journal")break;await press("[data-bed-command-next]");}
   await press("[data-bed-open-readings]");console.log(which,width,"journal ouvert");
   const memory=page.locator("[data-bed-cycle-memory]");
   await memory.waitFor({state:"visible"});
   assert.match(await memory.innerText(),/Culture lancée/);
   assert.match(await memory.innerText(),/1 cycle terminé/);
   const summary=memory.locator("summary");await summary.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
   const rect=await summary.boundingBox();assert.ok(rect.height>=44);
   await press("[data-bed-cycle-memory] summary");assert.equal(await memory.locator("[data-memory-chapter]").count(),2);
   assert.match(await memory.innerText(),/Culture terminée/);
   await memory.locator("[data-memory-chapter]").last().evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
   await page.screenshot({path:resolve(output,`${which}-${width}x${height}.png`)});
   const geometry=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,
    panel:document.querySelector("[data-bed-timeline]").clientWidth,content:document.querySelector("[data-bed-timeline]").scrollWidth,posts:window.kqReceiptWrites}));
   assert.equal(geometry.viewport,geometry.document);assert.ok(geometry.content<=geometry.panel+1);assert.equal(geometry.posts,0);
   await page.reload({waitUntil:"domcontentloaded"});await press("[data-bed-ecosystem-open]");
   if(await carousel.count())for(let step=0;step<3;step++){if(await carousel.getAttribute("data-bed-command")==="journal")break;await press("[data-bed-command-next]");}
   await press("[data-bed-open-readings]");
   assert.match(await memory.innerText(),/Culture lancée/);
   assert.equal(await page.evaluate(()=>window.kqReceiptWrites),0);
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   results.push({browser:which,version:browser.version(),width,height,geometry,reload:true});console.log(results.at(-1));await context.close();
  }
 }catch(e){results.push({browser:which,error:String(e)});console.error(which,e);if(debugPage)try{await debugPage.screenshot({path:resolve(output,which+"-debug.png"),timeout:5000});console.log((await debugPage.locator("body").innerText()).slice(0,2000));}catch{}}
 finally{await browser?.close();}
}
await server.close();await writeFile(resolve(output,"report.json"),JSON.stringify(results,null,2));if(results.some(r=>r.error))process.exitCode=1;
