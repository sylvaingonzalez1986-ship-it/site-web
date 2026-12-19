/** Drives the real warehouse zone sheet using fictitious devices and read-only reports. */
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
const out=resolve("output/kq-soil-loading");
await mkdir(out,{recursive:true});
let source=(await readFile("scripts/audit-placard-warehouse-v4.mjs","utf8")).split("if(process.argv.includes('--preview'))")[0];
source=source.replace("?? 3248","?? 3417");
source=source.replace("export default function Link","export const useLinkStatus=()=>({pending:false}); export default function Link");
source=source.replace("createKqWarehouseStarter,getKqWarehouseQuote}", "createKqWarehouseStarter,getKqWarehouseQuote,validateKqWarehouseState}");
source=source.replace("    window.__requests=[];",`
    const bed={...window.__snapshot.state.zones[0],x:3,y:2,width:2,height:2,active:true,optionCodes:["SIM-SUBSTRATE-01"]};
    const far={...bed,id:"far",x:8,y:8,width:1,height:1};
    const roomEquipment=[
      {id:"climate",code:"SIM-CLIMATE-UNIT-01",x:1,y:2,assetId:"local-ac"},
      {id:"control",code:"SIM-CONTROL-UNIT-03",x:3,y:1,assetId:"local-control"},
    ];
    window.__snapshot.state={...window.__snapshot.state,zones:[bed,far],roomEquipment,airPlacements:[{id:"fixture-fan",code:"SIM-AIR-01",x:5,y:1}],
      optionInventory:[{code:"SIM-LOGISTICS-02",quantity:1}], handlingPlacements:[{code:"SIM-LOGISTICS-02",x:2,y:5}],stationPlacements:[{id:"fixture-sas",code:"SIM-HYGIENE-03",x:5,y:9}]};
    if(validateKqWarehouseState(window.__snapshot.state).length) throw new Error(validateKqWarehouseState(window.__snapshot.state).join(" / "));
    // A move starts with a plan that was already purchased and prepared.
    if(query.has("move")) window.__snapshot.state=getKqWarehouseQuote(window.__snapshot.state,window.__snapshot.state).nextState;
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
      return {assetId,revision:0,usedSeconds:operational?302400:10512000,remainingSeconds:operational?10209600:0,usableSeconds:10512000,operational,repairCents:null,cashCents:1500000};
    },repair:async()=>{throw new Error("Essai en lecture seule");}};
    window.__requests=[];`);
const treatment = `renderZoneHealth={id=><KqIncidentTreatment state={game} sector={{zoneId:id,x:0,y:0}} target="Zone 01"
  reserve={{cashCents:10000,inventory:{"CARE-TERRALBA-FRASS-N":10,"CARE-TERRALBA-EPSOM":20,"CARE-TERRALBA-GUANO-P":12,"CARE-STRATIOLAELAPS":4},prices:{}}}
  loading={false} reserveError="" disabled={false} onLoad={()=>{}} onApply={async()=>{throw Error("Essai sans écriture");}}/>}`;
source=source.replace("    window.__requests=[];",`
    const game={...startKqGame(1,{careInvestigations:true,varietyCode:"HH2026-002"}),incidentVersion:1,
      warehouse:{version:2,zoneId:bed.id,activeAreaM2:4,preparationVersion:2,zones:[bed]}};
    window.__requests=[];`);
source=source.replace("import {KqWarehouse}",'import {KqIncidentTreatment} from "/src/components/placard/KqIncidentTreatment"; import {startKqGame} from "/src/lib/kanab-quest-game"; import {KqWarehouse}');
source=source.replace("import {KqIncidentTreatment}",'import "/src/components/placard/kq-estran.css"; import "/src/components/placard/kq-typography.css"; import {KqIncidentTreatment}');
source=source.replace(".render(<Fixture/>);",'.render(<div data-kq-skin="estran"><Fixture/></div>);');
source=source.replace("embedded={!query.has('modal')}",'workspaceNavigation roomEquipmentTrial roomLife={adapter} renderZoneCulture={()=> <section data-fixture-crop><strong>ACDC</strong><p>Santé de la culture</p></section>} embedded={!query.has("modal")} '+treatment);
source=source.replace("window.__apiCalls.push({url:String(url),method:init.method??'GET'});","window.__apiCalls.push({url:String(url),method:init.method??'GET'}); if(init.method && init.method!=='GET')return Response.json({error:'Essai en lecture seule'},{status:403}); if(String(url).endsWith('/warehouse/care-orders')) return Response.json({serverNow:new Date().toISOString(),needs:[],missions:[],programs:[],network:{stations:[],zones:[],cycles:[],history:[],nutritionStock:{'WAREHOUSE-NUTRITION-BASE':0,'WAREHOUSE-NUTRITION-SUPPLEMENT':0},nutritionReserved:{'WAREHOUSE-NUTRITION-BASE':0,'WAREHOUSE-NUTRITION-SUPPLEMENT':0}}}); if(String(url).includes('/warehouse/medium')){await new Promise(r=>setTimeout(r,1400));return Response.json(medium,{headers:{'X-Kq-Medium-Account':'warehouse-observation-test'}});}");
const fixture=resolve("scripts/.kq-loading-soil-fixture.mjs");

let server,browser;
const baseline=process.argv.includes("--before");
try{
  assert(source.includes("renderZoneHealth=")&&source.includes("import {KqIncidentTreatment}"));
  await writeFile(fixture,source+"\nexport {server,origin,puppeteer,Launcher};\n");
  const runtime=await import(fixture);server=runtime.server;
  browser=await runtime.puppeteer.launch({executablePath:process.env.CHROME_PATH||runtime.Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
  const widths=baseline?[[320,740],[390,844]]:[[320,740],[390,844],[667,375],[844,390],[1280,900]];
  for(const [width,height] of widths){
    const page=await browser.newPage();
    await page.setViewport({width,height,hasTouch:width<1000,isMobile:width<1000});
    const tap=async(sel)=>{const entry=await page.waitForSelector(sel,{visible:true,timeout:14000});if(width<1000)await entry.tap();else await entry.click();};
    try {
      await page.goto(runtime.origin+"/?compact",{waitUntil:"domcontentloaded"});
      await tap("[data-plan-access-list] > summary");
      await tap('[data-grow-pick="starter"]');
      const dialog='dialog[data-warehouse-unified-zone="starter"][open]';
      await tap(dialog+' [data-zone-section="soil"]');
      const loader=dialog+" [data-kq-game-loading]";
      await page.waitForSelector(loader+" [data-sprout-ready]",{visible:true,timeout:14000});
      assert.match(await page.$eval(loader,e=>e.textContent),/Lecture du bac/);
      await page.waitForFunction(sel=>!document.querySelector(sel),{},loader);
      assert.equal(await page.$eval(dialog+' [data-zone-section="soil"]',e=>e.textContent),"Mon bac");
      assert.match(await page.$eval(dialog,e=>document.getElementById(e.getAttribute("aria-labelledby"))?.textContent),/^Zone 01 · 4\sm²$/);
      await page.screenshot({path:resolve(out,`${width}-mon-bac-zone.png`)});
      const cutaway=dialog+' [data-bed-ecosystem][open]';
      const preview=dialog+' [data-bed-ecosystem-open]';
      assert.equal(await page.$eval(preview,e=>e.textContent),"Voir de près");
      assert.equal(await page.$eval(preview,e=>e.getAttribute("aria-label")),"Ouvrir Mon bac en plein écran");
      await tap(preview);
      await page.waitForSelector(cutaway,{visible:true});
      assert.equal(await page.$eval(cutaway,e=>document.getElementById(e.getAttribute("aria-labelledby"))?.textContent),"Mon bac");
      await page.screenshot({path:resolve(out,`${width}-mon-bac.png`)});
      assert.equal(await page.evaluate(()=>window.__apiCalls.filter(c=>c.method!=="GET").length),0);
      console.log(width+" × "+height+" : Entrepôt → Zone 01 → Mon bac, pousse puis bac chargé");
    } finally {await page.close();}
  }
} finally { await browser?.close(); await server?.close(); await rm(fixture,{force:true}); }
