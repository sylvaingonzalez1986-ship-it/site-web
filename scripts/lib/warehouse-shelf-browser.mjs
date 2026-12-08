import assert from "node:assert/strict";
import { resolve } from "node:path";
import { connectCareRegister } from "./warehouse-care-browser.mjs";

const shelf = "[data-care-shelf]";
const product = '[data-care-product="WAREHOUSE-NUTRITION-BASE"]';
const target = 'button[data-care-target-zone="starter"]';
const dialog = "[data-care-dose-dialog]";

export async function checkCareShelf({ page, origin, output, width, checks, measurements }) {
  page.setDefaultNavigationTimeout(90000);
  page.setDefaultTimeout(25000);
  const { db, owners } = await connectCareRegister(page, { network: true });
  const touch = page.viewport().hasTouch;
  const pass = name => checks.push({width, name, result:"ok"});
  const shot = name => page.screenshot({path:resolve(output, name + "-" + width + ".png")});
  const center = selector => page.$eval(selector, el => {
    const r = el.getBoundingClientRect();
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  });
  const key = async selector => { await page.focus(selector); await page.keyboard.press("Enter"); };
  const act = selector => touch ? page.tap(selector) : key(selector);
  const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const cdp = await page.createCDPSession();
  async function finger(type, point) {
    await cdp.send("Input.dispatchTouchEvent",{type,touchPoints:point ? [{...point,id:1}] : []});
  }
  async function stock() {
    return (await db.query("SELECT quantity FROM kq_warehouse_input_stock WHERE user_id=$1 AND code='WAREHOUSE-NUTRITION-BASE'",[owners.get("irrigation")])).rows[0].quantity;
  }
  async function focusScene() {
    await page.$eval(shelf, el => el.scrollIntoView({block:"end",behavior:"instant"}));
    await frame();
  }
  try {
    await page.goto(origin+"/?compact&scenario=irrigation",{waitUntil:"domcontentloaded"});
    const picker = "[data-warehouse-module-select]";
    await page.waitForSelector(picker + ", [data-warehouse-module=irrigation]");
    if (await page.$eval(picker, el => el.getClientRects().length > 0).catch(() => false)) await page.select(picker, "irrigation");
    else await act("[data-warehouse-module=irrigation]");
    await act('[data-care-hub-tool="plan"]');
    await act("[data-care-plan-shelf]");
    await page.waitForSelector(product,{visible:true,timeout:35000});
    await page.waitForSelector("[data-warehouse-iso-map]:is([data-renderer=webgl],[data-renderer=plan])");
    // The nutrition ledger uses PostgreSQL. These two fixture endpoints exercise the
    // separate run-health client with a diagnosed pest and a single eligible square.
    await page.evaluate(async () => {
      const {applyKqCareProduct,createKqCareState,KQ_CARE_PRODUCTS}=await import("/src/lib/kanab-quest-care.ts");
      const request=window.fetch.bind(window);
      const zone=window.__snapshot.state.zones.find(z=>z.id==="starter");
      const base=window.__snapshot.activeRuns.find(r=>r.zoneId===zone.id);
      let updatedAt=base.startedAt;
      const care=createKqCareState();
      const plant={zoneId:zone.id,x:0,y:1,slot:0,severity:2};
      care.problems=["MITES","NITROGEN"].map(code=>({code,status:"confirmed",severity:2,trend:"stable",appearedAt:0,variant:0,plants:[plant]}));
      let state={seed:1234,rulesVersion:3,stageIndex:1,phase:"ready",care,
        warehouse:{zoneId:zone.id,activeAreaM2:6,zones:[{...zone,active:true}],sourceState:window.__snapshot.state}};
      const uses=[];
      window.__careShelfUses=uses;
      window.fetch=async (input,init={})=>{
        const url=new URL(String(input),location.origin);
        const inventory=["CARE-PHYTOSEIULUS","CARE-VERMICOMPOST"].map(productCode=>({productCode,quantity:2-uses.filter(c=>c.productCode===productCode).length,zoneQuantities:{starter:2-uses.filter(c=>c.productCode===productCode).length}}));
        if(url.pathname==="/api/arena/placard/care") return Response.json({cashCents:3000000,inventory,catalog:KQ_CARE_PRODUCTS});
        if(url.pathname==="/api/arena/placard/runs" && url.searchParams.has("runId")) return Response.json({activeRun:{...base,state,updatedAt},activeRuns:[]});
        if(url.pathname==="/api/arena/placard/runs/"+base.runId+"/care" && init.method==="POST") {
          const body=JSON.parse(init.body);
          if(!body.confirmedFocus || updatedAt!==body.expectedUpdatedAt || body.target.zoneId!==zone.id) return Response.json({error:"Le lot a changé."},{status:409});
          const next=applyKqCareProduct(state,body.productCode,body.target);
          if(next===state) return Response.json({error:"Soin refusé."},{status:409});
          uses.push(body); state=next; updatedAt=new Date().toISOString();
          return Response.json({state,updatedAt,inventory,cashCents:3000000,chargedCents:0,replayed:false});
        }
        return request(input,init);
      };
    });
    await focusScene();
    await shot("choisir");
    assert.equal(await stock(),40);
    await act('[data-care-family="Protéger"]');
    const track = "[data-care-track]";
    if (touch) {
      const start = await center(track);
      await page.$eval(track,el=>{el.dataset.testScrolled="";el.addEventListener("scrollend",()=>{el.dataset.testScrolled="yes"},{once:true});});
      await finger("touchStart",start);
      for (let d=1;d<=8;d++) await finger("touchMove",{x:start.x-d*12,y:start.y});
      await finger("touchEnd");
      await frame();
      if (width <= 390) {
        await page.waitForSelector('[data-care-track][data-test-scrolled="yes"]');
        assert(await page.$eval(track,el=>el.scrollLeft>0),"Le balayage parcourt la famille");
      }
    }
    assert.equal(await page.$(dialog),null);
    await act('[data-care-family="Nourrir"]');
    await page.waitForSelector(product,{visible:true});
    await focusScene();
    pass("Parcourir les familles préserve le stock et garde les réglages fermés");
    const emptyDropStart = await center(product);
    if (touch) await finger("touchStart",emptyDropStart);
    else { await page.mouse.move(emptyDropStart.x,emptyDropStart.y); await page.mouse.down(); }
    const outside={x:2,y:Math.max(3,emptyDropStart.y-36)};
    if(touch) {
      await finger("touchMove",{x:emptyDropStart.x,y:emptyDropStart.y-20});
      await finger("touchMove",outside);
      await finger("touchEnd");
    } else {
      await page.mouse.move(emptyDropStart.x,emptyDropStart.y-20);
      await page.mouse.move(outside.x,outside.y);
      await page.mouse.up();
    }
    await page.waitForFunction(()=>[...document.querySelectorAll('[role="status"]')].some(el=>el.textContent.includes("remis sur l’étagère")));
    assert.equal(await page.$(dialog),null);
    assert.equal(await stock(),40);
    pass("Déposer hors cible rend le produit et conserve les ressources");
    // Both ends must be physically inside the viewport, including the phone in landscape.
    const from = await center(product);
    await (touch ? finger("touchStart",from) : page.mouse.move(from.x,from.y));
    if (!touch) await page.mouse.down();
    const move = p => touch ? finger("touchMove",p) : page.mouse.move(p.x,p.y);
    await move({x:from.x,y:from.y-22});
    await page.waitForSelector("[data-care-drag]",{timeout:5000});
    const to = await center(target);
    assert(to.y>=0 && to.y<page.viewport().height,"La cible reste visible pendant la prise");
    for(let i=1;i<=5;i++) {
      await move({x:from.x+(to.x-from.x)*i/5,y:from.y-22+(to.y-from.y+22)*i/5});
      if (width===1440 && i===2) await shot("trajet");
    }
    await shot("cibler");
    if(touch) await finger("touchEnd"); else await page.mouse.up();
    await page.waitForSelector(dialog,{visible:true});
    await page.waitForSelector('[data-care-product-thumbnail] canvas[data-ready]');
    await act('button[aria-label="Ajouter une dose"]');
    await act("[data-care-dose-preview]");
    await page.waitForSelector("[data-care-dose-confirm]:enabled",{timeout:15000});
    const dose = "[data-care-dose-input]";
    const initial = await page.$eval(dose,el=>Number(el.value));
    assert.equal(initial,2);
    await shot("regler");
    assert.match(await page.$eval(dialog,el=>el.textContent),/0\s*(?:[€Ꝁ]|pièce|centime)/i);
    await page.keyboard.press("Escape");
    await page.waitForSelector(dialog,{hidden:true});
    assert.equal(await stock(),40);
    pass("Le dépôt ouvre le devis de la culture ciblée. Échap conserve les 40 doses");
    await act(product);
    await page.waitForFunction(css=>document.querySelector(css)?.getAttribute("aria-pressed")==="true",{},product);
    await act(target);
    await page.waitForSelector(dialog,{visible:true});
    await act("[data-care-dose-preview]");
    await page.waitForSelector("[data-care-dose-confirm]:enabled");
    await act("[data-care-dose-confirm]");
    await page.waitForSelector(dialog,{hidden:true});
    await focusScene();
    await shot("suivre");
    const jobs=(await db.query("SELECT * FROM kq_warehouse_cleaning_work WHERE user_id=$1",[owners.get("irrigation")])).rows;
    assert.equal(jobs.length,1,"Une seule tâche engagée");
    pass("Le parcours produit puis cible engage une seule intervention");
    for (const [family,code] of [["Substrats","CARE-VERMICOMPOST"],["Protéger","CARE-PHYTOSEIULUS"]]) {
      await act('[data-care-family="'+family+'"]');
      await act('[data-care-product="'+code+'"]');
      await act(target);
      await page.waitForSelector("[data-care-dose-confirm]:enabled");
      assert.match(await page.$eval(dialog,el=>el.textContent),/1 m²/);
      await act("[data-care-dose-confirm]");
      await page.waitForSelector(dialog,{hidden:true});
    }
    const uses=await page.evaluate(()=>window.__careShelfUses);
    assert.deepEqual(uses.map(use=>[use.productCode,use.target]),["CARE-VERMICOMPOST","CARE-PHYTOSEIULUS"].map(code=>[code,{zoneId:"starter",x:0,y:1}]));
    pass("L’amendement et le lâcher utilisent le secteur diagnostiqué avec le moteur Santé et une API de recette");
    measurements.push({width,height:page.viewport().height,touch,initialDose:initial,browser:await page.browser().version(),
      renderer:await page.$eval("[data-warehouse-iso-map]",el=>el.dataset.renderer)});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  } finally { await cdp.detach(); await db.close(); }
}
