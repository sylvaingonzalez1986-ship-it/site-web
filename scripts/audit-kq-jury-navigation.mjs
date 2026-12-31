import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
export async function auditJuryNavigation({origin,output,browser,targetId}){
 const dir=resolve(output,'jury-navigation');await mkdir(dir,{recursive:true});const results=[];
 for(const [width,height] of [[320,640],[390,844],[844,390]]){
  const context=await browser.createBrowserContext();const page=await context.newPage();const errors=[],blocked=[];
  try{
   page.on('pageerror',e=>errors.push(String(e.message)));await page.setRequestInterception(true);
   page.on('request',r=>{const u=new URL(r.url());if(['data:','blob:'].includes(u.protocol)||u.origin===origin&&r.method()==='GET'&&!u.pathname.startsWith('/api/'))return void r.continue();blocked.push(r.url());void r.abort();});
   await page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true});page.setDefaultTimeout(30000);await page.evaluateOnNewDocument(()=>{localStorage.setItem('kanab-quest.language.v1','fr');});
   const enter=async path=>{
    await page.goto(origin+'/arene/placard?'+path,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>document.fonts.ready);
   };
   const tap=async selector=>{
    const button=await page.waitForSelector(selector,{visible:true,timeout:14000});
    await button.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
    assert(await button.evaluate(node=>{const r=node.getBoundingClientRect();return r.height>=44 && node.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}),selector);
    await button.tap();
   };
   const noWrites=async()=>assert.equal(await page.evaluate(()=>window.__calls.filter(r=>r.method!=='GET').length),0);
   await page.evaluateOnNewDocument(()=>{if(location.search.includes('scenario=next-'))localStorage.setItem('kq:sylvain-guide:v1:journey-local-fixture',JSON.stringify({mode:'off'}))});
   await enter('scenario=next-bed&view=hub');
   await page.waitForFunction(()=>document.querySelector('[data-village-unavailable],canvas[data-village-ready="true"]'));
   await page.waitForFunction(()=>document.querySelector('[data-world-objective] > button')?.textContent.includes('Ouvrir mon bac'),{timeout:10000});
   assert(await page.$eval('[data-world-objective] > button',node=>{const r=node.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}),"bouton du bac visible avant tout défilement");
   await page.screenshot({path:resolve(dir,`${width}x${height}-avant-bac.png`)});
   await tap('[data-world-objective] > button');
   await page.waitForFunction(()=>window.__expectedBed&&document.querySelector('[data-zone-soil-panel]')?.getAttribute('data-zone-soil-panel')===window.__expectedBed,{timeout:15000});
   await noWrites();
   await enter('scenario=next-dryer&view=hub');
   await page.waitForFunction(()=>document.querySelector('[data-village-unavailable],canvas[data-village-ready="true"]'));
   await page.waitForFunction(()=>document.querySelector('[data-world-objective]')?.textContent.includes('20 g de place'),{timeout:14000});
   await page.screenshot({path:resolve(dir,`${width}x${height}-place.png`)});
   await tap('[data-world-objective] > button');
   await page.waitForSelector('[data-storage-for-dryer]',{visible:true,timeout:12000});
   assert.equal(new URL(page.url()).searchParams.get('capacityFor'),targetId);await noWrites();
   await enter('scenario=next-dryer&view=harvests&filter=jury');
   await tap('[data-jury-blocker] button');
   await page.waitForSelector('[data-drying-transfer-row="'+targetId+'"][data-drying-selected]',{visible:true,timeout:15000});
   await noWrites();
   await page.goto(origin+'/arene/placard?scenario=storage&view=arena&flower='+targetId+'&from=hub&battle=old',{waitUntil:'domcontentloaded'});
   await page.waitForSelector('[data-placard-harvests]',{visible:true});await page.waitForSelector('[data-storage-selection="selected"]',{visible:true});
   const url=new URL(page.url());assert.equal(url.searchParams.get('view'),'harvests');assert.equal(url.searchParams.get('flower'),targetId);assert.equal(url.searchParams.get('section'),'storage');assert.equal(url.searchParams.has('battle'),false);
   assert.match(await page.$eval('[data-storage-selection="selected"]',e=>e.getAttribute('aria-label')),new RegExp(targetId.slice(-4)+"$"));
   await page.screenshot({path:resolve(dir,`${width}x${height}-lot.png`)});
   await page.goto(origin+'/arene/placard?scenario=storage&view=arena',{waitUntil:'domcontentloaded'});await page.waitForSelector('[data-placard-harvests]',{visible:true});
   assert.equal(new URL(page.url()).searchParams.get('filter'),'jury');const activeFilter=await page.waitForSelector('[aria-label="Filtrer les récoltes"] button[aria-pressed=true]',{visible:true});assert.match(await activeFilter.evaluate(el=>el.textContent),/^Jury/);
   await page.goto(origin+'/arene/placard?view=hub',{waitUntil:'domcontentloaded'});const menu=await page.waitForSelector('button[aria-label="Ouvrir le menu du quartier"]',{visible:true});await menu.tap();await page.click('dialog[open] [data-more-activities]');
   await page.waitForSelector('dialog[open] [data-placard-nav="competition"]',{visible:true});assert.equal(await page.$('dialog[open] [data-placard-nav="arena"]'),null);
   await (await page.$('dialog[open] [data-placard-nav="competition"]')).tap();await page.waitForSelector('[data-kq-competition]',{visible:true});assert.equal(new URL(page.url()).searchParams.get('view'),'competition');
   await page.evaluate(id=>localStorage.setItem('kq:sylvain-guide:v1:journey-local-fixture',JSON.stringify({version:1,mode:'active',completed:['warehouse','install','prepare','supplies','launch','next'],skipped:[],selected:'individualJury',cycle:{flowerId:id}})),targetId);
   await page.goto(origin+'/arene/placard?scenario=storage&view=hub',{waitUntil:'domcontentloaded'});
   await page.waitForSelector('[data-sylvain-guide][data-lesson="individualJury"]',{visible:true});
   const go=await page.waitForSelector('[data-sylvain-guide] [data-sylvain-control="locate"]',{visible:true});await go.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await go.tap();
   await page.waitForSelector('[data-storage-selection="selected"]',{visible:true});
   assert.equal(new URL(page.url()).searchParams.get('view'),'harvests');assert.equal(new URL(page.url()).searchParams.get('flower'),targetId);assert.equal(new URL(page.url()).searchParams.get('section'),'storage');
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem("kq:sylvain-guide:v1:journey-local-fixture"))?.cycle?.steps?.includes("individualJury"));
   await page.screenshot({path:resolve(dir,`${width}x${height}-loic.png`)});
   assert.equal(await page.evaluate(()=>window.__calls.filter(r=>r.method!=='GET').length),0);assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);results.push({width,height,uniqueBed:true,dryingCapacity:true,juryBlocker:true,deepLink:true,legacyList:true,arena:true,loicExactLot:true,historicVerdictPreserved:true});
  }catch(e){console.error('Étape interrompue',await page.evaluate(()=>[location.search,window.__expectedBed,window.__calls?.map(c=>c.path).slice(-9),document.body.innerText.slice(0,320)]),errors);await page.screenshot({path:resolve(dir,`${width}x${height}-failure.png`)});throw e;}finally{await context.close();}
 }
 await writeFile(resolve(dir,'report.json'),JSON.stringify({results,fixture:true,physicalDevice:false},null,2));console.log(JSON.stringify(results));
}
