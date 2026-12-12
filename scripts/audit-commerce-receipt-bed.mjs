/** Isolated browser checks for the simplified commerce journey; all mutations use lesson data. */
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createServer, transformWithOxc} from 'vite';
import puppeteer from 'puppeteer-core';

const root = process.cwd(), output = resolve(root, 'output/commerce-simplification');
const port = Number(process.env.KQ_COMMERCE_SIMPLIFICATION_PORT ?? 3416), origin = `http://127.0.0.1:${port}`;

const modules = {
  entry: `import React from 'react';
import {createRoot} from 'react-dom/client';
import '/src/app/globals.css';
import '/src/components/placard/kq-estran.css';
import {KqMarketHub} from '/src/components/placard/KqMarketHub';
import {LegacyKqMarketDesk} from '/src/components/placard/KqMarketDesk';
import {quoteKqMarketRoutes} from '/src/lib/kanab-quest-market';
import {KqTutorialApiProvider,createKqTutorialApi} from '/src/components/placard/KqTutorialApiContext';
import {createKqOperationsLesson,applyKqOperationsRequest,getKqOperationsCommerce} from '/src/lib/kanab-quest-operations-lesson';
let state=createKqOperationsLesson('market');
const rawState=structuredClone(state),raw=getKqOperationsCommerce(state).rawLots[0];
const execute=body=>{const result=applyKqOperationsRequest(state,{path:'/api/arena/placard/commerce',method:'POST',body});state=result.state;return result.payload};
execute({action:'prepare',flowerId:raw.flowerId,route:'raw',expectedCostCents:raw.options.find(row=>row.route==='raw').market.processingCostCents});
const source=state.trial.commerce.stocks[0];
execute({action:'online',command:'buy-packaging',payload:{code:'kraft-5',quantity:4}});
execute({action:'online',command:'create-listing',payload:{stockId:source.id,formatGrams:5,packagingCode:'kraft-5',packets:4,packetPriceCents:913}});
const baseline=structuredClone(state),listingId=state.trial.commerce.online.listings[0].id;
let scenario='empty';window.posts=[];window.navigation=[];window.fixtureListing=listingId;
window.legacyPosts=[];window.legacyFail=false;
const legacyCodes=['TENT-080-STARTER','SIFT-TRAY'];
const legacyOptions=quoteKqMarketRoutes({juryScore:7.5,harvestGrams:150,equipmentCodes:legacyCodes,marketContext:{window:Math.floor(Date.parse('2026-11-07T12:00:00Z')/21600000),reputation:10000,marketVolumes:{},routeSales:{},recentSales:{}}});
const legacyLot={flowerId:'legacy-motion',varietyCode:'test',varietyName:'Récolte test',cultureSystemCode:'soil',cultureSystemName:'Terre',cultureSystemTechnique:'Test',quality:75,harvestGrams:150,juryScore:7.5,qualityBand:'selection',equipmentCodes:legacyCodes,options:legacyOptions,status:'ready',selectedRoute:null,payoutCents:null,reputationGain:null,burnedAt:'2026-09-10',settledAt:null};
const legacySnapshot={cashCents:25000,electricityOutstandingCents:1377,reputation:100,reputationRank:12,ownedCodes:legacyCodes,equippedCodes:legacyCodes,routePlan:null,routeMasteries:[],equipmentSummary:{processingPrecision:30,processingCapacityPercent:50},lots:[legacyLot]};
const realFetch=window.fetch.bind(window);
window.fetch=async(input,init={})=>{
 if(String(input)==='/api/arena/placard/market'){
  if(init.method!=='POST')return Response.json(legacySnapshot);
  const body=JSON.parse(init.body);window.legacyPosts.push(body);
  await new Promise(resolve=>setTimeout(resolve,120));
  if(window.legacyFail){window.legacyFail=false;return Response.json({error:'Erreur de reçu : réessaie.'},{status:503})}
  const quote=legacyOptions.find(item=>item.route===body.route);window.legacyConfirmedAt=performance.now();
  return Response.json({receiptId:'receipt-motion',flowerId:legacyLot.flowerId,route:body.route,payoutCents:quote.payoutCents,electricityPaidCents:1377,netPayoutCents:quote.payoutCents-1377,reputationGain:quote.reputationGain,cashAfterCents:25000+quote.payoutCents-1377,reputationAfter:100+quote.reputationGain,replayed:false,routeMastery:null,nextRouteGoal:null,nextEquipmentGoal:null,equipmentProgression:{catalogComplete:true,progressionComplete:true,remainingCount:0,alternativeCount:0}});
 }
 return realFetch(input,init);
};
const api=createKqTutorialApi(async(input,init={})=>{
 const url=new URL(String(input),location.origin),method=init.method??'GET';
 if(url.searchParams.get('layout')==='lot-origin') {window.receiptReads=(window.receiptReads??0)+1; return Response.json({zoneId:'est'});}

 if(!url.pathname.startsWith('/api/arena/placard/'))throw new Error('Unexpected request');
 const body=typeof init.body==='string'?JSON.parse(init.body):undefined;
 if(method!=='GET')window.posts.push(body);
 if(scenario==='processing-error'&&method==='GET')return Response.json({error:'Lecture du stock indisponible.'},{status:503});
 try{const result=applyKqOperationsRequest(state,{path:url.pathname+url.search,method,body});state=result.state;
  const payload=result.payload;
  if(method==='GET'&&url.pathname==='/api/arena/placard/commerce'){
   if(scenario==='empty'){payload.rawLots=[];payload.stocks=[];payload.online.listings=[];payload.online.merch.inventory=[]}
   if(scenario==='unknown'){delete payload.online.merch.inventory;payload.online.listings=[];payload.rawLots=[];payload.stocks=[]}
   if(scenario.startsWith('processing')){
    const now=Date.parse(payload.customerDemand?.serverNow??payload.business?.serverNow??payload.demand.serverNow);
    payload.rawLots=[];payload.stocks=[{...payload.stocks[0],route:'dry-sift',batchRoute:'dry-sift',remainingUnits:270,initialUnits:270,processingReadyAt:new Date(now+(scenario==='processing-ready'?-60000:300000)).toISOString()}];
   }
  }
  return Response.json(payload);
 }catch(error){return Response.json({error:error.message},{status:400})}
});
function App(){
 const [section,setSection]=React.useState('sales'),[epoch,setEpoch]=React.useState(0),[flower,setFlower]=React.useState(),[listing,setListing]=React.useState();
 window.mount=(name,entry='overview',target)=>{scenario=name;state=structuredClone(name==='lots'?rawState:baseline);window.posts=[];window.navigation=[];setSection(entry);setFlower(target==='flower'?raw.flowerId:undefined);setListing(target==='listing'?listingId:undefined);setEpoch(value=>value+1)};
 window.setListingEntry=id=>{setListing(id);setSection('dashboard')};
 window.processingState=name=>{scenario=name;api.notify('kq:storage-updated')};
 if(new URLSearchParams(location.search).has('legacy'))return <LegacyKqMarketDesk onOpenShop={()=>{}}/>;
 return <KqTutorialApiProvider api={{...api,isTutorial:new URLSearchParams(location.search).has('lecon')}}><KqMarketHub initialReceipt={{action:'sell',stockId:'44444444-4444-4444-8444-444444444444',flowerId:raw.flowerId,units:1179,remainingUnits:new URLSearchParams(location.search).has('partiel')?10:0,channel:'wholesale',cashAfterCents:108065,payoutCents:24758,vatCents:4126,labPaidCents:0,supplierPaidCents:0,electricityPaidCents:0,remainingInvoiceCents:3850,netPayoutCents:new URLSearchParams(location.search).has('incomplet')?undefined:20632,replayed:new URLSearchParams(location.search).has('rejoue')}} key={epoch} section={section} initialFlowerId={flower} initialListingId={listing} onSectionChange={(next,id)=>{window.navigation.push({section:next,listingId:id});setSection(next);setListing(id)}} onOpenShop={()=>window.navigation.push('equipment')} onOpenCulture={()=>window.navigation.push('culture')} /></KqTutorialApiProvider>;
}
createRoot(document.getElementById('root')).render(<App/>);`,
  'next/image': `import React from 'react';export default function Image({src,fill,priority,preload,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return <img {...props} src={src} style={{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}}/>;}`,
  'next/link': `import React from 'react';export default function Link({prefetch,scroll,replace,...props}){return <a {...props}/>;}`,
  'next/dynamic': `import React from 'react';export default function dynamic(load){const Component=React.lazy(load);return props=><React.Suspense fallback={null}><Component {...props}/></React.Suspense>}`,
  'next/navigation': `export const useRouter=()=>({push:()=>{},replace:()=>{},refresh:()=>{}});export const usePathname=()=>'/arene/placard';export const useSearchParams=()=>new URLSearchParams(location.search);`,
};
const server=await createServer({root,configFile:false,envDir:false,cacheDir:resolve(output,'vite-cache'),publicDir:resolve(root,'public'),
 optimizeDeps:{include:['react','react-dom','react-dom/client','react/jsx-runtime','react/jsx-dev-runtime','lucide-react']},resolve:{alias:{'@':resolve(root,'src')},dedupe:['react','react-dom']},
 plugins:[{name:'commerce-simplification',enforce:'pre',resolveId(id){if(id in modules)return '\0'+id},async load(id){if(id.startsWith('\0')&&modules[id.slice(1)])return(await transformWithOxc(modules[id.slice(1)],id+'.tsx',{lang:'tsx',jsx:{runtime:'automatic'}})).code},
 configureServer(vite){vite.middlewares.use((req,res,next)=>{if(req.url?.split('?')[0]!=='/')return next();res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Commerce simplifié</title><style>:root{--font-display:Impact;--font-body:Arial;--font-sans:Arial}body{margin:0}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}</style><div id="root" data-kq-skin="estran"></div><script type="module" src="/@id/__x00__entry"></script></html>')})}}],
 server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null}});

await mkdir(output,{recursive:true});
await server.listen();
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
try {
 const page=await browser.newPage();
 await page.setRequestInterception(true);
 page.on('request',req=>req.url().startsWith(origin+'/')||req.url().startsWith('data:')?void req.continue():void req.abort());
 await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
 const errors=[];page.on('pageerror', e=>errors.push(e.message));page.on('console', m=>{if(m.type()==='error')errors.push(m.text());});
 await page.setViewport({width:390,height:844,hasTouch:true,isMobile:true});
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('[data-commerce-sale-receipt]',{visible:true,timeout:14000});
 await page.waitForSelector('[data-commerce-return-bed]',{visible:true,timeout:14000});
 assert.equal(await page.$eval('[data-commerce-return-bed]', e=>e.getAttribute('href')),'/arene/placard?view=workshop&zone=est');
 assert.equal(await page.evaluate(()=>window.receiptReads),1);
 assert.deepEqual(await page.evaluate(()=>window.posts),[]);
 await page.screenshot({path:resolve(output,'recu-retour-390.png'),fullPage:true});
 for (const [width,height] of [[320,740],[390,844],[667,375],[844,390],[1440,900]]) {
  await page.setViewport({width,height,hasTouch:true,isMobile:width<1000});
  const summary='[data-commerce-outlook] summary';
  assert.equal(await page.$eval('[data-commerce-sale-receipt] > strong',e=>e.textContent.replace(/\s/g,'')),'206,32€');
  assert.match(await page.$eval('[data-commerce-sale-receipt]',e=>e.innerText.replace(/\s/g,'')),/Trésorerieaprèscettevente:1080,65€/);
  await page.tap(summary);
  await page.waitForSelector('[data-commerce-outlook][open] a',{visible:true,timeout:3000});
  assert.deepEqual(await page.$$eval('[data-commerce-outlook] a',links=>links.map(a=>[a.getAttribute('href'),a.getBoundingClientRect().height>=44])),[
   ['/arene/placard?view=workshop&catalog=equipment&from=market&fromSection=sales',true],
   ['/arene/placard?view=workshop&section=drying&from=market&fromSection=sales',true],
   ['/arene/placard?view=arena&from=market&fromSection=sales',true],
  ]);
  assert.match(await page.$eval('[data-commerce-outlook]',e=>e.innerText.replace(/\s/g,'')),/38,50€/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.$eval('[data-commerce-sale-receipt]',e=>e.scrollIntoView({block:'start'}));
  await page.screenshot({path:resolve(output,'suite-'+width+'.png'),fullPage:true});
  await page.focus(summary); await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement===document.querySelector('[data-commerce-outlook] a')),true);
  await page.focus(summary); await page.keyboard.press('Enter');
  assert.equal(await page.$('[data-commerce-outlook][open]'),null);
  assert.deepEqual(await page.evaluate(()=>window.posts),[]);
 }
 for (const flag of ['lecon','incomplet','rejoue']){
  await page.goto(origin+'/?'+flag,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('[data-commerce-sale-receipt]',{visible:true,timeout:10000});
  if(flag==='rejoue'){
   assert.match(await page.$eval('[data-commerce-sale-receipt]',e=>e.innerText),/vente déjà comptée/);
   assert.equal(await page.$('[data-new-receipt]'),null);
  }else assert.equal(await page.$('[data-commerce-outlook]'),null);
  assert.deepEqual(await page.evaluate(()=>window.posts),[]);
 }
 await page.goto(origin+'/?partiel',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('[data-commerce-sale-receipt]',{visible:true,timeout:14000});
 assert.equal(await page.$('[data-commerce-return-bed]'),null);
 assert.equal(await page.evaluate(()=>window.receiptReads),undefined);
 assert.deepEqual(errors,[]);
 console.log('5 formats : net, trésorerie et 3 pistes vérifiés. Reçu complet → bac Est ; partiel → pas de retour au bac. Leçon et reçu incomplet sans lien de suite, rejeu explicite, aucune écriture.');
} finally { await browser.close(); await server.close(); }
