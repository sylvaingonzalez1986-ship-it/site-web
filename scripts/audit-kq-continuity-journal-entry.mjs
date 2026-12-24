import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer} from "vite";
import puppeteer from "puppeteer-core";
import {selectKqBedCarouselCommand} from "./fixtures/kq-bed-carousel-navigation.mjs";
const root=process.cwd(), output=resolve("output/kq-continuity-journal");await mkdir(output,{recursive:true});
const server=await createServer({root,configFile:false,resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},optimizeDeps:{exclude:["next/image"]},server:{host:"127.0.0.1",port:0,strictPort:true,hmr:false,watch:null},plugins:[{
 enforce:"pre",name:"mock-next-image",resolveId(id){if(id==="next/image")return "\0kq-test-next-image";},
 load(id){if(id==="\0kq-test-next-image")return 'import {createElement} from "react"; export default function Image({priority,fill,unoptimized,...props}){return createElement("img",props)}';}
}]});
const results=[];await server.listen();const base="http://127.0.0.1:"+server.httpServer.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH??"/tmp/chromium",args:["--disable-gpu","--no-sandbox","--disable-dev-shm-usage"],headless:true});
try{
 for(const [width,height] of [[320,640],[390,844],[844,390],[1440,900]]){
  const page=await browser.newPage(),errors=[],external=[];page.on("pageerror",e=>errors.push(String(e)));page.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base)||r.method()!=="GET")external.push(r.url())});
  await page.setViewport({width,height,deviceScaleFactor:1,isMobile:width<845,hasTouch:true});
  await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
  const press=async sel=>{const el=await page.waitForSelector(sel,{visible:true,timeout:25000});await el.evaluate(e=>e.scrollIntoView({block:"center",inline:"center",behavior:"instant"}));const r=await el.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;assert.ok(await el.evaluate((e,x,y)=>e.contains(document.elementFromPoint(x,y)),x,y),"Cible masquée: "+sel);await page.touchscreen.tap(x,y);};
  const open=async()=>{await press("[data-bed-ecosystem-open]");await page.waitForSelector("dialog[data-bed-ecosystem][open]");await selectKqBedCarouselCommand(page,"journal",press);await press("[data-bed-open-readings]");await page.waitForSelector("[data-bed-cycle-compare]",{visible:true});};
  await page.goto(base+"/scripts/kq-v4-memory-fixture/index.html?state=reprise&comparison",{waitUntil:"domcontentloaded"});await open();
  await press("[data-bed-cycle-compare]>summary");
  await press("[data-cycle-pair-older]");
  assert.ok((await page.$eval("[data-cycle-pair-newer]",e=>e.parentElement.textContent)).includes("2 / 2"));
  await press('[data-cycle-boundary="start"]');
  assert.equal(await page.$eval('[data-cycle-boundary="start"]',e=>e.getAttribute("aria-pressed")),"true");
  if(width===390||width===320){await page.$eval("[data-bed-cycle-compare]",e=>e.scrollIntoView({block:"start"}));await page.screenshot({path:resolve(output,width+"-journal.png")});}
  const geom=await page.evaluate(()=>({viewport:innerWidth,screen:document.documentElement.scrollWidth,panel:document.querySelector("[data-bed-timeline]").clientWidth,content:document.querySelector("[data-bed-timeline]").scrollWidth,posts:window.kqReceiptWrites}));
  assert.equal(geom.viewport,geom.screen);assert.ok(geom.content<=geom.panel+1);assert.equal(geom.posts,0);
  await press('[aria-label="Fermer le journal"]');assert.equal(await page.$$eval("[data-bed-timeline]",es=>es.length),0);
  await press("[data-bed-open-readings]");assert.ok(await page.$("[data-bed-cycle-compare]"));
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  results.push({width,height,provenance:"synthetic UI entry only",checks:["entry","journal","compare","pair","boundary","close-reopen"],geometry:geom,errors,external});console.log(JSON.stringify(results.at(-1)));
  await page.close();
 }
}finally{await browser.close();await server.close();await writeFile(resolve(output,"report.json"),JSON.stringify(results,null,2));}
