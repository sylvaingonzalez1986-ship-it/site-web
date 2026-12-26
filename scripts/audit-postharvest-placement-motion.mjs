/** Use the production placement UI and the isolated real placement planner. */
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const source=readFileSync(new URL('./audit-placard-commerce.mjs',import.meta.url),'utf8');
const marker='let browser;const errors=[],results=[];';
if(source.split(marker).length!==2)throw Error('Commerce server fixture changed');
const firstId="motion-lot",secondId="motion-decoy",thirdId="motion-other";
const entry=String.raw`
import React from 'react'; import {createRoot} from 'react-dom/client';import '/src/app/globals.css';import '/src/components/placard/kq-estran.css';
import {KqStoragePlacement} from '/src/components/placard/KqStoragePlacement';
import {KqPlayerWorkAvailabilityContext} from '/src/components/placard/KqPlayerActionTime';
import {createKqOperationsLesson,getKqOperationsStorage} from '/src/lib/kanab-quest-operations-lesson';
import {createKqStorageLot,projectKqStorageLot,planKqStoragePlacement,changeKqStorageCapacity,changeKqStorageMethod,getKqStorageContainer,getKqStorageInventory} from '/src/lib/kanab-quest-storage';
const now=Date.parse('2026-12-25T10:00:00Z'),installed={'GLASS-1L':7,'GLASS-3L':2,'CURTEC-60L':1};
const base={varietyCode:'HH2026-002',juryScore:8,aroma:75,care:{terpenes:75,cannabinoidExpression:70,cannabinoidConversion:15,cannabinoidOxidation:0}};
const definitions=[{id:'motion-lot',name:'Récolte des embruns',units:1200,quantity:3},{id:'motion-decoy',name:'Lot voisin',units:400,quantity:1},{id:'motion-other',name:'Autre récolte',units:400,quantity:1}];
const raw=new Map(definitions.map(item=>[item.id,createKqStorageLot({flowerId:item.id,harvestedAt:new Date(now-12*3600000).toISOString(),baseline:base,methodCode:'STORAGE-GLASS',capacity:{totalUnits:item.units,allocations:[{containerCode:'GLASS-1L',quantity:item.quantity,storedUnits:item.units}],overflowDeadlineAt:null}})]));
function snapshot(){
 const s=getKqOperationsStorage(createKqOperationsLesson('warehouse'));s.serverNow=new Date(now).toISOString();s.installedContainers=installed;s.ownedContainers=installed;
 s.lots=definitions.map(item=>({flowerId:item.id,varietyName:item.name,harvestGrams:item.units/10,flowerStatus:'burned',projection:projectKqStorageLot(raw.get(item.id),now)}));
 const inventory=getKqStorageInventory(installed,s.lots.flatMap(l=>l.projection.capacity.allocations));
 const totalUnits=inventory.reduce((sum,row)=>sum+row.ownedQuantity*row.capacityUnits,0);
 const reservedUnits=inventory.reduce((sum,row)=>sum+row.occupiedQuantity*row.capacityUnits,0);
 s.capacity={totalUnits,reservedUnits,usedUnits:2000,freeUnits:Math.max(0,totalUnits-reservedUnits),overflowUnits:0};return s;
}
window.__raw=()=>Object.fromEntries(raw);window.__mutations=[];window.__failNextPlace=false;
function Storage(){
 const [stock,setStock]=React.useState(snapshot),[error,setError]=React.useState('');
 const availability={status:'ready',serverNow:new Date(now).toISOString(),skills:{processing:400},workday:{remainingHours:6}};
 const onPlace=async(flowerId,containerCode)=>{window.__mutations.push({action:'place',flowerId,containerCode});if(window.__failNextPlace){setError('Le rangement a été interrompu. Actualise le stockage.');return false;}
   const lot=raw.get(flowerId);const capacity=planKqStoragePlacement({capacity:lot.capacity,containerCode,ownedContainers:installed,reservedAllocations:[...raw.entries()].filter(([id])=>id!==flowerId).flatMap(([,item])=>item.capacity.allocations)});
   raw.set(flowerId,changeKqStorageMethod(changeKqStorageCapacity(lot,capacity,now),getKqStorageContainer(containerCode).methodCode,now));setStock(snapshot());return true;};
 return React.createElement('main',{'data-kq-skin':'estran',style:{padding:12,background:'#fff4d8',maxWidth:550,margin:'auto'}},React.createElement('h2',null,'Stockage · lot fictif'),React.createElement(KqPlayerWorkAvailabilityContext.Provider,{value:availability},React.createElement(KqStoragePlacement,{snapshot:stock,flowerId:'motion-lot',disabled:!!error,storageError:error,onRetry:()=>{setError('');setStock(snapshot());},onPlace})));
}
createRoot(document.getElementById('root')).render(React.createElement(Storage));
`;
const prefix=source.split(marker)[0].replace("'output/placard-commerce'","'output/postharvest-placement-motion'");
const begin=prefix.indexOf("'workshop-entry': "),end=prefix.indexOf(",\n  'next/dynamic'",begin);
if(begin<0||end<0)throw Error('Workshop entry boundary missing');
const pre=prefix.slice(0,begin)+"'workshop-entry': "+JSON.stringify(entry)+prefix.slice(end)+"\nconst firstId="+JSON.stringify(firstId)+",secondId="+JSON.stringify(secondId)+",thirdId="+JSON.stringify(thirdId)+";\n";
const code=pre+String.raw`
let browser,page;const results=[];
try{
 await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
 for(const [width,height] of [[320,640],[390,844],[844,390]]){
  const ctx=await browser.createBrowserContext();page=await ctx.newPage();page.setDefaultTimeout(45000);
  const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));await page.setRequestInterception(true);page.on('request',r=>{if(r.url().startsWith(origin+'/')||r.url().startsWith('data:'))void r.continue();else{external.push(r.url());void r.abort()}});
  const editor='[data-storage-placement="'+firstId+'"]';
  const click=async selector=>{const b=await page.waitForSelector(selector,{visible:true});await b.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));await b.tap();await b.dispose()};
  const text=async label=>{const handle=await page.waitForFunction(({editor,label})=>[...document.querySelectorAll(editor+' button')].find(x=>x.textContent.trim()===label&&!x.disabled&&x.checkVisibility()),{},{editor,label});const node=handle.asElement();await node.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));await node.tap();await handle.dispose()};
  await page.setViewport({width,height,hasTouch:true,isMobile:true});await page.goto(origin+'/?flower='+firstId,{waitUntil:'domcontentloaded',timeout:120000});await page.waitForSelector(editor+' summary');
  await click(editor+' summary');await click(editor+' input[value="GLASS-3L"]');
  const unrelated=await page.evaluate(ids=>ids.map(id=>JSON.stringify(window.__raw()[id])),[secondId,thirdId]);
  let recorder;const pause=ms=>new Promise(r=>setTimeout(r,ms));if(width===390){try{recorder=await page.screencast({path:resolve(output,'placement-390.webm'),fps:24});await pause(400)}catch(e){console.warn('Recording unavailable:',e.message)}}
  await text('Ranger ce lot');await page.waitForSelector(editor+' [data-postharvest-action=placement][data-action-phase=preview]');
  assert.equal(await page.evaluate(()=>window.__mutations.length),0);
  assert(await page.$eval(editor+' [data-action-destination] img',el=>el.src.includes('container-glass-large')));
  const preview=await page.$(editor+' [data-postharvest-action=placement]');await preview.evaluate(n=>n.scrollIntoView({block:'center'}));await page.screenshot({path:resolve(output,width+'-preview.png')});if(recorder)await pause(500);
  await page.evaluate(()=>window.__failNextPlace=true);await text('Confirmer le rangement');await page.waitForFunction(editor=>document.querySelector(editor+' [role=alert]')?.innerText.includes('interrompu'),{},editor);
  assert.equal(await page.$('[data-postharvest-placement-receipt]'),null);assert.equal(await page.evaluate(()=>window.__mutations.length),1);
  assert.deepEqual(await page.evaluate(ids=>ids.map(id=>JSON.stringify(window.__raw()[id])),[secondId,thirdId]),unrelated);
  // A fresh isolated fixture proves success without relying on a failed request being blindly repeated.
  await page.goto(origin+'/?flower='+firstId,{waitUntil:'domcontentloaded'});await page.waitForSelector(editor+' summary');await click(editor+' summary');await click(editor+' input[value="GLASS-3L"]');await text('Ranger ce lot');await text('Confirmer le rangement');
  await page.waitForSelector('[data-postharvest-placement-receipt] [data-action-phase=confirmed]',{visible:true});assert.equal(await page.evaluate(()=>window.__mutations.length),1);
  const command=await page.evaluate(()=>window.__mutations[0]);assert.deepEqual({action:command.action,flowerId:command.flowerId,containerCode:command.containerCode},{action:'place',flowerId:firstId,containerCode:'GLASS-3L'});
  assert.deepEqual(await page.evaluate(ids=>ids.map(id=>JSON.stringify(window.__raw()[id])),[secondId,thirdId]),unrelated);
  const scene=await page.$('[data-postharvest-placement-receipt]');await scene.evaluate(n=>n.scrollIntoView({block:'center'}));await page.waitForSelector('[data-postharvest-placement-receipt] [data-motion-state=running]');
  const motion=await page.$eval('[data-postharvest-placement-receipt] [data-action-parcel]',el=>({duration:getComputedStyle(el).animationDuration,play:getComputedStyle(el).animationPlayState}));assert.deepEqual(motion,{duration:'0.84s',play:'running'});
  await page.screenshot({path:resolve(output,width+'-success.png')});if(recorder)await pause(1000);
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);assert.equal(await page.$eval('[data-postharvest-placement-receipt] [data-action-parcel]',el=>getComputedStyle(el).animationName),'none');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  if(recorder)await recorder.stop();results.push({width,height,refusalNoReceipt:true,oneConfirmedPlacement:true,unrelatedPreserved:true,reducedMotion:true,motion});console.log(width+'×'+height+' : aperçu, refus sans reçu, rangement unique confirmé');await ctx.close();
 }
 await writeFile(resolve(output,'report.json'),JSON.stringify({results,ok:true},null,2));
}catch(e){if(page)await page.screenshot({path:resolve(output,'failure.png')}).catch(()=>{});await writeFile(resolve(output,'report.json'),JSON.stringify({results,error:String(e),ok:false},null,2));throw e;}finally{await browser?.close();await server.close()}
`;
const run=spawnSync(process.execPath,['--input-type=module'],{input:code,stdio:['pipe','inherit','inherit'],env:{...process.env,KQ_COMMERCE_AUDIT_PORT:'3598'}});
if(run.error)throw run.error;process.exitCode=run.status??1;
