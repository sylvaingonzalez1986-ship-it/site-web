/** UI-only comparative harness. No real account, no requests or calculations altered. */
import {createServer} from 'vite';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import puppeteer from 'puppeteer-core';
const root=process.cwd(),mode=process.argv.includes('--before')?'before':'after',out=resolve(process.env.KQ_MOBILE_BED_OUTPUT??`output/mobile-bed-${mode}`),port=Number(process.env.KQ_MOBILE_BED_PORT??3739);
await mkdir(out,{recursive:true});
// Compare historic layout using today's art; never show the deprecated torn plates in a preview.
const currentArt=s=>s.replace(/\/placard\/ui\/control-(paper|gold|ink|apricot|teal)-v2\.webp/g,'/placard/ui/estran-control-$1.svg').replace(/\/placard\/ui\/panel-(paper|gold|apricot)-v1\.webp/g,'/placard/ui/estran-panel-$1.svg');
const original=new Set(['KqBedWaterPanel','KqBedAirPanel','KqBedLifeMenu','KqBedNutritionPanel'].map(n=>`src/components/placard/${n}.module.css`));
const server=await createServer({root,configFile:false,cacheDir:resolve(out,'cache'),optimizeDeps:{include:['react','react-dom/client','lucide-react'],exclude:['next/image']},resolve:{alias:{'@':resolve(root,'src')},dedupe:['react','react-dom']},server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null},plugins:[{name:'kq-mobile-panels',enforce:'pre',configureServer(s){s.middlewares.use((req,res,next)=>{if(req.url!=='/')return next();res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>*{box-sizing:border-box}body{margin:0;font:1rem system-ui}</style><div id="root"></div><script type="module" src="/scripts/fixtures/kq-mobile-bed-panels.jsx"></script>');});},resolveId(id){if(id==='next/image')return '\0kq-image';},load(id){if(id==='\0kq-image')return 'import React from "react";export default function Image({priority,fill,unoptimized,sizes,...p}){return React.createElement("img",p);}';const file=relative(root,id.split('?')[0]);if(mode==='before'&&original.has(file))return currentArt(execFileSync('git',['show',`HEAD:${file}`],{encoding:'utf8'}));}}]});
let browser; const reports=[];
try{await server.listen();browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-gpu']});
 for(const [w,h] of (process.env.KQ_MOBILE_BED_PERF==='1'?[[390,844]]:process.env.KQ_MOBILE_BED_SHORT==='1'?[[375,558],[844,390]]:[[375,558],[375,667],[390,844],[402,874],[430,932],[844,390],[1440,900]])){
  const page=await browser.newPage();const errors=[];const remote=[];page.on('pageerror',e=>{errors.push(String(e));console.error('page',String(e))});page.on('console',m=>{if(m.type()==='error')console.error('console',m.text().slice(0,200))});page.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url())});await page.setRequestInterception(true);page.on('request',r=>{if(r.url().startsWith(`http://127.0.0.1:${port}/`)||r.url().startsWith('data:'))r.continue();else{remote.push(r.url());r.abort();}});await page.setViewport({width:w,height:h,isMobile:w<845,hasTouch:true,deviceScaleFactor:1});await page.goto(`http://127.0.0.1:${port}/`,{waitUntil:'networkidle0',timeout:120000});await page.waitForSelector('[data-panel-root]',{timeout:120000});
  if(process.env.KQ_MOBILE_BED_PERF==='1'){
   if(process.env.KQ_MOBILE_BED_WARM==='1')await page.evaluate(()=>window.__warmPerf=true);
   const cdpBefore=await page.metrics();
   const metrics=await page.evaluate(async()=>{
    const intervals=[],feedback=[];let last=performance.now();const idle=()=>new Promise(r=>requestAnimationFrame(r));
    if(window.__warmPerf===true){for(const section of ['air','life','nutrition','water']){document.querySelector(`[data-fixture-view=${section}]`).click();await idle();await idle();}await document.fonts.ready;await new Promise(r=>setTimeout(r,500));}
    const pick=async section=>{const start=performance.now();document.querySelector(`[data-fixture-view=${section}]`).click();await idle();await idle();const end=performance.now();feedback.push(end-start);};
    for(let i=0;i<30;i++)await idle(); last=performance.now();let measuring=true;
    function frame(t){if(!measuring)return;intervals.push(t-last);last=t;requestAnimationFrame(frame);}requestAnimationFrame(frame);
    for(const section of ['air','life','nutrition','water','air','life','nutrition','water','air','life','nutrition','water']){await pick(section);for(let i=0;i<8;i++)await idle();}
    measuring=false;const resources=performance.getEntriesByType('resource');return {feedback,intervals:intervals.filter(n=>n>=0),resources:resources.length,encodedBytes:resources.reduce((a,r)=>a+(r.encodedBodySize||0),0),heap:performance.memory?.usedJSHeapSize??null};
   });const cdpAfter=await page.metrics();const cdpDelta=Object.fromEntries(['LayoutCount','RecalcStyleCount','LayoutDuration','RecalcStyleDuration','ScriptDuration','TaskDuration','JSHeapUsedSize'].map(key=>[key,(cdpAfter[key]??0)-(cdpBefore[key]??0)]));reports.push({mode,w,h,metrics,cdpDelta,errors,remote});await page.close();continue;
  }
  for(const zoom of [100,130,200]){
   await page.evaluate(z=>document.documentElement.style.fontSize=`${z}%`,zoom);
   for(const section of ['water','air','life','nutrition']){
    await page.click(`[data-fixture-view=${section}]`);await new Promise(r=>setTimeout(r,150));
    const summary=await page.evaluate(()=>{const root=document.querySelector('[data-panel-root]');const bounds=root.getBoundingClientRect();const controls=[...root.querySelectorAll('button:not([disabled]),a[href],select,summary')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');const missing=[];const small=[];for(const e of controls){e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect();if(r.width<43.9||r.height<43.9)small.push({label:e.textContent.trim().slice(0,60),width:Math.round(r.width),height:Math.round(r.height)});if(r.left<bounds.left-1||r.right>bounds.right+1||r.left<0||r.right>innerWidth+1)missing.push({label:e.textContent.trim().slice(0,60),left:r.left,right:r.right});}root.scrollTop=0;root.scrollLeft=0;return {controls:controls.length,small,missing,overflow:root.scrollWidth-root.clientWidth,bodyOverflow:document.documentElement.scrollWidth-innerWidth,scrollHeight:root.scrollHeight,viewport:root.clientHeight};});
    reports.push({w,h,zoom,section,...summary});if((w===390&&zoom===100)||(w===375&&h===558&&zoom===200))await page.screenshot({path:resolve(out,`${w}-${h}-${zoom}-${section}.png`)});
   }
  }
  console.log(mode,w,h,'errors',errors.length,'remote',remote.length);reports.push({w,h,errors,remote});await page.close();
 }
}finally{await browser?.close();await server.close();await writeFile(resolve(out,'report.json'),JSON.stringify(reports,null,2));}
