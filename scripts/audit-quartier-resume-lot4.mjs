/** Actual Quartier, village map and pinned objective. Local read-only fixtures; no remote traffic. */
import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createServer, transformWithOxc} from 'vite';
import tailwindcss from '@tailwindcss/postcss';
import {Launcher} from 'chrome-launcher';
import puppeteer from 'puppeteer-core';

const visitOnly=process.argv.includes('--visit-only');
const root=process.cwd(),output=resolve(root,visitOnly?'output/placard-visit-return':'output/clarity-lot4/quartier');
const observe=process.argv.includes('--observe');
const recoveryOnly=process.argv.includes('--recovery-only');
const port=Number(process.env.KQ_QUARTIER_RESUME_PORT??3504),origin=`http://127.0.0.1:${port}`;
const modules={
 entry:visitOnly?await readFile(resolve(root,'scripts/fixtures/placard-visit-audit.jsx'),'utf8'):`import React from 'react';import {createRoot} from 'react-dom/client';import '/src/app/globals.css';
import {KqPlacardLobby} from '/src/components/placard/KqPlacardLobby';
import {KqPinnedMission,KqMissionFocusProvider} from '/src/components/placard/KqPinnedMission';
import {KqTutorialApiProvider,createKqTutorialApi} from '/src/components/placard/KqTutorialApiContext';
import retro from '/src/components/contest/ArenaRetro.module.css';
let mode='rich';window.requests=[];window.navigation=[];
const owner='quartier-resume-audit';
function payload(path){
 if(path.endsWith('/commerce'))return{business:{serverNow:'2026-10-29T12:00:00.000Z',lab:{outstandingCents:0,overdueCents:0,invoices:[]},suppliers:{outstandingCents:0,overdueCents:0,invoices:[]}},online:{version:1,serverNow:'2026-10-29T12:00:00.000Z',site:{createdAt:null,active:false},listings:[]}};
 const pending=['mixed','waiting','waiting-goal','active','storage-unknown','capacity-unknown','inconsistent'].includes(mode);
 if(path.endsWith('/equipment'))return{activeRun:['mixed','active'].includes(mode),trimFlowerCount:mode==='trim'?1:0,readyLotCount:mode==='mixed'?2:0,availableFlowerCount:mode==='mixed'||mode==='jury'?1:0,curingFlowerCount:pending&&mode!=='inconsistent'?1:0,ownedCodes:[],cashCents:10000000,productionUnits:1};
 if(path.endsWith('/storage'))return{serverNow:'2026-10-29T12:00:00.000Z',lots:pending||['jury','manual-overflow','exposed-unknown'].includes(mode)?[{flowerId:'fixture-flower',varietyName:'Orange de montagne',flowerStatus:'available',harvestGrams:125,
 projection:{stage:mode==='jury'?'ready':'curing',readyAt:mode==='jury'?'2026-10-29T11:00:00.000Z':'2026-10-29T16:30:00.000Z',nextChangeAt:'2026-10-29T13:00:00.000Z',capacity:mode==='capacity-unknown'?undefined:{overflowUnits:['mixed','manual-overflow','exposed-unknown'].includes(mode)?1250:0,overflowDeadlineAt:'2026-10-29T13:00:00.000Z',automaticOverflowSale:mode!=='manual-overflow'}}}]:[]};
 if(path.endsWith('/missions'))return{missions:[{code:'first-curing',progress:0,target:1,unlocked:true,claimable:false,claimed:false,rewardCents:2500}]};
 return{};
}
const api={...createKqTutorialApi(async(input,init={})=>{const path=new URL(String(input),location.origin).pathname;const method=init.method??'GET';window.requests.push({path,method});if(method!=='GET')throw new Error('No mutations authorized');
 if(mode==='hanging')await new Promise((resolve,reject)=>init.signal.addEventListener('abort',()=>reject(new DOMException('Fixture timed out','AbortError')),{once:true}));
 const fail=mode==='unknown'||mode==='storage-unknown'&&path.endsWith('/storage')||mode==='exposed-unknown'&&path.endsWith('/equipment');return Response.json(fail?{error:'Fixture unavailable'}:mode==='malformed'&&path.endsWith('/storage')?{serverNow:'invalid',lots:null}:payload(path),{status:fail?503:200});}),isTutorial:false};
function App(){const[epoch,setEpoch]=React.useState(0);window.mount=name=>{mode=name;window.navigation=[];window.requests=[];localStorage.removeItem('kq-pinned-mission-v1:'+owner);if(name==='waiting-goal')localStorage.setItem('kq-pinned-mission-v1:'+owner,JSON.stringify({version:1,code:'first-curing'}));setEpoch(value=>value+1)};window.recover=(name='rich')=>{mode=name};
 return <div data-fixture={mode} className={retro.surface}><KqTutorialApiProvider api={api}><KqMissionFocusProvider key={epoch} ownerId={owner}><KqPlacardLobby onOpen={(view,options)=>window.navigation.push({view,options})} onOpenCollection={()=>window.navigation.push({view:'collection'})}><KqPinnedMission onChoose={()=>window.navigation.push({view:'missions'})} onContinue={code=>window.navigation.push({view:'goal',code})}/></KqPlacardLobby></KqMissionFocusProvider></KqTutorialApiProvider></div>}
createRoot(document.getElementById('root')).render(<App/>);`,
 'next/image':`import React from 'react';export default function Image({src,fill,priority,preload,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return <img {...props} src={typeof src==='string'?src:src.src} style={{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}}/>}`,
 'next/link':`import React from 'react';export default function Link({prefetch,scroll,replace,...props}){return <a {...props}/>}`,
 'next/navigation':`export const usePathname=()=>'/arene/placard';export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push:()=>{},replace:()=>{},refresh:()=>{}});`,
};
const server=await createServer({root,configFile:false,envDir:false,define:{"process.env.NEXT_PUBLIC_KQ_FINANCIAL_SUPPORT_URL":"undefined"},css:{postcss:{plugins:[tailwindcss({base:root})]}},cacheDir:resolve(output,'vite-cache'),publicDir:resolve(root,'public'),optimizeDeps:{include:['react','react-dom','react-dom/client','lucide-react']},resolve:{alias:{'@':resolve(root,'src')},dedupe:['react','react-dom']},
 plugins:[{name:'quartier-resume-audit',enforce:'pre',resolveId(id){if(id in modules)return '\0'+id},async load(id){if(id.startsWith('\0')&&modules[id.slice(1)])return(await transformWithOxc(modules[id.slice(1)],id+'.tsx',{lang:'tsx',jsx:{runtime:'automatic'}})).code},
 configureServer(vite){vite.middlewares.use((req,res,next)=>{if(req.url?.split('?')[0]!=='/')return next();res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Reprise du Quartier</title><style>@font-face{font-family:AuditDisplay;src:url("/src/app/fonts/BarlowCondensed-Latin-Black.woff2");font-weight:900}@font-face{font-family:AuditBody;src:url("/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2");font-weight:300 700}:root{--font-display:AuditDisplay;--font-body:AuditBody;--font-sans:AuditBody}body{margin:0}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}</style><div id="root"></div><script type="module" src="/@id/__x00__entry"></script></html>')})}}],server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null}});
const results=[],errors=[];let browser;
const cases={mixed:['storage','attention','harvests'],waiting:['curing','waiting','workshop'],'waiting-goal':['curing','waiting','workshop'],active:['culture','ready','game'],jury:['jury','ready','arena'],rich:['new-culture','ready','game'],'storage-unknown':['curing','unknown','workshop'],'capacity-unknown':['curing','unknown','workshop'],inconsistent:['curing','unknown','workshop'],'manual-overflow':['storage','attention','harvests'],'exposed-unknown':['storage','attention','harvests'],malformed:['new-culture','ready','game'],unknown:['unknown','unknown',null],hanging:['unknown','unknown',null]};

async function auditVisits(page) {
 await page.emulateTimezone('America/Montreal');
 const action = '[data-placard-next-action]';
 const summary = '[data-placard-lobby] [data-visit-change]';
 const primary = `${action} > button`;
 const stored = owner => page.evaluate(owner => JSON.parse(localStorage.getItem(`kq:visit:v1:${owner}:1`)), owner);
 const press = async selector => { await page.focus(selector); await page.keyboard.press('Enter'); };
 const evidence = () => page.evaluate(() => ({ snapshot: window.visitEvidence, navigation: window.navigation, requests: window.requests }));
 const textOf = selector => page.$eval(selector, element => element.textContent.replace(/\s+/g, ' ').trim());
 const checkReads = requests => assert.deepEqual(requests.map(({ path, method }) => `${method} ${path}`).sort(), [
   'GET /api/arena/placard/commerce', 'GET /api/arena/placard/equipment', 'GET /api/arena/placard/runs', 'GET /api/arena/placard/storage',
 ]);
 const open = async (owner, day) => {
   await page.goto(`${origin}/?owner=${owner}&day=${day}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
   const kind = day === 7 ? 'finance' : 'culture';
   await page.waitForSelector(`${action}[data-priority="${kind}"]`);
   await page.waitForFunction(owner => JSON.parse(localStorage.getItem(`kq:visit:v1:${owner}:1`))?.at === window.visitEvidence.serverNow
     && !document.querySelector('[data-placard-next-action]')?.textContent.includes('Factures et ventes en cours de vérification.'), {}, owner);
   assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'Current status and history fit the viewport');
 };

 for (const [day, width, height, gesture] of [[1, 1440, 900, 'keyboard'], [7, 320, 540, 'touch']]) {
   const owner = `audit-visit-${day}`;
   const activate = gesture === 'keyboard' ? press : selector => page.tap(selector);
   await page.setViewport({ width, height, isMobile: gesture === 'touch', hasTouch: gesture === 'touch' });
   await open(owner, 0);
   assert.equal(await page.$(summary), null, 'First visit has no remembered changes');
   const initial = await evidence();
   const curing = await textOf('[data-resume-notice="curing"]');
   assert.match(curing, /10 novembre.*17:00/);
   assert.equal(initial.snapshot.protectedLot.readyAt, '2026-11-10T16:00:00.000Z');
   assert.equal(await textOf(primary), 'Voir ma culture');
   checkReads(initial.requests);
   await open(owner, day);
   const history = await textOf(summary);
   assert.match(history, /Fleur de test a fini de s’affiner/);

   assert.equal(await page.$$eval('[data-visit-change] button',nodes => nodes.length), day === 1 ? 0 : 1,
     'A second button to the same lot is omitted only while the direct jury link is visible');
   const current = await evidence();
   assert.equal(current.snapshot.protectedLot.stage, 'ready');
   assert.equal(current.snapshot.protectedLot.readyAt, initial.snapshot.protectedLot.readyAt);
   assert.equal(await page.$('[data-resume-notice="curing"]'), null);
   if (day === 1) {
     assert.equal(current.snapshot.cashCents,2000);
     assert.match(await textOf('[data-resume-notice="jury"]'), /1 lot prêt pour le jury individuel/);
     assert.equal(await textOf(primary), 'Voir ma culture');
     await activate(primary);
     assert.deepEqual((await evidence()).navigation, [{ view: 'game' }]);
     assert.equal(current.snapshot.listing.status, 'active');
     await activate('[data-resume-notice="jury"]');
     assert.deepEqual((await evidence()).navigation.at(-1), { view: 'harvests', options: { harvestSection: 'storage', flowerId: 'dabcde01-2100-4000-8022-100000000091' } });
   } else {
     assert.equal(current.snapshot.cashCents,0);
     assert.match(await textOf(action), /Une facture est échue.*Fournisseur : 2 €.*15 nov\. 2026.*11:00/);
     assert.equal(current.snapshot.supplier.dueAt, '2026-11-15T10:00:00.000Z');
     assert.equal(current.snapshot.listing.status, 'quality-blocked');
     assert.match(await textOf('[data-resume-notice="sales-quality"]'), /3 paquets de « Lot du retour »/);
     await activate(primary);
     await activate('[data-resume-notice="sales-quality"]');
     await activate('[data-resume-notice="culture"]');
     assert.deepEqual((await evidence()).navigation, [{ view: 'staff', options: { staffSection: 'accounting' } },
       { view: 'market', options: { marketSection: 'dashboard', listingId: 'listing-lot-retour' } }, { view: 'game' }]);
   }
   checkReads((await evidence()).requests);
   results.push({ day, viewport: { width, height }, gesture, initialCuring: curing, current: current.snapshot,
     history, currentAction: await textOf(action), navigation: (await evidence()).navigation, onlyReadRequests: true });
   await page.screenshot({ path: resolve(output, `j-plus-${day}.png`), fullPage: true });
 }
 const savedVisit = await stored('audit-visit-7');
 await open('audit-visit-other-account', 1);
 assert.equal(await page.$(summary), null, 'A different account has no visit history');
 assert.deepEqual(await stored('audit-visit-7'), savedVisit, 'Writing another account leaves the original visit saved');
 assert.notEqual((await stored('audit-visit-other-account')).at, savedVisit.at);
 assert.match(await textOf(action), /Ta culture est en cours/);
 checkReads((await evidence()).requests);
 const report = { passed: true, firstVisit: { historyShown: false, serverCuringDeadlineShown: true },
   otherAccount: { historyShown: false, currentStatusShown: true }, returns: results, errors };
 assert.deepEqual(errors, []);
 await writeFile(resolve(output, 'rapport.json'), JSON.stringify(report, null, 2));
 console.log(JSON.stringify({ passed: true, returns: results.length, otherAccount: report.otherAccount, output }));
}

try{
 await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
 const page=await browser.newPage();page.setDefaultTimeout(20000);page.on('pageerror',error=>errors.push(error.message));
 await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);await page.setRequestInterception(true);page.on('request',request=>{const url=new URL(request.url());if(url.origin===origin||url.protocol==='data:')void request.continue();else void request.abort()});
 if(visitOnly){
  await auditVisits(page);
 }else if(observe){
  for(const width of [320,390,1440]){
   await page.setViewport({width,height:844});await page.goto(origin,{waitUntil:'networkidle0'});
   await page.evaluate(()=>window.mount('mixed'));await page.waitForSelector('[data-placard-next-action]');await page.evaluate(()=>document.fonts.ready);
   results.push(await page.evaluate(()=>({width:innerWidth,actionTop:document.querySelector('[data-placard-next-action]').getBoundingClientRect().top,mapTop:document.querySelector('[data-placard-map]').getBoundingClientRect().top,facts:[...document.querySelectorAll('[data-placard-next-action] li')].map(e=>e.textContent),requests:window.requests})));
   await page.screenshot({path:resolve(output,'before-resume-'+width+'.png'),fullPage:true});
  }
  await writeFile(resolve(output,'before-resume.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results));
 }else{
 for(const width of [320,390,1440]){
  await page.setViewport({width,height:844,isMobile:width<700,hasTouch:width<700});await page.goto(origin,{waitUntil:'networkidle0',timeout:90000});await page.waitForFunction(()=>typeof window.mount==='function');
  for(const[mode,[kind,tone,destination]]of Object.entries(cases)){
   if(recoveryOnly&&!['unknown','storage-unknown','exposed-unknown','malformed'].includes(mode))continue;
   await page.evaluate(mode=>window.mount(mode),mode);await page.waitForSelector('[data-fixture="'+mode+'"] [data-placard-next-action]');if(!recoveryOnly)await page.waitForSelector('[data-placard-map]');await page.evaluate(()=>document.fonts.ready);
   if(mode==='waiting-goal')await page.waitForSelector('[data-pinned-mission] [role="meter"]');
   else assert.equal(await page.$$eval('[data-placard-lobby] button',buttons=>buttons.some(button=>button.textContent.includes('Choisir un objectif'))),false,'No objective chooser in the Quartier');
   const metrics=await page.$eval('[data-placard-next-action]',element=>{const button=element.querySelector(':scope > button'),bounds=element.getBoundingClientRect();return{kind:element.dataset.priority,tone:element.dataset.tone,title:element.querySelector('h2').textContent,text:element.textContent,primaryActions:element.querySelectorAll(':scope > button').length,secondaryFacts:element.querySelectorAll(':scope > ul > li').length,height:Math.round(bounds.height),buttonHeight:Math.round(button.getBoundingClientRect().height),buttonFont:parseFloat(getComputedStyle(button).fontSize),descriptionFont:parseFloat(getComputedStyle(element.querySelector('[data-village-reply]')).fontSize)}});
   assert.equal(metrics.kind,kind);assert.equal(metrics.tone,tone);assert.equal(metrics.primaryActions,1);assert(metrics.secondaryFacts<=2);assert(metrics.buttonHeight>=48);assert(metrics.buttonFont>=14);assert(metrics.descriptionFont>=14);
   assert.doesNotMatch(metrics.text,/Investis|Budget atteint|pendant ton absence|Protège ta récolte avant le jury/);
   if(tone==='waiting'){assert.match(metrics.text,/rangé/);assert.match(metrics.text,/17:30/);assert.match(metrics.text,/automatiquement/)}
   if(['storage-unknown','inconsistent'].includes(mode)){assert.match(metrics.text,/ne sont pas confirmés/);assert.doesNotMatch(metrics.text,/sont rangés/)}
   if(mode==='capacity-unknown'){assert.match(metrics.text,/rangement reste à vérifier/);assert.match(metrics.text,/17:30/);assert.doesNotMatch(metrics.text,/est rangé/)}
   if(mode==='manual-overflow')assert.doesNotMatch(metrics.text,/vente automatique/);
   if(mode==='mixed')assert.match(metrics.text,/125 g sans contenant/);
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);assert.equal(overflow,false,mode+' fits '+width);
   const layout=recoveryOnly?{}:await page.evaluate(()=>({actionTop:document.querySelector('[data-placard-next-action]').getBoundingClientRect().top,mapTop:document.querySelector('[data-placard-map]').getBoundingClientRect().top}));
   if(!recoveryOnly&&width<700)assert(layout.actionTop<layout.mapTop,'The next action precedes the map on mobile');
   if(mode==='mixed'){
    const before=await page.evaluate(()=>window.requests.length);
    await page.focus('[data-resume-details] > summary');await page.keyboard.press('Enter');
    await page.waitForSelector('[data-resume-details][open]');
    assert.equal(await page.$$eval('[data-resume-details] li',rows=>rows.length),2,'No jury or curing activity is discarded');
    for(const [id,view] of [['jury','arena'],['curing','workshop']]){
     await page.focus('[data-resume-notice="'+id+'"]');await page.keyboard.press('Enter');
     assert.equal(await page.evaluate(()=>window.navigation.at(-1).view),view);
    }
    assert.equal(await page.evaluate(()=>window.requests.length),before,'Reading other activities and choosing a destination adds no request');
    await page.screenshot({path:resolve(output,'other-activities-'+width+'.png'),fullPage:true});
    await page.focus('[data-resume-details] > summary');await page.keyboard.press('Enter');
   }
   if(mode==='waiting-goal'){
    await page.waitForSelector('[data-pinned-mission="first-curing"]');
    assert.equal(await page.$eval('[data-pinned-mission]',node=>node.previousElementSibling?.hasAttribute('data-placard-next-action')&&node.parentElement.nextElementSibling?.hasAttribute('data-placard-map')),true,'Pinned objective follows the main card and precedes the map');
   }
   const requests=await page.evaluate(()=>window.requests);assert(requests.every(request=>request.method==='GET'));assert(requests.every(request=>['/api/arena/placard/equipment','/api/arena/placard/storage','/api/arena/placard/missions','/api/arena/placard/commerce'].includes(request.path)));
   if(mode!=='waiting-goal')assert.equal(requests.some(request=>request.path.endsWith('/missions')),false,'No mission fetch without a voluntary pin');
   await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await page.screenshot({path:resolve(output,mode+'-'+width+'-viewport.png')});
   if(['mixed','waiting-goal','unknown'].includes(mode))await page.screenshot({path:resolve(output,mode+'-'+width+'-full.png'),fullPage:true});
   if(mode==='unknown'||mode==='hanging')await page.evaluate(mode=>window.recover(mode==='unknown'?'trim':'rich'),mode);
   await page.focus('[data-placard-next-action] button');assert.notEqual(await page.$eval('[data-placard-next-action] button',node=>getComputedStyle(node).outlineStyle),'none');await page.keyboard.press('Enter');
   if(destination){const navigation=await page.evaluate(()=>window.navigation);assert.equal(navigation.at(-1).view,destination);if(kind==='storage')assert.equal(navigation.at(-1).options.harvestSection,'storage')}
   else { await page.waitForFunction(kind=>document.querySelector('[data-placard-next-action]')?.dataset.priority===kind,{},mode==='unknown'?'trim':'new-culture'); assert.equal(await page.evaluate(()=>document.activeElement===document.querySelector('[data-placard-next-action] h2')),true,'Recovery keeps focus when the retry button becomes a different action'); }
   if(['storage-unknown','exposed-unknown','malformed'].includes(mode)){
    assert(await page.$('[data-resume-retry]'),'Partial sources always have a visible recovery command');
    const before=await page.evaluate(()=>window.requests.length);await page.evaluate(()=>window.recover());
    await page.focus('[data-resume-retry]');await page.keyboard.press('Enter');
    await page.waitForFunction(()=>!document.querySelector('[data-resume-retry]'));
    assert.equal(await page.evaluate(()=>document.activeElement===document.querySelector('[data-placard-next-action] h2')),true,'Successful recovery retains keyboard context');
    const refresh=await page.evaluate(before=>window.requests.slice(before),before);
    assert.equal(refresh.length,3,'Explicit recovery reuses exactly the three existing reads');
   }
   results.push({width,mode,...metrics,...layout,overflow,onlyReadRequests:true});
  }
 }
 assert.deepEqual(errors,[]);await writeFile(resolve(output,recoveryOnly?'recovery-report.json':'report.json'),JSON.stringify({createdAt:new Date().toISOString(),scope:recoveryOnly?'Actual KqPlacardLobby recovery, no map':'Actual KqPlacardLobby, KqPlacardMap and KqPinnedMission; global HUD excluded; local read-only fixtures',viewportHeight:844,results,errors},null,2));console.log(JSON.stringify({passed:results.length,errors}));
 }
}finally{await browser?.close();await server.close()}
