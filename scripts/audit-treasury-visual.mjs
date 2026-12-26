/** Real PlacardPlayerShell, accounting API fixture. No live accounts or writes. */
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
const extraOnly=process.argv.includes('--extra-only');
const base=readFileSync(new URL("./audit-placard-treasury.mjs",import.meta.url),"utf8");
const pre=base.split("let browser;const errors=[],results=[];")[0]
 .replace("'output/placard-treasury'","'output/treasury-visual-final'")
 .replace("./audit-building-rooms-scenarios.mjs","./scripts/audit-building-rooms-scenarios.mjs")
 .replaceAll("3218",extraOnly?"3589":"3588");
const body=String.raw`
const results=[]; let browser,page;
try {
 await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
 for(const [width,height] of (process.env.KQ_FINANCE_EXTRA_ONLY?[]:[[375,558],[375,667],[390,844],[402,874],[430,932],[844,390]])){
  const ctx=await browser.createBrowserContext();page=await ctx.newPage();page.setDefaultTimeout(45000);await page.setViewport({width,height,isMobile:true,hasTouch:true});
  await page.evaluateOnNewDocument(()=>{localStorage.setItem('kq:beta-notice:dismissed:v1','1');localStorage.setItem('kanab-quest.language.v1','fr')});
  const errors=[],remote=[];page.on('pageerror',e=>errors.push(e.message));await page.setRequestInterception(true);
  page.on('request',req=>{const url=new URL(req.url());if(url.protocol==='data:'||url.protocol==='blob:')return void req.continue();if(url.hostname!=='127.0.0.1'||url.port!=='3588'||!['GET','HEAD'].includes(req.method())){remote.push(req.url());return void req.abort()}void req.continue()});
  await page.goto('http://127.0.0.1:3588/arene/placard?view=staff&section=accounting',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('[aria-label="Factures à régler"]');const guide=await page.$('[data-sylvain-control="close"]');if(guide&&await guide.isVisible())await guide.click();
  const nav=await page.waitForSelector('[data-staff-accounting] [data-sylvain-target="accounts-open"]');await nav.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await nav.click();
  const panel=await page.waitForSelector('[data-treasury-visual]',{visible:true});
  const values=await panel.evaluate(e=>Object.fromEntries(['cash','unpaid','after','flow','sales','result'].map(k=>[k,Number(e.querySelector('[data-finance-'+k+']')?.getAttribute('data-finance-'+k))])));
  assert.deepEqual(values,{cash:352700,unpaid:8500,after:344200,flow:122700,sales:180000,result:163400});
  const geometry=await panel.evaluate(e=>({width:e.getBoundingClientRect().width,doc:document.documentElement.scrollWidth,overflow:e.scrollWidth>e.clientWidth+1,targets:[...e.querySelectorAll('button,summary')].map(n=>({w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height})),art:[...e.querySelectorAll('img')].filter(n=>n.getClientRects().length).every(n=>n.complete&&n.naturalWidth>0)}));
  assert(geometry.doc<=width+1&&!geometry.overflow);assert(geometry.targets.every(x=>x.w>=44&&x.h>=44));
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-treasury-visual] img')].filter(n=>n.getClientRects().length).every(n=>n.complete&&n.naturalWidth>0));
  await page.$eval('[aria-label="Trésorerie disponible"]',e=>e.scrollIntoView({block:'center',behavior:'instant'}));await page.screenshot({path:resolve(output,'finance-'+width+'x'+height+'.png')});
  let recorder;
  if(width===390){try{recorder=await page.screencast({path:resolve(output,'finance-390.webm'),fps:24});await new Promise(r=>setTimeout(r,500))}catch(e){console.warn(e.message)}}
  await page.$eval('[aria-label="Résultat de la période"]',e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  await page.screenshot({path:resolve(output,'result-'+width+'x'+height+'.png')});
  await new Promise(r=>setTimeout(r,400));
  await page.$eval('[data-treasury-visual] details > summary',e=>{e.scrollIntoView({block:'center',behavior:'instant'});e.click()});
  await page.waitForFunction(()=>document.querySelectorAll('[data-treasury-visual] details[open] [data-finance-rail]').length===3);
  assert.deepEqual(await page.$$eval('[data-treasury-visual] details[open] [data-finance-rail]',a=>a.map(e=>Number(e.dataset.cents))),[120000,60000,0]);
  await page.screenshot({path:resolve(output,'channels-'+width+'x'+height+'.png')});
  await new Promise(r=>setTimeout(r,400));
  await page.$eval('[aria-label="Résultat de la période"] button',e=>{e.scrollIntoView({block:'center',behavior:'instant'});e.click()});
  await page.waitForSelector('#treasury-panel-accounts',{visible:true});
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'treasury-panel-accounts');
  await page.waitForSelector('[aria-label="Compte de résultat"]',{visible:true});
  await page.select('#treasury-dossier','overview');await page.waitForSelector('[data-treasury-visual]',{visible:true});
  await page.$eval('[data-treasury-details] summary',e=>{e.scrollIntoView({block:'center',behavior:'instant'});e.click()});
  await page.waitForSelector('[aria-label="Évolution de la trésorerie"]',{visible:true});
  await page.$eval('[data-treasury-details] summary',e=>e.click());
  if(recorder)await recorder.stop();
  await page.select('#treasury-period','previous');await page.waitForSelector('[data-treasury-visual][data-history=true]',{visible:true});
  assert.equal(await page.$eval('[data-finance-result]',e=>Number(e.dataset.financeResult)),30000);
  await page.evaluate(()=>{window.__broken=true});await page.select('#treasury-period','current');await page.waitForSelector('#treasury-panel-overview [role="alert"]');
  assert.equal(await page.$('[data-treasury-visual]'),null);
  await page.evaluate(()=>{window.__broken=false});await page.$eval('#treasury-panel-overview [role="alert"] button',b=>b.click());await page.waitForSelector('[data-finance-result]',{visible:true});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  assert(await page.$$eval('[data-finance-rail] i',es=>es.every(e=>getComputedStyle(e).transitionDuration==='0s')));
  if(width===390){await page.evaluate(()=>document.documentElement.style.fontSize='200%');await new Promise(r=>setTimeout(r,200));assert(await page.$eval('[data-treasury-visual]',e=>e.scrollWidth<=e.clientWidth+1));await page.evaluate(()=>document.documentElement.style.fontSize='');}assert.deepEqual(await page.evaluate(()=>window.__actions),[]);assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
  results.push({width,height,values,geometry,channels:true,details:true,history:true,unavailable:true,noWrites:true,reducedMotion:true});console.log(JSON.stringify(results.at(-1)));await ctx.close();
 }
 // old/opening ledger and incomplete flow proof from the same real shell
 const ctx=await browser.createBrowserContext();page=await ctx.newPage();page.setDefaultTimeout(90000);await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await page.evaluateOnNewDocument(()=>{localStorage.setItem('kq:beta-notice:dismissed:v1','1');localStorage.setItem('kanab-quest.language.v1','fr')});
 await page.goto('http://127.0.0.1:3588/arene/placard?view=staff&section=accounting&fresh=1&unclassified=1',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('[data-sylvain-target="accounts-open"]');const guide=await page.$('[data-sylvain-control="close"]');if(guide&&await guide.isVisible())await guide.click();await page.$eval('[data-sylvain-target="accounts-open"]',e=>e.click());
 await page.waitForSelector('[data-treasury-visual]',{visible:true});assert.match(await page.$eval('[data-treasury-visual]',e=>e.innerText),/Comptes à vérifier/);
 await page.select('#treasury-period','previous');await page.waitForSelector('[data-treasury-visual][data-history=true]');assert.match(await page.$eval('[data-treasury-visual]',e=>e.innerText),/Situation d’ouverture/);
 await page.evaluate(()=>{const original=window.fetch;window.fetch=async (url,options)=>{const response=await original(url,options);if(!String(url).startsWith('/api/arena/placard/treasury'))return response;const d=await response.json();d.series=[];return new Response(JSON.stringify(d))}});
 await page.select('#treasury-period','current');await page.waitForSelector('[data-finance-flow-unknown]',{visible:true});assert.equal(await page.$('[data-finance-flow]'),null);assert.deepEqual(await page.evaluate(()=>window.__actions),[]);await ctx.close();
 const commerceCtx=await browser.createBrowserContext();page=await commerceCtx.newPage();page.setDefaultTimeout(90000);await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await page.evaluateOnNewDocument(()=>{localStorage.setItem('kq:beta-notice:dismissed:v1','1');localStorage.setItem('kanab-quest.language.v1','fr')});
 await page.goto('http://127.0.0.1:3588/arene/placard?view=market&section=overview',{waitUntil:'domcontentloaded'});
 const link=await page.waitForSelector('[data-shop-overview] a[href="/arene/placard?view=staff&section=accounting"]',{visible:true});
 const close=await page.$('[data-sylvain-control="close"]');if(close&&await close.isVisible())await close.click();
 await link.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await link.click();
 await page.waitForSelector('[data-sylvain-target="accounts-open"]');await page.$eval('[data-sylvain-target="accounts-open"]',e=>e.click());await page.waitForSelector('[data-treasury-visual]',{visible:true});assert.equal(await page.$eval('[data-finance-cash]',e=>Number(e.dataset.financeCash)),352700);assert.deepEqual(await page.evaluate(()=>window.__actions),[]);await commerceCtx.close();
 await writeFile(resolve(output,process.env.KQ_FINANCE_EXTRA_ONLY?'finance-extra-report.json':'finance-report.json'),JSON.stringify({results,openingOnly:true,unknownFlow:true,unclassified:true,commerceEntry:true,ok:true},null,2));
}catch(e){await page?.screenshot({path:resolve(output,'failure.png')}).catch(()=>{});await writeFile(resolve(output,process.env.KQ_FINANCE_EXTRA_ONLY?'finance-extra-report.json':'finance-report.json'),JSON.stringify({results,error:String(e),ok:false},null,2));throw e;}finally{await browser?.close();server.httpServer?.closeAllConnections();await server.close()}
`;
const run=spawnSync(process.execPath,['--input-type=module'],{input:pre+(extraOnly?body.replaceAll('3588','3589'):body),stdio:['pipe','inherit','inherit'],env:{...process.env,...(extraOnly?{KQ_FINANCE_EXTRA_ONLY:'1'}:{})}});
if(run.error)throw run.error;process.exitCode=run.status??1;
