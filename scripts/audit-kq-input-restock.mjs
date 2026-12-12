/** Real care components with an isolated, deterministic browser transport. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer, transformWithOxc } from "vite";
import puppeteer from "puppeteer-core";
import { Launcher } from "chrome-launcher";
const root=process.cwd(), output=resolve(root,"output/input-restock"), origin="http://127.0.0.1:3682";
await mkdir(output,{recursive:true});
const src=`
import React from "react";
import {createRoot} from "react-dom/client";
import {KqCareShop} from "@/components/placard/KqCareShop";
import {WarehouseStockRegister} from "@/components/placard/KqWarehouseSupplies";
import {createKqTutorialApi,KqTutorialApiProvider} from "@/components/placard/KqTutorialApiContext";
import {startKqGame} from "@/lib/kanab-quest-game";
import {KQ_WAREHOUSE_PREPARATION_CATALOG,getKqWarehouseInputPack} from "@/lib/kanab-quest-warehouse-preparations";
import {hasKqCareDelivery} from "@/lib/kq-care-delivery";
import "@/components/placard/kq-estran.css";
const state={...startKqGame(1,{careInvestigations:true,varietyCode:"HH2026-002"}),incidentVersion:1,warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2,zones:[{id:"bac",name:"Bac Est",active:true,width:1,height:1}]}};
const feed="CARE-ORGANIC-FEED", perlite="CARE-PERLITE", seaweed="CARE-SEAWEED", iron="CARE-IRON";
const deliveryAt="2030-01-02T13:00:00Z";
let cashCents=location.search.includes("lowFunds")?100:5000;
const items=[feed,perlite,seaweed,iron].map(code=>({...KQ_WAREHOUSE_PREPARATION_CATALOG[code],code,availableQuantity:0,reservedQuantity:0,...getKqWarehouseInputPack(code)}));
items[0].packPriceCents=725; // An explicit server quote different from the catalogue.
const posts=[], paid=new Set();
let careCalls=0, miss=location.search.includes("lostResponse");
async function request(url, init) {
  if(url!=="/api/arena/placard/warehouse/preparations") throw Error("Unexpected route "+url);
  if(init?.method==="POST"){
    const q=JSON.parse(init.body);
    posts.push(q);
    const item=items.find(i=>i.code===q.code);
    if(q.action!=="purchasePack" || q.expectedCents!==item.packPriceCents*q.quantity || q.runId) throw Error("Bad pack order");
    if(!paid.has(q.requestKey)){
      paid.add(q.requestKey);
      cashCents-=q.expectedCents;
      if(hasKqCareDelivery(item.code)) item.deliveryAt=deliveryAt;
      else item.availableQuantity+=item.chargesPerPack*q.quantity;
    }
    await new Promise(resolve=>setTimeout(resolve,130));
    if(miss){miss=false; return Response.json({error:"Réponse simulée perdue"},{status:503});}
  }
  return Response.json({cashCents,items,runs:[],coverage:[],programs:[],cleaning:{vacuum:{},mop:{}}});
}
window.stats=()=>({cashCents,posts,paid:paid.size,careCalls});
const wallet={cashCents,inventory:{},prices:{[iron]:1390},areaM2:1};
const api=createKqTutorialApi(request);
const requestCare=async()=>{careCalls++;throw Error("Aucun achat Care ni soin ne doit partir");};
createRoot(document.querySelector("#root")).render(<KqTutorialApiProvider api={api}><main data-kq-skin="estran">{location.search.includes("warehouse")?<WarehouseStockRegister/>:<KqCareShop request={requestCare} state={state} runId="fixture" blindDiagnosis reserveState={{snapshot:wallet,loading:false,error:"",refresh:async()=>{}}} onApply={async()=>{careCalls++;}} onChooseSector={()=>{}}/>}</main></KqTutorialApiProvider>);
`;
const server=await createServer({root,configFile:false,cacheDir:resolve(output,"cache"),optimizeDeps:{exclude:["next/image","next/link"]},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{host:"127.0.0.1",port:3682,strictPort:true},plugins:[{
 name:"input-restock-fixture",enforce:"pre",
 configureServer(s){s.middlewares.use((req,res,next)=>{
  if(!req.url?.startsWith("/?")&&req.url!=="/")return next();
  res.setHeader("Content-Type","text/html");
  res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#183c32;color:#18392e;font:16px system-ui;margin:0}main{max-width:760px;margin:auto;background:#fff3d6;padding:12px}</style><div id="root"></div><script type="module" src="/fixture-input-restock.jsx"></script>');
 });},
 resolveId(id){if(id==="next/image")return "\0fixture-image";if(id==="next/link")return "\0fixture-link";if(id==="/fixture-input-restock.jsx")return resolve(root,"fixture-input-restock.jsx");},
 async load(id){if(id==="\0fixture-link")return 'import{createElement}from"react";export default p=>createElement("a",p);';if(id==="\0fixture-image")return 'import{createElement}from"react";export default p=>createElement("img",p);';if(id.endsWith("fixture-input-restock.jsx"))return(await transformWithOxc(src,id,{jsx:{runtime:"automatic"}})).code;}
}]});
let browser;
try {
  await server.listen();
  browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox"]});
  const report=[];
  for(const [w,h] of [[320,740],[390,844],[667,375],[844,390],[1440,900]]) {
    const p=await browser.newPage(), errors=[];
    p.on("pageerror",error=>errors.push(error.message));
    const touch=w<1000;
    await p.setViewport({width:w,height:h,isMobile:touch,hasTouch:touch});
    const tap=async(sel)=>{
      const el=await p.waitForSelector(sel,{visible:true,timeout:6000});
      if(touch) await el.tap();
      else {await el.focus();await p.keyboard.press("Enter");}
    };
    const stats=()=>p.evaluate(()=>window.stats());
    const feed="CARE-ORGANIC-FEED",seaweed="CARE-SEAWEED",perlite="CARE-PERLITE",iron="CARE-IRON";
    const buy=code=>`[data-warehouse-buy-pack="${code}"]`;
    const open=code=>`[data-care-restock="${code}"]`;
    const panel=code=>`[data-care-restock-panel="${code}"]`;
    const fit=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
    const close=(code)=>tap(open(code));
    await p.goto(origin+"/?lostResponse");
    for(const code of [feed,seaweed,perlite]) await p.waitForSelector(open(code),{visible:true});
    assert.match(await p.$eval(`[data-care-order="${iron}"]`,el=>el.textContent),/48 h de jeu/);
    await tap(open(seaweed));
    assert.match(await p.$eval(panel(seaweed),el=>el.textContent),/culture déjà semée/);
    await p.waitForSelector(buy(seaweed));
    await close(seaweed);
    await p.waitForFunction(sel=>document.activeElement?.matches(sel),{},open(seaweed));
    assert.equal((await stats()).posts.length,0);
    await tap(open(feed));
    await p.waitForSelector(buy(feed));
    assert.match(await p.$eval(buy(feed),el=>el.textContent),/7,25/);
    assert(await fit());
    await p.screenshot({path:resolve(output,`culture-${w}.png`)});
    await tap(buy(feed));
    await p.waitForFunction(()=>document.body.textContent.includes("Réponse simulée perdue"));
    assert(!await p.$eval(buy(feed),el=>!el.disabled));
    await tap(`${panel(feed)} ::-p-xpath(.//button[normalize-space(.)="Vérifier le même achat"])`);
    await p.waitForFunction(()=>document.querySelector("[data-care-restock-panel] [role=status]")?.textContent.includes("ajoutées au stock"));
    const tried=await stats();
    assert.equal(tried.posts.length,2);
    assert.equal(tried.posts[0].requestKey,tried.posts[1].requestKey);
    assert.equal(tried.paid,1);
    assert.equal(tried.cashCents,4275);
    assert.equal(tried.careCalls,0);
    assert.equal(await p.$eval(`[data-care-product="${feed}"] [data-care-stock]`,el=>el.dataset.careStock),"0");
    await close(feed);
    await tap(open(perlite));
    await p.waitForSelector(buy(perlite));
    await p.$eval(`${panel(perlite)} input`, el => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,"2");
      el.dispatchEvent(new Event("input",{bubbles:true}));
    });
    await p.waitForFunction(sel=>document.querySelector(sel)?.textContent.includes("13,80"),{},buy(perlite));
    await tap(buy(perlite));
    await p.waitForFunction(()=>window.stats().paid===2);
    await p.waitForFunction(sel=>!!document.querySelector(sel)?.querySelector("[role=status]"),{},panel(perlite));
    assert.equal((await stats()).posts.at(-1).quantity,2);
    await close(perlite);
    await tap(open(seaweed));
    await tap(buy(seaweed));
    await p.waitForFunction(sel=>!!document.querySelector(sel)?.querySelector("[role=status]"),{},panel(seaweed));
    assert.equal((await stats()).paid,3);
    assert.equal((await stats()).careCalls,0);
    await close(seaweed);
    await p.goto(origin+"/?warehouse");
    await p.waitForFunction(()=>!document.querySelector("[data-warehouse-input-catalog]")?.disabled);
    await tap("[data-warehouse-input-catalog]");
    await p.waitForSelector(buy(iron));
    assert.match(await p.$eval(buy(iron),el=>el.textContent),/48 h de jeu/);
    await tap(buy(iron));
    await p.waitForFunction(()=>document.body.textContent.includes("En livraison"));
    assert.equal((await stats()).paid,1);
    assert.equal(await p.$eval(`[data-warehouse-supply="${iron}"] [data-supply-stock]`,el=>el.dataset.supplyStock),"0");
    assert(await fit());
    await p.screenshot({path:resolve(output,`entrepot-${w}.png`)});
    await p.goto(origin+"/?warehouse&lowFunds");
    await tap("[data-warehouse-input-catalog]");
    await p.waitForSelector(buy(feed));
    assert(await p.$eval(buy(feed),el=>el.disabled));
    assert.equal((await stats()).posts.length,0);
    assert.deepEqual(errors,[]);
    report.push({width:w,height:h,input:touch?"tactile émulé":"clavier",culture:"3 intrants, devis serveur, annulation et reprise du même achat, aucun soin",reserve:"commande à 48 h et stock non crédité, trésorerie insuffisante bloquée"});
    await p.close();
  }
  await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
} finally {
  await browser?.close();
  await server.close();
}
