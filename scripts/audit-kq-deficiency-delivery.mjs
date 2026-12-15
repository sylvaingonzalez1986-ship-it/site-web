/** Real care components with an isolated, deterministic browser transport. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer, transformWithOxc } from "vite";
import puppeteer from "puppeteer-core";
import { Launcher } from "chrome-launcher";
const root=process.cwd(), output=resolve(root,"output/deficiency-delivery"), origin="http://127.0.0.1:3672";
await mkdir(output,{recursive:true});
const src=`
import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {KqCareShop} from "@/components/placard/KqCareShop";
import {KqIncidentTreatment} from "@/components/placard/KqIncidentTreatment";
import {startKqGame} from "@/lib/kanab-quest-game";
import "@/components/placard/kq-estran.css";
const code=new URLSearchParams(location.search).get("code")||"CARE-TERRALBA-EPSOM", price=code==="CARE-ORGANIC-FEED"?590:320, units=code==="CARE-ORGANIC-FEED"?100:10, sector={zoneId:"bac",x:0,y:0};
const state={...startKqGame(1,{careInvestigations:true,varietyCode:"HH2026-002"}),incidentVersion:1,warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2,zones:[{id:"bac",name:"Bac Est",active:true,width:1,height:1}]}};
const orders=JSON.parse(localStorage.orders||"[]");
const arrived=localStorage.arrived==="yes";
const deliveryAt="2030-01-02T13:00:00Z";
const makeWallet=()=>({cashCents:5000-orders.length*price,inventory:{[code]:orders.length&&localStorage.arrived==="yes"?units:0},prices:{[code]:price, "CARE-IRON":395},deliveries:orders.length&&localStorage.arrived!=="yes"?{[code]:deliveryAt}:{},areaM2:1});
let transmissions=0;
function transmit(key,quote) {
  if(quote!==price) throw Error("devis changé");
  if(!orders.includes(key)){orders.push(key);localStorage.orders=JSON.stringify(orders);}
  transmissions+=1;
}
function App(){
 const [snapshot,setSnapshot]=useState(makeWallet);
 const refresh=async()=>setSnapshot(makeWallet());
 const order=async (chosen,key,quote)=>{if(chosen!==code)throw Error("Mauvais article"); const replayed=orders.includes(key);transmit(key,quote);if(!replayed)throw Error("Réponse simulée perdue");await refresh();};
 const request=async (_url,init)=>{
   if(init?.method!=="POST")throw Error("seul le POST du test est permis");
   const q=JSON.parse(init.body);
   if(q.runId!==undefined)throw Error("achat de lot ne doit pas transmettre le runId");
   const replayed=orders.includes(q.requestKey);
   transmit(q.requestKey,q.expectedPriceCents);
   if(!replayed)throw Error("Réponse simulée perdue");
   return Response.json({cashCents:makeWallet().cashCents,totalPriceCents:price,inventory:[{productCode:code,quantity:0,deliveryAt}],replayed});
 };
 window.stats=()=>({orders:orders.length,transmissions,cash:makeWallet().cashCents,arrived});
 const props={state,sector,target:"Bac Est",reserve:snapshot,loading:false,reserveError:"",disabled:false,onLoad:refresh,onApply:async()=>{},onOrder:order};
 return <main data-kq-skin="estran">{location.search.includes("incident")?<KqIncidentTreatment {...props}/>:<KqCareShop request={request} state={state} runId="fixture" blindDiagnosis reserveState={{snapshot,loading:false,error:"",refresh}} onApply={async()=>{}} onChooseSector={()=>{}}/>}</main>;
}
createRoot(document.querySelector("#root")).render(<App/>);
`;
const server=await createServer({root,configFile:false,cacheDir:resolve(output,"cache"),optimizeDeps:{exclude:["next/image"]},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{host:"127.0.0.1",port:3672,strictPort:true},plugins:[{
 name:"deficiency-delivery-fixture",enforce:"pre",
 configureServer(s){s.middlewares.use((req,res,next)=>{
  if(!req.url?.startsWith("/?")&&req.url!=="/")return next();
  res.setHeader("Content-Type","text/html");
  res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#183c32;color:#18392e;font:16px system-ui;margin:0}main{max-width:760px;margin:auto;background:#fff3d6;padding:12px}</style><div id="root"></div><script type="module" src="/fixture-deficiency.jsx"></script>');
 });},
 resolveId(id){if(id==="next/image")return "\0fixture-image";if(id==="/fixture-deficiency.jsx")return resolve(root,"fixture-deficiency.jsx");},
 async load(id){if(id==="\0fixture-image")return 'import{createElement}from"react";export default p=>createElement("img",p);';if(id.endsWith("fixture-deficiency.jsx"))return(await transformWithOxc(src,id,{jsx:{runtime:"automatic"}})).code;}
}]});
let browser;
try{
 await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox"]});
 const report=[];
 for(const [w,h] of [[320,720],[390,844],[667,375],[844,390],[1280,900]])for(const surface of ["shop","incident"]){
   const ctx=await browser.createBrowserContext(), p=await ctx.newPage(), errors=[];
   p.on("pageerror",error=>errors.push(error.message)); await p.setViewport({width:w,height:h,isMobile:w<1000,hasTouch:w<1000});
   const incident=surface==="incident", code=incident && w!==390?"CARE-ORGANIC-FEED":"CARE-TERRALBA-EPSOM", price=code==="CARE-ORGANIC-FEED"?590:320;
   const product=incident?"[data-incident-treatment]":`[data-care-product="${code}"]`;
   const button=`[data-${incident?"incident-order":"care-order"}="${code}"]`;
   const confirmation=`[data-${incident?"incident-order":"care-order"}-confirm="${code}"]`;
   const quote=incident?"[data-incident-order-quote]":`[data-care-order-quote="${code}"]`;
   const tap=async sel=>{const el=await p.waitForSelector(sel,{visible:true}); if(w<1000) await el.tap(); else {await el.focus();await p.keyboard.press("Enter");}};
   await p.goto(origin+"/?"+(incident?"incident&":"")+"code="+code);
   if(incident){
     await tap('[data-incident-category="input"]');
     const rows=await p.$$eval('[data-incident-stock-row]',els=>els.map(el=>el.dataset.incidentStockRow));
     assert.equal(rows.length,10);
     for(const soil of ["CARE-PERLITE","CARE-TERRALBA-LC1","CARE-VERMICOMPOST"])assert(!rows.includes(soil));
     assert.equal(new Set(rows).size,10);
     assert.match(await p.$eval(button,n=>n.textContent),/Commander/);
     assert.match(await p.$eval('[data-incident-stock-row="CARE-SEAWEED"]',n=>n.textContent),/tarif à vérifier/);
   }
   if(!incident)assert.equal(await p.$('[data-care-product="CARE-PERLITE"]'),null);
   await tap(button);
   assert.match(await p.$eval(quote,n=>n.textContent),/48 h de jeu/);
   assert.match(await p.$eval(quote,n=>n.textContent),price===320?/10 charges/:/100 charges/);
   assert.match(await p.$eval(quote,n=>n.textContent),price===320?/3,20/:/5,90/);
   await tap(`${product} ::-p-xpath(.//button[normalize-space(.)="Annuler"])`);
   assert.equal((await p.evaluate(()=>window.stats())).orders,0);
   await tap(button);
   await tap(confirmation);
   await p.waitForFunction(()=>document.body.textContent.includes("Réponse simulée perdue"));
   await tap(confirmation);
   await p.waitForFunction(sel=>document.querySelector(sel)?.textContent.includes("En livraison"),{},product);
   const count=await p.evaluate(()=>window.stats());
   assert.equal(count.orders,1);
   assert.equal(count.transmissions,2);
   assert.equal(count.cash,5000-price);
   const pending=await p.$(button);
   assert(!pending);
   await p.$eval(product,n=>n.scrollIntoView({block:"start"}));
   await p.screenshot({path:resolve(output,`${surface}-${w}-livraison.png`)});
   await p.reload();
   if(incident)await tap('[data-incident-category="input"]');
   await p.waitForFunction(sel=>document.querySelector(sel)?.textContent.includes("En livraison"),{},product);
   const hasUsable=()=>p.$(incident?`[data-incident-product="${code}"]`:`${product}[data-stocked="true"]`);
   assert.equal(await hasUsable(),null);
   await p.evaluate(()=>{localStorage.arrived="yes";});
   await p.reload();
   if(incident)await tap('[data-incident-category="input"]');
   await p.waitForFunction(async ({sel,incident,code})=>incident?!!document.querySelector(`[data-incident-product="${code}"]`):!!document.querySelector(`${sel}[data-stocked="true"]`),{},{sel:product,incident,code});
   if(!incident){
     const label=await p.$eval(button,n=>n.textContent);
     assert.match(label,/Réapprovisionner/);
     await tap(button);
     assert.match(await p.$eval(quote,n=>n.textContent),/48 h de jeu/);
     await tap(`${product} ::-p-xpath(.//button[normalize-space(.)="Annuler"])`);
     assert.equal((await p.evaluate(()=>window.stats())).orders,1);
   }
   assert.deepEqual(errors,[]);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   report.push({surface,w,h,oneOrder:true,retrySameKey:true,deliveryAfterReload:true,availableAfterArrival:true});
   await ctx.close();
 }
 await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
 console.log(report);
}finally{await browser?.close();await server.close();}
