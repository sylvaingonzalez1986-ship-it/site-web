/** Render the real readout and intervention picker with a deterministic test save. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer, transformWithOxc } from "vite";
import puppeteer from "puppeteer-core";

const output="output/kq-soin-releve";
await mkdir(output,{recursive:true});
const entries = {
  "scenario": `
    import React from "react";
    import {createRoot} from "react-dom/client";
    import {KqLivingIncidentPanel} from "/src/components/placard/KqLivingIncidentPanel";
    import {KqIncidentTreatment} from "/src/components/placard/KqIncidentTreatment";
    import {KqWarehouseStationLinks} from "/src/components/placard/KqWarehouseStationLinks";
    import {KqRoomEquipmentLifeCard} from "/src/components/placard/KqRoomEquipmentLifeCard";
    import {KqWarehousePostHarvest} from "/src/components/placard/KqWarehousePostHarvest";
    import {KqPrintedArt,KqEstranArt} from "/src/components/placard/KqPrintedArt";
    import {startKqGame} from "/src/lib/kanab-quest-game";
    import {createKqWarehouseEmpty,createKqWarehouseStarter,getKqWarehouseQuote,getKqWarehouseRunSnapshot} from "/src/lib/kanab-quest-warehouse";
    import {createKqIncidentState,seedKqIncident,advanceKqIncidents,queueKqIncidentIntervention} from "/src/lib/kanab-quest-incidents";
    import {publicKqIncidentRun} from "/src/lib/kanab-quest-incident-run";
    import "/src/components/placard/kq-estran.css";
    const base=createKqWarehouseStarter();
    const zone={...base.zones[0],id:"bac-fictif",name:"Bac témoin",width:1,height:1};
    const warehouse=getKqWarehouseRunSnapshot(getKqWarehouseQuote({...base,zones:[zone]}).nextState,0,zone.id);
    const game=startKqGame(500,{warehouse,careInvestigations:true});
    const started=seedKqIncident(createKqIncidentState(3),{id:"indice-fixture",zoneId:zone.id,cause:"SCIARIDS",day:3});
    const before=advanceKqIncidents(started,8,[]);
    const effect=queueKqIncidentIntervention(before,{id:"soin-fixture",incidentId:"indice-fixture",action:"CARE-STRATIOLAELAPS",roll:"critical"});
    const state=publicKqIncidentRun({...game,stageIndex:2,incidentVersion:1,incidentSimulation:advanceKqIncidents(effect,15,[])});
    window.__state=state.incidentView;
    const reserve={cashCents:10000,inventory:{"CARE-STRATIOLAELAPS":4},prices:{}};
    const sector={zoneId:zone.id,x:0,y:0};
    const station={stationId:"centrale-fixture",runtimeSeconds:56,capacityLitres:60,remainingLitres:0,recipe:null,productCode:null,inputDoses:0,injectorInstalled:true,preparationWorkHours:0,status:"empty",x:2,y:3,nextAt:null};
    const network={cashCents:10000,lineUnitsOwned:0,lineUnitsAvailable:0,linePriceCents:100,spareInjectors:0,nutritionDosesAvailable:0,nutritionStock:{"WAREHOUSE-NUTRITION-BASE":0,"WAREHOUSE-NUTRITION-SUPPLEMENT":0},nutritionReserved:{"WAREHOUSE-NUTRITION-BASE":0,"WAREHOUSE-NUTRITION-SUPPLEMENT":0},stations:[station],zones:[],cycles:[],history:[]};
    const broken={...station,stationId:"centrale-en-panne",status:"broken",remainingLitres:58,recipe:"water"};
    const otherZone={...zone,id:"zone-garde-courant",name:"Bac alimenté"};
    const stoppedNeed={zoneId:zone.id,runId:"temoin",waterPercent:40,targetPercent:60,status:"care",pending:null,nutritionAvailable:0};
    const noOp=()=>{};
    const cooler="SIM-STORAGE-CLIMATE-01";
    const postBase=createKqWarehouseEmpty();
    const postPlan=getKqWarehouseQuote({...postBase,postHarvestLayout:1,dryingApplianceLayout:1,
      dryingClimate:{heat:false,dehumidify:false,airflow:true,temperatureC:18},storageClimateCode:cooler,
      serviceZones:[
        {id:"rack-tour",name:"Filet",kind:"drying",deviceCode:"SJ-DRYIT90",x:1,y:1,width:1,height:1},
        {id:"witness-fan",name:"Ventilation",kind:"drying",deviceCode:"KQ-DRY-FAN",x:2,y:1,width:1,height:1},
        {id:"witness-storage",name:"Stock",kind:"storage",deviceCode:"LP-SUPER-1L",x:1,y:1,width:1,height:1}
      ]},postBase).nextState;
    const postProps={state:postPlan,serviceReadout:{drying:{"witness-fan":3600},storage:{code:cooler,seconds:7200},
      assets:{"dry:witness-fan":{assetId:"11111111-2222-4333-8444-555555555555",paidCents:3990},
        ["storage:"+cooler]:{assetId:"22222222-3333-4444-8555-666666666666",paidCents:39500}}},
      disabled:false,onPlaceDevice:noOp,onEditZone:noOp,onUpgradeZone:noOp,onSetStorageClimate:noOp,roomControls:true,view:"room"};

    const worn={assetId:"pompe-temoin",revision:0,usedSeconds:15768000,remainingSeconds:0,usableSeconds:15768000,operational:false,repairCents:8333,cashCents:25000};
    const repaired={...worn,revision:1,usedSeconds:0,remainingSeconds:2628000,usableSeconds:2628000,operational:true,paidCents:8333,cashCents:16667};
    const repeat={command:null,debits:0};
    const adapter={read:async()=>worn,repair:async(command)=>{
      if(!repeat.command){repeat.command=command;repeat.debits++;throw new Error("Réponse perdue (témoin)");}
      if(repeat.command.requestKey!==command.requestKey) throw new Error("Demande différente");
      return repaired;
    }};
    function Fixture() {
      const [located, setLocated] = React.useState("");
      const [manual, setManual] = React.useState(false);
      const [fixed,setFixed] = React.useState(false);
      const onReport=React.useCallback(report=>{if(report.paidCents!==undefined)setFixed(true)},[]);
      const pump=fixed?{...broken,status:"ready"}:broken;
      return <KqEstranArt><main data-kq-skin="estran"><header><KqPrintedArt kind="help-care"/>Soins et irrigation</header>
        <KqLivingIncidentPanel view={state.incidentView} canAct busy={false} onAct={async()=>{throw new Error("Action fictive");}}
          labelSector={()=>zone.name} labelZone={zone.name}
          renderTreatment={()=><KqIncidentTreatment state={state} sector={sector} target="Bac témoin" reserve={reserve} loading={false}
          reserveError="" disabled={false} onLoad={noOp} onApply={async()=>{throw new Error("Aucun soin réel autorisé");}}/>}/>
        <KqWarehouseStationLinks {...{station,network,zones:[zone],needs:[],zoneLabel:()=>zone.name,locked:false,canPlace:true,
          cashCents:10000,register:{busy:false,uncertain:false},onTargets:noOp,onAct:async()=>false,onMove:noOp,
          onInspect:setLocated,onRestock:noOp,onPickZone:noOp,onManualWater:noOp,onManualNutrition:noOp,onKeepStation:noOp}}/>
        <p data-fixture-location={located}>{located ? "Centrale sélectionnée sur le plan" : ""}</p>
        <KqWarehouseStationLinks {...{station:pump,network:{...network,stations:[pump],zones:[{zoneId:zone.id,stationId:pump.stationId,status:"connected",route:null,programEnabled:false,powerBlocked:fixed},
            {zoneId:otherZone.id,stationId:pump.stationId,status:"connected",route:null,programEnabled:false}]},maintenance:<KqRoomEquipmentLifeCard assetId="pompe-temoin" adapter={adapter} disabled={false} buttonClass="" onReport={onReport} pump/>,zones:[zone,otherZone],needs:[stoppedNeed,{...stoppedNeed,zoneId:otherZone.id}],zoneLabel:key=>key===zone.id?zone.name:otherZone.name,locked:false,canPlace:true,
          cashCents:10000,register:{busy:false,uncertain:false},onTargets:noOp,onAct:async()=>false,onMove:noOp,
          onInspect:noOp,onRestock:noOp,onPickZone:noOp,onManualWater:()=>setManual(true),onManualNutrition:noOp,onKeepStation:noOp}}/>
        {manual && <p data-manual-choice>Soin manuel ouvert</p>}
        {fixed && <p data-repair-cost={repeat.debits}>83,33 €</p>}
        <KqWarehousePostHarvest {...postProps} kind="drying"/>
        <KqWarehousePostHarvest {...postProps} kind="storage"/>
      </main></KqEstranArt>;
    }
    createRoot(document.getElementById("root")).render(<Fixture/>);
  `,
  "image-fixture": 'import React from "react";export default function Image({src,...props}){return <img src={src} {...props}/>;}',
};
const server=await createServer({configFile:false,envDir:false,
  resolve:{alias:{"@":resolve("src")}}, server:{host:"127.0.0.1",port:3733,strictPort:true,hmr:false,watch:null},
  plugins:[{name:"kq-soin-releve",enforce:"pre",
    resolveId(id){if(id==="next/image")return "\0image-fixture";if(id in entries)return "\0"+id},
    async load(id){const code=entries[id.slice(1)];if(id.startsWith("\0")&&code)return (await transformWithOxc(code,id+".tsx",{lang:"tsx",jsx:{runtime:"automatic"}})).code},
    configureServer(vite){vite.middlewares.use((req,res,next)=>{
      if(req.url!=="/")return next();res.setHeader("Content-Type","text/html");
      res.end('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Soins · scénario fictif</title><style>body{margin:0;color:#122f2c;background:#f7efdb}main{padding:10px;font:16px/1.35 system-ui}header{font-weight:bold;display:flex;align-items:center;gap:8px}main button{min-height:44px}</style><div id="root"></div><script type="module" src="/@id/__x00__scenario"></script>');
    });}
  }]});
const origin="http://127.0.0.1:3733";
let browser;
const results=[];
try {
  await server.listen();
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
  for(const [width,height] of [[320,760],[390,844],[667,375],[844,390],[1440,900]]){
    const page=await browser.newPage(),errors=[];
    await page.setViewport({width,height,hasTouch:width<1000,isMobile:width<1000});
    await page.setRequestInterception(true);
    page.on("request",r=>void(r.url().startsWith(origin)||r.url().startsWith("data:")?r.continue():r.abort()));
    page.on("pageerror",error=>errors.push(String(error)));
    await page.goto(origin,{waitUntil:"domcontentloaded"});
    const effect=await page.waitForSelector("[data-incident-followup]",{visible:true,timeout:60000});
    assert.match(await effect.evaluate(e=>e.innerText),/Menace toujours présente/);
    assert.ok(await effect.evaluate(e=>e.getBoundingClientRect().bottom<=document.querySelector('[data-incident-category="pbi"]').getBoundingClientRect().top));
    assert.match(await effect.evaluate(e=>e.textContent),/a freiné/);
    assert.match(await page.$eval("[aria-label='Bilan du soin']",e=>e.textContent),/signes restent actifs/);
    const pick=await page.waitForSelector('[data-incident-category="pbi"]');
    assert.match(await pick.evaluate(e=>e.textContent),/1 produit en réserve/);
    if(width<1000)await pick.tap();else await pick.click();
    assert.match(await page.$eval('[data-incident-product="CARE-STRATIOLAELAPS"]',e=>e.textContent),/4 lâchers en réserve/);
    const locate = async selector => {
      const button=await page.waitForSelector(selector,{visible:true});
      if(width<1000) await button.tap();else await button.click();
    };
    assert.match(await page.$eval("[data-irrigation-runtime]",e=>e.textContent),/5 min 36 s de jeu/);
    await locate("[data-irrigation-equipment]>summary");
    const targets=await page.$$('[data-station-links="centrale-fixture"] [data-irrigation-equipment] button');
    for(const target of targets) if(await target.evaluate(e=>e.textContent.trim()==="Repérer sur le plan")){
      if(width<1000) await target.tap(); else await target.click();
    }
    await page.waitForSelector('[data-fixture-location="centrale-fixture"]',{visible:true});
    const stopped='[data-station-links="centrale-en-panne"]';
    assert.match(await page.$eval(stopped,e=>e.textContent),/Centrale en panne/);
    assert.match(await page.$eval(stopped,e=>e.textContent),/58\s*\/\s*60 L/);
    assert.equal(await page.$(stopped+" [data-irrigation-cycle]"),null);
    const fallback=await page.$eval(stopped+" [data-primary]",e=>e.textContent);
    assert.equal(fallback.trim(),"Arroser à la main");
    await locate(stopped+" [data-primary]");
    await page.waitForSelector("[data-manual-choice]",{visible:true});
    const fix=stopped+" [data-room-life-repair]";
    assert.match(await page.$eval(fix,e=>e.textContent),/83,33/);
    await locate(fix);
    await page.waitForFunction(sel=>document.querySelector(sel)?.textContent.includes("Vérifier la réparation"),{},fix);
    await locate(fix);
    await page.waitForSelector("[data-repair-cost='1']",{visible:true});
    assert.match(await page.$eval(stopped+" [data-room-life-feedback]",e=>e.textContent),/Réparation confirmée/);
    assert.ok(await page.$(stopped+" [data-irrigation-cycle]"));
    const powerChoices=await page.$$eval(stopped+" label",labels=>labels.flatMap(label=>{
      const control=label.querySelector("input[type=checkbox]");
      return control?[{text:label.textContent,disabled:control.disabled}]:[];
    }));
    assert.ok(powerChoices.some(x=>x.text.includes("hors tension pour ce bac")&&x.disabled));
    assert.ok(powerChoices.some(x=>x.text.includes("Bac alimenté")&&!x.disabled));
    await locate("[data-dryer-equipment-details]>summary");
    await locate("[data-storage-climate-details]>summary");
    assert.match(await page.$eval('[data-postharvest-service="drying"]',e=>e.textContent),/Service relevé : 6 h de jeu.*cet exemplaire/);
    assert.match(await page.$eval('[data-postharvest-service="storage"]',e=>e.textContent),/12 h de jeu.*cet exemplaire/);
    const state=await page.evaluate(()=>({day:window.__state.day,loss:window.__state.impact,overflow:document.documentElement.scrollWidth>innerWidth}));
    assert.equal(state.overflow,false);
    assert.deepEqual(errors,[]);
    await page.screenshot({path:`${output}/soins-${width}.png`,fullPage:true});
    results.push({width,height,...state,stationCallback:"centrale-fixture"});
    await page.close();
  }
}finally{
  await browser?.close();
  await server.close();
  await writeFile(output+"/preuve.json",JSON.stringify(results,null,2));
}
