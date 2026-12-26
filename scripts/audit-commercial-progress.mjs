/** Real Commerce receipt and counter with isolated, synthetic game state. */
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const src=readFileSync(new URL('./audit-placard-commerce.mjs',import.meta.url),'utf8');
const marker='let browser;const errors=[],results=[];';
if(src.split(marker).length!==2)throw Error('Commerce fixture changed');
const pre=src.split(marker)[0].replace("'output/placard-commerce'","'output/commercial-progress'")
 .replace("import {quoteKqCommerce} from '/src/lib/kanab-quest-commerce';","import {quoteKqCommerce} from '/src/lib/kanab-quest-commerce'; import {createKqOnlinePreview} from '/src/lib/kanab-quest-online';")
 .replace("const recovery=new URLSearchParams(location.search).get('recovery');","if(new URLSearchParams(location.search).has('counter')){snapshot.online=createKqOnlinePreview(Date.now());snapshot.online.site.active=true;snapshot.online.site.createdAt=new Date().toISOString();snapshot.shopPartners=4;}const recovery=new URLSearchParams(location.search).get('recovery');")
 .replace("mode:'sales',onOpenShop","mode:new URLSearchParams(location.search).has('counter')?'overview':'sales',onOpenShop");
const code=pre+String.raw`
let browser,page;const results=[];
try{
 await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
 for(const [width,height,query,channel,delta,total] of [[375,558,'loyal&shops=gain&quality=9','cbd-shop',1,1],[390,844,'loyal&shops=gain&quality=9','cbd-shop',1,1],[390,844,'loyal&quality=9','online',3,103],[844,390,'loyal&shops=loss&quality=6.5','cbd-shop',-1,3],[390,844,'loyal&quality=6','online',-11,89]]){
  const ctx=await browser.createBrowserContext();page=await ctx.newPage();page.setDefaultTimeout(45000);
  const pause=ms=>new Promise(r=>setTimeout(r,ms));const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));await page.setRequestInterception(true);page.on('request',r=>{if(r.url().startsWith(origin+'/')||r.url().startsWith('data:'))void r.continue();else{external.push(r.url());void r.abort()}});
  await page.setViewport({width,height,hasTouch:true,isMobile:true}); await page.goto(origin+'/?'+query,{waitUntil:'domcontentloaded',timeout:120000});
  const click=async selector=>{const b=await page.waitForSelector(selector,{visible:true});await b.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));await b.tap();await b.dispose()};
  await click('[aria-label="Tes lots"] button:first-child');await page.waitForSelector('[data-commerce-preparation]',{visible:true});
  await click('[data-prepare-lot]:enabled');await page.waitForSelector('dialog[open]',{visible:true});await page.evaluate(()=>[...document.querySelectorAll('dialog[open] button')].find(x=>x.textContent.trim()==='Confirmer').click());await page.waitForSelector('[aria-label="Circuits de vente"]',{visible:true});
  await click('[data-sales-channel="'+channel+'"] button');
  const quote=await page.waitForFunction(()=>[...document.querySelectorAll('button')].find(x=>x.textContent.trim().startsWith('Voir le montant net')));await quote.asElement().click();await page.waitForSelector('dialog[open]',{visible:true});
  assert.equal(await page.evaluate(()=>window.__mutations),0);
  const before=await page.$eval('dialog[open]',d=>{const b=[...d.querySelectorAll('button')].find(x=>x.textContent.trim()==='Confirmer');const r=b.getBoundingClientRect();return{art:!!d.querySelector('[data-postharvest-action=sale][data-action-phase=preview] img'),noCoins:!d.querySelector('[data-action-coins]'),summary:d.querySelector('[data-sale-quote-breakdown]').open===false,target:r.height,visible:r.bottom<=innerHeight+1&&r.top>=0}});
  assert(before.art&&before.noCoins&&before.summary&&before.target>=44&&before.visible);
  if(width===390&&delta===1)await page.screenshot({path:resolve(output,'devis-390.png')});

  let recorder;
  if(width===390&&delta===1){try{recorder=await page.screencast({path:resolve(output,'gain-390.webm'),fps:24});await pause(400)}catch(e){console.warn(e.message)}}
  await page.evaluate(()=>[...document.querySelectorAll('dialog[open] button')].find(x=>x.textContent.trim()==='Confirmer').click());await page.waitForSelector('[data-commerce-sale-receipt]',{visible:true});
  const network=await page.waitForSelector('[aria-label="Bilan clientèle"] [data-commercial-network]',{visible:true});
  await network.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-commercial-network] img')].every(i=>i.complete&&i.naturalWidth>0));
  const result=await network.evaluate(n=>({delta:Number(n.dataset.networkDelta),total:Number(n.dataset.networkTotal),gains:n.querySelectorAll('[data-piece=gain]').length,losses:n.querySelectorAll('[data-piece=loss]').length,visible:n.scrollWidth<=n.clientWidth+1,doc:document.documentElement.scrollWidth<=innerWidth+1,fresh:n.dataset.fresh,motion:n.dataset.motionState}));
  assert.equal(result.delta,delta);assert.equal(result.total,total);
  assert.equal(result.gains,delta>0?Math.min(delta,3):0);assert.equal(result.losses,delta<0?Math.min(-delta,3):0);assert(result.visible&&result.doc);
  assert.equal(await page.evaluate(()=>window.__mutations),1);
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-commercial-network] [data-piece]')].every(e=>Number(getComputedStyle(e).opacity)>.4&&e.getBoundingClientRect().width>0));await pause(900);await page.screenshot({path:resolve(output,'receipt-'+width+'-'+delta+'.png')});
  if(recorder){await pause(1000);await recorder.stop()}
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.waitForFunction(()=>document.querySelector('[data-commercial-network]').dataset.motionState==='reduced');
  assert(await network.evaluate(n=>[...n.querySelectorAll('[data-piece]')].every(p=>getComputedStyle(p).animationName==='none')));
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  results.push({width,height,delta,total,result,mutations:1});console.log(JSON.stringify(results.at(-1)));await ctx.close();
 }
 for(const [width,height] of [[375,558],[390,844],[844,390]]){
  const ctx=await browser.createBrowserContext();page=await ctx.newPage();await page.setViewport({width,height,hasTouch:true,isMobile:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/?loyal&counter',{waitUntil:'domcontentloaded',timeout:120000});
  const group=await page.waitForSelector('[aria-label="Mon réseau commercial"]',{visible:true});
  await group.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForFunction(()=>[...document.querySelectorAll('[aria-label="Mon réseau commercial"] img')].every(i=>i.complete&&i.naturalWidth>0));
  const evidence=await group.evaluate(n=>({shops:n.querySelector('[data-commercial-network=shops]').dataset.networkTotal,clients:n.querySelector('[data-commercial-network=clients]').dataset.networkTotal,audience:n.querySelector('[data-commercial-audience]').innerText,overflow:n.scrollWidth>n.clientWidth+1,doc:document.documentElement.scrollWidth>innerWidth+1}));
  assert.equal(evidence.shops,'4');assert.equal(evidence.clients,'100');assert.match(evidence.audience,/Estimations/);assert(!evidence.overflow&&!evidence.doc);assert.deepEqual(errors,[]);
  await page.screenshot({path:resolve(output,'comptoir-'+width+'.png')});results.push({width,height,evidence});console.log(JSON.stringify(results.at(-1)));await ctx.close();
 }
 await writeFile(resolve(output,'report.json'),JSON.stringify({results,ok:true},null,2));
}catch(e){if(page)await page.screenshot({path:resolve(output,'failure.png')}).catch(()=>{});await writeFile(resolve(output,'report.json'),JSON.stringify({results,error:String(e),ok:false},null,2));throw e;}finally{await browser?.close();await server.close()}
`;
const run=spawnSync(process.execPath,['--input-type=module'],{input:code,stdio:['pipe','inherit','inherit'],env:{...process.env,KQ_COMMERCE_AUDIT_PORT:'3475'}});
if(run.error)throw run.error;process.exitCode=run.status??1;
