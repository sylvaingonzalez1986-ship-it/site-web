/** Drives the real warehouse zone sheet using fictitious devices and read-only reports. */
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
const out=resolve("output/kq-zone-equipment-effects");
await mkdir(out,{recursive:true});
let source=(await readFile("scripts/audit-placard-warehouse-v4.mjs","utf8")).split("if(process.argv.includes('--preview'))")[0];
source=source.replace("?? 3248","?? 3398");
source=source.replace("export default function Link","export const useLinkStatus=()=>({pending:false}); export default function Link");
source=source.replace("    window.__requests=[];",`
    const bed={...window.__snapshot.state.zones[0],x:3,y:2,width:2,height:2,active:true,optionCodes:["SIM-SUBSTRATE-01"]};
    const far={...bed,id:"far",x:8,y:8,width:1,height:1};
    const roomEquipment=[
      {id:"climate",code:"SIM-CLIMATE-UNIT-01",x:1,y:2,assetId:"local-ac"},
      {id:"control",code:"SIM-CONTROL-UNIT-03",x:3,y:1,assetId:"local-control"},
    ];
    window.__snapshot.state={...window.__snapshot.state,zones:[bed,far],roomEquipment};
    window.__snapshot.activeRun=true;
    window.__snapshot.activeRuns=[{runId:"79dd6917-22a3-4f90-bdfb-1cdd8588a86d",zoneId:bed.id,buddieCode:"HH2026-002",stageIndex:1,phase:"ready",startedAt:"2026-12-10"}];
    const colony={points:3,capacity:4,status:"steady"};
    const medium={cashCents:1500000,zones:[{id:bed.id,area:4,running:true}],inventory:{},rules:{ingredients:{}},livingSoil:{
      beds:{[bed.id]:{area:4,volumeMl:1000000,revision:1,cycles:1,covered:true,worms:true,springtails:true,residueUnits:2,careDue:false,feedReadyAt:null,reserve:3,
        mulch:{code:"straw",active:true,since:"2026-12-10",until:"2026-12-25"},colonies:{worms:colony,springtails:colony}}},
      requiredZoneIds:[bed.id],mlPerM2:250000,compostFree:0,mulchOptions:{
        residues:{priceCents:null,collectMinutes:null,days:12,slow:15,matter:1,food:1},
        leaves:{priceCents:500,collectMinutes:105,days:10,slow:12,matter:1,food:1},
        straw:{priceCents:650,collectMinutes:90,days:16,slow:18,matter:1,food:1},
        chips:{priceCents:650,collectMinutes:120,days:30,slow:10,matter:1,food:1},
        jute:{priceCents:950,collectMinutes:null,days:30,slow:10,matter:0,food:0}
      },mulchWorkMinutes:30,
    }};
    window.__roomReads=[];
    const adapter={read:async assetId=>{
      window.__roomReads.push(assetId);
      const operational=assetId!=="local-ac"||!query.has('broken');
      return {assetId,revision:0,usedSeconds:operational?0:100,remainingSeconds:operational?100:0,usableSeconds:100,operational,repairCents:null,cashCents:1500000};
    },repair:async()=>{throw new Error("Essai en lecture seule");}};
    window.__requests=[];`);
source=source.replace("embedded={!query.has('modal')}",'workspaceNavigation roomEquipmentTrial roomLife={adapter} renderZoneCulture={()=> <section data-fixture-crop><strong>ACDC</strong><p>Santé de la culture</p></section>} embedded={!query.has("modal")}');
source=source.replace("window.__apiCalls.push({url:String(url),method:init.method??'GET'});","window.__apiCalls.push({url:String(url),method:init.method??'GET'}); if(init.method && init.method!=='GET')return Response.json({error:'Essai en lecture seule'},{status:403}); if(String(url).includes('/warehouse/medium'))return Response.json(medium,{headers:{'X-Kq-Medium-Account':'warehouse-observation-test'}});");
const fixture=resolve("scripts/.kq-zone-equipment-effects-fixture.mjs");
let server,browser;
try {
  assert(source.includes("window.__roomReads")&&source.includes("roomLife={adapter}"));
  await writeFile(fixture,source+"\nexport {server,origin,puppeteer,Launcher};\n");
  const runtime=await import(fixture);server=runtime.server;
  browser=await runtime.puppeteer.launch({executablePath:process.env.CHROME_PATH||runtime.Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
  for(const [width,height] of [[320,640],[390,844],[667,375],[844,390],[1440,900]]){
    const page=await browser.newPage();
    await page.setViewport({width,height,hasTouch:width<1000,isMobile:width<1000});
    const tap=async(sel)=>{const entry=await page.waitForSelector(sel,{visible:true,timeout:20000}); if(width<1000) await entry.tap(); else await entry.click();};
    const open=async(id)=>{
      const list=await page.waitForSelector("[data-plan-access-list]",{visible:true,timeout:30000});
      if(!await list.evaluate(e=>e.open))await tap("[data-plan-access-list] > summary");
      await tap(`[data-grow-pick="${id}"]`);
      const menu=`dialog[data-warehouse-unified-zone="${id}"][open]`;
      await page.waitForSelector(menu+' [data-zone-section="effects"]',{visible:true});
      assert.equal(await page.$(menu+" [data-zone-equipment-effects]"),null,"Le tableau ne doit pas recouvrir l’onglet initial.");
      return menu;
    };
    for(const broken of [false,true]){
      await page.goto(runtime.origin+"/?compact"+(broken?"&broken":""),{waitUntil:"domcontentloaded"});
      const menu=await open("starter"), block=menu+" [data-zone-equipment-effects]";
      assert.equal(await page.$eval(menu+" [data-zone-section=culture]",e=>e.getAttribute("aria-pressed")),"true");
      assert.equal(await page.$$eval(menu+' [data-zone-section]',xs=>xs.length),5);
      const tabs=await page.$$eval(menu+' [data-zone-section]',xs=>xs.map(e=>{
        const r=e.getBoundingClientRect();return {text:e.textContent,width:r.width,height:r.height,scroll:e.scrollWidth,client:e.clientWidth};
      }));
      assert(tabs.every(v=>v.width>=44&&v.height>=44&&v.scroll<=v.client),JSON.stringify(tabs));
      assert.equal(await page.evaluate(()=>window.__roomReads.length),0,"Consulter la culture ne demande pas l’état des appareils.");
      await tap(menu+' [data-zone-section="effects"]');
      await page.waitForSelector(menu+' [data-zone-effects-panel="starter"]',{visible:true});
      assert.equal(await page.$(menu+' [data-zone-culture-panel]'),null);
      await page.waitForSelector(block+` [data-zone-effect-device="climate"][data-zone-effect-status="${broken?"broken":"verified"}"]`);
      assert.equal(await page.$eval(block+' [data-zone-effect-device="climate"]',el=>el.getAttribute("aria-pressed")),"true");
      const climate=await page.$eval(block+' [data-zone-effect-detail="climate"]',e=>e.textContent);
      assert.match(climate,/Meaco/);assert.match(climate,/3\/4 m²/);
      assert(await page.$(block+' [data-zone-effect-detail="climate"] svg[viewBox="0 0 2 2"]'));
      if(broken){assert.match(climate,/Aucun effet actuel/);assert.doesNotMatch(climate,/0,75/);if(width===390)await page.screenshot({path:resolve(out,"390x844-panne.png")});}
      else {
        assert.match(climate,/0,75 %/);
        const selector=block+' [data-zone-effect-device="control"]';
        if(width===1440){await page.focus(selector);await page.keyboard.press("Enter");}else await tap(selector);
        assert.equal(await page.$eval(selector,el=>el.getAttribute("aria-pressed")),"true");
        const control=await page.$eval(block+' [data-zone-effect-detail="control"]',e=>e.textContent);
        assert.match(control,/TrolMaster/);assert.match(control,/4\/4 m²/);assert.match(control,/\+1 pt/);assert.doesNotMatch(control,/Meaco/);
        assert(await page.$eval(block,e=>e.scrollWidth<=e.clientWidth));
        await page.screenshot({path:resolve(out,`${width}x${height}.png`)});
        await tap(menu+' [data-zone-section=soil]');
        await page.waitForSelector(menu+' [data-zone-soil-panel] [data-bed-dashboard]',{visible:true});
        assert.equal(await page.$(block),null);
        if(width===390)await page.screenshot({path:resolve(out,"390x844-sol-vivant.png")});
        if(width===390){
          await tap(menu+' [data-zone-section=care]');
          await page.waitForSelector(menu+' [data-zone-care-panel]',{visible:true});
          assert.equal(await page.$(block),null);
        }
        await tap(menu+' [data-zone-section=equipment]');
        assert(await page.$(menu+' [data-culture-zone-equipment]'));
        assert.equal(await page.$(block),null);
        await tap(menu+' [data-zone-section=effects]');
        await page.waitForSelector(block,{visible:true});
      }
      assert.equal(await page.evaluate(()=>window.__apiCalls.filter(c=>c.method!=="GET").length),0);
      if(!broken){await page.keyboard.press("Escape"); const far=await open("far");
        await tap(far+' [data-zone-section=effects]');
        await page.waitForSelector(far+' [data-zone-effects-panel="far"]',{visible:true});
        assert.equal(await page.$(far+' [data-zone-effect-device="climate"]'),null);
      }
    }
    await page.close();
    console.log(`OK ${width} × ${height} : onglet Effets distinct ; culture, soins, sol et réglages préservés ; aucune écriture`);
  }
} finally { await browser?.close(); await server?.close(); await rm(fixture,{force:true}); }
