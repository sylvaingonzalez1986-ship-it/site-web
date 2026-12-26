/** Test the real Commerce component against the existing isolated API fixture. */
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const src=readFileSync(new URL('./audit-placard-commerce.mjs',import.meta.url),'utf8');
const marker='let browser;const errors=[],results=[];';
if(src.split(marker).length!==2)throw Error('Commerce fixture changed');
const pre=src.split(marker)[0].replace("'output/placard-commerce'","'output/postharvest-motion'");
const code=pre+String.raw`
let browser,page;const results=[];
try{
 await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
 for(const [width,height] of [[375,558],[390,844],[844,390]]){
  const ctx=await browser.createBrowserContext();page=await ctx.newPage();page.setDefaultTimeout(45000);
  let recorder;const pause=ms=>new Promise(r=>setTimeout(r,ms));const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));await page.setRequestInterception(true);page.on('request',r=>{if(r.url().startsWith(origin+'/')||r.url().startsWith('data:'))void r.continue();else{external.push(r.url());void r.abort()}});
  await page.setViewport({width,height,hasTouch:true,isMobile:true}); await page.goto(origin+'/?loyal',{waitUntil:'domcontentloaded',timeout:120000});
  const click=async selector=>{const b=await page.waitForSelector(selector,{visible:true});await b.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));await b.tap();await b.dispose()};
  await click('[aria-label="Tes lots"] button:first-child');await page.waitForSelector('[data-commerce-preparation]',{visible:true});
  if(width===390){try{recorder=await page.screencast({path:resolve(output,'commerce-390.webm'),fps:24});await pause(600)}catch(e){console.warn('Recording unavailable:',e.message)}}
  await page.waitForSelector('[data-prepare-lot]:enabled');await click('[data-prepare-lot]:enabled');await page.waitForSelector('dialog[open]',{visible:true});
  const before=await page.evaluate(()=>window.__mutations);
  const metrics=await page.$eval('dialog[open]',d=>{const b=[...d.querySelectorAll('button')].find(x=>x.textContent.trim()==='Confirmer');const r=b.getBoundingClientRect(),at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{w:r.width,h:r.height,visible:r.top>=0&&r.bottom<=innerHeight+1&&b.contains(at),scroll:d.scrollWidth,client:d.clientWidth,art:!!d.querySelector('[data-preparation-summary] [data-action-phase=preview] img')}});
  assert(metrics.visible&&metrics.w>=44&&metrics.h>=44&&metrics.art&&metrics.scroll<=metrics.client+1,JSON.stringify(metrics));assert.equal(before,0);
  await page.screenshot({path:resolve(output,width+'-prepare.png')});if(recorder)await pause(900);
  if(width===390){
   await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);assert(await page.$eval('dialog[open] [data-preparation-summary] [data-action-destination]',el=>getComputedStyle(el).animationName==='none'));await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}]);
  }
  await page.evaluate(()=>[...document.querySelectorAll('dialog[open] button')].find(x=>x.textContent.trim()==='Confirmer').click());await page.waitForSelector('[aria-label="Circuits de vente"]',{visible:true});assert.equal(await page.evaluate(()=>window.__preparedRoute),'raw');assert.equal(await page.evaluate(()=>window.__snapshot().rawLots.length),0);assert.equal(await page.evaluate(()=>window.__mutations),0);
  await page.screenshot({path:resolve(output,width+'-distribution.png')});if(recorder)await pause(900);
  await click('[data-sales-channel="wholesale"] button');
  const quote=await page.waitForFunction(()=>[...document.querySelectorAll('button')].find(x=>x.textContent.trim().startsWith('Voir le montant net')));await quote.asElement().click();await page.waitForSelector('dialog[open]',{visible:true});
  assert.equal(await page.evaluate(()=>window.__mutations),0);if(recorder)await pause(900);
  await page.evaluate(()=>[...document.querySelectorAll('dialog[open] button')].find(x=>x.textContent.trim()==='Confirmer').click());await page.waitForSelector('[data-commerce-sale-receipt]',{visible:true});
  if(width===390){
    await page.waitForSelector('[data-postharvest-action=sale][data-motion-state=running]',{visible:true});
    const motion=await page.$eval('[data-postharvest-action=sale] [data-action-parcel]',el=>({duration:getComputedStyle(el).animationDuration,name:getComputedStyle(el).animationName,play:getComputedStyle(el).animationPlayState}));
    assert(motion.name!=='none'&&motion.play==='running'&&motion.duration==='0.84s',JSON.stringify(motion));
  }
  const rec=await page.$eval('[data-commerce-sale-receipt]',n=>({text:n.innerText,art:!!n.querySelector('[data-postharvest-action="sale"][data-action-phase="confirmed"]')}));assert(rec.art&&rec.text.includes('Versement')||rec.art&&rec.text.includes('versement'));
  assert.equal(await page.evaluate(()=>window.__mutations),1);assert.equal(await page.evaluate(()=>window.__sales.length),1);
  await page.screenshot({path:resolve(output,width+'-receipt.png')});if(recorder){await pause(1200);await recorder.stop();}assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  results.push({width,height,metrics,prepareTransactions:1,saleTransactions:1,receipt:rec});console.log(width+'×'+height+' : preview, confirmation accessible, preparation + vente validées une seule fois');await ctx.close();
 }
 await writeFile(resolve(output,'report.json'),JSON.stringify({results,ok:true},null,2));
}catch(e){if(page)await page.screenshot({path:resolve(output,'failure.png')}).catch(()=>{});await writeFile(resolve(output,'report.json'),JSON.stringify({results,error:String(e),ok:false},null,2));throw e;}finally{await browser?.close();await server.close()}
`;
const run=spawnSync(process.execPath,['--input-type=module'],{input:code,stdio:['pipe','inherit','inherit'],env:{...process.env,KQ_COMMERCE_AUDIT_PORT:'3472'}});
if(run.error)throw run.error;process.exitCode=run.status??1;
