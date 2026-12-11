/** Real care panel and refresh hook, deterministic transport witness, no live API. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build, transformWithOxc } from 'vite';
import { Launcher } from 'chrome-launcher';
import puppeteer from 'puppeteer-core';

const root=process.cwd(), out=resolve(root,'output/irrigation-receipt-refresh'), entry=resolve(out,'entry.tsx');
const preview=process.argv.includes('--preview');
const hook=resolve(root,'src/components/placard/useWarehouseCareOrders.ts');
const original=preview ? null : execFileSync('git',['show',(process.argv[2]??'49ee52d')+':src/components/placard/useWarehouseCareOrders.ts'],{encoding:'utf8'});
const stubs={
  'next/image':'import React from "react";export default function Image({fill,priority,unoptimized,...props}){return <img {...props}/>}',
  'next/link':'import React from "react";export default function Link({prefetch,replace,scroll,...props}){return <a {...props}/>}',
  'next/navigation':'export const useRouter=()=>({push:()=>{},replace:()=>{}});export const usePathname=()=>"/";export const useSearchParams=()=>new URLSearchParams(location.search);',
  'next/dynamic':'export default function dynamic(){return ()=>null;}',
};
await mkdir(out,{recursive:true});
await writeFile(entry,`
import React,{useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {KqWarehouseCareOrders} from '@/components/placard/KqWarehouseCareOrders';
import {KqTutorialApiProvider} from '@/components/placard/KqTutorialApiContext';
import {useWarehouseCareOrders} from '@/components/placard/useWarehouseCareOrders';
import {createKqWarehouseStarter} from '@/lib/kanab-quest-warehouse';
import retro from '@/components/contest/ArenaRetro.module.css';
const preview=${JSON.stringify(preview)};
const start=Date.UTC(2026,11,10,12), due=preview?4500:2800;
let started=null;
const date=ms=>new Date(start+ms).toISOString();
const no=()=>{};
window.requests=[];
const base=createKqWarehouseStarter(true);
const plan={...base,zones:[{...base.zones[0],id:'est',name:'Culture est'},{...base.zones[0],id:'ouest',name:'Culture ouest',x:4}]};
const runs=plan.zones.map(zone=>({zoneId:zone.id,runId:'lot-'+zone.id,startedAt:date(-7200000),buddieCode:'HH2026-002',stageIndex:2,phase:'ready'}));
const stock={'WAREHOUSE-NUTRITION-BASE':0,'WAREHOUSE-NUTRITION-SUPPLEMENT':0};
const api={isTutorial:false,notify:no,subscribe:()=>no,request:async(input,init)=>{
 if(!String(input).endsWith('/care-orders')) throw Error('Route hors essai');
 if(init?.method!=='GET') return Response.json({error:'Cet essai est en lecture seule.'},{status:405});
 started ??= performance.now();
 const elapsed=Math.round(performance.now()-started), settled=elapsed>=due;
 window.requests.push({method:init?.method,elapsed});
 return Response.json({serverNow:date(elapsed),operators:[],missions:[],
  programs:settled?[]:[{zoneId:'est',stationId:'centrale',status:'scheduled',reason:null}],
  needs:runs.map((r,i)=>({zoneId:r.zoneId,runId:r.runId,waterPercent:i?73:settled?75:48,targetPercent:75,
    status:i||settled?'good':'care',pending:i||settled?null:'scheduled',nutritionAvailable:0})),
  network:{cashCents:null,lineUnitsOwned:5,lineUnitsAvailable:0,linePriceCents:250,spareInjectors:0,nutritionDosesAvailable:0,nutritionStock:stock,nutritionReserved:stock,
    stations:[{stationId:'centrale',capacityLitres:60,remainingLitres:settled?54:60,recipe:'water',status:'ready',x:4,y:0,nextAt:null}],
    zones:[{zoneId:'est',stationId:'centrale',status:'connected',programEnabled:true,programKind:'water',lineUnits:5,requiredLineUnits:5,nextAt:settled?null:date(due)}],
    cycles:[],history:settled?[{id:'one-receipt',zoneId:'est',stationId:'centrale',at:date(due),kind:'distributed',waterLitres:6,inputDoses:0}]:[]}
 });
}};
function App(){
 const [target,set]=useState(null), ref=useRef(null);
 const orders=useWarehouseCareOrders('fixture',!!target,no);
 return <><button id="fixture-east" className={retro.sectionSign} onClick={()=>set({key:1,zoneId:'est',section:'object'})}>Ouvrir la zone est</button>
 <button id="fixture-west" className={retro.sectionSign} onClick={()=>set({key:2,zoneId:'ouest',section:'object'})}>Ouvrir la zone ouest</button>
 {target&&<KqWarehouseCareOrders plan={plan} runs={runs} roomEditor={{selectedId:null,locked:false}} roomRef={ref} roomEvent={null}
 orders={orders} register={{state:null}} target={target} compact cashCents={10000} disabled={preview} canPlace={false} centralPriceCents={0}
 onLocate={no} onInstall={no} onMove={no} onInspect={no} onCreateZone={no} onHealthChanged={no}/>}</>;
}
createRoot(document.getElementById('root')).render(<KqTutorialApiProvider api={api}><App/></KqTutorialApiProvider>);
`);
for(const phase of preview ? ['after'] : ['before','after']){
 const dist=resolve(out,phase);
 await build({root,configFile:false,publicDir:false,envDir:false,logLevel:'error',base:'./',
  resolve:{alias:{'@':resolve(root,'src')}},define:{'process.env.NODE_ENV':JSON.stringify('production')},
  plugins:[{name:'care-witness',enforce:'pre',resolveId(id){if(Object.hasOwn(stubs,id))return '\0'+id},
   async load(id){if(id===hook&&phase==='before')return original;if(id.startsWith('\0')&&Object.hasOwn(stubs,id.slice(1)))return(await transformWithOxc(stubs[id.slice(1)],'stub.tsx',{lang:'tsx',jsx:{runtime:'automatic'}})).code}}],
  build:{outDir:dist,emptyOutDir:true,lib:{entry,name:'IrrigationWitness',formats:['iife'],fileName:()=> 'game.js',cssFileName:'game'}}});
 if(preview) {
   await writeFile(resolve(dist,'index.html'), '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><title>Reçu d’arrosage · Kanab Quest</title><link rel="stylesheet" href="/private-preview.css"><link rel="stylesheet" href="./game.css"><style>*{box-sizing:border-box}body{margin:0;background:#183529;color:#19352b;font:16px/1.45 system-ui,sans-serif}main{max-width:760px;margin:0 auto;background:#f8efd6;min-height:100dvh;padding:1rem}header p{margin:.45rem 0}h1{font-size:clamp(1.7rem,5vw,2.4rem);line-height:1.04;margin:.6rem 0}.context{font-size:.875rem;font-weight:700;color:#285d49}a{color:#145c49}#root>button{margin:.35rem .3rem .6rem 0;min-height:44px}</style></head><body><main><header><p class="context">KANAB QUEST · PARTIE FICTIVE</p><h1>Voir le reçu sans rouvrir le bac</h1><p>Ouvre la <strong>zone est</strong> et laisse sa fiche ouverte quelques secondes. Le reçu de 6 L apparaît après le passage simulé. La zone ouest ne reçoit rien.</p><p><a href="./">Rejouer l’essai</a> · <a href="/irrigation/?essai=reprise-eau">Retour à l’atelier irrigation</a></p></header><div id="root"></div><script src="./game.js" defer></script></main></body></html>');
   continue;
 }
 await writeFile(resolve(dist,'index.html'),'<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="./game.css"><style>*{box-sizing:border-box}body{margin:0;color:#173729;background:#f8efd6;font:16px system-ui}#root{max-width:900px;margin:auto;padding:8px}button{font:inherit}</style><main id="root"></main><script src="./game.js" defer></script></html>');
}
if(preview) process.exit(0);
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH || Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
const results=[];
try{
 const page=await browser.newPage();
 const errors=[];page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
 for(const [width,height] of [[320,740],[390,844],[844,390],[1440,900]]){
  await page.setViewport({width,height,isMobile:width<1000,hasTouch:width<1000});
  const press=async selector=>{
   const button=await page.waitForSelector(selector,{timeout:3500});
   if(width<1000) await button.tap(); else { await button.focus(); await page.keyboard.press('Enter'); }
  };
  for(const phase of width===390?['before','after']:['after']){
   await page.goto('file://'+resolve(out,phase,'index.html'),{waitUntil:'domcontentloaded'});
   await press('#root > button:first-child');
   await page.waitForSelector('[data-plan-crop-status="est"]',{timeout:2600});
   if(phase==='after') await page.waitForSelector('[data-plan-water-scheduled]',{timeout:2300});
   assert.equal(await page.$('[data-plan-water-receipt]'),null);
   await page.focus('#fixture-east');
   if(phase==='before'){
    await new Promise(resolve=>setTimeout(resolve,3400));
    assert.equal(await page.$('[data-plan-water-receipt]'),null);
    assert.ok(await page.$('[data-plan-crop-status="est"]'));
   } else {
    await page.waitForSelector('[data-plan-water-receipt]',{timeout:4500});
    assert.match(await page.$eval('[data-plan-water-receipt]',node=>node.textContent),/Dernier arrosage · 6 L/);
    assert.equal(await page.$('[data-plan-water-scheduled]'),null);
    assert.equal(await page.$eval('#fixture-east',node=>node===document.activeElement),true);
    assert.equal(await page.$$eval('[data-plan-water-receipt]',nodes=>nodes.length),1);
    await press('#fixture-west');
    await page.waitForSelector('[data-plan-crop-status="ouest"]');
    assert.equal(await page.$('[data-plan-water-receipt]'),null);
    await press('#fixture-east');
    await page.waitForSelector('[data-plan-water-receipt]');
   }
   if(width===390) await (await page.$('[data-plan-crop-status="est"]')).evaluate(node=>node.scrollIntoView({block:'start'}));
   if(width===390) await page.screenshot({path:resolve(out,phase+'-390.png')});
   const requests=await page.evaluate(()=>window.requests);
   assert.ok(requests.every(x=>x.method==='GET'));
   results.push({width,height,phase,requests,receipt:!!await page.$('[data-plan-water-receipt]')});
  }
 }
 assert.deepEqual(errors,[]);
 await writeFile(resolve(out,'report.json'),JSON.stringify(results,null,2));
 console.log(JSON.stringify(results));
}finally{await browser.close()}
