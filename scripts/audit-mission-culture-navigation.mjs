/** Real shell and Missions, read-only local responses. Culture/warehouse isolate routing from game writes. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createServer,transformWithOxc} from 'vite';
import tailwindcss from '@tailwindcss/postcss';
import {Launcher} from 'chrome-launcher';
import puppeteer from 'puppeteer-core';
const trackReturn=process.argv.includes('--track-return');
const root=process.cwd(),output=resolve(root,trackReturn?'output/mission-track-return':'output/clarity-lot5/mission-navigation'),port=3557,origin=`http://127.0.0.1:${port}`;
const destinations={
 ...(trackReturn?{'./KqStaffDesk':`import React from'react';export function KqStaffDesk(props){return <section data-staff-fixture><p>Personnel fictif pour contrôler le retour</p><button data-accounting onClick={()=>props.onAccountingChange(true)}>Comptabilité</button></section>}`,
 './KqSocialNetworks':`import React from'react';export function KqSocialNetworks(){return <p data-social-fixture>Communication fictive</p>}`,
 './KqMarketDesk':`import React from'react';export function KqMarketDesk(){return <p data-market-fixture>Commerce fictif</p>}`}:{}),
 './KanabQuestDicePrototype':`import React,{useEffect,useState} from 'react';import {registerNavigationGuard} from '/src/lib/navigation-guard';
 export function KanabQuestDicePrototype(props){const [pending,setPending]=useState(null);useEffect(()=>registerNavigationGuard(action=>{if(window.__blockReturn)setPending(()=>action);else action();}),[]);return <section data-culture-fixture style={{padding:24}}><p>Culture simulée pour vérifier la navigation, sans lancer de partie.</p><p data-prepared>{JSON.stringify(props.initialPreparation??null)}</p><button data-select-run onClick={()=>props.onOpenRun({zoneId:'zone-fixture',runId:'run-fixture'})}>Ouvrir la culture sauvegardée</button><button data-reopen-culture onClick={props.onOpenGame}>Retrouver ma culture</button><button data-choose-cards onClick={()=>props.onPreparationChange?.({deckCodes:['BOTTE-006'],heritageCode:null})}>Choisir mes cartes</button><button data-open-warehouse onClick={()=>props.onOpenWarehouse('zone-fixture')}>Aménager ma zone</button>{pending?<div role="dialog" aria-label="Brouillon à conserver"><p>Confirmation de garde simulée</p><button data-confirm-return onClick={()=>{window.__blockReturn=false;pending();setPending(null);}}>Quitter la préparation</button><button data-cancel-return onClick={()=>setPending(null)}>Rester ici</button></div>:null}</section>}`,
 './KqWarehouseEntry':`import React from 'react';export function KqWarehouseEntry(props){return <section data-warehouse-fixture style={{padding:24}}><p>Entrepôt simulé pour vérifier les retours.</p><button data-open-catalog onClick={()=>props.onOpenShop('LED-500')}>Consulter le matériel</button><p data-catalog>{String(!!props.initialShopOpen)}</p></section>}`,
};
const modules={
 entry:`import React from 'react';import {createRoot} from 'react-dom/client';import '/src/app/globals.css';import {PlacardPlayerShell} from '/src/components/placard/PlacardPlayerShell';import {KQ_MISSION_DEFINITIONS} from '/src/lib/kanab-quest-missions';
 window.__writes=[];window.__blockReturn=false;window.__missionState='ready';const native=fetch;window.fetch=async(input,init={})=>{const url=new URL(String(input),location.href);if(!url.pathname.startsWith('/api/'))return native(input,init);if(init.method&&init.method!=='GET'){window.__writes.push(url.pathname);return Response.json({error:'Read-only fixture'},{status:405});}if(url.pathname==='/api/account/missions')return Response.json({missions:[],pendingRewards:[]});if(url.pathname==='/api/arena/placard/missions')return Response.json({collectionActive:true,missions:KQ_MISSION_DEFINITIONS.map(d=>({...d,claimed:${trackReturn}?d.code==='first-prepared'||(d.code==='first-curing'&&window.__missionState==='claimed'):false,unlocked:d.step===1||(${trackReturn}&&['first-curing','first-transformation'].includes(d.code)),claimable:${trackReturn}&&(d.code==='shop-one'||d.code==='first-curing'&&window.__missionState==='ready'),progress:${trackReturn}&&['first-curing','shop-one'].includes(d.code)?1:0,cardCount:0,rewardAvailable:true,entitlementId:null,packAvailable:false}))});return Response.json({error:'Unexpected fixture API'},{status:404});};createRoot(document.getElementById('root')).render(<PlacardPlayerShell draftOwnerId="mission-routing"/>);`,
 'next/image':`import React from 'react';export default function Image({src,fill,priority,preload,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return <img {...props} src={typeof src==='string'?src:src.src} style={{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}}/>}`,
 'next/link':`import React from 'react';export const useLinkStatus=()=>({pending:false});export default function Link({prefetch,scroll,replace,...props}){return <a {...props}/>}`,
 'next/navigation':`export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push:()=>{},replace:()=>{},back:()=>history.back(),forward:()=>history.forward(),refresh:()=>{}});`,
 'next/dynamic':`import React from 'react';export default function dynamic(loader,options={}){const Component=React.lazy(()=>loader().then(m=>({default:m.default||m})));return props=><React.Suspense fallback={options.loading?<options.loading/>:null}><Component {...props}/></React.Suspense>}`,
 ...Object.fromEntries(Object.entries(destinations).map(([key,value])=>['destination:'+key,value])),
};
const server=await createServer({root,configFile:false,envDir:false,cacheDir:resolve(output,'vite-cache'),publicDir:resolve(root,'public'),optimizeDeps:{...(trackReturn?{noDiscovery:true}:{}),include:['react','react-dom','react-dom/client','react/jsx-runtime','react/jsx-dev-runtime','lucide-react','@vercel/analytics/react','cannon-es','three','@react-three/fiber','three/addons/utils/BufferGeometryUtils.js','three/addons/geometries/RoundedBoxGeometry.js','three/addons/controls/OrbitControls.js']},resolve:{alias:{'@':resolve(root,'src')},dedupe:['react','react-dom']},css:{postcss:{plugins:[tailwindcss({base:root})]}},plugins:[{name:'mission-routing',enforce:'pre',resolveId(id,importer){if(importer?.replaceAll('\\','/').endsWith('/PlacardPlayerShell.tsx')&&id in destinations)return '\0destination:'+id;if(id in modules)return '\0'+id;},async load(id){if(id.startsWith('\0')&&modules[id.slice(1)])return(await transformWithOxc(modules[id.slice(1)],id+'.tsx',{lang:'tsx',jsx:{runtime:'automatic'}})).code;},configureServer(vite){vite.middlewares.use((req,res,next)=>{if(!['/','/arene/placard'].includes(req.url?.split('?')[0]))return next();res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Retour vers Missions</title><style>@font-face{font-family:Display;src:url(/src/app/fonts/BarlowCondensed-Latin-Black.woff2);font-weight:900}@font-face{font-family:Body;src:url(/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2);font-weight:300 700}:root{--font-display:Display;--font-body:Body;--font-sans:Body}body{margin:0}[data-culture-fixture] button,[data-warehouse-fixture] button{display:block;margin:14px 0;min-height:44px}</style><div id="root"></div><script type="module" src="/@id/__x00__entry"></script></html>');});}}],server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null}});
let browser,page;const results=[],errors=[],external=[];
try{
 await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));await page.setRequestInterception(true);page.on('request',r=>{const u=new URL(r.url());if(u.protocol==='data:'||u.origin===origin)void r.continue();else{external.push(r.url());void r.abort();}});
 const visit=async(query)=>{await page.goto(origin+'/arene/placard?'+query,{waitUntil:'networkidle0'});await page.evaluate(()=>document.fonts.ready);};
 const params=()=>new URL(page.url()).searchParams;
 const enter=async(selector)=>{const h=await page.waitForSelector(selector,{visible:true});await h.focus();await page.keyboard.press('Enter');};
 const mission=()=>page.waitForSelector('[data-mission-track="culture"] button');
 const openCulture=async()=>{await mission();await enter('[data-mission-track="culture"] button:not([data-pin-mission])');await page.waitForSelector('[data-culture-fixture]');};
 const noOverflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 if(trackReturn){
  for(const [width,height] of [[320,640],[390,844],[844,390]]){
   await page.setViewport({width,height,isMobile:true,hasTouch:true,isLandscape:width===844});
   await visit('view=missions');
   for(const [track,dest,selector] of [['staff','staff','[data-staff-fixture]'],['social','social','[data-social-fixture]'],['online','market','[data-market-fixture]']]){
    await page.waitForSelector('[data-mission-track]');
    await enter('[data-mission-choose]');await enter('[data-mission-filter="'+track+'"]');
    await enter(`[data-mission-track="${track}"] button:not([data-pin-mission])`);
    await page.waitForSelector(selector,{visible:true});
    assert.equal(params().get('view'),dest);assert.equal(params().get('missionTrack'),track);assert.equal(params().get('from'),'missions');
    if(track==='staff'){await enter('[data-accounting]');await page.waitForFunction(()=>new URLSearchParams(location.search).get('section')==='accounting');assert.equal(params().get('missionTrack'),'staff');}
    await enter('[data-placard-back="missions"]');
    await page.waitForSelector(`[data-mission-track="${track}"]`,{visible:true});assert.equal(params().get('missionTrack'),track);
    await noOverflow();assert.deepEqual(await page.evaluate(()=>window.__writes),[]);
   }
   await page.screenshot({path:resolve(output,'mission-track-'+width+'.png')});
   results.push({width,height,staffAccountingReturn:true,socialReturn:true,commerceReturn:true,correctTrack:true});
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await writeFile(resolve(output,'report.json'),JSON.stringify({results,errors,external},null,2));console.log('Track return passed for Staff, Social and Commerce at three phone formats.');
 }else{
 for(const width of [320,390,1440]){
  await page.setViewport({width,height:900});await visit('view=missions');await openCulture();assert.equal(params().get('from'),'missions');await page.waitForSelector('[data-placard-back="missions"]');await noOverflow();
  await enter('[data-select-run]');await page.waitForFunction(()=>new URLSearchParams(location.search).get('run')==='run-fixture');assert.equal(params().get('from'),'missions');
  await page.reload({waitUntil:'networkidle0'});await page.waitForSelector('[data-placard-back="missions"]');await enter('[data-reopen-culture]');assert.equal(params().get('from'),'missions');
  await page.goBack();await page.waitForFunction(()=>!new URLSearchParams(location.search).has('run'));await page.goForward();await page.waitForFunction(()=>new URLSearchParams(location.search).get('run')==='run-fixture');
  await page.evaluate(()=>{window.__blockReturn=true;});await enter('[data-placard-back="missions"]');await page.waitForSelector('[data-confirm-return]');assert.equal(params().get('view'),'game');await enter('[data-cancel-return]');assert.equal(params().get('view'),'game');
  await enter('[data-placard-back="missions"]');await enter('[data-confirm-return]');await mission();assert.equal(params().get('view'),'missions');await page.waitForFunction(()=>document.activeElement?.textContent==='Mes missions');
  await openCulture();await enter('[data-choose-cards]');await page.waitForFunction(()=>document.querySelector('[data-prepared]').textContent.includes('BOTTE-006'));await enter('[data-open-warehouse]');await page.waitForSelector('[data-warehouse-fixture]');assert.equal(params().get('from'),'game');assert.equal(params().get('fromGame'),'missions');
  await enter('[data-open-catalog]');await page.waitForFunction(()=>document.querySelector('[data-catalog]')?.textContent==='true');assert.equal(params().get('fromGame'),'missions');await page.reload({waitUntil:'networkidle0'});
  await enter('[data-placard-back="game"]');await page.waitForSelector('[data-culture-fixture]');assert.equal(params().get('from'),'missions');assert.equal(await page.$eval('[data-prepared]',e=>e.textContent.includes('BOTTE-006')),true);await noOverflow();await page.screenshot({path:resolve(output,'culture-return-'+width+'.png'),fullPage:true});await enter('[data-placard-back="missions"]');await mission();assert.equal(params().has('fromGame'),false);
  await visit('view=game&zone=direct-zone');await enter('[data-placard-back="workshop"]');await page.waitForSelector('[data-warehouse-fixture]');assert.equal(params().get('zone'),'direct-zone');
  assert.deepEqual(await page.evaluate(()=>window.__writes),[]);results.push({width,missionReturn:true,runSelection:true,reload:true,history:true,guardCancelConfirm:true,equipmentDetour:true,preparationPreserved:true,directCultureReturn:true,noOverflow:true});
 }
 await visit('view=game&from=unrecognized');await page.waitForSelector('[data-placard-back="workshop"]');assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await writeFile(resolve(output,'report.json'),JSON.stringify({results,unknownOrigin:true,errors,external},null,2));console.log('Mission → Culture return passed at 320/390/1440, run selection, equipment detour, reload, history, guarded return and no game writes.');
 }
}catch(error){await page?.screenshot({path:resolve(output,'failure.png'),fullPage:true}).catch(()=>{});throw error;}
finally{const timeout=setTimeout(()=>{browser?.process()?.kill();server.httpServer?.closeAllConnections();},5000);try{await browser?.close();server.httpServer?.closeAllConnections();await server.close();}finally{clearTimeout(timeout);}}
