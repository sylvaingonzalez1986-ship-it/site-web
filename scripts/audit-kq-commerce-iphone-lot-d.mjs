/** Actual private label + commerce fixture, six target viewports. No writes
 * to an external API: reuse the existing fixture and block all other origins. */
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const source=readFileSync(new URL('./audit-kq-shop-labels.mjs',import.meta.url),'utf8');
const marker='const reports=[];';
if(source.split(marker).length!==2) throw Error('Fixture changed');
const pre=source.split(marker)[0].replace('output/shop-labels','output/commerce-lot-d-geometry');
const code=pre+String.raw`
const formats=[[375,558],[375,667],[390,844],[402,874],[430,932],[844,390]];
const results=[];let browser,page;
const editor='dialog[open]:has([data-ink-scroll])';
const ready=()=>new Promise(r=>setTimeout(r,350));
try{
 await server.listen();browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
 for(const [width,height] of formats){
  page=await browser.newPage();page.setDefaultTimeout(30000);
  const external=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setRequestInterception(true);page.on('request',r=>{if(r.url().startsWith(origin+'/')||r.url().startsWith('data:'))void r.continue();else{external.push(r.url());void r.abort()}});
  await page.setViewport({width,height,hasTouch:true,isMobile:true});
  await page.evaluateOnNewDocument(()=>{localStorage.setItem('kanab-quest.language.v1','fr')});
  await page.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForSelector('[data-commerce-space]',{visible:true});
  const nav=await page.$$eval('[data-commerce-space], [data-market-section]',buttons=>buttons.filter(x=>x.getClientRects().length).map(b=>{const r=b.getBoundingClientRect();return {text:b.textContent.trim(),w:r.width,h:r.height,font:getComputedStyle(b).fontSize}}));
  assert.equal(nav.length,9);assert.ok(nav.every(x=>x.w>=44&&x.h>=44),'All nine visible controls >=44 CSS px');
  await (await page.waitForSelector('[data-shop-workspace-tab=atelier]',{visible:true})).tap();
  await (await page.waitForSelector('[data-shop-my-lot] button:first-of-type',{visible:true})).tap();
  await page.waitForSelector(editor,{visible:true}); await ready();
  for(const zoom of [100,150,200]){
   await page.evaluate(zoom=>{document.documentElement.style.fontSize=zoom+'%';window.dispatchEvent(new Event('resize'))},zoom);await ready();
   const state=await page.$eval(editor,d=>{const r=d.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,scroll:d.scrollWidth,client:d.clientWidth,flow:d.dataset.inkFlow,tabs:[...d.querySelectorAll('[role=tab]')].map(b=>{const x=b.getBoundingClientRect();return{w:x.width,h:x.height,label:b.textContent.trim()}})}});
   assert.ok(state.scroll<=state.client+1,'Editor horizontal overflow '+JSON.stringify(state));
   assert.ok(state.tabs.every(t=>t.w>=44&&t.h>=44),'Tab target too small '+JSON.stringify(state));
   const hits=await page.$eval(editor,d=>[...d.querySelectorAll('[role=tab], [data-primary], [aria-label="Fermer sans imprimer"]')].map(el=>{el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});const r=el.getBoundingClientRect(),at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{label:el.textContent.trim()||el.getAttribute('aria-label'),hit:el===at||el.contains(at)}}));
   assert.ok(hits.every(x=>x.hit),'Unreachable editor control: '+JSON.stringify(hits));
   results.push({width,height,zoom,nav,state,hits});
  }
  await page.evaluate(()=>{document.documentElement.style.fontSize='100%';window.dispatchEvent(new Event('resize'))});
  await (await page.waitForSelector(editor+' [role=tab]:nth-child(3)',{visible:true})).tap();
  const input=await page.waitForSelector(editor+' [data-ink-row] input:not([type=checkbox])',{visible:true});await input.focus();
  await page.setViewport({width,height:Math.min(height,240),hasTouch:true,isMobile:true});await ready();
  const keyboard=await page.$eval(editor,d=>{const e=d.querySelector('[data-ink-row] input:not([type=checkbox])');e.scrollIntoView({block:'center',inline:'nearest'});const r=e.getBoundingClientRect();return {flow:d.dataset.inkFlow,top:r.top,bottom:r.bottom,viewport:visualViewport.height,hit:e===document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)}});
  assert.ok(keyboard.hit,'Focused text covered by editor chrome: '+JSON.stringify(keyboard));
  assert.equal(await page.evaluate(()=>window.fixture.requests().length),0,'Geometry test must not write');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  results.push({width,height,keyboard});console.log(width+'×'+height+' : controls, 100/150/200%, 240px viewport, no write');
  await page.close();
 }
 await writeFile(resolve(out,'report.json'),JSON.stringify({ok:true,results},null,2));
}catch(error){if(page)await page.screenshot({path:resolve(out,'failure.png')}).catch(()=>{});await writeFile(resolve(out,'report.json'),JSON.stringify({ok:false,results,error:error.message},null,2));throw error}finally{await browser?.close();await server.close()}
`;
const run=spawnSync(process.execPath,['--input-type=module'],{input:code,stdio:['pipe','inherit','inherit'],env:{...process.env,KQ_SHOP_REHEARSAL_PORT:process.env.KQ_SHOP_REHEARSAL_PORT||'3493'}});
if(run.error)throw run.error;process.exitCode=run.status??1;
