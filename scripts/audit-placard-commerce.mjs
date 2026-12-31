/** Isolated real UI with synthetic lots: no credentials, no production writes. */
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createServer} from 'vite';
import tailwindcss from '@tailwindcss/postcss';
import {Launcher} from 'chrome-launcher';
import puppeteer from 'puppeteer-core';
const quoteRecovery=process.argv.includes('--quote-recovery');
const shopPricing=process.argv.includes('--shop-pricing');
const processingChoiceOnly=process.argv.includes('--processing-choice-only');
const root=process.cwd(), output=resolve(root,shopPricing?'output/placard-shop-pricing':processingChoiceOnly?'output/placard-processing-choice':quoteRecovery?'output/placard-commerce-quote-recovery':'output/placard-commerce');
const port=Number(process.env.KQ_COMMERCE_AUDIT_PORT??(shopPricing?3460:processingChoiceOnly?3445:quoteRecovery?3430:3201)), origin=`http://127.0.0.1:${port}`;
const modules={
  'warehouse-assets': `export default ${await readFile(resolve(root,'public/placard/warehouse-v2/manifest.json'),'utf8')};`,
  'workshop-entry': `import React from 'react'; import {createRoot} from 'react-dom/client'; import '/src/app/globals.css';
    import {KqStaffRecoveryProvider} from '/src/components/placard/KqStaffRecoveryContext';
    import {KqCommerceDesk as KqMarketDesk} from '/src/components/placard/KqCommerceDesk';
    import {KqEquipmentCatalogModal} from '/src/components/placard/KqEquipmentCatalogModal';
    import {quoteKqMarketRoutes} from '/src/lib/kanab-quest-market'; import {KQ_EQUIPMENT_CATALOG} from '/src/lib/kanab-quest-equipment';
    import {quoteKqCommerce} from '/src/lib/kanab-quest-commerce';
    import {getKqProspectedShops,quoteKqProspectedShop} from '/src/lib/kanab-quest-prospected-shops';
    import {createKqBusinessPreview,previewKqBusinessPayment} from '/src/lib/kanab-quest-business';
    import {createKqProcessingPlan} from '/src/lib/kanab-quest-processing-profiles';
    import arena from '/src/components/contest/ArenaRetro.module.css';
    const processingChoice=new URLSearchParams(location.search).has('processing');
    const processingFlower='33333333-3333-4333-8333-333333333333';
    const processingEmployee={id:'staff-anna',name:'Anna',code:'anna',portraitCode:'anna',role:'processor',taskId:'processing-shift',level:5,allocatedHours:3,usedHours:1,remainingHours:2};
    const processingControl={delay:200,fail:false,lose:false,exhausted:false};window.__processingControl=processingControl;window.__workQuotes=[];window.__workCommands=[];
    const workPlan=createKqProcessingPlan({inputGrams:120,productGrams:12,equipmentCodes:['SIFT-TRAY']});
    const workQuote=(actorId='auto')=>{const personal=actorId==='player',blocked=!personal&&processingControl.exhausted;
      return {version:1,flowerId:processingFlower,token:(personal?'a':'b').repeat(32),inputGrams:120,source:blocked?'blocked':personal?'player':'employee',employee:personal?null:processingEmployee,
      efficiency:personal?.55:.8,playerRemainingHours:4.2,bookedHours:blocked?0:personal?2.5:2,activeHours:blocked?0:personal?2.5:2,nominalHours:blocked?0:1.2,remainingNominalHours:3,fundedGrams:blocked?0:48,passiveHours:0,
      startedAt:blocked?null:'2026-11-08T12:00:00Z',readyAt:blocked?null:'2026-11-08T12:25:00Z',blockedReason:blocked?'La réserve Transformation est épuisée.':null,
      actorChoiceVersion:1,actorId,actors:[{id:'player',name:'Toi',employee:null,remainingHours:4.2,available:true,reason:null},{id:processingEmployee.id,name:'Anna',employee:processingEmployee,remainingHours:2,available:!processingControl.exhausted,reason:processingControl.exhausted?'Réserve épuisée.':null}]};};
    const shopScenario=new URLSearchParams(location.search).get('shops');const shopPartners=shopScenario==='loss'?4:0;const shopRecruitment=shopScenario==='gain'?4800:0;const juryScore=Number(new URLSearchParams(location.search).get('quality')??9);const loyal=new URLSearchParams(location.search).has('loyal');const reputation=Number(new URLSearchParams(location.search).get('reputation')??(loyal?1500:0));const hash=new URLSearchParams(location.search).has('hash');
    const options=quoteKqMarketRoutes({juryScore,harvestGrams:120,equipmentCodes:hash?['TENT-080-STARTER','SIFT-TRAY']:['TENT-080-STARTER'],marketContext:{reputation:hash?1500:0,routeSales:hash?{raw:20}:{},window:0,recentSales:{},marketVolumes:{}}});
    const snapshot={shopPartners,shopRecruitment,shopChurn:0,revision:0,cashCents:100000,reputation,clients:loyal?100:0,computerOwned:loyal,internetRenew:loyal,campaign:{id:'cycle',shopPartnersStart:shopPartners,shopRecruitmentStart:shopRecruitment,shopChurnStart:0,shopGoodUnits:0,shopBadUnits:0,revision:0,reputation,clientsStart:loyal?100:0,event:'normal',internetPaid:loyal,directUsed:0,shopUsed:0,goodUnits:0,disappointmentUnits:0},stocks:[],receipts:[],routeSales:{},marketVolumes:{},ownVolumes:{},electricityOutstandingCents:0,rawLots:[{flowerId:'flower-test',varietyName:'Récolte des embruns',juryScore,harvestGrams:120,options}]};
    if(new URLSearchParams(location.search).has('overview')) {
      snapshot.clients=0;snapshot.receipts=[
        {action:'sell',channel:'cbd-shop',units:1000,netPayoutCents:8100,reputationGain:0},
        {action:'sell',channel:'online',units:42,netPayoutCents:7915,reputationGain:0},
        {action:'sell',channel:'wholesale',units:1584,netPayoutCents:8554,reputationGain:0},
        {action:'sell',channel:'online',units:90,netPayoutCents:13356,reputationGain:0},
      ];
    }
    const recovery=new URLSearchParams(location.search).get('recovery');
    const pricing=recovery==='pricing';
    if(processingChoice){snapshot.rawLots[0].flowerId=processingFlower;const product=options.find(option=>option.route==='dry-sift');Object.assign(product,{available:true,blockedReason:undefined,processingWork:{...workPlan,quote:workQuote()}});}
    if(new URLSearchParams(location.search).has('workshop')) {
      // A structurally unavailable route has a plan but no work quote yet on the live API.
      options.forEach(item=>{item.processingWork={...workPlan};});
    }
    if(recovery){snapshot.demand={serverNow:new Date().toISOString(),updatedAt:new Date().toISOString(),onlineDebt:0,shopDebt:0,growthResetsAt:new Date(Date.now()+86400000).toISOString()};snapshot.rawLots=[];snapshot.stocks=[{id:'stock',flowerId:'flower-test',name:'Récolte des embruns',route:'raw',batchRoute:'raw',juryScore,initialUnits:1200,remainingUnits:1200,equivalentUnits:1200,originalUnits:1200,baseUnitCents:180,repExact:0,repRounded:0,professionalUnits:0,counted:false}];}
    if(pricing){
      snapshot.online={version:1,confidence:50,followers:0,listingCount:0,loyalCustomers:0,site:{feePercent:2.5}};snapshot.shopPricingVersion=1;snapshot.prospectedShops=getKqProspectedShops({rennes:3},[]);
      snapshot.demand.shopDebt=.85;
    }
    const originalFetch=window.fetch.bind(window), quotes=new Map(), receipts=new Map();window.__sales=[];window.__quotes=[];window.__mutations=0;
    const reload=recovery==='reload';
    const committed=reload&&JSON.parse(localStorage.getItem('mock:ledger')||'null');
    if(committed){Object.assign(snapshot,committed.snapshot);receipts.set(committed.command.requestKey,committed.result);window.__mutations=committed.count;}
    const control={conflict:recovery==='storage'?'commerce_storage_changed':recovery==='offer'?'commerce_offer_changed':null,failQuotes:0,loseSaleResponse:recovery==='network'||(reload&&!committed)};
    window.__control=control;window.__snapshot=()=>structuredClone(snapshot);
    window.__expireQuote=()=>{snapshot.demand.serverNow=new Date(Date.now()+11*60000).toISOString();window.dispatchEvent(new CustomEvent('kq:storage-updated'));};
    window.fetch=async(url,init={})=>{
      if(String(url).startsWith('/api/arena/placard/commerce')) {
        if(init.method!=='POST') return new Response(JSON.stringify(snapshot));
        const body=JSON.parse(init.body);let result={action:body.action,cashAfterCents:snapshot.cashCents};
        if(processingChoice&&body.action==='processing-quote'){
          window.__workQuotes.push(body);const quote=workQuote(body.actorId),delay=processingControl.delay,fail=processingControl.fail;processingControl.fail=false;
          await new Promise(resolve=>setTimeout(resolve,delay));
          if(fail)return Response.json({error:'Devis momentanément indisponible.'},{status:503});
          const product=options.find(option=>option.route==='dry-sift');return Response.json({quote,...(body.route?{preparation:{...product,available:quote.source!=='blocked',processingWork:{...workPlan,quote}}}:{})});
        }
        if(processingChoice&&(body.action==='prepare'||body.action==='processing-work')){
          window.__workCommands.push(body);if(receipts.has(body.requestKey))return Response.json({...receipts.get(body.requestKey),replayed:true});
          const quote=workQuote(body.actorId);if(quote.token!==body.expectedWork)return Response.json({error:'Les heures ont changé.'},{status:400});
          window.__mutations++;snapshot.rawLots=[];snapshot.stocks=[{id:'processing-stock',flowerId:processingFlower,name:'Récolte des embruns',route:'dry-sift',batchRoute:'dry-sift',juryScore,initialUnits:120,remainingUnits:120,equivalentUnits:1200,originalUnits:1200,baseUnitCents:180,repExact:0,repRounded:0,professionalUnits:0,counted:false,
            processingWork:{version:1,flowerId:processingFlower,route:'dry-sift',inputGrams:120,completedGrams:48,fundedGrams:48,remainingGrams:72,nominalHours:3,remainingNominalHours:1.8,status:body.action==='prepare'?'blocked':'running',startedAt:'2026-11-08T12:00:00Z',readyAt:'2099-11-08T12:25:00Z',finalReadyAt:null,delegated:body.action==='processing-work'||quote.source==='employee',actor:quote.employee,bookedHours:quote.bookedHours,activeHours:quote.activeHours,remainingHours:0,plan:workPlan}}];
          result={...result,flowerId:processingFlower,stockId:'processing-stock',paidCents:0};receipts.set(body.requestKey,structuredClone(result));
          if(processingControl.lose){processingControl.lose=false;throw new TypeError('Réponse perdue après validation.');}return Response.json(result);
        }
        if(body.action==='quote'){
          window.__quotes.push(body);
          if(control.failQuotes>0){control.failQuotes--;return Response.json({error:'Le calcul est momentanément indisponible.'},{status:503});}
          const stock=snapshot.stocks.find(s=>s.id===body.stockId);
          const partner=pricing?snapshot.prospectedShops.find(s=>s.id===body.prospectedShopId):undefined;
          const offer=partner?{...quoteKqProspectedShop(snapshot,stock,partner,body.units,undefined,body.shopAskCentsPerGram),prospectedShopId:partner.id}:quoteKqCommerce(snapshot,stock,body.channel,body.policy,body.units);
          const quoteId=crypto.randomUUID();quotes.set(quoteId,offer);
          const payment=pricing?previewKqBusinessPayment(offer.payoutCents,createKqBusinessPreview(Date.now()),0):{electricityPaidCents:0,netPayoutCents:offer.payoutCents};
          if(pricing)Object.assign(offer,payment);
          return new Response(JSON.stringify({quoteId,offer,partner,...payment,expiresAt:new Date(Date.now()+600000).toISOString()}));
        }
        if(body.action==='prepare'){
          const q=options.find(q=>q.route===body.route);window.__preparedRoute=body.route;
          snapshot.cashCents-=q.market?.processingCostCents??0;
          snapshot.rawLots=[];snapshot.stocks=[{id:'stock',flowerId:'flower-test',name:'Récolte des embruns',route:q.route,batchRoute:q.route,juryScore,initialUnits:Math.round(q.productGrams*10),remainingUnits:Math.round(q.productGrams*10),equivalentUnits:Math.round(q.processedInputGrams*10),originalUnits:1200,baseUnitCents:q.productBaseUnitCents,repExact:0,repRounded:0,professionalUnits:0,counted:false}];result.stockId='stock';
          if(q.remainderGrams>0)snapshot.stocks.push({...snapshot.stocks[0],id:'remainder',route:q.remainderDestination,initialUnits:Math.round(q.remainderGrams*10),remainingUnits:Math.round(q.remainderGrams*10),equivalentUnits:Math.round(q.remainderGrams*10),baseUnitCents:180});
        }
        if(body.action==='buy-computer'){snapshot.computerOwned=true;snapshot.cashCents-=45000;}
        if(body.action==='internet'){snapshot.internetRenew=body.enabled;if(body.enabled&&!snapshot.campaign.internetPaid){snapshot.cashCents-=1500;snapshot.campaign.internetPaid=true;}}
        if(body.action==='sell'){
          window.__sales.push(body);
          if(receipts.has(body.requestKey))return Response.json({...receipts.get(body.requestKey),replayed:true});
          if(control.conflict){const code=control.conflict;control.conflict=null;snapshot.stocks[0].baseUnitCents+=40;return Response.json({error:code==='commerce_storage_changed'?'La conservation de ce lot a évolué. Recalcule l’offre.':'Les conditions ont changé. Recalcule l’offre avant de confirmer.',code},{status:409});}
          await new Promise(resolve=>setTimeout(resolve,120));
          const offer=quotes.get(body.quoteId),stock=snapshot.stocks[0];window.__mutations++;
          stock.remainingUnits-=offer.units;stock.repExact=offer.repExactAfter;stock.repRounded=offer.repRoundedAfter;stock.payoutExact=offer.payoutExactAfter;stock.payoutRounded=offer.payoutRoundedAfter;
          snapshot.campaign.directUsed+=offer.directCost;snapshot.campaign.shopUsed+=offer.shopCost;snapshot.campaign.goodUnits=offer.goodUnitsAfter;snapshot.campaign.disappointmentUnits=offer.disappointmentAfter;
          snapshot.shopPartners=offer.shopPartnersAfter;snapshot.shopRecruitment=offer.shopRecruitmentAfter;snapshot.shopChurn=offer.shopChurnAfter;snapshot.campaign.shopGoodUnits=offer.shopGoodUnitsAfter;snapshot.campaign.shopBadUnits=offer.shopBadUnitsAfter;
          snapshot.cashCents+=offer.netPayoutCents??offer.payoutCents;snapshot.clients=offer.clientsAfter;snapshot.reputation+=offer.reputationDelta;
          result={...result,satisfaction:offer.satisfaction,clientsBefore:offer.clientsBefore,shopPartnersBefore:offer.shopPartnersBefore,shopPartnersAfter:offer.shopPartnersAfter,shopPartnersDelta:offer.shopPartnersAfter-offer.shopPartnersBefore,shopPricePercent:offer.shopPricePercent,stockId:stock.id,channel:offer.channel,units:offer.units,payoutCents:offer.payoutCents,netPayoutCents:offer.netPayoutCents??offer.payoutCents,reputationGain:offer.reputationDelta,clientsAfter:offer.clientsAfter,remainingUnits:stock.remainingUnits};
          if(pricing&&offer.prospectedShopId){
            snapshot.demand.shopDebt=Math.min(1,snapshot.demand.shopDebt+offer.shopCost/4000);snapshot.demand.updatedAt=new Date().toISOString();
            snapshot.prospectedShops.find(s=>s.id===offer.prospectedShopId).served=true;
            result={...result,prospectedShopId:offer.prospectedShopId};
          }
          snapshot.stocks=snapshot.stocks.filter(s=>s.remainingUnits>0);
        }
        result.cashAfterCents=snapshot.cashCents;snapshot.revision++;snapshot.receipts.unshift(result);
        if(body.action==='sell'){receipts.set(body.requestKey,structuredClone(result));if(reload)localStorage.setItem('mock:ledger',JSON.stringify({snapshot,command:body,result,count:window.__mutations}));if(control.loseSaleResponse){control.loseSaleResponse=false;throw new TypeError('Connexion interrompue après validation.');}}
        return new Response(JSON.stringify(result));
      }
      if(url==='/api/arena/placard/equipment')return new Response(JSON.stringify({cashCents:snapshot.cashCents,reputation:snapshot.reputation,levels:{},purchasedCodes:[],ownedCodes:['TENT-080-STARTER'],equippedCodes:['TENT-080-STARTER'],routePlan:null,routeMasteries:[],catalog:KQ_EQUIPMENT_CATALOG.filter(e=>e.purchasable)}));
      if(String(url).startsWith('/api/'))return new Response('{}');
      return originalFetch(url,init);
    };
    function App(){const [shop,setShop]=React.useState(false);return React.createElement('div',{className:processingChoice?arena.gameSurface:undefined},React.createElement(KqMarketDesk,{workshop:new URLSearchParams(location.search).has('workshop'),mode:'sales',onOpenShop:code=>{window.__machineCode=code;setShop(true)}}),shop?React.createElement('div',{style:{position:'fixed',inset:0,zIndex:100}},React.createElement(KqEquipmentCatalogModal,{onClose:()=>setShop(false)})):null);}
    createRoot(document.getElementById('root')).render(React.createElement(KqStaffRecoveryProvider,{ownerId:new URLSearchParams(location.search).get("other")?"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"},React.createElement(App)));`,
  'next/dynamic': `import React from 'react';export default function dynamic(loader,{loading:Loading}){const Component=React.lazy(async()=>({default:await loader()}));return props=>React.createElement(React.Suspense,{fallback:React.createElement(Loading)},React.createElement(Component,props));}`,
  'next/image': `import React from 'react'; export default function Image({src,fill,priority,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return React.createElement('img',{...props,src,style:{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}});}`,
  'next/link': `import React from 'react'; export default function Link({prefetch,scroll,replace,...props}){return React.createElement('a',props);}`,
  'next/navigation': `export const useRouter=()=>({push:()=>{},refresh:()=>{},replace:()=>{}});export const usePathname=()=>'/arene/placard';export const useSearchParams=()=>new URLSearchParams();`,
};
const server=await createServer({root,cacheDir:resolve(output,"vite-cache"),optimizeDeps:{include:["react","react-dom","react-dom/client","react/jsx-runtime","react/jsx-dev-runtime","lucide-react"]},configFile:false,envDir:false,publicDir:resolve(root,'public'),esbuild:{jsx:'automatic'},resolve:{alias:{'@':resolve(root,'src')}},css:{postcss:{plugins:[tailwindcss({base:root})]}},plugins:[{name:'workshop-audit',enforce:'pre',resolveId(id){if(id.endsWith('/public/placard/warehouse-v2/manifest.json'))return '\0warehouse-assets';if(id in modules)return '\0'+id;},load(id){if(id.startsWith('\0'))return modules[id.slice(1)];},configureServer(vite){vite.middlewares.use((req,res,next)=>{if(req.url?.split('?')[0]!=='/')return next();res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Placard · Atelier</title><style>:root{--font-display:Impact;--font-body:Arial;--font-sans:Arial}body{margin:0;background:#003f30}</style><div id="root"></div><script type="module" src="/@id/__x00__workshop-entry"></script></html>');});}}],server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null}});
let browser;const errors=[],results=[];
try {
 await mkdir(output,{recursive:true});await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH || Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
 const page=await browser.newPage();page.setDefaultNavigationTimeout(60000);page.on('pageerror',e=>{errors.push(e.message);console.error('Browser error:',e.message);});
 await page.setRequestInterception(true);page.on('request',r=>{const u=new URL(r.url());if(u.protocol==='data:'||(u.origin===origin))void r.continue();else void r.abort();});
 const click=async(text)=>{const handle=await page.evaluateHandle(t=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===t||b.textContent.trim().startsWith(t)),text);const el=handle.asElement();assert(el,`Button missing: ${text}`);await el.scrollIntoView();await el.click();};
 const confirm=async()=>{await page.waitForSelector('dialog[open]');await click('Confirmer');await page.waitForFunction(()=>!document.querySelector('dialog[open]'));};
 const shot=async name=>{
   await page.evaluate(async()=>{await Promise.allSettled(document.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished));});
   await page.screenshot({path:resolve(output,name+'.png'),fullPage:true});
 };
 const visibleText=()=>page.evaluate(()=>document.body.innerText.replace(/\s+/g,' '));
 const noOverflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 const prepare=async(score=9)=>{
   await page.waitForSelector('[aria-label="Tes lots"]');
   assert.equal(await page.$('[aria-label="Circuits de vente"]'),null,'Distribution hidden until preparation');
   await page.$eval('[aria-label="Tes lots"] button:first-child',e=>e.click());
   await page.waitForSelector('select');
   assert.equal(await page.$('[aria-label="Circuits de vente"]'),null,'No circuit in transformation step');
   await click('Préparer les fleurs et continuer');await confirm();
   await page.waitForSelector('[aria-label="Circuits de vente"]');
   assert.equal(await page.$$eval('[aria-label="Circuits de vente"] button',buttons=>buttons.length),3);
   assert((await visibleText()).includes('Qualité du lot '+score.toLocaleString('fr-FR',{minimumFractionDigits:1})+'/10'));
   assert((await visibleText()).includes('min. 6,5/10'));
   assert((await visibleText()).includes('Toute qualité acceptée'));
 };
 if(shopPricing){
  for(const width of [320,390,1440]){
   const mobile=width<700;
   await page.setViewport({width,height:mobile?844:1050,isMobile:mobile,hasTouch:mobile});
   const press=async selector=>{await page.waitForSelector(selector,{visible:true});return mobile?page.tap(selector):page.click(selector);};
   for (const quality of [6.1,6.2]) {
    await page.goto(origin+'/?workshop&quality='+quality,{waitUntil:'networkidle0'});
    await press('[data-workshop-ready] button');
    await page.waitForSelector('[data-route-block]');
    assert.equal(await page.$('[data-commerce-preparation] select, [data-prepare-lot]:enabled'),null);
    assert.doesNotMatch(await page.$eval('[data-commerce-preparation]',el=>el.innerText),/Actualiser les heures|Devis de travail indisponible/i);
    await noOverflow();await shot('atelier-'+quality+'-'+width);
    if(quality===6.1){
     assert.match(await page.$eval('[data-route-block]',el=>el.innerText),/6,2/);
     assert.equal(await page.$('[data-workshop-equipment]'),null);
     await click('Changer de produit');await press('[data-product-route="rosin-trial"]');
     await page.waitForFunction(()=>document.querySelector('[data-route-block]')?.innerText.includes('6,5'));
     assert.equal(await page.$('[data-workshop-equipment]'),null);
    }else{
     await press('[data-workshop-equipment="SIFT-TRAY"]');
     assert.equal(await page.evaluate(()=>window.__machineCode),'SIFT-TRAY');
    }
    assert.equal(await page.evaluate(()=>window.__mutations),0);
   }
   results.push({width,qualityBeforeMachine:true,equipmentTarget:true,noPurchase:true});
  }
  for(const width of [320,390,1440]){
   const mobile=width<700;
   await page.setViewport({width,height:width===320?640:mobile?844:1050,isMobile:mobile,hasTouch:mobile});
   await page.goto(origin+'/?recovery=pricing',{waitUntil:'networkidle0'});
   await page.waitForSelector('[aria-label="Tes lots"] button');
   const press=async selector=>{await page.waitForSelector(selector,{visible:true});return mobile?page.tap(selector):page.click(selector);};
   await press('[aria-label="Tes lots"] button');
   await page.waitForSelector('[data-buyer-choices]');
   assert.equal(await page.$('[data-lot-offers] select, #kq-shop-price-slider'),null);
   const contacts = '[data-buyer-id]:not([data-buyer-id=""])';
   assert.equal(await page.$$eval(contacts,nodes=>nodes.length),1);
   assert.equal(await page.$$eval('[data-lot-offers] [data-sale-review]',els=>els.length),2);
   assert.match(await page.$eval('[data-more-buyers]',node=>node.textContent),/3 autres offres/);
   const verifyFront = async (container, id) => {
     const selector = container + ' img[data-shop-front="' + id + '"]';
     await page.waitForSelector(selector,{visible:true});
     const art = await page.$eval(selector, async img => {
       await img.decode();
       const rect=img.getBoundingClientRect();
       return { path:new URL(img.src).pathname, width:rect.width, height:rect.height, alt:img.alt };
     });
     assert.equal(art.path,'/placard/enseignes-v1/'+id.replace(':','-')+'.webp');
     assert.equal(art.alt,'');
     assert(art.width>=44 && art.height>=44);
   };
   await verifyFront('[data-buyer-id="rennes:2"]','rennes:2');
   assert.match(await page.$eval('[data-buyer-choices]',n=>n.textContent),/Maximum partagé.*60\s*g/);
   assert.match(await page.$eval('[data-best-rate]',n=>n.textContent),/3\s*€ TTC\/g.*4 offres à égalité/);
   assert.match(await page.$eval('[data-best-total]',n=>n.textContent),/252\s*€ TTC.*Grossiste.*120\s*g/);
   const labelFor=selector=>page.$eval(selector+' [data-offer-highlight]',n=>n.innerText);
   assert.match(await labelFor('[data-buyer-id="rennes:2"]'),/meilleur prix au gramme/i);
   assert.match(await labelFor('[data-sales-channel="wholesale"]'),/meilleur total/i);
   assert.equal(await page.$('[data-buyer-adjust]'),null);
   await noOverflow();await shot('prix-base-'+width);
   const wholesaleBottom=await page.$eval('[data-sales-channel="wholesale"]',el=>Math.round(el.getBoundingClientRect().bottom+scrollY));
   assert(wholesaleBottom<=(width===320 ? 640 : 844), 'Grossiste entièrement visible');
   await press('[data-more-buyers]');
   assert.equal(await page.$$eval(contacts,nodes=>nodes.length),3);
   assert.ok(await page.$('[data-buyer-id=""]'));
   for (const id of ['rennes:1','rennes:2','rennes:3']) await verifyFront('[data-buyer-id="'+id+'"]',id);
   await noOverflow();await shot('autres-offres-'+width);
   await press('[data-more-buyers]');
   assert.equal(await page.$$eval(contacts,nodes=>nodes.length),1);
   await page.type('#kq-sale-quantity','75');
   assert.equal(await page.$(contacts),null,'No shop can take 75 g');
   const reduce='[data-buyer-adjust="quantity"]';
   assert.match(await page.$eval(reduce,n=>n.textContent),/60\s*g/);
   await noOverflow();await shot('quantite-limite-'+width);
   await page.focus(reduce);await page.keyboard.press('Enter');
   await page.waitForFunction(()=>document.activeElement?.dataset.buyerId==='rennes:2');
   assert.equal(await page.$eval('#kq-sale-quantity',n=>n.value),'60');
   assert.equal(await page.$eval('#kq-shop-price',n=>n.value),'3,00');
   assert.equal(await page.evaluate(()=>window.__quotes.length),0);
   await click('Utiliser le maximum');
   await page.waitForFunction(()=>document.activeElement?.id==='kq-sale-quantity');
   await page.type('#kq-sale-quantity','25');
   assert.match(await page.$eval('[data-best-total]',n=>n.textContent),/75\s*€ TTC.*4 offres à égalité/);
   await click('Utiliser le maximum');
   const enter=async value=>{await page.focus('#kq-shop-price');await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.keyboard.press('Backspace');await page.type('#kq-shop-price',value);};
   await enter('5');
   assert.equal(await page.$(contacts),null,'No named contact at 5 euros');
   const correctPrice='[data-buyer-adjust="price"]';
   assert.match(await page.$eval(correctPrice,n=>n.textContent),/3\s*€ TTC\/g/);
   await noOverflow();await shot('prix-refuse-'+width);
   await press(correctPrice);
   await page.waitForSelector(contacts,{visible:true});
   assert.equal(await page.$eval('#kq-shop-price',n=>n.value),'3,00');
   assert.equal(await page.$eval('#kq-sale-quantity',n=>n.value),'');
   assert.equal(await page.evaluate(()=>window.__quotes.length),0);
   await enter('3,80');
   assert.equal(await page.$$eval(contacts,nodes=>nodes.length),1);
   assert.match(await page.$eval(contacts,n=>n.textContent),/40\s*g/);
   assert.match(await page.$eval('[data-best-rate]',n=>n.textContent),/3,80\s*€ TTC\/g.*40\s*g/);
   await noOverflow();await shot('prix-ambitieux-'+width);
   await enter('3,50');
   const chosen = '[data-buyer-id="rennes:2"]';
   assert.match(await page.$eval(chosen,n=>n.textContent),/60\s*g à 3,50/);
   assert.equal(await page.evaluate(()=>window.__quotes.length),0,'Comparing offers never requests a quote');
   await press(chosen);await page.waitForSelector('dialog[open]');
   assert.match(await page.$eval('dialog[open]',element=>element.innerText),/210.*175/s);
   assert.equal(await page.evaluate(()=>window.__quotes[0].prospectedShopId),'rennes:2');
   await verifyFront('dialog[open] [data-action-destination]','rennes:2');
   assert.equal(await page.evaluate(()=>window.__quotes[0].shopAskCentsPerGram),350);
   assert.equal(await page.evaluate(()=>window.__sales.length),0);
   assert.match(await page.$eval('dialog[open] h2',n=>n.textContent),/Devis.*La Halle des Fleurs/);
   assert.match(await page.$eval('dialog[open] footer',n=>n.innerText),/Net prévu.*175/is);
   assert.match(await page.$eval('[data-sale-quote-breakdown] summary',n=>n.textContent),/35\s*€/);
   assert.equal(await page.$$eval('dialog[open] button',nodes=>nodes.length),2);
   await noOverflow();await shot('confirmation-'+width);
   await page.$eval('dialog[open] footer button:last-child', button=>{button.click();button.click()});
   await page.waitForSelector('[data-commerce-receipt-shop]');
   assert.equal(await page.evaluate(()=>window.__mutations),1,'Double click, single sale');
   assert.equal(await page.evaluate(()=>window.__snapshot().stocks[0].remainingUnits),600);
   assert.equal(await page.evaluate(()=>window.__snapshot().cashCents),117500,'Only the net amount reaches the wallet');
   const reopen = '[data-commerce-sale-receipt] [data-reopen-stock="stock"]';
   await page.waitForSelector(reopen+':enabled');
   await verifyFront('[data-commerce-sale-receipt] [data-action-destination]','rennes:2');
   assert.match(await page.$eval(reopen,node=>node.textContent),/Voir les offres.*60\s*g/);
   await noOverflow();await shot('recu-'+width);
   const actionBottom=await page.$eval(reopen,node=>Math.round(node.getBoundingClientRect().bottom+scrollY));
   assert(actionBottom<=(width===320 ? 640 : 844),'Return to the same lot without scrolling past customer feedback');
   await press(reopen);
   await page.waitForSelector('[data-lot-offers]');
   assert.match(await page.$eval('[data-lot-offers]',node=>node.textContent),/60\s*g en stock/);
   assert.equal(await page.$(chosen),null,'A delivered contact is no longer available');
   assert.equal(await page.evaluate(()=>window.__quotes.length),1,'No new quote on return');
   await shot('reste-'+width);
   assert.equal(await page.evaluate(()=>window.__sales.length),1);
   await noOverflow();
   results.push({width,touch:mobile,keyboardPrice:true,buyersAtThree:3,directQuotes:2,shopFront:'rennes:2',sameFrontThroughReceipt:true,wholesaleBottom,buyersAtThreeEighty:1,sharedMaxGrams:60,quotedTTC:210,net:175,namedReceipt:true,actionBottom,totalVsRate:true,quantityRecalculated:true});
  }
 }else if(processingChoiceOnly){
  const openProcessing=async width=>{
    await page.setViewport({width,height:width<700?844:1000});await page.goto(origin+'/?hash&processing',{waitUntil:'networkidle0'});
    await page.waitForSelector('[aria-label="Tes lots"] button');await page.$eval('[aria-label="Tes lots"] button',element=>element.click());
    await page.waitForSelector('[data-commerce-preparation] select');await page.select('[data-commerce-preparation] select','dry-sift');
    await page.waitForSelector('[data-work-actor-choice="player"]');
  };
  for(const width of [320,390,1440]){
    await openProcessing(width);await noOverflow();
    assert.equal(await page.$eval('[data-work-actor-choice="staff-anna"]',element=>element.checked),true);
    await page.focus('[data-work-actor-choice="player"]');await page.keyboard.press('Space');
    await page.waitForFunction(()=>document.querySelector('[data-prepare-lot]')?.disabled===true);
    assert.equal(await page.evaluate(()=>window.__mutations),0);
    await page.waitForSelector('[data-processing-work-summary][data-work-source="player"]');
    assert.equal(await page.$eval('[data-prepare-lot]',element=>element.disabled),false);await noOverflow();
    await shot('preparation-player-'+width);
    await click('Transformer et continuer');await page.waitForSelector('dialog[open]');
    assert((await page.$eval('dialog[open]',element=>element.textContent)).includes('2,5 h'));
    if(width===390)await page.evaluate(()=>window.__processingControl.lose=true);
    await click('Confirmer');
    if(width===390){await page.waitForFunction(()=>document.querySelector('dialog[open]')?.textContent.includes('Le reçu reste à vérifier'));await click('Confirmer');}
    await page.waitForSelector('[data-resume-processing]');
    const commands=await page.evaluate(()=>window.__workCommands);assert.equal(commands[0].actorId,'player');assert.equal(commands[0].expectedWork,'a'.repeat(32));
    if(width===390){assert.equal(commands[0].requestKey,commands[1].requestKey);assert.equal(await page.evaluate(()=>window.__mutations),1);}
    await page.click('[data-resume-processing]');await page.waitForSelector('dialog[open] [data-work-actor-choice="player"]');
    await page.$eval('dialog[open] [data-work-actor-choice="player"]',element=>element.click());
    await page.waitForSelector('dialog[open] [data-processing-work-summary][data-work-source="player"]');
    await shot('resume-player-'+width);await click('Confirmer');await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
    assert.equal(await page.evaluate(()=>window.__workCommands.at(-1).actorId),'player');assert.equal(await page.evaluate(()=>window.__mutations),2);
    assert((await visibleText()).includes('Travail du joueur'));assert.equal((await visibleText()).includes('R?serve salari?e ? 0 h joueur'),false);
    results.push({width,preparationActor:true,resumeActor:true,noOverflow:true,keyboard:true,replay:width===390});
  }
  await openProcessing(390);await page.evaluate(()=>window.__processingControl.delay=500);
  await page.$eval('[data-work-actor-choice="player"]',element=>element.click());await page.waitForFunction(()=>window.__workQuotes.length===1);
  await page.evaluate(()=>window.__processingControl.delay=20);await page.$eval('[data-work-actor-choice="staff-anna"]',element=>element.click());
  await page.waitForFunction(()=>window.__workQuotes.length===2);await new Promise(resolve=>setTimeout(resolve,650));
  assert.equal(await page.$eval('[data-work-actor-choice="staff-anna"]',element=>element.checked),true);
  assert.equal(await page.$eval('[data-processing-work-summary]',element=>element.dataset.workSource),'employee');
  await page.evaluate(()=>window.__processingControl.fail=true);await page.$eval('[data-work-actor-choice="player"]',element=>element.click());
  await page.waitForFunction(()=>document.body.innerText.includes('Devis momentanément indisponible.'));
  assert.equal(await page.$eval('[data-prepare-lot]',element=>element.disabled),true);assert.equal(await page.evaluate(()=>window.__mutations),0);
  results.push({staleResponseDiscarded:true,failedQuoteBlocksPreparation:true});
 }else if(quoteRecovery){
  const dialogButton=async(label)=>{
    const handle=await page.evaluateHandle(text=>[...document.querySelectorAll('dialog[open] button')].find(button=>button.textContent.trim()===text),label);
    const button=handle.asElement();assert(button,`Dialog control missing: ${label}`);await button.click();await handle.dispose();
  };
  const openQuote=async(scenario,width)=>{
    await page.setViewport({width,height:width<700?844:1050,isMobile:width<700,hasTouch:width<700});
    await page.goto(origin+'/?loyal&recovery='+scenario,{waitUntil:'networkidle0'});
    await page.waitForSelector('[aria-label="Tes lots"] button');
    await page.click('[aria-label="Tes lots"] button');
    await page.waitForSelector('[aria-label="Voir l’offre Grossistes"]');
    await page.click('[aria-label="Voir l’offre Grossistes"]');
    await page.focus('input[type="number"]');await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.keyboard.press('Backspace');
    await page.type('input[type="number"]','20');
    await click('Voir le montant net');await page.waitForSelector('dialog[open]');
    assert.equal(await page.evaluate(()=>window.__sales.length),0,'Reading a quote does not sell anything');
    return page.$eval('dialog[open] dl',element=>element.innerText);
  };
  const assertRequote=()=>page.waitForFunction(()=>[...document.querySelectorAll('dialog[open] button')].some(button=>button.textContent.trim()==='Recalculer l’offre'));
  for(const [scenario,width] of [['offer',1440],['offer',320],['storage',390]]){
    const oldTotals=await openQuote(scenario,width);
    await dialogButton('Confirmer · 20 g');await assertRequote();
    assert.equal(await page.evaluate(()=>window.__mutations),0,'Rejected quote never removes stock or credits money');
    assert.equal(await page.evaluate(()=>window.__snapshot().stocks[0].remainingUnits),1200);
    assert.equal(await page.evaluate(()=>window.__snapshot().cashCents),100000);
    await noOverflow();await shot('rejected-'+scenario+'-'+width);
    if(width===320){
      await page.evaluate(()=>{window.__control.failQuotes=1;});
      await dialogButton('Recalculer l’offre');
      await page.waitForFunction(()=>document.querySelector('dialog[open] [role="alert"]')?.textContent.includes('momentanément'));
      await assertRequote();
      assert.equal(await page.evaluate(()=>window.__sales.length),1,'A failed recalculation never retries the rejected sale');
      assert.equal(await page.$eval('dialog[open] dl',element=>element.innerText),oldTotals,'Failure keeps the rejected totals visible for context');
    }
    await dialogButton('Recalculer l’offre');
    await page.waitForFunction(()=>[...document.querySelectorAll('dialog[open] button')].some(button=>button.textContent.trim()==='Confirmer · 20 g'));
    const newTotals=await page.$eval('dialog[open] dl',element=>element.innerText);
    assert.notEqual(newTotals,oldTotals,'The new authoritative amount is presented before another confirmation');
    assert.equal(await page.evaluate(()=>window.__sales.length),1,'Recalculating never sells automatically');
    const quotes=await page.evaluate(()=>window.__quotes);
    assert.equal(quotes[0].units,200,'Custom 20 g quantity sent in tenths of a gram');
    for(const quote of quotes.slice(1))assert.deepEqual(quote,quotes[0],'Recalculation retains exact stock/channel/policy/quantity');
    await noOverflow();await shot('recalculated-'+scenario+'-'+width);
    // Activation by keyboard must still require the separate confirmation.
    await page.$eval('dialog[open] footer button:last-child',element=>element.focus());
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
    const sales=await page.evaluate(()=>window.__sales);
    assert.equal(sales.length,2);assert.notEqual(sales[0].quoteId,sales[1].quoteId);assert.notEqual(sales[0].requestKey,sales[1].requestKey);
    assert.notEqual(sales[0].expectedPayoutCents,sales[1].expectedPayoutCents);
    assert.equal(await page.evaluate(()=>window.__mutations),1);assert.equal(await page.evaluate(()=>window.__snapshot().stocks[0].remainingUnits),1000);
    results.push({scenario,width,explicitRecalculation:true,preservedRequest:true,newAmountConfirmed:true,recalculationFailure:width===320});
  }
  await openQuote('network',390);
  await dialogButton('Confirmer · 20 g');
  await page.waitForFunction(()=>document.querySelector('dialog[open] [role="alert"]')?.textContent.includes('Connexion interrompue'));
  assert.equal(await page.evaluate(()=>window.__mutations),1,'Fixture applied the sale before the response was lost');
  assert.equal(await page.evaluate(()=>window.__quotes.length),1,'Ambiguous network failure must not create a new quote');
  await page.evaluate(()=>window.__expireQuote());
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert(await page.$eval('dialog[open] [role="alert"]',element=>element.textContent.includes('Connexion interrompue')),'A passive refresh preserves the transaction error');
  assert.equal(await page.$$eval('dialog[open] button',buttons=>buttons.some(button=>button.textContent.trim()==='Recalculer l’offre')),false);
  await dialogButton('Revenir');await page.waitForSelector('[data-pending-commerce-sale]');
  await page.click('[data-pending-commerce-sale] button');await page.waitForSelector('dialog[open]');
  assert(await page.$eval('dialog[open] [role="status"]',element=>element.textContent.includes('même demande')),'Reopening clearly explains idempotent verification');
  assert.equal(await page.evaluate(()=>window.__quotes.length),1,'Verifying a pending sale never creates another quote');
  await dialogButton('Revenir');await page.waitForSelector('[data-pending-commerce-sale]');
  await click('Voir le montant net');await page.waitForSelector('dialog[open]');
  assert.equal(await page.evaluate(()=>window.__quotes.length),1,'The normal sale action also resumes the pending request');
  assert.equal(await page.evaluate(()=>window.__sales.length),1,'Closing and reopening never submits a sale');
  await dialogButton('Vérifier la vente');await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
  const replay=await page.evaluate(()=>({sales:window.__sales,mutations:window.__mutations,quotes:window.__quotes.length,stock:window.__snapshot().stocks[0].remainingUnits}));
  assert.equal(replay.sales.length,2);assert.deepEqual(replay.sales[1],replay.sales[0],'Lost response reuses the complete original idempotent request');
  assert.equal(replay.mutations,1);assert.equal(replay.quotes,1);assert.equal(replay.stock,1000);
  assert.equal(await page.$('[data-pending-commerce-sale]'),null,'A verified receipt clears the pending sale');
  results.push({scenario:'network-response-lost',width:390,expiredBeforeRetry:true,errorSurvivesRefresh:true,closeAndReopenPreserved:true,identicalRequestKey:true,singleSale:true});
  await openQuote('reload',390);
  await dialogButton('Confirmer · 20 g');
  await page.waitForFunction(()=>document.querySelector('dialog[open] [role="alert"]')?.textContent.includes('Connexion interrompue'));
  const original=await page.evaluate(()=>window.__sales[0]);
  await page.reload({waitUntil:'networkidle0'});
  await page.waitForSelector('[data-pending-commerce-sale]');
  assert.equal(await page.evaluate(()=>window.__sales.length),0,'No automatic sale on reload');
  const second=await browser.newPage();
  await second.setRequestInterception(true);
  second.on('request',r=>new URL(r.url()).origin===origin?void r.continue():void r.abort());
  await second.goto(origin+'/?loyal&recovery=reload&other=1',{waitUntil:'networkidle0'});
  assert.equal(await second.$('[data-pending-commerce-sale]'),null,'A different account cannot resume the sale');
  await second.goto(page.url(),{waitUntil:'networkidle0'});
  await second.waitForSelector('[data-pending-commerce-sale]');
  await page.click('[data-pending-commerce-sale] button');
  await page.waitForSelector('dialog[open]');
  await dialogButton('Vérifier la vente');
  await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
  await second.waitForFunction(()=>!document.querySelector('[data-pending-commerce-sale]'));
  assert.deepEqual(await page.evaluate(()=>window.__sales),[original]);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('mock:ledger')).count),1);
  assert.equal(await page.evaluate(()=>window.__quotes.length),0);
  assert.equal(await second.evaluate(()=>window.__sales.length),0);
  await second.close();
  results.push({scenario:'reload-after-commit',ownerIsolated:true,secondTabCleared:true,sameRequest:true,singleSale:true});
 }else{
 for(const width of [320,390,768,1440]){
  await page.setViewport({width,height:width<700?844:1050,isMobile:width<700,hasTouch:width<700});
  await page.goto(origin+'/?loyal',{waitUntil:'networkidle0'});
  await page.waitForSelector('[aria-label="Tes lots"]');await shot('lots-'+width);
  await prepare();await noOverflow();await shot('circuits-'+width);
  await page.click('[aria-label="Voir l’offre Vente en ligne"]');
  await page.waitForSelector('input[type="number"]');
  assert((await visibleText()).includes('Qualité du lot 9,0/10'));
  assert.equal(await page.$eval('input[type="number"]',e=>e.checkVisibility()),true);
  assert.equal((await visibleText()).includes('Quantité à vendre (g)'),true,'Quantity is directly editable');
  await page.focus('input[type="number"]');await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.keyboard.press('Backspace');
  await page.waitForSelector('input[type="number"]',{visible:true});await page.type('input[type="number"]','20');
  await click('Voir le montant net');await page.waitForSelector('dialog[open]');assert((await page.$eval('dialog',e=>e.innerText)).includes('Qualité 9,0/10'));await shot('confirmation-'+width);await confirm();
  await page.waitForFunction(()=>document.body.textContent.includes('100 g restants'));await noOverflow();
  assert((await visibleText()).includes('Clients satisfaits'));assert((await visibleText()).includes('Aucun nouveau client cette fois'));
  await shot('vente-terminee-'+width);
  assert.equal(await page.$('[aria-label="Circuits de vente"]'),null,'Receipt is its own step');
  await click('Vendre le reste');await page.waitForSelector('[aria-label="Circuits de vente"]');
  await page.click('[aria-label="Voir l’offre Grossistes"]');
  await click('Voir le montant net');await confirm();
  assert((await visibleText()).includes('Clientèle directe inchangée'));await click('Retour aux lots');
  await page.waitForFunction(()=>document.body.textContent.includes('Ta réserve est vide'));
  assert.equal(await page.evaluate(()=>window.__sales.length),2);
  results.push({width,prepareBeforeDistribution:true,optionalAdjustments:true,partialSale:true,wholesaleRemainder:true});
 }
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 await page.goto(origin+'/',{waitUntil:'networkidle0'});
 await prepare();await page.click('[aria-label="Voir l’offre Vente en ligne"]');
 await click('Trouver l’ordinateur en boutique');
 await page.waitForSelector('[aria-label="Matériel de vente en ligne"]');
 await click('Acheter l’ordinateur');await click('Confirmer l’achat');
 await page.waitForFunction(()=>document.querySelector('[aria-label="Matériel de vente en ligne"]')?.textContent.includes('Ordinateur déjà acheté'));
 await shot('ordinateur-boutique-390');
 await page.click('[aria-labelledby="equipment-catalog-title"] header button:first-child');
 await click('Activer Internet');await confirm();
 await page.waitForFunction(()=>document.body.innerText.includes('Voir le montant net'));
 // Prepared inventory can be resumed without paying for preparation again.
 await click('← Comparer les offres');await click('← Changer de lot');
 await page.waitForSelector('[aria-label="Tes lots"]');
 assert((await visibleText()).includes('Déjà préparé'));
 await page.$eval('[aria-label="Tes lots"] button:first-child',e=>e.click());
 await page.waitForSelector('[aria-label="Circuits de vente"]');
 await page.click('[aria-label="Voir l’offre CBD shops"]');
 await click('Voir le montant net');await confirm();
 await page.waitForFunction(()=>document.body.innerText.includes('Tout ce produit a été vendu.'));
 await noOverflow();
 // Satisfaction and actual clientele changes are separate outcomes.
 for(const scenario of [{score:9,label:'Clients satisfaits',change:'+3 clients fidèles'}, {score:7.5,label:'Clients mitigés',change:'Aucun nouveau client cette fois'}, {score:6,label:'Clients déçus',change:'11 clients perdus'}]) {
   await page.goto(origin+'/?loyal&quality='+scenario.score,{waitUntil:'networkidle0'});
   await prepare(scenario.score);await page.click('[aria-label="Voir l’offre Vente en ligne"]');
   await click('Voir le montant net');await confirm();
   await page.waitForSelector('[aria-label="Bilan clientèle"]');
   const feedback=await page.$eval('[aria-label="Bilan clientèle"]',e=>e.innerText);
   assert(feedback.includes(scenario.label));assert(feedback.includes(scenario.change));
   await noOverflow();await shot('satisfaction-'+scenario.score);
 }
 for(const scenario of [{key:'gain',score:9,label:'Boutiques satisfaites',change:'+1 boutique partenaire'}, {key:'loss',score:6.5,label:'Boutiques déçues',change:'1 boutique perdue'}]) {
   await page.goto(origin+'/?loyal&shops='+scenario.key+'&quality='+scenario.score,{waitUntil:'networkidle0'});
   await prepare(scenario.score);await page.click('[aria-label="Voir l’offre CBD shops"]');
   await page.$eval('details summary',e=>e.click());
   assert((await visibleText()).includes('20 partenaires maximum'));
   await click('Voir le montant net');await confirm();await page.waitForSelector('[aria-label="Bilan clientèle"]');
   const feedback=await page.$eval('[aria-label="Bilan clientèle"]',e=>e.innerText);
   assert(feedback.includes(scenario.label));assert(feedback.includes(scenario.change));
   await noOverflow();await shot('partenaires-'+scenario.key);
 }
 // A real transformation uses its yield and preserves the unprocessed flowers.
 await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
 await page.goto(origin+'/?loyal&hash',{waitUntil:'networkidle0'});
 await page.waitForSelector('[aria-label="Tes lots"]');await page.$eval('[aria-label="Tes lots"] button:first-child',e=>e.click());
 await page.waitForSelector('select');await page.select('select','dry-sift');
 assert.equal(await page.$eval('[data-screen]',e=>getComputedStyle(e.querySelector('section[aria-labelledby]')).animationName),'none','Reduced motion respected');
 await shot('transformation-390');await noOverflow();
 await click('Transformer et continuer');await confirm();
 await page.waitForSelector('[aria-label="Circuits de vente"]');
 assert.equal(await page.evaluate(()=>window.__preparedRoute),'dry-sift');
 assert((await visibleText()).includes('Hash tamisé'));
 assert((await visibleText()).includes('min. 7,5/10'));
 assert((await visibleText()).includes('Qualité du lot 9,0/10'));
 await page.click('[aria-label="Voir l’offre Grossistes"]');await click('Voir le montant net');await confirm();
 await click('Retour aux lots');await page.waitForSelector('[aria-label="Tes lots"]');
 assert((await visibleText()).includes('Fleurs entières'));
 await page.$eval('[aria-label="Tes lots"] button:first-child',e=>e.click());
 await page.waitForSelector('[aria-label="Circuits de vente"]');
 await page.click('[aria-label="Voir l’offre Grossistes"]');await click('Voir le montant net');await confirm();
 await click('Retour aux lots');await page.waitForFunction(()=>document.body.innerText.includes('Ta réserve est vide'));
 // The illustrated overview keeps progression, subscription and sales easy to inspect.
 for(const width of [320,390,768,1440]) {
   await page.setViewport({width,height:width<700?844:1050,isMobile:width<700,hasTouch:width<700});
   await page.goto(origin+'/?loyal&overview&reputation=312',{waitUntil:'networkidle0'});
   await page.waitForSelector('[aria-label="Mon commerce"]');
   await page.click('[aria-label="Mon commerce"] > summary');
   await page.waitForFunction(()=>[...document.querySelectorAll('[aria-label="Mon commerce"] img')].every(img=>img.complete&&img.naturalWidth>0));
   assert.equal(await page.$eval('[aria-label="Ta réputation"] progress',e=>e.value),28);
   const overviewText=await page.$eval('[aria-label="Mon commerce"]',e=>e.innerText);
   assert(overviewText.includes('288 points'));assert(overviewText.includes('Signature locale'));assert.equal(await page.$eval('[aria-label="Mon commerce"] [aria-label="Clientèle en ligne"]',e=>e.innerText.includes('0')),true);
   assert.equal(await page.$$eval('[aria-label="Dernières ventes"] > ul > li',rows=>rows.length),3);
   const panel=await page.$('[aria-label="Mon commerce"]');await panel.screenshot({path:resolve(output,'mon-commerce-'+width+'.png')});
   await page.$eval('[aria-label="Mon commerce"] details > summary',e=>e.click());
   assert.equal(await page.$$eval('[aria-label="Mon commerce"] [aria-current="step"]',nodes=>nodes.length),1);
   await page.$eval('[aria-label="Mon commerce"] details > summary',e=>e.click());
   await page.$eval('[aria-label="Dernières ventes"] details > summary',e=>e.click());
   assert((await visibleText()).includes('133,56'));await noOverflow();
   if(width===390) {
     await click('Couper la reconduction');await confirm();
     assert((await visibleText()).includes('Reconduction désactivée'));assert((await visibleText()).includes('Internet actif'));
     await click('Réactiver la reconduction');await confirm();assert((await visibleText()).includes('Reconduction activée'));
   }
 }
 await page.goto(origin+'/?loyal&reputation=3000',{waitUntil:'networkidle0'});
 await page.click('[aria-label="Mon commerce"] > summary');
 assert.equal(await page.$eval('[aria-label="Ta réputation"] progress',e=>e.value),100);
 assert((await visibleText()).includes('Dernier palier atteint'));
 }
 assert.deepEqual(errors,[]);
 const report={passed:true,results,...(shopPricing?{shopPricing:true}:processingChoiceOnly?{processingActorChoice:true}:quoteRecovery?{quoteRecovery:true}:{computerPurchase:true,internetActivation:true,preparedStockResumed:true,hashTransformation:true,reducedMotion:true,customerFeedback:true,shopPartners:true,commerceOverview:true}),errors};
 await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({...report,output}));
}catch(error){
 const pages=await browser?.pages();const lastPage=pages?.at(-1);
 await writeFile(resolve(output,'failure.json'),JSON.stringify({error:error.message,stack:error.stack,errors,results,body:lastPage?await lastPage.evaluate(()=>document.body.innerText).catch(()=>null):null},null,2));
 throw error;
}finally{await browser?.close();await server.close();}
