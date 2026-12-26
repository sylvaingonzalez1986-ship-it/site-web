// Actual React view and domain model, with browser-local API fixtures only.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer, transformWithOxc } from 'vite';
import { Launcher } from 'chrome-launcher';
import puppeteer from 'puppeteer-core';

const root = process.cwd();
const output = resolve(root, 'output/cycle-alerts');
const port = Number(process.env.KQ_WAREHOUSE_AUDIT_PORT ?? 3259);
const origin = 'http://127.0.0.1:'+port;
const modules = {
  'warehouse-assets': `export default ${await readFile(resolve(root, 'public/placard/warehouse-v2/manifest.json'), 'utf8')};`,
  'next/image': `import React from 'react'; export default function Image({fill,priority,unoptimized,loader,quality,placeholder,blurDataURL,style,...props}){return <img {...props} style={fill?{position:'absolute',inset:0,width:'100%',height:'100%',...style}:style}/>;}`,
  'next/link': `import React from 'react'; export default function Link({prefetch,...props}){return <a {...props}/>;}`,
  'next/navigation': `const router={push:href=>{window.__navigation=href;}};export function useRouter(){return router;}`,
  'warehouse-v4-entry': `
    import React from 'react'; import {createRoot} from 'react-dom/client';
    import {KqWarehouse} from '/src/components/placard/KqWarehouse';
    import {createKqWarehouseStarter,getKqWarehouseQuote} from '/src/lib/kanab-quest-warehouse';
    import {KQ_EQUIPMENT_CATALOG,getKqEquipmentDefinition,getKqEquipmentUpgradeCost,isKqSharedEquipment} from '/src/lib/kanab-quest-equipment';
    import {createChanvrierCareerSnapshot} from '/src/lib/chanvrier-career';
    import {getKqMachineCondition} from '/src/lib/kanab-quest-maintenance';
    import {getKqWorkshopTierPrice} from '/src/lib/kanab-quest-workshop-machines';
    import {quoteKqMarketRoutes} from '/src/lib/kanab-quest-market';
    const query=new URLSearchParams(location.search);
    let state=createKqWarehouseStarter();
    // Historical scenarios deliberately keep their original 40×25 footprint.
    // The dedicated 100 m² audit opts into the new starter with ?compact.
    if(!query.has('compact')){
      const {floor,...historical}=state;void floor;
      state={...historical,serviceZones:state.serviceZones.map(zone=>({...zone,y:24}))};
    }
    if(query.has('expanded')) state=getKqWarehouseQuote({...state,zones:[{...state.zones[0],x:2,y:2,width:6,height:5,name:'La première chambre'},{...state.zones[0],id:'second',x:11,y:2,width:5,height:4,name:'La relève'}]}).nextState;
    if(query.has('full')) state=getKqWarehouseQuote({...state,serviceZones:[],zones:[{...state.zones[0],x:0,y:0,width:query.has('compact')?10:40,height:query.has('compact')?10:25,name:'Toute la chambre'}]}).nextState;
    if(query.has('legacy')){state={...state};delete state.serviceZones;}
    if(query.has('fragmented'))state=getKqWarehouseQuote({...state,serviceZones:state.serviceZones.map(zone=>zone.kind==='storage'?{...zone,width:2,deviceCode:'CURTEC-60L'}:zone)}).nextState;
    if(query.has('contextRotation'))state=getKqWarehouseQuote({...state,serviceZones:state.serviceZones.map(zone=>zone.kind==='storage'?{...zone,x:2,y:6,width:2,height:1}:zone)}).nextState;
    window.__snapshot={state,revision:1,cashCents:query.has('poor')?100:1500000,activeRun:query.has('active'),legacyActiveRun:false,migrationCreditCents:0,stockGrams:100,storageReservedGrams:query.has('fragmented')?24000:undefined,salesGramsPerDay:30,context:{available:true}};
    if(query.has('compact'))Object.assign(window.__snapshot,{activeRuns:[],completedRuns:[]});
    if(query.has('cultures')||query.has('campaign')||query.has('readyCampaign')){
      const rectangles=query.has('compact')?[{x:1,y:1,width:2,height:2},{x:5,y:1,width:2,height:2},{x:1,y:5,width:2,height:2}]:[{x:2,y:2,width:6,height:5},{x:11,y:2,width:5,height:4},{x:19,y:2,width:4,height:4}];
      state=getKqWarehouseQuote({...state,zones:[{...state.zones[0],...rectangles[0],buddieCode:query.has('campaign')||query.has('readyCampaign')?'HH2026-003':'HH2026-002',name:'La première chambre'},{...state.zones[0],id:'second',...rectangles[1],name:'La relève'},{...state.zones[0],id:'third',...rectangles[2],buddieCode:'HH2026-004',name:'Le jardin'}]}).nextState;
      window.__snapshot={...window.__snapshot,state,activeRun:true,activeRuns:[{runId:'11111111-1111-4111-8111-111111111111',zoneId:'starter',buddieCode:'HH2026-002',stageIndex:2,phase:'ready',startedAt:'2026-10-13T12:00:00Z'}],completedRuns:[]};
      if(query.has('campaign'))window.__snapshot.activeRuns=[{runId:'11111111-1111-4111-8111-111111111111',zoneId:'starter',buddieCode:'HH2026-003'},{runId:'22222222-2222-4222-8222-222222222222',zoneId:'third',buddieCode:'HH2026-004'}].map(run=>({...run,stageIndex:2,phase:'ready',startedAt:'2026-10-13T12:00:00Z',campaignId:'99999999-9999-4999-8999-999999999999',leaderRunId:'11111111-1111-4111-8111-111111111111'}));
      if(query.has('readyCampaign')){window.__snapshot.activeRun=false;window.__snapshot.activeRuns=[];}
      if(query.has('outage'))window.__snapshot.activeRuns[0].powerOutage=true;
    }
    if(query.has('alert')){
    const now=Date.now(); const kinds=['installation','growth','flowering','maturation','harvest'];
    const events=kinds.map((kind,i)=>({id:kind,kind,status:i===2?'available':i<2?'resolved':'upcoming',opensAt:new Date(now-300000).toISOString(),closesAt:new Date(now+3600000).toISOString()}));
    window.__snapshot.serverNow=new Date(now).toISOString(); window.__snapshot.businessStartedAt=new Date(now-5*86400000).toISOString();
    Object.assign(window.__snapshot.activeRuns[0],{phase:'prepare',cultureCycle:{version:1,profileVersion:1,plantedAt:new Date(now-5*86400000).toISOString(),stage:'flowering',events}});
    }
    window.__requests=[];window.__apiCalls=[];window.__receipts={};window.__failOnce=false;window.__hold=false;
    const persistenceKey=query.has('persist')?'warehouse-audit-'+query.get('persist'):null;
    if(persistenceKey&&sessionStorage.getItem(persistenceKey)){
      const persisted=JSON.parse(sessionStorage.getItem(persistenceKey));
      window.__snapshot=persisted.snapshot;window.__receipts=persisted.receipts;
    }
    const persistFixture=()=>{if(persistenceKey)sessionStorage.setItem(persistenceKey,JSON.stringify({snapshot:window.__snapshot,receipts:window.__receipts}));};
    window.__loseResponseOnce=false;
    const starter=['TENT-080-STARTER','LED-150-STARTER','AIR-STARTER'];
    const machines=KQ_EQUIPMENT_CATALOG.filter(item=>isKqSharedEquipment(item.code));
    window.__equipmentRequests=[];
    window.__machines=machines.map(item=>({code:item.code,slot:item.slot,name:item.name}));
    window.__workshop={ownedCodes:machines.map(item=>item.code),purchasedCodes:machines.map(item=>item.code),equippedCodes:machines.map(item=>item.code),levels:Object.fromEntries(machines.map(item=>[item.code,3])),maintenance:Object.fromEntries(machines.map(item=>[item.code,getKqMachineCondition(item.code,3,2)]))};
    window.__tierReceipts={};
    if(query.has('newWorkshop')){
      window.__workshop={ownedCodes:[],purchasedCodes:[],equippedCodes:[],levels:{},maintenance:{}};
      window.__snapshot.cashCents=4_000_000;
    }
    const equipmentSnapshot=()=>{
      const shared=window.__workshop;
      return {equipmentScopeVersion:3,career:createChanvrierCareerSnapshot({xp:4500,completedCultures:20,processingPractice:{sifting:30,washing:30,pressing:30}}),tentNumber:1,productionUnits:4,cashCents:window.__snapshot.cashCents,ownedCodes:[...starter,...shared.ownedCodes],purchasedCodes:shared.purchasedCodes,equippedCodes:[...starter,...shared.equippedCodes],levels:shared.levels,maintenance:shared.maintenance,sharedEquipment:shared,catalog:KQ_EQUIPMENT_CATALOG,routePlan:null,reputation:500,tents:[{tentNumber:1,ownedCodes:starter,purchasedCodes:[],equippedCodes:starter,levels:{}}],buildings:[],activeRun:window.__snapshot.activeRun};
    };
    window.__storageRequests=[];
    window.__storage={lots:query.has('overflow')?[{flowerId:'11111111-1111-4111-8111-111111111111',varietyName:'Lot de reprise',harvestGrams:1200,projection:{readyAt:'2026-01-01T12:00:00Z',stage:'ready',methodName:'Bocaux',capacity:{totalUnits:12000,overflowUnits:10000,overflowDeadlineAt:null}},overflowOffer:{units:10000,payoutCents:20000,netPayoutCents:16000}}]:[],serverNow:new Date().toISOString()};
    if(query.has('ready'))window.__storage.lots=[{flowerId:'22222222-2222-4222-8222-222222222222',varietyName:'Lot prêt pour l’atelier',harvestGrams:100,projection:{readyAt:'2026-01-01T12:00:00Z',stage:'ready',methodName:'Bocaux',capacity:{totalUnits:1000,overflowUnits:0,overflowDeadlineAt:null}}}];
    const fetchOriginal=window.fetch.bind(window);
    window.fetch=async(url,init={})=>{
      if(!String(url).startsWith('/api/'))return fetchOriginal(url,init);
      window.__apiCalls.push({url:String(url),method:init.method??'GET'});
      if(String(url)==='/api/arena/placard/collection')return Response.json({ownedBuddieCodes:query.has('buddieDrag')?Array.from({length:15},(_,index)=>'HH2026-'+String(index+2).padStart(3,'0')):['HH2026-002','HH2026-003','HH2026-004'],buddieRotation:{requiredDistinctBuddies:2,recentBuddieCodes:query.has('buddieDrag')?['HH2026-005','HH2026-002']:['HH2026-002']}});
      if(String(url).startsWith('/api/arena/placard/equipment')){
        if(!init.method||init.method==='GET')return Response.json(equipmentSnapshot());
        const body=JSON.parse(init.body);window.__equipmentRequests.push(body);
        if(window.__hold)await new Promise(resolve=>window.__release=resolve);
        const workshop=window.__workshop;
        if(body.action==='workshop-tier'){
          if(window.__tierReceipts[body.requestKey])return Response.json({...window.__tierReceipts[body.requestKey],replayed:true});
          const previous=workshop.levels[body.equipmentCode]??0;
          const price=getKqWorkshopTierPrice(body.equipmentCode,body.targetLevel,previous);
          if(previous!==body.expectedLevel||price!==body.expectedPriceCents||price===null||price>window.__snapshot.cashCents)return Response.json({error:'Devis de gamme invalide.'},{status:400});
          window.__snapshot.cashCents-=price;
          workshop.ownedCodes=[...new Set([...workshop.ownedCodes,body.equipmentCode])];
          workshop.purchasedCodes=[...new Set([...workshop.purchasedCodes,body.equipmentCode])];
          workshop.levels[body.equipmentCode]=body.targetLevel;
          if(!workshop.maintenance[body.equipmentCode])workshop.maintenance[body.equipmentCode]=getKqMachineCondition(body.equipmentCode,body.targetLevel,0);
          const receipt={equipmentCode:body.equipmentCode,previousLevel:previous,level:body.targetLevel,priceCents:price,cashAfterCents:window.__snapshot.cashCents,replayed:false};
          window.__tierReceipts[body.requestKey]=receipt;
          if(window.__loseResponseOnce){window.__loseResponseOnce=false;throw Error('Réponse perdue après validation. Réessaie.');}
          return Response.json(receipt);
        }
        if(body.action==='upgrade'){
          const level=workshop.levels[body.equipmentCode];
          window.__snapshot.cashCents-=getKqEquipmentUpgradeCost(body.equipmentCode,level);
          workshop.levels[body.equipmentCode]=level+1;
          return Response.json({level:level+1});
        }
        if(body.action==='repair'){
          window.__snapshot.cashCents-=body.expectedCostCents;
          workshop.maintenance[body.equipmentCode]=getKqMachineCondition(body.equipmentCode,workshop.levels[body.equipmentCode],0,body.expectedVersion+1);
        }else if(body.equipmentCode){
          const slot=getKqEquipmentDefinition(body.equipmentCode).slot;
          workshop.equippedCodes=workshop.equippedCodes.filter(code=>getKqEquipmentDefinition(code).slot!==slot).concat(body.equipmentCode);
        }
        return Response.json({ok:true});
      }
      if(String(url)==='/api/arena/placard/commerce'){
        return Response.json({revision:1,cashCents:window.__snapshot.cashCents,reputation:500,clients:0,computerOwned:false,internetRenew:false,campaign:null,stocks:[],receipts:[],marketVolumes:{},ownVolumes:{},routeSales:{},electricityOutstandingCents:0,rawLots:window.__storage.lots.filter(lot=>!lot.projection.capacity.overflowUnits).map(lot=>({flowerId:lot.flowerId,varietyName:lot.varietyName,juryScore:8,harvestGrams:lot.harvestGrams,options:quoteKqMarketRoutes({juryScore:8,harvestGrams:lot.harvestGrams,equipmentCodes:['TENT-080-STARTER',...window.__workshop.equippedCodes],equipmentLevels:window.__workshop.levels})}))});
      }
      if(String(url)==='/api/arena/placard/storage'){
        if(init.method==='POST'){
          const body=JSON.parse(init.body);window.__storageRequests.push(body);
          if(window.__failOnce){window.__failOnce=false;throw Error('Connexion interrompue. Réessaie.');}
          if(!window.__receipts[body.requestKey]){window.__storage.lots=[];window.__snapshot.cashCents+=16000;window.__snapshot.stockGrams=0;window.__receipts[body.requestKey]=structuredClone(window.__storage);}
          return Response.json(window.__receipts[body.requestKey]);
        }
        return Response.json(window.__storage);
      }
      if(String(url)!=='/api/arena/placard/warehouse')throw Error('Unexpected fixture API: '+url);
      if(!init.method||init.method==='GET')return Response.json(window.__snapshot);
      const body=JSON.parse(init.body);window.__requests.push(body);
      if(window.__hold)await new Promise(resolve=>window.__release=resolve);
      if(window.__failOnce){window.__failOnce=false;throw Error('Connexion interrompue. Réessaie.');}
      if(window.__receipts[body.requestKey])return Response.json(window.__receipts[body.requestKey]);
      const snapshot=window.__snapshot;
      if(body.expectedRevision!==snapshot.revision)return Response.json({error:'Plan modifié. Actualise.',requiresPlanReload:true},{status:409});
      if(snapshot.activeRun&&!snapshot.activeRuns||window.__rejectZoneOnce){window.__rejectZoneOnce=false;return Response.json({error:'Cette zone est en culture.'},{status:409});}
      const zoneIdentity=zone=>zone&&Object.fromEntries(Object.entries(zone).filter(([field])=>!['lightingCode','airCode','optionCodes'].includes(field)).sort(([a],[b])=>a.localeCompare(b)));
      if(snapshot.activeRuns?.some(run=>JSON.stringify(zoneIdentity(snapshot.state.zones.find(zone=>zone.id===run.zoneId)))!==JSON.stringify(zoneIdentity(body.state.zones.find(zone=>zone.id===run.zoneId)))))return Response.json({error:'Cette zone est en culture.'},{status:409});
      const quote=getKqWarehouseQuote(body.state,snapshot.state);
      if(quote.totalCostCents!==body.expectedCostCents||quote.totalCostCents>snapshot.cashCents)return Response.json({error:'Devis invalide.'},{status:400});
      window.__snapshot={...snapshot,state:quote.nextState,cashCents:snapshot.cashCents-quote.totalCostCents,revision:snapshot.revision+1};
      window.__receipts[body.requestKey]=structuredClone(window.__snapshot);
      persistFixture();
      if(window.__loseResponseOnce){window.__loseResponseOnce=false;throw Error('Réponse perdue après validation. Réessaie.');}
      return Response.json(window.__snapshot);
    };
    window.__closeCount=0;
    function Fixture(){const [closed,setClosed]=React.useState(false);return closed?<p data-warehouse-closed>Entrepôt fermé</p>:<KqWarehouse workspaceNavigation onOpenCulture={href=>{window.__navigation=href}} embedded={!query.has('modal')} draftOwnerId={persistenceKey ?? undefined} onClose={()=>{window.__closeCount++;setClosed(true);}}/>;}
    createRoot(document.getElementById('root')).render(<Fixture/>);
  `,
};
await mkdir(output, { recursive: true });
const server = await createServer({
  root, configFile: false, envDir: false, cacheDir: resolve(output, 'vite-cache'),
  publicDir: resolve(root, 'public'), resolve: {alias: {'@': resolve(root, 'src')}},
  optimizeDeps: {include: ['react', 'react-dom', 'react-dom/client', 'lucide-react']},
  plugins: [{name:'warehouse-v4-audit',enforce:'pre',
    resolveId(id){if(id in modules)return '\0'+id;if(id.endsWith('/public/placard/warehouse-v2/manifest.json'))return '\0warehouse-assets';},
    async load(id){if(id.startsWith('\0')&&modules[id.slice(1)])return (await transformWithOxc(modules[id.slice(1)],id+'.tsx',{lang:'tsx',jsx:{runtime:'automatic'}})).code;},
    configureServer(vite){vite.middlewares.use((req,res,next)=>{
      if(req.url?.split('?')[0]!=='/')return next();
      res.setHeader('Content-Type','text/html');
      res.end('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Entrepôt · Prévisualisation locale</title><style>@font-face{font-family:"Warehouse Display";src:url("/src/app/fonts/BarlowCondensed-Latin-Bold.woff2") format("woff2");font-weight:700;font-display:swap}@font-face{font-family:"Warehouse Hand";src:url("/src/app/fonts/Caveat-Latin-Bold.woff2") format("woff2");font-weight:700;font-display:swap}@font-face{font-family:"Warehouse Body";src:url("/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2") format("woff2");font-weight:300 700;font-display:swap}:root{--font-display:"Warehouse Display";--font-handwritten:"Warehouse Hand";--font-body:"Warehouse Body"}*{box-sizing:border-box}body{margin:0;background:#183529;font-family:"Warehouse Body",Arial,sans-serif;padding:20px}#root{max-width:1400px;margin:auto}button,input,select{font-family:inherit}@media(max-width:600px){body{padding:6px}}</style><div id="root"></div><script type="module" src="/@id/__x00__warehouse-v4-entry"></script></html>');
    });}
  }],
  server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null}
});
await server.listen();

let browser;
try {
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
 const page=await browser.newPage(), errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 for(const [width,height] of [[320,568],[390,844],[844,390]]) {
 await page.setViewport({width,height,isMobile:width<500,hasTouch:width<500});
 await page.goto(origin+'/?compact&cultures&alert',{waitUntil:'domcontentloaded',timeout:90000});
 await page.waitForSelector('[data-warehouse-cycle-queue]',{visible:true,timeout:30000});
 await page.waitForSelector('[data-cycle-alert-marker]',{visible:true,timeout:30000});
 for(const selector of ['[data-warehouse-cycle-queue]','[data-cycle-alert-marker]']){
 const node=await page.$(selector); const box=await node.boundingBox();
 assert.ok(box.height>=44,selector+' '+box.height);
 await node.click(); assert.match(await page.evaluate(()=>window.__navigation),/zone=starter.*focus=cycle/);
 }
 await page.screenshot({path:resolve(output,width+'x'+height+'.png'),fullPage:true});
 console.log('PASS',width,height);
 }
 assert.deepEqual(errors,[]);
}finally {await browser?.close();await server.close();}
