/** Real cutaway components with fixture data only; no request leaves localhost. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import {resolve} from "node:path";
import { createServer, transformWithOxc } from "vite";
import puppeteer from "puppeteer-core";
import { Launcher } from "chrome-launcher";
const root=process.cwd(), output=resolve(root,"output/kq-worms-introduction"), port=3443;
await mkdir(output,{recursive:true});
const source=`
import React from "react";
import {createRoot} from "react-dom/client";
import "@/components/placard/kq-estran.css";
import {AppDialog} from "@/components/ui/AppDialog";
import {KqLivingBedControls} from "@/components/placard/KqLivingBedControls";
const running=new URLSearchParams(location.search).has("running"), key="worms:"+running;
window.wormPosts=[];
window.fetch=async (url,options={})=>{
 if(!String(url).includes("/warehouse/medium")) throw Error("Unexpected request "+url);
 if(options.method==="POST"){window.wormPosts.push(JSON.parse(options.body));localStorage.setItem(key,"yes");}
 const worms=localStorage.getItem(key)==="yes";
 const absent={points:0,capacity:1,status:"absent"};
 const mulchOptions={residues:{slow:12,days:10},leaves:{slow:20,days:10},straw:{slow:27,days:14},chips:{slow:24,days:21},jute:{slow:15,days:20}};
 const bed={area:1,volumeMl:250000,revision:worms?2:1,cycles:0,covered:false,worms,springtails:false,reserve:3,careDue:false,feedReadyAt:null,
 colonies:{worms:worms?{points:3,status:"excess",capacity:1}:absent,springtails:absent,canRelocate:false}};
 return Response.json({zones:[{id:"bac",name:"Bac Est",area:1,running}],cashCents:worms?19250:20000,inventory:{},rules:{ingredients:{}},
 livingSoil:{beds:{bac:bed},mlPerM2:250000,requiredZoneIds:["bac"],wormPriceCents:750,compostFree:0,mulchOptions}}, {headers:{"X-Kq-Medium-Account":"test"}});
};
createRoot(document.getElementById("root")).render(<main data-kq-skin="estran"><AppDialog open onClose={()=>{}} title="Culture 1"><KqLivingBedControls zoneId="bac" disabled={false} onPaid={()=>{}}/></AppDialog></main>);`;
const server=await createServer({root,cacheDir:resolve(output,"cache"),configFile:false,define:{"process.env.NODE_ENV":JSON.stringify("development")},optimizeDeps:{exclude:["next/image"]},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{host:"127.0.0.1",port,strictPort:true},plugins:[{
 enforce:"pre",name:"kq-bed-fixture",configureServer(server){server.middlewares.use((req,res,next)=>{if(!req.url.match(/^\/(\?|$)/))return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;background:#f8efd5;font:16px system-ui}main{max-width:74rem;margin:auto;padding:.6rem}button,select{min-height:44px}</style><div id="root"></div><script>window.process={env:{NODE_ENV:"development"}}</script><script type="module" src="/lab-kq-bed.tsx"></script>');});},
 resolveId(id){if(id==="next/image")return "\0kq-test-next-image";if(id==="/lab-kq-bed.tsx")return resolve(root,"lab-kq-bed.tsx");},
 async load(id){if(id==="\0kq-test-next-image")return 'import {createElement} from "react"; export default p=>createElement("img",p);';if(id.endsWith("lab-kq-bed.tsx"))return (await transformWithOxc(source,id,{jsx:{runtime:"automatic"}})).code;}
}]});
let browser;
try{
 await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
 const report=[];
 for(const [w,h,touch,running] of [[320,760,true,false],[390,844,true,true],[667,375,true,false],[844,390,true,true],[1440,900,false,false]]){
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",error=>{errors.push(error.message);console.error(error.message)});
  await page.setViewport({width:w,height:h,isMobile:touch,hasTouch:touch});
  const tap=async(sel)=>{const e=await page.waitForSelector(sel,{visible:true,timeout:6000});if(touch)await e.tap();else {await e.focus();await page.keyboard.press("Enter");}};
  await page.goto(`http://127.0.0.1:${port}/${running?"?running":""}`);
  await page.evaluate(()=>localStorage.clear());
  await page.reload();
  await page.waitForSelector("[data-bed-aquarium]",{visible:true});
  const firstView=await page.evaluate(()=>{
   const {top,bottom}=document.querySelector('[data-bed-aquarium] svg').getBoundingClientRect();
   const d=document.querySelector('[data-bed-dashboard]').getBoundingClientRect();
   return {top:Math.round(top),bottom:Math.round(bottom),dashboardBottom:Math.round(d.bottom),height:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth};
  });
  await page.screenshot({path:resolve(output,`bac-${w}-avant.png`)});
  assert(firstView.dashboardBottom<=firstView.top && firstView.top>=0 && firstView.bottom<=firstView.height+1 && !firstView.overflow,JSON.stringify(firstView));
  for(const [panel,text] of [["mulch","Paillage du bac"],["reserve","Réserves du bac"],["mix","Composition et options du bac"]]){
   await tap(`[data-bed-panel="${panel}"]`);
   assert.equal(await page.$eval(`[data-bed-panel="${panel}"]`,el=>el.getAttribute("aria-expanded")),"true");
   await page.waitForSelector(`[aria-label="${text}"]`,{visible:true});
  }
  await tap('[data-bed-panel="life"]');
  assert.equal(await page.$("[data-live-worms]"),null);
  await tap("[data-bed-worms]:enabled");
  const confirm='[aria-label="Confirmation du bac"]';
  assert.match(await page.$eval(confirm,n=>n.textContent),/7,50/);
  await tap(confirm+" button:last-child");
  assert.equal(await page.evaluate(()=>window.wormPosts.length),0);
  await tap("[data-bed-worms]:enabled");
  await tap(confirm+" button[data-primary]");
  await page.waitForSelector("[data-live-worms] animateMotion");
  assert.deepEqual(await page.evaluate(()=>window.wormPosts.map(({action,zoneId,expectedRevision,expectedCents})=>({action,zoneId,expectedRevision,expectedCents}))),[{action:"bed-worms",zoneId:"bac",expectedRevision:1,expectedCents:750}]);
  await page.reload();
  await page.waitForSelector("[data-live-worms]",{visible:true});
  assert.match(await page.$eval("[data-bed-dashboard]",el=>el.innerText),/Vers : surpopulation/);
  await page.screenshot({path:resolve(output,`bac-${w}-alerte.png`)});
  await tap("[data-bed-aquarium-entry] summary");
  const lens=await page.waitForSelector("::-p-xpath(//button[normalize-space(.)='Vers'])",{visible:true});
  assert.equal(await lens.evaluate(e=>e.textContent),"Vers");
  if(touch)await lens.tap();else {await lens.focus();await page.keyboard.press("Enter");}
  await page.waitForSelector('[data-bed-aquarium][data-observing="worms"]');
  await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
  await page.waitForFunction(()=>document.querySelector("[data-bed-aquarium] svg").animationsPaused());

  assert.equal(await page.$("[data-bed-worms]"),null);
  assert.deepEqual(errors,[]);
  report.push({width:w,height:h,running,firstView,verified:["absent","cancel","confirm","animated worms","reload"]});
  await page.close();
 }
 await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
