// Mobile visual proof: actual companion component with isolated, fictitious
// receipts identical to the funded-N values exercised by the SQL regression.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer, transformWithOxc } from "vite";
import puppeteer from "puppeteer-core";
const root=process.cwd(), output=resolve(process.env.KQ_CUTS_OUT??"output/companion-cuts");
const entry=`import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {KqBedCompanions} from "/src/components/placard/KqBedCompanions";
const plant={id:"thyme",species:"thyme",container:"bed",position:2,stage:"growing",biomass:60,water:66,cover:39,roots:20,flowers:0,plantedAt:"2026-12-01"};
const base={area:5,volumeMl:1250000,revision:0,cycles:2,covered:true,springtails:true,careDue:false,feedReadyAt:null,reserve:2,companions:[plant],
 companionLitter:{fresh:0,fragments:0,processed:0,nitrogenCredited:0},companionCuts:{previews:[{companionId:"thyme",matterPoints:20,nitrogenMilliPoints:800}],history:[]}};
function App(){
 const legacy=new URLSearchParams(location.search).has("legacy");
 const [bed,setBed]=useState(legacy?{...base,companionCuts:undefined}:base),[pending,setPending]=useState(null);
 function choose(cmd,label,result){setPending({cmd,label,result});window.__proposed=cmd}
 const confirmation=pending?<div data-bed-confirmation><p>{pending.label}</p><div><button onClick={()=>setPending(null)}>Annuler</button><button data-primary onClick={()=>{
  setBed({...bed,revision:1,companions:[{...plant,biomass:40}],companionLitter:{...bed.companionLitter,fresh:20},
   companionCuts:{previews:[{companionId:"thyme",matterPoints:13,nitrogenMilliPoints:520}],history:[{id:"cut-fixture",species:"thyme",companionId:"thyme",at:"2026-12-25T10:00:00Z",matterPoints:20,nitrogenMilliPoints:800,disposition:pending.cmd.residueDisposition}]}});
  setPending(null)
 }}>Confirmer</button></div></div>:null;
 return <main data-player-mode style={{maxWidth:650,margin:"auto",background:"#fff4d8",minHeight:"100dvh"}}>
  <header style={{background:"#103b32",color:"#fff4d8",padding:16,fontSize:23,fontWeight:800}}>Plantes compagnes</header>
  <KqBedCompanions bed={bed} zoneId="bac" options={{prices:{thyme:300,"white-clover":250},potCents:300}} cash={5000} disabled={!!pending} choose={choose} confirmation={confirmation} pendingId={pending?.cmd.companionId}/>
 </main>;
}
createRoot(document.getElementById("root")).render(<App/>);
`;
const server=await createServer({root,configFile:false,envDir:false,publicDir:resolve(root,"public"),cacheDir:resolve(output,"vite-cache"),resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},css:{postcss:{plugins:[]}},plugins:[{name:"companion-cuts",enforce:"pre",resolveId(id){if(id==="entry")return "\0entry"},async load(id){if(id==="\0entry")return(await transformWithOxc(entry,"entry.tsx",{lang:"tsx",jsx:{runtime:"automatic"}})).code},configureServer(vite){vite.middlewares.use((req,res,next)=>{if(req.url?.split("?")[0]!=="/")return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;background:#103b32;font:16px system-ui;color:#17352b}button,select{font-family:inherit}</style><div id="root"></div><script type="module" src="/@id/__x00__entry"></script>')})}}],server:{host:"127.0.0.1",port:3680,strictPort:true,hmr:false,watch:null}});
const origin="http://127.0.0.1:3680";await mkdir(output,{recursive:true});await server.listen();const browser=await puppeteer.launch({executablePath:process.env.ARENA_CHROME,headless:true,args:["--no-sandbox"]});
try{
 const page=await browser.newPage();page.setDefaultTimeout(60000);const errors=[],blocked=[],results=[];
 page.on("pageerror",e=>errors.push(String(e)));await page.setRequestInterception(true);
 page.on("request",r=>{if(r.url().startsWith(origin+"/")&&!r.url().includes("/api/")||r.url().startsWith("data:"))return r.continue();blocked.push(r.url());return r.abort()});
 for(const [w,h] of [[320,640],[390,844],[844,390]]){
  await page.setViewport({width:w,height:h,isMobile:w<600,hasTouch:w<600});
  await page.goto(origin+"/",{waitUntil:"domcontentloaded",timeout:120000});
  await page.waitForSelector("[data-companion-cut-preview]");
  const text=await page.$eval("[data-companion-cut-preview]",e=>e.innerText);
  assert.match(text,/\+20/);assert.match(text,/0,8 pt organique/);assert.match(text,/Pas d’apport immédiat/);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:resolve(output,`preview-${w}.png`)});
  const button=await page.waitForFunction(()=>[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Tailler et laisser")));
  await button.asElement().click();await page.waitForSelector("[data-bed-confirmation]");
  assert.equal((await page.evaluate(()=>window.__proposed)).residueDisposition,"keep");
  assert.match(await page.$eval("[data-bed-confirmation]",e=>e.innerText),/0,8 point\(s\) de jeu à recycler/);
  await page.click("[data-bed-confirmation] [data-primary]");
  await page.waitForSelector("[data-companion-last-cut]");
  assert.match(await page.$eval("[data-companion-last-cut]",e=>e.innerText),/20 pts laissés.*0,8/);
  assert.match(await page.$eval("[data-companion-cut-preview]",e=>e.innerText),/\+13/);
  assert.match(await page.$eval("[data-companion-cut-preview]",e=>e.innerText),/0,52/);
  await page.click("[data-bed-companions] details:has([data-companion-cut-history]) > summary");
  assert.match(await page.$eval("[data-companion-cut-history]",e=>e.innerText),/20 pts de matière/);
  await page.$eval("[data-companion-cut-history]",e=>e.scrollIntoView());
  await page.screenshot({path:resolve(output,`history-${w}.png`)});
  results.push({viewport:[w,h],preview:true,confirmation:true,history:true});
 }
 await page.setViewport({width:390,height:844});await page.goto(origin+"/?legacy",{waitUntil:"domcontentloaded"});
 await page.waitForSelector("[data-companion-cut-preview]");assert.match(await page.$eval("[data-companion-cut-preview]",e=>e.innerText),/N non mesuré/);
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
 await writeFile(resolve(output,"report.json"),JSON.stringify({results,legacyUnknown:true,errors,blocked},null,2));
 console.log("Three visual formats and unmeasured legacy reading passed.");
}finally{await browser.close();await server.close()}
