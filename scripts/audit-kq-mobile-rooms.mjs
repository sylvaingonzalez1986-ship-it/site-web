/** Private local fixture, no real account, no network mutation. */
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const phase=process.argv[2]??'candidate';
if(!['baseline','candidate'].includes(phase))throw Error('phase');
const output=resolve('../evidence-C',phase);
await mkdir(output,{recursive:true});
let source=(await readFile('scripts/audit-placard-warehouse-v4.mjs','utf8')).split("if(process.argv.includes('--preview'))")[0];
source=source.replace("'output/warehouse-v4'",JSON.stringify(output))
 .replace('?? 3248','?? 3816')
 .replace("import assert from 'node:assert/strict';","import assert from 'node:assert/strict';\nimport tailwindcss from '@tailwindcss/postcss';")
 .replace('root, configFile: false, envDir: false,','root, configFile: false, envDir: false, css:{postcss:{plugins:[tailwindcss()]}},')
 .replace("import {KqWarehouse} from '/src/components/placard/KqWarehouse';","import {KqWarehouse} from '/src/components/placard/KqWarehouse';\nimport '/src/app/globals.css';")
 .replace("<KqWarehouse embedded={!query.has('modal')}", "<KqWarehouse initialSection={query.get('room')??'equipment'} embedded={!query.has('modal')}")
 .replace('const server = await createServer',"modules['next/link']+='export const useLinkStatus=()=>({pending:false});';\nconst server = await createServer");
source+='\n'+String.raw`
const results=[],errors=[],external=[];
let browser;
try {
 browser=await puppeteer.launch({executablePath:resolve('../browser/chromium'),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage();page.setDefaultTimeout(90000);page.setDefaultNavigationTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
 await page.setRequestInterception(true);
 page.on('request',req=>{const url=new URL(req.url());if(url.protocol==='data:'||url.origin===origin&&!url.pathname.startsWith('/api/'))void req.continue();else{external.push(req.url());void req.abort();}});
 for(const [w,h] of [[375,558],[390,844],[844,390]]){
  await page.setViewport({width:w,height:h,isMobile:w<1000,hasTouch:w<1000});
  for(const kind of ['equipment','drying','storage']){
   await page.goto(origin+'/?compact&room='+kind,{waitUntil:'domcontentloaded'});
   await page.waitForSelector('[data-warehouse-v4] [data-warehouse-iso-viewport]',{timeout:90000});
   await page.evaluate(()=>document.fonts.ready);
   const report=await page.evaluate(()=>{
    const box=n=>{if(!n)return null;let r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,visible:r.top>=0&&r.bottom<=innerHeight,text:n.innerText??n.getAttribute('aria-label')};};
    const ctrls=[...document.querySelectorAll('[data-orbit-tools] button,[data-farm-room-switch] a,[data-postharvest-navigation] button,[data-warehouse-bed-link]')].filter(n=>n.getClientRects().length).map(box);
    return {scene:box(document.querySelector('[data-warehouse-overview]')),bed:box(document.querySelector('[data-warehouse-bed-link]')),navigation:box(document.querySelector('[data-postharvest-navigation]')),ctrls,overflow:document.documentElement.scrollWidth>innerWidth+1,docH:document.documentElement.scrollHeight,w:innerWidth,h:innerHeight,writes:window.__apiCalls.filter(c=>c.method!=='GET')};
   });
   results.push({kind,...report});
   await page.screenshot({path:resolve(output,kind+'-'+w+'x'+h+'.png')});
  }
 }
} catch(e){errors.push(String(e));}finally{await writeFile(resolve(output,'report.json'),JSON.stringify({results,errors,external},null,2));await browser?.close();await server.close();}
console.log(JSON.stringify({scenes:results.length,errors,external}));if(errors.length||external.length||results.some(r=>r.writes.length))process.exitCode=1;
`;
const temp=resolve('scripts/.kq-mobile-rooms-'+phase+'-tmp.mjs');
await writeFile(temp,source);
try{await import(pathToFileURL(temp).href)}finally{await (await import('node:fs/promises')).unlink(temp)}
