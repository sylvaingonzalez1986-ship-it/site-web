// Adapt the isolated bank service to compare the same local fixtures before/after.
import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const baseline = process.argv.includes("--baseline");
const root=resolve("output/engagements-final",baseline?"before":"after");
await mkdir(root,{recursive:true});
let source=await readFile("scripts/audit-bank-clarity-lot27.mjs","utf8");
const replace=(a,b)=>{ assert(source.includes(a),a);source=source.replace(a,b); };
replace("const before = process.argv.includes('--before');", "const before = "+baseline+";");
replace("Actual bank UI; valid local snapshots and original command validator; no live writes.", "Mounted bank and storage panels. Local snapshots, synthetic work profiles, simulated storage refusal. No live writes.");
replace("import retro from", "import '/src/components/placard/kq-estran.css';import { KqEstranArt } from '/src/components/placard/KqPrintedArt';import retro from");
replace("<div className={retro.surface}><KqTutorialApiProvider", '<KqEstranArt><div data-kq-skin="estran" className={retro.gameSurface}><KqTutorialApiProvider');
replace("</KqTutorialApiProvider></div>", "</KqTutorialApiProvider></div></KqEstranArt>");
replace("output = resolve(root, serviceOnly ? 'output/clarity-lot27/service' : `output/clarity-lot27/${before ? 'before' : 'after'}`)", "output="+JSON.stringify(root));
if(baseline) {
  const versions={};
  for(const name of ["KqBankLoans.tsx","KqBankVisuals.tsx","KqBankConfirmation.tsx","KqBankConfirmation.module.css","KqBankLoans.module.css","KqStoragePlacement.tsx","KqStoragePlacement.module.css","KqPlayerActionTime.tsx"]){
    const path="src/components/placard/"+name;
    versions[resolve(path)]=execFileSync("git",["show","378c189f6a6e7c92cfd79bf4e06f15ca6bcf11d9:"+path],{encoding:"utf8"});
  }
  replace("async load(id){", "async load(id){const versions="+JSON.stringify(versions)+";if(versions[id])return versions[id];");
}
replace("createRoot(document.getElementById('root')).render(", `
import {KqStoragePlacement} from '/src/components/placard/KqStoragePlacement';
import {KqPlayerWorkAvailabilityContext} from '/src/components/placard/KqPlayerActionTime';
import {createKqOperationsLesson,getKqOperationsStorage} from '/src/lib/kanab-quest-operations-lesson';
import {projectKqStoragePlacement} from '/src/lib/kq-storage-return';
import {projectKqStorageLot,createKqStorageLot,applyKqStorageToJury} from '/src/lib/kanab-quest-storage';
function Storage({profile}){
 const [snapshot,setSnapshot]=React.useState(()=>{
  const s=getKqOperationsStorage(createKqOperationsLesson("warehouse"));
  s.installedContainers={"GLASS-1L":24,"CURTEC-60L":4,"BOVEDA-1L":4};
  s.lots=s.lots.slice(0,1);
  const at=Date.parse(s.serverNow),started=at-7200000,cut=started-3600000;
  const raw=createKqStorageLot({
   flowerId:s.lots[0].flowerId,harvestedAt:new Date(started).toISOString(),preJury:true,
   baseline:{varietyCode:"TEST",juryScore:6.50,aroma:90,care:{terpenes:80,cannabinoidExpression:80,cannabinoidConversion:5,cannabinoidOxidation:0}},
   postHarvest:{dryingQualityBonus:0,storageQualityBonus:0,climateQualityBonus:0,aromaRateFactor:100,chemistryRateFactor:100},
   capacity:{totalUnits:1000,overflowDeadlineAt:null,allocations:[{containerCode:"CURTEC-60L",quantity:1,storedUnits:1000}]}
  });
  const lot=applyKqStorageToJury(raw,{aroma:90},at,cut).lot,projection=projectKqStorageLot(lot,at,6.50,cut);
  Object.assign(s.lots[0],{projection,flowerStatus:"burned",placementForecast:projectKqStoragePlacement(lot,projection,s.installedContainers,6.50,cut)});
  return s;
 });
 const [error,setError]=React.useState("");
 const availability={status:"ready",serverNow:now,skills:{processing:profile==="novice"?0:400},workday:{remainingHours:2}};
 return <div data-kq-skin="estran" className={retro.gameSurface} style={{padding:12,background:"#fff4d8",maxWidth:550}}><KqPlayerWorkAvailabilityContext.Provider value={availability}>
  <KqStoragePlacement snapshot={snapshot} flowerId={snapshot.lots[0].flowerId} disabled={!!error} storageError={error}
   onRetry={()=>{setError("");setSnapshot(structuredClone(snapshot));}}
   onPlace={async(id,model)=>{window.__calls.push({id,model});setError("Pas assez de contenants libres de ce modèle.");return false;}}/>
 </KqPlayerWorkAvailabilityContext.Provider></div>;
}
const mounted=createRoot(document.getElementById('root'));
window.__openTest=(profile,nonce)=>{window.__calls=[];mounted.render(<Storage profile={profile} key={nonce}/>);};
mounted.render(`);
const start=source.indexOf(' if(before){'),end=source.indexOf(' assert.deepEqual(errors,[])',start);
assert(start>0&&end>start);
source=source.slice(0,start)+`
 const baseline=${baseline};
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 await open("fast",true);
 await clickButton("Examiner le contrat");
 await page.waitForSelector("dialog[open]");
 await shot("banque");
 const modal=await page.$eval("dialog[open]",d=>d.textContent);
 assert(modal.includes(baseline?"5 jours réels":"40 h réelles"));
 results.push({modal});await page.keyboard.press("Escape");await frames();
 for(const [width,height,scenario] of [[320,640,"novice"],[390,844,"trained"],[844,390,"trained"],[1440,900,"novice"]]){
  await page.setViewport({width,height,isMobile:true,hasTouch:true});
  await page.evaluate((profile,width)=>window.__openTest(profile,width),scenario,width);await frames();
  await page.waitForSelector("[data-storage-placement] summary");
  await page.evaluate(()=>document.fonts.ready);await page.$eval("[data-storage-placement] summary",b=>b.click());await frames();
  if(!baseline){
   const forecast=()=>page.$eval("[data-placement-quality]",s=>s.innerText);
   assert((await forecast()).includes("6,46/10"));
   await clickButton("12 h");
   assert(!(await forecast()).includes("6,46/10"));
   const select=async code=>{const radio=await page.$('input[value="'+code+'"]');await radio.focus();await page.keyboard.press("Space");await frames();};
   await select("BOVEDA-1L");
   const day=await page.$('[data-placement-quality] button:nth-of-type(3)');
   await day.evaluate(b=>b.scrollIntoView({block:"center"}));await day.tap();await frames();
   assert((await forecast()).includes("6,50/10 → 6,50/10"));
   await select("GLASS-1L");
   assert((await forecast()).includes("6,46/10"));
   assert.equal(await page.evaluate(()=>window.__calls.length),0);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1), "Forecast width " + width);
   await page.screenshot({path:resolve(output,"prevision-"+width+".png"),fullPage:true});
  }
  await clickButton("Ranger ce lot");await page.waitForSelector("section[tabindex]");
  const panel=()=>page.$eval("section[tabindex]",s=>s.innerText);
  const expected=scenario==="novice"?"30 min":"24 min";
  const copy=await panel();assert(copy.includes(baseline?"Aucun débit":expected),copy);
  if(!baseline)assert(copy.includes("6,46/10")&&copy.includes("6,50/10")&&copy.includes("CBD shops"),copy);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1), "Confirmation width " + width);
  await page.screenshot({path:resolve(output,"rangement-"+width+".png"),fullPage:true});
  await clickButton("Confirmer le rangement");await frames();
  const refused=await panel();
  await page.screenshot({path:resolve(output,"refus-"+width+".png"),fullPage:true});
  assert.equal(await page.evaluate(()=>window.__calls.length),1);
  if(!baseline){
   assert(refused.includes("Pas assez de contenants libres"));
   assert(await page.$eval('section[tabindex]',s=>[...s.querySelectorAll("button")].find(b=>b.textContent.includes("Confirmer le rangement")).disabled));
   await clickButton("Actualiser les disponibilités");
   assert(!(await panel()).includes("Pas assez de contenants libres"));
   await clickButton("Revenir au choix");
   assert.equal(await page.$eval("input:checked",e=>e.value),"GLASS-1L");
   assert.equal(await page.evaluate(()=>window.__calls.length),1);
   await clickButton("Ranger ce lot");await clickButton("Confirmer le rangement");
   await clickButton("Revenir au choix");assert.equal(await page.$("section[tabindex]"),null);
   assert.equal(await page.evaluate(()=>window.__calls.length),2);
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  results.push({width,height,scenario,copy,refused});
 }
`+source.slice(end);
const file=resolve(root,"exercise.mjs");await writeFile(file,source);
await import(pathToFileURL(file).href);
