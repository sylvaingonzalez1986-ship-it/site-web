/** Real 360 viewport, minimal local fixture. No account or API. */
import {mkdir,writeFile,unlink} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createServer,transformWithOxc} from 'vite';
import puppeteer from 'puppeteer-core';
const phase=process.argv[2]??'candidate';
if(!['baseline','candidate'].includes(phase))throw Error('phase');
const output=resolve('../evidence-C',phase+'-viewport');
await mkdir(output,{recursive:true});
const port=phase==='baseline'?3817:3818;const origin='http://127.0.0.1:'+port;
const baseFiles=[];
if(phase==='baseline'){
 for(const name of ['KqPostHarvestViewport.tsx','KqGrowRoom.module.css','KqPostHarvestViewport.module.css']){
  const path='src/components/placard/'+name;
  let content=execFileSync('git',['show','HEAD:'+path],{encoding:'utf8'});
  if(name.endsWith('.tsx'))content=content.replace('./KqGrowRoom.module.css','./baseline-c-KqGrowRoom.module.css').replace('./KqPostHarvestViewport.module.css','./baseline-c-KqPostHarvestViewport.module.css');
  const temp=resolve('src/components/placard/baseline-c-'+name);await writeFile(temp,content);baseFiles.push(temp);
 }
}
const source=`
import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
import {KqPostHarvestViewport} from '/src/components/placard/${phase==='baseline'?'baseline-c-':''}KqPostHarvestViewport';
const fixture={id:'fixture',kind:'storage',name:'Étagère fictive',deviceCode:'CURTEC-60L',x:2,y:2,width:1,height:1};
const fixtures=[fixture],failed=new Set(),loads=new Map(),running=new Set();
function App(){const [selected,setSelected]=useState(null),[target,setTarget]=useState(null);
const [paused,setPaused]=useState(false);const kind=new URLSearchParams(location.search).get('kind')??'storage';
return <main><header><h1>{kind==='storage'?'Stockage':'Séchoir'}</h1><p>Recette privée · données fictives</p></header>
<nav style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:4}}>{['Entrepôt','Séchoir','Stockage'].map(x=><button key={x} style={{minHeight:44}}>{x}</button>)}</nav>
<KqPostHarvestViewport kind={kind} columns={5} rows={5} fixtures={fixtures} failed={failed} loads={loads} running={running} visible={true} motion={!paused} reduced={false} paused={paused} onPause={()=>setPaused(v=>!v)} canMove={true} inspecting={false} moveHint="move" selected={selected?fixture:undefined} target={target} valid={!!target} onInspect={()=>{}} onSelect={id=>{setSelected(id);}} onClear={()=>{window.__calls.clear++;setSelected(null);setTarget(null);}} onPreview={(id,cell)=>{setSelected(id);setTarget(cell);window.__calls.preview++;}} onPlace={()=>{window.__calls.place++;setSelected(null);setTarget(null);}}>
{()=>null}</KqPostHarvestViewport><p id="move">Déplacer le matériel, confirmer ensuite.</p></main>}
window.__calls={clear:0,preview:0,place:0};createRoot(document.getElementById('root')).render(<App/>);`;
const server=await createServer({root:process.cwd(),configFile:false,envDir:false,cacheDir:resolve(output,'vite-cache'),optimizeDeps:{noDiscovery:true,include:['react','react-dom','react-dom/client','react/jsx-runtime','react/jsx-dev-runtime','lucide-react']},publicDir:resolve('public'),resolve:{alias:{'@':resolve('src')}},plugins:[{name:'fixture-v16-c',enforce:'pre',resolveId(id){if(id==='fixture-v16-c')return '\0fixture-v16-c';if(id==='./KqPostHarvestRenderer')return '\0forced-fallback';},async load(id){if(id==='\0forced-fallback')return 'export function createPostHarvestRenderer(){throw Error("Forced fallback for layout witness")}';if(id==='\0fixture-v16-c')return (await transformWithOxc(source,'fixture.tsx',{lang:'tsx',jsx:{runtime:'automatic'}})).code;},configureServer(s){s.middlewares.use((req,res,next)=>{if(req.url?.split('?')[0]!=='/')return next();res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;padding:12px;background:#fff2d6;color:#172923;font-family:Arial,sans-serif}main{max-width:900px;margin:auto}h1{margin:0;font-size:26px}header p{margin:3px 0 8px}nav{margin-bottom:8px}button{font-family:inherit;color:inherit}</style><div id="root"></div><script type="module" src="/@id/__x00__fixture-v16-c"></script>');});}}],server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null}});
await server.listen();let browser;const records=[],errors=[],external=[];
try{browser=await puppeteer.launch({executablePath:resolve('../browser/chromium-swift'),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-dev-shm-usage']});
const page=await browser.newPage();page.setDefaultTimeout(90000);page.setDefaultNavigationTimeout(90000);page.on('pageerror',e=>errors.push(e.message));await page.setRequestInterception(true);
page.on('request',req=>{const url=new URL(req.url());if(url.protocol==='data:'||url.origin===origin&&!url.pathname.startsWith('/api/'))void req.continue();else{external.push(req.url());void req.abort();}});
for(const [w,h] of [[375,558],[390,844],[844,390]]){
 await page.setViewport({width:w,height:h,isMobile:w<1000,hasTouch:true});
 for(const kind of ['drying','storage']){
 await page.goto(origin+'/?kind='+kind,{waitUntil:'domcontentloaded'});
 await page.waitForSelector('[data-post-viewport]');
 await page.waitForFunction(()=>document.querySelector('[data-renderer]')?.getAttribute('data-renderer')!=='loading');
 const record=await page.evaluate(()=>{const box=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,visible:r.top>=0&&r.bottom<=innerHeight}};return {kind:document.querySelector('[data-post-viewport]').dataset.postViewport,scene:box(document.querySelector('[data-renderer]')),renderer:document.querySelector('[data-renderer]').dataset.renderer,buttons:[...document.querySelectorAll('[data-orbit-tools] button')].map(n=>({label:n.getAttribute('aria-label'),...box(n)})),overflow:document.documentElement.scrollWidth>innerWidth+1,docH:document.documentElement.scrollHeight,w:innerWidth,h:innerHeight}});
 if(phase==='candidate' && kind==='storage' && w===375){
   const handle=await page.$('[data-dryer-object-handle]');const box=await handle.boundingBox();
   await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
   await page.mouse.move(box.x+box.width/2+16,box.y+box.height/2+4,{steps:4});
   await page.waitForFunction(()=>window.__calls.preview>0);
   await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
   await page.mouse.up();
   record.interrupted=await page.evaluate(()=>({...window.__calls}));
   if(record.interrupted.clear!==1||record.interrupted.place!==0)throw Error('Blur commits or fails to clear preview: '+JSON.stringify(record.interrupted));
   await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
   await page.mouse.move(box.x+box.width/2+16,box.y+box.height/2+4,{steps:4});await page.mouse.up();
   record.resumed=await page.evaluate(()=>({...window.__calls}));
   if(record.resumed.place!==1)throw Error('Fresh pointer cannot resume');
 }
 records.push(record);await page.screenshot({path:resolve(output,kind+'-'+w+'x'+h+'.png')});
 }
}
}catch(e){errors.push(String(e));}finally{await writeFile(resolve(output,'report.json'),JSON.stringify({records,errors,external},null,2));await browser?.close();await server.close();await Promise.all(baseFiles.map(file=>unlink(file).catch(()=>{})));}
console.log(JSON.stringify({scenes:records.length,errors,external}));if(errors.length||external.length)process.exitCode=1;
