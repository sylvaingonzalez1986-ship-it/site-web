import {execFileSync} from "node:child_process";
import {readFile,mkdir,writeFile,rm} from "node:fs/promises";
import assert from "node:assert/strict";
import {resolve} from "node:path";
const out=resolve("output/kq-warehouse-immersion");
await mkdir(out,{recursive:true});
let source=(await readFile("scripts/audit-placard-warehouse-v4.mjs","utf8")).split("if(process.argv.includes('--preview'))")[0];
source=source.replace("'output/warehouse-v4'","'output/kq-warehouse-immersion'").replace("?? 3248","?? "+(process.env.KQ_BASELINE==="1"?3397:3396)).replace("export default function Link","export const useLinkStatus=()=>({pending:false}); export default function Link");
if(process.env.KQ_BASELINE==="1"){
 const old=execFileSync("git",["show","407a71f:src/components/placard/KqLivingBedControls.tsx"],{encoding:"utf8"});
 source=source.replace("async load(id){", "async load(id){if(id.endsWith('/src/components/placard/KqLivingBedControls.tsx'))return "+JSON.stringify(old)+";");
}
assert(source.includes("const fetchOriginal=window.fetch.bind(window);"));
source=source.replace("const fetchOriginal=window.fetch.bind(window);", `
    const original=window.__snapshot.state.zones[0];
    const z1={...original,optionCodes:["SIM-SUBSTRATE-01"],x:1,y:1,width:1,height:1};
    const z2={...z1,id:"east",name:"Bac est",x:4};
    window.__snapshot.state={...window.__snapshot.state,zones:[z1,z2]};
    const watered=sessionStorage.getItem("test-water-snapshot")==="yes";
    window.__snapshot.serverNow=watered?"2026-12-13T17:10:00.000Z":"2026-12-13T17:00:00.000Z";
    window.__mediumReads=0;window.__mediumWrites=0;
    const c={points:3,capacity:4,status:"steady"};
    const individual=(id,layer,health)=>({id,layer,health,age:9,stage:"adult"});
    const bed=(id)=>({area:1,volumeMl:250000,revision:7,cycles:1,covered:true,worms:true,springtails:true,residueUnits:2,careDue:false,feedReadyAt:null,reserve:3,
      mulch:{code:"leaves",active:true,since:"2026-01-01",until:"2026-01-20"},
      colonies:{worms:c,springtails:c,woodlice:c,decomposers:{fungi:"active"},habitat:{active:true,water:id===1?(watered?76:52):71,airIndex:73,pressure:"none",samples:3,
       pockets:{water:id===1?(watered?[74,77,77]:[46,53,57]):[61,73,79],worms:[1,1,1],springtails:[2,1,0],woodlice:[3,0,0]},galleries:{top:8,mid:17,deep:10},mycelium:[24,12,4],
       wormLife:{epigeic:{animals:[individual(id,0,81)]},endogeic:{animals:[individual(id+1,1,69)]},anecic:{animals:[individual(id+2,2,91)]}},
       arthropodLife:{springtails:{animals:[{...individual(id+3,0,70),activity:"refuge"}]},woodlice:{animals:[{...individual(id+4,0,61),activity:"fragment"}]}}}}});
    const medium={cashCents:10000,zones:[z1,z2].map(z=>({id:z.id,area:1,running:false})),inventory:{},rules:{ingredients:{}},livingSoil:{requiredZoneIds:[z1.id,z2.id],beds:{[z1.id]:bed(1),[z2.id]:bed(21)},mlPerM2:250000,compostFree:0}};
    const fetchOriginal=window.fetch.bind(window);`);
source=source.replace("if(!String(url).startsWith('/api/'))","if(String(url).includes('/warehouse/medium')){if(init.method==='POST')window.__mediumWrites++;else window.__mediumReads++;return Response.json(medium,{headers:{'X-Kq-Medium-Account':'warehouse-observation-test'}});}if(!String(url).startsWith('/api/'))");
source=source.replace("embedded={!query.has('modal')}",'workspaceNavigation renderZoneCulture={()=>null} embedded={!query.has("modal")}');
const temp=resolve(process.env.KQ_BASELINE==="1"?"scripts/.kq-bed-warehouse-baseline.mjs":"scripts/.kq-bed-warehouse-fixture.mjs");
await writeFile(temp,source+"\nexport {server,origin,puppeteer,Launcher};\n");
const {server,origin,puppeteer}=await import(temp);
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-gpu"]});
try{
 for(const [width,height] of [[390,844],[844,390],[667,375],[320,640]]){
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  console.log("Début",width,height);
  await page.setViewport({width,height,hasTouch:true,isMobile:true});
  if(width===320)await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
  await page.goto(origin+"/?compact",{waitUntil:"domcontentloaded"});
  const tap=async(sel)=>{const entry=await page.waitForSelector(sel,{visible:true,timeout:14000});await entry.tap();};
  for(const [id,fixtureId] of [["starter",1],["east",21]]){
   console.log("Zone",id);
   const menu='dialog[data-warehouse-unified-zone="'+id+'"][open]';
   const list=await page.waitForSelector("[data-plan-access-list]",{visible:true,timeout:20000});
   if(!await list.evaluate(e=>e.open))await tap("[data-plan-access-list] > summary");
   await tap('[data-grow-pick="'+id+'"]');
   await tap(menu+' [data-zone-section=soil]');
   const entry=menu+' [data-living-bed="'+id+'"] [data-bed-aquarium-entry]';
   await page.waitForSelector(entry,{visible:true,timeout:10000});
   assert(await page.$(entry+' [data-bed-ecosystem-open]'),"La coupe du véritable panneau de zone doit ouvrir la vue immersive");
   assert.equal(await page.$(entry+" summary"),null);
   await tap(entry+" [data-bed-ecosystem-open]");console.log("Coupe ouverte",id);
   const dlg="dialog[data-bed-ecosystem][open]";
   await page.waitForSelector(dlg+" canvas[role=img]",{visible:true});
   const sample=()=>page.$eval(dlg+" canvas[role=img]",c=>c.toDataURL());
   const motion=()=>new Promise(r=>setTimeout(r,350));
   const btn=()=>page.$eval(dlg+' footer button',x=>x.textContent);
   if(width===320){assert.equal(await btn(),"Animer");const a=await sample();await motion();assert.equal(await sample(),a);await tap(dlg+" footer button");}
   const a=await sample();await motion();assert.notEqual(await sample(),a);
   await tap(dlg+" footer button");await motion();
   const b=await sample();await motion();assert.equal(await sample(),b);
   await page.select(dlg+" select","anecic:"+(fixtureId+2));
   await page.waitForSelector(dlg+' [data-kq-individual="anecic:'+(fixtureId+2)+'"]');
   assert.equal(await page.$eval(dlg+' [data-kq-individual-health]',e=>e.textContent),"91/100");
   await tap(dlg+' button[aria-label="Zoom avant"]');
   assert(await page.$eval(dlg,e=>e.getBoundingClientRect().width>=innerWidth-1));
   assert(await page.$eval(dlg+' footer',e=>{const notes=e.parentElement.querySelector('aside');return !notes||notes.getBoundingClientRect().bottom<=e.getBoundingClientRect().top;}));
   if(id==="starter")await page.screenshot({path:resolve(out,width+"x"+height+".png")});
   await page.$eval(dlg+" footer",e=>[...e.querySelectorAll("button")].find(b=>b.textContent==="Indices").click());
   await page.waitForSelector(dlg+" [data-bed-observed-galleries]",{visible:true});
   const gallery=await page.$eval(dlg+" [data-bed-observed-galleries]",e=>e.textContent);
   assert(gallery.includes("8 · 17 · 10"));
   assert((await page.$eval(dlg+' aside[aria-label="Indices du sol"]',e=>e.textContent)).includes(id==="starter"?"52 %":"71 %"));
   await tap(dlg+' header button:last-child');
   await page.waitForSelector(menu+' [data-living-bed="'+id+'"]',{visible:true});console.log("Coupe refermée",id);
   assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
   const button=await page.waitForSelector(menu+' button[aria-label="Fermer"]',{visible:true,timeout:10000});await button.tap();
  }
  if(width===390){
   await page.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith("kq-bed-receipts-v2-")));
   await page.evaluate(()=>sessionStorage.setItem("test-water-snapshot","yes"));
   await page.reload({waitUntil:"domcontentloaded"});
   await tap("[data-plan-access-list] > summary");
   await tap('[data-grow-pick="starter"]');
   await tap('dialog[data-warehouse-unified-zone="starter"][open] [data-zone-section=soil]');
   await tap('[data-living-bed="starter"] [data-bed-ecosystem-open]');
   const dlg="dialog[data-bed-ecosystem][open]";
   await page.$eval(dlg+" footer",e=>[...e.querySelectorAll("button")].find(b=>b.textContent==="Indices").click());
   await page.waitForSelector(dlg+" [data-bed-observed-galleries]",{visible:true});
   assert((await page.$eval(dlg+" aside",e=>e.textContent)).includes("76 %"));
   assert((await page.$eval(dlg+" [data-bed-observed-galleries]",e=>e.textContent)).includes("8 · 17 · 10"));
   await page.$eval(dlg+" footer",e=>[...e.querySelectorAll("button")].find(b=>b.textContent==="Relevés").click());
   await page.waitForFunction(()=>document.querySelector('section[aria-label="Rejouer les relevés"]')?.textContent.includes("Relevé 1/2"));
   assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
   console.log("Après rechargement du témoin : eau 52 → 76, galeries 8/17/10 inchangées, deux relevés, aucune écriture.");
  }
  assert.deepEqual(errors,[]);
  console.log(`${width}×${height}: deux bacs, coupe tactile, animations, fiche, retour zone et aucune écriture`);
  await page.close();
 }
}finally{await browser.close();await server.close();await rm(temp,{force:true});}
