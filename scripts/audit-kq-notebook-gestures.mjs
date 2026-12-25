/** Component-level local pointer test. Fixture geometry, not production page. No remote requests. */
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { resolve } from 'node:path';
import { writeFile, mkdir } from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
const root=process.cwd(), output=resolve(root,'output/kq-notebook-gestures');
const port=3539, origin=`http://127.0.0.1:${port}`;
const server=await createServer({root,configFile:false,envDir:false,publicDir:false,cacheDir:resolve(output,'cache'),esbuild:{jsx:'automatic'},resolve:{alias:{'@':resolve(root,'src')},dedupe:['react','react-dom']},optimizeDeps:{noDiscovery:true,include:['react','react-dom','react-dom/client','react/jsx-runtime','react/jsx-dev-runtime','lucide-react']},server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null},plugins:[{name:'notebook-gesture-audit',configureServer(v){v.middlewares.use((req,res,next)=>{if(req.url==='/'){res.setHeader('content-type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>button{min-height:44px}dialog{margin:auto;max-width:90vw;max-height:85vh} .contest-notebook-spread{width:min(270px,75vw);height:150px;overflow:auto} .contest-notebook-cover-button{width:80vw;height:120px}</style><div id="root"></div><script type="module" src="/scripts/fixtures/kq-notebook-gestures.jsx"></script>');return;}next();});}}]});
let browser;const rows=[],errors=[];
try {
 await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||resolve(root,'../browser/chromium'),headless:true,args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});
 const page=await browser.newPage();page.setDefaultTimeout(45000);page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.on('console',m=>{if(m.type()==='error')console.error(m.text())});page.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url())});await page.setRequestInterception(true);page.on('request',req=>req.url().startsWith(origin)||req.url().startsWith('data:')?req.continue():req.abort());
 for (const [width,height] of [[375,558],[375,667],[390,844],[402,874],[430,932],[844,390]]) {
  await page.setViewport({width,height,isMobile:true,hasTouch:true});await page.goto(origin,{waitUntil:'domcontentloaded'});await page.waitForSelector('.contest-notebook-cover-button');
  const run=async (target, events)=>page.evaluate(({target,events})=>{const el=document.querySelector(target);for(const [type,x,y,primary=true,id=1] of events)el.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:id,isPrimary:primary,clientX:x,clientY:y}));},{target,events});
  const moves=()=>page.evaluate(()=>window.moves);
  const cover='.contest-notebook-cover-button', spread='.contest-notebook-spread-flip';
  assert.match(await page.$eval(cover,e=>getComputedStyle(e).touchAction),/pan-y.*pinch-zoom|pinch-zoom.*pan-y/);
  await run(cover,[['pointerdown',180,60],['pointercancel',110,60],['pointerup',90,60]]);assert.deepEqual(await moves(),[]);
  await run(cover,[['pointerdown',180,60],['pointerup',85,60]]);await page.waitForSelector('dialog[open]');assert.deepEqual(await moves(),[0]);
  await run(spread,[['pointerdown',190,60],['pointerup',90,60]]);assert.deepEqual(await moves(),[0,1]);
  await run(spread,[['pointerdown',90,60],['pointerup',190,60]]);assert.deepEqual(await moves(),[0,1,0]);
  await run(spread,[['pointerdown',190,50],['pointerup',140,140]]);assert.deepEqual(await moves(),[0,1,0]);
  await run(spread,[['pointerdown',190,60],['pointercancel',190,60],['pointerup',90,60]]);assert.deepEqual(await moves(),[0,1,0]);
  await run(spread,[['pointerdown',190,60],['pointerdown',120,60,false,2],['pointerup',90,60]]);assert.deepEqual(await moves(),[0,1,0]);
  await run('dialog input',[['pointerdown',190,60],['pointerup',90,60]]);assert.deepEqual(await moves(),[0,1,0]);
  await run(spread,[['pointerdown',190,60]]);await page.evaluate(()=>window.dispatchEvent(new Event('orientationchange')));await run(spread,[['pointerup',90,60]]);assert.deepEqual(await moves(),[0,1,0]);
  await page.$eval('.contest-notebook-close-button',e=>e.click());await page.waitForFunction(()=>!document.querySelector('dialog').open);assert.deepEqual(await moves(),[0,1,0]);
  // Native keyboard click must still open after a swipe.
  await page.focus(cover);await page.keyboard.press('Enter');await page.waitForSelector('dialog[open]');assert.deepEqual(await moves(),[0,1,0,0]);
  await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('dialog').open);
  rows.push({width,height,assertions:11,actions:await moves()});
 }
 assert.deepEqual(errors,[]);await writeFile(resolve(output,'report.json'),JSON.stringify({scope:'Fixture component; synthetic DOM pointer and native keyboard; not physical Safari',rows,errors},null,2));console.log(JSON.stringify({rows:rows.length,checks:rows.length*11}));
} finally {await browser?.close();await server.close();}
