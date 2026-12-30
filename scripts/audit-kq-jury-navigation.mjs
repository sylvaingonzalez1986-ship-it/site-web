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
   await page.goto(origin+'/arene/placard?scenario=storage&view=arena&flower='+targetId+'&from=hub&battle=old',{waitUntil:'domcontentloaded'});
   await page.waitForSelector('[data-placard-harvests]',{visible:true});await page.waitForSelector('[data-storage-selection="selected"]',{visible:true});
   const url=new URL(page.url());assert.equal(url.searchParams.get('view'),'harvests');assert.equal(url.searchParams.get('flower'),targetId);assert.equal(url.searchParams.get('section'),'storage');assert.equal(url.searchParams.has('battle'),false);
   assert.match(await page.$eval('[data-storage-selection="selected"]',e=>e.getAttribute('aria-label')),new RegExp(targetId.slice(-4)+"$"));
   await page.screenshot({path:resolve(dir,`${width}x${height}-lot.png`)});
   await page.goto(origin+'/arene/placard?scenario=storage&view=arena',{waitUntil:'domcontentloaded'});await page.waitForSelector('[data-placard-harvests]',{visible:true});
   assert.equal(new URL(page.url()).searchParams.get('filter'),'jury');assert.equal(await page.$eval('[data-placard-harvests] select',e=>e.value),'jury');
   await page.goto(origin+'/arene/placard?view=hub',{waitUntil:'domcontentloaded'});const menu=await page.waitForSelector('button[aria-label="Ouvrir le menu du quartier"]',{visible:true});await menu.tap();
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
   assert.equal(await page.evaluate(()=>window.__calls.filter(r=>r.method!=='GET').length),0);assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);results.push({width,height,deepLink:true,legacyList:true,arena:true,loicExactLot:true,historicVerdictPreserved:true});
  }catch(e){await page.screenshot({path:resolve(dir,`${width}x${height}-failure.png`)});throw e;}finally{await context.close();}
 }
 await writeFile(resolve(dir,'report.json'),JSON.stringify({results,fixture:true,physicalDevice:false},null,2));console.log(JSON.stringify(results));
}
