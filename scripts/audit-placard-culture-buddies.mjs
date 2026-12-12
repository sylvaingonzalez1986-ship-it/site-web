/** Real player Shell; all culture, collection and warehouse data stay in memory. */
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer, transformWithOxc } from 'vite';
import tailwindcss from '@tailwindcss/postcss';
import { Launcher } from 'chrome-launcher';
import puppeteer from 'puppeteer-core';

const mulchScope = process.argv.includes('--mulch-scope');
const shopScope = process.argv.includes('--shop-scope');
const junction = mulchScope || shopScope || process.argv.includes('--junction');
const unified = mulchScope || junction || process.argv.includes('--unified');
const unifiedSmoke = unified && process.argv.includes('--smoke');
const root = process.cwd(), output = resolve(root, mulchScope ? 'output/recette-paillages-npk' : shopScope ? 'output/recette-boutique-zone' : junction ? 'output/recette-jonction-bacs' : unified ? 'output/entrepot-unifie' : 'output/placard-culture-buddies');
const port = Number(process.env.KQ_CULTURE_BUDDIES_PORT ?? 3431), origin = `http://127.0.0.1:${port}`;
const preview = process.argv.includes('--preview');
const zonesOnly = process.argv.includes('--zones-only');
const productionOnly = process.argv.includes('--production-only');
const equipmentOnly = process.argv.includes('--equipment-only');
const reportFile = equipmentOnly ? 'production-equipment-report.json' : productionOnly ? 'production-report.json' : zonesOnly ? 'zones-report.json' : 'report.json';
const entry = `
import React from'react';import{createRoot}from'react-dom/client';import'/src/app/globals.css';
import{PlacardPlayerShell}from'/src/components/placard/PlacardPlayerShell';
import{KqTutorialApiProvider,createKqTutorialApi}from'/src/components/placard/KqTutorialApiContext';
import{createReleveCultureTransport}from'/src/lib/kanab-quest-releve-culture';
import{KQ_WAREHOUSE_PREPARATION_CATALOG,getKqWarehouseInputPack}from'/src/lib/kanab-quest-warehouse-preparations';
import{getReleveNativeWarehouse}from'/src/lib/kanab-quest-releve-warehouse';
import{createKqReleveProduction,applyKqReleveProductionAction,suggestKqRelevePlan}from'/src/lib/kanab-quest-releve-production';
import{createKqOperationsLesson,getKqOperationsEquipment}from'/src/lib/kanab-quest-operations-lesson';
import{createKqStaffState,projectKqStaffSnapshot}from'/src/lib/kanab-quest-staff';
const scenario=new URLSearchParams(location.search).get('scenario')||sessionStorage.getItem('fixture-scenario')||'single';sessionStorage.setItem('fixture-scenario',scenario);
if(!new URLSearchParams(location.search).has('view'))history.replaceState(null,'','?scenario='+scenario+'&view=game&campaign=1');
let production=createKqReleveProduction();production.recentBuddieCodes=[];
if(scenario==='no-zones')production.revision=1;
const act=action=>production=applyKqReleveProductionAction(production,action);
if(scenario!=='no-zones'){act({type:'draft',warehouse:suggestKqRelevePlan(production,['multi','paused','rotation','active-two','autonomous','autonomous-paused','autonomous-released','autonomous-unassigned'].includes(scenario)?2:1)});act({type:'save-plan'});}
for(let index=0;index<3;index++)act({type:'reveal-buddie'});
if(scenario!=='no-zones'&&scenario!=='unassigned'){production.warehouse.zones.forEach((zone,index)=>act({type:'assign',zoneId:zone.id,buddieCode:production.ownedBuddies[index]}));act({type:'save-plan'});}
if(scenario==='autonomous-unassigned'||scenario==='autonomous-only'){delete production.warehouse.zones[0].buddieCode;production.draftWarehouse=structuredClone(production.warehouse);}
if(scenario==='rotation')production.recentBuddieCodes=[production.ownedBuddies[0],production.ownedBuddies[2]];
if(scenario==='paused'){production.warehouse.zones[1].active=false;production.draftWarehouse=structuredClone(production.warehouse);}
if(${unified}&&production.warehouse.zones.length){
 const warehouse=structuredClone(production.warehouse);
 warehouse.zones=warehouse.zones.map(zone=>({...zone,optionCodes:[...(zone.optionCodes??[]).filter(code=>!code.startsWith('SIM-SUBSTRATE-')),'SIM-SUBSTRATE-01']}));
 act({type:'draft',warehouse});act({type:'save-plan'});
}
if(scenario==='active'||scenario==='active-two')act({type:'launch'});
const supplyCode='CARE-ORGANIC-FEED', supplyPack=getKqWarehouseInputPack(supplyCode), paid=new Set();
let stock=0;
window.__stock=()=>({stock,debits:paid.size,cash:production.cashCents});
const initial=structuredClone(production),lesson=createKqOperationsLesson('market');
const control={warehouseMode:scenario==='warehouse-error'?'error':scenario==='warehouse-malformed'?'malformed':'known',collectionMode:scenario==='collection-pending'?'pending':scenario==='collection-error'?'error':'known',rotationUnknown:scenario==='rotation-unknown',patchMode:'known',energyPending:false};
control.productionReservation=scenario.startsWith('autonomous')&&scenario!=='autonomous-released'?{zoneId:production.warehouse.zones[0].id,enabled:scenario!=='autonomous-paused',equipmentEditable:!['autonomous-paused','autonomous-busy'].includes(scenario)}:null;
const deferred=[],patchReceipts=new Map();window.__calls=[];window.__unexpected=[];window.__appliedPatches=0;
const transport=createReleveCultureTransport({getState:()=>production,setState:next=>production=next});
const response=(body,status=200)=>Response.json(body,{status});
const request=async(input,init={})=>{
 const url=new URL(typeof input==='string'?input:input.url,location.origin),path=url.pathname,method=init.method??'GET',body=init.body?JSON.parse(init.body):null;
 window.__calls.push({path,method,body});
 if(method!=='GET'&&!(method==='PATCH'&&path.endsWith('/warehouse'))&&!(method==='POST'&&(path.endsWith('/runs')||${junction}&&path.endsWith('/warehouse/preparations')))){window.__unexpected.push({path,method,body});return response({error:'Action hors périmètre de la recette.'},403);}
 if(${unified}&&path.endsWith('/warehouse/medium')){
  const zones=production.warehouse.zones.map(zone=>({id:zone.id,name:zone.name,area:zone.width*zone.height,woodBed:true,running:scenario==='active'||scenario==='active-two'}));
  const population={points:2,status:'steady',capacity:3};
  const beds=Object.fromEntries(zones.map(zone=>[zone.id,{area:zone.area,volumeMl:zone.area*250000,revision:1,cycles:0,covered:true,worms:true,springtails:true,reserve:3,careDue:false,feedReadyAt:null,colonies:{worms:population,springtails:population,woodlice:population,decomposers:{fungi:'active'}}}]));
  const mulch=!!${mulchScope}&&['active','active-two'].includes(scenario), ref={n:0,p:0,k:0};
  const mulchOptions=mulch?Object.fromEntries(['residues','leaves','straw','chips','jute'].map(code=>[code,
   {priceCents:500,collectMinutes:null,days:10,slow:12,matter:2,food:2,nutrients:ref}])):undefined;
  if(mulch)Object.assign(beds[zones[0].id],{mulch:{code:'straw',since:new Date(production.clock).toISOString(),
   until:new Date(production.clock+600000).toISOString(),active:true},
   mulchNutrients:{layer:{decomposedPercent:50,released:{n:0,p:0,k:6},remaining:{n:2,p:2,k:3}},returned:{n:1,p:2,k:7}}});
  return response({zones,lots:[],inventory:{},rules:{ingredients:{},recipes:{},mlPerM2:250000,maxBatches:1},cashCents:production.cashCents,livingSoil:{beds,mlPerM2:250000,requiredZoneIds:zones.map(zone=>zone.id),wormPriceCents:750,compostFree:0,mulchOptions}});
 }
 if(${unified}&&path.endsWith('/warehouse/preparations')){
  const empty={completedAt:null,expiresAt:null,pending:null};
  if(method==='POST'){
   if(body.action!=='purchasePack'||body.code!==supplyCode||body.expectedCents!==725||body.quantity!==1||body.runId||body.zoneId||!body.requestKey)return response({error:'Commande fictive inattendue.'},400);
   if(!paid.has(body.requestKey)){paid.add(body.requestKey);stock+=supplyPack.chargesPerPack;production.cashCents-=725;}
  }
  return Response.json({serverNow:new Date(production.clock).toISOString(),cashCents:production.cashCents,quoteKey:'unified-test',
   items:${junction}?[{...KQ_WAREHOUSE_PREPARATION_CATALOG[supplyCode],code:supplyCode,...supplyPack,packPriceCents:725,availableQuantity:stock,reservedQuantity:0}]:[],
   runs:[],programs:[],coverage:[],cleaning:{vacuum:empty,mop:empty},entranceAirlock:false},
   {headers:{'X-Kq-Preparation-Account':'jonction-fictive'}});

 }
 if(${unified}&&path.endsWith('/warehouse/care-orders'))return response({serverNow:new Date(production.clock).toISOString(),needs:[],missions:[],programs:[],network:{stations:[],zones:[],cycles:[],history:[],nutritionStock:{},cashCents:production.cashCents}});
 if(path.endsWith('/equipment'))return response({...getKqOperationsEquipment(lesson),routePlan:null,strength:null});
 if(path.endsWith('/staff')){const now=new Date().toISOString();return response(projectKqStaffSnapshot({state:createKqStaffState(now),revision:0,serverNow:now,cashCents:production.cashCents,context:{businessStartedAt:now,reputation:0,instagramFollowers:0,shopPartners:0,activeRuns:[],processingBatches:[],supplierInvoices:[],trimLots:[]}}));}
 if(path.endsWith('/contracts'))return response({error:'Contrat hors périmètre de la recette.'},404);
 if(path.endsWith('/boosters')||path.endsWith('/missions'))return response({error:'Récompense hors périmètre de la recette.'},503);
 if(path.endsWith('/bootstrap')||path.endsWith('/collection')){
  if(control.collectionMode==='pending')await new Promise(done=>deferred.push(done));
  if(control.collectionMode==='error')return response({error:'Collection momentanément indisponible.'},503);
  const received=await transport(input,init),payload=await received.json();
  if(control.rotationUnknown){payload.buddieRotation=null;if(payload.playerSession)payload.playerSession.buddieRotation=null;}
  return response(payload,received.status);
 }
 if(path.endsWith('/energy')&&control.energyPending)await new Promise(done=>deferred.push(done));
 if(path.endsWith('/warehouse')){
  if(method==='GET'){
   if(control.warehouseMode==='error')return response({error:'Plan momentanément indisponible.'},503);
   if(control.warehouseMode==='malformed')return response({state:null,revision:null});
   return response({...getReleveNativeWarehouse(production),productionReservation:control.productionReservation});
  }else{
   const cached=patchReceipts.get(body.requestKey);
   if(cached){if(JSON.stringify(cached.body)!==JSON.stringify(body))throw new Error('Request key reused for a different warehouse update');return response({...getReleveNativeWarehouse(production),receipt:{...cached.payload.receipt,replayed:true}});}
   if(control.patchMode==='pending')await new Promise(done=>deferred.push(done));
   if(control.patchMode==='503'){control.patchMode='known';return response({error:'Enregistrement momentanément indisponible.'},503);}
   if(control.patchMode==='409'){control.patchMode='known';production.revision++;production.warehouse.zones[0].name='Zone renommée ailleurs';production.draftWarehouse=structuredClone(production.warehouse);return response({error:'Ce plan a changé. Actualise avant de continuer.'},409);}
   const received=await transport(input,init),payload=await received.json();
   if(received.ok){payload.receipt={requestKey:body.requestKey,revision:payload.revision,investmentCents:0,creditUsedCents:0,chargedCents:0,replayed:false};window.__appliedPatches++;patchReceipts.set(body.requestKey,{body,payload});if(control.patchMode==='lost'){control.patchMode='known';throw new TypeError('Connexion interrompue après enregistrement.');}}
   return response({...payload,productionReservation:control.productionReservation},received.status);
  }
 }
 const received=await transport(input,init);if(!received.ok)window.__unexpected.push({path,method,status:received.status});return received;
};
const originalFetch=window.fetch.bind(window);window.fetch=(input,init)=>new URL(typeof input==='string'?input:input.url,location.origin).pathname.startsWith('/api/')?request(input,init):originalFetch(input,init);
const api=createKqTutorialApi(request,{nativeWarehouse:true});api.isTutorial=false;
window.__fixture=()=>structuredClone({scenario,initial,production,warehouse:getReleveNativeWarehouse(production),control});
window.__control={set:(key,value)=>control[key]=value,externalAssignment:()=>{production.revision++;production.warehouse.zones[0].buddieCode=production.ownedBuddies[2];production.draftWarehouse=structuredClone(production.warehouse);},resolve:()=>{control.collectionMode='known';control.energyPending=false;control.patchMode='known';deferred.splice(0).forEach(done=>done());},notify:name=>api.notify(name)};
createRoot(document.getElementById('root')).render(<KqTutorialApiProvider api={api}><aside className="fixture-tools"><strong>Démo locale · choisir ses Buddies dans Culture</strong><p>Compte et données fictifs en mémoire.</p><select aria-label="Scénario local" value={scenario} onChange={event=>location.href='/?scenario='+event.target.value}>{['single','multi','unassigned','rotation','rotation-unknown','collection-error','warehouse-error','no-zones','active'].map(value=><option key={value}>{value}</option>)}</select></aside><PlacardPlayerShell draftOwnerId="culture-buddies-local-fixture"/></KqTutorialApiProvider>);
`;
const modules = {
  entry,
  'warehouse-assets': `export default ${await readFile(resolve(root, 'public/placard/warehouse-v2/manifest.json'), 'utf8')};`,
  'next/image': `import React from'react';export default function Image({src,fill,priority,preload,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return <img {...props} src={typeof src==='string'?src:src.src} style={{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}}/>}`,
  'next/link': `import React from'react';export const useLinkStatus=()=>({pending:false});export default function Link({prefetch,scroll,replace,...props}){return <a {...props}/>}`,
  'next/navigation': `export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push:()=>{},replace:()=>{},refresh:()=>{}});`,
  'next/dynamic': `import React from'react';export default function dynamic(loader,options={}){const C=React.lazy(()=>loader().then(m=>({default:m.default||m})));return props=><React.Suspense fallback={options.loading?<options.loading/>:null}><C {...props}/></React.Suspense>}`,
  '@/context/CartContext': `export const useCart=()=>({user:{id:'00000000-0000-4000-8000-000000000099'},isAuthenticated:true,authLoading:false,refreshSession:async()=>{}});`,
};
const fonts = `@font-face{font-family:Display;src:url('/src/app/fonts/BarlowCondensed-Latin-Black.woff2');font-weight:900}@font-face{font-family:Body;src:url('/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2');font-weight:300 700}:root{--font-display:Display;--font-body:Body;--font-sans:Body}body{margin:0;background:#fff1d6}.fixture-tools{padding:12px 18px;font:12px Body;background:#182b24;color:#fff1d6}.fixture-tools p{margin:5px 0}.fixture-tools select{color:#172923;background:#fff1d6;padding:4px 8px}`;
const server = await createServer({ root, configFile: false, envDir: false, cacheDir: resolve(output, 'vite-cache'), publicDir: resolve(root, 'public'),
  optimizeDeps: { include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'lucide-react', '@3d-dice/dice-box-threejs', '@vercel/analytics/react', 'cannon-es', 'three', '@react-three/fiber', 'three/addons/utils/BufferGeometryUtils.js', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/controls/OrbitControls.js'] },
  resolve: { alias: { '@': resolve(root, 'src') }, dedupe: ['react', 'react-dom'] }, css: { postcss: { plugins: [tailwindcss({ base: root })] } },
  plugins: [{ name: 'culture-buddies-audit', enforce: 'pre', resolveId(id) { if (id.endsWith('/public/placard/warehouse-v2/manifest.json')) return '\0warehouse-assets'; if (id in modules) return '\0' + id; },
    async load(id) { if (id.startsWith('\0') && modules[id.slice(1)]) return (await transformWithOxc(modules[id.slice(1)], id + '.tsx', { lang: 'tsx', jsx: { runtime: 'automatic' } })).code; },
    configureServer(vite) { vite.middlewares.use((req, res, next) => { if (!['/','/arene/placard'].includes(req.url?.split('?')[0])) return next(); res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>Buddies · démo locale</title><style>${fonts}</style><div id="root"></div><script type="module" src="/@id/__x00__entry"></script></html>`); }); },
  }], server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null },
});
const results = [], errors = [], forbiddenRequests = [], unexpectedRequests = [];
let browser, page;
await mkdir(output, { recursive: true }); await server.listen();
if (preview) {
  console.log(`Local culture Buddies demo: ${origin} (PID ${process.pid}). In-memory data only.`);
  await new Promise(resolveStop => { const stop = () => { void server.close().then(resolveStop); }; process.once('SIGINT', stop); process.once('SIGTERM', stop); });
} else try {
  browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || Launcher.getInstallations()[0], headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  page = await browser.newPage(); page.setDefaultTimeout(30000); page.setDefaultNavigationTimeout(120000);
  page.on('pageerror', error => errors.push(error.message));
  await page.setRequestInterception(true); page.on('request', request => { const url = new URL(request.url()); if (['data:', 'blob:'].includes(url.protocol)) return void request.continue(); if (url.origin !== origin || url.pathname.startsWith('/api/')) { forbiddenRequests.push(request.url()); return void request.abort(); } void request.continue(); });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (mulchScope) {
    for(const [width,height] of [[320,740],[390,844],[844,390]]){
      await page.setViewport({width,height,isMobile:true,hasTouch:true});
      await page.goto(origin+'/arene/placard?scenario=active-two&view=workshop',{waitUntil:'domcontentloaded'});
      const tap=async(sel)=>(await page.waitForSelector(sel,{visible:true})).tap();
      await tap('[data-plan-crop-hit="culture-1"]');
      await tap('[data-zone-section=soil]');
      assert.match(await page.$eval('[data-bed-open-mulch]',el=>el.textContent),/Décomposé à 50 %/);
      await tap('[data-bed-open-mulch]');
      await tap('[data-mulch-nutrients] summary');
      const detail=await page.$eval('[data-mulch-nutrients]',el=>({body:el.innerText,fit:el.scrollWidth<=el.clientWidth+1}));
      assert.equal(detail.fit,true);
      assert.match(detail.body,/Ce paillage a rendu : Azote 0 · Phosphore 0 · Potassium 6/);
      assert.match(detail.body,/Reste à libérer : Azote 2 · Phosphore 2 · Potassium 3/);
      assert.match(detail.body,/Total restitué au bac depuis le début du suivi : Azote 1 · Phosphore 2 · Potassium 7/);
      assert.deepEqual(await page.evaluate(()=>window.__calls.filter(call=>call.method!=='GET')),[]);
      await page.$eval('[data-mulch-nutrients]',el=>el.scrollIntoView({block:'center'}));
      await page.screenshot({path:resolve(output,`paillage-${width}.png`)});
      results.push({width,height,progress:50,released:'0/0/6',remaining:'2/2/3',fit:true,networkWrites:0});
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(forbiddenRequests,[]);
    await writeFile(resolve(output,'report.json'),JSON.stringify({ok:true,results,errors,forbiddenRequests},null,2));
  } else if (shopScope) {
    for (const [width,height] of [[320,740],[390,844],[844,390]]) {
      const touch=async sel=>(await page.waitForSelector(sel,{visible:true})).tap();
      const zone='dialog[data-warehouse-unified-zone="culture-1"][open]';
      const local='dialog[data-shop-zone="culture-1"][open]';
      const general='dialog[data-warehouse-shop][open]:not([data-shop-zone])';
      await page.setViewport({width,height,isMobile:true,hasTouch:true});
      await page.goto(origin+'/arene/placard?scenario=active-two&view=workshop',{waitUntil:'domcontentloaded'});
      await touch('[data-plan-crop-hit="culture-1"]');
      await touch(zone+' [data-zone-section=equipment]');
      await touch(zone+' [data-warehouse-zone-action=furnish]');
      await page.waitForSelector(local);
      const opts=target=>page.$$eval(target+' select option',items=>items.map(item=>item.value));
      assert.deepEqual(await opts(local),['substrate','lighting','climate','control']);
      assert((await page.$eval(local+' h2',node=>node.textContent)).includes('Zone 01'));
      for(const value of ['substrate','climate','control','lighting']){
        await page.select(local+' select',value);
        const codes=await page.$$eval(local+' [data-warehouse-shop-product]',nodes=>nodes.map(node=>node.dataset.warehouseShopProduct));
        assert(codes.length>0);
        if(value==='substrate')assert.deepEqual(codes,['SIM-SUBSTRATE-01']);
        assert(!codes.some(code=>/^(PARTITION|SIM-(AIR|WATER|NUTRI|HYGIENE|LOGISTICS|SECURITY))/.test(code)));
      }
      await page.screenshot({path:resolve(output,'zone-'+width+'.png')});
      await touch(local+' [aria-label="Fermer le catalogue"]');
      await touch(zone+' > header button');
      await touch('[data-warehouse-general-shop]');
      await page.waitForSelector(general);
      const generalOpts=await opts(general);
      for(const value of ['water','nutrition','air','hygiene','logistics','security','drying','storage'])assert(generalOpts.includes(value),value);
      assert((await page.$eval(general+' h2',node=>node.textContent)).includes('Boutique de l’Entrepôt'));
      await page.select(general+' select','nutrition');
      await page.waitForSelector(general+' [data-warehouse-buy-pack="CARE-ORGANIC-FEED"]',{visible:true});
      await touch(general+' [aria-label="Fermer le catalogue"]');
      await page.waitForSelector(general,{hidden:true});
      assert.equal(await page.evaluate(()=>window.__calls.filter(x=>x.method!=='GET').length),0);
      results.push({width,height,zoneDepartments:await Promise.resolve(['substrate','lighting','climate','control']),generalDepartments:generalOpts,navigationWrites:0});
      console.log('PASS boutique de zone '+width+'×'+height);
    }
    assert.deepEqual(errors,[]); assert.deepEqual(forbiddenRequests,[]);
    await writeFile(resolve(output,'report.json'),JSON.stringify({ok:true,results,errors,forbiddenRequests},null,2));
  } else if (junction) {
    const care=id=>'dialog[data-warehouse-unified-zone="'+id+'"][open] [data-zone-care-panel="'+id+'"]';
    const sheet=id=>'dialog[data-warehouse-unified-zone="'+id+'"][open]';
    const code='CARE-ORGANIC-FEED', purchase='[data-warehouse-buy-pack="'+code+'"]';
    const read=()=>page.evaluate(()=>window.__stock());
    for (const [width,height] of [[390,844],[844,390]]) {
      const tap=async sel=>(await page.waitForSelector(sel,{visible:true})).tap();
      const caseId=id=>'button[data-plan-crop-hit="'+id+'"]';
      const open=async id=>{await tap(caseId(id));await tap(sheet(id)+' [data-zone-section=care]');};
      const dismiss=async id=>{await tap(sheet(id)+' > header button');await page.waitForSelector(sheet(id),{hidden:true});
        await page.waitForFunction(id=>['data-plan-crop-hit','data-grow-pick'].some(key=>document.activeElement?.getAttribute(key)===id),{},id);};
      const catalog=async id=>{await tap(care(id)+' [data-zone-intrants] > summary');await tap(care(id)+' [data-zone-restock] > summary');await page.waitForSelector(care(id)+' [data-supply-stock]',{visible:true});};
      await page.setViewport({width,height,isMobile:true,hasTouch:true});
      await page.goto(origin+'/arene/placard?scenario=active-two&view=workshop',{waitUntil:'domcontentloaded'});
      const a='culture-1',b='culture-2',before=await page.waitForFunction(()=>window.__stock?.());
      const initial=await before.jsonValue();
      await open(a); await catalog(a);
      assert.equal(await page.$eval(care(a)+' [data-supply-stock]', el=>el.dataset.supplyStock),'0');
      await tap(care(a)+' [data-zone-restock] > summary');
      await page.waitForSelector(purchase,{hidden:true});
      assert.deepEqual(await read(),initial);
      await tap(care(a)+' [data-zone-restock] > summary');
      await tap(care(a)+' '+purchase+':enabled');
      await page.waitForFunction(()=>window.__stock().debits===1);
      await page.waitForFunction(()=>[...document.querySelectorAll('[data-warehouse-supply] [role=status]')].some(el=>el.textContent.includes('ajoutées au stock')));
      const after=await read();
      assert.equal(initial.cash-after.cash,725);
      assert(after.stock>0);
      assert.equal(await page.$$eval('dialog[open]',els=>els.length),1);
      await page.screenshot({path:resolve(output,'reserve-'+width+'.png')});
      await dismiss(a);
      await open(b); await catalog(b);
      assert.equal(await page.$eval(care(b)+' [data-supply-stock]', el=>Number(el.dataset.supplyStock)),after.stock);
      await dismiss(b);
      await open(a); await catalog(a);
      assert.equal(await page.$eval(care(a)+' [data-supply-stock]', el=>Number(el.dataset.supplyStock)),after.stock);
      await dismiss(a);
      const posts=await page.evaluate(()=>window.__calls.filter(call=>call.method!=='GET'));
      assert.equal(posts.length,1); assert.equal(posts[0].body.action,'purchasePack');
      results.push({width,height,firstZone:a,secondZone:b,debits:1,charges:after.stock,returnedToEachCase:true,automaticTreatments:0});
      console.log('PASS bac A → achat → bac B → bac A '+width+'×'+height);
    }
    assert.deepEqual(errors,[]); assert.deepEqual(forbiddenRequests,[]);
    await writeFile(resolve(output,'report.json'),JSON.stringify({ok:true,results,errors,forbiddenRequests},null,2));
  } else if (unified) {
    const sheet = 'dialog[data-warehouse-unified-zone="culture-1"][open]';
    const target = 'button[data-plan-crop-hit="culture-1"]';
    for (const [width, height] of (unifiedSmoke ? [[844,390]] : [[320,740],[390,844],[667,375],[844,390],[1440,900]])) {
      const touch = width < 1000;
      await page.setViewport({ width, height, isMobile: touch, hasTouch: touch });
      await page.goto(origin+'/arene/placard?scenario=active&view=workshop',{waitUntil:'domcontentloaded'});
      const hit = await page.waitForSelector(target,{visible:true});
      if (touch) await hit.tap(); else { await hit.focus(); await page.keyboard.press('Enter'); }
      const crop = sheet+' [data-zone-culture-panel] [data-culture-run]';
      await page.waitForSelector(crop,{visible:true});
      assert.equal(await page.$eval(crop, node=>node.dataset.cultureZone),'culture-1');
      assert(!new URL(page.url()).searchParams.has('run'));
      assert.equal(await page.$(sheet+' [data-culture-room]'),null);
      assert.equal(await page.$$eval('dialog[open]',nodes=>nodes.length),1);
      const dimensions=await page.$eval(sheet,node=>{
        const body=node.querySelector('[data-app-dialog-body]'), close=node.querySelector(':scope > header button');
        return [node.scrollWidth<=node.clientWidth+1,body.scrollWidth<=body.clientWidth+1,close.getBoundingClientRect().height>=44];
      });
      assert.deepEqual(dimensions,[true,true,true]);
      await page.screenshot({path:resolve(output,'culture-'+width+'.png')});
      await page.click(sheet+' [data-zone-section=equipment]');
      await page.waitForSelector(sheet+' [data-warehouse-zone-action=furnish]',{visible:true});
      await page.click(sheet+' [data-zone-section=soil]');
      await page.waitForSelector(sheet+' [data-zone-soil-panel] [data-bed-aquarium] [data-live-worms]',{visible:true});
      await page.screenshot({path:resolve(output,'sol-vivant-'+width+'.png')});
      assert.equal(await page.$$eval('dialog[open]',nodes=>nodes.length),1);
      await page.click(sheet+' [data-zone-section=care]');
      const care=sheet+' [data-zone-care-panel="culture-1"]';
      await page.waitForSelector(care,{visible:true});
      assert.equal(await page.$$eval('dialog[open]',nodes=>nodes.length),1);
      const intrants=await page.waitForSelector(care+' [data-zone-intrants] > summary',{visible:true});
      await intrants.click();
      assert(await page.$eval(care+' [data-zone-intrants]',node=>node.open));
      await page.click(sheet+' [data-zone-section=soil]');
      await page.waitForSelector(care,{hidden:true});
      await page.waitForSelector(sheet+' [data-zone-soil-panel]',{visible:true});
      await page.click(sheet+' > header button');
      await page.waitForSelector(sheet,{hidden:true});
      await page.waitForFunction(()=>['data-plan-crop-hit','data-grow-pick'].some(key=>document.activeElement?.getAttribute(key)==='culture-1'));
      assert.deepEqual(await page.evaluate(()=>window.__calls.filter(call=>call.method!=='GET')),[]);
      results.push({width,height,entry:'Plan → Culture → Matériel → Sol → Soins → Sol → même case',touch});
      console.log('PASS Entrepôt unifié '+width+'×'+height);
    }
    await page.goto(origin+'/arene/placard?scenario=active&view=game&zone=culture-1',{waitUntil:'domcontentloaded'});
    await page.waitForSelector(sheet+' [data-culture-run]',{visible:true});
    assert.equal(new URL(page.url()).searchParams.get('view'),'workshop');
    assert.equal(new URL(page.url()).searchParams.get('culture'),'1');
    await page.click(sheet+' > header button');
    await page.waitForSelector(sheet,{hidden:true});
    await page.waitForSelector('[data-warehouse-plan-first]',{visible:true});
    assert.equal(new URL(page.url()).searchParams.get('view'),'workshop');
    await page.goto(origin+'/arene/placard?scenario=single&view=workshop',{waitUntil:'domcontentloaded'});
    const empty = await page.waitForSelector(target,{visible:true}); await empty.click();
    await page.waitForSelector(sheet+' [data-zone-soil-panel] [data-bed-dashboard]',{visible:true});
    await page.click(sheet+' [data-zone-section=culture]');
    await page.waitForSelector(sheet+' [data-culture-preparation]',{visible:true});
    await page.click(sheet+' [data-culture-start-review]:enabled');
    const review=await page.waitForSelector('dialog[open] [data-culture-launch-scope]',{visible:true});
    assert.ok(review);
    await page.keyboard.press('Escape');
    await page.waitForSelector(sheet+' [data-culture-preparation]',{visible:true});
    assert.deepEqual(await page.evaluate(()=>window.__calls.filter(call=>call.method!=='GET')),[]);
    await page.click(sheet+' [data-culture-start-review]:enabled');
    const confirm=await page.waitForSelector('dialog[open] [data-culture-confirm-start]:enabled',{visible:true});
    await confirm.click();
    await page.waitForSelector(sheet+' [data-culture-play]',{visible:true});
    const starts=await page.evaluate(()=>window.__calls.filter(call=>call.method==='POST'&&call.path.endsWith('/runs')));
    assert.equal(starts.length,1);
    assert.equal(starts[0].body.zoneId,'culture-1');
    assert.equal(await page.$eval(sheet+' [data-culture-play]',node=>node.dataset.cultureZone),'culture-1');
    results.push({legacyLink:true,preparedInPlace:true,explicitReview:true,cancelWithoutMutation:true,confirmedStarts:1});
    assert.deepEqual(errors,[]);
    assert.deepEqual(forbiddenRequests,[]);
    await writeFile(resolve(output,unifiedSmoke?'smoke.json':'report.json'),JSON.stringify({ok:true,results,errors,forbiddenRequests},null,2));
  } else {
  const section='[data-culture-buddies]', cards='[data-setup-choice="cards"]', heritage='[data-setup-choice="heritage"]';
  const keyClick=async selector=>{await page.waitForSelector(selector,{visible:true});await page.focus(selector);await page.keyboard.press('Enter');};
  async function button(label,scope='body') {const match=await page.waitForFunction((label,scope)=>[...document.querySelectorAll(scope+' button')].find(node=>node.textContent.trim()===label&&!node.disabled&&node.getClientRects().length),{},label,scope);await match.asElement().focus();await page.keyboard.press('Enter');await match.dispose();}
  const fixture=()=>page.evaluate(()=>window.__fixture());
  const calls=()=>page.evaluate(()=>window.__calls);
  const mutations=async()=> (await calls()).filter(call=>call.method!=='GET');
  const setControl=(key,value)=>page.evaluate(([key,value])=>window.__control.set(key,value),[key,value]);
  const settle=async()=>{await page.waitForFunction(()=>!document.querySelector('[data-placard-view] > [role="status"]'));await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));};
  const layout=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal page overflow');
  async function shot(name){await settle();await page.$eval(section,node=>node.scrollIntoView({block:'start',behavior:'instant'}));await page.screenshot({path:resolve(output,name+'.png'),fullPage:false});}
  async function load(scenario='single',width=390){unexpectedRequests.push(...await page.evaluate(()=>window.__unexpected??[]).catch(()=>[]));await page.evaluate(()=>{localStorage.clear();sessionStorage.clear();}).catch(()=>{});await page.setViewport({width,height:width===320?720:width===390?844:1000});await page.goto(origin+'/?scenario='+scenario,{waitUntil:'networkidle0'});await page.evaluate(()=>document.fonts.ready);}
  const deck=()=>page.$eval('[data-preparation-deck]',node=>node.dataset.preparationDeck.split(',').filter(Boolean));
  const heritageChoice=()=>page.$eval('[data-preparation-heritage]',node=>node.dataset.preparationHeritage);
  async function openChoice(selector){if(!await page.$eval(selector,node=>node.open))await keyClick(selector+' > summary');}
  async function customPreparation(){
    await page.waitForSelector('[data-culture-preparation]');await openChoice(cards);await button('Retirer les cartes',cards);
    for(const code of ['BOTTE-005','BOTTE-005','BOTTE-024','BOTTE-003'])await keyClick(`${cards} [data-card-code="${code}"] button[aria-label^="Ajouter"]`);
    const selected=await deck();await keyClick(`${cards} [data-culture-keep-choice]`);await openChoice(heritage);
    await keyClick(`${heritage} button[aria-label^="Équiper"]:not([disabled])`);await keyClick(`${heritage} [data-culture-keep-choice]`);
    return{deck:selected,heritage:await heritageChoice()};
  }
  async function openPicker(zone='culture-1'){await keyClick(`[data-culture-buddie-change="${zone}"]`);await page.waitForSelector(`[data-culture-buddie-picker="${zone}"]`,{visible:true});}
  function withoutAssignments(state){return {...state,zones:state.zones.map(({buddieCode,...zone})=>{void buddieCode;return zone;})};}
  async function assertAssignmentOnly(before,expectedPatches=1){
    const after=(await fixture()).production,patches=(await mutations()).filter(call=>call.method==='PATCH');
    assert.equal(patches.length,expectedPatches);const patch=patches.at(-1).body;
    assert.equal(patch.expectedCostCents,0);assert.equal(patch.expectedRevision,before.revision);assert.match(patch.requestKey,/^[0-9a-f-]{36}$/i);
    assert.deepEqual(withoutAssignments(patch.state),withoutAssignments(before.warehouse),'Assignment never edits area, equipment, zone activity or names');
    assert.equal(after.cashCents,before.cashCents);assert.deepEqual(after.supportInventory,before.supportInventory);assert.deepEqual(after.ownedBuddies,before.ownedBuddies);
    assert.deepEqual(after.recentBuddieCodes,before.recentBuddieCodes,'Rotation changes only after starting a culture');assert.equal(after.game,null);
    assert.equal(after.ledger.slice(before.ledger.length).reduce((sum,row)=>sum+row.amountCents,0),0);
  }
  async function choose(code,zone='culture-1'){
    const count=await page.evaluate(()=>window.__appliedPatches);await keyClick(`[data-culture-buddie-picker="${zone}"] [data-buddie-select="${code}"]`);
    await page.waitForFunction(n=>window.__appliedPatches===n+1,{},count);await page.waitForFunction(()=>![...document.querySelectorAll('[data-culture-buddie-change]')].some(node=>node.disabled));await settle();
    const focused=await page.evaluate(()=>({zone:document.activeElement?.getAttribute('data-culture-buddie-change'),tag:document.activeElement?.tagName,label:document.activeElement?.getAttribute('aria-label'),html:document.activeElement?.outerHTML.slice(0,240)}));
    assert.equal(focused.zone,zone,`Saving restores keyboard focus to the edited zone: ${JSON.stringify(focused)}`);
  }
  async function startDialog(){await keyClick('[data-culture-preparation] > button');await page.waitForSelector('[data-culture-confirm-start]');}
  if (equipmentOnly) {
    for (const [scenario,width] of [['autonomous',320],['autonomous',390],['autonomous',1440],['autonomous-busy',320]]) {
      await load(scenario,width);await page.waitForSelector('[data-culture-production-equipment]');
      await keyClick('[data-culture-production-equipment]');await page.waitForSelector('[data-warehouse-shop][open]');await settle();
      assert(await page.$('[data-warehouse-production-equipment-hint]'));
      const before=(await fixture()).production;
      const material='SIM-LIGHT-02';
      assert.equal(await page.$eval(`[data-warehouse-shop-choose="${material}"]`,node=>node.disabled),false,'Autonomous equipment can be compared and added to the quote');
      const comparison=await page.$eval(`[data-warehouse-shop-choose="${material}"]`,node=>node.closest('article').textContent);
      assert.match(comparison,/Qualité au départ/);assert.match(comparison,/Charges/);
      await keyClick(`[data-warehouse-shop-choose="${material}"]`);await layout();
      assert.equal((await mutations()).length,0,'Selecting equipment is a draft without payment');
      await page.screenshot({path:resolve(output,`production-equipment-shop-${scenario}-${width}.png`),fullPage:false});
      await keyClick('[data-warehouse-shop-review]');await page.waitForSelector('[data-production-equipment-review]');await settle();
      const saveButton='[data-warehouse-plan-review] [data-warehouse-action="save"]';
      if (scenario==='autonomous-busy') {
        assert.equal(await page.$eval(saveButton,node=>node.disabled),true);
        assert.match(await page.$eval('[data-production-equipment-review]',node=>node.textContent),/Des lots ou tâches/);
        await setControl('productionReservation',{zoneId:'culture-1',enabled:true,equipmentEditable:true});
        await button('Actualiser la disponibilité','[data-production-equipment-review]');
        await page.waitForFunction(selector=>!document.querySelector(selector)?.disabled,{},saveButton);
        assert.match(await page.$eval('[data-production-equipment-review]',node=>node.textContent),/prochains cycles/);
      }
      assert.equal(await page.$eval(saveButton,node=>node.disabled),false);
      await layout();await page.$eval('[data-production-equipment-review]',node=>node.scrollIntoView({block:'center',behavior:'instant'}));
      await page.screenshot({path:resolve(output,`production-equipment-quote-${scenario}-${width}.png`),fullPage:false});
      await keyClick(saveButton);await page.waitForFunction(()=>window.__appliedPatches===1);await settle();
      const after=(await fixture()).production,patches=await mutations();
      assert.equal(patches.length,1);const patch=patches[0].body;
      assert(patch.expectedCostCents>0);assert.equal(after.cashCents,before.cashCents-patch.expectedCostCents);
      assert.deepEqual(after.warehouse.zones[0],{...before.warehouse.zones[0],lightingCode:material});
      assert.deepEqual(after.warehouse.zones.slice(1),before.warehouse.zones.slice(1));
      assert.deepEqual(after.warehouse.serviceZones,before.warehouse.serviceZones);
      assert.equal(after.game,null);assert.equal((await fixture()).control.productionReservation.enabled,true);
      results.push({scenario:'autonomous equipment quote and confirmed installation',width,busy:scenario==='autonomous-busy',chargedCents:patch.expectedCostCents});
    }
  }
  if (productionOnly) {
    for (const width of [320,390,1440]) {
      await load('autonomous',width);await page.waitForSelector('[data-culture-production-zone="culture-1"]');await settle();
      const before=(await fixture()).production;
      assert.match(await page.$eval('[data-culture-production-zone]',node=>node.textContent),/Production autonome.*Gérée par le personnel/);
      assert.equal(await page.$('[data-culture-buddie-change="culture-1"]'),null);
      assert.equal(await page.$('[data-culture-buddie-remove="culture-1"]'),null);
      assert.match(await page.$eval('[data-culture-buddie-summary]',node=>node.textContent),/1 zone affectée · 1 m²/);
      assert.equal(await page.$eval('[data-culture-production-zone] a[href$="view=staff"]',node=>node.getAttribute('href')),'/arene/placard?view=staff');
      await page.focus('[data-culture-production-zone] a');
      assert.equal(await page.$eval('[data-culture-production-zone] a',node=>document.activeElement===node),true);
      await layout();await shot('production-culture-'+width);
      await openPicker('culture-2');await choose(before.ownedBuddies[2],'culture-2');
      await assertAssignmentOnly(before);
      assert.deepEqual((await fixture()).production.warehouse.zones[0],before.warehouse.zones[0],'Editing another zone preserves the reserved zone and its previous Buddie');
      await keyClick('[data-preparation-edit-plan]');await page.waitForSelector('[data-warehouse-plan]');await settle();
      assert.match(await page.$eval('[data-warehouse-zone-chip="culture-1"]',node=>node.textContent),/Production autonome/);
      assert.match(await page.$eval('[data-warehouse-plan] g[data-zone-id="culture-1"] title',node=>node.textContent),/Production autonome/);
      assert.equal(await page.$('[data-warehouse-plan] g[data-zone-id="culture-1"] [data-zone-buddie]'),null);
      await keyClick('[data-warehouse-zone-chip="culture-1"]');await settle();await layout();
      await page.waitForSelector('[data-warehouse-production-zone="culture-1"]');
      await page.$eval('[data-warehouse-production-zone]',node=>node.scrollIntoView({block:'center',behavior:'instant'}));
      await page.screenshot({path:resolve(output,'production-plan-'+width+'.png'),fullPage:false});
      assert.equal((await mutations()).length,1,'Viewing autonomous status never changes account state');
      results.push({scenario:'reserved zone in Culture and plan; another zone remains assignable',width});
    }
    for (const scenario of ['autonomous-paused','autonomous-unassigned','autonomous-only','autonomous-released']) {
      await load(scenario,320);await page.waitForSelector(section);await settle();
      if (scenario==='autonomous-released') {
        assert.equal(await page.$('[data-culture-production-zone]'),null);
        assert.equal(await page.$eval('[data-culture-buddie-change="culture-1"]',node=>node.disabled),false);
        assert.match(await page.$eval('[data-culture-buddie-summary]',node=>node.textContent),/2 zones affectées/);
      } else {
        assert.equal(await page.$('[data-culture-buddie-change="culture-1"]'),null);
        const text=await page.$eval('[data-culture-production-zone]',node=>node.textContent);
        assert(!text.includes('Choisis ton Buddie'));
        if (scenario==='autonomous-paused') assert.match(text,/En pause · lots ou tâches à terminer/);
        if (scenario==='autonomous-only') {
          assert.equal(await page.$eval('[data-culture-preparation] > button',node=>node.disabled),true);
          assert.match(await page.$eval('[data-culture-preparation]',node=>node.textContent),/réservée au personnel/);
        }
      }
      await layout();assert.equal((await mutations()).length,0);results.push({scenario,width:320});
    }
  }
  if (zonesOnly) {
    for (const width of [1440,320]) {
      await load('multi',width);await page.waitForSelector(section);await settle();
      const initialState=(await fixture()).production;
      const identities=await page.$$eval('[data-culture-buddie-zone]',nodes=>nodes.map(node=>{
        const badge=node.querySelector('[data-zone-number]');
        return{id:node.dataset.cultureBuddieZone,number:badge?.textContent.trim(),color:badge&&getComputedStyle(badge).backgroundColor,label:badge?.getAttribute('aria-label'),text:node.textContent};
      }));
      assert.deepEqual(identities.map(item=>item.number),['01','02']);
      assert.equal(new Set(identities.map(item=>item.color)).size,2,'Each culture has its own colour');
      for(const item of identities){assert.equal(item.label,'Zone '+item.number);assert(item.text.includes('1 m²'));}
      assert(!await page.$eval(section,node=>/La première zone|La seconde zone/.test(node.textContent)),'Free names are not displayed in preparation');
      await layout();await shot('zones-preparation-'+width);
      await openPicker('culture-2');
      assert(await page.$eval('[data-culture-buddie-picker]',node=>node.textContent.includes('Un Buddie pour la zone 02')));
      await keyClick('[data-culture-buddie-picker] button[aria-label="Fermer le choix du Buddie"]');
      await keyClick('[data-preparation-edit-plan]');await page.waitForSelector('[data-warehouse-zone-chip="culture-1"]');await settle();
      const chipData=()=>page.$$eval('[data-warehouse-zone-chip]',nodes=>nodes.map(node=>({
        id:node.dataset.warehouseZoneChip,number:node.querySelector('span')?.textContent.trim(),color:getComputedStyle(node.querySelector('span')).backgroundColor,
        label:node.getAttribute('aria-label'),kind:node.dataset.zoneKind,icon:node.querySelector('svg')?.getAttribute('class'),selected:node.getAttribute('aria-pressed'),
      })));
      const chips=await chipData();assert.deepEqual(chips.map(item=>item.number),['01','02','03','04']);
      assert.deepEqual(chips.map(item=>item.kind),['culture','culture','drying','storage']);
      assert.equal(new Set(chips.map(item=>item.color)).size,4,'Culture and service zones have distinct identifying colours');
      assert.equal(new Set(chips.map(item=>item.icon)).size,3,'Culture, drying and storage remain distinguishable by their icon');
      const kinds={culture:'Culture',drying:'Séchage',storage:'Stockage'};
      for(const chip of chips){assert.equal(chip.label,`Zone ${chip.number} · ${kinds[chip.kind]} · 1 m²`);}
      for(const item of identities){const chip=chips.find(chip=>chip.id===item.id);assert.equal(chip.number,item.number);assert.equal(chip.color,item.color,'Preparation and plan reuse the same colour');}
      const mapData=()=>page.$$eval('[data-warehouse-plan] g[data-zone-id]',nodes=>nodes.map(node=>{
        const marker=node.querySelector('[data-zone-badge-background]');
        return{id:node.dataset.zoneId,number:node.querySelector('[data-zone-number]')?.getAttribute('data-zone-number'),color:marker&&getComputedStyle(marker).fill,title:node.querySelector('title')?.textContent,selected:node.dataset.selected};
      }));
      const initialMap=await mapData();assert.equal(initialMap.length,4);
      for(const chip of chips){const map=initialMap.find(item=>item.id===chip.id);assert.equal(map.number,chip.number);assert.equal(map.color,chip.color);assert(map.title.includes(chip.label));}
      for(const chip of chips){
        await keyClick(`[data-warehouse-zone-chip="${chip.id}"]`);await settle();
        const selected=(await chipData()).find(item=>item.id===chip.id),map=(await mapData()).find(item=>item.id===chip.id);
        assert.equal(selected.selected,'true');assert.equal(map.selected,'true');assert.equal(selected.color,chip.color);assert.equal(map.color,chip.color,'Selected zones keep their identifying colour');
      }
      await keyClick('[data-warehouse-zone-chip="culture-2"]');await keyClick('[data-warehouse-action="configure"]');
      await page.waitForSelector('[data-warehouse-zone-dialog][open]');
      assert(!await page.$eval('[data-warehouse-zone-dialog]',node=>node.textContent.includes('Nom de la zone')),'The naming field has been removed');
      assert.equal(await page.$$eval('[data-warehouse-zone-dialog] input',nodes=>nodes.filter(node=>['La première zone','La seconde zone'].includes(node.value)).length),0);
      await layout();await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('[data-warehouse-zone-dialog][open]'));await settle();
      await layout();await page.$eval('[data-warehouse-zone-chip]',node=>node.scrollIntoView({block:'start',behavior:'instant'}));
      await page.screenshot({path:resolve(output,'zones-plan-'+width+'.png'),fullPage:true});
      await keyClick('[data-warehouse-campaign-action="start"]');await page.waitForSelector(section);await settle();
      assert.deepEqual((await fixture()).production,initialState,'Reading zone labels and changing selection never modifies the plan or account');
      assert.equal((await mutations()).length,0);await layout();
      results.push({scenario:'number, area, colour and accessible type remain consistent across preparation, plan, selection and inspector',width});
    }
  }
  if (!zonesOnly && !productionOnly && !equipmentOnly) {
  for(const width of [1440,390,320]){
    await load('single',width);await page.waitForSelector(section);const before=(await fixture()).production;const prepared=await customPreparation();
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await settle();await page.screenshot({path:resolve(output,'first-fold-'+width+'.png'),fullPage:false});
    assert.equal((await mutations()).length,0,'Reading and preparing cards never changes account state');await openPicker();
    assert.equal((await mutations()).length,0,'Opening the chooser does not assign, buy or launch');
    await layout();
    if(width<700){await page.focus('[data-culture-buddie-picker] [role="list"]');await page.keyboard.press('ArrowRight');await page.waitForFunction(()=>document.querySelector('[data-culture-buddie-picker] [role="list"]').scrollLeft>0);assert.equal((await mutations()).length,0);}
    await page.$eval('[data-culture-buddie-picker]',node=>node.scrollIntoView({block:'start',behavior:'instant'}));await settle();await page.screenshot({path:resolve(output,'picker-'+width+'.png'),fullPage:false});
    const target=before.ownedBuddies[1];await keyClick(`[data-buddie-variety-card="${target}"]`);await page.waitForSelector('[data-buddie-variety-popover]');
    await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('[data-buddie-variety-popover]'));
    assert.equal((await mutations()).length,0,'Reading a variety sheet is passive');await choose(target);
    await assertAssignmentOnly(before);assert.equal((await fixture()).production.warehouse.zones[0].buddieCode,target);
    assert.deepEqual(await deck(),prepared.deck);assert.equal(await heritageChoice(),prepared.heritage);
    await layout();await shot('chosen-'+width);
    // The plan is an optional detour; the header return retains the preparation.
    await keyClick('[data-preparation-edit-plan]');await page.waitForSelector('[data-placard-view="workshop"]');await settle();
    await keyClick('[data-warehouse-campaign-action="start"]');await page.waitForSelector(section);await settle();
    assert.deepEqual(await deck(),prepared.deck);assert.equal(await heritageChoice(),prepared.heritage);assert.equal((await mutations()).length,1);
    assert.equal((await fixture()).production.warehouse.zones[0].buddieCode,target);await layout();
    results.push({scenario:'direct choice and warehouse return preserve preparation',width});
  }
  await load('multi');await page.waitForSelector(section);let before=(await fixture()).production;await openPicker();
  assert.equal(await page.$eval(`[data-buddie-select="${before.ownedBuddies[1]}"]`,node=>node.disabled),true,'Another zone already owns this variety');
  await choose(before.ownedBuddies[2]);await assertAssignmentOnly(before);
  before=(await fixture()).production;await keyClick('[data-culture-buddie-remove="culture-2"]');
  await page.waitForFunction(()=>!window.__fixture().production.warehouse.zones[1].buddieCode);await assertAssignmentOnly(before,2);
  assert.equal((await fixture()).production.warehouse.zones[1].active,true,'Removing a Buddie does not deactivate or resize the zone');
  await keyClick('[data-culture-buddie-remove="culture-1"]');await page.waitForFunction(()=>window.__fixture().production.warehouse.zones.every(zone=>!zone.buddieCode));
  assert.equal(await page.$eval('[data-culture-preparation] > button',node=>node.disabled),true,'An entirely empty assignment cannot start');
  assert.equal((await mutations()).filter(call=>call.method==='POST').length,0);await layout();await shot('two-zones-unassigned-390');
  results.push({scenario:'two zones reject duplicate varieties and remove assignments without altering the floor plan'});

  await load('paused');await page.waitForSelector(section);
  assert(await page.$eval('[data-culture-buddie-zone="culture-2"]',node=>node.textContent.includes('Zone en pause')));
  for(const selector of ['[data-culture-buddie-change="culture-2"]','[data-culture-buddie-remove="culture-2"]'])assert.equal(await page.$eval(selector,node=>node.disabled),true);
  assert.equal((await mutations()).length,0);results.push({scenario:'paused zones remain visible and cannot be edited from preparation'});

  await load('rotation');await page.waitForSelector(section);before=(await fixture()).production;await openPicker();
  for(const code of before.recentBuddieCodes)assert.equal(await page.$eval(`[data-buddie-select="${code}"]`,node=>node.disabled),true);
  assert.equal((await mutations()).length,0);assert.equal(await page.$eval('[data-culture-preparation] > button',node=>node.disabled),true);
  await layout();await shot('rotation-390');results.push({scenario:'rotation cannot be bypassed and blocks an unavailable participant'});

  for(const mode of ['503','lost']){
    await load();await page.waitForSelector(section);before=(await fixture()).production;await setControl('patchMode',mode);await openPicker();
    await keyClick(`[data-buddie-select="${before.ownedBuddies[1]}"]`);await page.waitForSelector('[data-culture-buddie-retry]');
    assert.equal(await page.$eval('[data-culture-preparation] > button',node=>node.disabled),true,'An uncertain assignment blocks culture launch');
    await keyClick('[data-culture-buddie-retry]');await page.waitForFunction(()=>!document.querySelector('[data-culture-buddie-retry]'));await settle();
    const patches=(await mutations()).filter(call=>call.method==='PATCH');assert.equal(patches.length,2);assert.deepEqual(patches[1].body,patches[0].body,'Retry keeps the same idempotency key and payload');
    assert.equal(await page.evaluate(()=>window.__appliedPatches),1);assert.equal((await fixture()).production.cashCents,before.cashCents);
    assert.equal((await fixture()).production.warehouse.zones[0].buddieCode,before.ownedBuddies[1]);results.push({scenario:'assignment retry '+mode+' preserves the exact request'});
  }
  await load();await page.waitForSelector(section);before=(await fixture()).production;await setControl('patchMode','lost');await openPicker();
  await keyClick(`[data-buddie-select="${before.ownedBuddies[1]}"]`);await page.waitForSelector('[data-culture-buddie-retry]');
  await page.evaluate(()=>window.__control.externalAssignment());await keyClick('[data-culture-buddie-retry]');await page.waitForSelector('[data-culture-buddie-refresh]');
  const changedPatches=(await mutations()).filter(call=>call.method==='PATCH');assert.equal(changedPatches.length,2);assert.deepEqual(changedPatches[1].body,changedPatches[0].body);
  assert.equal(await page.evaluate(()=>window.__appliedPatches),1);assert.equal(await page.$eval('[data-culture-preparation] > button',node=>node.disabled),true);
  await keyClick('[data-culture-buddie-refresh]');await page.waitForFunction(()=>!document.querySelector('[data-culture-buddie-refresh]'));await settle();
  assert.equal((await mutations()).length,2,'An old receipt with a newer plan never reapplies its old assignment');
  assert.equal((await fixture()).production.warehouse.zones[0].buddieCode,before.ownedBuddies[2]);
  assert(await page.$eval('[data-culture-buddie-zone="culture-1"]',node=>node.textContent.includes('Strawberry CBD')),'The refreshed zone shows the actual newer assignment');
  results.push({scenario:'lost response then concurrent plan change requires a read instead of reapplying the old assignment'});
  await load();await page.waitForSelector(section);before=(await fixture()).production;await setControl('patchMode','409');await openPicker();
  await keyClick(`[data-buddie-select="${before.ownedBuddies[1]}"]`);await page.waitForSelector('[data-culture-buddie-refresh]');
  assert.equal((await mutations()).length,1);assert.equal(await page.$eval('[data-culture-preparation] > button',node=>node.disabled),true);
  await keyClick('[data-culture-buddie-refresh]');await page.waitForFunction(()=>!document.querySelector('[data-culture-buddie-refresh]'));await settle();
  assert.equal((await fixture()).production.warehouse.zones[0].name,'Zone renommée ailleurs','The original stored name remains intact even when the UI uses numbered zones');
  assert.equal((await mutations()).length,1,'Refreshing a conflict never reapplies the rejected change');
  assert.equal((await fixture()).production.warehouse.zones[0].buddieCode,before.ownedBuddies[0]);results.push({scenario:'409 refresh keeps external plan edits and never resubmits automatically'});

  await load('rotation-unknown');await page.waitForSelector(section);assert.equal((await mutations()).length,0);
  assert.equal(await page.$eval('[data-culture-preparation] > button',node=>node.disabled),true);
  results.push({scenario:'unknown rotation is never treated as fully available'});
  await load('collection-pending');await page.waitForSelector('[data-culture-selection]');assert.equal((await mutations()).length,0);
  await page.evaluate(()=>window.__control.resolve());await page.waitForSelector(section);assert.equal((await mutations()).length,0);
  results.push({scenario:'pending collection waits for confirmed ownership'});
  for(const scenario of ['warehouse-error','warehouse-malformed','collection-error']){
    await load(scenario);await page.waitForSelector('[data-culture-selection] [role="alert"]');assert.equal((await mutations()).length,0);
    await setControl(scenario==='collection-error'?'collectionMode':'warehouseMode','known');await keyClick('[data-culture-selection] button');await page.waitForSelector(section);
    assert.equal((await mutations()).length,0);results.push({scenario:scenario+' stays unknown until a successful explicit read'});
  }
  await load('no-zones');await page.waitForSelector(section);assert(await page.$eval(section,node=>node.textContent.includes('Ajoute une zone')));
  assert.equal((await mutations()).length,0);assert.equal(await page.$eval('[data-culture-preparation] > button',node=>node.disabled),true);
  results.push({scenario:'no physical zone offers planning without inventing a culture'});

  await load();await page.waitForSelector(section);before=(await fixture()).production;await setControl('patchMode','pending');await openPicker();
  await keyClick(`[data-buddie-select="${before.ownedBuddies[1]}"]`);await page.waitForFunction(()=>document.querySelector('[data-culture-buddies]').getAttribute('aria-busy')==='true');
  assert.equal(await page.$eval('[data-culture-preparation] > button',node=>node.disabled),true);
  assert.equal(await page.$eval('[data-preparation-edit-plan]',node=>node.disabled),true);
  await page.keyboard.press('Enter');assert.equal((await mutations()).length,1,'Repeated activation cannot send a parallel assignment');
  await page.evaluate(()=>window.__control.resolve());await page.waitForFunction(()=>window.__appliedPatches===1);await settle();await assertAssignmentOnly(before);
  results.push({scenario:'pending save blocks duplicate activation, navigation and launch'});

  await load();await page.waitForSelector(section);before=(await fixture()).production;await startDialog();
  await page.waitForFunction(()=>!document.querySelector('[data-culture-confirm-start]').disabled);
  const firstQuotes=(await calls()).filter(call=>call.path.endsWith('/energy')).length;await button('Annuler','dialog');
  await openPicker();await choose(before.ownedBuddies[1]);await setControl('energyPending',true);await startDialog();
  assert.equal(await page.$eval('[data-culture-confirm-start]',node=>node.disabled),true,'The old energy quote cannot start a changed preparation');
  assert.equal((await mutations()).filter(call=>call.method==='POST').length,0,'Opening a confirmation never starts a culture');
  await page.evaluate(()=>window.__control.resolve());await page.waitForFunction(()=>!document.querySelector('[data-culture-confirm-start]').disabled);
  assert((await calls()).filter(call=>call.path.endsWith('/energy')).length>firstQuotes,'A fresh energy quote is read');
  await keyClick('[data-culture-confirm-start]');await page.waitForSelector('[data-culture-play]');
  const launched=(await fixture()).production;assert.equal(launched.game.campaign.members[0].buddieCode,before.ownedBuddies[1]);
  assert.equal((await mutations()).filter(call=>call.method==='POST'&&call.path.endsWith('/runs')).length,1);
  assert.deepEqual(launched.supportInventory,before.supportInventory,'Launching does not consume support cards');
  results.push({scenario:'assignment invalidates energy and culture starts only after explicit confirmation'});
  }

  unexpectedRequests.push(...await page.evaluate(()=>window.__unexpected));assert.deepEqual(unexpectedRequests,[]);
  assert.deepEqual(errors, []); assert.deepEqual(forbiddenRequests, []);
  await writeFile(resolve(output, reportFile), JSON.stringify({ ok: true, results, errors, forbiddenRequests }, null, 2));
  console.log(JSON.stringify({ok:true,groups:results.length,results,output}));
  }
} catch (error) {
  await page?.screenshot({ path: resolve(output, 'failure.png'), fullPage: true }).catch(() => {});
  await writeFile(resolve(output, reportFile), JSON.stringify({ ok: false, error: error.message, stack: error.stack, results, errors, forbiddenRequests, body: page ? await page.evaluate(() => document.body.innerText).catch(() => null) : null }, null, 2));
  throw error;
} finally { if (!preview) { await browser?.close(); await server.close(); } }
