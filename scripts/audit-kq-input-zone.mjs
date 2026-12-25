// Local, isolated browser audit of the actual in-bed care panel.
// No live account, stock, or requests. Uses Chromium with a mobile viewport.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer, transformWithOxc } from "vite";
import puppeteer from "puppeteer-core";
const root=process.cwd(), output=resolve(process.env.KQ_INPUT_ZONE_OUT??"output/input-zone");
const entry=`import React from "react";
import {createRoot} from "react-dom/client";
import {KqZoneIncidentCare} from "/src/components/placard/KqZoneIncidentCare";
import {createKqTutorialApi,KqTutorialApiProvider} from "/src/components/placard/KqTutorialApiContext";
import {startKqGame} from "/src/lib/kanab-quest-game";
import {createKqWarehouseStarter,getKqWarehouseQuote,getKqWarehouseRunSnapshot} from "/src/lib/kanab-quest-warehouse";
import {createKqIncidentState} from "/src/lib/kanab-quest-incidents";
import {publicKqIncidentRun} from "/src/lib/kanab-quest-incident-run";
import {applyKqCareProduct,canApplyKqCareProduct,KQ_CARE_PRODUCTS} from "/src/lib/kanab-quest-care";
import {getKqCareSectors} from "/src/lib/kanab-quest-care-spatial";
import {kqQueueRunCare} from "/src/lib/kanab-quest-incident-treatment";
const query=new URLSearchParams(location.search),area=Number(query.get("area")||5),code="CARE-TERRALBA-EPSOM";
const base=createKqWarehouseStarter(),plan=getKqWarehouseQuote({...base,zones:[{...base.zones[0],width:area===1?1:5,height:area===1?1:area/5}]}).nextState;
let state={...startKqGame(442,{warehouse:getKqWarehouseRunSnapshot(plan,0,"starter"),careInvestigations:true}),incidentVersion:1,incidentSimulation:createKqIncidentState(9)};
let stock=Number(query.get("stock")||10),posts=[],receipts=new Map(),lost=false;
const runId="fixture-run",zoneId="starter",catalog=KQ_CARE_PRODUCTS;
const stockRows=()=>[{productCode:code,quantity:stock,zoneQuantities:{starter:stock}},{productCode:"CARE-COMPOST-TEA",quantity:20}];
const result=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json"}});
window.snapshot=()=>({stock,posts,applications:state.care.applications.length});
const request=async(url,init)=>{
 if(!String(url).startsWith("/api/arena/placard/"))throw Error("unexpected request "+url);
 if(init?.method==="POST"){
  const input=JSON.parse(init.body);posts.push(input);
  if(receipts.has(input.requestKey))return result({...receipts.get(input.requestKey),replayed:true});
  if(input.productCode!==code)return result({error:"fixture product invalid"},409);
  const target=input.target, cells=input.expectedInputCoverage?getKqCareSectors(state).filter(c=>c.zoneId===target.zoneId):[target];
  if(cells.length>stock||cells.some(cell=>!canApplyKqCareProduct(state,code,cell).allowed))return result({error:"Stock ou case indisponible"},409);
  for(const [i,cell] of cells.entries()){
   const simulation=kqQueueRunCare(state,code,i===0?input.requestKey:crypto.randomUUID(),cell);
   state={...applyKqCareProduct(state,code,cell),incidentSimulation:simulation};
  }
  stock-=cells.length;
  const receipt={state:publicKqIncidentRun(state),updatedAt:new Date().toISOString(),cashCents:10000,chargedCents:0,inventory:stockRows(),replayed:false,...(input.expectedInputCoverage?{inputCoverage:cells.length}:{})};
  receipts.set(input.requestKey,receipt);
  if(query.has("lost")&&!lost){lost=true;throw Error("Réponse interrompue")}
  return result(receipt);
 }
 if(String(url).includes("/runs?"))return result({activeRun:{runId,zoneId,state:publicKqIncidentRun(state),updatedAt:"2026-12-25T10:00:00Z"},activeRuns:[]});
 if(String(url).includes("/care?"))return result({inventory:stockRows(),catalog,cashCents:10000});
 throw Error("unexpected read "+url);
};
const api=createKqTutorialApi(request);
createRoot(document.getElementById("root")).render(<KqTutorialApiProvider api={api}><main data-player-mode style={{background:"#fff4d8",padding:12,maxWidth:650,margin:"auto",minHeight:"100dvh"}}><KqZoneIncidentCare runId={runId} zoneId={zoneId} label="Zone 01" inBed onOpenPbi={()=>{}}/></main></KqTutorialApiProvider>);
`;
const modules={"next/image":'import React from "react";export default function Image({src,alt,width,height,priority,unoptimized,...props}){return <img src={src} alt={alt} width={width} height={height} {...props}/>}',entry};
const server=await createServer({root,configFile:false,envDir:false,publicDir:resolve(root,"public"),cacheDir:resolve(output,"vite-cache"),resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},css:{postcss:{plugins:[]}},plugins:[{name:"input-zone",enforce:"pre",resolveId(id){if(id in modules)return "\0"+id},async load(id){if(id.startsWith("\0")&&modules[id.slice(1)])return(await transformWithOxc(modules[id.slice(1)],id+".tsx",{lang:"tsx",jsx:{runtime:"automatic"}})).code},configureServer(vite){vite.middlewares.use((req,res,next)=>{if(req.url?.split("?")[0]!=="/")return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@font-face{font-family:Body;src:url(/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2)}*{box-sizing:border-box}body{margin:0;background:#174c3b;font:16px Body,system-ui;color:#17352b;--font-body:Body;--font-sans:Body;--care-ink:#17352b}button,select{font-family:inherit}</style><div id="root"></div><script type="module" src="/@id/__x00__entry"></script>')})}}],server:{host:"127.0.0.1",port:3679,strictPort:true,hmr:false,watch:null}});
const origin="http://127.0.0.1:3679";await mkdir(output,{recursive:true});
await server.listen();const browser=await puppeteer.launch({executablePath:process.env.ARENA_CHROME,headless:true,args:["--no-sandbox"]});
const results=[];
try{
 const page=await browser.newPage();page.setDefaultTimeout(90000);
 const errors=[],blocked=[];page.on("pageerror",e=>errors.push(String(e)));
 await page.setRequestInterception(true);page.on("request",r=>{if(r.url().startsWith(origin+"/")&&!r.url().includes("/api/")||r.url().startsWith("data:"))return r.continue();blocked.push(r.url());return r.abort()});
 const row='[data-incident-stock-row="CARE-TERRALBA-EPSOM"]',whole=row+" [data-reserve-whole]",confirm="[data-incident-treatment-confirm]";
 async function visit(w,h,q){
  await page.setViewport({width:w,height:h,isMobile:w<600,hasTouch:w<600});
  await page.goto(origin+"/?"+q,{waitUntil:"domcontentloaded",timeout:120000});
  await page.waitForSelector('[data-care-stock-only] [data-incident-category="input"]');
  await page.click('[data-care-stock-only] [data-incident-category="input"]');
  await page.waitForSelector(row);
 }
 for(const [w,h] of [[320,640],[390,844],[844,390]]){
  await visit(w,h,"area=5&stock=10");await page.waitForSelector(whole+":enabled");
  assert(await page.$eval(whole,e=>e.getBoundingClientRect().height>=44));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.$eval(row,e=>e.scrollIntoView());await page.screenshot({path:resolve(output,"stock-"+w+".png")});
  await page.click(whole);await page.waitForSelector(confirm+":enabled");
  const text=await page.$eval("[data-incident-treatment-quote]",e=>e.closest("div").parentElement.parentElement.textContent);
  assert.match(text,/Toute la zone · 5 m²/);assert.match(text,/5 charges · 0 €/);
  assert.deepEqual(await page.evaluate(()=>window.snapshot()),{stock:10,posts:[],applications:0});
  await page.$eval(confirm,e=>e.scrollIntoView());await page.screenshot({path:resolve(output,"quote-"+w+".png")});
  await page.$eval(confirm,e=>{e.click();e.click()});
  await page.waitForFunction(()=>window.snapshot().stock===5);
  await page.waitForSelector("[data-incident-treatment-receipt]");
  const snap=await page.evaluate(()=>window.snapshot());
  assert.equal(snap.posts.length,1);assert.equal(snap.posts[0].expectedInputCoverage,5);assert.equal(snap.applications,5);
  assert.match(await page.$eval("[data-incident-treatment-receipt]",e=>e.textContent),/5 m² · 5 charges utilisées/);
  results.push({viewport:[w,h],whole:5,requests:1,charges:5});
 }
 await visit(390,844,"area=5&stock=4");assert(await page.$eval(whole,e=>e.disabled));assert.match(await page.$eval(row,e=>e.textContent),/Stock insuffisant/);
 const option=await page.$eval(row+" select",e=>e.options[1].value);await page.select(row+" select",option);await page.click(row+" [data-reserve-use]");await page.waitForSelector(confirm+":enabled");await page.click(confirm);
 await page.waitForFunction(()=>window.snapshot().stock===3);assert.equal((await page.evaluate(()=>window.snapshot())).posts[0].expectedInputCoverage,undefined);
 await visit(390,844,"area=5&stock=10&lost=1");await page.click(whole);await page.click(confirm);
 await page.waitForSelector("[data-incident-treatment-error]");assert.equal((await page.evaluate(()=>window.snapshot())).stock,5);
 await page.click(confirm);await page.waitForSelector("[data-incident-treatment-receipt]");const replay=await page.evaluate(()=>window.snapshot());assert.equal(replay.stock,5);assert.equal(replay.posts[0].requestKey,replay.posts[1].requestKey);assert.equal(replay.applications,5);
 await visit(390,844,"area=1&stock=10");assert.equal(await page.$(whole),null);assert(await page.$(row+" [data-reserve-use]:enabled"));
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
 await writeFile(resolve(output,"report.json"),JSON.stringify({results,insufficientStock:true,singleCell:true,replay:true,oneCell:true,errors,blocked},null,2));
 console.log("Whole-zone mobile selection, insufficient stock, single cell, double tap and retry passed.");
}finally{await browser.close();await server.close()}
