/** Drives the real warehouse zone sheet using fictitious devices and read-only reports. */
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
const effectsLink=process.argv.includes("--effects-link");
const out=resolve("output/kq-zone-equipment-effects");
await mkdir(out,{recursive:true});
let source=(await readFile("scripts/audit-placard-warehouse-v4.mjs","utf8")).split("if(process.argv.includes('--preview'))")[0];
source=source.replace("?? 3248",effectsLink?"?? 3413":process.argv.includes("--fiche")?"?? 3412":"?? 3411");
source=source.replace("import {KqWarehouse}", 'import "/src/components/placard/kq-estran.css"; import retro from "/src/components/contest/ArenaRetro.module.css"; import {KqWarehouse}');
source=source.replace(".render(<Fixture/>);", '.render(<main className={retro.surface} data-kq-skin="estran"><Fixture/></main>);');
source=source.replace("export default function Link","export const useLinkStatus=()=>({pending:false}); export default function Link");
source=source.replace("createKqWarehouseStarter,getKqWarehouseQuote}", "createKqWarehouseStarter,getKqWarehouseQuote,validateKqWarehouseState}");
source=source.replace("    window.__requests=[];",`
    const bed={...window.__snapshot.state.zones[0],x:3,y:2,width:2,height:2,active:true,optionCodes:["SIM-SUBSTRATE-01"]};
    const far={...bed,id:"far",x:8,y:8,width:1,height:1,optionCodes:query.has("effects-link")?["SIM-SUBSTRATE-01","SIM-CLIMATE-01"]:bed.optionCodes};
    const roomEquipment=[
      {id:"climate",code:"SIM-CLIMATE-UNIT-01",x:1,y:2,assetId:"local-ac"},
      ...(query.has("effects-link")?[{id:"backup",code:"SIM-CLIMATE-UNIT-01",x:2,y:2,assetId:"local-backup"}]:[]),
      {id:"control",code:"SIM-CONTROL-UNIT-03",x:3,y:1,assetId:"local-control"},
    ];
    window.__snapshot.state={...window.__snapshot.state,zones:[bed,far],roomEquipment,airPlacements:[{id:"fixture-fan",code:"SIM-AIR-01",x:5,y:1}],
      optionInventory:[{code:"SIM-LOGISTICS-02",quantity:1},...(query.has("effects-link")?[{code:"SIM-CLIMATE-01",quantity:1},{code:"SIM-WATER-03",quantity:1}]:[])], handlingPlacements:[{code:"SIM-LOGISTICS-02",x:2,y:5}],stationPlacements:[{id:"fixture-sas",code:"SIM-HYGIENE-03",x:5,y:9},...(query.has("effects-link")?[{id:"fixture-central",code:"SIM-WATER-03",x:2,y:6,zoneIds:[]}]:[])]};
    if(validateKqWarehouseState(window.__snapshot.state).length) throw new Error(validateKqWarehouseState(window.__snapshot.state).join(" / "));
    if(query.has("effects-link"))window.__quoteFixtureIssue=(()=>{try{getKqWarehouseQuote(window.__snapshot.state,window.__snapshot.state);return null;}catch(e){return String(e);}})();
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

    const care={serverNow:"2026-12-10T12:00:00Z",needs:[],programs:[],missions:[],network:{
      cashCents:1500000,lineUnitsOwned:3,lineUnitsAvailable:0,linePriceCents:100,spareInjectors:0,nutritionDosesAvailable:0,
      nutritionStock:{"WAREHOUSE-NUTRITION-BASE":0,"WAREHOUSE-NUTRITION-SUPPLEMENT":0},
      nutritionReserved:{"WAREHOUSE-NUTRITION-BASE":0,"WAREHOUSE-NUTRITION-SUPPLEMENT":0},
      stations:[{stationId:"fixture-central",capacityLitres:60,remainingLitres:40,recipe:"water",productCode:null,inputDoses:0,injectorInstalled:false,preparationWorkHours:0,status:"ready",x:2,y:6,nextAt:null}],
      zones:[{zoneId:bed.id,stationId:"fixture-central",route:[],lineUnits:3,requiredLineUnits:3,status:"connected",nextAt:null,programEnabled:false,programKind:"water",reason:null,lastNutritionAt:null,lastNutritionProduct:null}],
      cycles:[],history:[]}};
    window.__roomReads=[];
    const adapter={read:async assetId=>{
      window.__roomReads.push(assetId);
      if (assetId==="local-ac" && query.has('unknown')) throw new Error("État non disponible");
      const remainingSeconds=assetId!=="local-ac"?10209600:query.has('broken')?0:query.has('low')?525600:10209600;
      return {assetId,revision:0,usedSeconds:10512000-remainingSeconds,remainingSeconds,usableSeconds:10512000,operational:remainingSeconds>0,repairCents:null,cashCents:1500000};
    },repair:async()=>{throw new Error("Essai en lecture seule");}};
    window.__requests=[];`);
source=source.replace("embedded={!query.has('modal')}",'workspaceNavigation roomEquipmentTrial roomLife={adapter} renderZoneCulture={()=> <section data-fixture-crop><strong>ACDC</strong><p>Santé de la culture</p></section>} embedded={!query.has("modal")}');
source=source.replace("window.__apiCalls.push({url:String(url),method:init.method??'GET'});","window.__apiCalls.push({url:String(url),method:init.method??'GET'}); if(init.method && init.method!=='GET' && !(query.has('move') && init.method==='PATCH' && String(url)==='/api/arena/placard/warehouse'))return Response.json({error:'Essai en lecture seule'},{status:403}); if(query.has('effects-link') && String(url).endsWith('/warehouse/care-orders'))return Response.json(care); if(String(url).includes('/warehouse/medium'))return Response.json(medium,{headers:{'X-Kq-Medium-Account':'warehouse-observation-test'}});");
const fixture=resolve("scripts/.kq-placed-device-fixture-"+process.pid+".mjs");
let server,browser;
try {
  assert(source.includes("window.__roomReads")&&source.includes("roomLife={adapter}"));
  await writeFile(fixture,source+"\nexport {server,origin,puppeteer,Launcher};\n");
  const runtime=await import(fixture);server=runtime.server;
  browser=await runtime.puppeteer.launch({executablePath:process.env.CHROME_PATH||runtime.Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
  for(const [width,height] of effectsLink?[[320,640],[390,844],[667,375],[844,390],[1280,900]]:[[390,844],[844,390],[320,640],[667,375]]){
    const page=await browser.newPage();
    page.on("pageerror",err=>console.log("PAGEERROR",err.stack));
    await page.setViewport({width,height,hasTouch:width<1000,isMobile:width<1000});
    const tap=async(sel)=>{const entry=await page.waitForSelector(sel,{visible:true,timeout:20000}); await entry.evaluate(el=>el.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})); if(width<1000) await entry.tap(); else if(effectsLink) { await entry.focus(); await page.keyboard.press("Enter"); } else await entry.click();};
    const open=async(id)=>{
      const list=await page.waitForSelector("[data-plan-access-list]",{visible:true,timeout:30000});
      if(!await list.evaluate(e=>e.open))await tap("[data-plan-access-list] > summary");
      await tap(`[data-grow-pick="${id}"]`);
      const menu=`dialog[data-warehouse-unified-zone="${id}"][open]`;
      await page.waitForSelector(menu+' [data-zone-section="effects"]',{visible:true});
      assert.equal(await page.$(menu+" [data-zone-equipment-effects]"),null,"Le tableau ne doit pas recouvrir l’onglet initial.");
      return menu;
    };
    if(effectsLink){
      const mode=width===667?"&unknown":width===844?"&broken":"";
      await page.goto(runtime.origin+"/?compact&effects-link"+mode,{waitUntil:"domcontentloaded"});
      const menu=await open("starter");
      await tap(menu+' [data-zone-section="effects"]');
      const detail=menu+' [data-zone-effect-detail]';
      for(const id of ["climate","backup","fixture-fan","lamp","fixture-central"]){
        const tile=menu+' [data-zone-effect-device="'+id+'"]';
        await tap(tile);
        const inspect=menu+' [data-zone-effect-inspect="'+id+'"]';
        if(id==="climate" || id==="backup") {
          const label=await page.$eval(tile,e=>e.getAttribute("aria-label"));
          assert.match(label,id==="climate"?/Climat 1.*Meaco/:/Climat 2.*Meaco/);
          const expected=id==="climate"?(mode==="&broken"?/En panne.*Aucun effet actuel/s:mode==="&unknown"?/État non confirmé/:/3\/4 m²/):(mode==="&broken"?/4\/4 m²/:/1\/4 m²/);
          await page.waitForFunction((sel,pattern,flags)=>new RegExp(pattern,flags).test(document.querySelector(sel)?.textContent??""),{timeout:8000},detail,expected.source,expected.flags);
        }
        await tap(inspect);
        const sheet=id==="fixture-central"?'dialog[data-plan-care="fixture-central"][open]'
          :'dialog[data-warehouse-device-sheet="'+(id==="lamp"?"starter":id)+'"][open]';
        try { await page.waitForSelector(sheet,{visible:true,timeout:6500}); }
        catch(error){console.error(id,await page.evaluate(sel=>{
          const el=document.querySelector(sel),r=el?.getBoundingClientRect();
          return {dialogs:[...document.querySelectorAll("dialog[open]")].map(d=>[d.dataset.warehouseDeviceSheet,d.dataset.planCare,d.innerText.slice(0,200)]),
            working:document.querySelector("[data-app-dialog-body]")?.scrollTop,hit:r&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,200),
            planQuoteIssue:window.__quoteFixtureIssue, history:history.state, coverage:[...document.querySelectorAll("[data-coverage-details]")].map(e=>e.getAttribute("data-coverage-details")),
            active:document.activeElement?.outerHTML.slice(0,200), errors:[...document.querySelectorAll('[role=alert]')].map(e=>e.innerText)};
        },inspect));throw error;}
        if(id==="climate"||id==="backup"){
          assert(await page.$(sheet+' [data-device-grid="'+id+'"]'));
          assert.equal(await page.$$eval(sheet+' [data-device-served-cell]',cells=>cells.length),
            id==="climate"?(mode==="&broken"?0:3):(mode==="&broken"?4:1));
        }
        if(id==="fixture-central") assert.match(await page.$eval(sheet,e=>e.textContent),/Centrale d’irrigation/);
        if(id==="fixture-fan"||id==="lamp")assert.match(await page.$eval(sheet,e=>e.textContent),/Puissance nominale/i);
        if(id==="climate"&&width===1280)await page.keyboard.press("Escape");
        else await tap(sheet+' button[aria-label="Retour aux effets"]');
        await page.waitForSelector(sheet,{hidden:true,timeout:9000});
        assert.equal(await page.$eval(tile,e=>e.getAttribute("aria-pressed")),"true");
        await page.waitForFunction(sel=>document.activeElement?.matches(sel),{timeout:5000},inspect);
      }
      assert.equal(await page.$$eval("dialog[open]",els=>els.length),1);
      await tap(menu+' button[aria-label="Fermer"]');
      await page.waitForSelector(menu,{hidden:true});
      const legacy=await open("far");
      await tap(legacy+' [data-zone-section="effects"]');
      await tap(legacy+' [data-zone-effect-device="module:SIM-CLIMATE-01"]');
      assert.match(await page.$eval(legacy+' [data-zone-effect-detail]',e=>e.textContent),/sans emplacement distinct/);
      assert.equal(await page.$(legacy+' [data-zone-effect-inspect]'),null);
      assert.equal(await page.evaluate(()=>window.__apiCalls.some(c=>c.method!=="GET")),false);
      if(width===844){
        await tap(legacy+' button[aria-label="Fermer"]');
        await page.waitForSelector(legacy,{hidden:true});
        await open("starter"); await tap(menu+' [data-zone-section="effects"]');
        await tap(menu+' [data-zone-effect-device="backup"]');
        await tap(menu+' [data-zone-effect-inspect="backup"]');
        await tap('dialog[data-warehouse-device-sheet="backup"][open] [data-device-move="backup"]');
        await page.waitForSelector('[data-fixture-placement]',{visible:true,timeout:9000});
        assert.equal(await page.$('dialog[open]'),null);
        assert.equal(await page.evaluate(()=>window.__apiCalls.some(c=>c.method!=="GET")),false);
      }
      console.log("Effets → fiche → même appareil",width,height,mode||"normal","OK");
      await page.close();
      continue;
    }
    for (const test of ["normal","broken",...(width===390?["low","unknown"]:[])]) {
      const broken=test==="broken";
      await page.goto(runtime.origin+"/?compact&"+test,{waitUntil:"domcontentloaded"});
      await page.waitForSelector("[data-warehouse-v4]", {timeout:10000});
      await page.waitForSelector('[data-room-equipment-id="climate"] image',{visible:true});
      const image=await page.$('[data-room-equipment-id="climate"] image');
      await image.evaluate(e=>e.scrollIntoView({block:"center"}));
      const r=await image.boundingBox();
      assert.equal(await page.$('[data-room-effect-cell]'),null);
      await page.touchscreen.tap(r.x+r.width*.5,r.y+r.height*.46);
      const dialog='dialog[data-warehouse-device-sheet="climate"][open]';
      await page.waitForSelector(dialog+' [data-device-grid="climate"]',{visible:true,timeout:10000});
      await page.waitForFunction((d,t)=>document.querySelector(d+" [data-equipment-wear]")?.textContent.includes(t),{timeout:10000},dialog,
        test==="unknown"?"Non renseignée":test==="low"?"5 %":test==="broken"?"0 %":"97,1 %");
      const meter=await page.$(dialog+' [role="meter"]');
      if(test==="unknown") assert.equal(meter,null,"Aucun zéro présenté comme une mesure");
      else {
        const value=Number(await meter.evaluate(e=>e.getAttribute("aria-valuenow")));
        assert.equal(Math.round(value*10)/10,broken?0:test==="low"?5:97.1);
        assert.equal(await meter.evaluate(e=>Number(e.getAttribute("aria-valuemax"))),100);
      }
      const detail=await page.$eval(dialog,e=>e.textContent);
      assert.match(detail,/0,90/);
      assert.match(detail,/Électricité non mesurée séparément/);
      assert(await page.$(dialog+" [data-equipment-consumption] svg"));
      assert.match(detail,/Meaco/);assert.match(detail,/Consommation/);assert.match(detail,/État et usure/);
      if(broken){assert.match(detail,/Aucun effet actuel/);assert.equal(await page.$(dialog+' [data-device-served-cell]'),null);}
      else{assert.match(detail,/0,75 % de rendement/);assert.equal(await page.$$eval(dialog+' [data-device-served-cell]',x=>x.length),3);}
      assert(await page.$eval(dialog,e=>e.scrollWidth<=e.clientWidth));
      if(width===390)await page.screenshot({path:resolve(out,`Fiche-meaco-${test}-390.png`)});
      console.log("Jauge et coût", width,height,test,"OK");
      await tap(dialog+' button[aria-label="Fermer"]');
      await page.waitForSelector(dialog,{hidden:true});
      assert.equal(await page.$('[data-room-effect-cell]'),null);
      assert.equal(await page.evaluate(()=>window.__apiCalls.filter(c=>c.method!=="GET").length),0);
    }
    if(process.argv.includes("--fiche")){
      console.log(`OK ${width} × ${height} : jauge, coût et ouverture au toucher`);
      await page.close();
      continue;
    }
    if(width===390||width===844){
      await page.goto(runtime.origin+"/?compact",{waitUntil:"domcontentloaded"});
      for(const [fixture,expected] of [
        ["control",/TrolMaster/],["fixture-fan",/puissance nominale/i],
        ["SIM-LOGISTICS-02",/Chargement du lyophilisateur/],["fixture-sas",/réduit de/],
      ]){
        const body='[data-device-body-hit="'+fixture+'"]';
        const chosen=await page.waitForSelector(body,{visible:true,timeout:12000});
        await chosen.evaluate(e=>e.scrollIntoView({block:"center"}));
        await tap(body);
        const opened='dialog[data-warehouse-device-sheet="'+fixture+'"][open]';
        await page.waitForSelector(opened,{visible:true,timeout:12000});
        assert.match(await page.$eval(opened,e=>e.textContent),expected);
        await tap(opened+' button[aria-label="Fermer"]');
        await page.waitForSelector(opened,{hidden:true});
      }
      const list='[data-plan-access-list]';
      if(!await page.$eval(list,e=>e.open))await tap(list+' > summary');
      const lamp=await page.waitForSelector(list+' button', {visible:true});
      assert(lamp);
      const n=await page.$$eval(list+' button',xs=>xs.findIndex(b=>b.textContent.includes("Éclairage ·")));
      if (n>=0) {
        const controls=await page.$$(list+' button');
        await controls[n].focus();await page.keyboard.press("Enter");
        const opened='dialog[data-warehouse-device-sheet="starter"][open]';
        await page.waitForSelector(opened,{visible:true,timeout:12000});
        assert.match(await page.$eval(opened,e=>e.textContent),/Puissance nominale/);
        await page.keyboard.press("Escape");await page.waitForSelector(opened,{hidden:true});
      } else throw Error("Éclairage absent de la liste");
      assert.equal(await page.evaluate(()=>window.__apiCalls.filter(c=>c.method!=="GET").length),0);
    }
    if(width===844){
      const cam='[data-grow-camera]';
      const d=id=>'dialog[data-warehouse-device-sheet="'+id+'"][open]';
      const position=async id=>{
        const sprite=await page.waitForSelector('[data-room-equipment-id="'+id+'"] image',{visible:true});
        await sprite.evaluate(e=>e.scrollIntoView({block:"center"}));
        const r=await sprite.boundingBox();
        return {x:r.x+r.width*.5,y:r.y+r.height*.46};
      };
      const inspectDrawn=async id=>{
        const {x,y}=await position(id);
        await page.touchscreen.tap(x,y);
        await page.waitForSelector(d(id)+' [data-device-grid="'+id+'"]',{visible:true,timeout:6000});
        assert.equal(await page.$$eval('dialog[open] [data-device-grid]',xs=>xs.length),1);
        await tap(d(id)+' button[aria-label="Fermer"]');
        await page.waitForSelector(d(id),{hidden:true});
      };
      await tap('[data-grow-zoom-in]');
      await page.waitForFunction(sel=>+document.querySelector(sel)?.dataset.zoom>1,{},cam);
      await inspectDrawn("climate"); await inspectDrawn("control");
      const {x,y}=await position("climate");
      const prior=await page.$eval(cam,e=>e.dataset.panX+' '+e.dataset.panZ);
      await page.touchscreen.touchStart(x,y);
      for(let i=1;i<=5;i++) await page.touchscreen.touchMove(x+i*7,y+i*4);
      await page.touchscreen.touchEnd();
      await page.waitForFunction((sel,prior)=>{
        const e=document.querySelector(sel);
        return e&&e.dataset.panX+' '+e.dataset.panZ!==prior;
      },{timeout:5000},cam,prior);
      assert.equal(await page.$('dialog[open]'),null,"Glisser n’ouvre ni fiche ni bac");
      await inspectDrawn("control");
      assert.equal(await page.evaluate(()=>window.__apiCalls.filter(c=>c.method!=="GET").length),0);
      console.log("Plan zoomé : toucher le dessin ouvre la bonne fiche, glisser déplace le plan, voisin toujours accessible.");
    }
    if(width===390||width===844){
      await page.goto(runtime.origin+"/?compact&move",{waitUntil:"domcontentloaded"});
      const startMove=async (id,hit)=>{
        await tap(hit);
        await tap('[data-device-move="'+id+'"]');
        await page.waitForSelector('[data-fixture-placement]',{visible:true,timeout:6000});
        assert.equal(await page.$('dialog[open]'),null);
      };
      for(const [id,hit] of [
        ["fixture-fan",'[data-device-body-hit="fixture-fan"]'],
        ["SIM-LOGISTICS-02",'[data-device-body-hit="SIM-LOGISTICS-02"]']
      ]){
        await startMove(id,hit);
        await tap('[data-fixture-cancel]');
        await page.waitForSelector('[data-fixture-placement]',{hidden:true});
      }
      const climate='[data-room-equipment-id="climate"] image';
      await startMove("climate",climate);
      const confirm='[data-warehouse-confirm-placement]';
      assert(await page.$eval(confirm,e=>e.disabled),"Un emplacement inchangé n’est pas à confirmer");
      const camera=await page.waitForSelector('[data-grow-camera]',{visible:true});
      await camera.evaluate(e=>e.scrollIntoView({block:"center"}));
      const points=await camera.evaluate(e=>Object.fromEntries([...e.querySelectorAll('[data-room-effect-coordinate]')].map(cell=>{
        const a=cell.getBoundingClientRect(),b=e.getBoundingClientRect();
        return [cell.dataset.roomEffectCoordinate,{x:a.left+a.width/2-b.left,y:a.top+a.height/2-b.top}];
      })));
      const choose=async(x,y)=>{
        const r=await camera.boundingBox(), point=points[x+','+y];
        assert(point,"Case visible dans le quadrillage initial");
        await page.touchscreen.tap(r.x+point.x,r.y+point.y);
      };
      await choose(3,2);
      await page.waitForFunction(()=>document.querySelector('[aria-label="Confirmer un emplacement"]')?.textContent.includes("hors des zones de culture"),{timeout:5000});
      assert(await page.$eval(confirm,e=>e.disabled));
      await choose(2,2);
      await page.waitForFunction(sel=>!document.querySelector(sel)?.disabled,{timeout:5000},confirm);
      assert.match(await page.$eval('[data-room-equipment-preview]',e=>e.textContent),/3 → 4 m²/);
      if(width===844) await page.screenshot({path:resolve(out,"Deplacement-clim-844.png")});
      assert.equal(await page.evaluate(()=>window.__requests.length),0);
      await tap(confirm);
      await page.waitForSelector('[data-warehouse-plan-review]',{visible:true});
      assert.equal(await page.evaluate(()=>window.__requests.length),0);
      await tap('[data-warehouse-plan-review] [data-warehouse-action="save"]');
      await page.waitForFunction(()=>window.__snapshot.revision===2,{timeout:9000});
      const saved=await page.evaluate(()=>({device:window.__snapshot.state.roomEquipment.find(x=>x.id==="climate"),
        zones:window.__snapshot.state.zones.length,cash:window.__snapshot.cashCents,writes:window.__requests.length}));
      assert.deepEqual(saved,{device:{id:"climate",code:"SIM-CLIMATE-UNIT-01",x:2,y:2,assetId:"local-ac"},zones:2,cash:1500000,writes:1});
      console.log("Déplacement depuis la fiche :",width,height,"case occupée refusée, 3 → 4 m², confirmation explicite, même appareil, aucun débit (sauvegarde fictive).");
    }
    console.log("Fiche ouverte au toucher sur l’illustration",width,height);
    await page.close();
    console.log(`OK ${width} × ${height} : parcours contrôlé, service fictif`);
  }
} finally { await browser?.close(); await server?.close(); await rm(fixture,{force:true}); }
