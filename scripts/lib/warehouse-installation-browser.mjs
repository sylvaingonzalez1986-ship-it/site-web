import assert from 'node:assert/strict';
import {resolve} from 'node:path';

const shop = 'dialog[data-warehouse-shop][open]';
export async function selectDepartment(page, code) {
  const tab = shop + ' [data-warehouse-shop-category="'+code+'"]';
  await page.waitForSelector(tab);
  if (await page.$eval(tab, node => node.getClientRects().length > 0)) await page.click(tab);
  else await page.select(shop + ' select', code);
  await page.waitForSelector(tab + '[aria-selected="true"]');
}

export async function checkNoDripInShop(page) {
  await selectDepartment(page, 'water');
  assert.match(await page.$eval(shop + ' [data-warehouse-shop-category="water"]', node => node.textContent), /Thé de compost/);
  for (const code of ['SIM-WATER-02','SIM-WATER-03']) {
    assert.equal(await page.$(shop + ' :is([data-warehouse-shop-product="'+code+'"],[data-warehouse-shop-choose="'+code+'"])'), null);
  }
  assert.doesNotMatch(await page.$eval(shop, node => node.innerText), /centrale d.irrigation|centrale de distribution|goutte.à.goutte|installer une centrale/i);
}

export async function checkInstallation({page,origin,output,width,checks}) {
  const click = async selector => { await page.waitForSelector(selector,{visible:true}); await page.click(selector); };
  await page.goto(origin+'/?compact&scenario=installation',{waitUntil:'domcontentloaded'});
  await click('[data-warehouse-mode="arrangement"]');
  const before = await page.evaluate(() => structuredClone(window.__snapshot));
  assert.deepEqual(before.state.stationPlacements, []);
  const free = await page.waitForFunction(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Sol libre'));
  await free.asElement().click();
  await free.dispose();
  await click('[data-warehouse-context-action="equipment"]');
  await checkNoDripInShop(page);
  await page.screenshot({path:resolve(output,'boutique-sans-centrale-'+width+'.png')});
  await click('dialog[data-warehouse-shop][open] button[aria-label="Fermer le catalogue"]');
  assert.equal(await page.$('[data-fixture-placement], [data-warehouse-draft="true"]'),null);
  assert.deepEqual(await page.evaluate(()=>window.__requests),[]);
  assert.deepEqual(await page.evaluate(()=>window.__snapshot),before);
  checks.push({name:'Catalogue sans centrale ni kit depuis une case libre',width,result:'ok'});

  // Existing owners can still move a saved station without buying it twice.
  await page.goto(origin+'/?compact&scenario=repos&persist=centrale-'+width,{waitUntil:'domcontentloaded'});
  await click('[data-warehouse-mode="arrangement"]');
  const owned = await page.evaluate(() => structuredClone(window.__snapshot));
  const station = owned.state.stationPlacements.find(item=>item.code==='SIM-WATER-03');
  assert.ok(station);
  await click('[data-warehouse-equipment-hit="'+station.id+'"]');
  await click('[data-warehouse-context-action="move-station"]');
  await page.focus('[data-warehouse-iso-map]');
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('[data-station-model="SIM-WATER-03"][data-equipment-ghost]');
  await click('[data-warehouse-confirm-placement]:enabled');
  assert.deepEqual(await page.evaluate(()=>window.__requests),[]);
  await click('[data-warehouse-action="save"]:enabled');
  await page.waitForFunction(()=>window.__snapshot.revision===2);
  assert.deepEqual(await page.evaluate(()=>window.__requests.map(order=>order.expectedCostCents)),[0]);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForSelector('[data-warehouse-mode="arrangement"]');
  const saved = await page.evaluate(()=>window.__snapshot);
  assert.equal(saved.cashCents,owned.cashCents);
  assert.deepEqual(saved.state.optionInventory,owned.state.optionInventory);
  assert.deepEqual(saved.state.stationPlacements,[{...station,x:station.x+1}]);
  checks.push({name:'Déplacer et retrouver une centrale déjà possédée sans nouvel achat',width,result:'ok',costCents:0});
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
