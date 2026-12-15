/** Mounted harvest overview and stock manager, entirely synthetic local API. */
import assert from 'node:assert/strict';
import { mkdir, realpath } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer, transformWithOxc } from 'vite';
import tailwindcss from '@tailwindcss/postcss';
import { Launcher } from 'chrome-launcher';
import puppeteer from 'puppeteer-core';

const root = process.cwd();
const output = resolve(root, 'output/harvest-commitments');
const port = Number(process.env.KQ_HARVEST_AUDIT_PORT ?? 4397);
const origin = `http://127.0.0.1:${port}`;
const baseline=process.argv.includes('--baseline');
const originals = new Map();
if (baseline) {
  const {execFileSync} = await import('node:child_process');
  for(const name of ['KqHarvests.tsx','KqHarvests.module.css','KqLotSummary.tsx','KqLotSummary.module.css']) {
    const file = 'src/components/placard/' + name;
    originals.set(resolve(root,file), execFileSync('git',['show','378c189:'+file],{encoding:'utf8'}));
  }
}
const readyId = 'd98e8471-1111-4111-8111-111111111111';
const overflowId = 'e24c9183-3333-4333-8333-333333333333';
const modules = {
  'next/image': `import React from 'react';export default function Image({fill,priority,unoptimized,loader,quality,placeholder,blurDataURL,style,...props}){return <img {...props} style={fill?{position:'absolute',inset:0,width:'100%',height:'100%',...style}:style}/>;}`,
  'next/link': `import React from 'react';export default function Link({prefetch,scroll,replace,...props}){return <a {...props}/>;}`,
  'conservation-entry': `
    import React from 'react';import {createRoot} from 'react-dom/client';import '/src/app/globals.css';
    import retro from '/src/components/contest/ArenaRetro.module.css';
    import '/src/components/placard/kq-estran.css';
    import {KqHarvests} from '/src/components/placard/KqHarvests';
    import {KqPlayerWorkAvailabilityContext} from '/src/components/placard/KqPlayerActionTime';
    import {createKqStorageLot,projectKqStorageLot,KQ_STORAGE_METHODS,KQ_STORAGE_CONTAINERS} from '/src/lib/kanab-quest-storage';
    const query=new URLSearchParams(location.search),scenario=query.get('scenario')??'ready';
    const now=Date.parse('2026-10-18T12:00:00Z');
    const baseline={varietyCode:'HH2026-002',juryScore:8.5,aroma:75,care:{terpenes:75,cannabinoidExpression:70,cannabinoidConversion:15,cannabinoidOxidation:0}};
    function makeLot(flowerId,varietyName,units,ageHours,overflowUnits=0){
      const protectedUnits=units-overflowUnits;
      const capacity={totalUnits:units,allocations:protectedUnits?[{containerCode:'GLASS-3L',quantity:Math.ceil(protectedUnits/1500),storedUnits:protectedUnits}]:[],overflowDeadlineAt:overflowUnits?new Date(now+1800000).toISOString():null,automaticOverflowSale:true};
      const lot=createKqStorageLot({flowerId,harvestedAt:new Date(now-ageHours*3600000).toISOString(),baseline,capacity});
      return {flowerId,varietyName,harvestGrams:units/10,flowerStatus:'available',projection:projectKqStorageLot(lot,now),...(overflowUnits?{overflowOffer:{units:overflowUnits,payoutCents:6750,netPayoutCents:5400}}:{})};
    }
    const lots=[makeLot('${overflowId}','Carmagnola',5000,12,1250),makeLot('${readyId}','Carmagnola',1655,24)];
    lots.forEach(lot=>lot.flowerStatus='burned');
    const inventoryUnits=6655;
    const storage={serverNow:new Date(now).toISOString(),cashCents:587484,ownedMethodCodes:['STORAGE-GLASS'],defaultMethodCode:'STORAGE-GLASS',catalog:KQ_STORAGE_METHODS,containers:KQ_STORAGE_CONTAINERS,ownedContainers:{'GLASS-3L':30},installedContainers:{'GLASS-3L':30},capacity:{totalUnits:40000,usedUnits:inventoryUnits,freeUnits:scenario==='empty'?40000:2100,reservedUnits:scenario==='empty'?0:37900,overflowUnits:lots.reduce((sum,lot)=>sum+lot.projection.capacity.overflowUnits,0)},overflowSales:[],lots};
    window.posts=[];
    window.fetch=async (url,init={})=>{
      if(url==='/api/arena/placard/flowers')return Response.json({flowers:[]});
      if(url!=='/api/arena/placard/storage') throw Error(url);
      if(init.method==='POST'){
        const body=JSON.parse(init.body);
        window.posts.push(body);
        const lot=lots.find(l=>l.flowerId===body.flowerId);
        if(scenario==='reject'){delete lot.overflowOffer;return Response.json({error:'Quota épuisé.'},{status:400});}
        if(scenario==='missing')return Response.json(storage);
        storage.overflowSales.push({...lot.overflowOffer,flowerId:lot.flowerId,automatic:false,soldAt:storage.serverNow,netPayoutCents:5300});
        lot.projection.capacity.totalUnits-=1250;
        lot.projection.capacity.overflowUnits=0;
        delete lot.overflowOffer;
        if(scenario==='lost')throw Error('response lost');
      }
      return Response.json(storage);
    };
    createRoot(document.getElementById('root')).render(<KqPlayerWorkAvailabilityContext.Provider
      value={{status:'ready',workday:{remainingHours:scenario==='short'?0:5},skills:{sales:0,processing:0}}}>
      <div className={retro.gameSurface} data-kq-skin="estran" data-placard-view="harvests"><KqHarvests section={query.has('overview')?'overview':'storage'} /></div>
    </KqPlayerWorkAvailabilityContext.Provider>);
  `,
};
const server = await createServer({
  root, configFile: false, envDir: false, cacheDir: resolve(output, baseline?'vite-cache-before':'vite-cache-after'), publicDir: resolve(root, 'public'),
  optimizeDeps: { include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'lucide-react'] },
  resolve: { alias: { '@': resolve(root, 'src') } }, css: { postcss: { plugins: [tailwindcss({ base: root })] } },
  plugins: [{
    name: 'conservation-audit', enforce: 'pre',
    resolveId(id) { if (id in modules) return '\0' + id;
    },
    async load(id) { if (originals.has(id.replaceAll('\\','/'))) return originals.get(id.replaceAll('\\','/')); if (id.startsWith('\0') && modules[id.slice(1)]) return (await transformWithOxc(modules[id.slice(1)], id + '.tsx', { lang: 'tsx', jsx: { runtime: 'automatic' } })).code; },
    configureServer(vite) {
      vite.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/') return next();
        res.setHeader('Content-Type', 'text/html');
        res.end('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Conservation · audit local</title><style>@font-face{font-family:"Warehouse Display";src:url("/src/app/fonts/BarlowCondensed-Latin-Bold.woff2") format("woff2");font-weight:700;font-display:swap}@font-face{font-family:"Warehouse Body";src:url("/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2") format("woff2");font-weight:300 700;font-display:swap}:root{--font-display:"Warehouse Display";--font-body:"Warehouse Body";--font-sans:"Warehouse Body";--ink:#172923;--muted:#536058;--green:#076c61;--line:#17292355}body{margin:0;background:#fff1d6;padding:24px;font-family:var(--font-body),sans-serif;color:#172923}main{max-width:1500px;margin:auto}button,input{font-family:inherit}@media(max-width:600px){body{padding:10px}}</style><div id="root"></div><script type="module" src="/@id/__x00__conservation-entry"></script></html>');
      });
    },
  }], server: { host: '127.0.0.1', port, strictPort: true, hmr: false, fs: {allow: [root,await realpath('public'),await realpath('node_modules')]}, watch: null },
});
let browser;
try {
  await mkdir(output,{recursive:true});
  await server.listen();
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',error=>{errors.push(error.message);console.error(error.message);});
  page.on('console',message=>{if(message.type()==='error')console.error(message.text().slice(0,350));});
  await page.setRequestInterception(true);
  page.on('request',req=>req.url().startsWith(origin)||req.url().startsWith('data:')?req.continue():req.abort());
  const trigger='[data-sell-overflow]',modal='dialog[data-overflow-dialog]',action=modal+' button:last-child:not([aria-label])';
  const posts=()=>page.evaluate(()=>window.posts);
  const capture=async name=>{await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:resolve(output,name+'.png')});};
  const clickTwice=()=>page.$eval(action,n=>{n.click();n.click();});
  const visit=async scenario=>{
    await page.goto(origin+'/?scenario='+scenario);
    await page.waitForSelector(trigger,{visible:true});
    await page.click(trigger);
    await page.waitForSelector(modal);
  };
  for (const [width,height] of [[320,640],[390,844],[844,390],[1440,900]]){
    await page.setViewport({width,height,hasTouch:true});
    await page.goto(origin+'/?overview');
    await page.waitForSelector('[data-harvest-id]');
    await capture((baseline?'before':'after')+'-'+width);
    if(baseline)continue;
    const lots=await page.$$eval('[data-harvest-id]',nodes=>nodes.map(n=>[n.querySelector('[data-harvest-facts]').offsetWidth,n.querySelector('time')?.dateTime,n.innerText]));
    assert.equal(lots.length,2);
    assert.notEqual(lots[0][1],lots[1][1]);
    assert.ok(lots.every(([w,date,text])=>w>0&&date&&text.includes('Qualité actuelle')&&text.includes(' g')));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await visit('lost');
    await capture('confirmation-'+width);
    assert.match(await page.$eval(modal,n=>n.innerText),/30 min/);
    const reviewText=await page.$eval(modal,n=>n.innerText);
    for(const text of ['125 g','67,50','54','quota','Carmagnola']) assert.ok(reviewText.includes(text));
    assert.ok(await page.$eval(modal,n=>n.scrollWidth<=n.clientWidth&&n.getBoundingClientRect().bottom<=innerHeight));
    await page.keyboard.press('Escape');
    await page.waitForSelector(modal,{hidden:true});
    assert.equal((await posts()).length,0);
    await page.tap(trigger);
    await page.waitForSelector(modal);
    if(width===390)await page.setViewport({width:844,height:390,hasTouch:true});
    await clickTwice();
    await page.waitForSelector('[data-overflow-dialog=uncertain]');
    await page.click(action);
    await page.waitForSelector('[data-overflow-dialog=receipt]');
    assert.match(await page.$eval(modal,n=>n.innerText),/53\s*€/);
    const calls=await posts();
    assert.equal(calls.length,1);assert.equal(calls[0].flowerId,overflowId);assert.equal(calls[0].action,'sell-overflow');assert.ok(calls[0].requestKey);
    console.log(width,'comparison, cancel, lost response: 1 sale and verified receipt');
  }
  if(!baseline){
    await visit('short');
    assert.ok(await page.$eval(action,n=>n.disabled));assert.equal((await posts()).length,0);
    await visit('reject');await clickTwice();await page.waitForSelector('[data-overflow-dialog=refused]');
    await page.click(action);await page.waitForFunction(()=>document.body.innerText.includes('Plus d’offre'));
    assert.equal((await posts()).length,1);
    await visit('missing');await clickTwice();await page.waitForSelector('[data-overflow-dialog=uncertain]');
    await page.click(action);assert.equal((await posts()).length,1);
    await visit('ready');await clickTwice();await page.waitForSelector('[data-overflow-dialog=receipt]');
    assert.equal((await posts()).length,1);
    console.log('short day, lost quota, missing receipt and normal sale passed');
  }
  assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close();}
