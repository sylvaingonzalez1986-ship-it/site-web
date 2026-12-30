/** Real storage and commerce components, isolated synthetic same-lot read/receipt fixture. */
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const source=readFileSync(new URL('./audit-placard-commerce.mjs',import.meta.url),'utf8');
const marker='let browser;const errors=[],results=[];';
if(source.split(marker).length!==2)throw Error('Commerce server fixture changed');
const firstId="c0a00002-0000-4000-8000-000000000002",secondId="c0a00002-0000-4000-8000-000000000003";
const entry=String.raw`
import React from 'react'; import {createRoot} from 'react-dom/client';import '/src/app/globals.css';import '/src/components/placard/kq-estran.css';
import {KqHarvestStorage} from '/src/components/placard/KqHarvestStorage';
import {KqCommerceDesk} from '/src/components/placard/KqCommerceDesk';
import {KqTutorialApiProvider,createKqTutorialApi} from '/src/components/placard/KqTutorialApiContext';
import {KqStaffRecoveryProvider} from '/src/components/placard/KqStaffRecoveryContext';
import {KqPlayerWorkAvailabilityContext} from '/src/components/placard/KqPlayerActionTime';
import {KqDryingBalance} from '/src/components/placard/KqDryingBalance';
import {createKqOperationsLesson,getKqOperationsStorage,getKqOperationsCommerce,getKqOperationsEquipment} from '/src/lib/kanab-quest-operations-lesson';
const firstId='c0a00002-0000-4000-8000-000000000002',secondId='c0a00002-0000-4000-8000-000000000003';
const lesson=createKqOperationsLesson('warehouse');
const query=new URLSearchParams(location.search);
const now='2026-12-26T00:00:00Z', later='2026-12-26T01:00:00Z';
const s=getKqOperationsStorage(lesson);s.serverNow=now;
const l=s.lots[0], units=l.projection.capacity.totalUnits;
l.flowerId=firstId;l.varietyName='Récolte des embruns';l.flowerStatus='available';l.trim={status:'in-progress',totalGrams:units/10,completedGrams:units/30};
l.dryingTransfer={flowerId:firstId,units,transferredAt:now};
l.projection.capacity={...l.projection.capacity,protectedUnits:units,overflowUnits:0,totalUnits:units,allocations:[{containerCode:'GLASS-3L',quantity:Math.ceil(units/1500),storedUnits:units}],overflowDeadlineAt:null};
l.projection.stage='curing';l.projection.progressPercent=55;l.projection.serverNow=now;l.projection.readyAt=later;
s.ownedContainers={'GLASS-3L':30};s.installedContainers=s.ownedContainers;s.capacity={totalUnits:45000,freeUnits:40000,reservedUnits:5000,overflowUnits:0,usedUnits:units*2};
const neighbor={...structuredClone(l),flowerId:secondId,dryingTransfer:{flowerId:secondId,units,transferredAt:now},varietyName:'Récolte des embruns'};
s.lots.push(neighbor);
const key='kq-passport-fixture';
if(query.has('reload')){const saved=JSON.parse(sessionStorage.getItem(key)||'null');if(saved){Object.assign(s,saved.snapshot);Object.assign(l,s.lots[0]);s.lots[0]=l;}}
window.__requests=[];window.__commits=0;window.__snapshot=()=>structuredClone(s);
window.__advance=(phase)=>{
 if(phase==='deadline'){s.serverNow=later;l.projection.serverNow=later;l.projection.progressPercent=100;}
 if(phase==='cured'){s.serverNow=later;l.projection.stage='ready';l.projection.serverNow=later;l.projection.progressPercent=100;l.trim={status:'ready',totalGrams:units/10,completedGrams:units/10};}
};
let fail=query.has('lose');
const api={...createKqTutorialApi(async(input,init={})=>{
 const url=new URL(String(input),location.origin),method=init.method??'GET',body=init.body?JSON.parse(init.body):null;window.__requests.push({path:url.pathname,method,body});
 if(url.pathname.endsWith('/storage')){
  if(method==='POST'){
   if(body?.action!=='individual-jury'||body.flowerId!==firstId||l.projection.stage!=='ready'||l.trim.status!=='ready')return Response.json({error:'Lot pas prêt'},{status:409});
   if(!l.individualJury){window.__commits++;l.individualJury={scoreTenths:83,units,judgedAt:s.serverNow};sessionStorage.setItem(key,JSON.stringify({snapshot:s}));}
   if(fail){fail=false;throw new Error('Réponse perdue après le verdict.');}
   if(query.has('missing')){const bad=structuredClone(s);delete bad.lots[0].individualJury;return Response.json(bad);}
  }
  return Response.json(s);
 }
 if(url.pathname.endsWith('/jury-offers')){const flowerId=url.searchParams.get('flowerId');return Response.json({preview:l.individualJury&&flowerId===firstId?{flowerId,units,offer:{route:'Vente brute',policy:'Prix du marché',payoutCents:12345,demand:82,inputGrams:units/10,remainderGrams:0,expiresAt:new Date(Date.now()+3600000).toISOString()}}:null});}
 if(url.pathname.endsWith('/commerce')){const c=getKqOperationsCommerce(lesson);c.rawLots=l.individualJury?c.rawLots.map(r=>({...r,flowerId:firstId,varietyName:l.varietyName,juryScore:l.individualJury.scoreTenths/10,harvestGrams:units/10,storage:l.projection})):[];c.stocks=[];return Response.json(c);}
 if(url.pathname.endsWith('/equipment'))return Response.json(getKqOperationsEquipment(lesson));
 return Response.json({});
 }),isTutorial:false};
const availability={status:'ready',serverNow:now,skills:{processing:400},workday:{remainingHours:6}};
function App(){
 const [view,setView]=React.useState(query.has('dryer')?'drying':'storage'),[id,setId]=React.useState(firstId);
 const onMarket=flowerId=>{setId(flowerId);setView('commerce');};
 const R=React.createElement;
 return R('main',{'data-kq-skin':'estran',style:{padding:12,background:'#fff4d8',maxWidth:650,margin:'auto'}},view==='drying'?R('ul',null,R(KqDryingBalance,{lot:{flowerId:firstId,varietyName:l.varietyName,units,readyAt:now},now:Date.parse(later),storage:s,freeUnits:40000,controlClass:'action',onTransfer:()=>setView('storage')})):view==='storage'?R(KqHarvestStorage,{initialFlowerId:id,onOpenMarket:onMarket,onOpenOverview:()=>{},onOpenArena:()=>{throw Error('Un jury individuel ne doit pas ouvrir un duel')},showOverviewLink:false,showWarehouseLink:false}):R(KqCommerceDesk,{mode:'sales',initialFlowerId:id,onOpenShop:()=>{},onOpenStorage:flowerId=>{setId(flowerId);setView('storage')}}));
}
createRoot(document.getElementById('root')).render(React.createElement(KqTutorialApiProvider,{api},React.createElement(KqStaffRecoveryProvider,{ownerId:'fixture-owner'},React.createElement(KqPlayerWorkAvailabilityContext.Provider,{value:availability},React.createElement(App)))));
`;
const prefix=source.split(marker)[0].replace("'output/placard-commerce'","'output/postharvest-jury-passport'");
const begin=prefix.indexOf("'workshop-entry': "),end=prefix.indexOf(",\n  'next/dynamic'",begin);
if(begin<0||end<0)throw Error('Workshop entry boundary missing');
const pre=prefix.slice(0,begin)+"'workshop-entry': "+JSON.stringify(entry)+prefix.slice(end)+"\nconst firstId="+JSON.stringify(firstId)+",secondId="+JSON.stringify(secondId)+";\n";
const code=pre+String.raw`
let browser,page;const results=[];
try{
 await mkdir(output,{recursive:true});await server.listen();const launch=()=>puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
 for(const [width,height] of [[375,558],[390,844],[844,390]]){
  browser=await launch();const ctx=await browser.createBrowserContext();page=await ctx.newPage();page.setDefaultTimeout(45000);
  const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));await page.setRequestInterception(true);page.on('request',r=>{if(r.url().startsWith(origin+'/')||r.url().startsWith('data:'))void r.continue();else{external.push(r.url());void r.abort()}});
  const lot='[data-conservation-lot="'+firstId+'"]',jury=lot+' [data-individual-jury-scene="'+firstId+'"]', gate=lot+' [data-jury-preparation]';
  const click=async selector=>{const b=await page.waitForSelector(selector,{visible:true});await b.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));await b.tap();await b.dispose()};
  const pause=ms=>new Promise(r=>setTimeout(r,ms));
  await page.setViewport({width,height,hasTouch:true,isMobile:true});await page.goto(origin+'/?dryer',{waitUntil:'domcontentloaded'});
  const ribbon=await page.waitForSelector('[data-drying-transfer-row="'+firstId+'"] [data-passport-lot="'+firstId+'"]',{visible:true});
  assert.equal(await ribbon.evaluate(e=>e.dataset.postharvestRibbon),'drying');await click('[data-drying-transfer]');
  await page.waitForSelector(gate,{visible:true});assert.equal(await page.$(lot+' [data-open-individual-jury]'),null);
  assert(await page.$eval(gate,n=>n.innerText.includes('Trim possible pendant')));
  const before=await page.evaluate(()=>window.__snapshot());await page.evaluate(()=>window.__advance('deadline'));await click('[aria-label="Actualiser le stockage"]');
  await page.waitForFunction(gate=>document.querySelector(gate)?.innerText.includes('À confirmer'),{},gate);assert.equal(await page.$(lot+' [data-open-individual-jury]'),null);
  await page.evaluate(()=>window.__advance('cured'));await click('[aria-label="Actualiser le stockage"]');
  await page.waitForSelector(lot+' [data-open-individual-jury]:enabled');
  assert.equal(await page.$eval(lot+' [data-passport-lot]',n=>n.dataset.passportLot),firstId);
  assert.equal(await page.$$eval(gate+' [data-gate-state=ready]',n=>n.length),3);
  await click(lot+' [data-open-individual-jury]');await page.waitForSelector(jury+'[data-jury-phase=preview]');
  assert.equal(await page.evaluate(()=>window.__requests.filter(r=>r.method==='POST').length),0);
  assert.equal(await page.$(lot+' [data-individual-jury-receipt]'),null);
  await page.waitForFunction(jury=>[...document.querySelectorAll(jury+' img')].every(i=>i.complete&&i.naturalWidth>0),{},jury);
  let recorder;
  if(width===390){try{recorder=await page.screencast({path:resolve(output,'jury-390.webm'),fps:24});await pause(500)}catch(e){console.warn(e.message)}}
  await page.$eval(jury,n=>n.scrollIntoView({block:'center'}));await page.screenshot({path:resolve(output,'preview-'+width+'.png')});
  await click(lot+' [data-confirm-individual-jury]:enabled');await page.waitForSelector(jury+'[data-jury-phase=new]',{visible:true});
  await page.waitForSelector(lot+' [data-jury-live-offer][data-state=ready]',{visible:true});
  assert.match(await page.$eval(lot+' [data-jury-live-offer]',n=>n.innerText),/123,45/);
  assert.match(await page.$eval(lot+' [data-jury-review]',n=>n.innerText),/Premium/);
  await page.$eval(jury,n=>n.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForFunction(jury=>document.querySelector(jury)?.dataset.motionState==='running',{},jury);
  assert(await page.$eval(jury,n=>n.innerText.includes('8,3') && n.getBoundingClientRect().width>=n.parentElement.getBoundingClientRect().width-3 && n.getBoundingClientRect().width>=200));
  assert.equal(await page.evaluate(()=>window.__commits),1);
  assert.deepEqual(await page.evaluate(()=>window.__snapshot().lots[1]),before.lots[1]);
  assert.equal(await page.evaluate(()=>window.__snapshot().lots[0].projection.capacity.totalUnits),before.lots[0].projection.capacity.totalUnits);
  assert.equal(await page.evaluate(()=>window.__snapshot().lots[0].flowerStatus),'available');
  assert.equal(await page.$eval(jury+' img:nth-of-type(2)',n=>getComputedStyle(n).animationPlayState),'running');
  await pause(1250);await page.screenshot({path:resolve(output,'verdict-'+width+'.png')});if(recorder){await pause(700);await recorder.stop()}
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);await page.waitForFunction(jury=>document.querySelector(jury)?.dataset.motionState==='reduced',{},jury);
  assert.equal(await page.$eval(jury+' img:nth-of-type(2)',n=>getComputedStyle(n).animationName),'none');
  await click(lot+' [data-open-commerce]');await page.waitForSelector('[data-commerce-preparation]',{visible:true});
  assert.equal(await page.$eval('[data-commerce-flower]',n=>n.dataset.commerceFlower),firstId);
  assert.equal(await page.$eval('[data-commerce-preparation] [data-passport-lot]',n=>n.dataset.passportLot),firstId);
  assert(await page.$eval('[data-commerce-preparation] [data-passport-lot]',n=>n.querySelector('[data-verified=true]')!==null));
  assert.equal(await page.evaluate(()=>window.__requests.filter(r=>r.method==='POST').length),1);
  await page.screenshot({path:resolve(output,'commerce-'+width+'.png')});await page.goto(origin+'/?reload',{waitUntil:'domcontentloaded'});
  await page.waitForSelector(jury+'[data-jury-phase=recorded]',{visible:true});
  assert.equal(await page.evaluate(()=>window.__requests.filter(r=>r.method==='POST').length),0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  results.push({width,height,passport:firstId,deadlineGate:true,noDuel:true,oneConfirmedVerdict:true,decoyPreserved:true,stockPreserved:true,reducedMotion:true,reloadStatic:true});console.log(JSON.stringify(results.at(-1)));await ctx.close();await browser.close();browser=undefined;
 }
 for(const failure of ['lose','missing']){
  browser=await launch();const ctx=await browser.createBrowserContext();page=await ctx.newPage();await page.setViewport({width:390,height:844,hasTouch:true,isMobile:true});
  await page.goto(origin+'/?'+failure,{waitUntil:'domcontentloaded'});await page.waitForSelector('[data-harvest-storage]');await page.waitForSelector('[data-jury-preparation]');await page.evaluate(()=>window.__advance('cured'));await page.click('[aria-label="Actualiser le stockage"]');
  const id='[data-conservation-lot="'+firstId+'"]';await page.waitForSelector(id+' [data-open-individual-jury]:enabled');await page.$eval(id+' [data-open-individual-jury]',n=>n.click());await page.$eval(id+' [data-confirm-individual-jury]',n=>n.click());
  await page.waitForSelector('[role=alert]',{visible:true});assert.equal(await page.$(id+' [data-individual-jury-receipt]'),null);assert.equal(await page.evaluate(()=>window.__commits),1);
  await page.click('[aria-label="Actualiser le stockage"]');await page.waitForSelector(id+' [data-jury-phase=recorded]',{visible:true});assert.equal(await page.evaluate(()=>window.__requests.filter(r=>r.method==='POST').length),1);
  results.push({failure,recoveredWithoutReplay:true});console.log(JSON.stringify(results.at(-1)));await ctx.close();await browser.close();browser=undefined;
 }
 await writeFile(resolve(output,'report.json'),JSON.stringify({results,ok:true},null,2));
}catch(e){if(page)await page.screenshot({path:resolve(output,'failure.png')}).catch(()=>{});await writeFile(resolve(output,'report.json'),JSON.stringify({results,error:String(e),ok:false},null,2));throw e;}finally{await browser?.close();await server.close()}
`;
const run=spawnSync(process.execPath,['--input-type=module'],{input:code,stdio:['pipe','inherit','inherit'],env:{...process.env,KQ_COMMERCE_AUDIT_PORT:'3599'}});
if(run.error)throw run.error;process.exitCode=run.status??1;
