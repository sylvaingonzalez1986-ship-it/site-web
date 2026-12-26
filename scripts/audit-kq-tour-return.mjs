/** Real village and Commerce with a local staff receipt. No account data or API writes. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createServer, transformWithOxc} from 'vite';
import tailwindcss from '@tailwindcss/postcss';
import {Launcher} from 'chrome-launcher';
import puppeteer from 'puppeteer-core';

const root=process.cwd(), output=resolve(root,'output/tour-return');
const port=Number(process.env.KQ_TOUR_RETURN_PORT??3577), origin=`http://127.0.0.1:${port}`;
const modules={
 entry:`import React from 'react';import {createRoot} from 'react-dom/client';import '/src/app/globals.css';import {PlacardPlayerShell} from '/src/components/placard/PlacardPlayerShell';
import {KqTutorialApiProvider,createKqTutorialApi} from '/src/components/placard/KqTutorialApiContext';
import {writeSylvainState} from '/src/lib/kanab-quest-sylvain-guide';
import {createKqStaffState,projectKqStaffSnapshot} from '/src/lib/kanab-quest-staff';
import {createKqOperationsLesson,applyKqOperationsRequest} from '/src/lib/kanab-quest-operations-lesson';
const q=new URLSearchParams(location.search), owner=q.get('owner')??'fixture', kind=q.get('fixture')??'completed';
const now='2026-12-05T12:00:00Z', state=createKqStaffState(now);
if(kind !=='empty') state.tasks.push({id:'leg-1', employeeId:'player',kind:'sales',skill:'sales',cityId:'rennes',hours:2,
startedAt:'2026-12-05T09:00:00Z',completesAt:'2026-12-05T11:00:00Z',day:1,status:kind==='running'?'running':'completed',trainingCostCents:0,skillLevel:1,
tour:{id:'tour-rennes',part:1,parts:1,hotel:null,steps:[],appointments:[]},result:{version:1,salesAttempts:2,partnersGained:1,tourVisits:[{number:1,success:true,shopId:'rennes:1'},{number:2,success:false}]}});
state.prospecting={rennes:1};
const staff=projectKqStaffSnapshot({state,revision:0,serverNow:now,cashCents:50000,context:{businessStartedAt:now,reputation:0,instagramFollowers:0,shopPartners:1,activeRuns:[],processingBatches:[],supplierInvoices:[],trimLots:[]}});
let lesson=createKqOperationsLesson('market');window.requests=[];
const api={...createKqTutorialApi(async(input,init={})=>{const url=new URL(String(input),location.origin),method=init.method??'GET';window.requests.push({path:url.pathname,method});
if(method!=='GET')return Response.json({error:'Recette en lecture seule'},{status:405});
if(url.pathname.endsWith('/staff'))return Response.json(staff);
if(url.pathname.endsWith('/equipment'))return Response.json({activeRun:false,cashCents:50000,readyLotCount:0,availableFlowerCount:0});
if(url.pathname.endsWith('/storage'))return Response.json({lots:[],serverNow:now});
try{const result=applyKqOperationsRequest(lesson,{path:url.pathname+url.search,method});lesson=result.state;return Response.json(result.payload);}catch{return Response.json({});}}),isTutorial:false};
localStorage.setItem('kq:beta-notice:dismissed:v1','1');
writeSylvainState(localStorage,owner,{mode:'off',completed:[],skipped:[],selected:null});
createRoot(document.getElementById('root')).render(<KqTutorialApiProvider api={api}><PlacardPlayerShell draftOwnerId={owner} connectionKey="fixture-visit"/></KqTutorialApiProvider>);`,
 'arena-journey-stub': `export function ArenaJourneyEntry(){return null;}`,
 'next/image':`import React from 'react';export default function Image({src,fill,priority,preload,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return <img {...props} src={typeof src==='string'?src:src.src} style={{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}}/>}`,
 'next/link':`import React from 'react';export const useLinkStatus=()=>({pending:false});export default function Link({prefetch,scroll,replace,...props}){return <a {...props}/>}`,
 'next/navigation':`export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push:()=>{},replace:()=>{},back:()=>history.back(),forward:()=>history.forward(),refresh:()=>{}});`,
 'next/dynamic':`import React from 'react';export default function dynamic(loader,options={}){const Component=React.lazy(()=>loader().then(m=>({default:m.default||m})));return props=><React.Suspense fallback={options.loading?<options.loading/>:null}><Component {...props}/></React.Suspense>}`,
};
const server=await createServer({root,configFile:false,envDir:false,cacheDir:resolve(output,'vite-cache'),publicDir:resolve(root,'public'),optimizeDeps:{noDiscovery:true,include:['react','react-dom','react-dom/client','react/jsx-runtime','react/jsx-dev-runtime','lucide-react','@react-three/fiber','three','three/addons/controls/OrbitControls.js','three/addons/utils/BufferGeometryUtils.js']},resolve:{alias:{'@':resolve(root,'src')},dedupe:['react','react-dom']},css:{postcss:{plugins:[tailwindcss({base:root})]}},plugins:[{name:'tour-return',enforce:'pre',resolveId(id){if(id.endsWith('/ArenaJourneyEntry'))return '\0arena-journey-stub';if(id in modules)return '\0'+id},async load(id){if(id.startsWith('\0')&&modules[id.slice(1)])return(await transformWithOxc(modules[id.slice(1)],id+'.tsx',{lang:'tsx',jsx:{runtime:'automatic'}})).code},configureServer(vite){vite.middlewares.use((req,res,next)=>{if(!['/','/arene/placard'].includes(req.url?.split('?')[0]))return next();res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Recette retour de tournée</title><style>:root{--font-display:Impact;--font-body:Arial;--font-sans:Arial}body{margin:0}</style><div id="root"></div><script type="module" src="/@id/__x00__entry"></script></html>')})}}],server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null}});

let browser;
const errors=[], networkWrites=[], results=[];
try {
  await mkdir(output,{recursive:true});
  await server.listen();
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH || Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu','--enable-unsafe-swiftshader']});
  const page=await browser.newPage();
  page.setDefaultTimeout(90000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.setRequestInterception(true);
  page.on('request',req=>{
    const url=new URL(req.url());
    if(url.protocol==='data:'||url.protocol==='blob:')return void req.continue();
    if(url.origin!==origin)return void req.abort();
    if(!['GET','HEAD'].includes(req.method())){networkWrites.push(url.pathname);return void req.abort();}
    if(url.pathname.startsWith('/api/'))return void req.respond({status:200,contentType:'application/json',body:'{}'});
    void req.continue();
  });
  const visit=async query=>page.goto(origin+'/arene/placard?'+query,{waitUntil:'domcontentloaded'});
  for(const [width,height,touch] of [[320,680,true],[390,740,true],[844,390,true],[1440,900,false]]){
    await page.setViewport({width,height,isMobile:touch,hasTouch:touch});
    await visit('owner=fixture-'+width);
    await page.waitForSelector('[data-tour-return]',{visible:true});
    assert.match(await page.$eval('[data-tour-return]',e=>e.textContent),/Rennes.*1 nouveau contact.*2 rendez-vous/);
    assert.equal(await page.$('[data-world-objective]'),null);
    const geometry=await page.$eval('[data-tour-return]',node=>{
      const a=node.getBoundingClientRect(), b=document.querySelector('[data-team-panel]')?.getBoundingClientRect();
      return {within:a.left>=0&&a.right<=innerWidth+1&&a.bottom<=innerHeight+1, overlaps:!!b&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top,
        controls:[...node.querySelectorAll('button')].map(button=>button.getBoundingClientRect().height)};
    });
    assert.ok(geometry.within);assert.equal(geometry.overlaps,false);assert.ok(geometry.controls.every(h=>h>=44));
    await page.screenshot({path:resolve(output,'retour-'+width+'.png')});
    if(touch)await page.tap('[data-tour-return] button:last-child');
    else{await page.focus('[data-tour-return] button:last-child');await page.keyboard.press('Enter');}
    await page.waitForSelector('[data-selected-tour="tour-rennes"]',{visible:true});
    assert.match(await page.$eval('[data-selected-tour] [data-tour-visual-receipt]',e=>e.textContent),/Rendez-vous 1 : .*Proposer un lot.*Rendez-vous 2 : Pas de contrat/);
    assert.equal(await page.$eval('[data-selected-tour]',e=>e.querySelector('a').getAttribute('href')),'/arene/placard?view=market&section=sales&contact=rennes%3A1');
    assert.deepEqual(await page.evaluate(()=>window.requests.filter(r=>r.method!=='GET')),[]);
    await visit('owner=fixture-'+width);
    await page.waitForSelector('[data-team-panel]');
    assert.equal(await page.$('[data-tour-return]'),null);
    results.push({width,touch,exactReceipt:true,withinViewport:true,teamVisible:true,persistedDismissal:true});
  }
  for(const fixture of ['empty','running']){
    await visit('owner=fixture-'+fixture+'&fixture='+fixture);
    await page.waitForSelector('[data-team-panel]');
    assert.equal(await page.$('[data-tour-return]'),null);
  }
  await visit('owner=fixture-close');
  await page.waitForSelector('[data-tour-return]',{visible:true});
  await page.click('[aria-label="Masquer le retour de tournée"]');
  await page.waitForSelector('[data-tour-return]',{hidden:true});
  await page.waitForFunction(()=>document.activeElement?.hasAttribute('data-village-objective-trigger'));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForSelector('[data-team-panel]');
  assert.equal(await page.$('[data-tour-return]'),null);
  assert.deepEqual(errors,[]);assert.deepEqual(networkWrites,[]);
  await writeFile(resolve(output,'report.json'),JSON.stringify({results,empty:true,running:true,dismissFocus:true,errors,networkWrites},null,2));
  console.log(JSON.stringify({results,errors,networkWrites}));
}finally{await browser?.close();server.httpServer?.closeAllConnections();await server.close();}
