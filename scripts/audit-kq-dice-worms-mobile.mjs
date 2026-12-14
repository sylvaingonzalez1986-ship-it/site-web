/** Real cutaway components with fixture data only; no request leaves localhost. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import {resolve} from "node:path";
import { createServer, transformWithOxc } from "vite";
import puppeteer from "puppeteer-core";
import { Launcher } from "chrome-launcher";
const root=process.cwd(), output=resolve(root,"output/kq-dice-worms-mobile"), port=3463;
await mkdir(output,{recursive:true});
const source=`
import React from "react";
import {createRoot} from "react-dom/client";
import "@/components/placard/kq-estran.css";
import "@/components/placard/kq-typography.css";
import retro from "@/components/contest/ArenaRetro.module.css";
import {KanabQuestDicePrototype} from "@/components/placard/KanabQuestDicePrototype";
import {createKqTutorialApi,KqTutorialApiProvider} from "@/components/placard/KqTutorialApiContext";
import {createKqWarehouseStarter,getKqWarehouseRunSnapshot} from "@/lib/kanab-quest-warehouse";
import {startKqGame,rollKqDice,resolveKqStage} from "@/lib/kanab-quest-game";
import {AppDialog} from "@/components/ui/AppDialog";
import {KqLivingBedControls} from "@/components/placard/KqLivingBedControls";
const query=new URLSearchParams(location.search), running=!query.has("mulch");
const starter=createKqWarehouseStarter();
const warehouse=getKqWarehouseRunSnapshot(starter,0,starter.zones[0].id);
const game=resolveKqStage({...rollKqDice(startKqGame(1,{rulesVersion:3,varietyCode:"HH2026-020",warehouse})),dice:[3,4,5]});
const runId="fixture-dice-run";
const session={activeRun:{runId,state:game,status:"active",buddieCode:game.varietyCode,startedAt:game.startedAt,burnReceipts:[]},flowers:[],battles:[],progress:null,warnings:[]};
session.activeRuns=[session.activeRun];
const request=async (input,init)=>{
 if(init?.method && init.method!=="GET") {window.wormPosts.push(init.method);throw Error("Essai sans écriture");}
 const path=String(input).split("?")[0];
 if(path.endsWith("/bootstrap"))return Response.json({playerSession:session,collection:{ownerFound:true,collectionActive:true,inventory:{},cultureTokenBalance:0},ownedBuddieCodes:[game.varietyCode],heritage:{cards:[]}});
 if(path.endsWith("/runs")||path.endsWith("/session"))return Response.json(session);
 return Response.json({error:"Indisponible dans cet essai"}, {status:404});
};
const api=createKqTutorialApi(request);api.isTutorial=false;

window.wormPosts=[];
window.fetch=async (url,options={})=>{
 if(!String(url).includes("/warehouse/medium")) throw Error("Unexpected request "+url);
 if(options.method==="POST"){
  const action=JSON.parse(options.body);window.wormPosts.push(action);
  if(!query.has("mulch")||action.material!=="straw")throw Error("Action fictive inattendue");
  if(action.action==="bed-mulch-store" && action.expectedRevision===1) sessionStorage.setItem("fixture-reserve","1");
  else if(action.action==="bed-mulch"&&action.expectedRevision===2)sessionStorage.setItem("fixture-cover",action.material);
  else throw Error("Transaction fictive inattendue");
 }
 const placed=query.has("mulch")&&sessionStorage.getItem("fixture-cover")==="straw";
 const stocked=query.has("mulch")&&sessionStorage.getItem("fixture-reserve")==="1";

 const worms=true;
 const animals=n=>Array.from({length:n},(_,i)=>({id:i+1,age:10+i,health:70,layer:0,stage:"juvenile"}));
 const observation=(query.has("read")||query.has("mulch"))?{epigeic:"tracked",endogeic:"tracked",anecic:"tracked"}:{epigeic:"unknown",endogeic:"introduced",anecic:"extinct"};
 const absent={points:0,capacity:1,status:"absent"};
 const mulchOptions={residues:{slow:12,days:10},leaves:{slow:20,days:10},straw:{slow:27,days:14,priceCents:650,buyMinutes:30},chips:{slow:24,days:21},jute:{slow:15,days:20}};
 const bed={area:1,volumeMl:250000,revision:placed?3:stocked?2:1,cycles:0,covered:!!placed,mulch:placed?{code:"straw",origin:"buy",active:true,since:"2026-12-14T00:00:00Z",until:"2026-12-25T00:00:00Z"}:null,worms,springtails:false,reserve:3,careDue:false,feedReadyAt:null,
 colonies:{worms:{points:8,status:"steady",capacity:8},springtails:absent,canRelocate:false,wormGuilds:{epigeic:true,endogeic:true,anecic:true},observation,
 habitat:{active:true,pressure:"none",dry:0,air:0,balanced:0,samples:1,water:55,airIndex:73,structure:70,dryNow:false,airNow:false,
 wormLife:{epigeic:{animals:animals(6),births:6,deaths:0},endogeic:{animals:animals(3),births:3,deaths:0},anecic:{animals:animals(1),births:1,deaths:0}}}}};
 return Response.json({zones:[{id:"bac",name:"Bac Est",area:1,running}],cashCents:worms?19250:20000,inventory:{},rules:{ingredients:{}},
 livingSoil:{beds:{bac:bed},mlPerM2:250000,requiredZoneIds:["bac"],wormPriceCents:750,compostFree:0,mulchOptions,mulchWorkMinutes:900,mulchStock:stocked?{straw:1}:{},mulchDuringCulture:true}}, {headers:{"X-Kq-Medium-Account":"test"}});
};
function Fixture(){
 const [open,setOpen]=React.useState(true);
 const dice=query.has("dice");
 return <main className={retro.surface} data-kq-skin="estran">
  {open?<AppDialog open title="Zone 01 · 2 m²" onClose={()=>setOpen(false)}>{dice?
    <KqTutorialApiProvider api={api}><KanabQuestDicePrototype apiScope="player" viewMode="game" initialRunId={runId}
      initialZoneId={warehouse.zoneId} showAdminOperations={false} inWarehouseZone showWarehouseNavigation={false}
      onOpenWarehouse={()=>{window.didReturn=(window.didReturn??0)+1;setOpen(false);}}/></KqTutorialApiProvider>
    :<KqLivingBedControls zoneId="bac" disabled={false} onPaid={()=>{}}/>}</AppDialog>:<p data-return-to-warehouse>Entrepôt</p>}
 </main>;
}
createRoot(document.getElementById("root")).render(<Fixture/>);`;
const server=await createServer({root,cacheDir:resolve(output,"cache"),configFile:false,define:{"process.env.NODE_ENV":JSON.stringify("development")},optimizeDeps:{noDiscovery:true,include:["react","react-dom","react-dom/client","react/jsx-runtime","react/jsx-dev-runtime","next/dynamic","lucide-react","@vercel/analytics/react"],exclude:["next/image","next/link","next/navigation"]},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{host:"127.0.0.1",port,strictPort:true},plugins:[{
 enforce:"pre",name:"kq-bed-fixture",configureServer(server){server.middlewares.use((req,res,next)=>{if(!req.url.match(/^\/(\?|$)/))return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;background:#f8efd5;font:16px system-ui}main{max-width:74rem;margin:auto;padding:.6rem}button,select{min-height:44px}</style><div id="root"></div><script>window.process={env:{NODE_ENV:"development"}}</script><script type="module" src="/lab-kq-bed.tsx"></script>');});},
 resolveId(id){if(id==="next/link"||id==="next/navigation")return "\0"+id;if(id==="next/image")return "\0kq-test-next-image";if(id==="/lab-kq-bed.tsx")return resolve(root,"lab-kq-bed.tsx");},
 async load(id){if(id==="\0next/navigation")return 'export const useRouter=()=>({push(){},replace(){},refresh(){}}),usePathname=()=>"/arene/placard",useSearchParams=()=>new URLSearchParams();';if(id==="\0next/link")return 'import{createElement}from"react";export const useLinkStatus=()=>({pending:false});export default p=>createElement("a",p);';if(id==="\0kq-test-next-image")return 'import {createElement} from "react"; export default ({fill,priority,unoptimized,sizes,preload,placeholder,...p})=>createElement("img",p);';if(id.endsWith("lab-kq-bed.tsx"))return (await transformWithOxc(source,id,{jsx:{runtime:"automatic"}})).code;}
}]});

let browser;
try{
 await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
 for(const [w,h,mode] of [[320,740,"read"],[390,844,"read"],[844,390,"mixed"],[1280,900,"read"],[390,844,"dice"],[667,375,"dice"],[390,844,"mulch"],[844,390,"mulch"]]){
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  const touch=w<1000;
  await page.setViewport({width:w,height:h,isMobile:touch,hasTouch:touch});
  await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
  const tap=async(sel)=>{const e=await page.waitForSelector(sel,{visible:true,timeout:14000});if(touch)await e.tap();else {await e.focus();await page.keyboard.press("Enter");}};
  await page.goto(`http://127.0.0.1:${port}/?${mode}`,{waitUntil:"domcontentloaded"});
  if(mode==="dice"){
   const sel="[data-dice-show-room]";
   await page.waitForSelector(sel,{visible:true,timeout:14000}).catch(async e=>{console.error(errors,await page.evaluate(()=>document.body.innerText.slice(0,1000)));throw e});
   const style=await page.$eval(sel,b=>({art:getComputedStyle(b).borderImageSource,height:b.getBoundingClientRect().height}));
   assert(style.art.startsWith('url("data:image/svg+xml')&&style.height>=44);
   if(w===390)await (await page.$(sel)).screenshot({path:resolve(output,"retour-salle-390.png")});
   await tap(sel);await page.waitForSelector("[data-return-to-warehouse]",{visible:true});
   assert.equal(await page.evaluate(()=>window.didReturn),1);
  } else if(mode==="mulch"){
   const canvas='[data-bed-ecosystem-open] canvas';
   await page.waitForSelector(canvas+'[data-bed-cover="bare"]');
   await tap('[data-bed-panel="mulch"]');
   await tap('label:has([value="straw"])');
   await page.waitForSelector(canvas+'[data-bed-cover="straw"][data-bed-cover-preview]');
   await page.waitForSelector('[data-bed-mulch-preview]',{visible:true});
   const straw=await page.$eval(canvas,e=>e.toDataURL());
   await tap('label:has([value="jute"])');
   await page.waitForSelector(canvas+'[data-bed-cover="jute"]');
   assert.notEqual(await page.$eval(canvas,e=>e.toDataURL()),straw);
   assert.equal(await page.$$eval('[data-bed-ecosystem-open]',xs=>xs.length),1);
   assert.equal(await page.$('[data-bed-mulch] figure'),null);
   assert.equal(await page.evaluate(()=>window.wormPosts.length),0);
   await tap('label:has([value="straw"])');
   await tap('[data-mulch-see-cutaway]');
   await page.waitForFunction(()=>document.activeElement?.hasAttribute("data-bed-ecosystem-open"));
   if(w===390)await (await page.$('[data-bed-aquarium-entry]')).screenshot({path:resolve(output,"paillage-sur-la-coupe-390.png")});
   if(w===844){
    await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"no-preference"}]);
    const initialPixels=await page.$eval(canvas,e=>e.toDataURL());
    await page.waitForFunction((sel,initial)=>document.querySelector(sel)?.toDataURL()!==initial,{timeout:3500},canvas,initialPixels);
    await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
   }
   await tap('[data-bed-mulch] label:has(input[type="checkbox"])');
   await page.waitForSelector(canvas+'[data-bed-cover="bare"]:not([data-bed-cover-preview])');
   await tap('[data-mulch-origin="buy"]');
   await tap('[aria-label="Confirmation du bac"] button[data-primary]');
   await page.waitForFunction(()=>window.wormPosts.length===1);
   await page.waitForFunction(()=>document.querySelector('[data-bed-mulch]')?.textContent.includes("En réserve : 1 m²"));
   assert(await page.$(canvas+'[data-bed-cover="bare"]:not([data-bed-cover-preview])'));
   await tap('[data-bed-mulch] label:has(input[type="checkbox"])');
   await page.waitForSelector(canvas+'[data-bed-cover="straw"][data-bed-cover-preview]');
   await tap('[data-mulch-origin="buy"]');
   await tap('[aria-label="Confirmation du bac"] button[data-primary]');
   await page.waitForSelector(canvas+'[data-bed-cover="straw"]:not([data-bed-cover-preview])');
   assert.equal(await page.$('[data-bed-mulch-preview]'),null);
   assert.deepEqual(await page.evaluate(()=>window.wormPosts.map(x=>x.action)),["bed-mulch-store","bed-mulch"]);
   await page.reload();
   await page.waitForSelector(canvas+'[data-bed-cover="straw"]:not([data-bed-cover-preview])');
  } else {
   await tap('[data-bed-panel="life"]');
   const chart=await page.waitForSelector('[data-bed-worm-population]',{visible:true});
   const read=await chart.evaluate(e=>[...e.querySelectorAll("li")].map(li=>({
     name:li.querySelector("strong").textContent, value:li.querySelector("small").textContent,
     width:li.querySelector('[aria-hidden] > span')?.style.width??null
   })));
   assert.deepEqual(read.map(x=>x.name),["Épigés","Endogés","Anéciques"]);
   assert.deepEqual(read.map(x=>x.value),mode==="mixed"?["Aucun relevé","Relevé en attente","0 · Colonie éteinte"]:["6 suivis","3 suivis","1 suivi"]);
   assert.deepEqual(read.slice(0,2).map(x=>x.width),mode==="mixed"?[null,null]:["100%","50%"]);
   if(w===390)await chart.screenshot({path:resolve(output,"populations-390.png")});
   await tap("[data-bed-worm-guilds] summary");
   await page.waitForSelector("[data-worm-guild='epigeic']", {visible:true});
  }
  assert.equal(await page.evaluate(()=>window.wormPosts.length),0);
  assert(await page.$eval("dialog[open]",d=>d.scrollWidth<=d.clientWidth+1).catch(()=>true));
  assert.deepEqual(errors,[]);
  console.log(mode,w,h,"OK");
  await page.close();
 }
} finally {await browser?.close();await server.close();}
