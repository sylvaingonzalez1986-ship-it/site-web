/** Actual banker UI and validated in-memory bank data. No external requests or writes. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer, transformWithOxc } from 'vite';
import tailwindcss from '@tailwindcss/postcss';
import { Launcher } from 'chrome-launcher';
import puppeteer from 'puppeteer-core';

const before = process.argv.includes('--before');
const serviceOnly = !before && process.argv.includes('--service-only');
const mode = serviceOnly ? 'service' : before ? 'before' : 'after';
const root = process.cwd(), output = resolve(root, serviceOnly ? 'output/clarity-lot27/service' : `output/clarity-lot27/${before ? 'before' : 'after'}`);
const port = Number(process.env.BANK_CLARITY_LOT27_PORT ?? 3597), origin = `http://127.0.0.1:${port}`;
const entry = `
import React from 'react';import {createRoot} from 'react-dom/client';import '/src/app/globals.css';
import {KqBankLoans} from '/src/components/placard/KqBankLoans';
import {KqTreasuryBank} from '/src/components/placard/KqTreasuryBank';
import {KqStaffRecoveryProvider as ServiceOwner} from '/src/components/placard/KqStaffRecoveryContext';
import {KqTutorialApiProvider,createKqTutorialApi} from '/src/components/placard/KqTutorialApiContext';
import {getKqBankTerms,isKqBankSnapshot,parseKqBankCommand,KQ_BANK_INSTALLMENT_MS,KQ_BANK_TERM_DAYS} from '/src/lib/kanab-quest-bank';
import retro from '/src/components/contest/ArenaRetro.module.css';
const scenario=new URLSearchParams(location.search).get('scenario')||'offer';
const quoteId='11111111-1111-4111-8111-111111111111',loanId='22222222-2222-4222-8222-222222222222';
const now='2026-10-30T12:00:00.000Z';
const loan=(acceptedAt='2026-10-26T10:00:00.000Z')=>{const terms=getKqBankTerms(100000,700),schedule=terms.installments.map((amountCents,index)=>({at:new Date(Date.parse(acceptedAt)+(index+1)*KQ_BANK_INSTALLMENT_MS).toISOString(),amountCents,paidCents:0}));schedule[0].paidCents=5000;return{id:loanId,principalCents:100000,interestCents:terms.interestCents,totalCents:terms.totalCents,paidCents:5000,remainingCents:terms.totalCents-5000,rateBps:700,acceptedAt,dueAt:schedule.at(-1).at,paidAt:null,overdueCents:0,schedule};};
let snapshot={version:1,serverNow:now,cashCents:200000,reputation:750,eligibleAt:'2026-10-20T12:00:00.000Z',market:{id:quoteId,scenario:'inflation',rateBps:950,changeBps:75,startsAt:'2026-10-30T00:00:00.000Z',expiresAt:'2026-10-31T00:00:00.000Z'},offer:{quoteId,minCents:10000,maxCents:3750000,rateBps:900,termDays:KQ_BANK_TERM_DAYS,expiresAt:'2026-10-31T00:00:00.000Z'},blockedReason:null,loan:null,history:[],autoPaidCents:0,replayed:false};
const fast=scenario==='fast', mixed=scenario==='mixed';
const clockCutoverAt=fast?now:mixed?'2026-11-05T12:00:00.000Z':undefined;
if(fast) snapshot.offer.termDays/=3;
if(mixed) snapshot.offer.clockCutoverAt=clockCutoverAt;
const deadline=n=>new Date(Date.parse(now)+(fast?40*n:mixed&&n>=2?96+40*n:120*n)*3600000).toISOString();
if(['active','overdue','poor','repay-failure','repay-lost-response'].includes(scenario)){snapshot.loan=loan();snapshot.offer=null;snapshot.blockedReason='active';}
if(scenario==='overdue'){snapshot.loan=loan('2026-10-20T10:00:00.000Z');snapshot.loan.schedule[0].paidCents=snapshot.loan.schedule[0].amountCents;snapshot.loan.schedule[1].paidCents=5000;snapshot.loan.paidCents=snapshot.loan.schedule[0].paidCents+5000;snapshot.loan.remainingCents=snapshot.loan.totalCents-snapshot.loan.paidCents;snapshot.loan.overdueCents=snapshot.loan.schedule[1].amountCents-5000;snapshot.blockedReason='arrears';}
if(scenario==='poor')snapshot.cashCents=50000;
if(scenario==='repay-lost-response')snapshot.cashCents=102000;
if(scenario==='reputation'){snapshot.reputation=120;snapshot.offer=null;snapshot.blockedReason='reputation';}
if(['experience','no-culture'].includes(scenario)){snapshot.offer=null;snapshot.blockedReason='experience';snapshot.eligibleAt=scenario==='no-culture'?null:'2026-10-31T12:00:00.000Z';}
if(!isKqBankSnapshot(snapshot))throw new Error('Invalid lot27 bank fixture '+scenario);
if(scenario==='invalid')delete snapshot.cashCents;
window.__initial=structuredClone(snapshot);window.__snapshot=snapshot;window.__calls=[];window.__events=[];window.__hold=false;window.__release=false;
const receipts=new Map();
const request=async(input,init={})=>{const path=new URL(String(input),location.origin).pathname,method=init.method??'GET',body=init.body?JSON.parse(init.body):null;window.__calls.push({path,method,body});if(path!=='/api/arena/placard/bank')throw new Error('Unexpected local request '+path);
 if(method==='GET'){if(scenario==='stale'&&!snapshot.loan&&snapshot.offer&&window.__calls.some(call=>call.method==='POST')){snapshot={...snapshot,market:{...snapshot.market,id:'33333333-3333-4333-8333-333333333333',rateBps:850},offer:{...snapshot.offer,quoteId:'33333333-3333-4333-8333-333333333333',rateBps:800}};window.__snapshot=snapshot;}return Response.json(snapshot);}
 if(method!=='POST'||!parseKqBankCommand(body))throw new Error('Invalid original bank command');
 while(window.__hold&&!window.__release)await new Promise(resolve=>setTimeout(resolve,20));
 if(scenario==='stale'&&window.__calls.filter(call=>call.method==='POST').length===1)return Response.json({error:'Cette offre a expiré. Actualise ton dossier avant de signer.'},{status:409});
 if(scenario==='repay-failure')return Response.json({error:'Le remboursement est momentanément indisponible. Réessaie.'},{status:503});
 if(receipts.has(body.requestKey))return Response.json({...receipts.get(body.requestKey),replayed:true});
 if(body.action==='borrow'){const terms=getKqBankTerms(body.amountCents,body.expectedRateBps),acceptedAt=now;snapshot={...snapshot,cashCents:snapshot.cashCents+body.amountCents,offer:null,blockedReason:'active',loan:{id:loanId,principalCents:body.amountCents,interestCents:terms.interestCents,totalCents:terms.totalCents,paidCents:0,remainingCents:terms.totalCents,rateBps:body.expectedRateBps,acceptedAt,clockCutoverAt,dueAt:deadline(7),paidAt:null,overdueCents:0,schedule:terms.installments.map((amountCents,index)=>({at:deadline(index+1),amountCents,paidCents:0}))}};}
 else{const previous=snapshot.loan;if(!previous||previous.id!==body.loanId||body.amountCents!==previous.remainingCents)throw new Error('Wrong repayment');snapshot={...snapshot,cashCents:snapshot.cashCents-body.amountCents,blockedReason:null,offer:window.__initial.offer??{quoteId,minCents:10000,maxCents:3750000,rateBps:900,termDays:KQ_BANK_TERM_DAYS,expiresAt:'2026-10-31T00:00:00.000Z'},loan:null,history:[{...previous,paidCents:previous.totalCents,remainingCents:0,overdueCents:0,paidAt:now,schedule:previous.schedule.map(item=>({...item,paidCents:item.amountCents}))}]};}
 if(!isKqBankSnapshot(snapshot))throw new Error('Invalid local result');window.__snapshot=snapshot;receipts.set(body.requestKey,structuredClone(snapshot));
 if(['lost-response','repay-lost-response'].includes(scenario)&&window.__calls.filter(call=>call.method==='POST').length===1)return Response.json({error:'Confirmation interrompue. Réessaie la même opération.'},{status:503});return Response.json(snapshot);
};
const api=createKqTutorialApi(request),notify=api.notify;api.isTutorial=false;api.notify=(name,detail)=>{window.__events.push(name);notify(name,detail)};
window.__notify=name=>api.notify(name);
createRoot(document.getElementById('root')).render(<div className={retro.surface}><KqTutorialApiProvider api={api}>{new URLSearchParams(location.search).has('shell')?<ServiceOwner ownerId="bank-service-fixture"><KqTreasuryBank desk="loans"/></ServiceOwner>:<KqBankLoans/>}</KqTutorialApiProvider></div>);
`;
const modules={entry,
 'next/image':`import React from 'react';export default function Image({src,fill,priority,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return <img {...props} src={typeof src==='string'?src:src.src} style={{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}}/>;}`,
 'next/link':`import React from 'react';export const useLinkStatus=()=>({pending:false});export default function Link({prefetch,scroll,replace,...props}){return <a {...props}/>;}`,
 'next/navigation':`export const useRouter=()=>({push:()=>{},refresh:()=>{},replace:()=>{}});export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);`,
};
const fonts=`@font-face{font-family:Display;src:url('/src/app/fonts/BarlowCondensed-Latin-Black.woff2');font-weight:900}@font-face{font-family:Body;src:url('/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2');font-weight:300 700}:root{--font-display:Display;--font-body:Body;--font-sans:Body}body{margin:0;background:#fff1d6}#root{max-width:1200px;margin:auto;padding:12px;box-sizing:border-box}`;
const server=await createServer({root,configFile:false,envDir:false,cacheDir:resolve(output,'vite-cache'),publicDir:resolve(root,'public'),optimizeDeps:{include:['react','react-dom','react-dom/client','lucide-react']},resolve:{alias:{'@':resolve(root,'src')},dedupe:['react','react-dom']},css:{postcss:{plugins:[tailwindcss({base:root})]}},plugins:[{name:'bank-lot27',enforce:'pre',resolveId(id){if(id in modules)return '\0'+id},async load(id){if(id.startsWith('\0')&&modules[id.slice(1)])return(await transformWithOxc(modules[id.slice(1)],id+'.tsx',{lang:'tsx',jsx:{runtime:'automatic'}})).code},configureServer(vite){vite.middlewares.use((req,res,next)=>{if(req.url?.split('?')[0]!=='/')return next();res.setHeader('Content-Type','text/html; charset=utf-8');res.end(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Banque · recette locale</title><style>${fonts}</style><div id="root"></div><script type="module" src="/@id/__x00__entry"></script></html>`);})}}],server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null}});
const results=[],errors=[],external=[],consoleErrors=[];
const report={passed:false,mode,results,errors,external,consoleErrors,backend:'Actual bank UI; valid local snapshots and original command validator; no live writes.'};
let browser,page;
try{
 await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],userDataDir:resolve(output,'chrome-profile-'+process.pid),headless:true,args:['--no-sandbox','--disable-gpu']});page=await browser.newPage();page.setDefaultTimeout(20000);page.setDefaultNavigationTimeout(90000);
 page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')consoleErrors.push(message.text())});await page.setRequestInterception(true);page.on('request',request=>{const url=new URL(request.url());if(url.origin===origin&&url.pathname==='/favicon.ico')void request.respond({status:204});else if(['data:','blob:'].includes(url.protocol)||url.origin===origin&&!url.pathname.startsWith('/api/'))void request.continue();else{external.push(request.url());void request.abort();}});await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
 const frames=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 async function open(scenario='offer',shell=false){await page.goto(origin+'/?scenario='+scenario+(shell?'&shell=1':''),{waitUntil:'networkidle0'});await page.waitForSelector('#bank-loans-title');await page.waitForFunction(()=>window.__calls?.some(call=>call.method==='GET'));await page.evaluate(()=>document.fonts.ready);await frames();}
 async function shot(name,fullPage=false){await page.evaluate(()=>Promise.allSettled([...document.images].map(image=>image.decode())));await page.screenshot({path:resolve(output,name+'.png'),fullPage});}
 async function clickButton(label){const index=await page.evaluate(label=>[...document.querySelectorAll('button')].findIndex(button=>button.textContent.includes(label)),label);assert.ok(index>=0,'Button found: '+label);const button=(await page.$$('button'))[index];await button.evaluate(element=>element.scrollIntoView({block:'center',behavior:'instant'}));await button.focus();await page.keyboard.press('Enter');await frames();}
 async function metrics(){return page.evaluate(()=>{const position=element=>element?Math.round(element.getBoundingClientRect().top+scrollY):null;const buttons=[...document.querySelectorAll('button')],loan=document.querySelector('[data-bank-active-loan]')||document.querySelector('[class*="_loan_"]'),market=document.querySelector('[data-bank-market]')||document.querySelector('[class*="_market_"]');return{overflow:document.documentElement.scrollWidth>innerWidth+1,height:document.documentElement.scrollHeight,ctaTop:position(buttons.find(button=>/Examiner le contrat|Solder le prêt/.test(button.textContent))),loanTop:position(loan),marketTop:position(market),posts:window.__calls.filter(call=>call.method==='POST').length};});}
 async function noOverflow(){const current=await metrics();assert.equal(current.overflow,false,'No horizontal page overflow');return current;}
 if(before){
  for(const [width,height] of [[320,844],[390,844],[1440,900]]){await page.setViewport({width,height,isMobile:width<700,hasTouch:width<700});for(const scenario of ['offer','active','overdue']){await open(scenario);const measurement=await metrics();assert.equal(measurement.overflow,false);assert.equal(measurement.posts,0);await shot(scenario+'-'+width);await shot(scenario+'-'+width+'-full',true);results.push({scenario,width,...measurement});}}
  await page.setViewport({width:320,height:422,isMobile:true,hasTouch:true});for(const scenario of ['offer','active']){await open(scenario);await clickButton(scenario==='offer'?'Examiner le contrat':'Solder le prêt');await page.waitForSelector('dialog[open]');const measurement=await page.$eval('dialog[open]',element=>{const rect=element.getBoundingClientRect(),buttons=[...element.querySelectorAll('button')];return{dialogTop:rect.top,dialogBottom:rect.bottom,scrollHeight:element.scrollHeight,clientHeight:element.clientHeight,buttons:buttons.map(button=>({text:button.textContent,top:button.getBoundingClientRect().top,bottom:button.getBoundingClientRect().bottom})),focused:document.activeElement?.textContent};});await shot(scenario+'-confirmation-320x422');results.push({scenario:scenario+' confirmation',width:320,height:422,...measurement});}
 }else if(process.argv.includes('--cadence')){
  for(const [width,height,scenario,expected] of [[320,640,'offer','5 jours réels'],[390,844,'fast','40 h réelles'],[844,390,'fast','40 h réelles'],[1440,900,'mixed','Intervalles variables']]){
   await page.setViewport({width,height,isMobile:width<900,hasTouch:width<900});
   await open(scenario,true);await noOverflow();
   const quote=await page.$eval('#bank-installment-repayment',node=>node.textContent);
   assert(quote.includes(expected),quote);
   await clickButton('Examiner le contrat');await page.waitForSelector('dialog[open]');
   const modal=await page.$eval('dialog[open]',node=>({copy:node.textContent,overflow:node.scrollWidth>node.clientWidth+1}));
   await shot('cadence-'+scenario+'-'+width);
   assert(modal.copy.includes(expected.toLocaleLowerCase("fr")),modal.copy);assert(!modal.overflow);
   const times=await page.$$eval('dialog[open] time',nodes=>nodes.map(node=>node.dateTime));
   assert.equal(times.length,7);
   assert.equal(await page.evaluate(()=>window.__calls.filter(c=>c.method==='POST').length),0);
   if(width===390)await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true});
   await page.evaluate(()=>{const b=document.querySelector('[data-bank-confirm]');b.click();b.click()});
   await page.waitForSelector('[data-bank-active-loan]');
   assert.deepEqual(await page.$$eval('[data-bank-schedule-details] time',nodes=>nodes.map(node=>node.dateTime)),times);
   assert.equal(await page.evaluate(()=>window.__calls.filter(c=>c.method==='POST').length),1);
   const receipt=await page.evaluate(()=>window.__snapshot.loan);
   assert.deepEqual([receipt.principalCents,receipt.interestCents,receipt.totalCents],[100000,9000,109000]);
   await noOverflow();results.push({width,height,scenario,expected,times,oneSignature:true});
  }
 }else if(!serviceOnly){
  const clean=value=>value.replace(/[\u00a0\u202f]/g,' ');
  const text=async selector=>clean(await page.$eval(selector,element=>element.innerText));
  const posts=()=>page.evaluate(()=>window.__calls.filter(call=>call.method==='POST'));
  async function enter(selector){await page.$eval(selector,element=>element.scrollIntoView({block:'center',behavior:'instant'}));await page.focus(selector);await page.keyboard.press('Enter');await frames();}
  async function closed(selector){assert.equal(await page.$eval(selector,element=>element.open),false,selector+' is initially folded');}
  async function confirmation(action){await enter(action==='borrow'?'[data-bank-review]':'[data-bank-repay]');await page.waitForSelector('[data-bank-confirmation][open]');assert.equal((await posts()).length,0,'Reviewing never sends a bank mutation');await frames();}
  async function confirmationControls(){const geometry=await page.$eval('[data-bank-confirmation]',dialog=>({dialog:{top:dialog.getBoundingClientRect().top,bottom:dialog.getBoundingClientRect().bottom,width:dialog.getBoundingClientRect().width},buttons:[...dialog.querySelectorAll('[data-bank-confirm],[data-bank-cancel]')].map(button=>{const rect=button.getBoundingClientRect();return{text:button.textContent,top:rect.top,bottom:rect.bottom,height:rect.height,hit:button.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2))};})}));assert.ok(geometry.dialog.top>=0&&geometry.dialog.bottom<=page.viewport().height+1);for(const button of geometry.buttons){assert.ok(button.top>=0&&button.bottom<=page.viewport().height+1,'Both confirmation actions stay visible');assert.ok(button.height>=44,'Touch action target is at least 44px');assert.equal(button.hit,true,'Actions receive taps');}return geometry;}
  async function cancel(opener){await enter('[data-bank-cancel]');await page.waitForFunction(()=>!document.querySelector('[data-bank-confirmation]'));await frames();await page.waitForFunction(selector=>document.querySelector(selector)===document.activeElement,{},opener);assert.equal((await posts()).length,0);}
  for(const [width,height] of [[320,844],[390,844],[1440,900],[320,422]]){
   await page.setViewport({width,height,isMobile:width<700,hasTouch:width<700});await open();await closed('[data-bank-market]');assert.equal(await page.$eval('[data-bank-credit-details]',element=>element.checkVisibility()),false);await closed('[data-bank-schedule-details]');assert.match(await text('[data-bank-offer]'),/1 090,00/);const offerMeasurement=await noOverflow();assert.equal(offerMeasurement.posts,0);await shot('offer-'+width+'x'+height);await shot('offer-'+width+'x'+height+'-full',true);results.push({scenario:'offer cost before optional analysis',width,height,...offerMeasurement});
   await confirmation('borrow');await closed('[data-bank-contract-schedule]');assert.match(await text('[data-bank-contract-capital]'),/1 000,00/);assert.match(await text('[data-bank-contract-interest]'),/90,00/);assert.match(await text('[data-bank-contract-total]'),/1 090,00/);const borrowControls=await confirmationControls();await shot('offer-confirmation-'+width+'x'+height);await page.focus('[data-bank-confirm]');await page.keyboard.press('Tab');assert.equal(await page.$eval('[data-bank-confirmation]',dialog=>dialog.contains(document.activeElement)),true,'Tab remains inside modal');await cancel('[data-bank-review]');results.push({scenario:'borrow review and cancel preserves balances and focus',width,height,...borrowControls});
   await open('active');await closed('[data-bank-market]');await closed('[data-bank-schedule-details]');assert.match(await text('[data-bank-next-installment]'),/102,85/);const active=await noOverflow();assert.ok(active.loanTop<active.marketTop,'Current loan precedes market');assert.match(await text('[data-bank-active-loan]'),/1 020,00/);await shot('active-'+width+'x'+height);await confirmation('repay');assert.match(await text('[data-bank-repayment-cash]'),/2 000,00/);assert.match(await text('[data-bank-repayment-after]'),/980,00/);const repayControls=await confirmationControls();await shot('active-confirmation-'+width+'x'+height);await cancel('[data-bank-repay]');results.push({scenario:'active loan partial upcoming payment and repay review',width,height,...active,...repayControls});
   await open('overdue');const overdue=await noOverflow();assert.ok(overdue.loanTop<overdue.marketTop);assert.match(await text('[data-bank-overdue]'),/102,86/);assert.match(await text('[data-bank-next-installment]'),/102,86/);assert.match(await text('[data-bank-next-installment]'),/Échéance à régulariser/);await shot('overdue-'+width+'x'+height);results.push({scenario:'partly paid overdue installment explicitly needs regularization',width,height,...overdue});
  }
  await page.setViewport({width:320,height:844,isMobile:true,hasTouch:true});
  for(const scenario of ['poor','reputation','experience','no-culture','invalid']){
   await open(scenario);await noOverflow();assert.equal((await posts()).length,0);
   if(scenario==='poor'){assert.equal(await page.$eval('[data-bank-repay]',button=>button.disabled),true);assert.match(await text('[data-bank-active-loan]'),/520,00/);}
   else if(scenario==='invalid'){assert.equal(await page.$('[data-bank-offer]'),null);assert.equal(await page.$('[data-bank-active-loan]'),null);assert.match(await text('[role="alert"]'),/dossier/);}
   else{assert.ok((await text('[data-bank-blocked-reason]')).length>15);assert.equal(await page.$('[data-bank-review]'),null);}
   await shot(scenario+'-320');results.push({scenario:'blocked '+scenario,width:320,noMutation:true,noOverflow:true});
  }
  await open();for(const amount of ['abc','50','1.234']){await page.$eval('#bank-loan-amount',(element,value)=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;setter.call(element,value);element.dispatchEvent(new Event('input',{bubbles:true}));},amount);await frames();assert.equal(await page.$eval('[data-bank-review]',button=>button.disabled),true);assert.match(await text('[data-bank-offer]'),/Saisis un montant entre/);}
  await page.$eval('#bank-loan-amount',element=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;setter.call(element,'1 234,56');element.dispatchEvent(new Event('input',{bubbles:true}));});await frames();assert.equal(await page.$eval('[data-bank-review]',button=>button.disabled),false);await confirmation('borrow');assert.match(await text('[data-bank-contract-total]'),/1 345,68/);await cancel('[data-bank-review]');results.push({scenario:'exact euro input and invalid amounts',noMutation:true});
  await open();await enter('[data-bank-market] > summary');await enter('[data-bank-schedule-details] > summary');await enter('[data-bank-schedule] button:nth-of-type(1)');assert.equal((await posts()).length,0);await noOverflow();await shot('optional-charts-320');results.push({scenario:'optional charts keyboard consultation',noMutation:true});
  await open();await confirmation('borrow');await page.evaluate(()=>{window.__hold=true;const button=document.querySelector('[data-bank-confirm]');button.click();button.click();});await page.waitForFunction(()=>window.__calls.some(call=>call.method==='POST'));assert.equal((await posts()).length,1);assert.equal(await page.$eval('[data-bank-confirm]',button=>button.disabled),true);await page.evaluate(()=>window.__release=true);await page.waitForFunction(()=>!document.querySelector('[data-bank-confirmation]'));const borrow=await posts();assert.equal(borrow.length,1);assert.equal(borrow[0].body.action,'borrow');assert.equal(borrow[0].body.quoteId,'11111111-1111-4111-8111-111111111111');assert.equal(borrow[0].body.amountCents,100000);assert.equal(borrow[0].body.expectedRateBps,900);assert.match(borrow[0].body.requestKey,/^[a-f\d-]{36}$/i);assert.equal(await page.evaluate(()=>window.__snapshot.cashCents),300000);results.push({scenario:'borrow original command and double confirmation guard',oneMutation:true});
  await page.setViewport({width:320,height:422,isMobile:true,hasTouch:true});await open('active');await confirmation('repay');const touchPoint=await page.$eval('[data-bank-confirm]',button=>{const rect=button.getBoundingClientRect();return{x:rect.x+rect.width/2,y:rect.y+rect.height/2}});await page.touchscreen.tap(touchPoint.x,touchPoint.y);await page.waitForFunction(()=>!document.querySelector('[data-bank-confirmation]'));const repayment=await posts();assert.equal(repayment.length,1);assert.equal(repayment[0].body.action,'repay');assert.equal(repayment[0].body.loanId,'22222222-2222-4222-8222-222222222222');assert.equal(repayment[0].body.amountCents,102000);assert.equal(await page.evaluate(()=>window.__snapshot.cashCents),98000);results.push({scenario:'touch repays authoritative remaining amount in short viewport',oneMutation:true});
  await page.setViewport({width:320,height:422,isMobile:true,hasTouch:true});await open('stale');await confirmation('borrow');await enter('[data-bank-confirm]');await page.waitForSelector('[data-bank-confirmation-error]');assert.match(await text('[data-bank-confirmation-error]'),/expiré/);await confirmationControls();await shot('expired-offer-320x422');await enter('[data-bank-cancel]');await page.waitForFunction(()=>!document.querySelector('[data-bank-confirmation]'));await page.waitForFunction(()=>window.__snapshot.offer?.rateBps===800);await enter('[data-bank-review]');await page.waitForSelector('[data-bank-confirmation]');assert.match(await text('[data-bank-contract-interest]'),/80,00/);await enter('[data-bank-confirm]');await page.waitForFunction(()=>!document.querySelector('[data-bank-confirmation]'));const stale=await posts();assert.equal(stale.length,2);assert.notEqual(stale[0].body.requestKey,stale[1].body.requestKey);assert.equal(stale[1].body.expectedRateBps,800);assert.equal(stale[1].body.quoteId,'33333333-3333-4333-8333-333333333333');results.push({scenario:'expired offer reviewed with fresh quote after refresh',originalRejected:true});
  await open('lost-response');await confirmation('borrow');await enter('[data-bank-confirm]');await page.waitForSelector('[data-bank-confirmation-error]');await confirmationControls();await enter('[data-bank-confirm]');await page.waitForFunction(()=>!document.querySelector('[data-bank-confirmation]'));const retries=await posts();assert.equal(retries.length,2);assert.deepEqual(retries[0].body,retries[1].body);assert.equal(await page.evaluate(()=>window.__snapshot.cashCents),300000);results.push({scenario:'lost confirmation retries same idempotency key',twoRequestsOneCredit:true});
  await open('repay-lost-response');await confirmation('repay');await enter('[data-bank-confirm]');await page.waitForSelector('[data-bank-confirmation-error]');assert.equal(await page.evaluate(()=>window.__snapshot.cashCents),0);await page.evaluate(()=>window.__notify('kq:equipment-updated'));await page.waitForFunction(()=>document.querySelector('[data-bank-repayment-cash]')?.textContent.startsWith('0,00'));assert.equal(await page.$eval('[data-bank-confirm]',button=>button.disabled),false,'A known request can be verified after its debit leaves insufficient cash');assert.match(await text('[data-bank-confirm]'),/Vérifier/);await confirmationControls();await shot('repay-lost-response-zero-cash-320x422');await enter('[data-bank-confirm]');await page.waitForFunction(()=>!document.querySelector('[data-bank-confirmation]'));const repayRetry=await posts();assert.equal(repayRetry.length,2);assert.deepEqual(repayRetry[0].body,repayRetry[1].body);assert.equal(await page.evaluate(()=>window.__snapshot.cashCents),0);assert.equal(await page.evaluate(()=>window.__snapshot.history.length),1);results.push({scenario:'lost repayment verified after refresh shows zero cash',twoRequestsOneDebit:true});
  await open('repay-failure');await confirmation('repay');await enter('[data-bank-confirm]');await page.waitForSelector('[data-bank-confirmation-error]');assert.match(await text('[data-bank-confirmation-error]'),/indisponible/);await confirmationControls();assert.equal(await page.evaluate(()=>window.__snapshot.cashCents),200000);await shot('repay-error-320x422');results.push({scenario:'repayment failure retains cash and visible actions',cashPreserved:true});
 }
 if(!before){
  for(const width of [320,1440]){
   await page.setViewport({width,height:844,isMobile:width<700,hasTouch:width<700});
   await open('poor',true);
   const measurement=await noOverflow();
   assert.equal(measurement.posts,0);
   await page.waitForSelector('#bank-panel-loans[data-treasury-bank][role="region"] [data-bank-repay]',{visible:true});
   assert.equal(await page.$('[aria-label="Guichets de la banque"], [data-finance-recovery] [role="alert"]'),null);
   const material=await page.$eval('[data-bank-repay]',element=>{
    const css=getComputedStyle(element);
    return {background:css.backgroundColor,border:css.borderTopColor,art:css.borderImageSource,disabled:element.disabled};
   });
   assert.equal(material.disabled,true);
   assert.equal(material.background,'rgba(0, 0, 0, 0)','Integrated disabled control keeps transparent native background');
   assert.equal(material.border,'rgba(0, 0, 0, 0)');
   assert.notEqual(material.art,'none');
   await shot('integrated-poor-'+width);
   results.push({scenario:'loan service disabled repayment material',width,noOverflow:true,noMutation:true,...material});
  }
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(consoleErrors,[]);report.passed=true;console.log(JSON.stringify({mode:report.mode,cases:results.length,results}));
}catch(error){report.failure=error.stack;if(page){report.failureState=await page.evaluate(()=>({url:location.href,focus:document.activeElement?.outerHTML,body:document.body.innerText.slice(-5000)})).catch(()=>null);await page.screenshot({path:resolve(output,'failure.png')}).catch(()=>{});}throw error;}finally{await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2));await browser?.close();await server.close();}
