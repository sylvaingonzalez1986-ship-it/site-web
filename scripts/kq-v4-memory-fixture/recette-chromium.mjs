import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer} from "vite";
import puppeteer from "puppeteer-core";
import {selectKqBedCarouselCommand} from "../fixtures/kq-bed-carousel-navigation.mjs";
const root=process.cwd(), output=resolve(process.env.KQ_OUTPUT??"../recette-captures");
await mkdir(output,{recursive:true});
const server=await createServer({root,configFile:false,define:{"process.env.NODE_ENV":JSON.stringify("development")},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},optimizeDeps:{exclude:["next/image"]},server:{host:"127.0.0.1",port:0,strictPort:true,hmr:false,watch:null},plugins:[{
 enforce:"pre",name:"mock-next-image",resolveId(id){if(id==="next/image")return "\0kq-test-next-image";},
 load(id){if(id==="\0kq-test-next-image")return 'import {createElement} from "react"; export default p=>createElement("img",p);';}
}]});
const chrome=(await import(process.env.KQ_CHROME_MODULE)).default;
const results=[];await server.listen();const base="http://127.0.0.1:"+server.httpServer.address().port;
const browser=await puppeteer.launch({executablePath:await chrome.executablePath(),args:["--disable-gpu","--no-sandbox","--disable-dev-shm-usage"],headless:"shell",protocolTimeout:30000});
try{
 for(const [width,height] of [[320,640],[390,844],[844,390],[1440,900]]){
  const page=await browser.newPage(),errors=[],external=[];
  page.on("pageerror",e=>errors.push(String(e)));page.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url())});
  await page.setViewport({width,height,deviceScaleFactor:1,isMobile:width<845,hasTouch:width<845});
  await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
  const address=base+"/scripts/kq-v4-memory-fixture/index.html?state=reprise&archive";
  await page.goto(address,{waitUntil:"domcontentloaded"});
  const press=async s=>{const el=await page.waitForSelector(s,{visible:true,timeout:15000});await el.evaluate(e=>e.scrollIntoView({block:"center",inline:"center",behavior:"instant"}));const r=await el.boundingBox();const x=r.x+r.width/2,y=r.y+r.height/2;assert.ok(await el.evaluate((e,x,y)=>e.contains(document.elementFromPoint(x,y)),x,y),"Cible recouverte "+s);if(width<845)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);};
  const open=async()=>{await press("[data-bed-ecosystem-open]");await page.waitForSelector("dialog[data-bed-ecosystem][open]");await selectKqBedCarouselCommand(page,"journal",press);await press("[data-bed-open-readings]");await page.waitForSelector("[data-bed-cycle-memory]",{visible:true});};
  console.log(width,"entrée");await open();console.log(width,"journal");
  const memory="[data-bed-cycle-memory]";
  assert.match(await page.$eval(memory,e=>e.textContent),/Culture lancée/);
  const heightTarget=await page.$eval(memory+" summary",e=>e.getBoundingClientRect().height);assert.ok(heightTarget>=44);
  await press(memory+" summary");assert.equal(await page.$$eval(memory+" [data-memory-chapter]",e=>e.length),2);
  assert.match(await page.$eval(memory,e=>e.textContent),/Culture terminée/);
  await page.$eval(memory+" [data-memory-chapter]:last-child",e=>e.scrollIntoView({block:"center",behavior:"instant"}));
  await page.screenshot({path:resolve(output,`chromium-${width}x${height}.png`)});
  const geometry=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,panel:document.querySelector("[data-bed-timeline]").clientWidth,content:document.querySelector("[data-bed-timeline]").scrollWidth,posts:window.kqReceiptWrites}));
  assert.equal(geometry.viewport,geometry.document);assert.ok(geometry.content<=geometry.panel+1);assert.equal(geometry.posts,0);
  await page.reload({waitUntil:"domcontentloaded"});await open();
  assert.match(await page.$eval(memory,e=>e.textContent),/Culture lancée/);assert.equal(await page.evaluate(()=>window.kqReceiptWrites),0);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  results.push({browser:await browser.version(),width,height,geometry,reload:true});console.log(results.at(-1));await page.close();
 }
}finally{await browser.close();await server.close();await writeFile(resolve(output,"report-chromium.json"),JSON.stringify(results,null,2));}
