import assert from 'node:assert/strict';
import {resolve} from 'node:path';

export async function checkInstallation({page,origin,output,width,checks}) {
  await page.goto(origin+'/?compact&scenario=installation&persist=liaisons-'+width,{waitUntil:'domcontentloaded'});
  const click = async selector => { await page.waitForSelector(selector,{visible:true}); await page.click(selector); };
  await click('[data-warehouse-mode="arrangement"]');
  const free = await page.waitForFunction(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Sol libre'));
  await free.asElement().click();
  await free.dispose();
  await click('[data-warehouse-context-action="equipment"]');
  await click('[data-warehouse-shop-category="water"]');
  await click('[data-warehouse-shop-choose="SIM-WATER-03"]');
  await click('[data-warehouse-confirm-placement]:enabled');
  await page.waitForSelector('[data-station-links] input:enabled');
  const links = await page.$$('[data-station-links] input:enabled');
  assert.equal(links.length,2);
  for (const link of links) await link.click();
  await page.waitForFunction(()=>document.querySelectorAll('[data-station-links] input:checked').length===2);
  await click('[data-station-draft-inputs] summary');
  const preview='[data-station-draft-inputs]';
  await page.waitForFunction(s=>document.querySelector(s)?.textContent.includes('40 doses disponibles'),{},preview);
  for (const name of ['Culture ouest','Culture est','semis','substrat']) assert((await page.$eval(preview,n=>n.textContent)).includes(name));
  await page.select(preview+' select','WAREHOUSE-NUTRITION-SUPPLEMENT');
  assert((await page.$eval(preview,n=>n.textContent)).includes('exige un injecteur'));
  await page.$eval(preview,n=>n.scrollIntoView({block:'center'}));
  await page.screenshot({path:resolve(output,'raccordements-intrants-'+width+'.png')});
  assert.equal(await page.evaluate(()=>window.__requests.length),0);
  const before=await page.evaluate(()=>window.__snapshot.cashCents);
  const review='[data-warehouse-plan-review]';
  if (!await page.$(review)) await click('[data-sylvain-target="install-review"]');
  await click('[data-warehouse-action="save"]:enabled');
  await page.waitForFunction(()=>window.__snapshot.revision===2);
  const result=await page.evaluate(()=>({station:window.__snapshot.state.stationPlacements[0],cash:window.__snapshot.cashCents,orders:window.__requests}));
  assert.equal(result.orders.length,1);
  assert.deepEqual([...result.station.zoneIds].sort(),['est','starter']);
  assert(result.orders[0].expectedCostCents>0);
  assert.equal(result.orders[0].expectedCostCents,before-result.cash);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForSelector('[data-warehouse-mode="arrangement"]');
  assert.deepEqual(await page.evaluate(()=>window.__snapshot.state.stationPlacements[0].zoneIds.slice().sort()),['est','starter']);
  checks.push({name:'Installer une centrale, raccorder deux cultures, consulter les intrants et enregistrer le prix du devis',width,result:'ok',costCents:before-result.cash});
}

export async function checkArcEdges(page, width, checks) {
  const outcomes = await page.evaluate(async () => {
    const {createElement,createRoot,flushSync,KqContextArc}=window.__arcFixture;
    const width = Math.min(innerWidth - 28, 420), height = 260;
    const host = document.createElement('div');
    Object.assign(host.style,{position:'fixed',top:'2px',left:'2px',height:height+'px',width:width+'px',zIndex:999});
    document.body.append(host);
    const root = createRoot(host);
    const actions = ['Eau et intrants','Raccordements','État','Déplacer','Ranger'].map((label,i) =>
      ({id:String(i),label,icon:()=>null,onSelect:()=>{}}));
    const results = [];
    try {
      for (const [x,y] of [[0,0],[width,0],[0,height],[width,height]]) {
        flushSync(()=>root.render(createElement(KqContextArc,{key:x+'/'+y,width,height,position:{x,y},
          selection:{id:'controle',label:'Centrale d’irrigation de la zone de culture',tone:'water',point:{x,y},actions,onClose:()=>{}}})));
        for (const list of [false,true]) {
          if (list) flushSync(()=>host.querySelector('[aria-label="Afficher les actions en liste"]').click());
          const box = host.getBoundingClientRect();
          results.push([...host.querySelectorAll('button')].every(b=>{
            const r=b.getBoundingClientRect();
            return r.left>=box.left && r.right<=box.right && r.top>=box.top && r.bottom<=box.bottom && r.height>=44 && r.width>=44;
          }));
        }
      }
    } finally { root.unmount(); host.remove(); }
    return results;
  });
  assert.deepEqual(outcomes,Array(8).fill(true));
  checks.push({name:'Arc et liste aux quatre bords avec cinq actions et libellé long',width,result:'ok'});
}
