// Real culture UI, real engine and local saves. All API requests are intercepted.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer, transformWithOxc } from 'vite';
import tailwindcss from '@tailwindcss/postcss';
import { Launcher } from 'chrome-launcher';
import puppeteer from 'puppeteer-core';

const root = process.cwd();
const output = resolve(root, 'output/culture-dashboard');
const origin = 'http://127.0.0.1:3258';
const modules = {
  'culture-entry': `
    import React,{useState} from 'react'; import {createRoot} from 'react-dom/client';
    import '/src/app/globals.css';
    import {KqCultureOverview} from '/src/components/placard/KqCultureOverview';
    import {startKqGame,KQ_BUDDIES,resolveKqStage,advanceKqStage} from '/src/lib/kanab-quest-game';
    import {createKqWarehouseStarter} from '/src/lib/kanab-quest-warehouse';
    const startedAt='2026-03-01T10:00:00Z';
    const starter=createKqWarehouseStarter();
    const warehouse={...starter,zones:['one','two'].map((id,i)=>({...starter.zones[0],id,name:'Culture '+(i+1),x:i,y:0,width:1,height:1}))};
    window.__fixtureWarehouse=warehouse;
    const runs=['Hawaiian Haze','Elektra'].map((name,i)=>{
      const buddie=KQ_BUDDIES.find(b=>b.name===name);
      let state=startKqGame(1,{varietyCode:buddie.code});
      state=advanceKqStage(resolveKqStage({...state,phase:'rolled',dice:[6,6,6]}));
      state=resolveKqStage({...state,phase:'rolled',dice:[6,6,6]});
      return {runId:'lot-'+(i+1),zoneId:warehouse.zones[i].id,buddieCode:buddie.code,startedAt,updatedAt:startedAt,burnReceipts:[],state};
    });
    function App(){
      const [last,setLast]=useState(null);
      const [back,setBack]=useState(null);
      if(last)return <main><p data-destination={last.kind}>{JSON.stringify(last.selection)}</p><button onClick={()=>{setBack(last);setLast(null)}}>Retour</button></main>;
      return <main className="fixture"><KqCultureOverview runs={runs} warehouse={warehouse} artwork={{}}
       focusedRunId={back?.selection.runId} focusedZoneId={back?.selection.zoneId} focusedAction={back?.kind}
       onOpen={selection=>setLast({kind:'culture',selection})} onOpenPilotage={selection=>setLast({kind:'pilotage',selection})}/></main>
    }
    createRoot(document.getElementById('root')).render(<App/>);
  `,
  'next/image': `import React from 'react'; export default function Image({src,fill,priority,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}) { return <img {...props} src={src} style={{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}}/>; }`,
  'next/link': `import React from 'react'; export const useLinkStatus=()=>({pending:false}); export default function Link({prefetch,scroll,replace,...props}) { return <a {...props}/>; }`,
  'next/navigation': `export const useRouter=()=>({push:()=>{},refresh:()=>{},replace:()=>{}}); export const usePathname=()=>'/dev/placard'; export const useSearchParams=()=>new URLSearchParams();`,
};

const server = await createServer({
  root, configFile: false, envDir: false, cacheDir: resolve(output, 'vite-cache'),
  publicDir: resolve(root, 'public'),
  optimizeDeps: { include: ['react', 'react-dom/client', 'lucide-react', 'next/dynamic'] },
  resolve: { alias: { '@': resolve(root, 'src') } },
  css: { postcss: { plugins: [tailwindcss({ base: root })] } },
  plugins: [{
    name: 'culture-clarity-audit', enforce: 'pre',
    resolveId(id) { if (id in modules) return '\0' + id; },
    async load(id) {
      if (id.startsWith('\0') && modules[id.slice(1)]) return (await transformWithOxc(modules[id.slice(1)], id + '.tsx', { lang: 'tsx', jsx: { runtime: 'automatic' } })).code;
    },
    configureServer(vite) {
      vite.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/') return next();
        res.setHeader('Content-Type', 'text/html');
        res.end('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mes cultures — recette locale</title><style>@font-face{font-family:Display;src:url(/src/app/fonts/BarlowCondensed-Latin-Black.woff2);font-weight:900}@font-face{font-family:Body;src:url(/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2);font-weight:300 700}:root{--font-display:Display;--font-body:Body;--font-sans:Body}body{margin:0;background:#164638}.fixture{max-width:1070px;margin:12px auto;padding:10px 12px;background:#fff2d6}</style><div id="root"></div><script type="module" src="/@id/__x00__culture-entry"></script></html>');
      });
    },
  }],
  server: { host: '127.0.0.1', port: 3258, strictPort: true, hmr: false, watch: null },
});

let browser;
try {
  await mkdir(output,{recursive:true});
  await server.listen();
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
  const page=await browser.newPage(), errors=[], checks=[];
  let fail=false;
  page.on('pageerror',e=>errors.push(e.message));
  await page.setRequestInterception(true);
  page.on('request',req=>{
    const url=new URL(req.url());
    if(!['data:','blob:'].includes(url.protocol)&&url.origin!==origin)return req.abort();
    if(url.pathname==='/api/arena/placard/warehouse/care-orders' && req.method()==='GET') return req.respond({
      status:fail?503:200,contentType:'application/json',body:JSON.stringify(fail?{error:'Soins indisponibles pour le moment.'}:{
        needs:[{zoneId:'one',runId:'lot-1',status:'care',nutritionStatus:'due'},{zoneId:'two',runId:'lot-2',status:'care',pending:'scheduled'}],
        missions:[{id:'m-2',zoneId:'two',runId:'lot-2',status:'queued',kind:'water',startsAt:'2026-03-01T10:08:00Z'}],
        programs:[],network:{stations:[],zones:[],cycles:[],history:[]},serverNow:'2026-03-01T10:00:00Z'
      })
    });
    if(url.pathname.startsWith('/api/'))return req.abort();
    return req.continue();
  });
  const first='[data-culture-overview-run="lot-1"]', second='[data-culture-overview-run="lot-2"]';
  for(const [width,height] of [[320,710],[390,844],[844,390],[1440,900]]){
    const touch=width<1000;
    await page.setViewport({width,height,hasTouch:touch,isMobile:touch,isLandscape:width>height});
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    await page.waitForSelector(first+' [data-culture-pilot]');
    const open=sel=>page.waitForSelector(sel).then(node=>touch?node.tap():node.click());
    const has=(sel,re)=>page.$eval(sel,(n,r)=>new RegExp(r).test(n.innerText),re);
    assert(await has(first,'Arrosage conseillé'));
    assert(!await has(first,'Apport nutritif à prévoir|Manque de Mg|Manque d.azote'),'A timer alone must not trigger a nutrient alert');
    assert(await has(second,'Arrosage programmé'));
    assert(!await has(second,'Arrosage conseillé'));
    assert(!await has(second,'Intervention programmée'));
    assert(await has(second,'Début prévu dans'));
    assert.equal(await page.$(first+' details'),null);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:resolve(output,`dashboard-${width}.png`),fullPage:true});
    await open(first+' [data-culture-rendezvous]');
    assert(await has('[data-destination="culture"]','lot-1'));
    // Re-entry should not force a menu open or change the selected zone.
    await page.locator('button').filter(n=>n.textContent==='Retour').click();
    await page.waitForFunction(()=>document.activeElement?.matches('[data-culture-open]'));
    await open(second+' [data-culture-pilot]');
    assert(await has('[data-destination="pilotage"]','"zoneId":"two"'));
    await page.locator('button').filter(n=>n.textContent==='Retour').click();
    await page.waitForFunction(()=>document.activeElement?.matches('[data-zone="two"] [data-culture-pilot]'));
    await open(first+' [data-culture-variety]');
    await page.waitForSelector('[role="dialog"]',{visible:true});
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>document.activeElement?.matches('[data-zone="one"] [data-culture-variety]'));
    checks.push({width,height,touch,visible:true,noOverflow:true,selectionAndFocus:true});
  }
  fail=true;
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForSelector('[data-culture-care-error]');
  assert.equal(await page.$(first+' [data-culture-pilot]'),null);
  fail=false;
  await page.locator('[data-culture-care-error] button').click();
  await page.waitForSelector(first+' [data-culture-pilot]');
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,'result.json'),JSON.stringify({checks,errorRecovery:true,errors,scope:'Composant et état moteur réels ; soins fictifs, destinations interceptées. Aucune écriture.'},null,2));
  console.log(JSON.stringify({checks,errorRecovery:true}));
}finally{await browser?.close();await server.close()}
