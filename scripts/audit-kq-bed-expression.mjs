/** Browser regression of the real cutaway with exclusively synthetic API replies. */
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer} from "vite";
import puppeteer from "puppeteer-core";
const out=resolve("output/kq-expressive");await mkdir(out,{recursive:true});
const server=await createServer({root:process.cwd(),configFile:false,publicDir:resolve("public"),resolve:{alias:{"@":resolve("src")},dedupe:["react","react-dom"]},server:{host:"127.0.0.1",port:0,strictPort:true,hmr:false,watch:null},plugins:[{enforce:"pre",name:"fixture-image",resolveId(id){if(id==="next/image")return "\0fixture-image";},load(id){if(id==="\0fixture-image")return 'import{createElement}from"react";export default p=>createElement("img",p)';}}]});
if(!process.env.KQ_PREVIEW_URL)await server.listen();const base=process.env.KQ_PREVIEW_URL??"http://127.0.0.1:"+server.httpServer.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox","--disable-gpu","--disable-dev-shm-usage"]});
const results=[];
try{
 for(const [width,height] of [[320,568],[390,844],[844,390],[1280,800]]){
  const page=await browser.newPage();await page.setViewport({width,height,deviceScaleFactor:1,isMobile:width<845,hasTouch:true});
  await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
  const errors=[],network=[];page.on("pageerror",e=>errors.push(String(e)));page.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base)||r.method()!=="GET")network.push(r.url())});
  const press=async sel=>{const el=await page.waitForSelector(sel,{visible:true,timeout:15000});await el.evaluate(e=>e.scrollIntoView({block:"center",inline:"center",behavior:"instant"}));const box=await el.boundingBox();const x=box.x+box.width/2,y=box.y+box.height/2;assert.ok(await el.evaluate((e,x,y)=>e.contains(document.elementFromPoint(x,y)),x,y),"Cible masquée: "+sel);await page.touchscreen.tap(x,y);};
  const shots={},check=async (state,expected,closed=false)=>{
   const url=base+"/scripts/kq-v4-expressive-preview/index.html?expression="+state+(closed?"&closed-gallery":"");
   await page.goto(url,{waitUntil:"domcontentloaded"});await press("[data-bed-ecosystem-open]");
   await page.waitForFunction(()=>{const d=document.querySelector("dialog[data-bed-ecosystem][open]");return d&&!d.innerText.includes("Chargement de ta plante")&&!d.innerText.includes("Plante indisponible");},{timeout:20000});
   const canvas='dialog[data-bed-ecosystem][open] canvas';
   // Explicitly frame the soil rather than sample a percentage of the screen
   // (the whole-plant camera may put the same screen point in the sky).
   await press('::-p-xpath(//dialog[@open]//button[normalize-space(.)="Racines"])');
   await page.waitForFunction(()=>Number(document.querySelector('dialog[data-bed-ecosystem][open] canvas')?.dataset.cutawayCenterY)===260,{timeout:5000});
   const sample=await page.$eval(canvas,e=>{
    const c=e.getContext("2d"),s=Math.min(e.width/1000,e.height/520),center=Number(e.dataset.cutawayCenterY);
    const x=Math.round(e.width/2+(150-500)*s),y=Math.round(e.height/2+(175-center)*s),w=Math.round(200*s),h=Math.round(75*s);
    const a=c.getImageData(x,y,w,h).data;let sum=0;for(let i=0;i<a.length;i+=4)sum+=(a[i]*.2126+a[i+1]*.7152+a[i+2]*.0722);return sum/(a.length/4);
   });
   shots[state+(closed?"-closed":"")]=sample;
   if(width===390||width===320)await page.screenshot({path:resolve(out,width+"-"+state+(closed?"-closed":"")+".png")});
   await press("[data-bed-command-next]");await press("[data-bed-command-action]");
   const readings=await page.$$eval("[data-bed-layer]",nodes=>nodes.map(e=>({label:e.textContent,measured:e.getAttribute("data-measured")})));
   if(expected)assert.deepEqual(readings.map(e=>Number(e.label.match(/\d+/)?.[0])),expected);
   else assert.deepEqual(readings.map(e=>e.measured),["false","false","false"]);
   await press('[data-bed-layer="1"]');assert.equal(await page.$eval('[data-bed-layer="1"]',e=>e.getAttribute("aria-pressed")),"true");
   await press("[data-bed-soil-details] summary");
   const segments=await page.$eval("[data-bed-gallery-segments]",e=>e.innerText);
   assert.match(segments,closed?/7 segments relevés · 5 ouverts/:/7 segments relevés · 7 ouverts/);
   await press('[aria-label="Fermer le relevé du sol"]');
   assert.equal(await page.$$eval("[data-cutaway-dashboard] button",els=>els.filter(e=>e.getBoundingClientRect().width>0).length),4);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
   assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
   return segments;
  };
  await check("dry",[26,34,42]);await check("wet",[82,75,68]);await check("contrast",[16,50,84]);await check("contrast",[16,50,84],true);await check("none",null);
  assert.ok(shots.dry>shots.wet+4,`Contraste insuffisant ${width}: ${JSON.stringify(shots)}`);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  results.push({width,height,shots,errors,network});console.log(JSON.stringify(results.at(-1)));
  await page.close();
 }
}finally{await browser.close();await server.close();await writeFile(resolve(out,"report.json"),JSON.stringify(results,null,2));}
