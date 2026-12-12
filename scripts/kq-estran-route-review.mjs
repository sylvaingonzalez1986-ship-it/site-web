/** Visual review of the public-facing shell using synthetic scenarios. Never opens a real save. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import puppeteer from "puppeteer-core";

const origin=process.env.KQ_TARGET??'http://127.0.0.1:3797';
const edition=process.env.KQ_EDITION??'apres';
const after=edition==='apres';
const out='output/estran-review/route-review/'+edition;
await mkdir(out,{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium', args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const views=[
 ["quartier","Le Quartier","", '[data-village-building="warehouse"]'],
 ["culture","La Culture","view=game",'[data-placard-stage="game"]'],
 ["entrepot","L’Entrepôt","view=workshop",'[data-warehouse-v4]'],
 ["sechoir","Le Séchoir","view=workshop&section=drying",'[data-warehouse-v4]'],
 ["stockage","Le Stockage","view=workshop&section=storage",'[data-warehouse-v4]'],
 ["atelier","L’Atelier","view=workshop&section=processing",'[data-warehouse-v4]'],
 ["recoltes","Les Récoltes","view=harvests",'[data-placard-stage="harvests"]'],
 ["commerce","Le Commerce","view=market&section=management",'[data-placard-stage="market"]'],
 ["cartes","Les Cartes","view=shop",'[data-placard-stage="shop"]'],
 ["ecole","L’École","view=school",'[data-placard-stage="school"]'],
 ["duels","Les Duels","view=arena",'[data-placard-stage="arena"]'],
 ["missions","Les Missions","view=missions",'[data-placard-stage="missions"]'],
 ["reseaux","Les Réseaux","view=social",'[data-placard-stage="social"]'],
 ["personnel","Le Personnel","view=staff",'[data-placard-stage="staff"]'],
 ["banque","La Banque","view=treasury&section=loans",'[data-bank-review]'],
 ["factures","Les Factures","view=staff&section=accounting",'[data-pay-all-invoices]'],
];
const only=process.env.KQ_ONLY?.split(',');
const results=[];
try {
 for(const [id,title,query,marker] of views.filter(([id])=>!only||only.includes(id))) {
  const page=await browser.newPage(),errors=[],legacy=[];
  try {
   await page.setViewport({width:844,height:390,hasTouch:true,isMobile:true,deviceScaleFactor:1});
   await page.setRequestInterception(true);
   page.on('request',r=>{
     const u=new URL(r.url());
     if(!['data:','blob:'].includes(u.protocol)&&u.origin!==origin) return void r.abort();
     if(after&&/\/placard\/ui\/(?:control-|panel-)/.test(u.pathname)){legacy.push(u.pathname);return void r.abort();}
     void r.continue();
   });
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin+'/arene/placard/?compact&cultures&twoStocks&'+query,{waitUntil:'domcontentloaded'});
   await page.waitForSelector('[data-kq-skin="estran"][data-placard-world]',{timeout:10000});
   if(id==='factures'){
     const tab=await page.waitForSelector('[data-guide-invoices-tab]',{visible:true,timeout:10000});
     await tab.tap();
   }
   const el=await page.waitForSelector(marker,{visible:true,timeout:10000});
   if(id==='banque'||id==='factures')await el.evaluate(n=>{
     n.scrollIntoView({block:'center',behavior:'instant'});
     let parent=n.parentElement;
     while(parent&&parent.scrollHeight<=parent.clientHeight+30) parent=parent.parentElement;
     if(parent) parent.scrollTop=Math.max(0,parent.scrollTop-58);
   });
   await page.evaluate(()=>document.fonts.ready);
   const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+1, art:[...document.querySelectorAll('[data-kq-hemp-print]')].filter(n=>n.checkVisibility()).map(n=>n.getAttribute('data-kq-hemp-print'))}));
   assert.equal(layout.overflow,false);
   assert.deepEqual(errors,[]);
   await page.screenshot({path:out+'/'+id+'.png'});
   results.push({id,title,ok:true,legacy,art:layout.art});
  }catch(e){results.push({id,title,ok:false,error:String(e).split('\n')[0],errors,legacy});}
  finally{await page.close();}
 }
} finally { await browser.close(); await writeFile(out+(only?'/results-'+only.join('-')+'.json':'/results.json'),JSON.stringify(results,null,2)); console.log(JSON.stringify(results)); }
