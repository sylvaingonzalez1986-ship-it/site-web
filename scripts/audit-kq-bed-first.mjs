/** Real cutaway components with fixture data only; no request leaves localhost. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import {resolve} from "node:path";
import { createServer, transformWithOxc } from "vite";
import puppeteer from "puppeteer-core";
import { Launcher } from "chrome-launcher";
const root=process.cwd(), output=resolve(root,"output/kq-bed-first"), port=3675;
await mkdir(output,{recursive:true});
import {PGlite} from "@electric-sql/pglite";
import {randomUUID} from "node:crypto";
import {installLivingBedSqlFixture} from "./lib/living-bed-sql-fixture.mjs";
const db=new PGlite();
const zones=[
 {id:"bac",name:"Bac",active:true,x:3,y:4,width:1,height:1,optionCodes:["SIM-SUBSTRATE-01"]},
 {id:"table",name:"Table",active:true,x:7,y:4,width:1,height:1,optionCodes:["SIM-SUBSTRATE-02"]},
];
const layout={version:1,floor:{columns:10,rows:10},zones,stationPlacements:[]};
async function call(command,key,id){
 return (await db.query("SELECT rpc_kq_medium($1,$2,$3) s",[id,key,command??null])).rows[0].s;
}
await installLivingBedSqlFixture(db);

async function createFarm(id){
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,layout]);
 }

const source=`
import React from "react";
import {createRoot} from "react-dom/client";
import {KqLivingBedControls} from "@/components/placard/KqLivingBedControls";
import {AppDialog} from "@/components/ui/AppDialog";
import "@/components/placard/kq-estran.css";
window.fetch=async (url,options={})=>{
 if(!String(url).includes("/warehouse/medium")) throw Error("Unexpected request "+url);
 return Response.json(await window.readBac(options.body?JSON.parse(options.body):null),{headers:{"X-Kq-Medium-Account":"test"}});
};
function Trial(){
 const [open,setOpen]=React.useState(true);
 return <main data-kq-skin="estran"><button onClick={()=>setOpen(true)}>Ouvrir mon bac</button><AppDialog open={open} onClose={()=>setOpen(false)} title="Bac · Essai fictif">{open&&<KqLivingBedControls zoneId="bac" disabled={false} onPaid={()=>{}}/>}</AppDialog></main>
}
createRoot(document.getElementById("root")).render(<Trial/>);`;
const server=await createServer({root,cacheDir:resolve(output,"cache"),configFile:false,define:{"process.env.NODE_ENV":JSON.stringify("development")},optimizeDeps:{exclude:["next/image"]},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{fs:{allow:[root,resolve(root,"node_modules")]},host:"127.0.0.1",port,strictPort:true},plugins:[{
 enforce:"pre",name:"kq-bed-fixture",configureServer(server){server.middlewares.use((req,res,next)=>{if(!req.url.match(/^\/(\?|$)/))return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;background:#f8efd5;font:16px system-ui}main{max-width:74rem;margin:auto;padding:.6rem}button,select{min-height:44px}</style><div id="root"></div><script>window.process={env:{NODE_ENV:"development"}}</script><script type="module" src="/lab-kq-bed.tsx"></script>');});},
 resolveId(id){if(id==="next/image")return "\0kq-test-next-image";if(id==="/lab-kq-bed.tsx")return resolve(root,"lab-kq-bed.tsx");},
 async load(id){if(id==="\0kq-test-next-image")return 'import {createElement} from "react"; export default p=>createElement("img",p);';if(id.endsWith("lab-kq-bed.tsx"))return (await transformWithOxc(source,id,{jsx:{runtime:"automatic"}})).code;}
}]});
let browser;
try{
 await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
 const report=[];

 for(const [w,h,touch] of [[667,375,true],[844,390,true],[320,760,true],[390,844,true],[1440,900,false]]){
  const id=randomUUID();await createFarm(id);
  const page=await browser.newPage(),errors=[],posts=[],trace=[];
  await page.exposeFunction("readBac",async(body)=>{
   const {requestKey,...cmd}=body??{};
   if(body)posts.push(cmd.action);
   const result=await call(body?cmd:null,requestKey??null,id);
   trace.push({cmd:body?cmd:null,result});return result;
  });
  page.on("pageerror",error=>{errors.push(error.message);console.error(error.message)});
  page.on("response",r=>{if(r.status()>=400)console.log(r.url())});
  page.on("console",m=>{if(m.type()==="error")console.error(m.text().slice(0,200))});
  await page.setViewport({width:w,height:h,isMobile:touch,hasTouch:touch});
  const wait=async sel=>page.waitForSelector(sel,{visible:true,timeout:6500});
  const tap=async(sel)=>{const e=await wait(sel);await e.evaluate(el=>el.scrollIntoView({block:"center"}));if(touch)await e.tap();else {await e.focus();await page.keyboard.press("Enter");}};
  const hit=async sel=>{
   await wait(sel);
   return page.$eval(sel,el=>{const r=el.getBoundingClientRect();return {bottom:Math.round(r.bottom),visible:r.bottom<=innerHeight&&r.top>=0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}});
  };
  const capture=async name=>page.screenshot({path:resolve(output,w+"-"+name+".png")});
  await page.goto("http://127.0.0.1:"+port+"/");
  const controls=await Promise.all(["[data-bed-compose-now]","[data-bed-quick-fill] summary","[data-bed-ingredients] summary"].map(hit));
  await capture("start"); console.log(w,controls);
  assert(controls.every(x=>x.visible));
  await tap("[data-bed-compose-now]");
  const dosage={verm:5,structure:5,compost:3,biochar:1};
  for(const [key,n] of Object.entries(dosage)){
   const slider=await wait("#mix-bac-"+key);
   await slider.focus();for(let i=0;i<n;i++)await page.keyboard.press("ArrowRight");
  }
  await page.reload();await tap("[data-bed-compose-now]");
  assert.deepEqual(await page.$$eval("input[type=range]",els=>els.map(e=>+e.value)),Object.values(dosage));
  await tap("[data-bed-mix-quote]");
  const buy=await hit("[data-bed-buy-kit]");await capture("kit");console.log("buy",buy);assert(buy.visible);
  const group='[aria-label="Confirmation du bac"] button';
  await tap("[data-bed-buy-kit]");await tap(group+":last-child");
  assert.deepEqual(posts,["bed-mix-quote"]);
  await tap("[data-bed-buy-kit]");await tap(group+":first-child");
  const fill='[aria-label="Devis de remplissage"] button';
  await page.waitForSelector('[data-bed-buy-kit]',{hidden:true,timeout:6000});
  const submit=await hit(fill);await capture("devis");console.log("submit",submit);assert(submit.visible);
  assert.deepEqual(posts,["bed-mix-quote","buy-seed-kit","bed-mix-quote"]);
  const afterBuy=await call(null,null,id);assert.equal(afterBuy.cashCents,194030);
  const quote=trace.at(-1).result.mixQuote;
  assert.deepEqual(quote.dosage,dosage);assert(quote.available);
  await tap(fill);await tap(group+":first-child");await wait("[data-bed-dashboard]");
  await wait("[data-bed-aquarium]");
  await tap('[data-bed-panel="mix"]');await wait("[data-bed-contents]");
  const after=await call(null,null,id);
  assert.deepEqual(after.livingSoil.beds.bac.mix.dosage,dosage);
  assert.equal(after.cashCents,194030-quote.costCents);
  assert.deepEqual(posts,["bed-mix-quote","buy-seed-kit","bed-mix-quote","bed-mix"]);
  assert.deepEqual(errors,[]);
  assert.equal(await page.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.includes("kq-bed-v1")).length),0);
  await writeFile(resolve(output,"trace.json"),JSON.stringify(trace));
  report.push({w,h,controls,buy,submit,posts,cost:quote.costCents,cash:after.cashCents});
  await page.close();
 }
 await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
}finally{await browser?.close();await server.close();await db.close()}
