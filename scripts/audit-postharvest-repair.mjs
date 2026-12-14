// Local UI witness, not a proof of SQL settlement or a real balance.
// KQ_CHROME=/path/to/chrome node scripts/audit-postharvest-repair.mjs
import { mkdir,readFile,writeFile } from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=resolve("output/repair-postharvest");
await mkdir(dir,{recursive:true});
const wrapper=(await readFile("scripts/audit-placard-warehouse-v4.mjs","utf8"))
  .split("if(process.argv.includes('--preview'))")[0]
  .replace("'output/warehouse-v4'","'output/repair-postharvest'")
  .replace("?? 3248","?? 3879")
  .replace("root, configFile: false",`root, define:{"process.env.NEXT_PUBLIC_KQ_ROOM_LIFE_SANDBOX":JSON.stringify("1")}, configFile: false`)
  .replace("export default function Link","export const useLinkStatus=()=>({pending:false}); export default function Link")
  .replace("if(req.url?.split('?')[0]!=='/')return next();","if(!['/','/arene/placard'].includes(req.url?.split('?')[0]))return next();")
  .replace("import {KqWarehouse} from '/src/components/placard/KqWarehouse';","import {KqWarehouseEntry as KqWarehouse} from '/src/components/placard/KqWarehouseEntry';")
  .replace('createKqWarehouseStarter,getKqWarehouseQuote','createKqWarehouseStarter,createKqWarehouseEmpty,getKqWarehouseQuote')
  .replace('<KqWarehouse embedded=', '<KqWarehouse initialSection={query.get("section")??"equipment"} roomEquipmentTrial workspaceNavigation embedded=')
  .replace('    window.__requests=[];', `
    const cooler="SIM-STORAGE-CLIMATE-01", empty=createKqWarehouseEmpty();
    const dry="11111111-2222-4333-8444-555555555555",store="22222222-3333-4444-8555-666666666666";
    const fan="dry:witness-fan", ac="storage:"+cooler;
    const plan=getKqWarehouseQuote({...empty,postHarvestLayout:1,dryingApplianceLayout:1,
      dryingClimate:{heat:false,dehumidify:false,airflow:true,temperatureC:18},storageClimateCode:cooler,
      serviceZones:[
        {id:"rack-tour",name:"Filet",kind:"drying",deviceCode:"SJ-DRYIT90",x:1,y:1,width:1,height:1},
        {id:"witness-fan",name:"Ventilation",kind:"drying",deviceCode:"KQ-DRY-FAN",x:2,y:1,width:1,height:1},
        {id:"witness-storage",name:"Stock",kind:"storage",deviceCode:"LP-SUPER-1L",x:1,y:1,width:1,height:1}
      ]},empty).nextState;
    const assets={[fan]:{assetId:dry,paidCents:3990,failed:true,seconds:10512000},[ac]:{assetId:store,paidCents:39500,failed:true,seconds:10512000}};
    const sample=sessionStorage.getItem('scenario');
    const fresh='33333333-4444-4555-8666-777777777777';
    window.__snapshot={...window.__snapshot,state:plan,cashCents:sample==="poor"?1:60000,stockGrams:0,activeRuns:[],completedRuns:[],
      postHarvestService:{drying:{"witness-fan":10512000},storage:{code:cooler,seconds:10512000},assets:sample==="legacy"?{}:assets}};
    window.__commands=[];window.__reads=[];window.__debits=[];window.__requests=[];`)
  .replace("      if(String(url)!=='/api/arena/placard/warehouse')",`
      if(String(url).startsWith("/api/arena/placard/warehouse/room-life")){
        const body=init.body && JSON.parse(init.body);
        const id=body?.assetId??new URL(url,location.href).searchParams.get("asset");
        const slot=id==="postharvest:"+assets[fan].assetId?fan:id==="postharvest:"+assets[ac].assetId?ac:null;
        if(body && window.__receipts[body.requestKey]){window.__commands.push(body);return Response.json(window.__receipts[body.requestKey]);}
        if(!slot)return Response.json({error:"Identifiant refusé"},{status:404});
        const entry=assets[slot], cost=sample==="free"?0:slot===fan?1330:13167;
        const deviceCents=slot===fan?3990:39500, installationCents=slot===fan?599:5925, creditCents=slot===fan?300:0;
        const priceCents=deviceCents+installationCents,costCents=priceCents-creditCents;
        const report=()=>({assetId:id, replacement:entry.failed ? {priceCents,deviceCents,installationCents,costCents,creditCents}:undefined,revision:entry.failed?4:5, remainingSeconds:entry.failed?0:2628000,
          usedSeconds:entry.failed?10512000:0,usableSeconds:entry.failed?10512000:2628000,
          operational:!entry.failed,cashCents:window.__snapshot.cashCents,repairCents:cost});
        if(!body){window.__reads.push(id);return Response.json(sample==="wrong"?{...report(),assetId:"wrong"}:report());}
        window.__commands.push(body);

        if(body.operation==="replace"){
          if(body.expectedCostCents!==costCents||body.expectedCreditCents!==creditCents||body.revision!==4||!entry.failed||costCents>window.__snapshot.cashCents)
            return Response.json({error:"Devis neuf périmé."},{status:409});
          window.__debits.push(costCents);window.__snapshot.cashCents-=costCents;
          assets[slot]={assetId:fresh,paidCents:deviceCents-creditCents,failed:false,seconds:0};
          const receipt={assetId:'postharvest:'+fresh,replacedAssetId:id,creditCents,paidCents:costCents,revision:0,requestKey:body.requestKey,
            remainingSeconds:10512000,usableSeconds:10512000,usedSeconds:0,operational:true,cashCents:window.__snapshot.cashCents,repairCents:null};
          window.__receipts[body.requestKey]=receipt;
          if(sample==="newLost")return Response.json({...receipt,replacedAssetId:"wrong"});
          return Response.json(receipt);
        }
        if(sample==="expired"||body.revision!==4||body.expectedCostCents!==cost||!entry.failed||cost>window.__snapshot.cashCents)
          return Response.json({error:"Devis périmé."},{status:409});
        window.__debits.push(cost);window.__snapshot.cashCents-=cost;entry.failed=false;
        window.__receipts[body.requestKey]={...report(),paidCents:cost};
        if(sample==="lost")throw new Error("Perte après validation, uniquement dans le témoin");
        return Response.json(window.__receipts[body.requestKey]);
      }
      if(String(url)!=='/api/arena/placard/warehouse')`);
const tests=`
const chrome=process.env.KQ_CHROME||Launcher.getInstallations()[0];
const browser=await puppeteer.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-gpu']});
const results=[];
try {
for (const [width,height,room,sample] of [[667,375,'drying','newLost'],[844,390,'storage','new'],[667,375,'drying','lost'],[844,390,'storage','paid'],[390,844,'drying','free'],[320,568,'storage','poor'],[844,390,'storage','legacy'],[667,375,'drying','expired'],[1280,800,'storage','wrong']]){
  const page=await browser.newPage();
  page.setDefaultTimeout(16000);
  await page.setViewport({width,height,hasTouch:width<1000,isMobile:width<1000,deviceScaleFactor:1});
  await page.setRequestInterception(true);
  page.on("request",r=>/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/")?r.abort():r.continue());
  page.on("pageerror",e=>console.log(e.message.slice(0,200)));
  page.on("console",m=>{if(m.type()==="error"&&!m.text().includes("404"))console.log(m.text().slice(0,170))});
  await page.evaluateOnNewDocument(value=>{sessionStorage.setItem("scenario",value);window.process={env:{}}},sample);
  const shot=async n=>page.screenshot({path:output+'/'+width+'-'+room+'-'+sample+'-'+n+'.png'});
  const press=async selector=>{
    const button=await page.waitForSelector(selector,{visible:true});
    await button.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
    await new Promise(r=>setTimeout(r,140));
    const hit=await button.evaluate(e=>{const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return [e.contains(document.elementFromPoint(x,y)),x,y,r.width,r.height]});
    assert(hit[0], selector+' : centre inaccessible '+JSON.stringify(hit));
    if(width<1000)await page.touchscreen.tap(hit[1],hit[2]);
    else{await button.focus();await page.keyboard.press('Enter')}
  }
  try{
    await page.goto(origin+'/arene/placard?view=workshop',{waitUntil:'domcontentloaded'});
    await press('a[data-farm-room="'+room+'"]');
    const fanControl='[data-drying-control=airflow]';
    const fold=room==="drying"?'[data-dryer-equipment-details]':'[data-storage-climate-details]';
    const buying=sample.startsWith('new');
    if(buying){
      await press('[data-postharvest-navigation] button:last-child');
      await press('[data-postharvest-inspect]');
    }else await press(fold+' > summary');
    if(room==='drying')assert.equal(await page.$eval(fanControl,e=>e.disabled),true);
    const life=fold+' [data-postharvest-life]';
    if(!buying)assert.deepEqual(await page.evaluate(()=>window.__reads),[]);
    if(sample==='legacy'){assert.equal(await page.$(life),null);results.push({room,sample,width});continue}
    if(room==='storage'){
      const active=fold+' [data-storage-climate-current]';
      assert.equal(await page.$eval(active,e=>e.dataset.monthlyCents),'0');
      assert.match(await page.$eval(active,e=>e.innerText),/consommation arrêtée/);
    }
    if(!buying)await press(life+' > summary');
    const repair=life+' [data-room-life-repair]',feedback=life+' [data-room-life-feedback]';
    if(buying){
      const quote=life+' [data-postharvest-new-quote]',replace=life+' [data-postharvest-replace]';
      await press(quote);await press(life+' [data-postharvest-cancel]');
      assert.deepEqual(await page.evaluate(()=>window.__commands),[]);
      await press(quote);
      const offer=await page.$eval(life+' [data-postharvest-new]',e=>e.innerText);
      assert.match(offer,/en réserve/);assert.match(offer,room==='drying'?/42,89/:/454,25/);
      if(room==='drying')assert.match(offer,/Crédit déduit/);
      await shot('neuf');
      await press(replace);
      if(sample==='newLost'){
        await page.waitForFunction(s=>document.querySelector(s)?.innerText.includes('Vérifier'),{},replace);
        assert.equal(await page.$eval(repair,e=>e.disabled),true);
        await press(life+' > summary');await press(life+' > summary');await press(replace);
      }
      await page.waitForFunction(()=>document.querySelector('[data-warehouse-save-notice]')?.innerText.includes('Remplacement confirmé'));
      await page.waitForSelector('[data-postharvest-life="33333333-4444-4555-8666-777777777777"]');
      await shot('recu');
    }else if(sample==='wrong'){
      await page.waitForSelector(feedback);assert.equal(await page.$(repair),null);
    }else{
      const target=await page.waitForSelector(repair,{visible:true});await target.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
      const text=await page.$eval(life,e=>e.innerText);
      assert.match(text,/6 mois de jeu/);assert.match(text,/Prix payé/);
      assert.match(text,sample==='free'?/gratuit/:room==='drying'?/13,30/:/131,67/);await shot('devis');
      if(sample==='poor'){
        assert.equal(await target.evaluate(e=>e.disabled),true);assert.match(text,/Il manque/);
      }else{
        await press(repair);
        await page.waitForSelector(feedback,{visible:true});
        if(sample==='expired'){assert.match(await page.$eval(feedback,e=>e.innerText),/périmé/)}
        else{
          if(sample==='lost'){
            await page.waitForFunction(s=>document.querySelector(s)?.innerText.includes('Vérifier'),{},repair);
            await press(life+' > summary');await press(life+' > summary');await press(repair);
          }
          await page.waitForFunction(s=>document.querySelector(s)?.innerText.includes("Service restant"),{},life);
          await page.waitForFunction(s=>!document.querySelector(s),{},room==="drying"?"[data-dryer-fault]":"[data-storage-fault]");
          if(room==='drying')assert.equal(await page.$eval(fanControl,e=>e.disabled),false);
          await shot('recu');
        }
      }
    }
    const result=await page.evaluate(()=>({commands:window.__commands,reads:window.__reads,debits:window.__debits,cash:window.__snapshot.cashCents,
      failures:Object.values(window.__snapshot.postHarvestService.assets).map(o=>o.failed)}));
    const cost=buying?(room==='drying'?4289:45425):sample==='free'?0:room==='drying'?1330:13167;
    const success=buying||['paid','free','lost'].includes(sample);
    assert.deepEqual(result.debits,success?[cost]:[]);
    assert.equal(result.cash,60000-(success?cost:0)-(sample==='poor'?59999:0));
    assert.deepEqual(result.failures,[!success||room!=='drying',!success||room!=='storage']);
    if(sample==='lost'||sample==='newLost'){assert.equal(result.commands.length,2);assert.deepEqual(result.commands[0],result.commands[1]);}
    if(result.commands.length){assert.equal(result.commands[0].assetId,'postharvest:'+(room==='drying'?'11111111-2222-4333-8444-555555555555':'22222222-3333-4444-8555-666666666666'))}
    results.push({room,sample,width,...result});
    console.log("OK",room,sample,width);
  }catch(e){console.error(room,sample,width,(await page.evaluate(()=>document.body.innerText)).slice(0,710));await shot('error');throw e}
  finally{await page.close()}
}
await writeFile(output+'/results.json',JSON.stringify(results,null,2));
}finally{await browser.close();await server.close()}
`;
const worker=resolve(dir,'witness.mjs');
await writeFile(worker,wrapper+tests);
await import(pathToFileURL(worker).href);
