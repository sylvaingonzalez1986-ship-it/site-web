// Actual warehouse components with a persisted, browser-local warehouse API.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { previewPreparations } from './fixtures/warehouse-preparations-preview.mjs';

const retail = JSON.parse(await readFile('src/lib/kanab-quest-warehouse-retail-equipment.json', 'utf8'));
const lightingOnly = process.argv.includes('--lighting-only');
const handlingOnly = process.argv.includes('--handling-only');
const repairFan = process.argv.includes('--room-air-life');
const repairLighting = process.argv.includes('--room-light-life');
const repairOnly = repairFan || repairLighting || process.argv.includes('--room-life-repair');
const roomEquipmentOnly = repairOnly || process.argv.includes('--room-equipment-only');
const roomRaysOnly = process.argv.includes('--room-rays-only');
const standardPlacement = process.argv.includes('--climate-control-only');
const climateControlOnly = roomEquipmentOnly || roomRaysOnly || standardPlacement;
const preview = process.argv.includes('--fresh');
const recoveryOnly = process.argv.includes('--recovery-only');
const resetAudit = process.argv.includes('--reset-audit') || recoveryOnly;
const fresh = preview || resetAudit;
const output = resolve(repairOnly ? (repairLighting ? 'output/warehouse-light-repair' : repairFan ? 'output/warehouse-air-repair' : 'output/warehouse-climate-repair') : roomRaysOnly ? 'output/warehouse-room-rays' : recoveryOnly ? 'output/warehouse-preparation-recovery' : fresh ? 'output/warehouse-fresh-local' : handlingOnly ? 'output/warehouse-handling-placement' : lightingOnly ? 'output/warehouse-lighting' : climateControlOnly ? 'output/warehouse-climate-control' : 'output/warehouse-shop-first');
await mkdir(output, { recursive: true });


const fixture = (repairOnly ? `import { warehouseRepairWitness } from ${JSON.stringify(pathToFileURL(resolve("scripts/fixtures/warehouse-room-life-db.mjs")).href)};
` : "") + (await readFile('scripts/audit-placard-warehouse-v4.mjs', 'utf8'))
  .split("if(process.argv.includes('--preview'))")[0]
  .replace("'output/warehouse-v4'", JSON.stringify(output))
  .replace('?? 3248', '?? 3395')
  .replace('window.__snapshot.cashCents=4_000_000;', `if (!${fresh}) window.__snapshot.cashCents=4_000_000;`)
  .replace("'react-dom/client', 'lucide-react']", lightingOnly
    ? "'react-dom/client', 'lucide-react', 'three', 'three/addons/utils/BufferGeometryUtils.js']"
    : "'react-dom/client', 'lucide-react']")
  .replace('export default function Link', 'export const useLinkStatus=()=>({pending:false}); export default function Link')
  .replace('createKqWarehouseStarter,getKqWarehouseQuote', 'createKqWarehouseStarter,createKqWarehouseEmpty,getKqWarehouseDimensions,getKqWarehouseQuote')
  .replace('if(query.has(\'compact\'))Object.assign(window.__snapshot,{activeRuns:[],completedRuns:[]});', `
    Object.assign(window.__snapshot, {
      state: createKqWarehouseEmpty(), cashCents: KQ_STARTING_CASH_CENTS, activeRuns: [], completedRuns: [], stockGrams: 0, storageReservedGrams: 0,
    });
    if (query.has('limitedBudget')) window.__snapshot.cashCents = 80_000;
    if (${lightingOnly && !fresh}) window.__snapshot.cashCents = 500_000;
    if (${climateControlOnly}) window.__snapshot.cashCents = 4000000;
    if (${climateControlOnly} && !query.has('emptyFloor')) {
      const zone = { active: false, lightingCode: 'UNLIT', airCode: 'SIM-AIR-01', optionCodes: ['SIM-SUBSTRATE-01'] };
      window.__snapshot.state = getKqWarehouseQuote({ ...createKqWarehouseEmpty(), zones: [
        { ...zone, id: 'north', name: 'Zone nord', x: 0, y: 0, width: 7, height: 3 },
        { ...zone, id: 'south', name: 'Zone sud', x: 1, y: 5, width: 2, height: 1 },
      ] }).nextState;
      if (${repairLighting}) {
        const lampCode = 'MH-TS1000';
        window.__snapshot.state = getKqWarehouseQuote({ ...createKqWarehouseEmpty(), zones: [
          { ...zone, active:true,optionCodes:[],lightingCode:lampCode,id:'north',name:'Zone nord',x:2,y:2,width:2,height:1 },
        ] }).nextState;
        window.__snapshot.cultureEquipment = {version:1,assets:[...initializeKqWarehouseCondition(window.__snapshot.state).assets.filter(item=>item.code!==lampCode), ...['life-main','life-backup'].map(id => ({
          id,kind:'device',code:lampCode,zoneId:'north',quantity:1,wearPercent:0,purchaseUnitCents:28999,lightMeter:1,
        }))]};
      } else if (${repairOnly}) {
        window.__snapshot.state = {...window.__snapshot.state,[${repairFan} ? 'airPlacements' : 'roomEquipment']:[
          {id:'fixture-climat',assetId:'life-main',code:${repairFan} ? 'SJ-DF16E350' : 'SIM-CLIMATE-UNIT-01',x:0,y:3},
          {id:'fixture-secours',assetId:'life-backup',code:${repairFan} ? 'SJ-DF16E350' : 'SIM-CLIMATE-UNIT-01',x:8,y:8},
        ]};
      }
    }`)
  .replace("import {KqWarehouse} from '/src/components/placard/KqWarehouse';", `
    import {KqWarehouse} from '/src/components/placard/KqWarehouse';
    import {initializeKqWarehouseCondition,getKqWarehouseRemovalQuote} from '/src/lib/kanab-quest-warehouse-condition';
    import {formatKqCash,KQ_STARTING_CASH_CENTS} from '/src/lib/kanab-quest-equipment';
    import {KQ_WAREHOUSE_PREPARATION_ACCOUNT_HEADER,KQ_WAREHOUSE_PREPARATION_CATALOG,getKqWarehouseInputPack,isKqWarehouseInputCode} from '/src/lib/kanab-quest-warehouse-preparations';
    import {getKqWarehouseStationEntrance} from '/src/lib/kanab-quest-warehouse-stations';
    import {getKqBusinessClock,KQ_GAME_DAY_MS} from '/src/lib/kanab-quest-business';
    import {KQ_PLAYER_DAILY_HOURS} from '/src/lib/kanab-quest-player-work';
    import {VillageActivities} from '/src/components/placard/world/VillageActivities';
    import {positionVillageBubble} from '/src/components/placard/world/village-bubble';
    import {warehouseDraftStorage,writeWarehouseDraft} from '/src/lib/warehouse-draft';
  `)
  .replace("function Fixture(){", `
    const roomLife = ${repairOnly} ? {
      read: asset => window.__roomLifeBridge('read',asset),
      repair: command => window.__roomLifeBridge('repair',command),
    } : undefined;
    function Fixture(){
  `)
  .replace("<KqWarehouse embedded=", `<KqWarehouse roomLife={roomLife} workspaceNavigation={${standardPlacement} || ${repairLighting} || (${roomRaysOnly} && query.has('inputProbe'))} onOpenPostHarvest={${roomRaysOnly} ? (kind, flowerId, code) => { window.__postHarvestRoute = { kind, flowerId, code }; } : undefined} draftOwnerId={${JSON.stringify(fresh ? 'warehouse-preview' : undefined)}}
    initialShopOpen={${fresh} && (query.get('rayon') === 'nutrition' || isKqWarehouseInputCode(query.get('equipment') ?? ''))}
    initialShopDepartment={${fresh} && query.get('rayon') === 'nutrition' ? 'nutrition' : undefined}
    initialEquipmentCode={${fresh} ? query.get('equipment') : undefined} embedded=`)
  .replace("if(!String(url).startsWith('/api/'))return fetchOriginal(url,init);", `
    if(${fresh} && new URL(url instanceof Request ? url.url : String(url),location.href).origin !== location.origin){
      throw new Error('Les requêtes distantes sont fermées dans la partie locale.');
    }
    if (String(url) === '/api/arena/placard/warehouse/tco' && (!init.method || init.method === 'GET')) {
      return Response.json({machine:null,batches:[],zones:[],cashCents:window.__snapshot.cashCents,rules:{usefulMl:8000,starterCompostG:2000,starterMolassesMl:100,priceCents:10900}}, {headers:{'X-Kq-Tco-Account':'warehouse-preview'}});
    }
    if ((${fresh} || (${roomRaysOnly} && query.has('inputProbe'))) && String(url) === '/api/arena/placard/warehouse/preparations') {
      const current = window.__snapshot;
      const account = sessionStorage.getItem('audit-preparation-account') ?? 'warehouse-preview';
      const headers = { [KQ_WAREHOUSE_PREPARATION_ACCOUNT_HEADER]: account };
      const expected = new Headers(init.headers).get(KQ_WAREHOUSE_PREPARATION_ACCOUNT_HEADER);
      const post = init.method === 'POST';
      if (post && expected !== null && expected !== account) return Response.json({ error: 'Le compte a changé.' }, { status: 409, headers });
      const interruption = post && sessionStorage.getItem('audit-preparation-interruption');
      if (interruption) sessionStorage.removeItem('audit-preparation-interruption');
      if (post) (window.__preparationAttempts ??= []).push(JSON.parse(init.body).requestKey);
      if (interruption === 'before') throw new TypeError('Réponse perdue pendant la recette.');
      const snapshot = account === 'warehouse-preview' ? current : { ...current, cashCents: KQ_STARTING_CASH_CENTS, previewInputInventory: {}, previewPackReceipts: {} };
      const response = (${previewPreparations})(snapshot, init, {
        catalog: KQ_WAREHOUSE_PREPARATION_CATALOG, packFor: code => {
          const pack = getKqWarehouseInputPack(code);
          return pack && code === 'CARE-IRON' && sessionStorage.getItem('audit-preparation-new-price')
            ? { ...pack, packPriceCents: pack.packPriceCents + 1 } : pack;
        }, gameClock: getKqBusinessClock,
        dayMs: KQ_GAME_DAY_MS, dailyHours: KQ_PLAYER_DAILY_HOURS, entrance: getKqWarehouseStationEntrance(getKqWarehouseDimensions(current.state)),
        save: next => {
          window.__snapshot = next;
          try { persistFixture(); } catch (error) { window.__snapshot = current; throw error; }
        },
      });
      if (interruption === 'after') throw new TypeError('Réponse perdue pendant la recette.');
      return new Response(response.body, { status: response.status, headers });
    }
    if (${roomRaysOnly} && String(url) === '/api/arena/placard/warehouse/security' && (!init.method || init.method === 'GET')) {
      const current = window.__snapshot;
      return Response.json({layout:current.state,layoutRevision:current.revision,revision:0,cashCents:current.cashCents,
        prices:{cameraCents:10000,alarmCents:50000,monitoringCents:20000},cameras:[],alarm:'none',
        monitoring:{status:'none',enabled:false,paidUntil:null}});
    }
    if (${repairLighting} && String(url) === '/api/arena/placard/warehouse' && init.method === 'POST'
      && JSON.parse(init.body).action === 'quote-zone-removal') {
      const body = JSON.parse(init.body), current = window.__snapshot;
      const prices = await window.__roomLifeBridge('lightResale',body.zoneId);
      return Response.json(getKqWarehouseRemovalQuote(current.state,current.cultureEquipment,body.zoneId,body.expectedRevision,prices));
    }
    if (${climateControlOnly} && String(url) === '/api/arena/placard/warehouse/preparations' && (!init.method || init.method === 'GET')) {
      const unused = { completedAt: null, expiresAt: null, pending: null };
      return Response.json({ cashCents: window.__snapshot.cashCents, items: [], runs: [], coverage: [], programs: [], cleaning: { vacuum: unused, mop: unused } });
    }
    if(!String(url).startsWith('/api/'))return fetchOriginal(url,init);
  `)
  .replace("createRoot(document.getElementById('root')).render(<Fixture/>);", `
    function VillageEntry(){
      const [enter,setEnter]=React.useState(${fresh} && (query.get('rayon') === 'nutrition' || isKqWarehouseInputCode(query.get('equipment') ?? '')));
      const menu=React.useRef(null);
      React.useLayoutEffect(()=>{
        if(menu.current)positionVillageBubble(menu.current,null,innerWidth*.45,innerHeight*.65,innerWidth,innerHeight);
      },[]);
      return enter ? <Fixture/> : <VillageActivities id="warehouse" name="Ferme" nodeRef={menu}
        fallback={false} snapshot={null} onClose={()=>{}}
        onNavigate={href=>{
          window.__warehouseEntry=href;
          if(href==='/arene/placard?view=workshop')setEnter(true);
        }}/>;
    }
    function restart(){
      if(!window.confirm('Recommencer cette partie locale avec ' + formatKqCash(KQ_STARTING_CASH_CENTS) + ' et un entrepôt vide ?'))return;
      if(persistenceKey)sessionStorage.removeItem(persistenceKey);
      sessionStorage.removeItem('kq:preparation:pending:warehouse-preview');
      writeWarehouseDraft(warehouseDraftStorage(),'warehouse-preview',null);
      location.reload();
    }
    createRoot(document.getElementById('root')).render(${fresh}
      ? <><header><strong>Aménagement de l’entrepôt</strong><p>Cette partie locale couvre le plan, les achats au devis et la réserve d’intrants.</p>
        <button type="button" data-warehouse-preview-reset onClick={restart}>Recommencer la partie locale</button></header><VillageEntry/></>
      : <VillageEntry/>);
  `);
const scenarios = String.raw`
const checks = [], errors = [], blocked = [];
const lightingOnly = process.argv.includes('--lighting-only');
const map = '[data-warehouse-iso-map]';
const shop = 'dialog[data-warehouse-shop][open]';
const openShop = '[data-warehouse-build-shop]';
const plan = '[data-warehouse-plan-review]';
const zones = '[data-grow-footprint][data-kind="culture"]';
const villageEntry = '[data-building="warehouse"] a[href="/arene/placard?view=workshop"]';
const product = code => shop + ' [data-warehouse-shop-choose="' + code + '"]';
const target = id => '[data-warehouse-build-target="' + id + '"]';
let browser;

try {
  browser = await puppeteer.launch({ executablePath: process.env.KQ_WAREHOUSE_CHROMIUM ?? Launcher.getInstallations()[0], headless: true,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const repairFan = process.argv.includes('--room-air-life');
const repairLighting = process.argv.includes('--room-light-life');
const repairOnly = repairFan || repairLighting || process.argv.includes('--room-life-repair');
const roomEquipmentOnly = repairOnly || process.argv.includes('--room-equipment-only');
  const roomRaysOnly = process.argv.includes('--room-rays-only');
  const standardPlacement = process.argv.includes('--climate-control-only');
  for (const width of standardPlacement ? [390, 320, 844, 1440] : roomRaysOnly ? [844] : roomEquipmentOnly ? [667, 844, 320] : [1440, 320]) {
    const touch = roomEquipmentOnly || roomRaysOnly || width === 320 || standardPlacement && width !== 1440;
    const page = await browser.newPage();
    let fallbackScript;
    const witness = repairOnly ? await warehouseRepairWitness(repairFan,repairLighting) : null;
    const keys = [];
    let account = 0;
    let loseResponse = true;
    if (witness) await page.exposeFunction('__roomLifeBridge', async (method, value) => {
      if (method === 'repair') keys.push(value.requestKey);
      const result = await witness.act(account, method, value);
      if (method === 'repair' && loseResponse) { loseResponse=false; throw new Error('Réponse réseau perdue après réparation.'); }
      return result;
    });
    page.setDefaultTimeout(20000);
    page.setDefaultNavigationTimeout(90000);
    if (touch) {
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      if (lightingOnly) fallbackScript = await page.evaluateOnNewDocument(() => {
        const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          return type.startsWith('webgl') ? null : getContext.call(this, type, ...args);
        };
      });
    }
    await page.setViewport({ width, height: width === 667 ? 375 : width === 844 ? 390 : touch ? 710 : 900, isMobile: touch, hasTouch: touch });
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', async dialog => {
      if (!lightingOnly) { await dialog.accept(); return; }
      errors.push('Dialogue navigateur inattendu : ' + dialog.type());
      await dialog.dismiss();
    });
    await page.setRequestInterception(true);
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.protocol === 'data:' || url.origin === origin && !url.pathname.startsWith('/api/')) void request.continue();
      else { blocked.push(request.url()); void request.abort(); }
    });
    const screenshot = name => page.screenshot({ path: resolve(output, name + '-' + width + '.png') });
    const saved = () => page.evaluate(() => structuredClone(window.__snapshot));
    const requests = () => page.evaluate(() => structuredClone(window.__requests));
    const scroll = selector => page.$eval(selector, node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const press = key => page.keyboard.press(key);
    const enter = async () => {
      await page.waitForSelector(villageEntry);
      assert.equal((await page.$eval(villageEntry, node => node.innerText)).trim(), 'Aménager mon entrepôt');
      await page.$eval(villageEntry, async node => {
        await Promise.all(node.closest('aside').getAnimations({ subtree: true }).map(animation => animation.finished));
      });
      await activate(villageEntry);
      await page.waitForSelector(map);
      assert.equal(await page.evaluate(() => window.__warehouseEntry), '/arene/placard?view=workshop');
    };
    const activate = async selector => {
      await page.waitForSelector(selector, { visible: true });
      await scroll(selector);
      assert.equal(await page.$eval(selector, node => node.disabled ?? false), false, selector + ' is enabled');
      if (touch) await page.tap(selector);
      else { await page.focus(selector); await press('Enter'); }
    };
    const waitForMap = async () => {
      await page.waitForSelector(shop, { hidden: true });
      await page.waitForFunction(selector => document.activeElement.matches(selector), {}, map);
    };
    const area = () => page.$$eval(zones, nodes => nodes.map(node => ({ id: node.dataset.growFootprint, width: Number(node.dataset.width), depth: Number(node.dataset.depth) })));
    const cursorTap = async () => {
      await page.waitForSelector('[data-warehouse-cursor]');
      const point = await page.$eval('[data-warehouse-cursor]', node => {
        const area = node.getBoundingClientRect();
        return { x: area.x + area.width / 2, y: area.y + area.height / 2 };
      });
      assert.equal(await page.$eval(map, (node, point) => node.contains(document.elementFromPoint(point.x, point.y)), point), true);
      await page.touchscreen.tap(point.x, point.y);
    };
    const resizeTouch = async id => {
      await page.waitForSelector('[data-warehouse-resize-handle]');
      const { start, end } = await page.$eval(zones + '[data-grow-footprint="' + id + '"]', node => {
        const matrix = node.getScreenCTM();
        const left = node.points.getItem(0).matrixTransform(matrix);
        const right = node.points.getItem(1).matrixTransform(matrix);
        const handle = document.querySelector('[data-warehouse-resize-handle] circle').getBoundingClientRect();
        const x = handle.x + handle.width / 2, y = handle.y + handle.height / 2;
        return { start: { x, y }, end: { x: x + right.x - left.x, y: y + right.y - left.y } };
      });
      const session = await page.createCDPSession();
      try {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...start, id: 1 }] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...end, id: 1 }] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } finally { await session.detach(); }
    };
    const openDepartment = async department => {
      const inactive = standardPlacement ? '[data-plan-edit-toggle][aria-pressed="false"]' : '[data-warehouse-mode="arrangement"][aria-pressed="false"]';
      if (await page.$(inactive)) await activate(inactive);
      await activate(openShop + ':not([data-warehouse-mode])');
      const tab = shop + ' [data-warehouse-shop-category="' + department + '"]';
      await page.waitForSelector(tab);
      if (await page.$eval(tab, el => el.getClientRects().length > 0)) await activate(tab);
      else await page.select(shop + ' select', department);
    };
    const chooseProduct = async (department, code) => {
      await openDepartment(department);
      await activate(product(code));
      await page.waitForSelector(shop, { hidden: true });
    };
    const number = (selector, attribute) => page.$eval(selector, (node, attribute) => Number(node.getAttribute(attribute)), attribute);
    const rectangle = async () => {
      await scroll(map);
      await press('ArrowRight'); await press('ArrowDown');
      if (!touch) {
        await press('Enter');
        for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown']) await press(key);
        await press('Enter');
        return;
      }
      const pointAtCursor = () => page.$eval('[data-warehouse-cursor]', node => {
        const rect = node.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      });
      const start = await pointAtCursor();
      for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown']) await press(key);
      const end = await pointAtCursor();
      const session = await page.createCDPSession();
      try {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...start, id: 1 }] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...end, id: 1 }] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } finally { await session.detach(); }
    };
    const commitPlan = async (revision = 2, free = false) => {
      await activate(plan + ' [data-warehouse-action="save"]');
      await page.waitForFunction(expected => window.__snapshot.revision === expected, {}, revision);
      await page.waitForSelector(plan, { hidden: true });
      await page.waitForFunction(message => [...document.querySelectorAll('[role="status"]')].some(node =>
        node.getClientRects().length && node.textContent.includes(message)), {}, free ? 'Plan enregistré sans prélèvement' : 'Aménagement installé');
    };
    const lightDetails = '[data-coverage-details="lighting"]';
    const lightPicker = '[data-lighting-pick]';
    const readyLightingView = async (renderer = touch ? 'plan' : 'webgl') => {
      await page.waitForSelector(map + '[data-renderer="' + renderer + '"]');
      if (renderer === 'plan') {
        await page.locator(map + ' [data-grow-fallback-plan] [data-warehouse-room-artwork]').wait();
        await page.$eval(map + ' [data-grow-fallback-plan]', async group => {
          const sources = [...new Set([...group.querySelectorAll('image[href]')].map(node => node.getAttribute('href')))];
          await Promise.all(sources.map(async source => {
            const image = new Image(); image.src = source;
            await image.decode();
          }));
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        });
      }
    };
    const zoomLighting = async id => {
      for (const threshold of [1.39, 1.95, 2.73]) {
        await activate('[data-grow-zoom-in]');
        await page.waitForFunction((map, threshold) => Number(document.querySelector(map)?.dataset.zoom) >= threshold, {}, map, threshold);
      }
      await scroll(map);
      await page.focus(map);
      for (let step = 0; step < 6; step++) {
        const key = await page.$eval(map, (node, id) => {
          const zone = node.querySelector('[data-grow-footprint="' + id + '"]').getBoundingClientRect();
          const frame = node.getBoundingClientRect();
          const dx = zone.x + zone.width / 2 - frame.x - frame.width / 2;
          const dy = zone.y + zone.height / 2 - frame.y - frame.height * .63;
          return Math.abs(dx) > 24 ? dx > 0 ? 'ArrowRight' : 'ArrowLeft'
            : Math.abs(dy) > 24 ? dy > 0 ? 'ArrowDown' : 'ArrowUp' : null;
        }, id);
        if (!key) break;
        await press(key);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
      }
    };
    const inspectLight = async (id, count, surface) => {
      const model = '[data-lighting-zone="' + id + '"][data-lighting-state="lit"]';
      await page.waitForFunction((selector, count, surface) => {
        const node = document.querySelector(selector);
        return node?.dataset.lightingCount === String(count) && node.dataset.lightingArea === String(surface);
      }, {}, lightDetails, count, surface);
      await page.waitForSelector(model + ' [data-lighting-footprint]');
      const actual = await page.$eval(model, (group, id) => {
        const zone = document.querySelector('[data-grow-footprint="' + id + '"]');
        const points = list => Array.from({ length: list.numberOfItems }, (_, index) => list.getItem(index));
        const polygon = points(zone.points);
        function inside(point) {
          const edges = polygon.map((first, index) => {
            const last = polygon[(index + 1) % polygon.length];
            const dx = last.x - first.x, dy = last.y - first.y;
            return (dx * (point.y - first.y) - dy * (point.x - first.x)) / Math.hypot(dx, dy);
          });
          return edges.every(value => value >= -.5) || edges.every(value => value <= .5);
        }
        const footprints = [...group.querySelectorAll('[data-lighting-footprint]')];
        return { fixtures: footprints.length, rows: group.querySelectorAll('[data-lighting-row]').length,
          beams: group.querySelectorAll('[data-lighting-beam]').length,
          areas: footprints.map(shape => Number(shape.dataset.lightingArea)),
          clipped: footprints.every(shape => shape.points?.numberOfItems >= 3 && points(shape.points).every(inside)) };
      }, id);
      assert.equal(actual.fixtures, count);
      assert.equal(actual.beams, count);
      assert.equal(actual.rows, await number(lightDetails, 'data-lighting-rows'));
      assert.ok(actual.rows > 0 && actual.rows <= count);
      assert.ok(Math.abs(actual.areas.reduce((sum, area) => sum + area, 0) - surface) < .001);
      assert.equal(actual.clipped, true, 'Toutes les empreintes restent dans la zone');
      return actual;
    };
    const inspectIndividualLamp = async id => {
      const projected = await page.$eval(map, (node, id) => {
        const lamp = node.querySelector('[data-lighting-zone="' + id + '"] [data-lighting-lamp="0"]');
        const box = node.getBoundingClientRect();
        const x = box.x + Number(lamp.dataset.lightingCenterX);
        const y = box.y + Number(lamp.dataset.lightingCenterY);
        if (!node.contains(document.elementFromPoint(x, y))) throw new Error('La lampe à examiner est hors de la zone visible.');
        return { x, y, row: Number(lamp.closest('[data-lighting-row]').dataset.lightingRow) + 1 };
      }, id);
      if (touch) await page.touchscreen.tap(projected.x, projected.y);
      else await page.mouse.click(projected.x, projected.y);
      await page.waitForFunction((picker, row) => {
        const select = document.querySelector(picker);
        return select?.value === '0' && select.selectedOptions[0]?.textContent.includes('Rangée ' + row)
          && document.querySelectorAll('[data-lighting-beam]').length === 1;
      }, {}, lightPicker, projected.row);
      await page.waitForFunction(selector => document.querySelector(selector)?.textContent.includes('2 m² couverts par cette lampe'), {}, lightDetails);
      assert.equal(await page.$$eval('[data-lighting-lamp][data-lighting-focused="true"]', nodes => nodes.length), 1);
      await scroll(lightDetails);
      await screenshot('lampe-individuelle');
      if (touch) await page.select(lightPicker, '');
      else { await page.focus(lightPicker); await press('Home'); }
      await page.waitForFunction((selector, count) => document.querySelector(selector)?.value === ''
        && document.querySelectorAll('[data-lighting-beam]').length === count, {}, lightPicker, 6);
      await screenshot('couverture-standard');
      return projected.row;
    };
    async function climateControlScenario(initial) {
      const offers = ${JSON.stringify(Object.fromEntries(Object.entries(retail).filter(([code]) => /^SIM-(?:CLIMATE|CONTROL)-UNIT-0[123]$/.test(code)).map(([code, item]) => [code, item.unitPriceCents])))};
      const original = await area();
      const empty = width === 320;
      assert.equal(initial.state.zones.length, empty ? 0 : 2);
      const confirmFixture = '[data-warehouse-confirm-placement]';
      const expectFixture = async code => {
        await page.waitForSelector('[data-fixture-placement="' + code + '"]', { visible: true });
        await waitForMap();
        assert.equal(await page.$('[data-warehouse-build-target], [data-warehouse-build-floor], [data-warehouse-confirm-zone]'), null);
        assert.deepEqual(await area(), original);
      };
      const verifyOnlyDevices = async (before, code, cents) => {
        await activate(confirmFixture);
        await page.waitForSelector(plan);
        assert.equal(await number(plan+' [data-warehouse-plan-payable-cents]', 'data-warehouse-plan-payable-cents'), cents);
        assert.equal(await page.$('[data-warehouse-plan-zone-change]'), null);
        assert.deepEqual(await saved(), before);
        await commitPlan(before.revision + 1, cents === 0);
        const installed = await saved();
        assert.deepEqual(installed.state.zones, initial.state.zones);
        assert.equal(installed.state.preparedAreaM2, initial.state.preparedAreaM2);
        assert.equal(installed.cashCents, before.cashCents - cents);
        assert.equal(installed.state.roomEquipment.filter(item => item.code === code).length, 1);
        assert.equal(installed.state.optionInventory.find(item => item.code === code).quantity, 1);
        assert.equal(installed.state.roomEquipment.length, (before.state.roomEquipment?.length ?? 0) + 1);
        assert.deepEqual((await requests()).at(-1).state.zones, initial.state.zones);
        return installed;
      };
      await openDepartment('lighting');
      assert.equal(await page.$eval(product('MH-TS1000'), node => node.disabled), empty);
      if (empty) await activate(shop+' button[aria-label="Fermer le catalogue"]');
      else {
        await activate(product('MH-TS1000'));
        await page.waitForSelector(target('north'));
        assert.equal(await page.$('[data-warehouse-build-floor]'), null);
        await activate('[data-warehouse-placement-cancel]');
      }
      const paid = [];
      let receipt = initial;
      for (const department of ['climate', 'control']) {
        const codes = ['01','02','03'].map(id => 'SIM-' + department.toUpperCase() + '-UNIT-' + id);
        await openDepartment(department);
        const cards = await page.$$eval(shop+' [data-warehouse-shop-product]', nodes => nodes.map(node => ({
          code: node.dataset.warehouseShopProduct, title: node.querySelector('h4').innerText,
          price: Number(node.querySelector('[data-warehouse-shop-price]').dataset.warehouseShopPrice),
          unit: node.querySelector('[data-warehouse-shop-price]').parentElement.innerText,
          action: node.querySelector('[data-warehouse-shop-choose]').innerText.trim(),
          reference: node.textContent, supplierLink: !!node.querySelector('a[href^="https://"]'),
        })));
        assert.deepEqual(cards.map(card=>card.code), codes);
        assert.equal(new Set(cards.map(card=>card.title)).size, 3);
        for (const card of cards) {
          assert.equal(card.price, offers[card.code]);
          assert.match(card.unit, /TTC\s*\/\s*appareil/i);
          assert.doesNotMatch(card.unit, /m²/);
          assert.doesNotMatch(card.reference, /Référence et prix public TTC|Relevé le/i);
          assert.equal(card.supplierLink, false);
          assert.equal(card.action, 'Placer sur le sol');
        }
        assert.ok(await page.$eval(shop, dialog => dialog.scrollWidth <= dialog.clientWidth + 1));
        await screenshot('rayon-' + department);
        await activate(product(codes[0]));
        await expectFixture(codes[0]);
        await activate('[data-irrigation-suggest-location]');
        await page.waitForSelector('[data-room-equipment-preview]');
        await activate('[data-fixture-cancel]');
        assert.deepEqual(await saved(), receipt);
        assert.equal((await requests()).length, paid.length);
        for (const code of codes) {
          await chooseProduct(department, code);
          await expectFixture(code);
          if (code === 'SIM-CLIMATE-UNIT-01') {
            await scroll(map);
            await press('ArrowRight');
            if (!empty) {
              await press('Enter');
              assert.ok(await page.$eval(confirmFixture, button => button.disabled));
              for (let i=0;i<4;i++) await press('ArrowDown');
            } else await press('ArrowDown');
            if (touch) await cursorTap(); else await press('Enter');
          } else await activate('[data-irrigation-suggest-location]');
          await page.waitForSelector('[data-room-equipment-preview]');
          if (code === 'SIM-CLIMATE-UNIT-01') await screenshot('portee-climat');
          const price = offers[code];
          const installation = code.endsWith('01') ? 0 : Math.round(price * .15);
          receipt = await verifyOnlyDevices(receipt, code, price + installation);
          paid.push({ code, price, installation });
        }
      }
      assert.equal((await requests()).length, paid.length);
      await page.reload({waitUntil:'domcontentloaded'});
      await enter();
      assert.deepEqual(await saved(), receipt);
      await page.waitForSelector('[data-room-equipment-marker]');
      assert.equal((await page.$$('[data-room-equipment-marker]')).length, 6);
      assert.deepEqual(await area(), original);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await activate('[data-plan-edit-toggle][aria-pressed="false"]');
      const inventory = '[data-room-equipment-inventory]';
      await activate(inventory + ' > summary');
      await activate(inventory + ' > section:first-of-type button:last-child');
      await commitPlan(receipt.revision + 1, true);
      const stored = await saved();
      assert.equal(stored.cashCents, receipt.cashCents);
      assert.equal(stored.state.roomEquipment.length, 5);
      assert.deepEqual(stored.state.zones, initial.state.zones);
      if (width === 390) {
        const toggle = '[data-plan-edit-toggle][aria-pressed="false"]';
        if (await page.$(toggle)) await activate(toggle);
        await activate('[data-warehouse-action="shop"] + button');
        await activate('[data-warehouse-context-action="reserve"]');
        await activate('[data-warehouse-reserve-mode="current"] [data-warehouse-reserve-model="SIM-CLIMATE-UNIT-01"] button');
      } else await chooseProduct('climate','SIM-CLIMATE-UNIT-01');
      await expectFixture('SIM-CLIMATE-UNIT-01');
      await activate('[data-irrigation-suggest-location]');
      receipt = await verifyOnlyDevices(stored, 'SIM-CLIMATE-UNIT-01', 0);
      // A separate bed purchase must add one unlit bed and leave the six appliances in place.
      await chooseProduct('substrate', 'SIM-SUBSTRATE-01');
      await waitForMap();
      await scroll(map);
      for (let i=0;i<7;i++) { await press('ArrowRight'); await press('ArrowDown'); }
      if (touch) await cursorTap(); else { await press('Enter'); await press('Enter'); }
      await activate('[data-warehouse-confirm-zone]');
      await activate(plan+' [data-warehouse-action="save"]');
      await page.waitForFunction(revision => window.__snapshot.revision === revision, {}, receipt.revision + 1);
      const withBed = await saved();
      assert.equal(withBed.state.zones.length, original.length + 1);
      const bed = withBed.state.zones.at(-1);
      assert.deepEqual(bed.optionCodes, ['SIM-SUBSTRATE-01']);
      assert.equal(bed.lightingCode,'UNLIT');
      assert.equal(bed.width * bed.height, 1);
      assert.deepEqual(withBed.state.roomEquipment, receipt.state.roomEquipment);
      return { width, touch, passed: true, paid, originalZones:original.length, reloaded:true, reserveCharge:0, addedBeds:1 };
    }
    async function lightingScenario(initial) {
      assert.equal(initial.cashCents, 500000);
      await chooseProduct('substrate', 'SIM-SUBSTRATE-01');
      await waitForMap();
      await rectangle();
      await page.waitForSelector(zones + '[data-width="4"][data-depth="3"]');
      const [zone] = await area();
      assert.deepEqual([zone.width, zone.depth], [4, 3]);
      await chooseProduct('lighting', 'SIM-LIGHT-02');
      await activate(target(zone.id));
      const standard = await inspectLight(zone.id, 6, 12);
      assert.ok(standard.rows >= 2, 'Le rectangle reçoit plusieurs rangées');
      const standardPayable = await number(plan + ' [data-warehouse-plan-payable-cents]', 'data-warehouse-plan-payable-cents');
      assert.equal(standardPayable, 12 * 12000 + Math.round((12 * ${retail['SIM-SUBSTRATE-01'].unitPriceCents} + 6 * ${retail['SIM-LIGHT-02'].unitPriceCents}) * 1.15));
      assert.deepEqual(await saved(), initial);
      assert.deepEqual(await requests(), []);
      await scroll(map);
      await readyLightingView();
      if (touch) await zoomLighting(zone.id);
      await screenshot('rangees-standard');
      const inspectedRow = await inspectIndividualLamp(zone.id);
      await chooseProduct('lighting', 'SIM-LIGHT-03');
      await activate(target(zone.id));
      const premium = await inspectLight(zone.id, 3, 12);
      assert.deepEqual(await area(), [zone]);
      const payable = await number(plan + ' [data-warehouse-plan-payable-cents]', 'data-warehouse-plan-payable-cents');
      assert.equal(payable, 12 * 12000 + Math.round((12 * ${retail['SIM-SUBSTRATE-01'].unitPriceCents} + 3 * ${retail['SIM-LIGHT-03'].unitPriceCents}) * 1.15));
      assert.deepEqual(await requests(), []);
      await commitPlan();
      const receipt = await saved();
      assert.equal(receipt.cashCents, initial.cashCents - payable);
      assert.equal(receipt.state.zones[0].lightingCode, 'SIM-LIGHT-03');
      assert.deepEqual(receipt.state.equipment.filter(item => ['SIM-LIGHT-02', 'SIM-LIGHT-03'].includes(item.code)), [{ code: 'SIM-LIGHT-03', quantity: 3 }]);
      assert.deepEqual((await requests()).map(request => request.expectedCostCents), [payable]);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await enter();
      assert.deepEqual(await saved(), receipt);
      assert.deepEqual(await area(), [zone]);
      await activate('[data-lighting-inspect]');
      const reloaded = await inspectLight(zone.id, 3, 12);
      assert.deepEqual(reloaded, premium);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await scroll(map);
      await readyLightingView();
      if (touch) await zoomLighting(zone.id);
      await screenshot('rangees-recharge');
      const renderer = await page.$eval(map, node => node.dataset.renderer);
      if (fallbackScript) {
        await page.removeScriptToEvaluateOnNewDocument(fallbackScript.identifier);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await enter();
        assert.deepEqual(await saved(), receipt);
        await activate('[data-lighting-inspect]');
        await scroll(map);
        await readyLightingView('webgl');
        await zoomLighting(zone.id);
        assert.deepEqual(await inspectLight(zone.id, 3, 12), premium);
        await screenshot('rangees-webgl');
      }
      return { width, touch, passed: true, standard, premium, reloaded, standardPayable, payable,
        cashAfterCents: receipt.cashCents, requestCount: 1, zone, renderer, inspectedRow, mobileWebgl: Boolean(fallbackScript) };
    }
    try {
      const limitedBudget = !lightingOnly && !process.argv.includes('--handling-only') && !process.argv.includes('--climate-control-only') && !roomEquipmentOnly && !roomRaysOnly;
      const url = origin + '/?compact&persist=' + (lightingOnly ? 'lighting-' : 'shop-first-') + Date.now() + (limitedBudget ? '&limitedBudget' : '') + (standardPlacement && width === 320 ? '&emptyFloor' : '');
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await enter();
      const initial = await saved();
      if (process.argv.includes('--handling-only')) {
        const code = 'SIM-LOGISTICS-02';
        const imageReady = async () => page.$eval('[data-handling-marker="'+code+'"] image', async image => {
          const bitmap = new Image(); bitmap.src = image.href.baseVal;
          await bitmap.decode();
          if (!bitmap.naturalWidth || image.getBoundingClientRect().height < 24) throw Error('Illustration de manutention illisible.');
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        });
        await chooseProduct('logistics', code);
        await waitForMap();
        await activate('[data-fixture-cancel]');
        assert.equal((await saved()).cashCents, initial.cashCents);
        assert.equal((await requests()).length, 0);
        await chooseProduct('logistics', code);
        await waitForMap();
        await press('ArrowRight'); await press('ArrowDown');
        await imageReady();
        await screenshot('choix-case');
        if (touch) await cursorTap(); else await press('Enter');
        await page.waitForSelector(plan);
        assert.equal((await saved()).cashCents, initial.cashCents);
        await commitPlan();
        const paid = await saved();
        assert.deepEqual(paid.state.handlingPlacements, [{ code, x: 1, y: 1 }]);
        assert(paid.cashCents < initial.cashCents);
        await page.reload({ waitUntil:'domcontentloaded' });
        await enter();
        await page.waitForSelector('[data-handling-marker="'+code+'"][data-x="1"][data-y="1"]');
        await chooseProduct('logistics', code);
        await waitForMap();
        await press('ArrowRight');
        if (touch) await cursorTap(); else await press('Enter');
        await activate(plan+' [data-warehouse-action="save"]');
        await page.waitForFunction(() => window.__snapshot.revision === 3);
        const moved = await saved();
        assert.deepEqual(moved.state.handlingPlacements, [{ code, x: 2, y: 1 }]);
        assert.equal(moved.cashCents, paid.cashCents);
        await scroll(map);
        await imageReady();
        assert.equal(await page.$eval('body', element => element.innerText.includes('premier équipement')),false);
        await page.waitForFunction(() => [...document.querySelectorAll('h3')].some(heading => heading.textContent === 'Matériel en place'));
        await screenshot('emplacement-enregistre');
        checks.push({ width,touch,passed:true,chargeCents:initial.cashCents-paid.cashCents,moveChargeCents:0,position:moved.state.handlingPlacements[0] });
        continue;
      }
      if (lightingOnly) { checks.push(await lightingScenario(initial)); continue; }
      if (roomRaysOnly) {
        const original = await area();
        const outcomes = [];
        async function cycle(department, code, target, close) {
          await openDepartment(department);
          await activate(product(code));
          await page.waitForSelector(target, {visible:true});
          outcomes.push(department);
          if (close) await activate(close);
          assert.deepEqual(await saved(),initial);
          assert.deepEqual(await area(),original);
        }
        await cycle('substrate','SIM-SUBSTRATE-01','[data-warehouse-placement="SIM-SUBSTRATE-01"]','[data-warehouse-placement-cancel]');
        await cycle('lighting','MH-TS1000','[data-warehouse-build-target="north"]','[data-warehouse-placement-cancel]');
        await cycle('air','SJ-DF16E350','[data-fixture-placement="SJ-DF16E350"]','[data-fixture-cancel]');
        await cycle('logistics','SIM-LOGISTICS-02','[data-fixture-placement="SIM-LOGISTICS-02"]','[data-fixture-cancel]');
        await cycle('hygiene','SIM-HYGIENE-03','[data-fixture-placement="SIM-HYGIENE-03"]','[data-fixture-cancel]');
        await openDepartment('security');
        await page.waitForSelector(shop + ' [data-warehouse-security]');
        outcomes.push('security');
        await activate(shop+' button[aria-label="Fermer le catalogue"]');
        await openDepartment('water');
        await page.waitForFunction(selector => document.querySelector(selector)?.textContent.includes('Kit TCO'), {}, shop);
        assert.equal(await page.$(shop + ' [data-warehouse-shop-product="SIM-WATER-03"], ' + shop + ' [data-warehouse-shop-product="SIM-WATER-02"]'), null);
        assert.doesNotMatch(await page.$eval(shop,el=>el.innerText),/centrale de distribution|goutte.à.goutte|installer une centrale/i);
        assert.match(await page.$eval(shop,el=>el.innerText),/Thé de compost|TCO/i);
        outcomes.push('Thé de compost sans centrale');
        await activate(shop+' button[aria-label="Fermer le catalogue"]');
        assert.deepEqual(await saved(),initial);
        for (const [kind, code] of [['drying','SIM-DRYING-02'],['storage','LP-SUPER-1L']]) {
          await openDepartment(kind); await activate(product(code));
          await page.waitForFunction(kind => window.__postHarvestRoute?.kind===kind,{},kind);
          assert.deepEqual(await page.evaluate(()=>window.__postHarvestRoute.code),code);
          outcomes.push(kind);
        }
        assert.equal((await requests()).length,0);
        assert.deepEqual(await area(),original);
        await page.goto(url+'&inputProbe',{waitUntil:'domcontentloaded'});
        await enter();
        const activeArrangement = '[data-warehouse-mode="arrangement"][aria-pressed="true"]';
        if (await page.$(activeArrangement)) await activate(activeArrangement);
        await activate('[data-warehouse-general-shop]');
        await page.waitForSelector(shop, { visible: true });
        assert.equal(await page.$(shop+' [data-warehouse-shop-category="nutrition"]'),null);
        assert.equal(await page.$(shop+' select option[value="nutrition"]'),null);
        assert.equal(await page.$(shop+' [data-warehouse-supply]'),null);
        await activate(shop+' button[aria-label="Fermer le catalogue"]');
        await activate('details:has([data-warehouse-open-reserve]) > summary');
        await activate('[data-warehouse-open-reserve]');
        const reserve='[data-warehouse-dashboard]';
        await activate(reserve+' [data-warehouse-input-catalog]:enabled');
        await page.waitForSelector(reserve+' [data-warehouse-supply="CARE-IRON"]');
        assert.equal(await page.$('[data-fixture-placement="CARE-IRON"]'),null);
        assert.equal((await requests()).length,0);
        outcomes.push('intrants en réserve');
        checks.push({width,touch,passed:true,outcomes,unchangedZones:original.length,noWrites:true});
        continue;
      }
      if (repairLighting && witness) {
        const status = '[data-room-life-status]', repair = '[data-room-life-repair]';
        const scope = '[data-coverage-details="lighting"]';
        async function choose(index) {
          if (!(await page.$(scope))) {
            await activate('[data-plan-crop-hit="north"]');
            await activate('[data-warehouse-zone-lamps]');
          }
          await page.waitForSelector(lightPicker,{visible:true});
          await page.select(lightPicker,String(index));
        }
        await choose(1);
        await page.waitForFunction(selector => document.querySelector(selector)?.textContent === 'En panne', {}, status);
        assert.equal(await page.$('[data-lighting-beam][data-lighting-index="1"]'),null);
        await scroll(scope);
        await screenshot('lampe-en-panne');
        await activate(repair);
        await page.waitForFunction(selector => document.querySelector(selector)?.textContent.includes('non confirmée'), {}, '[data-room-life-feedback]');
        await activate(repair);
        await page.waitForFunction(selector => document.querySelector(selector)?.textContent === 'Fonctionnelle', {}, status);
        assert.deepEqual(keys,[keys[0],keys[0]]);
        await choose(0);
        await page.waitForFunction(selector => document.querySelector(selector)?.textContent === 'Fonctionnelle', {}, status);
        assert.match(await page.$eval(scope,node=>node.textContent),/17\s?520/);
        account=1;
        await page.reload({waitUntil:'domcontentloaded'});
        await enter();
        await choose(1);
        await page.waitForFunction(selector => document.querySelector(selector)?.textContent === 'En panne', {}, status);
        assert.match(await page.$eval(repair,node=>node.textContent),/96,66/);
        await activate('[data-room-life-buy-new]');
        await page.waitForSelector(product('MH-TS1000'));
        assert.equal(await witness.balance(1),100000);
        await activate(shop + ' button[aria-label="Fermer le catalogue"]');
        await page.waitForSelector(shop, {hidden:true});
        await activate(repair);
        await page.waitForFunction(selector => document.querySelector(selector)?.textContent === 'Fonctionnelle', {}, status);
        assert.equal(await witness.receipts(),2);
        assert.equal(await witness.balance(0),100000);
        assert.equal(await witness.balance(1),90334);
        await activate(scope + ' [data-close-light-coverage]');
        await activate('[data-plan-crop-hit="north"]');
        await activate('[data-warehouse-zone-action="remove"]');
        const removal = '[data-warehouse-removal]';
        await page.waitForSelector(removal + ' details summary', {visible:true});
        await activate(removal + ' details summary');
        await page.waitForFunction(selector => {
          const content = document.querySelector(selector)?.innerText.replace(/[\s\u202f]+/g,' ');
          return content?.includes('72,49') && content.includes('75 %');
        }, {}, removal);
        assert.equal(await witness.balance(1),90334);
        await screenshot('revente-lampe-reparee');
        checks.push({width,touch,passed:true,repairReceipts:2,paidCents:9666,quotedRepairedLampCents:7249});
        await witness.close();
        continue;
      }
      if (witness) {
        const hit = id => '[data-warehouse-equipment-hit="' + id + '"]';
        const near = hit('fixture-climat'), far = hit('fixture-secours');
        const status = '[data-room-life-status]', repair = '[data-room-life-repair]';
        const reach = repairFan ? '[data-air-device="fixture-climat"]' : '[data-room-effect-cell="fixture-climat"]';
        const detail = '[data-warehouse-device-sheet]';
        await activate(near);
        await page.waitForFunction(selector => document.querySelector(selector)?.textContent === 'En panne', {}, status);
        await page.waitForSelector(reach, {hidden:true});
        assert.equal(await page.$(reach), null);
        if (!repairFan) assert.equal(await page.$eval(near, node => node.getAttribute('aria-pressed')), 'true');
        await scroll(detail);
        await screenshot('climatiseur-en-panne');
        await activate(repair);
        await page.waitForFunction(selector => document.querySelector(selector)?.textContent.includes('non confirmée'), {}, '[data-room-life-feedback]');
        assert.equal(await page.$eval(status,node=>node.textContent),'En panne');
        await activate(repair);
        await page.waitForFunction(selector => document.querySelector(selector)?.textContent === 'En service', {}, status);
        await page.waitForSelector(reach);
        assert.deepEqual(keys,[keys[0],keys[0]]);
        assert.equal(await witness.receipts(),1);
        assert.equal((await saved()).cashCents,initial.cashCents);
        assert.deepEqual((await saved()).state.zones, initial.state.zones);
        assert.equal((await requests()).length,0);
        await scroll(detail);
        await screenshot('climatiseur-repare');
        await press('Escape');
        await page.waitForSelector(detail, {hidden:true});
        await activate(far);
        await page.waitForFunction(selector => document.querySelector(selector)?.textContent === 'En service', {}, status);
        assert.equal(await page.$(repair),null);
        await page.reload({waitUntil:'domcontentloaded'});
        await enter();
        assert.equal(await page.$(reach),null);
        await activate(near);
        await page.waitForFunction(selector => document.querySelector(selector)?.textContent === 'En service', {}, status);
        account=1;
        await page.reload({waitUntil:'domcontentloaded'});
        await enter();
        await activate(near);
        await page.waitForFunction(selector => document.querySelector(selector)?.textContent === 'En panne', {}, status);
        assert.match(await page.$eval(repair,node=>node.textContent),/96,66/);
        const price = 9666;
        assert.match(await page.$eval(detail,node=>node.textContent),/6 mois de jeu/);
        await activate('[data-room-life-buy-new]');
        await page.waitForSelector(product(repairFan ? 'SJ-DF16E350' : 'SIM-CLIMATE-UNIT-01'));
        assert.equal(await witness.balance(1),100000);
        await activate(shop + ' button[aria-label="Fermer le catalogue"]');
        await page.waitForSelector(shop, {hidden:true});
        if (!await page.$(repair)) await activate(near);
        await page.waitForSelector(repair, {visible:true});
        await activate(repair);
        await page.waitForFunction(selector => document.querySelector(selector)?.textContent === 'En service', {}, status);
        assert.equal(await witness.receipts(),2);
        assert.equal(await witness.balance(0),100000);
        assert.equal(await witness.balance(1),100000-price);
        checks.push({width,touch,passed:true,repairReceipts:2,successfulRecovery:true,paidCents:price});
        await witness.close();
        continue;
      }
      if (roomEquipmentOnly) {
        const original = await area();
        let before = initial;
        const choices = [
          { department: 'climate', code: 'SIM-CLIMATE-UNIT-01', cost: 28999 },
          { department: 'control', code: 'SIM-CONTROL-UNIT-01', cost: 1649 },
        ];
        for (const [index,{ department, code, cost }] of choices.entries()) {
          await openDepartment(department);
          await activate(product(code));
          await page.waitForSelector('[data-fixture-placement="' + code + '"]', { visible: true });
          await activate('[data-irrigation-suggest-location]');
          await page.waitForSelector('[data-room-equipment-preview]');
          await page.waitForSelector('[data-room-effect-zone="north"]', { timeout: 5000 });
          assert.ok(await page.$$eval('[data-room-effect-zone]', els => els.some(el => el.dataset.roomEffectZone === 'north')));
          assert.equal(await page.$$('[data-room-effect-zone="south"]').then(a => a.length), 0);
          await screenshot('portee-' + department);
          assert.equal((await requests()).length, index);
          assert.deepEqual(await area(), original);
          await activate('[data-warehouse-confirm-placement]');
          await page.waitForSelector(plan);
          assert.equal(await number(plan+' [data-warehouse-plan-payable-cents]', 'data-warehouse-plan-payable-cents'), cost);
          await commitPlan(before.revision + 1);
          const installed = await saved();
          assert.equal(installed.cashCents, before.cashCents - cost);
          assert.deepEqual(installed.state.zones, initial.state.zones);
          assert.ok(installed.state.roomEquipment.some(item => item.code === code));
          before = installed;
          assert.equal(await page.$$('[data-room-effect-cell]').then(a=>a.length), 0, 'coverage should close after confirming');
        }
        await page.reload({waitUntil:'domcontentloaded'});
        await enter();
        assert.deepEqual((await saved()).state.roomEquipment, before.state.roomEquipment);
        assert.equal(await page.$$('[data-room-equipment-marker]').then(a=>a.length), 2);
        assert.equal(await page.$$('[data-room-effect-cell]').then(a=>a.length), 0, 'idle map must not show any area');
        const [climate, control] = choices.map(({code}) => before.state.roomEquipment.find(item => item.code === code));
        const hit = id => '[data-warehouse-equipment-hit="' + id + '"]';
        const requestsBeforeInspection = (await requests()).length;
        const reach = id => '[data-room-effect-cell="' + id + '"]';
        await activate(hit(climate.id));
        await page.waitForSelector(reach(climate.id));
        assert.equal(await page.$(reach(control.id)), null);
        assert.equal(await page.$eval(hit(climate.id), el => el.getAttribute('aria-pressed')), 'true');
        await page.waitForSelector('[data-room-machine-detail]');
        await press('Escape');
        await page.waitForSelector('[data-room-machine-detail]', {hidden:true});
        await activate(hit(control.id));
        await page.waitForSelector(reach(control.id));
        assert.equal(await page.$(reach(climate.id)), null);
        await press('Escape');
        await page.waitForSelector('[data-room-machine-detail]', {hidden:true});
        assert.equal(await page.$('[data-room-effect-cell]'), null, 'closing the sheet clears the effect area');
        await activate(hit(climate.id));
        await page.waitForSelector(reach(climate.id));
        await press('Escape');
        await page.waitForSelector('[data-room-machine-detail]', {hidden:true});
        assert.equal((await requests()).length, requestsBeforeInspection, 'equipment inspection cannot change a save');
        checks.push({width,touch,passed:true,charges:choices.map(x=>x.cost), unchangedZones:original.length,reloaded:true,focusOnly:true});
        continue;
      }
      if (process.argv.includes('--climate-control-only')) { checks.push(await climateControlScenario(initial)); continue; }
      assert.equal(initial.cashCents, 80000);
      assert.equal(initial.state.zones.length + initial.state.serviceZones.length + initial.state.airPlacements.length + initial.state.equipment.length, 0);
      assert.deepEqual(await area(), []);
      assert.equal((await requests()).length, 0);
      await scroll(map);
      await page.waitForSelector(map + ':not([data-renderer="loading"])');
      await screenshot('entrepot-vide');
      await openDepartment('substrate');
      assert.match(await page.$eval(shop, node => node.innerText), /800/);
      assert.equal(await page.$eval(shop + ' [data-warehouse-shop-category="substrate"]', node => node.getAttribute('aria-selected')), 'true');
      assert.equal(await page.$(target('starter')), null);
      await screenshot('boutique-support');
      await activate(product('SIM-SUBSTRATE-01'));
      await waitForMap();
      assert.deepEqual(await area(), [], 'Choisir un produit ne crée aucune zone');
      assert.deepEqual(await saved(), initial, 'La boutique ne débite pas le budget');
      await press('ArrowRight'); await press('ArrowDown');
      if (touch) await cursorTap();
      else { await press('Enter'); await press('Enter'); }
      await activate('[data-warehouse-confirm-zone]');
      await page.waitForSelector(zones);
      const [first] = await area();
      assert.deepEqual([first.width, first.depth], [1, 1]);

      await chooseProduct('substrate', 'SIM-SUBSTRATE-01');
      await scroll(map);
      await waitForMap();
      for (let step = 0; step < 5; step++) await press('ArrowRight');
      await press('ArrowDown');
      if (touch) await cursorTap();
      else { await press('Enter'); await press('Enter'); }
      await activate('[data-warehouse-confirm-zone]');
      await page.waitForFunction(selector => document.querySelectorAll(selector).length === 2, {}, zones);
      const [, second] = await area();
      assert.ok(second.id && first.id !== second.id);
      assert.deepEqual(await saved(), initial);

      await page.waitForSelector('[data-warehouse-tool="resize"]:enabled');
      await activate('[data-warehouse-tool="resize"]');
      if (touch) { await scroll(map); await resizeTouch(second.id); }
      else { await page.focus(map); await press('ArrowRight'); }
      await activate('[data-warehouse-confirm-zone]');
      await page.waitForFunction((selector, id) => [...document.querySelectorAll(selector)].some(node => node.dataset.growFootprint === id && node.dataset.width === '2'), {}, zones, second.id);

      await chooseProduct('lighting', 'SIM-LIGHT-02');
      await page.waitForSelector(target(first.id));
      await page.waitForSelector(target(second.id));
      await page.waitForFunction(() => document.activeElement.closest('[data-warehouse-placement="SIM-LIGHT-02"]') !== null);
      assert.equal(await page.$eval(target(first.id), node => {
        const bounds = node.getBoundingClientRect();
        return bounds.top >= 0 && bounds.bottom <= innerHeight;
      }), true, 'Les cibles restent visibles après la fermeture de la boutique');
      await screenshot('cibles-eclairage');
      await activate(target(first.id));
      await chooseProduct('control', 'SIM-CONTROL-UNIT-01');
      assert.equal(await page.$('[data-warehouse-build-target]'), null);
      await activate('[data-irrigation-suggest-location]');
      await activate('[data-warehouse-confirm-placement]');
      assert.deepEqual(await saved(), initial, 'Le tracé, les équipements et l’agrandissement restent au brouillon');
      assert.deepEqual(await requests(), []);
      await page.waitForSelector(plan);
      await chooseProduct('lighting', 'SIM-LIGHT-03');
      await activate(target(first.id));
      await page.waitForSelector(plan + ' [data-warehouse-plan-shortfall-cents]');
      const shortfall = await number(plan + ' [data-warehouse-plan-shortfall-cents]', 'data-warehouse-plan-shortfall-cents');
      assert.ok(shortfall > 0);
      assert.equal(await page.$eval(plan + ' [data-warehouse-action="save"]', node => node.disabled), true);
      assert.deepEqual(await requests(), []);
      await scroll(plan);
      await screenshot('budget-insuffisant');
      await chooseProduct('lighting', 'SIM-LIGHT-02');
      await activate(target(first.id));
      await page.waitForSelector(plan + ' [data-warehouse-plan-shortfall-cents]', { hidden: true });
      const payable = await number(plan + ' [data-warehouse-plan-payable-cents]', 'data-warehouse-plan-payable-cents');
      assert.ok(payable > 0 && payable < initial.cashCents);
      await scroll(plan);
      await screenshot('devis');
      await activate(plan + ' [data-warehouse-action="save"]');
      await page.waitForFunction(() => window.__snapshot.revision === 2);
      const receipt = await saved();
      const [firstZone, secondZone] = receipt.state.zones;
      assert.equal((await requests()).length, 1);
      assert.equal((await requests())[0].expectedCostCents, payable);
      assert.equal(receipt.cashCents, initial.cashCents - payable);
      assert.equal(firstZone.lightingCode, 'SIM-LIGHT-02');
      assert.ok(firstZone.optionCodes.includes('SIM-SUBSTRATE-01'));
      assert.ok(!firstZone.optionCodes.includes('SIM-CONTROL-UNIT-01'));
      assert.deepEqual(secondZone.optionCodes, ['SIM-SUBSTRATE-01']);
      assert.deepEqual(receipt.state.roomEquipment.map(item => item.code), ['SIM-CONTROL-UNIT-01']);
      assert.equal(secondZone.width * secondZone.height, 2);
      assert.equal(secondZone.lightingCode, 'UNLIT', 'Un support seul ne fournit pas d’éclairage');
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await enter();
      await page.waitForSelector(zones);
      assert.deepEqual(await saved(), receipt);
      assert.deepEqual(await area(), [{ id: first.id, width: first.width, depth: first.depth }, { id: second.id, width: 2, depth: 1 }]);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await scroll(map);
      await page.waitForSelector(map + ':not([data-renderer="loading"])');
      await screenshot('plan-recharge');
      checks.push({ width, touch, passed: true, initialCashCents: initial.cashCents, shortfall, payable, cashAfterCents: receipt.cashCents, requestCount: 1, zones: await area() });
    } catch (error) {
      checks.push({ width, touch, passed: false, error: error.stack });
      await screenshot('echec').catch(() => {});
      await writeFile(resolve(output, 'echec-' + width + '.txt'), await page.$eval('body', node => node.innerText).catch(() => ''));
    } finally { await page.close().catch(() => {}); }
  }
} finally {
  const passed = checks.length === (process.argv.includes('--climate-control-only') ? 4 : process.argv.includes('--room-rays-only') ? 1 : (process.argv.includes('--room-equipment-only') || process.argv.includes('--room-life-repair') || process.argv.includes('--room-air-life') || process.argv.includes('--room-light-life')) ? 3 : 2) && checks.every(item => item.passed) && !errors.length && !blocked.length;
  await writeFile(resolve(output, 'rapport.json'), JSON.stringify({ passed, checks, errors, blocked }, null, 2));
  console.log(JSON.stringify({ passed, checks, errors, blocked }, null, 2));
  if (!passed) process.exitCode = 1;
  if (browser) await browser.close();
  server.httpServer?.closeAllConnections();
  await server.close();
}
`;
const runner = resolve(output, 'run.mjs');
const freshUrl = '/?compact&newWorkshop&persist=new-game';
const resetScenario = String.raw`
async function checkCleaning(browser, width) {
  const page = await browser.newPage();
  try {
    await page.setViewport({ width, height: width === 320 ? 740 : 900 });
    await page.evaluateOnNewDocument(() => {
      const originalNow = Date.now;
      Date.now = () => originalNow() + Number(sessionStorage.getItem('cleaning-test-time-offset') ?? 0);
    });
    const press = async selector => {
      await page.waitForSelector(selector + ':not(:disabled)', { visible: true });
      await page.focus(selector);
      await page.keyboard.press('Enter');
    };
    const enter = '[data-building="warehouse"] a[href="/arene/placard?view=workshop"]';
    const planAction = '[data-warehouse-action="cleaning"]';
    const panel = '[data-warehouse-cleaning][open]';
    const vacuum = panel + ' [data-warehouse-clean-step="vacuum"]';
    const mop = panel + ' [data-warehouse-clean-step="mop"]';
    const shop = '[data-warehouse-shop][open]';
    const read = () => page.evaluate(async () => (await fetch('/api/arena/placard/warehouse/preparations')).json());
    const openCleaning = async () => {
      await press(enter);
      await press(planAction);
      await page.waitForSelector(mop, { visible: true });
    };
    const reloadCleaning = async () => {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await openCleaning();
    };
    await page.goto(origin + '/?compact&newWorkshop&persist=cleaning-' + width, { waitUntil: 'domcontentloaded' });
    await openCleaning();
    const starting = await read();
    assert.equal(starting.entranceAirlock, false);
    assert.equal(await page.$eval(vacuum, node => node.disabled), true);
    assert.equal(await page.$eval(mop, node => node.disabled), true);
    assert.ok(await page.$eval(panel, node => node.textContent.includes('Aménager')));
    await page.keyboard.press('Escape');
    await page.waitForSelector(panel, { hidden: true });
    await press('[data-warehouse-build-shop]');
    await press(shop + ' [data-warehouse-shop-category="hygiene"]');
    for (const code of ['WAREHOUSE-VACUUM', 'WAREHOUSE-MOP']) {
      const tool = shop + ' [data-warehouse-supply="' + code + '"]';
      await press(tool + ' button');
      await page.waitForFunction(selector => document.querySelector(selector)?.textContent.includes('Possédé'), {}, tool);
    }
    assert.equal(await page.$(shop + ' [data-warehouse-clean-step]'), null);
    await press(shop + ' [aria-label="Fermer le catalogue"]');
    await press(planAction);
    await page.waitForSelector(vacuum + ':enabled');
    assert.equal(await page.$eval(mop, node => node.disabled), true);
    const initial = await read();
    const toolPrice = initial.items.filter(item => item.kind === 'equipment').reduce((sum, item) => sum + item.priceCents, 0);
    assert.equal(initial.cashCents, starting.cashCents - toolPrice);
    const choice = width === 320 ? 'auto' : 'player';
    await page.select(panel + ' select', choice);
    await press(vacuum);
    await page.waitForFunction(() => window.__snapshot.previewCleaning?.vacuum.pending);
    const pending = (await read()).cleaning.vacuum.pending;
    assert.equal(pending.workChoice, 'player');
    assert.equal(Date.parse(pending.endsAt) - Date.parse(pending.startsAt), 5 * 60000);
    await reloadCleaning();
    assert.deepEqual((await read()).cleaning.vacuum.pending, pending);
    assert.ok(await page.$eval(panel, node => node.textContent.includes('En cours · Toi')));
    assert.ok(await page.$eval(panel, node => node.textContent.includes('15 %')));
    assert.equal(await page.$eval(vacuum, node => node.disabled), true);
    assert.equal(await page.$eval(mop, node => node.disabled), true);
    await page.screenshot({ path: resolve(output, 'nettoyage-' + width + '.png') });
    await page.evaluate(() => sessionStorage.setItem('cleaning-test-time-offset', 5 * 60000));
    await reloadCleaning();
    const active = (await read()).cleaning.vacuum;
    assert.equal(active.completedAt, pending.endsAt);
    assert.equal(Date.parse(active.expiresAt) - Date.parse(active.completedAt), 28 * 3600000);
    await press(mop);
    await page.waitForFunction(() => window.__snapshot.previewCleaning?.mop.pending);
    const after = await read();
    assert.equal(after.cashCents, initial.cashCents);
    assert.equal(Date.parse(after.cleaning.mop.pending.endsAt) - Date.parse(after.cleaning.mop.pending.startsAt), 10 * 60000);
    await page.evaluate(() => sessionStorage.setItem('cleaning-test-time-offset', 15 * 60000));
    await reloadCleaning();
    assert.equal((await read()).cleaning.mop.completedAt, after.cleaning.mop.pending.endsAt);
    await page.evaluate(() => sessionStorage.setItem('cleaning-test-time-offset', 28 * 3600000));
    await reloadCleaning();
    const almostExpired = await read();
    assert.ok(Date.parse(almostExpired.cleaning.vacuum.expiresAt) > Date.parse(almostExpired.serverNow));
    assert.equal(await page.$eval(mop, node => node.disabled), true, 'L’aspiration expire avant la fin du lavage');
    return { width, entranceAirlock: initial.entranceAirlock, toolsCents: toolPrice, cashCents: after.cashCents, choice, assignedTo: pending.workChoice, vacuumMinutes: 5, mopMinutes: 10 };
  } finally {
    await page.close();
  }
}
let browser;
try {
  browser = await puppeteer.launch({ executablePath: process.env.KQ_WAREHOUSE_CHROMIUM ?? Launcher.getInstallations()[0], headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  page.setDefaultNavigationTimeout(90000);
  page.setDefaultTimeout(30000);
  const blocked = [];
  await page.setRequestInterception(true);
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.origin === origin || url.protocol === 'data:') void request.continue();
    else { blocked.push(url.origin); void request.abort(); }
  });
  await page.goto(origin + ${JSON.stringify(freshUrl)}, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-warehouse-preview-reset]');
  const purchase = await page.evaluate(async () => {
    const initial = structuredClone(window.__snapshot);
    sessionStorage.setItem('local-auth-fixture', 'signed-in');
    localStorage.setItem('local-commerce-fixture', '{"orderId":"simulation","paidCents":2600}');
    sessionStorage.setItem('lcb:warehouse-draft:v1:unrelated-owner', 'protected draft');
    const state = { ...initial.state, optionInventory: [{ code: 'SIM-LOGISTICS-02', quantity: 1 }], handlingPlacements: [{ code: 'SIM-LOGISTICS-02', x: 1, y: 1 }] };
    const response = await fetch('/api/arena/placard/warehouse', { method: 'POST', body: JSON.stringify({
      expectedRevision: initial.revision, state, expectedCostCents: ${retail['SIM-LOGISTICS-02'].unitPriceCents}, requestKey: crypto.randomUUID(),
    }) });
    const bought = await response.json();
    sessionStorage.setItem('lcb:warehouse-draft:v1:warehouse-preview', 'draft fixture');
    return { initial, bought };
  });
  assert.equal(purchase.initial.cashCents, 200_000);
  assert.equal(purchase.bought.cashCents, purchase.initial.cashCents - ${retail['SIM-LOGISTICS-02'].unitPriceCents});
  assert.equal(purchase.bought.revision, 2);
  const reopen = async () => {
    await page.goto(origin + ${JSON.stringify(freshUrl + '&rayon=nutrition')}, { waitUntil: 'domcontentloaded' });
    const catalog = '[data-warehouse-dashboard][open] [data-warehouse-input-catalog]:enabled';
    await page.waitForSelector(catalog, { visible: true });
    assert.equal(await page.$('[data-warehouse-shop][open]'), null);
    await page.click(catalog);
  };
  await reopen();
  await page.waitForFunction(() => window.__snapshot?.revision === 2);
  const press = async selector => {
    await page.waitForSelector(selector, { visible: true });
    await page.focus(selector);
    await page.keyboard.press('Enter');
  };
  await page.evaluate(() => sessionStorage.setItem('audit-preparation-interruption', 'after'));
  await press('[data-warehouse-buy-pack="CARE-IRON"]');
  await page.waitForFunction(() => document.body.textContent.includes('Vérifier l’opération'));
  const boughtPack = await page.evaluate(() => ({
    cash: window.__snapshot.cashCents, requestKey: Object.keys(window.__snapshot.previewPackReceipts)[0],
    products: document.querySelectorAll('[data-warehouse-buy-pack]').length,
  }));
  assert.equal(boughtPack.cash, purchase.bought.cashCents - 1390);
  assert.equal(boughtPack.products, 22);
  assert.doesNotMatch(await page.$eval('[data-warehouse-dashboard]', node => node.innerText), /terralba/i);
  const verify = 'button::-p-text(Vérifier l’opération)';
  await page.evaluate(() => sessionStorage.setItem('audit-preparation-account', 'warehouse-preview-other'));
  await reopen();
  await page.waitForSelector('[data-warehouse-supply="CARE-IRON"] [data-supply-stock="0"]');
  assert.equal(await page.$(verify), null, 'the other account never receives the pending operation');
  assert.equal(await page.evaluate(() => window.__preparationAttempts?.length ?? 0), 0);
  await page.evaluate(() => sessionStorage.removeItem('audit-preparation-account'));
  await reopen();
  await page.waitForSelector('[data-warehouse-supply="CARE-IRON"] [data-supply-stock="100"]');
  await page.waitForSelector(verify);
  assert.equal(await page.evaluate(() => window.__preparationAttempts?.length ?? 0), 0, 'loading the register does not submit the command');
  await page.click(verify);
  await page.waitForSelector(verify, { hidden: true });
  assert.deepEqual(await page.evaluate(() => window.__preparationAttempts), [boughtPack.requestKey]);
  assert.equal(await page.evaluate(() => window.__snapshot.cashCents), boughtPack.cash);

  await page.evaluate(() => sessionStorage.setItem('audit-preparation-interruption', 'before'));
  await press('[data-warehouse-buy-pack="CARE-IRON"]');
  await page.waitForSelector(verify);
  const outdated = await page.evaluate(() => window.__preparationAttempts.at(-1));
  await page.evaluate(() => sessionStorage.setItem('audit-preparation-new-price', '1'));
  await reopen();
  await page.waitForSelector(verify);
  await page.click(verify);
  await page.waitForFunction(() => document.body.textContent.includes('Le prix a changé.'));
  assert.deepEqual(await page.evaluate(() => window.__preparationAttempts), [outdated]);
  assert.equal(await page.$(verify), null, 'expired quote resolves the uncertain operation');
  assert.equal(await page.evaluate(() => window.__snapshot.cashCents), boughtPack.cash);
  await page.evaluate(() => sessionStorage.removeItem('audit-preparation-new-price'));
  const replay = await page.evaluate(async key => {
    const path = '/api/arena/placard/warehouse/preparations';
    const order = { action: 'purchasePack', code: 'CARE-IRON', quantity: 1, expectedCents: 1390, requestKey: key };
    const post = async body => fetch(path, { method: 'POST', body: JSON.stringify(body) });
    const repeated = await (await post(order)).json();
    const stale = await post({ ...order, expectedCents: 1, requestKey: crypto.randomUUID() });
    return { cash: repeated.cashCents, stock: repeated.items.find(item => item.code === order.code).availableQuantity, stale: stale.status };
  }, boughtPack.requestKey);
  assert.deepEqual(replay, { cash: boughtPack.cash, stock: 100, stale: 409 });
  await page.keyboard.press('Escape');
  await page.waitForSelector('dialog[open]', { hidden: true });
  page.once('dialog', dialog => void dialog.accept());
  await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), page.click('[data-warehouse-preview-reset]')]);
  await page.waitForFunction(() => window.__snapshot?.revision === 1);
  const result = await page.evaluate(() => ({
    state: window.__snapshot, receipts: Object.keys(window.__receipts), draft: sessionStorage.getItem('lcb:warehouse-draft:v1:warehouse-preview'),
    auth: sessionStorage.getItem('local-auth-fixture'), commerce: localStorage.getItem('local-commerce-fixture'),
    unrelatedDraft: sessionStorage.getItem('lcb:warehouse-draft:v1:unrelated-owner'),
  }));
  assert.deepEqual(result.state, purchase.initial);
  assert.deepEqual(result.receipts, []);
  assert.equal(result.draft, null);
  assert.equal(result.auth, 'signed-in');
  assert.deepEqual(JSON.parse(result.commerce), { orderId: 'simulation', paidCents: 2600 });
  assert.equal(result.unrelatedDraft, 'protected draft');
  assert.deepEqual(blocked, []);
  const report = { cashCents: result.state.cashCents, floor: result.state.state.floor, zones: result.state.state.zones.length,
    equipment: result.state.state.equipment.length, stockGrams: result.state.stockGrams, activeRuns: result.state.activeRuns.length,
    receipts: result.receipts.length, previewPacks: { products: boughtPack.products, persistedCharges: replay.stock, cashAfterCents: replay.cash },
    recoveredCommand: boughtPack.requestKey, rejectedExpiredCommand: outdated, otherAccountUntouched: true,
    fixtureAccountPreserved: true, fixtureOrderPreserved: true, cleaning: [] };
  if (!${recoveryOnly}) for (const width of [1440, 320]) report.cleaning.push(await checkCleaning(browser, width));
  await writeFile(resolve(output,'rapport.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
} finally {
  await browser?.close();
  server.httpServer?.closeAllConnections();
  await server.close();
}
`;
await writeFile(runner, fixture + (preview ? `console.log('Aménagement et achats au devis · partie isolée — ' + origin + ${JSON.stringify(freshUrl)});` : resetAudit ? resetScenario : scenarios));
await import(pathToFileURL(runner).href);
