// Real ArenaGameEntry + QuarterCharacterGate + KqBetaWelcome, local synthetic network only.
// Reuse the repository’s explicit Vite/Chromium fixture infrastructure.
import assert from "node:assert/strict";
import { readFile,writeFile,mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
let s=(await readFile("scripts/audit-bank-clarity-lot27.mjs","utf8")).replaceAll("\r\n","\n")
 .replace("`output/clarity-lot27/${before ? 'before' : 'after'}`","'output/beta-conduite-entry'")
 .replace("?? 3597","?? 3627")
 .replace("Actual bank UI; valid local snapshots and original command validator; no live writes.","Actual Kanab Quest entry components; synthetic generation, profile and quarter snapshot; no live writes.");
const entry=`
import React from 'react'; import {createRoot} from 'react-dom/client';import '/src/app/globals.css';
import {ArenaGameEntry} from '/src/components/contest/ArenaGameEntry';
const params=new URLSearchParams(location.search);
const generation=params.get('generation') ?? 'beta-conduite-v1';
window.fixtureGeneration=generation;
window.fixtureCalls=[];
const profile={nickname:'Testeur29',gender:'male',clothing:'ochre',skin:'ivory',strength:'green-thumb',createdAt:'2026-11-18T08:00:00Z'};
window.fetch=async (input,init={})=>{
  const path=new URL(String(input),location.origin).pathname;
  window.fixtureCalls.push([path,init.method||'GET']);
  if(path==='/api/arena/generation') return Response.json({gameGeneration:window.fixtureGeneration});
  if(path==='/api/arena/tutorial') return Response.json({userId:'player',chanvrier:profile,gameGeneration:window.fixtureGeneration});
  throw new Error('Unexpected game API request '+path);
};
createRoot(document.getElementById('root')).render(<ArenaGameEntry userId="player" resetVersion={generation}/>);
`;
const entryStart=s.indexOf("const entry = `"), moduleStart=s.indexOf("const modules=",entryStart);
assert(entryStart>0&&moduleStart>entryStart);
s=s.slice(0,entryStart)+"const entry = "+JSON.stringify(entry)+";\n"+s.slice(moduleStart);
s=s.replace("const modules={entry,",`const modules={entry,
 'audit-consent':\`export function useCookieConsent(){return {showBanner:false}}\`,
 'next/dynamic':\`import React from 'react';export default function dynamic(){return function Game(){return <main id="quarter-fixture">Quartier du profil fictif</main>}}\`,
`);
s=s.replace("resolveId(id){if(id in modules)","resolveId(id){if(/\\/CookieConsentProvider(?:\\.tsx)?$/.test(id))return '\\0audit-consent';if(id in modules)");
const start=s.indexOf(" const frames="),end=s.indexOf(" assert.deepEqual(errors,[])",start);
assert(start>0&&end>start);
s=s.slice(0,start)+`
 const notice='dialog[data-beta-reset-notice][open]';
 const old=['kq:sylvain-guide:v1:player','lcb:culture-preparation:v1:player'];
 const preserved=['shop:cart:player','kq:sylvain-guide:v1:another','carnet:avis:player'];
 for(const [width,height] of [[320,568],[390,844],[667,375],[844,390],[1440,900]]) {
  await page.setViewport({width,height});
  await page.goto(origin+'/?generation=beta-previous',{waitUntil:'networkidle0'});
  await page.evaluate(({old,preserved}) => {
   localStorage.clear();sessionStorage.clear();
   for(const store of [localStorage,sessionStorage]) for (const key of [...old,...preserved]) store.setItem(key,'before');
   localStorage.setItem('quarter-character-generation:player','2026-11-18T08:00:00Z');
   localStorage.setItem('quarter-beta-reset-notice:v1:player','beta-previous');
   localStorage.setItem('quarter-beta-generation:player','beta-previous');
   sessionStorage.setItem('quarter-beta-generation:player','beta-previous');
  },{old,preserved});
  await page.goto(origin,{waitUntil:'networkidle0'});
  await page.waitForSelector(notice);
  const copy=await page.$eval(notice,el=>el.innerText);
  assert.match(copy,/10\\s?000/);assert.match(copy,/carnet de dégustation est conservé/);
  assert.equal(await page.$('#quarter-fixture'),null,'Waits for the new acknowledgement');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await page.screenshot({path:resolve(output,'avis-'+width+'x'+height+'.png')});
  await page.click(notice+' [data-app-dialog-body] button');
  await page.waitForSelector('#quarter-fixture');
  assert.equal(await page.evaluate(({old,preserved})=>[localStorage,sessionStorage].every(store=>old.every(key=>store.getItem(key)===null)&&preserved.every(key=>store.getItem(key)==='before')),{old,preserved}),true);
  await page.evaluate(key=>sessionStorage.setItem(key,'after'),old[0]);
  await page.reload({waitUntil:'networkidle0'});await page.waitForSelector('#quarter-fixture');
  assert.equal(await page.$(notice),null);
  assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),old[0]),'after');
  await page.evaluate(()=>{window.fixtureGeneration='beta-future';window.dispatchEvent(new Event('focus'));});
  await page.waitForSelector('[data-quarter-generation-changed] button');
  assert.equal(await page.$('#quarter-fixture'),null);
  assert.equal(await page.evaluate(()=>window.fixtureCalls.some(([,method])=>method!=='GET')),false);
  results.push({width,height,notice:true,tutorielEffaceUneFois:true,anciensClientsInstrumentesRecharges:true,achatsEtCarnetPreserves:true});
 }
`+s.slice(end);
await mkdir("output/beta-conduite-entry",{recursive:true});
const file=resolve("output/beta-conduite-entry/browser.mjs");
await writeFile(file,s);
await import(pathToFileURL(file).href);
