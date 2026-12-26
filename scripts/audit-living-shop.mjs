/** Real shop hub and server-calculated fictitious sale receipts. No remote API. */
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const base=readFileSync(new URL('./audit-placard-shop-activity.mjs',import.meta.url),'utf8');
const marker='const checks = [], errors = [], forbidden = [], failedResponses = [], measures = [];';
if(!base.includes(marker))throw Error('Shop audit harness changed');
const pre=base.split(marker)[0].replace("'output/shop-navigation'","'output/living-shop'")
 .replace("import {KqMarketHub}","import '/src/components/placard/kq-estran.css';import {KqMarketHub}")
 .replace("c.clients=100;c.reputation=60;","c.clients=40;c.reputation=60;")
 .replace("window.activity=()=>","window.advanceFixture=()=>command('advance-online-time',{hours:6});window.activity=()=>")
 .replace('<div className="audit-surface" data-fixture-section=', '<div className="audit-surface" data-kq-skin="estran" data-fixture-section=');
const body=String.raw`
const results=[];let browser,page;
try{
 await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
 for(const [width,height] of [[390,844],[375,558],[844,390]]){
  const ctx=await browser.createBrowserContext();page=await ctx.newPage();await page.setViewport({width,height,hasTouch:true,isMobile:true});page.setDefaultTimeout(45000);
  const errors=[],network=[];page.on('pageerror',e=>errors.push(e.message));await page.setRequestInterception(true);
  page.on('request',req=>{const url=new URL(req.url());if(url.protocol==='data:'||url.protocol==='blob:')return void req.continue();if(url.origin!==origin||url.pathname.startsWith('/api/')||!['GET','HEAD'].includes(req.method())){network.push(url.pathname);return void req.abort()}void req.continue()});
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  const shop=await page.waitForSelector('[data-living-shop]',{visible:true});
  await shop.evaluate(n=>n.scrollIntoView({block:'start',behavior:'instant'}));
  const initial=await page.evaluate(()=>window.activity());
  const geometry=await shop.evaluate(n=>({w:n.getBoundingClientRect().width,doc:document.documentElement.scrollWidth,overflow:n.scrollWidth>n.clientWidth+1,targets:[...n.querySelectorAll('button')].map(x=>x.getBoundingClientRect().height),flower:n.querySelectorAll('[data-living-listing]').length,merch:n.querySelectorAll('[data-living-merch]').length}));
  assert(!geometry.overflow&&geometry.doc<=width+1);assert(geometry.targets.every(x=>x>=44));assert.equal(geometry.flower,1);assert(geometry.merch>=1);assert.equal(initial.receipts.length,0);
  assert.equal(await page.$('[data-shop-sale-scene][data-fresh]'),null);
  await page.screenshot({path:resolve(output,'shelf-'+width+'.png')});
  let recorder;
  if(width===390){try{recorder=await page.screencast({path:resolve(output,'vente-390.webm'),fps:24});await new Promise(r=>setTimeout(r,300))}catch(e){console.warn(e.message)}}
  await page.evaluate(()=>window.advanceFixture());
  const correct=await page.evaluate(()=>window.activity());
  assert(correct.receipts.length>0);
  await page.$eval('[aria-label="Actualiser la synthèse"]',b=>b.click());
  const scene=await page.waitForSelector('[data-shop-sale-scene][data-receipt-id]:not([data-receipt-id=""])',{visible:true});
  await scene.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForSelector('[data-shop-sale-scene][data-fresh=true]',{visible:true});
  assert.equal(await scene.evaluate(n=>n.dataset.receiptId),correct.receipts[0].id);
  await page.waitForFunction(()=>document.querySelector('[data-shop-sale-scene]').dataset.motionState==='running');
  await page.screenshot({path:resolve(output,'new-sale-'+width+'.png')});
  await new Promise(r=>setTimeout(r,1700));
  await page.screenshot({path:resolve(output,'settled-'+width+'.png')});
  if(recorder)await recorder.stop();
  assert.equal(await page.$('[data-shop-sale-scene][data-fresh]'),null);
  await page.$eval('[aria-label="Actualiser la synthèse"]',b=>b.click());
  await new Promise(r=>setTimeout(r,350));assert.equal(await page.$('[data-shop-sale-scene][data-fresh]'),null);
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.waitForFunction(()=>document.querySelector('[data-shop-sale-scene]').dataset.motionState==='reduced');
  assert(await scene.evaluate(n=>[...n.querySelectorAll('*')].every(e=>getComputedStyle(e).animationName==='none')));
  await page.evaluate(()=>window.setScenario('suspended'));
  await page.waitForSelector('[data-living-shop][data-shop-open=false]',{visible:true});
  assert.equal(await page.$$eval('[data-living-listing],[data-living-merch]',n=>n.length),0);
  await page.evaluate(()=>window.setScenario('recent'));
  await page.waitForSelector('[data-shop-sale-scene][data-receipt-id]:not([data-receipt-id=""])',{visible:true});
  assert.equal(await page.$('[data-shop-sale-scene][data-fresh]'),null);
  await page.evaluate(()=>window.setScenario('missing-inventory'));
  await page.waitForSelector('[data-living-shop]',{visible:true});
  await page.waitForSelector('[data-living-shop][data-shop-stock-merch=unknown]',{visible:true});
  assert.match(await page.$eval('[data-living-shop]',n=>n.innerText),/Stock à vérifier/);
  await page.evaluate(()=>window.setScenario('mixed'));
  const button=await page.waitForSelector('[data-living-listing]',{visible:true});const listingId=await button.evaluate(n=>n.dataset.livingListing);await button.click();
  await page.waitForSelector('[data-online-listing="'+listingId+'"]',{visible:true});
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  assert.deepEqual(await page.evaluate(()=>window.requests.filter(r=>r.method!=='GET')),[]);
  results.push({width,height,geometry,receipt:correct.receipts[0],newEvent:true,reloadStatic:true,suspended:true,reduced:true});console.log(JSON.stringify(results.at(-1)));await ctx.close();
 }
 await writeFile(resolve(output,'report.json'),JSON.stringify({results,ok:true},null,2));
}catch(e){await page?.screenshot({path:resolve(output,'failure.png')}).catch(()=>{});await writeFile(resolve(output,'report.json'),JSON.stringify({results,error:String(e),ok:false},null,2));throw e;}finally{await browser?.close();server.httpServer?.closeAllConnections();await server.close()}
`;
const run=spawnSync(process.execPath,['--input-type=module'],{input:pre+body,stdio:['pipe','inherit','inherit'],env:{...process.env,KQ_SHOP_ACTIVITY_PORT:'3584'}});
if(run.error)throw run.error;process.exitCode=run.status??1;
