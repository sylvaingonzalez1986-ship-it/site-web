import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {installWarehouseCareFixture} from './warehouse-care-fixture.mjs';

export async function connectCareRegister(page, {network = false} = {}) {
  const register = await createCareRegister({captureWindow:!network, network});
  const revisions = new Map();
  await page.exposeFunction('careRegister', async (scenario, snapshot, command) => {
    await register.seed(scenario, snapshot, network ? 40 : 0);
    if (network && snapshot.revision > (revisions.get(scenario) ?? 1)) {
      await register.db.transaction(async tx => {
        const owner = register.owners.get(scenario);
        await tx.query('UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1', [owner, snapshot.state]);
        await tx.query('UPDATE kq_equipment_wallets SET cash_cents=$2 WHERE user_id=$1', [owner, snapshot.cashCents]);
      });
      revisions.set(scenario, snapshot.revision);
    }
    return register.request(scenario, command);
  });
  return register;
}

export async function createCareRegister({captureWindow = false, network = false} = {}) {
  const db = new PGlite();
  try {
    await installWarehouseCareFixture(db, {network});
  } catch (error) {
    await db.close();
    throw error;
  }
  const owners = new Map();
  const seeds = new Map();
  function seed(scenario, snapshot, nutritionStock = 0) {
    if (!seeds.has(scenario)) {
      const owner = randomUUID();
      const pending = db.transaction(async tx => {
        await tx.query('INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,$2)',[owner,snapshot.cashCents]);
        await tx.query('INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)',[owner,snapshot.state]);
        const nutritionUnits = `{[0,${nutritionStock})}`;
        if (nutritionStock > 0) {
          await tx.query("INSERT INTO kq_warehouse_input_stock(user_id,code,quantity,issued,remaining_units) VALUES($1,'WAREHOUSE-NUTRITION-BASE',$2,$2,$3)",
            [owner,nutritionStock,nutritionUnits]);
        }
        for (const run of snapshot.activeRuns) {
          const zone=snapshot.state.zones.find(z=>z.id===run.zoneId);
          await tx.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at) VALUES($1,$2,$3,$4,now()-interval '2 hours')",
            [run.runId,owner,zone.id,{stageIndex:run.stageIndex,phase:run.phase, warehouse:{activeAreaM2:zone.width*zone.height,preparationVersion:1},
              warehousePreparations:{[zone.id]:{used:{}}}}]);
          if (nutritionStock > 0) {
            await tx.query("INSERT INTO kq_warehouse_run_inputs(run_id,code,reserved,consumed,seed_units) VALUES($1,'WAREHOUSE-NUTRITION-BASE',0,0,$2)",
              [run.runId,nutritionUnits]);
          }
        }
      }).then(() => owners.set(scenario, owner)).catch(error => {
        seeds.delete(scenario);
        throw error;
      });
      seeds.set(scenario, pending);
    }
    return seeds.get(scenario);
  }
  async function request(scenario, command) {
    const owner = owners.get(scenario);
    if (!owner) return {status:409,body:{error:'Scénario de démonstration à initialiser.'}};
    try {
      const result=await db.query('SELECT rpc_kq_warehouse_care_orders($1,$2) AS body',[owner,command]);
      const body=result.rows[0].body;
      if (captureWindow && scenario==='manuel' && command?.action==='enqueue') {
        // Keep the quoted departure and actual arrival times. Allow the
        // disposable browser fixture to capture software WebGL and reload.
        const kept=await db.query("UPDATE kq_warehouse_cleaning_work SET ends_at=greatest(ends_at,now()+interval '90 seconds') WHERE user_id=$1 AND care_status='active' AND EXISTS(SELECT 1 FROM kq_warehouse_cleaning_work WHERE user_id=$1 AND care_status='queued') RETURNING request_key",[owner]);
        assert.equal(kept.rows.length,1,'Une mission active et une mission en attente');
      }
      return {status:200,owner,body};
    } catch(e) { return {status:409,owner,body:{error:e.message}}; }
  }
  return {db,owners,seed,request};
}

export async function checkCareJourney({page,origin,output,width,checks,db,owners}) {
  await page.bringToFront();
  if(width===1440) await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}]);
  await page.goto(origin+'/?compact&scenario=manuel',{waitUntil:'domcontentloaded'});
  const panel='[data-warehouse-care-orders]';
  const hasText=(sel,txt)=>page.waitForFunction((s,t)=>document.querySelector(s)?.textContent.includes(t),{},sel,txt);
  const clickText=async(sel,text)=>{
    const h=await page.waitForFunction((s,t)=>[...document.querySelectorAll(s)].find(el=>el.textContent.trim()===t && !el.disabled),{},sel,text);
    await h.asElement().click(); await h.dispose();
  };
  await hasText(panel,'2 cultures ont besoin');
  assert.equal(await page.evaluate(()=>window.__snapshot.state.stationPlacements.length),0);
  await clickText(panel+' button','S’en occuper');
  await clickText(panel+' button','Vérifier l’ordre');
  await hasText('[data-care-order-quote]','Envoyer mon personnage');
  await page.$eval('[data-care-order-quote]',n=>n.scrollIntoView({block:'center'}));
  await page.screenshot({path:resolve(output,'ordre-groupe-'+width+'.png')});
  const actor = '[data-grow-actor="player"]';
  const map = '[data-warehouse-iso-map]';
  if (width===1440) await page.$eval(actor,node=>{
    window.__carePoseTrace=[];
    const record=()=>{const data={state:node.dataset.actorState,target:node.dataset.actorTarget,
      motion:document.querySelector('[data-grow-motion]')?.dataset.growMotion};
      if (JSON.stringify(window.__carePoseTrace.at(-1))!==JSON.stringify(data)) window.__carePoseTrace.push(data);};
    new MutationObserver(record).observe(node,{attributes:true,attributeFilter:['data-actor-state','data-actor-target']});
    record();
  });
  await clickText(panel+' button','Envoyer mon personnage');
  await hasText(panel,'déplacement');
  if(width===1440){
    await page.$eval(map,node=>node.scrollIntoView({block:'center',behavior:'instant'}));
    await page.waitForFunction(()=>window.__carePoseTrace.some(p=>p.state==='walking' && p.target==='est'),
      {polling:100,timeout:45000}).catch(async error=>{
        throw new Error(error.message+' · '+JSON.stringify(await page.evaluate(()=>window.__carePoseTrace)));
      });
  }
  await clickText(panel+' button','Voir les soins');
  await page.waitForSelector('[data-care-mission-status="queued"]');
  if(width===1440){
    await page.waitForFunction(panel => document.activeElement === document.querySelector(panel+' h3'),{},panel);
    await page.$eval(map, node=>node.scrollIntoView({block:'center',behavior:'instant'}));
    await page.waitForSelector('[data-grow-motion="running"]');
    await page.waitForSelector(actor+'[data-actor-state="water"]',{timeout:40000});
    await hasText(panel,'Intervention en cours');
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 350)));
    const clip = await page.evaluate((panel, map) => {
      const a=document.querySelector(panel).getBoundingClientRect();
      const b=document.querySelector(map).getBoundingClientRect();
      const left=Math.min(a.left,b.left), right=Math.max(a.right,b.right);
      return {x:left+scrollX,y:a.top+scrollY,width:right-left,height:b.bottom-a.top};
    },panel,map);
    await page.screenshot({path:resolve(output,'personnage-arrose.png'),clip});
  }
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(s=>/déplacement|Intervention en cours/.test(document.querySelector(s)?.textContent),{},panel);
  await clickText(panel+' button','Voir les soins');
  await page.waitForSelector('[data-care-mission-status="queued"]');
  await clickText(panel+' button','Annuler');
  await page.waitForSelector('[data-care-mission-status="cancelled"]');
  // Advance only the real SQL work receipt in the disposable database.
  const owner=owners.get('manuel');
  await db.query("UPDATE kq_warehouse_cleaning_work SET starts_at=now()-interval '21 seconds',works_at=now()-interval '14 seconds',ends_at=now()-interval '1 second' WHERE user_id=$1 AND care_status='active'",[owner]);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForSelector(panel);
  const show = await page.waitForFunction(s=>[...document.querySelectorAll(s+' button')].find(b=>b.getAttribute('aria-expanded')==='false'),{},panel);
  await show.asElement().click(); await show.dispose();
  await page.waitForSelector('[data-care-mission-status="completed"]');
  await hasText(panel,'Eau suffisante');
  await page.screenshot({path:resolve(output,'soin-realise-'+width+'.png')});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  checks.push({name:'Ordre groupé sans station, reconnexion, annulation de la deuxième mission et soin officiel',width,result:'ok',db:'PGlite'});
}
