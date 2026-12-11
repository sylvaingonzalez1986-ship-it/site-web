/** Real market and business components, isolated operations API; no real account. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer, transformWithOxc } from 'vite';
import { Launcher } from 'chrome-launcher';
import puppeteer from 'puppeteer-core';

const starter = process.argv.includes('--first-sale');
const baseline = process.argv.includes('--before');
const firstOnline = process.argv.includes('--first-online');
const root = process.cwd(), output = resolve(root, starter ? 'output/commerce-premiere-vente/' + (baseline ? 'avant' : 'apres') : firstOnline ? 'output/commerce-premiere-commande/' + (baseline ? 'avant' : 'apres') : 'output/online-commerce'), port = 3251;
const modules = {
  entry: `import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
import {KqMarketHub} from '/src/components/placard/KqMarketHub';
import {KqTreasuryManagement} from '/src/components/placard/KqTreasuryManagement';
import {KqPlacardMap} from '/src/components/placard/KqPlacardMap';
import {createKqTutorialApi,KqTutorialApiProvider} from '/src/components/placard/KqTutorialApiContext';
import {createKqOperationsLesson,applyKqOperationsRequest,getKqOperationsCommerce} from '/src/lib/kanab-quest-operations-lesson';
let state=createKqOperationsLesson('market');const raw=getKqOperationsCommerce(state).rawLots[0];
state=applyKqOperationsRequest(state,{path:'/api/arena/placard/commerce',method:'POST',body:{action:'prepare',flowerId:raw.flowerId,route:'raw',expectedCostCents:raw.options.find(row=>row.route==='raw').market.processingCostCents}}).state;
const prepared=state.trial.commerce.stocks[0];state.trial.commerce.stocks=[{...prepared,id:'11111111-1111-4111-8111-111111111111',name:'Lot témoin · 10 g',initialUnits:100,remainingUnits:100,equivalentUnits:100,originalUnits:400},{...prepared,id:'22222222-2222-4222-8222-222222222222',name:'Lot côtier · 30 g',initialUnits:300,remainingUnits:300,equivalentUnits:300,originalUnits:400}];
state.trial.commerce.clients=0;state.trial.commerce.reputation=0;
if (${JSON.stringify(starter)} && !new URLSearchParams(location.search).has('equipped')) {
 const c=state.trial.commerce;
 c.computerOwned=false;c.shopPartners=0;c.campaign.shopPartnersStart=0;c.prospectedShops=[];
 c.online.site={...c.online.site,createdAt:null,active:false};
 c.business.shop={...c.business.shop,createdAt:null,active:false};
 if(new URLSearchParams(location.search).has('low'))c.stocks[1]={...c.stocks[1],juryScore:5,storage:undefined};
}
window.requests=[];window.fixture=()=>getKqOperationsCommerce(state);
const request=async(url,options={})=>{const target=new URL(String(url),location.origin);const path=target.pathname+target.search;const body=options.body?JSON.parse(options.body):{};const method=options.method??'GET';window.requests.push({path,method,body});
try{const result=applyKqOperationsRequest(state,{path,method,body});state=result.state;return Response.json(result.payload)}catch(error){return Response.json({error:error.message},{status:400})}};
const api=createKqTutorialApi(request);
function App(){const[view,setView]=useState('market');const[section,setSection]=useState('sales');const[,refresh]=useState(0);
const change=()=>{api.notify('kq:equipment-updated');api.notify('kq:commerce-updated');refresh(value=>value+1)};
window.advance=async(hours=24)=>{const result=await request('/api/arena/placard/commerce',{method:'POST',body:JSON.stringify({action:'online',command:'advance-online-time',payload:{hours}})});if(!result.ok)throw new Error(await result.text());change()};
return <KqTutorialApiProvider api={api}><nav className="audit-navigation"><button onClick={()=>setView('map')}>Carte témoin</button><button onClick={()=>setView('invoices')}>Finances témoin</button></nav><div className="audit-surface">{view==='market'?<KqMarketHub section={section} onSectionChange={setSection} onOpenShop={()=>{}} onOpenTreasury={()=>setView('invoices')}/>:view==='invoices'?<KqTreasuryManagement section="invoices" onOpenShop={()=>{}}/>:<KqPlacardMap cashCents={state.trial.commerce.cashCents} tents={1} onOpenCollection={()=>{}} onOpen={(next,options)=>{window.lastNavigation={view:next,options};if(next==='market'){setSection(options?.marketSection??'sales');setView('market')}}}/>}</div></KqTutorialApiProvider>};createRoot(document.getElementById('root')).render(<App/>);`,
  'next/image': `import React from 'react';export default function Image({src,fill,priority,preload,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return <img {...props} src={src} style={{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}}/>;}`,
  'next/link': `import React from 'react';export const useLinkStatus=()=>({pending:false});export default function Link({prefetch,scroll,replace,...props}){return <a {...props}/>;}`,
  'next/navigation': `export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams();export const useRouter=()=>({push:()=>{},replace:()=>{},refresh:()=>{}});`,
};
const server=await createServer({root,configFile:false,envDir:false,cacheDir:resolve(output,'vite-cache'),resolve:{alias:{'@':resolve(root,'src')},dedupe:['react','react-dom']},optimizeDeps:{include:['react','react-dom','react-dom/client','lucide-react']},plugins:[{name:'online-audit',enforce:'pre',resolveId(id){if(id in modules)return '\0'+id},async load(id){if(id.startsWith('\0')&&modules[id.slice(1)])return(await transformWithOxc(modules[id.slice(1)],id+'.tsx',{lang:'tsx',jsx:{runtime:'automatic'}})).code},configureServer(vite){vite.middlewares.use((req,res,next)=>{if(req.url?.split('?')[0]!=='/')return next();res.setHeader('Content-Type','text/html');res.end('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}@font-face{font-family:AuditDisplay;src:url(/src/app/fonts/BarlowCondensed-Latin-Black.woff2);font-weight:900}@font-face{font-family:AuditDisplay;src:url(/src/app/fonts/BarlowCondensed-Latin-ExtraBold.woff2);font-weight:800}@font-face{font-family:AuditDisplay;src:url(/src/app/fonts/BarlowCondensed-Latin-Bold.woff2);font-weight:700}@font-face{font-family:AuditBody;src:url(/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2);font-weight:400 700}:root{--font-display:AuditDisplay;--font-body:AuditBody}*{box-sizing:border-box}body{margin:0;font-family:AuditBody,Arial,sans-serif;background:#174c3b}.audit-surface{max-width:1200px;margin:auto;padding:12px}button,a,select,input{font-family:inherit}.audit-navigation{padding:12px;display:flex;gap:12px}</style><div id="root"></div><script type="module" src="/@id/__x00__entry"></script></html>')})}}],server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null}});
let browser, page;
const checks=[];
try{
  await mkdir(output,{recursive:true});await server.listen();
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH || Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
  page=await browser.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.setRequestInterception(true);page.on('request',request=>void(request.url().startsWith('http://127.0.0.1:'+port)||request.url().startsWith('data:')?request.continue():request.abort()));
  await page.setViewport({width:1440,height:1000});await page.goto('http://127.0.0.1:'+port,{waitUntil:'networkidle0'});await page.evaluate(()=>document.fonts.ready);
  const click=async(text,exact=false)=>{const found=await page.waitForFunction((text,exact)=>[...document.querySelectorAll('button')].find(node=>(exact?node.textContent.trim()===text:node.textContent.includes(text))&&!node.disabled&&node.getBoundingClientRect().height>0),{},text,exact);await found.asElement().click();await found.dispose()};
  const fill=async(label,value)=>{const handle=await page.waitForFunction(label=>[...document.querySelectorAll('label')].find(node=>node.textContent.startsWith(label))?.querySelector('input'),{},label);const node=handle.asElement();await node.focus();await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.keyboard.press('Backspace');await page.keyboard.type(String(value));await node.press('Tab');await handle.dispose()};
  const fixture=()=>page.evaluate(()=>window.fixture());
  const preparation='[aria-label="Préparer des paquets pour la vente en ligne"]',dashboard='[aria-label="Tableau de bord des ventes en ligne"]';
  const noPreparation=async(location)=>{assert.equal(await page.$(preparation),null,location+' does not contain preparation');assert.equal(await page.$('input[aria-label^="Quantité de "]'),null,location+' does not sell packaging');assert.equal(await page.$('input[type="radio"][value="kraft"]'),null,location+' does not offer packaging choices');};
  const selectLot=async(name)=>{await page.waitForSelector('[aria-label="Tes lots"]');await page.evaluate(name=>{const button=[...document.querySelectorAll('[aria-label="Tes lots"] button')].find(button=>button.textContent.includes(name));if(!button)throw new Error('Missing lot '+name);button.click()},name);await page.waitForSelector('[aria-label="Circuits de vente"]');};
  const listingAction=async(name,label)=>{const handle=await page.waitForFunction((name,label)=>[...document.querySelectorAll('[aria-label="Tableau de bord des ventes en ligne"] li')].filter(item=>item.querySelector('strong')?.textContent===name).flatMap(item=>[...item.querySelectorAll('button')]).find(button=>button.textContent.includes(label)&&!button.disabled),{},name,label);await handle.asElement().click();await handle.dispose();};
  const filterListings=async(label,names)=>{await page.evaluate(label=>{const button=[...document.querySelectorAll('[aria-label="Filtrer les annonces"] button')].find(node=>node.textContent.startsWith(label));if(!button)throw new Error('Missing listing filter '+label);button.click()},label);await page.waitForFunction(names=>JSON.stringify([...document.querySelectorAll('[aria-label="Tableau de bord des ventes en ligne"] li')].filter(item=>item.querySelector('button')).map(item=>item.querySelector('strong')?.textContent))===JSON.stringify(names),{},names);};
  const selectedTab=()=>page.$eval('[aria-label="Les espaces du Marché"] [aria-selected="true"]',node=>node.textContent);
  const assertDashboardTotals=async(snapshot)=>{const expected={'Paquets vendus':snapshot.online.listings.reduce((sum,row)=>sum+row.soldPackets,0),'Paquets restants':snapshot.online.listings.reduce((sum,row)=>sum+row.remainingPackets,0),'Commandes':snapshot.online.stats.orders,'Ventes TTC':snapshot.online.stats.revenueCents/100,'Versé en trésorerie':snapshot.online.stats.netRevenueCents/100,'Quantité vendue':snapshot.online.stats.soldGrams};for(const [label,value]of Object.entries(expected)){const text=await page.$eval(dashboard,(section,label)=>[...section.querySelectorAll('dt')].find(node=>node.textContent===label)?.nextElementSibling?.firstChild?.textContent??'',label);assert.equal(Number(text.replace(/[^\d,.-]/g,'').replace(',','.')),value,'Dashboard total: '+label);}};

  if(starter){
    const summary=[];
    const shot=async(name)=>{
      await page.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled(document.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished));});
      await page.screenshot({path:resolve(output,name+'.png'),fullPage:true});
    };
    const tap=async(sel,mobile)=>{
      const button=await page.waitForSelector(sel,{visible:true});
      await button.scrollIntoView();
      if(mobile)await button.tap();else{await button.focus();await page.keyboard.press('Enter');}
      await button.dispose();
    };
    for(const [width,height,low] of [[320,740,false],[390,844,false],[844,390,true],[1440,900,false]]){
      const mobile=width!==1440;
      await page.setViewport({width,height,isMobile:mobile,hasTouch:mobile});
      await page.goto('http://127.0.0.1:'+port+(low?'/?low=1':''),{waitUntil:'networkidle0'});
      await page.waitForFunction(()=>window.fixture && document.querySelectorAll('button').length>0);
      const before=await fixture();assert.equal(before.computerOwned,false);assert.equal(before.shopPartners,0);assert.equal(before.online.site.active,false);
      await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.includes('Lot côtier')));
      const target=await page.evaluateHandle(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Lot côtier')));
      await target.asElement().scrollIntoView();if(mobile)await target.asElement().tap();else{await target.asElement().focus();await page.keyboard.press('Enter');}await target.dispose();
      await page.waitForSelector('[aria-label="Circuits de vente"]');
      const available=await page.$$eval('[data-sales-channel]',cards=>cards.filter(e=>e.dataset.unavailable!=='true').map(e=>e.dataset.salesChannel));
      assert.ok(available.includes('wholesale'));assert.equal(available.includes('cbd-shop'),!low);assert.ok(!available.includes('online'));
      const channel=low?'wholesale':'cbd-shop';
      if(!baseline){
        assert.equal(await page.$eval('[data-starter-path]',e=>e.getAttribute('data-sales-channel')),channel);
        assert.equal(await page.$eval('[data-sales-channel] button',e=>e.textContent.trim()),'Voir le montant');
        assert.equal(await page.$eval('[data-sales-channel]',e=>e.getAttribute('data-sales-channel')),channel);
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
      await page.evaluate(()=>window.scrollTo(0,0));await shot('circuits-'+width);
      const buttonBottom = Math.round(await page.$eval('[data-sales-channel="'+channel+'"] button',e=>e.getBoundingClientRect().bottom + scrollY));
      await tap('[data-sales-channel="online"] button',mobile);
      await page.waitForSelector('[aria-label="Préparer des paquets pour la vente en ligne"]');
      if(!baseline){
        assert.equal(await page.$('input[aria-label^="Quantité de "]'),null);
        assert.match(await page.$eval('[aria-label="Préparer des paquets pour la vente en ligne"]',e=>e.textContent),/450\s*€.*sans abonnement/);
      }
      await shot('en-ligne-'+width);
      await click('Comparer les circuits');
      await tap('[data-sales-channel="'+channel+'"] button',mobile);
      await page.waitForSelector('#kq-sale-quantity');
      await page.$eval('#kq-sale-quantity',(e)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'20');e.dispatchEvent(new Event('input',{bubbles:true}));});
      await tap('[data-sale-review]',mobile);
      await page.waitForSelector('dialog[open]');
      const beforeCancel=await fixture();
      await click('Revenir',true);await page.waitForSelector('dialog[open]',{hidden:true});
      assert.equal((await fixture()).cashCents,beforeCancel.cashCents);
      assert.equal((await fixture()).stocks[1].remainingUnits,300);
      assert.equal(await page.evaluate(()=>window.requests.filter(r=>r.body.action==='sell').length),0);
      await tap('[data-sale-review]',mobile);await page.waitForSelector('dialog[open]');await click('Confirmer',true);
      await page.waitForSelector('[data-commerce-sale-receipt]');
      const after=await fixture(),receipt=after.receipts[0];
      assert.equal(receipt.channel,channel);assert.equal(receipt.units,200);assert.equal(receipt.remainingUnits,100);
      assert.equal(after.cashCents-before.cashCents,receipt.netPayoutCents);
      assert.equal(after.stocks[0].remainingUnits,100);assert.equal(after.online.packaging.length,before.online.packaging.length);
      assert.equal(await page.evaluate(()=>window.requests.filter(r=>r.body.action==='sell').length),1);
      await shot('recu-'+width);
      summary.push({width,height,mode:mobile?'tactile émulé':'clavier sur étapes clés',channel,netCents:receipt.netPayoutCents,remainingGrams:receipt.remainingUnits/10,quality:before.stocks[1].juryScore,buttonBottom});
    }
    await page.goto('http://127.0.0.1:'+port+'/?equipped=1',{waitUntil:'networkidle0'});
    await page.waitForFunction(()=>window.fixture && Array.from(document.querySelectorAll('button')).some(b=>b.textContent.includes('Lot côtier')));
    assert.equal((await fixture()).computerOwned,true);
    await click('Lot côtier');await tap('[data-sales-channel="online"] button',false);
    await page.waitForSelector('input[type="radio"][value="kraft"]');
    assert.equal(await page.$$eval('input[type="radio"]',e=>e.filter(i=>['kraft','printed','glass'].includes(i.value)).length),3);
    await shot('temoin-equipe');
    assert.deepEqual(errors,[]);
    await writeFile(resolve(output,'result.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary));
  } else if(firstOnline) {
    const report=[];
    const activate=async(sel,mobile)=>{
      const el=await page.waitForSelector(sel,{visible:true});await el.scrollIntoView();
      if(mobile)await el.tap();else{await el.focus();await page.keyboard.press('Enter');}
      await el.dispose();
    };
    const screenshot=async(name)=>{await page.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled(document.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished));});await page.screenshot({path:resolve(output,name+'.png'),fullPage:true});};
    for(const [width,height] of [[320,740],[390,844],[844,390],[1440,900]]){
      const mobile=width!==1440;
      await page.setViewport({width,height,hasTouch:mobile,isMobile:mobile});
      await page.goto('http://127.0.0.1:'+port,{waitUntil:'networkidle0'});
      await click('Lot côtier');await activate('[data-sales-channel="online"] button',mobile);
      await page.waitForSelector(preparation);
      await page.$eval('article[data-selected="true"] input[type="number"]',e=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'4');e.dispatchEvent(new Event('input',{bubbles:true}));});
      const starting=await fixture();
      await click('Acheter · 1 €',true);await click('Confirmer',true);
      await page.waitForFunction(()=>window.fixture().online.packaging.find(p=>p.code==='kraft-5')?.quantity===4);
      const equipped=await fixture();assert.equal(starting.cashCents-equipped.cashCents,100);
      await fill('Nombre de paquets','4');await fill('Ton prix TTC par paquet','9.13');
      await click('Préparer 4 paquets et mettre en vente');await click('Confirmer',true);
      await page.waitForFunction(()=>window.fixture().online.listings.length===1);
      await page.waitForSelector('[data-online-listings-heading]');
      const posted=await fixture();
      assert.equal(posted.online.site.tier,'basic');assert.equal(posted.online.stats.orders,0);
      assert.equal(posted.cashCents,equipped.cashCents);
      assert.equal(posted.online.listings[0].remainingPackets,4);
      assert.equal(posted.stocks[1].remainingUnits,100);
      assert.equal(posted.online.packaging.find(p=>p.code==='kraft-5')?.quantity??0,0);
      await screenshot('mise-en-rayon-'+width);
      const journal='[data-online-sales-journal]',summary=journal+' > summary';
      await activate(summary,mobile);
      await page.waitForFunction(()=>document.querySelector('[data-online-sales-journal]')?.textContent.includes('Aucune vente effectuée'));
      await activate(summary,mobile);
      let hours=0;
      while((await fixture()).online.stats.orders===0 && hours<240){await page.evaluate(()=>window.advance(1));hours++;}
      const sold=await fixture(),receipt=sold.online.recentSales[0];
      assert.equal(sold.online.stats.orders,1);assert.equal(sold.online.recentSales.length,1);
      assert.equal(sold.online.listings[0].remainingPackets,3);assert.equal(sold.stocks[1].remainingUnits,100);
      assert.equal(sold.cashCents-posted.cashCents,receipt.netPayoutCents);
      assert.equal(sold.online.stats.netRevenueCents,receipt.netPayoutCents);
      assert.equal(receipt.payoutCents,913);
      if(!baseline){
        await page.waitForSelector('[data-latest-online-payout]');
        assert.equal(await page.$eval('[data-latest-online-payout]',el=>el.dataset.latestOnlinePayout),String(receipt.netPayoutCents));
        assert.ok(await page.evaluate(()=>document.querySelector('[data-online-sales-journal]').compareDocumentPosition(document.querySelector('[data-online-listings-heading]')) & Node.DOCUMENT_POSITION_FOLLOWING));
      }
      await page.evaluate(()=>window.scrollTo(0,0));
      await screenshot('premiere-vente-'+width);
      for(let i=0;i<2;i++){
        await activate(summary,mobile);
        await page.waitForSelector('[data-online-sale]');
        assert.equal(await page.$$eval('[data-online-sale]',e=>e.length),1);
        assert.equal(await page.$eval('[data-online-sale]',e=>e.dataset.onlineSale),'flower:'+receipt.id);
        assert.equal((await fixture()).cashCents,sold.cashCents);
        if(i===0)await screenshot('recu-'+width);
        await activate(summary,mobile);
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
      report.push({width,height,hours,cashBeforePurchase:starting.cashCents,cashAfterPublication:posted.cashCents,cashAfterSale:sold.cashCents,receipt,remainingPackets:sold.online.listings[0].remainingPackets});
    }
    assert.deepEqual(errors,[]);
    await writeFile(resolve(output,'result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
  } else {
  const mainLot='Lot côtier · 30 g',otherLot='Lot témoin · 10 g';
  await page.waitForSelector('[aria-label="Tes lots"]');await noPreparation('Initial lot selection');assert.equal(await page.$(dashboard),null);
  assert.equal((await fixture()).online.stats.orders,0);checks.push('initial lot selection contains no online form packaging shop or dashboard');
  assert.equal(await page.$('img[src="/placard/market-counter-v2.webp"]'),null,'Sales have no shared illustrated banner');
  for(const width of [320,390,768,1440]){
    await page.setViewport({width,height:1000});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'market overflow at '+width);
    await page.screenshot({path:resolve(output,'market-'+width+'.png'),fullPage:true});
    if(width===1440){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:resolve(output,'market-preview.png')});}
  }
  checks.push('market fits phone tablet and desktop');
  await click('Tableau de bord');await page.waitForSelector(dashboard);await noPreparation('Empty dashboard');assert.equal(await page.$('[aria-label="Tes lots"]'),null);assert.equal((await fixture()).online.listings.length,0);
  await click('Préparer une nouvelle annonce');await page.waitForSelector('[aria-label="Tes lots"]');await noPreparation('Dashboard preparation entry');assert.equal(await page.$(dashboard),null);
  await selectLot(mainLot);await noPreparation('Distribution');assert.equal(await page.$(dashboard),null);
  for(const channel of ['CBD shops','Grossistes']){await page.click('[aria-label="Voir l’offre '+channel+'"]');await page.waitForFunction(channel=>document.querySelector('#commerce-step-title')?.textContent===channel,{},channel);await noPreparation(channel);assert.equal(await page.$(dashboard),null);await click('Comparer les circuits');await page.waitForSelector('[aria-label="Circuits de vente"]');}
  checks.push('distribution shops and wholesale do not expose the online preparation form');
  await page.click('[aria-label="Préparer des paquets pour ma boutique en ligne"]');await page.waitForSelector(preparation);assert.equal(await page.$(dashboard),null);
  assert((await page.$eval(preparation,node=>node.textContent)).includes(mainLot),'The second lot remains selected in preparation');
  await page.waitForFunction(()=>[...document.images].filter(img=>img.src.includes('/packaging-')).length===3&&[...document.images].filter(img=>img.src.includes('/packaging-')).every(img=>img.complete&&img.naturalWidth>0));checks.push('three realistic package illustrations load only in preparation');
  for(const width of [320,390,768,1440]){await page.setViewport({width,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'preparation overflow at '+width);await page.screenshot({path:resolve(output,'preparation-'+width+'.png'),fullPage:true});}
  const initial=await fixture();await click('Acheter · 2,50');await click('Confirmer',true);
  await page.waitForFunction(()=>window.fixture().online.packaging.find(item=>item.code==='kraft-5').quantity===10);
  assert.equal((await fixture()).cashCents,initial.cashCents-250);checks.push('packaging purchase confirmed once');
  await fill('Nombre de paquets','6');await fill('Ton prix TTC par paquet','9.13');
  await click('Préparer 6 paquets et mettre en vente');await click('Confirmer',true);
  await page.waitForFunction(()=>window.fixture().online.listings.length===1);await page.waitForSelector(dashboard);await noPreparation('Dashboard after publication');assert.match(await selectedTab(),/Tableau de bord/);assert.equal(await page.evaluate(()=>document.activeElement?.matches('h1[data-commerce-view-heading]')),true,'Publication moves focus from the removed dialog to the dashboard heading');
  const created=await fixture();assert.equal(created.online.listings[0].packetPriceCents,913);assert.equal(created.online.listings[0].stockId,initial.stocks[1].id);
  assert.equal(created.stocks[1].remainingUnits,0);assert.equal(created.stocks[0].remainingUnits,initial.stocks[0].remainingUnits);
  assert.equal(created.online.stats.orders,0);assert.equal(created.online.listings[0].remainingPackets*created.online.listings[0].formatGrams,30);await assertDashboardTotals(created);checks.push('selected lot exact price and mass preserved with automatic redirect and no instant sale');
  await click('Gérer mon activité');await page.waitForSelector('[aria-label="Développer ma boutique en ligne"]');
  await page.waitForFunction(()=>[...document.images].some(img=>img.src.includes('market-social-missions-v2.webp')&&img.complete&&img.naturalWidth>0));
  checks.push('social mission illustration loads within business content');
  for(const width of [320,390,768,1440]){
    await page.setViewport({width,height:1000});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'business overflow at '+width);
    await page.screenshot({path:resolve(output,'business-'+width+'.png'),fullPage:true});
    if(width===1440){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:resolve(output,'business-preview.png')});}
  }
  checks.push('business progression fits phone tablet and desktop');
  await click('Lancer la mission gratuite');await click('Confirmer',true);await page.waitForFunction(()=>window.fixture().online.marketing.active!==null);
  await page.evaluate(()=>window.advance());const after=await fixture();
  assert.ok(after.online.stats.orders>0);assert.equal(after.online.followers,15);checks.push('marketing develops audience and time produces orders');
  await click('Tableau de bord');await page.waitForSelector(dashboard);await page.waitForFunction(()=>document.body.textContent.includes('Dernières commandes automatiques'));await noPreparation('Sales dashboard');
  const sales=after.online.recentSales;assert.equal(after.online.stats.orders,sales.reduce((sum,sale)=>sum+sale.packets,0));assert.equal(after.online.stats.revenueCents,sales.reduce((sum,sale)=>sum+sale.payoutCents,0));assert.equal(after.online.stats.soldGrams+after.online.listings[0].remainingPackets*5,30);await assertDashboardTotals(after);checks.push('dashboard orders revenue and stored grams reconcile with sales');
  await listingAction(mainLot,'Modifier le prix');await fill('Prix TTC du paquet','12.37');await click('Enregistrer',true);await click('Confirmer',true);
  await page.waitForFunction(()=>window.fixture().online.listings[0].packetPriceCents===1237);
  assert.equal((await fixture()).online.recentSales[0].packetPriceCents,913);checks.push('new price preserves historical sale prices');
  await listingAction(mainLot,'Mettre en pause');await click('Confirmer',true);await page.waitForFunction(()=>window.fixture().online.listings[0].status==='paused');
  const paused=await fixture(),orders=paused.online.stats.orders;await page.evaluate(()=>window.advance());const aged=await fixture();assert.equal(aged.online.stats.orders,orders);assert.ok(aged.online.listings[0].qualityScore<paused.online.listings[0].qualityScore);assert.equal(aged.online.listings[0].remainingPackets,paused.online.listings[0].remainingPackets);checks.push('paused packets age without selling');
  await page.setViewport({width:390,height:844});await page.screenshot({path:resolve(output,'listing-paused-mobile.png'),fullPage:true});
  await listingAction(mainLot,'Reprendre les ventes');await click('Confirmer',true);await page.waitForFunction(()=>window.fixture().online.listings[0].status==='active');
  const beforeClose=await fixture();await listingAction(mainLot,'Retirer du rayon');await page.waitForSelector('dialog[open]');assert.match(await page.$eval('dialog[open]',node=>node.textContent),/restent préparés/);await click('Confirmer',true);await page.waitForFunction(()=>window.fixture().online.listings[0].status==='closed');
  const closed=await fixture();assert.equal(closed.online.listings[0].remainingPackets,beforeClose.online.listings[0].remainingPackets);assert.equal(closed.cashCents,beforeClose.cashCents);assert.equal(closed.stocks[1].remainingUnits,0);assert.equal(closed.online.stats.orders,orders);assert.equal(await page.evaluate(()=>window.requests.filter(row=>row.method==='POST').at(-1).body.command),'close-listing');await assertDashboardTotals(closed);await filterListings('Retirées',[mainLot]);await filterListings('Toutes',[mainLot]);
  await page.evaluate(()=>window.advance());assert.equal((await fixture()).online.stats.orders,orders);await listingAction(mainLot,'Reprendre les ventes');await click('Confirmer',true);await page.waitForFunction(()=>window.fixture().online.listings[0].status==='active');await listingAction(mainLot,'Mettre en pause');await click('Confirmer',true);await page.waitForFunction(()=>window.fixture().online.listings[0].status==='paused');checks.push('pause and withdrawal preserve packets stop orders and both resume without discarding');
  await click('Préparer une nouvelle annonce');await page.waitForSelector('[aria-label="Tes lots"]');await noPreparation('New listing restarts from lots');await selectLot(otherLot);await noPreparation('New listing still requires circuit selection');await page.click('[aria-label="Préparer des paquets pour ma boutique en ligne"]');await page.waitForSelector(preparation);assert((await page.$eval(preparation,node=>node.textContent)).includes(otherLot));await fill('Nombre de paquets','2');await fill('Ton prix TTC par paquet','9.13');await click('Préparer 2 paquets et mettre en vente');await click('Confirmer',true);await page.waitForFunction(()=>window.fixture().online.listings.length===2);await page.waitForSelector(dashboard);await noPreparation('Dashboard after all bulk is packed');
  const allPacked=await fixture();assert.equal(allPacked.stocks.reduce((sum,stock)=>sum+stock.remainingUnits,0),0);assert.equal(allPacked.online.stats.soldGrams+allPacked.online.listings.reduce((sum,row)=>sum+row.remainingPackets*row.formatGrams,0),40);assert.match(await selectedTab(),/Tableau de bord/);await assertDashboardTotals(allPacked);checks.push('dashboard remains accessible when all bulk is packed and both lots reconcile');
  await filterListings('En pause',[mainLot]);await filterListings('En vente',[otherLot]);await filterListings('Toutes',[mainLot,otherLot]);checks.push('dashboard filters distinguish active paused and withdrawn listings');
  for(const width of [320,390,768,1440]){await page.setViewport({width,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'dashboard overflow at '+width);await page.screenshot({path:resolve(output,'dashboard-'+width+'.png'),fullPage:true});}
  const beforeDiscard=await fixture();await listingAction(mainLot,'Jeter les paquets');await click('Confirmer',true);
  await page.waitForFunction(()=>window.fixture().online.listings[0].status==='discarded');
  const discarded=await fixture();assert.equal(discarded.online.listings[0].remainingPackets,0);assert.equal(discarded.online.stats.orders,orders);
  assert.equal(discarded.cashCents,beforeDiscard.cashCents);assert.equal(discarded.stocks[1].remainingUnits,beforeDiscard.stocks[1].remainingUnits);assert.equal(discarded.online.listings[1].remainingPackets,2);
  checks.push('discard requires confirmation and never refunds restores bulk or invents orders');
  await page.setViewport({width:390,height:844});
  await click('Carte témoin',true);
  await page.select('[aria-label="Choisir un bâtiment"]','office');
  assert.equal(await page.$('[data-placard-activity="management"]'),null,'management removed from office');
  await page.select('[aria-label="Choisir un bâtiment"]','market');
  await page.click('[data-placard-activity="management"]');
  await page.waitForSelector('[aria-label="Développer ma boutique en ligne"]');
  assert.deepEqual(await page.evaluate(()=>window.lastNavigation),{view:'market',options:{marketSection:'management'}});
  checks.push('map places management in market and removes it from office');
  await page.focus('[role="tab"][aria-selected="true"]');await page.keyboard.press('Home');
  await page.waitForSelector('[aria-label="Les espaces du Marché"] [role="tab"][aria-selected="true"]');
  assert.match(await page.$eval('[aria-label="Les espaces du Marché"] [role="tab"][aria-selected="true"]',node=>node.textContent),/Transformer et vendre/);
  assert.deepEqual(await page.$$eval('[aria-label="Les espaces du Marché"] [role="tab"] strong',nodes=>nodes.map(node=>node.textContent)),['Transformer et vendre','Tableau de bord','Gérer mon activité']);
  await page.keyboard.press('ArrowRight');await page.waitForSelector(dashboard);assert.match(await selectedTab(),/Tableau de bord/);await noPreparation('Keyboard dashboard with no bulk');
  await page.keyboard.press('End');await page.waitForSelector('[aria-label="Développer ma boutique en ligne"]');
  checks.push('all three market sections support keyboard navigation including dashboard without bulk');
  await click('Finances témoin',true);await page.waitForSelector('[aria-label="Échéances des abonnements"]');
  const subscriptions=await page.$eval('[aria-label="Échéances des abonnements"]',node=>node.textContent);
  assert.match(subscriptions,/Boutique de base · sans abonnement/);assert.doesNotMatch(subscriptions,/Site suspendu|100\s*€/);
  assert.match(subscriptions,/Marché/);checks.push('finance destination opens invoices with correct free base subscription');
  assert.deepEqual(errors,[]);checks.push('no browser exception and no external network');
  await writeFile(resolve(output,'result.json'),JSON.stringify({passed:true,checks},null,2));console.log('Online commerce browser audit: '+checks.length+' checks passed.');
  }
}catch(error){if(page){await page.screenshot({path:resolve(output,'failure.png'),fullPage:true});console.log(await page.evaluate(()=>({buttons:[...document.querySelectorAll('button')].map(x=>({text:x.textContent,disabled:x.disabled})),fields:[...document.querySelectorAll('input')].map(x=>({type:x.type,value:x.value})),alerts:[...document.querySelectorAll('[role="status"],[role="alert"]')].map(x=>x.textContent),online:window.fixture?.().online})));}throw error}finally{if(browser)await browser.close();await server.close()}
