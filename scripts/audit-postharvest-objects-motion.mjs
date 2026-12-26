/** Real 360° room controls, no persistence; local draft movement and contact accent. */
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const base=readFileSync(new URL('./audit-placard-commerce.mjs',import.meta.url),'utf8').split('let browser;const errors=[],results=[];')[0].replace("'output/placard-commerce'","'output/postharvest-objects-motion'");
const entry=String.raw`
import React from 'react';import {createRoot} from 'react-dom/client';import '/src/app/globals.css';import '/src/components/placard/kq-estran.css';
import {KqDryerAirPlan} from '/src/components/placard/KqDryerAirPlan';
import {createKqWarehouseStarter,getKqWarehouseQuote} from '/src/lib/kanab-quest-warehouse';
import {draftKqDryerAppliance} from '/src/lib/kq-dryer-installation';
import {previewKqPostHarvestObjectMove} from '/src/lib/kq-dryer-plan-placement';
const base=createKqWarehouseStarter(),saved={...getKqWarehouseQuote(draftKqDryerAppliance(base,'KQ-DRY-FAN','fan'),base).nextState,postHarvestLayout:1};
const kind=new URLSearchParams(location.search).has('storage')?'storage':'drying';
window.__moves=[];
function App(){const [state,setState]=React.useState(saved);window.__state=state;
return React.createElement('main',{'data-kq-skin':'estran',style:{maxWidth:550,margin:'auto',background:'#fff4d8',padding:12}},
React.createElement(KqDryerAirPlan,{kind,state,installedState:saved,disabled:false,onMove:(id,cell)=>{const next=previewKqPostHarvestObjectMove(state,id,cell,kind);if(!next)return false;window.__moves.push({id,cell});setState(next);return true;}}));}
createRoot(document.getElementById('root')).render(React.createElement(App));
`;
const a=base.indexOf("'workshop-entry': "),b=base.indexOf(",\n  'next/dynamic'",a);
if(a<0||b<0)throw Error('Fixture boundary changed');
const pre=base.slice(0,a)+"'workshop-entry': "+JSON.stringify(entry)+base.slice(b);
const code=pre+String.raw`
let browser,page;const results=[];
try{
 await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
 for(const kind of ['drying','storage']){
  page=await browser.newPage();page.setDefaultTimeout(45000);await page.setViewport({width:390,height:844,hasTouch:true,isMobile:true});
  const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));await page.setRequestInterception(true);page.on('request',r=>{if(r.url().startsWith(origin+'/')||r.url().startsWith('data:'))void r.continue();else{external.push(r.url());void r.abort()}});
  await page.goto(origin+'/?'+(kind==='storage'?'storage':''),{waitUntil:'domcontentloaded'});
  if(kind==='storage'){await page.waitForSelector('[aria-label="Déplacer le matériel"]');await page.click('[aria-label="Déplacer le matériel"]')}
  const id=kind==='drying'?'fan':'starter-storage',handle='[data-dryer-object-handle="'+id+'"]';
  await page.waitForSelector(handle);await page.focus(handle);await page.keyboard.press('Enter');await page.waitForSelector('[data-postharvest-object-focus]');
  assert.equal(await page.evaluate(()=>window.__moves.length),0);
  await page.screenshot({path:resolve(output,kind+'-selection.png')});
  // Cancel a draft target and then choose a valid adjacent cell.
  const pick=async()=>{for(const key of ['ArrowRight','ArrowDown','ArrowLeft','ArrowUp']){
    await page.focus(handle);await page.keyboard.press(key);
    if(await page.$('[data-dryer-drop=free]'))return;
  }throw Error('No adjacent valid cell')};
  await page.keyboard.press('Escape');assert.equal(await page.$('[data-postharvest-object-focus]'),null);
  await page.focus(handle);await page.keyboard.press('Enter');await pick();
  assert.equal(await page.evaluate(()=>window.__moves.length),0);
  const pose=await page.waitForFunction(()=>[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Poser'&&!x.disabled));await pose.asElement().click();
  await page.waitForSelector('[data-postharvest-object-contact]');assert.equal(await page.evaluate(()=>window.__moves.length),1);
  assert.equal(await page.$eval('[data-postharvest-object-contact]',el=>getComputedStyle(el).animationDuration),'0.66s');
  await page.screenshot({path:resolve(output,kind+'-contact.png')});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);assert.equal(await page.$eval('[data-postharvest-object-contact]',el=>getComputedStyle(el).animationName),'none');
  assert.equal(await page.evaluate(()=>window.__moves.length),1);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  results.push({kind,selectionNoMutation:true,oneDraftMove:true,reducedMotion:true});console.log(kind+' : sélection, annulation, déplacement et retour visuel');await page.close();
 }
 await writeFile(resolve(output,'report.json'),JSON.stringify({results,ok:true},null,2));
}catch(e){if(page)await page.screenshot({path:resolve(output,'failure.png')}).catch(()=>{});await writeFile(resolve(output,'report.json'),JSON.stringify({results,error:String(e),ok:false},null,2));throw e;}finally{await browser?.close();await server.close()}
`;
const run=spawnSync(process.execPath,['--input-type=module'],{input:code,stdio:['pipe','inherit','inherit'],env:{...process.env,KQ_COMMERCE_AUDIT_PORT:'3599'}});
if(run.error)throw run.error;process.exitCode=run.status??1;
