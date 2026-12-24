import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer} from "vite";
import puppeteer from "puppeteer-core";
import {selectKqBedCarouselCommand} from "./fixtures/kq-bed-carousel-navigation.mjs";
const root=process.cwd(), output=resolve("output/kq-journal-progress");await mkdir(output,{recursive:true});
const server=await createServer({root,configFile:false,resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},optimizeDeps:{exclude:["next/image"]},server:{host:"127.0.0.1",port:0,strictPort:true,hmr:false,watch:null},plugins:[{
 enforce:"pre",name:"mock-next-image",resolveId(id){if(id==="next/image")return "\0kq-test-next-image";},
 load(id){if(id==="\0kq-test-next-image")return 'import {createElement} from "react"; export default function Image({priority,fill,unoptimized,...props}){return createElement("img",props)}';}
}]});
const results=[];await server.listen();const base="http://127.0.0.1:"+server.httpServer.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH??"/usr/bin/chromium",args:["--disable-gpu","--no-sandbox","--disable-dev-shm-usage"],headless:true,protocolTimeout:30000});
try{
 for(const [width,height] of [[320,640],[390,844],[844,390],[1440,900]]){
  const page=await browser.newPage(),errors=[],external=[];page.on("pageerror",e=>errors.push(String(e)));page.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base)||r.method()!=="GET")external.push(r.url())});
  await page.setViewport({width,height,deviceScaleFactor:1,isMobile:width<845,hasTouch:true});
  await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
  const press=async sel=>{const el=await page.waitForSelector(sel,{visible:true,timeout:25000});await el.evaluate(e=>e.scrollIntoView({block:"center",inline:"center",behavior:"instant"}));const r=await el.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;assert.ok(await el.evaluate((e,x,y)=>e.contains(document.elementFromPoint(x,y)),x,y),"Cible recouverte "+sel);await page.touchscreen.tap(x,y);};
  const open=async()=>{await press("[data-bed-ecosystem-open]");await page.waitForSelector("dialog[data-bed-ecosystem][open]");await selectKqBedCarouselCommand(page,"journal",press);await press("[data-bed-open-readings]");await page.waitForSelector("[data-journal-progress-event]",{visible:true});};
  const path=base+"/scripts/kq-v4-journal-preview/index.html";
  await page.goto(path+"?state=decision",{waitUntil:"domcontentloaded"});await open();
  const recent="[data-bed-timeline-events] [data-journal-progress-event]";
  const text=async sel=>page.$eval(sel,e=>e.textContent.replace(/\s+/g," ").trim());
  assert.match(await text(recent),/5 €.*30 min/);assert.match(await text(recent),/Pas de relevé associé/);
  assert.equal(await page.$$eval('[data-journal-cost-state="recorded"]',els=>els.length),1);
  if(width===390||width===320){await page.$eval(recent,e=>e.scrollIntoView({block:"start"}));await page.screenshot({path:resolve(output,width+"-action.png")});}
  await press("[data-bed-timeline-events] > details > summary");
  const count=await page.$$eval(recent,els=>els.length);assert.equal(count,10);
  assert.ok(await page.$$eval('[data-journal-cost-state="unknown"]',els=>els.length)>0);
  await press("[data-bed-cycle-memory] > details > summary");assert.equal(await page.$$eval("[data-memory-chapter]",e=>e.length),2);
  if(width===390){await page.$eval("[data-memory-chapter]:last-child",e=>e.scrollIntoView({block:"center"}));await page.screenshot({path:resolve(output,"390-cycle.png")});}
  const geometry=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,panel:document.querySelector("[data-bed-timeline]").clientWidth,content:document.querySelector("[data-bed-timeline]").scrollWidth,posts:window.kqJournalPosts}));
  assert.equal(geometry.viewport,geometry.document);assert.ok(geometry.content<=geometry.panel+1);assert.equal(geometry.posts,0);
  await press('[aria-label="Fermer le journal"]');assert.equal(await page.$$eval("[data-bed-timeline]",es=>es.length),0);
  await press("[data-bed-open-readings]");assert.match(await text(recent),/5 €/);
  await page.reload({waitUntil:"domcontentloaded"});await open();assert.equal(await page.$$eval('[data-journal-cost-state="recorded"]',els=>els.length),1);
  await page.goto(path+"?state=historique",{waitUntil:"domcontentloaded"});await open();
  assert.equal(await page.$$eval('[data-journal-cost-state="recorded"]',els=>els.length),0);
  assert.match(await text(recent),/Culture lancée/);
  assert.equal(await page.evaluate(()=>window.kqJournalPosts),0);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  results.push({width,height,geometry,events:count,scenarios:["recent","unknown-result","historic","previous-cycle","close-reopen","reload","no-write"],errors,external});console.log(JSON.stringify(results.at(-1)));
  await page.close();
 }
}finally{await browser.close();await server.close();await writeFile(resolve(output,"report.json"),JSON.stringify(results,null,2));}
