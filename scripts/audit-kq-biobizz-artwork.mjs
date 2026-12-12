/** Real intrant shelf, fixture data only; all requests stay local. */
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer,transformWithOxc} from "vite";
import puppeteer from "puppeteer-core";
import {Launcher} from "chrome-launcher";

const root=process.cwd(), output=resolve(root,"output/biobizz-artwork");
await mkdir(output,{recursive:true});
const src=`
import React from "react";
import {createRoot} from "react-dom/client";
import {KqIncidentTreatment} from "@/components/placard/KqIncidentTreatment";
import {KqCareShop} from "@/components/placard/KqCareShop";
import {KqWarehouseInputCatalog} from "@/components/placard/KqWarehouseInputCatalog";
import {KQ_WAREHOUSE_PREPARATION_CATALOG,getKqWarehouseInputPack} from "@/lib/kanab-quest-warehouse-preparations";
import {startKqGame} from "@/lib/kanab-quest-game";
import "@/components/placard/kq-estran.css";
const state={...startKqGame(1,{varietyCode:"HH2026-002"}),incidentVersion:1,warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2,zones:[{id:"bac",name:"Bac Est",active:true,width:1,height:1}]}};
const snapshot={cashCents:10000,inventory:{"CARE-ORGANIC-FEED":0,"CARE-SEAWEED":0},prices:{},areaM2:1};
const no=async()=>{};
const items=Object.entries(KQ_WAREHOUSE_PREPARATION_CATALOG).flatMap(([code,item])=>{
 const pack=getKqWarehouseInputPack(code);
 return item.kind==="consumable"&&pack?[{...item,code,packPriceCents:pack.packPriceCents,chargesPerPack:pack.chargesPerPack,availableQuantity:0,reservedQuantity:0}]:[];
});
const register={state:{items,cashCents:10000},act:()=>{throw Error("Aucun achat dans cet essai")}};
createRoot(document.querySelector("#root")).render(<main data-kq-skin="estran"><h1>Culture · Intrants</h1><p>Essai sur données fictives</p><KqCareShop request={async()=>{throw Error("Pas de réseau")} } runId="fixture" state={state} blindDiagnosis onApply={no} onChooseSector={()=>{}} reserveState={{snapshot,loading:false,error:"",refresh:no}}/><KqIncidentTreatment state={state} sector={{zoneId:"bac",x:0,y:0}} target="Bac Est" reserve={{...snapshot,inventory:{"CARE-ORGANIC-FEED":1,"CARE-SEAWEED":1}}} loading={false} reserveError="" disabled={false} onLoad={()=>{}} onApply={async()=>{throw Error("Intervention non exécutée dans cet essai")}}/><KqWarehouseInputCatalog register={register}/></main>);
`;
const server=await createServer({root,configFile:false,cacheDir:resolve(output,"cache"),optimizeDeps:{exclude:["next/image"]},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{host:"127.0.0.1",port:3679,strictPort:true},plugins:[{
 enforce:"pre",name:"biobizz-care-fixture",configureServer(s){s.middlewares.use((req,res,next)=>{
  if(req.url!=="/")return next();res.setHeader("Content-Type","text/html");
  res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;background:#163b34;color:#18392e;font:16px system-ui}main{max-width:760px;margin:auto;background:#fff3d6;padding:12px}main h1{margin:.4rem 0}main p{margin:.35rem 0}</style><div id="root"></div><script type="module" src="/biobizz-fixture.jsx"></script>');
 });},
 resolveId(id){if(id==="next/image")return "\0biobizz-img";if(id==="/biobizz-fixture.jsx")return resolve(root,"biobizz-fixture.jsx");},
 async load(id){if(id==="\0biobizz-img")return 'import{createElement}from"react";export default p=>createElement("img",p);';if(id.endsWith("biobizz-fixture.jsx"))return(await transformWithOxc(src,id,{jsx:{runtime:"automatic"}})).code;}
}]});
let browser;
try{
 await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox"]});
 const report=[];
 for(const [w,h] of [[320,760],[390,844],[844,390]]){
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.setViewport({width:w,height:h,isMobile:true,hasTouch:true});
  await page.goto("http://127.0.0.1:3679/");
  const products=[["CARE-ORGANIC-FEED","bio-grow","Bio·Grow"],["CARE-SEAWEED","alg-a-mic","Alg·A·Mic"]];
  for(const [code,slug,label] of products){
   const el=await page.waitForSelector(`[data-care-product="${code}"]`,{visible:true});
   const thumb=await el.$eval("img",async n=>{await n.decode();return {src:n.getAttribute("src"),alt:n.alt,size:n.naturalWidth}});
   assert.equal(thumb.src,`/placard/inputs-v1/biobizz-${slug}-500-v1.webp`);
   assert.match(thumb.alt,/500 mL/);assert.equal(thumb.size,320);
   const detail=await el.evaluate(n=>({text:n.innerText,over:n.scrollWidth>n.clientWidth+1}));
   assert(detail.text.includes(label)&&detail.text.includes("500 mL")&&!detail.over);
  }
  const seen=new Set();
  for(const name of ["input","pbi"]){
   await (await page.waitForSelector(`[data-care-rayon="${name}"]`,{visible:true})).tap();
   await page.waitForSelector(`[data-care-view="${name}"] [data-care-product]`);
   const children=await page.$$eval("[data-care-view] [data-care-product]",async items=>await Promise.all(items.map(async n=>{
    const im=n.querySelector("img");
    if(im)await im.decode();
    return {code:n.getAttribute("data-care-product"),src:im?.getAttribute("src"),alt:im?.alt,overflow:n.scrollWidth>n.clientWidth+1};
   })));
   for(const row of children){
    assert(row.src&&row.alt&&!row.overflow,JSON.stringify(row));seen.add(row.code);
   }
  }
  assert.equal(seen.size,20);
  const warehouse=await page.$$eval("[data-warehouse-supply]",async cards=>await Promise.all(cards.map(async n=>{
   const im=n.querySelector("img");if(im)await im.decode();
   return {src:im?.getAttribute("src"),named:!!n.querySelector("h4")?.textContent?.trim(),overflow:n.scrollWidth>n.clientWidth+1};
  })));
  assert.equal(warehouse.length,24);
  for(const row of warehouse)assert(row.src&&row.named&&!row.overflow,JSON.stringify(row));
  await (await page.waitForSelector('[data-care-rayon="input"]',{visible:true})).tap();
  assert.deepEqual(errors,[]);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.screenshot({path:resolve(output,`intrants-${w}.png`),fullPage:true});
  const category='[data-incident-category="input"]';
  for(const [code,slug] of products){
   const tab=await page.waitForSelector(category,{visible:true});
   if(await tab.evaluate(n=>n.getAttribute("aria-expanded"))!=="true")await tab.tap();
   await (await page.waitForSelector(`[data-incident-product="${code}"]:enabled`,{visible:true})).tap();
   const quote=await page.waitForSelector('[data-incident-treatment] [data-incident-treatment-quote]',{visible:true});
   const thumb=await quote.evaluate(async n=>{const im=n.parentElement.parentElement.querySelector("img");await im.decode();return {size:im.width,src:im.getAttribute("src"),named:!!n.textContent.trim()}});
   assert.equal(thumb.src,`/placard/inputs-v1/biobizz-${slug}-500-v1.webp`);
   assert.equal(thumb.size,42);assert(thumb.named);
   await (await page.waitForSelector('::-p-xpath(//button[normalize-space(.)="Annuler"])',{visible:true})).tap();
  }
  assert.deepEqual(errors,[]);
  report.push({w,h,productsDecoded:seen.size,warehouseDecoded:warehouse.length,confirmation42:true,conditionnements:["Bio·Grow 500 mL","Alg·A·Mic 500 mL"],assetsDecoded:true,overflow:false});
  await page.close();
 }
 await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
