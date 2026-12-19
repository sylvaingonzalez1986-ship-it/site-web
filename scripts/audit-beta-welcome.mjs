// Reuse the isolated component harness; no Supabase credentials or real API.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
let source=(await readFile('scripts/audit-bank-clarity-lot27.mjs','utf8')).replaceAll('\r\n','\n');
source=source.replace('`output/clarity-lot27/${before ? \'before\' : \'after\'}`',"'output/beta-welcome'").replace('?? 3597','?? 3599')
  .replace("'--disable-gpu'", "'--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'")
  .replace("'chrome-profile-'+process.pid", "'chrome-profile-'+Date.now()");
const entry=`
import React from 'react';import {createRoot} from 'react-dom/client';import '/src/app/globals.css';
import {KqBetaWelcome} from '/src/components/placard/KqBetaWelcome';
import retro from '/src/components/contest/ArenaRetro.module.css';
import {ChanvrierSavingsPanel} from '/src/components/contest/ChanvrierSavingsPanel';
import {KqTutorialApiProvider,createKqTutorialApi} from '/src/components/placard/KqTutorialApiContext';
import BuildingRoom from '/src/components/placard/world/BuildingRoom';
const params=new URLSearchParams(location.search);
window.commands=[];
const api=createKqTutorialApi(async (path,options)=>{
 window.commands.push(options?.method??'GET');
 if(path!='/api/arena/chanvrier/savings'||options?.method==='POST')throw Error('Appel non attendu');
 return Response.json({cashCents:1000000,balanceCents:0,interestCreditedCents:0,ratePercent:5,periodHours:24,maxBalanceCents:2000000000,nextInterestAt:null,replayed:false});
});
function App(){const [enabled,setEnabled]=React.useState(!params.has('wait'));window.enableBeta=()=>setEnabled(true);return <main className={retro.surface}><button id="game">Mon quartier</button><KqBetaWelcome ownerId={params.get('owner')||'player'} connectionKey={params.get('connection')||'session-a'} notice={params.has("reset")?"reset":"welcome"} enabled={enabled}/></main>;}
createRoot(document.getElementById('root')).render(params.has("bank")?<BuildingRoom id="bank" onNavigate={()=>{}}/>:params.has("savings")?<KqTutorialApiProvider api={api}><ChanvrierSavingsPanel embedded/></KqTutorialApiProvider>:<App/>);
`;
const entryStart=source.indexOf('const entry = `'),entryEnd=source.indexOf('const modules=',entryStart);
assert(entryStart>0&&entryEnd>entryStart);source=source.slice(0,entryStart)+'const entry = '+JSON.stringify(entry)+';\n'+source.slice(entryEnd);
const start=source.indexOf(' const frames='),end=source.indexOf(' assert.deepEqual(errors,[])',start);
assert(start>0&&end>start);
source=source.slice(0,start)+`
 const restart="dialog[data-beta-reset-notice][open]";
 for (const width of [320,844]) {
  await page.setViewport({width,height:width===320?568:390});
  await page.goto(origin+'/?reset&owner=old-'+width+'&connection=beta-reset-20261218',{waitUntil:'networkidle0'});
  await page.waitForSelector(restart);
  const text=await page.$eval(restart,dialog=>dialog.innerText);
  for (const pattern of [/10 000/,/18 décembre 2026/,/Carnet de dégustation/,/tes cartes/,/épargne/])assert.match(text,pattern);
  assert.doesNotMatch(text,/11 décembre/);
  assert.equal(await page.$eval(restart,d=>d.scrollWidth>d.clientWidth+1),false);
  await page.screenshot({path:resolve(output,'reset-'+width+'.png')});
  assert.ok(await page.$eval(restart+' footer button',el=>el.getBoundingClientRect().bottom<=innerHeight+1));
  await page.click(restart+' summary');
  assert.match(await page.$eval(restart,el=>el.innerText),/capital de départ/);
  if(width===320)await page.keyboard.press('Escape');
  else await page.click(restart+' footer button');
  await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
  await page.reload({waitUntil:'networkidle0'});
  assert.equal(await page.$(restart),null);
  await page.goto(origin+'/?reset&owner=old-'+width+'&connection=different',{waitUntil:'networkidle0'});
  await page.waitForSelector(restart);
  assert.doesNotMatch(await page.$eval(restart,d=>d.innerText),/18 décembre 2026|10 000|tes cartes/);
  await page.goto(origin+'/?savings',{waitUntil:'networkidle0'});
  await page.waitForSelector('input');
  await page.type('input','8000');
  const copy=await page.$eval('[data-savings-preview]',el=>el.innerText.replaceAll(String.fromCharCode(8239),' ').replaceAll(String.fromCharCode(160),' '));
  assert.match(copy,/2 000,00/);assert.match(copy,/3 256,79/);
  assert.deepEqual(await page.evaluate(()=>window.commands),['GET']);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await page.screenshot({path:resolve(output,'savings-'+width+'.png'),fullPage:true});
  await page.goto(origin+'/?bank',{waitUntil:'networkidle0'});
  const invoiceLink=await page.waitForSelector('[data-bank-invoices]',{visible:true});
  assert.equal(await invoiceLink.evaluate(el=>el.getAttribute("href")),"/arene/placard?view=staff&section=accounting&fromRoom=bank");
  await invoiceLink.focus();
  assert.ok(await invoiceLink.evaluate(el=>document.activeElement===el));
  await page.screenshot({path:resolve(output,'bank-'+width+'.png'),fullPage:true});
  results.push({width,datedRestart:true,newVersion:true,savingsReadOnly:true,invoiceLink:true});
 }
 const opened='dialog[data-beta-welcome][open]';
 const closed=()=>page.waitForFunction(()=>!document.querySelector('dialog[open]'));
 for(const width of [320,1440]){
  await page.goto(origin);await page.evaluate(()=>localStorage.clear());await page.setViewport({width,height:844});await page.goto(origin+'/?connection=first-'+width,{waitUntil:'networkidle0'});await page.waitForSelector(opened);
  const text=await page.$eval(opened,el=>el.innerText);assert.match(text,/jeu est en bêta/i);assert.match(text,/boîte aux lettres/i);assert.match(text,/après validation/i);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.screenshot({path:resolve(output,'welcome-'+width+'.png')});
  await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>!!document.activeElement?.closest('dialog')),true,'Keyboard stays in dialog');
  await page.keyboard.press('Escape');await closed();await page.reload({waitUntil:'networkidle0'});assert.equal(await page.$(opened),null,'Same connection remains dismissed after reload');
  await page.goto(origin+'/?view=market&connection=first-'+width,{waitUntil:'networkidle0'});assert.equal(await page.$(opened),null,'Navigation does not reopen');
  await page.goto(origin+'/?connection=second-'+width,{waitUntil:'networkidle0'});await page.waitForSelector(opened);
  await page.click('dialog [data-app-dialog-body] button');await closed();results.push({width,keyboard:true,reload:true,navigation:true,newConnection:true,playCloses:true});
 }
 await page.goto(origin+'/?connection=delayed&wait=1',{waitUntil:'networkidle0'});assert.equal(await page.$(opened),null);await page.evaluate(()=>window.enableBeta());await page.waitForSelector(opened);await page.click('button[aria-label="Fermer l’accueil bêta"]');await closed();results.push({waitsForEntry:true,closeButton:true});
`+source.slice(end);
await mkdir('output/beta-welcome',{recursive:true});const file=resolve('output/beta-welcome/browser.mjs');await writeFile(file,source);await import(pathToFileURL(file).href);
