/** Real nutrition panel, synthetic data only. Zero network writes. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer, transformWithOxc } from "vite";
import puppeteer from "puppeteer-core";
const root=process.cwd(), output=resolve(root,"output/myco-reason"), port=3746, origin="http://127.0.0.1:"+port;
const entry=`
import React from "react";import {createRoot} from "react-dom/client";
import {KqBedNutritionPanel} from "/src/components/placard/KqBedNutritionPanel";
import mobile from "/src/components/placard/KqMobileLayout.module.css";
import "/src/components/placard/kq-estran.css"; import "/src/components/placard/kq-typography.css";
const q=new URLSearchParams(location.search), reason=q.get('reason')??'stage-unavailable', stock=Number(q.get('stock')??1), ready=reason==='ready';
const bed={area:1,volumeMl:250000,revision:1,cycles:1,covered:true,worms:true,springtails:true,residueUnits:2,reserve:1,careDue:false,feedReadyAt:null,mycorrhizaCanInoculate:ready,mycorrhizaReason:reason,colonies:{habitat:{active:true,water:55,airIndex:61,structure:62,pressure:'none',samples:4}}};
const living={beds:{fixture:bed},mycorrhizaAvailable:true,requiredZoneIds:['fixture'],mlPerM2:250000,compostFree:1};
const preparations={state:{cashCents:20000,items:[{code:'CARE-TERRALBA-RI1',kind:'consumable',availableQuantity:stock,reservedQuantity:0,packPriceCents:690,chargesPerPack:1}]},busy:false,uncertain:false,error:null,act:()=>{window.__purchases++}};
window.__purchases=0;window.__actions=[];
createRoot(document.getElementById('root')).render(<main data-kq-skin="estran" className={mobile.scope} style={{width:'100%',height:'100dvh',overflow:'auto',background:'#fff3d3',padding:8}}><KqBedNutritionPanel bed={bed} living={living} zoneId="fixture" cash={20000} running={true} readings={{}} links={{air:()=>{}}} openMulch={()=>{}} preparations={preparations} blocked={false} choose={(...args)=>window.__actions.push(args)} confirmation={null} reserveActions={null} savedReserve={false}/></main>);
`;
const server=await createServer({root,configFile:false,publicDir:resolve(root,"public"),cacheDir:resolve(output,"cache"),optimizeDeps:{include:["react","react-dom/client","lucide-react"],exclude:["next/image"]},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{host:"127.0.0.1",port,strictPort:true,hmr:false,watch:null},plugins:[{name:"myco-audit",enforce:"pre",resolveId(id){if(id==="next/image")return "\0image";if(id==="myco-audit-entry")return "\0entry";},async load(id){if(id==="\0image")return 'import React from "react";export default function Image({priority,fill,unoptimized,sizes,...p}){return React.createElement("img",p);}';if(id==="\0entry")return (await transformWithOxc(entry,"entry.tsx",{lang:"tsx",jsx:{runtime:"automatic"}})).code;},configureServer(s){s.middlewares.use((req,res,next)=>{if(req.url?.split("?")[0]!=="/")return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;font:1rem system-ui}</style><div id="root"></div><script type="module" src="/@id/__x00__entry"></script>');});}}]});
let browser;const report=[];
try{
 await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox","--disable-gpu"]});
 for(const [width,height] of [[320,568],[390,844],[844,390]]){
  const page=await browser.newPage();const errors=[],remote=[]; page.on("pageerror",e=>errors.push(e.message));await page.setRequestInterception(true);page.on("request",r=>{if(r.url().startsWith(origin)||r.url().startsWith("data:"))r.continue();else{remote.push(r.url());r.abort();}});await page.setViewport({width,height,isMobile:width<500,hasTouch:true});
  for(const [reason,stock,label] of [["stage-unavailable",1,"L’étape actuelle"],["already-applied",1,"déjà été utilisée"],["ready",0,"Aucune dose"],["ready",1,"Disponible dans cette culture"]]){
   await page.goto(origin+"/?reason="+reason+"&stock="+stock,{waitUntil:"domcontentloaded",timeout:90000});await page.waitForSelector('[data-nutrition-open="myco"]',{visible:true});await page.tap('[data-nutrition-open="myco"]');await page.waitForSelector("[data-bed-inoculate]",{visible:true});
   const eligible=reason==="ready"&&stock>0;
   assert.equal(await page.$eval("[data-bed-inoculate]",n=>n.disabled),!eligible);
   assert.match(await page.$eval("[data-myco-availability]",n=>n.textContent),new RegExp(label));
   assert.equal(await page.evaluate(()=>window.__actions.length),0);
   if(stock){assert.equal(await page.$eval("details",n=>n.open),false);assert.equal(await page.$("[data-warehouse-buy-pack]"),null); await page.tap("details > summary"); await page.waitForSelector("[data-warehouse-buy-pack]",{visible:true}); await page.tap("details > summary"); await page.waitForSelector("[data-warehouse-buy-pack]",{hidden:true});}
   if(eligible){await page.tap("[data-bed-inoculate]");assert.equal(await page.evaluate(()=>window.__actions[0][0].action),"bed-mycorrhiza-inoculate");}
   else assert.equal(await page.evaluate(()=>window.__actions.length),0);
   assert.equal(await page.evaluate(()=>window.__purchases),0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(reason==="stage-unavailable")await page.screenshot({path:resolve(output,width+"x"+height+"-blocked.png")});
   if(eligible)await page.screenshot({path:resolve(output,width+"x"+height+"-ready.png")});
   report.push({width,height,reason,stock,eligible});
  }
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);await page.close();console.log("PASS",width,height);
 }
}finally{await browser?.close();await server.close();await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));}
