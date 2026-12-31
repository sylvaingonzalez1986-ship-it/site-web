/** Real prospecting component, with the read-only existing staff fixture. */
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const src=readFileSync(new URL('./audit-kq-tour-return.mjs',import.meta.url),'utf8');
if(!src.includes('let browser;'))throw Error('Tour fixture changed');
const pre=src.split('let browser;')[0].replace("'output/tour-return'","'output/commercial-prospecting-visual'")
 .replace("import {PlacardPlayerShell} from '/src/components/placard/PlacardPlayerShell';","import '/src/components/placard/kq-estran.css';import {KqCommerceProspecting} from '/src/components/placard/KqCommerceProspecting';import {KqStaffRecoveryProvider} from '/src/components/placard/KqStaffRecoveryContext';")
 .replace('<PlacardPlayerShell draftOwnerId={owner} connectionKey="fixture-visit"/>','<div data-kq-skin="estran" style={{padding:12,background:"#fff4d8",minHeight:"100dvh"}}><KqStaffRecoveryProvider ownerId={owner}><KqCommerceProspecting initialTourId={q.get("tour")??undefined} onOpenContact={kind==="cities"? id=>window.opened.push(id):undefined}/></KqStaffRecoveryProvider></div>')
 .replace("state.prospecting={rennes:1};",`if(kind==='travel'){
  state.tasks[0].status='running';state.tasks[0].startedAt='2026-12-05T11:30:00Z';state.tasks[0].completesAt='2026-12-05T15:00:00Z';
  state.tasks[0].tour.steps=[{label:'Trajet aller',kind:'outbound',minutes:60,startedAt:'2026-12-05T11:30:00Z',completesAt:'2026-12-05T12:30:00Z'}];
  state.tasks[0].tour.appointments=[{number:1,chance:70},{number:2,chance:70}];
  delete state.tasks[0].result;
 }window.opened=[];state.prospecting=kind==='cities'?{rennes:2,'saint-malo':1}:{rennes:kind==='travel'||kind==='empty'?0:1};`)
 .replace("const staff=projectKqStaffSnapshot", "let staff=projectKqStaffSnapshot")
 .replace("shopPartners:1,activeRuns", "shopPartners:kind==='cities'?3:1,tourBookingVersion:1,activeRuns")
 .replace("let lesson=createKqOperationsLesson",`window.setTourCompleted=()=>{
  const next=structuredClone(staff);next.serverNow='2026-12-05T15:00:00Z';next.revision=1;next.state.tasks[0].status='completed';
  next.state.tasks[0].result={version:1,salesAttempts:2,partnersGained:1,tourVisits:[{number:1,success:true,shopId:'rennes:1'},{number:2,success:false}]};
  next.state.prospecting={rennes:1};staff=next;
 };let lesson=createKqOperationsLesson`);
const code=pre+String.raw`
let browser;const results=[];
try{
 await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu','--enable-unsafe-swiftshader']});
 for(const [width,height] of [[320,680],[390,844],[375,558],[844,390]]){
  const ctx=await browser.createBrowserContext();const page=await ctx.newPage();page.setDefaultTimeout(45000);
  const errors=[],writes=[];page.on('pageerror',e=>errors.push(e.message));await page.setRequestInterception(true);page.on('request',req=>{const url=new URL(req.url());if(url.protocol==='data:'||url.protocol==='blob:')return void req.continue();if(url.origin!==origin)return void req.abort();if(!['GET','HEAD'].includes(req.method())){writes.push(url.pathname);return void req.abort()}if(url.pathname.startsWith('/api/'))return void req.respond({status:200,contentType:'application/json',body:'{}'});void req.continue()});
  await page.setViewport({width,height,hasTouch:true,isMobile:true});
  await page.goto(origin+'/arene/placard?owner=fixture-'+width+'&view=market&section=prospecting&tour=tour-rennes',{waitUntil:'domcontentloaded'});
  const el=await page.waitForSelector('[data-selected-tour="tour-rennes"] [data-tour-visual-receipt]',{visible:true});
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:resolve(output,'entree-'+width+'.png')});
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-tour-visual-receipt] [data-contact-result] img')].every(i=>i.complete&&i.naturalWidth>0));
  const front=await el.$eval('[data-contact-result="success"] img[data-shop-front="rennes:1"]',img=>img.getAttribute('src'));
  assert.equal(front,'/placard/enseignes-v1/rennes-1.webp');
  assert.equal(await el.$('[data-contact-result="miss"] [data-shop-front]'),null);
  const result=await el.evaluate(n=>({success:n.querySelectorAll('[data-contact-result=success]').length,miss:n.querySelectorAll('[data-contact-result=miss]').length,link:n.querySelector('a').getAttribute('href'),target:n.querySelector('a').getBoundingClientRect().height,overflow:n.scrollWidth>n.clientWidth+1}));
  assert.equal(result.success,1);assert.equal(result.miss,1);assert(result.target>=44);assert(!result.overflow);assert.equal(result.link,'/arene/placard?view=market&section=sales&contact=rennes%3A1');
  await page.waitForSelector('[data-tour-marker]',{visible:true});
  assert.equal(await page.$eval('[data-city-contacts]',n=>n.dataset.cityContacts),'1');
  await el.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await page.screenshot({path:resolve(output,'tour-'+width+'.png')});
  await page.goto(origin+'/arene/placard?owner=recent-'+width+'&view=market&section=prospecting',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('[data-selected-tour="tour-rennes"] [data-tour-visual-receipt]',{visible:true});
  const tabs=await page.$$eval('[data-commerce-prospecting] nav button',buttons=>buttons.map(node=>({text:node.textContent,y:node.getBoundingClientRect().top,height:node.getBoundingClientRect().height})));
  assert.equal(tabs[2].text,'Contacts · 1');assert(tabs.every(tab=>tab.y===tabs[0].y&&tab.height>=44));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  if(width===320){await page.focus('[data-commerce-prospecting] nav button:last-child');await page.keyboard.press('Enter');}
  else await page.tap('[data-commerce-prospecting] nav button:last-child');
  await page.waitForSelector('[aria-label="Contacts obtenus"] [data-contact-result=contact]',{visible:true});
  const contact=await page.$eval('[aria-label="Contacts obtenus"]',n=>({count:n.querySelectorAll('[data-contact-result=contact]').length,text:n.innerText,targets:[...n.querySelectorAll('a,button')].map(x=>x.getBoundingClientRect().height)}));
  assert.match(contact.text,/Qualité min\.\s*6,5\/10/);assert.match(contact.text,/Capacité max\.\s*25 g par cycle/);assert.match(contact.text,/Commande du jour à vérifier avec un lot/);
  const lot=await page.$eval('[data-prospecting-contact] a',a=>({url:a.getAttribute('href'),label:a.getAttribute('aria-label'),visible:a.getBoundingClientRect().bottom<=innerHeight}));
  assert.equal(lot.url,result.link);assert.equal(lot.label,'Vérifier mes lots pour Le Comptoir du Trichome à Rennes');assert(lot.visible);
  assert.equal(await page.$eval('[data-prospecting-contact]',node=>node.dataset.prospectingContact),'rennes:1');
  await page.waitForFunction(src=>{
    const img=document.querySelector('[data-prospecting-contact] img[data-shop-front="rennes:1"]');
    return img?.complete&&img.naturalWidth>0&&img.getAttribute('src')===src&&img.alt===''&&getComputedStyle(img).objectFit==='contain';
  },{},front);
  contact.front=front;
  assert.equal(contact.count,1);assert(contact.targets.every(size=>size>=44));assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(await page.evaluate(()=>window.requests.filter(r=>r.method!=='GET')),[]);
  await page.screenshot({path:resolve(output,'contacts-'+width+'.png')});
  await page.evaluate(()=>[...document.querySelectorAll('[data-commerce-prospecting] nav button')].find(x=>x.textContent.includes('Préparer')).click());
  await page.waitForSelector('[data-prospecting-map-pin="rennes"] [data-map-contact-count="1"]',{visible:true});
  await page.screenshot({path:resolve(output,'network-'+width+'.png')});
  await page.goto(origin+'/arene/placard?fixture=travel&owner=travel-'+width+'&view=market&section=prospecting&tour=tour-rennes',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('[data-tour-phase="outbound"] [data-tour-marker]',{visible:true});
  assert.equal(await page.$$eval('[data-tour-visual-receipt] [data-visit-status="pending"]',n=>n.length),2);
  assert.equal(await page.$('[data-tour-visual-receipt] [data-shop-front]'),null);
  assert.equal(await page.$('[data-city-contacts]'),null);
  await page.$eval('[data-kq-tour-tracker]',n=>n.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForFunction(()=>document.querySelector('[data-tour-marker]').closest('[data-moving]').dataset.motionState==='running');
  assert.notEqual(await page.$eval('[data-tour-marker]',n=>getComputedStyle(n).animationName),'none');
  await page.screenshot({path:resolve(output,'travel-'+width+'.png')});
  await page.$eval('[data-tour-visual-receipt]',n=>n.scrollIntoView({block:'center',behavior:'instant'}));
  if(width===390)await page.screenshot({path:resolve(output,'receipt-frame-00.png')});
  await page.evaluate(()=>window.setTourCompleted());
  await page.evaluate(()=>[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Actualiser').click());
  await page.waitForSelector('[data-tour-visual-receipt] [data-visit-status="success"][data-fresh="true"]',{visible:true});
  await page.waitForSelector('[data-city-contacts="1"]');
  assert.equal(await page.$eval('[data-tour-visual-receipt] [data-visit-status="success"] img',img=>img.getAttribute('src')),front);
  if(width===390){for(let i=1;i<=12;i++){await page.screenshot({path:resolve(output,'receipt-frame-'+String(i).padStart(2,'0')+'.png')});await new Promise(r=>setTimeout(r,45));}}
  await page.screenshot({path:resolve(output,'arrival-'+width+'.png')});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  assert.equal(await page.$eval('[data-tour-marker]',n=>getComputedStyle(n).display),'grid');
  await page.goto(origin+'/arene/placard?fixture=empty&owner=empty-'+width+'&view=market&section=prospecting',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('[aria-label="Nouvelle tournée"]',{visible:true});
  assert.equal(await page.$('[data-tour-visual-receipt]'),null);
  const nav='[aria-label="Organiser la prospection"]';
  await page.tap(nav+' button:last-child');
  await page.waitForSelector('[aria-label="Contacts obtenus"]');
  assert.equal(await page.$$eval('[aria-label="Contacts obtenus"] button',buttons=>buttons.length),0);
  await page.tap(nav+' button:first-child');
  await page.waitForSelector('[aria-label="Nouvelle tournée"] select',{visible:true});
  await page.goto(origin+'/arene/placard?fixture=cities&owner=cities-'+width+'&view=market&section=prospecting',{waitUntil:'domcontentloaded'});
  await page.waitForSelector(nav+' button:last-child',{visible:true});
  await page.tap(nav+' button:last-child');
  const search='[aria-label="Contacts obtenus"] input[type="search"]';
  await page.waitForSelector(search,{visible:true});
  const actions=await page.$$eval('[data-prospecting-contact] button',buttons=>buttons.map(b=>b.getAttribute('aria-label')));
  assert.equal(actions.length,3);assert.equal(new Set(actions).size,3);
  assert.equal(await page.$$eval('[data-prospecting-contact]',rows=>rows.every(row=>{
    const box=row.getBoundingClientRect(),action=row.querySelector('button').getBoundingClientRect();
    return action.height>=44&&action.width>=box.width-1&&row.scrollWidth<=row.clientWidth+1;
  })),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await page.screenshot({path:resolve(output,'cities-'+width+'.png')});
  await page.type(search,'rennes halle');
  assert.equal(await page.$$eval('[data-prospecting-contact]',rows=>rows.length),1);
  assert.ok(await page.$('[data-prospecting-contact="rennes:2"]'));
  await page.type(search,'xyz');
  assert.equal(await page.$$eval('[data-prospecting-contact]',rows=>rows.length),0);
  await page.tap('[aria-label="Contacts obtenus"] > button');
  assert.equal(await page.$eval(search,input=>input===document.activeElement&&input.value===''),true);
  await page.type(search,width===320?'saint malo':'st malo');
  await page.screenshot({path:resolve(output,'recherche-'+width+'.png')});
  const selected='[data-prospecting-contact="saint-malo:1"] button';
  await page.waitForSelector(selected,{visible:true});
  assert.equal(await page.$$eval('[data-prospecting-contact]',rows=>rows.length),1);
  if(width===320){await page.focus(selected);await page.keyboard.press('Enter');}else await page.tap('[data-prospecting-contact="saint-malo:1"] img');
  assert.deepEqual(await page.evaluate(()=>window.opened),['saint-malo:1']);
  await page.tap(nav+' button:nth-child(2)');
  await page.waitForSelector('[data-selected-tour="tour-rennes"]');
  await page.tap(nav+' button:last-child');
  await page.waitForSelector('[data-prospecting-contact="rennes:1"]');
  assert.equal(await page.$eval(search,input=>input.value),'');
  assert.deepEqual(await page.evaluate(()=>window.requests.filter(r=>r.method!=='GET')),[]);
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
results.push({width,height,result,contact,lot,travel:true,recentWithoutId:true,emptyPreparation:true,reducedMarker:true,receiptRefresh:true,bookingBadge:true,filteredContact:true});console.log(JSON.stringify(results.at(-1)));await ctx.close();
 }
 await writeFile(resolve(output,'report.json'),JSON.stringify({results,ok:true},null,2));
}finally{await browser?.close();server.httpServer?.closeAllConnections();await server.close()}
`;
const run=spawnSync(process.execPath,['--input-type=module'],{input:code,stdio:['pipe','inherit','inherit'],env:{...process.env,KQ_TOUR_RETURN_PORT:'3578'}});
if(run.error)throw run.error;process.exitCode=run.status??1;
