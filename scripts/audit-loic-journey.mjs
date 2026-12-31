import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { installLivingBedSqlFixture } from './lib/living-bed-sql-fixture.mjs';

const manualHandoff = process.env.KQ_FIRST_SALE_HANDOFF === 'manual';
const localHandoff = manualHandoff || process.env.KQ_FIRST_SALE_HANDOFF === 'local';
const sowingPortrait = process.env.KQ_LOIC_PORTRAIT_ONLY === '1';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const guide = '[data-sylvain-guide]';
const book = '[data-sylvain-library]';
const highlight = '[data-sylvain-highlight]';
const control = name => `[data-sylvain-control="${name}"]`;
const closeGuide = 'button[data-sylvain-control="close"][aria-label="Fermer le guide"]:enabled';
const menu = 'button[aria-label="Ouvrir le menu du quartier"]';
const initialLessons = ['warehouse', 'install', 'prepare', 'supplies', 'launch', 'next'];

async function guideState(page) {
  return page.evaluate(() => {
    const key = Object.keys(localStorage).find(candidate => candidate.startsWith('kq:sylvain-guide:'));
    return key ? JSON.parse(localStorage.getItem(key)) : null;
  });
}

async function fixtureState(page) {
  return page.evaluate(() => ({
    production: window.loicFixture.read(),
    calls: window.loicFixture.calls,
  }));
}

async function waitForCompletion(page, lesson) {
  await page.waitForFunction(lesson => {
    const key = Object.keys(localStorage).find(candidate => candidate.startsWith('kq:sylvain-guide:'));
    return key && JSON.parse(localStorage.getItem(key)).completed.includes(lesson);
  }, {}, lesson);
}

async function journey(browser, origin, target, viewport, welcome) {
  const { width, height, hasTouch } = viewport;
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  let db;
  // The current starter kit includes an empty wooden bed: even the default
  // welcome route must quote and fill it before opening the seed picker.
  const needsBed = welcome || localHandoff;
  if (needsBed) {
    db = new PGlite();
    await installLivingBedSqlFixture(db);
    const id = randomUUID();
    let queue = Promise.resolve();
    await page.exposeFunction('readLocalBed', ({ body, state, cashCents }) => {
      const result = queue.then(async () => {
        await db.query('INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET cash_cents=EXCLUDED.cash_cents',[id,cashCents]);
        await db.query('INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET state=EXCLUDED.state',[id,state]);
        const { requestKey, ...command } = body ?? {};
        return (await db.query('SELECT rpc_kq_medium($1,$2,$3) s',[id,requestKey ?? null,body ? command : null])).rows[0].s;
      });
      queue = result.then(() => {}, () => {});
      return result;
    });
  }
  // Keep the Vite test modules independent between the fixture's hard reloads.
  if (needsBed) await page.setCacheEnabled(false);
  page.setDefaultNavigationTimeout(120000);
  const checkpoints = [];
  const firstDraftGestures = [];
  let welcomePack;
  const pageErrors = [];
  let phase = 'ouvrir le Quartier';
  page.on('pageerror', error => pageErrors.push(String(error)));

  const format = height === 540 ? `${width}x${height}` : `${width}`;
  const capture = name => page.screenshot({ path: resolve(target, `${name}-${format}.png`) });
  const wait = selector => page.waitForSelector(selector, { visible: true, timeout: 30000 });
  const tapText = async (selector, label) => {
    const result = await page.waitForFunction((selector, label) =>
      Array.from(document.querySelectorAll(selector)).find(button => !button.disabled && button.checkVisibility() && button.textContent.trim() === label),
    {}, selector, label);
    const button = result.asElement();
    if (hasTouch) {
      await button.scrollIntoView();
      await button.tap();
    } else {
      await button.focus();
      await page.keyboard.press('Enter');
    }
    await result.dispose();
  };
  const act = async (selector, keyboard = !hasTouch) => {
    const element = await wait(selector);
    if (keyboard) {
      await element.focus();
      await page.keyboard.press('Enter');
    } else if (hasTouch) {
      await element.tap();
    } else {
      await element.click();
    }
    await element.dispose();
  };
  const assertOnScreen = async selector => {
    await wait(selector);
    const reachable = await page.$eval(selector, node => {
      const box = node.getBoundingClientRect();
      return box.top >= 0 && box.bottom <= innerHeight && box.height >= 44
        && [box.top + 3, box.bottom - 3].every(y => node.contains(document.elementFromPoint(box.x + box.width / 2, y)));
    });
    assert(reachable, `Commande tronquée à ${width} × ${height} px : ${selector}`);
  };
  const focused = selector => page.waitForFunction(selector => document.activeElement?.matches(selector), {}, selector);
  const checkpoint = async name => {
    const metrics = await page.evaluate(({ guide, highlight }) => {
      const shown = document.querySelector(guide);
      const mark = document.querySelector(highlight);
      const guideBox = shown?.getBoundingClientRect();
      const targetBox = mark?.getBoundingClientRect();
      const overlap = Boolean(guideBox && targetBox && guideBox.width > 0 && targetBox.width > 0
        && Math.min(guideBox.bottom, targetBox.bottom) > Math.max(guideBox.top, targetBox.top)
        && Math.min(guideBox.right, targetBox.right) > Math.max(guideBox.left, targetBox.left));
      return {
        viewport: innerWidth,
        width: document.documentElement.scrollWidth,
        height: innerHeight,
        guideHeight: guideBox?.height ?? 0,
        marker: mark?.getAttribute('data-sylvain-target') ?? null,
        overlap,
        mode: shown?.getAttribute('data-mode') ?? null,
        lesson: shown?.getAttribute('data-lesson') ?? null,
      };
    }, { guide, highlight });
    assert(metrics.width <= width + 1, `Page trop large pour ${width}px à l’étape « ${name} »`);
    if (hasTouch) assert(metrics.guideHeight <= Math.ceil(metrics.height * .28), `Guide trop haut à ${width}px`);
    assert(!metrics.overlap, `Le guide couvre sa cible à l’étape « ${name} »`);
    checkpoints.push({ name, ...metrics });
  };

  try {
    await page.setViewport(viewport);
    if (welcome) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(`${origin}/arene/placard?view=hub${welcome ? '&welcome&empty&persist&poor&avatar' : ''}`, { waitUntil: 'domcontentloaded' });
    if (welcome) {
      phase = 'reprendre puis abandonner explicitement un brouillon de personnage';
      const create = '[data-arrival-create]';
      const nickname = 'dialog[open] input[autocomplete=nickname]';
      const choice = 'dialog[open] button[aria-label="Coupe de cheveux : Tresses"]';
      await act(create);
      await wait(nickname);
      await page.type(nickname, 'Marin29');
      await tapText('dialog[open] button', 'Cheveux');
      await act(choice);
      await page.keyboard.press('Escape');
      await page.waitForSelector('dialog[open][data-chanvrier-profile]', { hidden: true });
      await focused(create);
      await act(create);
      await wait(nickname);
      // The editor reopens on Visage; reopen Cheveux to verify the saved choice.
      if (!(await page.$(choice))) await tapText('dialog[open] button', 'Cheveux');
      await wait(`${choice}[aria-pressed=true]`);
      assert.equal(await page.$eval(nickname, input => input.value), 'Marin29');
      await capture('avatar-repris');
      await act('[data-profile-discard]:enabled');
      await page.waitForSelector('dialog[open][data-chanvrier-profile]', { hidden: true });
      await focused(create);
      await act(create);
      await wait(nickname);
      assert.equal(await page.$eval(nickname, input => input.value), '');
      await page.type(nickname, 'Marin29');
      await act('[data-profile-next]:enabled');
      await act('[data-profile-next]:enabled');
      const confirmation = 'dialog[open] input[name=confirm-strength]:enabled';
      if (hasTouch) await act(confirmation);
      else {
        await page.focus(confirmation);
        await page.keyboard.press('Space');
      }
      await act('[data-profile-next]:enabled');
      await wait(`${guide}[data-mode=invited]`);
      await focused(`${guide} ${control('start')}, [data-village-prototype] ${menu}`);
      assert.equal((await fixtureState(page)).calls.filter(call => call.path === '/api/arena/chanvrier' && call.method === 'POST').length, 1);
    }
    phase = 'contrôler les deux choix de l’invitation';
    await wait(`${guide}[data-mode=invited]`);
    await wait(`${guide}[data-mode=invited] ${control("close")}`);
    assert.equal(await page.$eval(`${guide} h2`, node => node.textContent), 'Tes premiers gestes');
    assert.equal(await page.$eval(`${guide} ${control('start')}`, node => node.textContent.trim()), 'Préparer mon bac');
    assert.equal(await page.$('[data-world-objective]'), null, 'L’objectif de reprise ne doit pas recouvrir le guide actif');

    await page.waitForFunction(() => typeof window.loicFixture?.read === 'function');
    const baseline = await fixtureState(page);
    assert.equal(baseline.production.cashCents, 200_000, 'Le nouveau portefeuille démarre avec 2 000 €');
    assert.equal(baseline.production.warehouse.zones.length, 0);
    if (welcome) assert.deepEqual(baseline.production.ownedBuddies, []);
    await page.waitForFunction(() => document.querySelector('[data-village-unavailable=true]') ||
      Array.from(document.querySelectorAll('[data-village-prototype] [role=status]'))
        .some(node => node.textContent.startsWith('Village 3D prêt')), { timeout: 60000 });
    if (hasTouch) {
      await assertOnScreen(`${guide} ${control('start')}`);
      await assertOnScreen(`${guide} ${control('book')}`);
    }
    await checkpoint('Invitation du Quartier');
    await capture('invitation');
    assert.equal(await page.$(book), null, 'Invitation bloquante');
    assert.equal(await page.$('[data-farm-guide], [data-releve-guide-active]'), null, 'Un ancien guide subsiste');
    await act(`${guide} ${control('start')}`, !hasTouch);
    firstDraftGestures.push('Aller à l’entrepôt');
    await wait(`${guide}[data-mode=active][data-lesson=install]`);
    await wait('[data-placard-view=workshop]');
    const started = await fixtureState(page);
    assert.deepEqual(started.production, baseline.production, 'Activer le guide a modifié la partie');
    await checkpoint('Accès direct à l’entrepôt');
    await wait('[data-sylvain-warehouse-mode=pilotage]');
    await checkpoint('Pilotage ouvert');

    let installed, price, cashAfterInstallation;
    const manualCosts = {};
    if (manualHandoff) {
      phase = 'poser le bac manuellement puis constater l’absence de lampe';
      const shop = 'dialog[data-warehouse-shop][open]';
      const map = '[data-warehouse-iso-map]';
      const choose = async (department, code) => {
        await act('[data-sylvain-target="install-material"]:enabled');
        await wait(shop);
        const item = shop + ` [data-warehouse-shop-choose="${code}"]:enabled`;
        if (!(await page.$(item))) await page.select(shop + ' select[data-sylvain-target]', department);
        await act(item);
        await page.waitForSelector(shop, { hidden: true });
      };
      const save = async name => {
        const before = (await fixtureState(page)).production;
        const due = '[data-warehouse-plan-actions] [data-warehouse-plan-payable-cents]';
        await wait(due);
        const cents = await page.$eval(due, el => Number(el.dataset.warehousePlanPayableCents));
        assert(cents > 0);
        await act('[data-warehouse-plan-actions] [data-warehouse-action=save]:enabled');
        await page.waitForFunction(revision => window.loicFixture.read().revision > revision, {}, before.revision);
        await page.waitForSelector('[data-warehouse-plan-actions] [data-warehouse-action=save]', { hidden: true });
        const after = (await fixtureState(page)).production;
        assert.equal(after.revision, before.revision + 1);
        assert.equal(after.cashCents, before.cashCents - cents);
        manualCosts[name] = cents;
        return after;
      };
      await act('[data-plan-edit-toggle]:enabled');
      await choose('substrate', 'SIM-SUBSTRATE-01');
      await focused(map);
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowDown');
      const cursor = '[data-warehouse-cursor]';
      await wait(cursor);
      const point = await page.$eval(cursor, node => {
        const box = node.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      });
      assert(await page.$eval(map, (el, {x,y}) => el.contains(document.elementFromPoint(x,y)), point));
      await page.touchscreen.tap(point.x, point.y);
      await act('[data-warehouse-confirm-zone]:enabled');
      const noLight = await save('bac');
      assert.deepEqual(noLight.warehouse.zones.map(zone => [zone.lightingCode, zone.active]), [['UNLIT',false]]);
      await wait('[data-bed-light-missing]');
      assert.equal(await page.$eval('dialog[open]:has([data-bed-light-missing])', el => [...el.querySelectorAll('button')].some(b => b.textContent.trim() === 'Préparer le semis')), false);
      await capture('bac-sans-lampe');
      await act('dialog[open]:has([data-bed-light-missing]) button[aria-label="Fermer"]');
      const zoneId = noLight.warehouse.zones[0].id;

      phase = 'installer la lampe sur le même bac';
      await choose('lighting','SIM-LIGHT-02');
      await act(`[data-warehouse-build-target="${zoneId}"]:enabled`);
      const lit = await save('lampe');
      assert.deepEqual(lit.warehouse.zones.map(zone => [zone.id, zone.lightingCode, zone.active]), [[zoneId,'SIM-LIGHT-02',true]]);
      await wait('[data-warehouse-first-installation]');
      await capture('bac-equipe');

      phase = 'installer le filet et les bocaux dans leurs pièces';
      for (const [kind,label,code] of [['drying','Séchoir','SJ-DRYIT90'],['storage','Stockage','LP-SUPER-1L']]) {
        await act(`a[data-farm-room="${kind}"]`);
        await tapText('[data-postharvest-navigation] button', `Boutique du ${label}`);
        await act(`[data-warehouse-place-device="${code}"]:enabled`);
        await act('dialog[open] form button[type=submit]:enabled');
        const result = await save(kind);
        assert(result.warehouse.serviceZones.some(zone => zone.kind === kind && zone.deviceCode === code));
      }
      await act('a[data-farm-room="warehouse"]');
      await wait(map);
      installed = await fixtureState(page);
      assert.equal(installed.production.warehouse.postHarvestLayout, 1);
      assert.equal(installed.production.warehouse.zones[0].id, zoneId);
      assert.equal(installed.calls.filter(call => call.method === 'PATCH' && call.path.endsWith('/warehouse')).length, 4);
      cashAfterInstallation = installed.production.cashCents;
      price = Object.values(manualCosts).reduce((a,b) => a+b, 0);
      assert.equal(cashAfterInstallation, baseline.production.cashCents - price);
    } else {
    phase = 'composer et examiner le premier plan';
    if (localHandoff) {
      await wait('[data-plan-edit-toggle]:enabled');
      await page.$eval('[data-warehouse-first-plan]', button => button.parentElement.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await assertOnScreen('[data-plan-edit-toggle]:enabled');
      await assertOnScreen('[data-warehouse-first-plan]:enabled');
      await capture('choix-depart');
      await act('[data-plan-edit-toggle]:enabled');
      await act('[data-sylvain-target="install-material"]:enabled');
      const shop = 'dialog[data-warehouse-shop][open]';
      const wood = shop + ' [data-warehouse-shop-choose="SIM-SUBSTRATE-01"]:enabled';
      await wait(shop);
      if (!(await page.$(wood))) await page.select(shop + ' select[data-sylvain-target]', 'substrate');
      await wait(wood);
      await capture('catalogue-manuel');
      await act(shop + ' button[aria-label="Fermer le catalogue"]');
      await act('[data-plan-edit-toggle][aria-pressed=true]:enabled');
      assert.deepEqual((await fixtureState(page)).production, baseline.production);
      await act('[data-warehouse-first-plan]:enabled');
      await wait('[data-warehouse-plan-payable-cents]');
      await act('[data-warehouse-action=reset]:enabled');
      assert.deepEqual((await fixtureState(page)).production, baseline.production);
      if (await page.$('[data-plan-edit-toggle][aria-pressed=true]')) await act('[data-plan-edit-toggle][aria-pressed=true]');
      await wait('[data-warehouse-first-plan]:enabled');
    }
    if (hasTouch) {
      if (localHandoff) await page.$eval('[data-warehouse-first-plan]', button => button.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await assertOnScreen('[data-warehouse-first-plan]:enabled');
    }
    await act('[data-warehouse-first-plan]:enabled');
    firstDraftGestures.push('Voir le devis de départ');
    const review = await page.$('[data-sylvain-target~=install-review]:enabled');
    if (review) await act('[data-sylvain-target~=install-review]:enabled');
    await review?.dispose();
    await wait('[data-warehouse-plan-payable-cents]');
    price = Number(await page.$eval('[data-warehouse-plan-payable-cents]', node => node.dataset.warehousePlanPayableCents));
    assert(price > 0 && price < baseline.production.cashCents, 'Un premier devis finançable doit être affiché');
    cashAfterInstallation = baseline.production.cashCents - price;
    const priceDetails = '[data-warehouse-plan-quote-details]';
    assert.equal(await page.$eval(priceDetails, element => element.open), false);
    await wait('[aria-label="Charges du premier cycle"]');
    await wait(guide + ' [data-first-action=quote] [data-loic-instruction]');
    const afterReserve = '[data-warehouse-plan-cash-after-reserve-cents]';
    assert.equal(await page.$$eval(afterReserve, nodes => nodes.length), 1);
    assert.equal(await page.$eval(afterReserve, node => node.getBoundingClientRect().height > 0), true);
    await capture('devis-synthese');
    await act(priceDetails + ' > summary');
    for (const [name, cents] of Object.entries({ 'cash-after': cashAfterInstallation, 'operating-cost': 9_080, analysis: 4_500, 'cash-after-reserve': cashAfterInstallation - 9_080 - 4_500 })) {
      const value = await wait(`[data-warehouse-plan-quote] [data-warehouse-plan-${name}-cents="${cents}"]`);
      await value.dispose();
    }
    await act(priceDetails + ' > summary');
    assert.equal((await guideState(page)).completed.includes('install'), false, 'Le brouillon valide le montage');
    await capture('devis');
    await checkpoint('Devis avant paiement');

    phase = 'refuser une première sauvegarde';
    await page.evaluate(() => { window.loicFixture.rejectNextSave = true; });
    await act('[data-warehouse-action=save]:enabled');
    await page.waitForFunction(() => window.loicFixture.rejectNextSave === false);
    await wait('[data-warehouse-action=save]:enabled');
    const rejected = await fixtureState(page);
    assert.deepEqual(rejected.production.warehouse, baseline.production.warehouse, 'Le refus a modifié le plan');
    assert.equal(rejected.production.cashCents, baseline.production.cashCents, 'Le refus a débité la partie');
    assert.equal((await guideState(page)).completed.includes('install'), false, 'Le refus valide le montage');
    await wait('[data-warehouse-plan-error]');
    await page.waitForFunction(selector => document.querySelector(selector)?.textContent.includes('Refus'), {}, guide + ' [data-loic-instruction]');
    assert.doesNotMatch(await page.$eval(guide, node => node.innerText), /validée|confirmée|Entrepôt ouvert|Matériel installé/);
    assert.equal(await page.$eval('[data-warehouse-plan-payable-cents]', node => Number(node.dataset.warehousePlanPayableCents)), price);
    assert.equal(await page.$eval('[data-warehouse-plan-actions] [data-warehouse-action=save]', node => node.disabled), false);
    assert.equal(await page.$('[data-warehouse-first-installation]'), null);
    await checkpoint('Refus sans validation ni débit');

    phase = 'enregistrer puis reprendre après pause';
    await act('[data-warehouse-action=save]:enabled');
    await wait(`${guide}[data-lesson=prepare]`);
    installed = await fixtureState(page);
    assert(installed.production.warehouse.zones.length > 0);
    assert.equal(baseline.production.cashCents - installed.production.cashCents, price, 'Le débit ne correspond pas au devis');
    assert.equal(installed.production.cashCents, cashAfterInstallation);
    const installationCalls = installed.calls.filter(call => call.method === 'PATCH' && call.path === '/api/arena/placard/warehouse');
    assert.equal(installationCalls.length, 2);
    assert.deepEqual(installationCalls.map(call => call.body.expectedCostCents), [price, price]);
    assert.deepEqual(installationCalls[0].body.state, installationCalls[1].body.state, 'Le nouvel essai doit conserver le brouillon');
    await checkpoint('Zone enregistrée au prix confirmé');

    phase = 'revoir le plan enregistré puis ouvrir directement le choix de variété';
    const installedPrepare = '[data-warehouse-first-installation] [data-warehouse-campaign-action=start]';
    await wait(`[data-warehouse-first-installation] [data-first-installation-cash="${cashAfterInstallation}"]`);
    assert.match(await page.$eval('[data-warehouse-first-installation]', element => element.textContent), needsBed ? /Matériel installé.*Remplir mon bac/ : /Zone équipée pour semer/);
    assert.match(await page.$eval('[data-warehouse-first-installation] [data-first-harvest-preparation]', element => element.textContent), /Matériel de récolte installé.*séchage.*stockage/);
    await focused(installedPrepare);
    if (needsBed) {
      await wait(guide + ' [data-first-action=bed] [data-loic-instruction]');
      assert.match(await page.$eval(guide + ' [data-loic-instruction]', node => node.innerText), /mélange/);
      await act(guide + ' ' + control('locate'));
      await focused(installedPrepare);
    }
    await capture('confirmation-travaux');
    await act('[data-warehouse-review-installed]');
    await focused('[data-warehouse-iso-map]');
    assert.deepEqual((await fixtureState(page)).production, installed.production);
    await act(installedPrepare);
    }
    let cashAfterBed = cashAfterInstallation;
    const plantedZone = installed.production.warehouse.zones[0].id;
    if (needsBed) {
      phase = 'recharger puis remplir le même bac';
      const openBed = '[data-bed-compose-now]';
      if (!manualHandoff) await wait(openBed);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await wait('[data-warehouse-iso-map]');
      await page.goto(`${origin}/arene/placard?view=workshop&zone=${encodeURIComponent(plantedZone)}&welcome&empty&persist&poor&avatar`, { waitUntil: 'domcontentloaded' });
      await act(openBed);
      await act('[data-bed-mix-quote]:enabled');
      await act('[aria-label="Devis de remplissage"] button:enabled');
      await act('[aria-label="Confirmation du bac"] button:first-child:enabled');
      await wait('[data-bed-dashboard]');
      cashAfterBed = (await fixtureState(page)).production.cashCents;
      assert(cashAfterBed < cashAfterInstallation, 'Le mélange doit avoir son propre coût');
      await capture('meme-bac-rempli');
      const fill = (await fixtureState(page)).calls.find(call => call.body?.action === 'bed-mix');
      assert.equal(fill?.body.zoneId, plantedZone);
      await act('[data-bed-panel="reserve"]');
      await tapText('button', 'Préparer le semis');
    }
    await wait('[data-sylvain-culture-setup]');
    const prepareTarget = welcome ? '[data-empty-buddie-collection] [data-sylvain-target~=prepare-packs]' : '[data-culture-buddie-picker] [data-buddie-select]';
    await focused(prepareTarget);
    assert.deepEqual((await guideState(page)).completed.filter(id => initialLessons.includes(id)), ['warehouse', 'install']);
    assert.equal((await fixtureState(page)).production.cashCents, cashAfterBed);
    const preparedFarm = (await fixtureState(page)).production;
    await checkpoint('Depuis le plan enregistré, focus direct sur la variété ou le pack requis');
    await capture('preparation-directe');

    if (process.env.KQ_LOIC_BED_ONLY === '1') return {
      width, height, touch: hasTouch, firstDraftGestures, checkpoints, installationCostCents: price,
      plantedZone, soilCostCents: cashAfterInstallation - cashAfterBed, pageErrors, progress: await guideState(page),
    };
    if (!sowingPortrait) {
    phase = 'reprendre après pause et rechargement';
    await act(`${guide} ${control('pause')}`);
    await wait(`${guide}[data-mode=paused]`);
    await wait(`${guide}[data-mode=paused] ${closeGuide}`);
    await page.waitForSelector(highlight, { hidden: true });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await wait(`${guide}[data-mode=paused]`);
    assert.equal((await guideState(page)).completed.includes('install'), true);
    assert.equal((await fixtureState(page)).production.cashCents, cashAfterBed);
    await act(`${guide} ${control('resume')}`);
    await wait(`${guide}[data-lesson=prepare]`);
    await checkpoint('Pause et progression conservées au rechargement');

    phase = 'fermer le guide en cours puis le retrouver depuis le menu';
    const prepareMarker = welcome ? 'prepare-packs' : 'prepare-choice';
    await wait(`${highlight}[data-sylvain-target~=${prepareMarker}]`);
    const activeClose = `${guide}[data-mode=active] ${closeGuide}`;
    await wait(activeClose);
    assert.equal(await page.$eval(activeClose, button => button.tabIndex), 0, 'La croix est inaccessible avec Tab');
    const beforeClose = await guideState(page);
    await capture('croix-active');
    await act(activeClose, !hasTouch);
    await page.waitForSelector(`${guide}[data-mode=off][hidden]`);
    await page.waitForFunction(selector => document.querySelector(selector) === null, {}, highlight);
    assert.equal(await page.$(book), null, 'La fermeture directe ouvre le carnet');
    const closed = { ...beforeClose, mode: 'off' };
    assert.deepEqual(await guideState(page), closed, 'La fermeture change les étapes du guide');
    assert.deepEqual((await fixtureState(page)).production, preparedFarm, 'Fermer le guide modifie la partie');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector(`${guide}[data-mode=off][hidden]`);
    await wait('[data-sylvain-culture-setup]');
    assert.equal(await page.$(highlight), null, 'Un repère revient après rechargement');
    assert.deepEqual(await guideState(page), closed, 'La fermeture ou les acquis se perdent au rechargement');
    await checkpoint('Fermeture directe du guide et du repère conservée au rechargement');
    await capture('guide-ferme');
    await act(menu, !hasTouch);
    await act('dialog[open] [data-arena-learning-trigger]', !hasTouch);
    await wait(book);
    assert.deepEqual(await guideState(page), closed, 'L’ouverture du carnet réactive le guide');
    await act(`${book} ${control('resume')}`, !hasTouch);
    await wait(`${guide}[data-mode=active][data-lesson=prepare]`);
    await wait(`${highlight}[data-sylvain-target~=${prepareMarker}]`);
    await checkpoint('Carnet rouvert par le menu et repère restauré après reprise volontaire');

    }

    phase = 'placer une variété disponible';
    if (welcome) {
      phase = 'obtenir les premiers Buddies via le pack de bienvenue';
      await wait('[data-empty-buddie-collection] [data-sylvain-target~=prepare-packs]');
      assert.equal(await page.$('[data-culture-buddie-change]:enabled'), null, 'Le joueur peut choisir avant d’avoir une variété');
      if (!sowingPortrait) await act(`${guide} ${control('locate')}`);
      await act('[data-empty-buddie-collection] [data-sylvain-target~=prepare-packs]:enabled');
      await wait('[data-placard-view=shop]');
      await wait('[data-buddie-pack-welcome][data-sylvain-highlight]:enabled');
      if (!sowingPortrait) await act(`${guide} ${control('locate')}`);
      await capture('pack-offert');
      await act('[data-buddie-pack-welcome]:enabled');
      await wait('[data-buddie-pack-open][data-sylvain-highlight]:enabled');
      assert.deepEqual((await fixtureState(page)).production.ownedBuddies, [], 'Récupérer un pack révèle ses cartes avant de l’ouvrir');
      if (!sowingPortrait) await act(`${guide} ${control('locate')}`);
      await act('[data-buddie-pack-open]:enabled');
      await act('[data-pack-phase=idle] [data-open-action]:enabled');
      await wait('[data-pack-phase=cards]');
      await tapText('[data-pack-phase=cards] button', 'Tout révéler');
      await wait('[data-pack-phase=recap]');
      assert.equal(await page.$$eval('[data-pack-phase=recap] button[data-buddie]', elements => elements.length), 3);
      await capture('buddies-reveles');
      await tapText('[data-pack-phase=recap] button', 'Terminer');
      await page.waitForSelector('[data-pack-phase]', { hidden: true });
      welcomePack = await page.evaluate(() => ({
        points: window.__fixture.points,
        bought: window.__fixture.purchaseCommits.buddies,
        tickets: window.__fixture.tickets.map(({ id, status }) => ({ id, status })),
        revealed: window.__fixture.buddieOpens.welcome.cards.map(({ code, rarity }) => ({ code, rarity })),
        claims: window.__fixture.requests.filter(({ method, url }) => method === 'POST' && url === '/api/account/welcome-pack').length,
        openings: window.__fixture.requests.filter(({ method, url }) => method === 'POST' && url.endsWith('/scratch')).length,
      }));
      assert.equal(welcomePack.points, 0);
      assert.equal(welcomePack.bought, 0);
      assert.equal(welcomePack.claims, 1);
      assert.equal(welcomePack.openings, 1);
      assert.deepEqual(welcomePack.tickets, [{ id: 'welcome', status: 'scratched' }]);
      assert.equal(new Set(welcomePack.revealed.map(card => card.code)).size, 3);
      assert(welcomePack.revealed.every(card => card.rarity === 'common'));
      assert.equal((await fixtureState(page)).production.cashCents, cashAfterBed, 'Le pack offert a débité le jeu');
      assert.equal((await guideState(page)).completed.includes('prepare'), false, 'Ouvrir le pack valide l’affectation');
      await checkpoint('Pack offert récupéré et ouvert sans achat');
      phase = 'revenir affecter un Buddie du pack offert';
      await act('[data-placard-back=game]');
      await wait('[data-sylvain-culture-setup]');
      if (!sowingPortrait) await act(`${guide} ${control('locate')}`);
    }
    if (!await page.$('[data-culture-buddie-picker]')) await act('[data-culture-buddie-change]:enabled');
    await act('[data-culture-buddie-picker] [data-buddie-select]:enabled', !hasTouch);
    await wait(`${guide}[data-lesson=supplies]`);
    const assigned = await fixtureState(page);
    assert(assigned.production.warehouse.zones.some(zone => zone.buddieCode), 'Variété absente du plan sauvegardé');
    if (welcome) assert(welcomePack.revealed.some(card => assigned.production.warehouse.zones.some(zone => zone.buddieCode === card.code)));
    await checkpoint('Variété affectée');

    if (!sowingPortrait) {
    phase = 'récupérer après retrait de la variété';
    await act('[data-culture-buddie-remove]:enabled', !hasTouch);
    await wait(`${guide}[data-lesson=prepare]`);
    assert((await guideState(page)).completed.includes('prepare'), 'Retirer le Buddie efface un acquis');
    const withdrawn = await fixtureState(page);
    assert(withdrawn.production.warehouse.zones.every(zone => !zone.buddieCode), 'Le retrait n’a pas été enregistré');
    assert.equal(withdrawn.production.cashCents, cashAfterBed, 'Le retrait a débité la partie');
    await capture('reprise-variete');
    await act(`${guide} ${control('locate')}`, !hasTouch);
    await act('[data-culture-buddie-change]:enabled', !hasTouch);
    await act('[data-culture-buddie-picker] [data-buddie-select]:enabled', !hasTouch);
    await wait(`${guide}[data-lesson=supplies]`);
    const reassigned = await fixtureState(page);
    assert(reassigned.production.warehouse.zones.some(zone => zone.buddieCode), 'La réaffectation n’a pas été enregistrée');
    assert.equal(reassigned.production.cashCents, cashAfterBed, 'La réaffectation a débité la partie');
    assert.equal((await guideState(page)).completed.filter(id => id === 'prepare').length, 1, 'L’acquis a été enregistré deux fois');
    await checkpoint('Prérequis retiré puis réparé sans nouveau débit');

    }

    phase = 'vérifier les stocks et confirmer le semis';
    assert.equal(await page.$('[data-kq-contract]'), null, 'Main légère est encore proposée au nouveau joueur');
    await act('[data-culture-start-review]:enabled');
    await wait('[data-launch-supplies] details[data-sylvain-supplies-ready=true]');
    await wait('[data-sowing-budget]');
    await waitForCompletion(page, 'supplies');
    await wait(`${guide}[data-lesson=launch]`);
    assert.equal((await guideState(page)).completed.includes('launch'), false, 'Le récapitulatif valide un semis');
    await checkpoint('Stocks vérifiés avant le semis');
    await capture('semis');
    const beforeLaunch = (await fixtureState(page)).production;
    assert.equal(beforeLaunch.game, null);
    if (sowingPortrait) {
      await page.evaluate(() => { window.loicFixture.rejectNextLaunch = true; });
      await act('[data-culture-confirm-start]:enabled');
      await page.waitForFunction(() => document.body.innerText.includes('Semis fictif refusé.'));
      assert.deepEqual((await fixtureState(page)).production, beforeLaunch);
      assert.equal((await guideState(page)).completed.includes('launch'), false);
      assert.equal(await page.$('[data-sylvain-run]'), null);
      await capture('semis-refuse');
      if (!(await page.$('[data-culture-confirm-start]:enabled'))) await act('[data-culture-start-review]:enabled');
    }
    await act('[data-culture-confirm-start]:enabled');
    await wait('[data-sylvain-run]');
    await waitForCompletion(page, 'launch');
    const launched = await fixtureState(page);
    assert(launched.production.game.campaign, 'La campagne n’est pas enregistrée dans la partie');
    if (needsBed) assert.equal(launched.production.game.campaign.members[0].zoneId, plantedZone);
    const progress = await guideState(page);
    assert.deepEqual(progress.completed.filter(id => initialLessons.slice(0, -1).includes(id)), initialLessons.slice(0, -1));
    await checkpoint('Semis confirmé dans la partie réelle');
    await capture('culture');
    if (localHandoff) {
      // Only the in-memory rehearsal, never credentials or a real profile.
      if (sowingPortrait) {
        assert.equal(launched.production.cashCents, beforeLaunch.cashCents, "Pas de débit au semis, comme annoncé");
        assert.equal(launched.calls.filter(call => call.method === 'POST' && call.path.endsWith('/runs')).length, 2, 'Un refus simulé et une seule création effectuée');
        assert.equal(launched.production.game.campaign.members.length, 1);
      }
      await page.reload({ waitUntil: 'domcontentloaded' });
      await wait('[data-sylvain-run]');
      const resumed = await fixtureState(page);
      assert.deepEqual(resumed.production, launched.production);
      if (sowingPortrait) {
        const runId = resumed.production.game.campaign.leaderRunId;
        assert.equal(await page.$eval('[data-sylvain-run]', node => node.dataset.sylvainRun), runId);
        await wait('[data-sylvain-run] [data-culture-work-status][data-work-source], [data-sylvain-run] [data-first-sown-next]');
        await checkpoint('Même semis et tâche suivante au rechargement');
        await capture('semis-repris');
      }
      assert.equal(resumed.calls.filter(call => call.method === 'POST' && call.path.endsWith('/runs')).length, 0);
      assert.deepEqual(pageErrors, []);
      await writeFile(resolve(target, `first-sale-handoff-${width}.json`), JSON.stringify(resumed.production, null, 2));
      return { width, height, touch: hasTouch, seededFromBrowser: true, plantedZone, price, cashAfterBed, manualCosts, checkpoints, ...(sowingPortrait ? { runId: resumed.production.game.campaign.leaderRunId, launchCalls: launched.calls.filter(call => call.method === 'POST' && call.path.endsWith('/runs')).length, cashBeforeLaunch: beforeLaunch.cashCents, cashAfterLaunch: launched.production.cashCents, progress: await guideState(page) } : {}) };
    }

    phase = 'retrouver la prochaine échéance';
    if (!progress.completed.includes('next')) {
      await act(`${guide} ${control('locate')}`, !hasTouch);
      const warehouse = await page.$('[data-placard-view=game] [data-sylvain-highlight][data-sylvain-target~=warehouse]');
      if (warehouse) await act('[data-placard-view=game] [data-sylvain-highlight][data-sylvain-target~=warehouse]');
      await warehouse?.dispose();
      await waitForCompletion(page, 'next');
    }
    await checkpoint('Prochaine échéance consultée');
    const completed = await guideState(page);

    phase = 'fermer la fiche de zone sans modifier la culture';
    const zoneSheet = 'dialog[open]:is([data-warehouse-zone-menu], [data-warehouse-culture-sheet])';
    if (await page.$(zoneSheet)) {
      await act(`${zoneSheet} button[aria-label="Fermer"]`, !hasTouch);
      await page.waitForSelector(zoneSheet, { hidden: true });
      assert.deepEqual((await fixtureState(page)).production, launched.production, 'Fermer la zone a changé la partie');
      assert.deepEqual(await guideState(page), completed, 'Fermer la zone a changé les acquis');
      await checkpoint('Fiche de zone fermée, semis et acquis conservés');
    }

    phase = 'relire et désactiver le guide';
    await act(`${guide} ${control('book')}`, !hasTouch);
    await wait(book);
    await wait(`${book} [data-sylvain-initial-complete]`);
    assert.equal(await page.$eval(`${book} [role=meter]`, meter => `${meter.getAttribute('aria-valuenow')}/${meter.getAttribute('aria-valuemax')}`), '6/6');
    assert.equal(await page.$$eval(`${book} [data-sylvain-library-additional] [data-sylvain-lesson]`, lessons => lessons.length), 31);
    await act(`${book} [data-sylvain-lesson=warehouse] summary`, !hasTouch);
    await wait(`${book} [data-sylvain-lesson=warehouse] details[open]`);
    assert.deepEqual(await guideState(page), completed, 'La relecture a changé la progression');
    assert.deepEqual((await fixtureState(page)).production, launched.production, 'La relecture a changé la partie');
    await capture('carnet');
    if (await page.$(`${book} ${control('skip')}`)) {
      const current = await page.$eval(guide, node => node.dataset.lesson);
      await act(`${book} ${control('skip')}`);
      await page.waitForSelector(book, { hidden: true });
      assert((await guideState(page)).skipped.includes(current), 'L’étape passée n’est pas mémorisée');
      assert.deepEqual((await fixtureState(page)).production, launched.production, 'Passer une étape a changé la partie');
      await act(`${guide} ${control('book')}`);
    }
    await act(`${book} ${control('off')}`);
    await page.waitForSelector(book, { hidden: true });
    await page.waitForSelector(`${guide}[data-mode=off][hidden]`);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector(`${guide}[data-mode=off][hidden]`);
    assert.deepEqual((await fixtureState(page)).production, launched.production, 'Désactiver le guide a changé la partie');
    await checkpoint('Relecture, passage et désactivation sans action de jeu');

    phase = 'ouvrir le carnet depuis le menu après désactivation';
    await act(menu, !hasTouch);
    await act('dialog[open] [data-arena-learning-trigger]', !hasTouch);
    await wait(book);
    assert.equal((await guideState(page)).mode, 'off', 'Le menu réactive le guide sans demande');
    await act(`${book} ${control('resume')}`, !hasTouch);
    await wait(`${guide}[data-mode=active]`);
    await checkpoint('Carnet depuis le menu et reprise volontaire');
    phase = 'vérifier le même lot et la même échéance après rechargement';
    const timedRunId = await page.evaluate(() => window.loicFixture.addFirstCycle());
    await page.goto(`${origin}/arene/placard?view=game&run=${encodeURIComponent(timedRunId)}`, { waitUntil: 'domcontentloaded' });
    const firstSownNext = '[data-first-sown-next="waiting"]';
    await wait(firstSownNext + ' time');
    const readNext = () => page.$eval(firstSownNext, node => ({
      runId: node.closest('[data-culture-run]').dataset.cultureRun,
      next: node.querySelector('time').dateTime,
      text: node.textContent,
      count: document.querySelectorAll('[data-first-sown-next], [data-culture-dice-waiting]').length,
    }));
    const firstNext = await readNext();
    assert.equal(firstNext.runId, timedRunId);
    assert.equal(firstNext.count, 1);
    assert.match(firstNext.text, /Campagne semée.*Prochain lancer.*heure de Paris/);
    await capture('echeance-apres-semis');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await wait(firstSownNext + ' time');
    assert.deepEqual(await readNext(), firstNext);
    assert(!(await fixtureState(page)).calls.some(call => call.method === 'POST' && call.path.endsWith('/runs')), 'Un rechargement ne doit pas ressemer');
    await checkpoint('Même lot et même échéance après rechargement');
    assert.deepEqual(pageErrors, []);
    return { width, height, touch: hasTouch, firstDraftGestures, checkpoints, welcomePack, installationCostCents: price,
      cashAfterInstallationCents: installed.production.cashCents, calls: (await fixtureState(page)).calls, progress: await guideState(page) };
  } catch (error) {
    await capture('echec');
    const evidence = await page.evaluate(({ guide, highlight, book }) => ({
      url: location.href,
      active: document.activeElement?.outerHTML.slice(0, 500),
      guide: document.querySelector(guide)?.outerHTML,
      marker: document.querySelector(highlight)?.outerHTML.slice(0, 900),
      book: Boolean(document.querySelector(book)),
      calls: window.loicFixture?.calls,
    }), { guide, highlight, book });
    await writeFile(resolve(target, `echec-${format}.json`), JSON.stringify({ phase, checkpoints, pageErrors, evidence }, null, 2));
    throw new Error(`${width} × ${height} px — ${phase}`, { cause: error });
  } finally {
    await db?.close();
    await context.close();
  }
}

export async function auditLoicJourney({ origin, output, browser, welcomeOnly = false }) {
  if (process.argv.includes("--loic-invite-mobile")) return auditLoicInviteMobile(browser, origin, output);
  if (process.argv.includes('--loic-carnet')) return auditLoicLibrary(browser, origin, output);
  const target = resolve(output, manualHandoff ? 'placement-manuel' : welcomeOnly ? 'loic-welcome' : 'loic');
  await mkdir(target, { recursive: true });
  const results = [];
  const mobile = { width: 320, height: 710, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
  const portraitOnly = process.env.KQ_LOIC_BED_ONLY === "1" || process.env.KQ_LOIC_PORTRAIT_ONLY === "1";
  const largePortrait = { ...mobile, width: 390, height: 844 };
  const viewports = localHandoff && !portraitOnly ? [{ ...mobile, width: 667, height: 375 }, { ...mobile, width: 844, height: 390 }]
    : portraitOnly ? [mobile, largePortrait]
      : [{ width: 1440, height: 900, deviceScaleFactor: 1, hasTouch: false }, mobile, largePortrait, ...(welcomeOnly ? [{ ...mobile, height: 540 }] : [])];
  for (const viewport of viewports) results.push(await journey(browser, origin, target, viewport, welcomeOnly));
  await writeFile(resolve(target, 'rapport.json'), JSON.stringify(results, null, 2));
  return results;
}

export async function auditLoicZoneChoice({ origin, output, browser }) {
  const target = resolve(output, 'choix-zone');
  await mkdir(target, { recursive: true });
  const results = [];
  for (const hasTouch of [false, true]) {
    const context = await browser.createBrowserContext();
    try {
      const page = await context.newPage();
      await page.setViewport({ width: 968, height: 536, deviceScaleFactor: 1, isMobile: hasTouch, hasTouch });
      await page.goto(`${origin}/arene/placard?view=workshop&zone=premiere-zone&zone-choice${hasTouch ? '&welcome&empty&poor&persist&manual-plan' : ''}`, { waitUntil: 'domcontentloaded' });
      const zoneAction = '[data-warehouse-zone-prepare]';
      const locate = `${guide}[data-lesson=prepare] ${control('locate')}`;
      await page.waitForSelector(`${zoneAction}[data-sylvain-highlight]`, { visible: true });
      await page.waitForSelector(locate, { visible: true });
      const unobscured = selector => page.waitForFunction(selector => {
        const control = document.querySelector(selector);
        if (!control) return false;
        const box = control.getBoundingClientRect();
        const x = box.left + box.width / 2;
        return [box.top + 4, box.top + box.height / 2, box.bottom - 4].every(y => control.contains(document.elementFromPoint(x, y)));
      }, {}, selector);
      await unobscured(zoneAction);
      const before = await fixtureState(page);
      assert.equal(before.production.ownedBuddies.length, hasTouch ? 0 : 3);
      assert.match(await page.$eval(guide, node => node.textContent), /Pilotage ou Aménager/);
      assert.equal(await page.$eval(zoneAction, node => node.textContent), 'Choisir mon Buddie');
      await page.screenshot({ path: resolve(target, `fiche-zone-${hasTouch ? 'vide' : 'remplie'}.png`) });
      if (hasTouch) await page.tap(zoneAction);
      else {
        await page.focus(locate);
        await page.keyboard.press('Enter');
      }
      const destination = hasTouch ? '[data-empty-buddie-collection] [data-sylvain-target=prepare-packs]' : '[data-culture-buddie-picker=premiere-zone] [data-buddie-select]';
      await page.waitForFunction(selector => document.activeElement?.matches(selector), {}, destination);
      await unobscured(destination);
      const note = '[data-culture-buddies] [data-first-harvest-preparation]';
      if (hasTouch) {
        await page.waitForSelector(note, { visible: true });
        assert.match(await page.$eval(note, element => element.textContent), /espace de séchage.*contenants de stockage.*peux semer/);
      } else assert.equal(await page.$(note), null, 'A complete installation does not show a missing-capacity reminder');
      const layout = await page.$eval(destination, element => {
        const box = element.getBoundingClientRect();
        const guideBottom = document.querySelector('[data-sylvain-guide]')?.getBoundingClientRect().bottom ?? 0;
        return { overlap: box.top < guideBottom, targetHeight: box.height, overflow: document.documentElement.scrollWidth > innerWidth };
      });
      assert.equal(layout.overlap, false);
      assert.equal(layout.overflow, false);
      assert.deepEqual((await fixtureState(page)).production, before.production);
      results.push({ viewport: '968 × 536', collection: hasTouch ? 'vide' : 'remplie', input: hasTouch ? 'toucher' : 'clavier', destination, layout });
      await page.screenshot({ path: resolve(target, `preparation-${hasTouch ? 'vide' : 'remplie'}.png`) });
    } finally {
      await context.close();
    }
  }
  for (const [width, height] of [[320, 710], [1280, 900]]) {
    const context = await browser.createBrowserContext();
    try {
      const page = await context.newPage();
      const touch = width < 500;
      await page.setViewport({ width, height, isMobile: touch, hasTouch: touch });
      await page.evaluateOnNewDocument(() => localStorage.setItem('kq:sylvain-guide:v1:loic-local-fixture', JSON.stringify({ mode: 'off' })));
      const activate = async selector => {
        const handle = await page.waitForSelector(selector, { visible: true });
        await handle.scrollIntoView();
        if (touch) await handle.tap(); else { await handle.focus(); await page.keyboard.press('Enter'); }
      };
      await page.goto(`${origin}/arene/placard?view=workshop`, { waitUntil: 'domcontentloaded' });
      await activate('[data-warehouse-first-plan]:enabled');
      await page.waitForSelector('[data-warehouse-plan-payable-cents="91935"]', { visible: true });
      const before = await fixtureState(page);
      assert.equal(before.production.cashCents, 200_000);
      assert.equal(before.production.warehouse.zones.length, 0);
      await activate('[data-warehouse-action=save]:enabled');
      const receipt = '[data-warehouse-first-installation]';
      await page.waitForSelector(`${receipt} [data-first-installation-cash="108065"]`, { visible: true });
      assert.match(await page.$eval(receipt, node => node.textContent), /Zone équipée pour semer.*Matériel de récolte installé.*séchage.*stockage/);
      const after = await fixtureState(page);
      assert.equal(after.production.cashCents, 108_065);
      assert.equal(after.calls.filter(call => call.method === 'PATCH' && call.path.endsWith('/warehouse')).length, 1);
      const prepare = receipt + ' [data-warehouse-campaign-action=start]';
      await page.$eval(prepare, element => element.scrollIntoView({ block: 'center' }));
      assert(await page.$eval(prepare, element => {
        const box = element.getBoundingClientRect();
        return document.documentElement.scrollWidth <= innerWidth && element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      }), 'The secondary information does not obstruct the primary action');
      await page.screenshot({ path: resolve(target, `recu-plan-complet-${width}.png`) });
      await activate(prepare);
      await page.waitForSelector('[data-culture-buddies]', { visible: true });
      assert.deepEqual((await fixtureState(page)).production, after.production, 'Entering Buddie selection does not debit again');
      results.push({ viewport: `${width} × ${height}`, plan: 'complet', paidCents: 91_935, cashCents: 108_065, couldChooseBuddie: true });
    } finally { await context.close(); }
  }
  assert(results.length > 0);
  await writeFile(resolve(target, 'rapport.json'), JSON.stringify(results, null, 2));
}

async function auditLoicLibrary(browser, origin, output) {
  const target = resolve(output, 'carnet');
  await mkdir(target, { recursive: true });
  const results = [];
  for (const [width, height] of [[390, 844], [320, 640], [844, 390], [1440, 900]]) {
    if (process.env.KQ_LOIC_WIDTH && width !== Number(process.env.KQ_LOIC_WIDTH)) continue;
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    const mobile = width !== 1440;
    const viewport = { width, height, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile };
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' && /Encountered two children with the same key/.test(message.text())) errors.push(message.text());
    });
    await page.setViewport(viewport);
    page.setDefaultTimeout(90000);
    if (mobile) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    const wait = selector => page.waitForSelector(selector, { visible: true, timeout: 20000 });
    const act = async selector => {
      const element = await wait(selector);
      await element.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (mobile) await element.tap();
      else { await element.focus(); await page.keyboard.press('Enter'); }
    };
    const openBook = async () => {
      await page.evaluate(() => window.dispatchEvent(new Event('kq:farm-guide-open')));
      await wait(book);
    };
    const snapshot = name => page.screenshot({path: resolve(target, width + '-' + name + '.png')});
    const url = origin + '/arene/placard?view=workshop&welcome&empty&persist&poor';
    try {
      await page.goto(url);
      await page.waitForSelector(guide);
      await page.waitForSelector('[data-sylvain-warehouse-room=culture]');
      await wait(guide + ' [data-invitation]');
      await snapshot('arrivee');
      const beforePaths = await fixtureState(page);
      const paths = book + ' [data-loic-point-path]';
      await act(guide + ' ' + control('book'));
      await wait(paths);
      assert.deepEqual(await page.$$eval(paths, els => els.map(el => el.dataset.loicPointPath)), ['farm', 'arena', 'tasting']);
      await snapshot('trois-parcours');
      for (const id of ['farm', 'tasting', 'arena']) {
        await act(paths + '[data-loic-point-path=' + id + ']');
        await act(book + ' [data-loic-path-detail=' + id + '] summary');
        const details = book + ' [data-loic-path-detail=' + id + '] details[open]';
        await wait(details);
        assert.deepEqual(await page.$$eval(book + ' [data-loic-path-detail]', nodes => nodes.map(node => node.dataset.loicPathDetail)), [id]);
        assert.deepEqual(await page.$$eval(book + ' [data-loic-example]', nodes => nodes.map(node => node.dataset.loicExample)), [id]);
        assert.equal(await page.$eval(book + ' [data-loic-path-detail=' + id + '] button', el => el.getBoundingClientRect().height >= 44), true);
      }
      await snapshot('parcours-expliques');
      await page.keyboard.press('Escape');
      await page.waitForSelector(book, { hidden: true });
      assert.equal(await page.evaluate(selector => document.activeElement.matches(selector), guide + ' ' + control('book')), true);
      const hubUrl = origin + '/arene/placard?welcome&empty&persist&poor';
      await page.goto(hubUrl);
      const beforeFarm = await fixtureState(page);
      await act(guide + ' ' + control('book'));
      await act(paths + '[data-loic-point-path=farm]');
      await act(book + ' [data-loic-path-detail=farm] summary');
      await act(book + ' [data-loic-path-detail=farm] button');
      await wait('[data-placard-view=workshop]');
      assert.deepEqual((await fixtureState(page)).calls.filter(call => call.method === 'POST'), beforeFarm.calls.filter(call => call.method === 'POST'));
      await page.waitForSelector(book, { hidden: true });
      await page.evaluate(() => history.back());
      await wait('[data-placard-view=hub]');
      await act(guide + ' ' + control('book'));
      await act(paths + '[data-loic-point-path=tasting]');
      await act(book + ' [data-loic-path-detail=tasting] summary');
      await page.setRequestInterception(true);
      const catchCarnet = request => {
        if (request.isNavigationRequest() && new URL(request.url()).pathname === '/arene/carnet/regular') {
          return request.respond({ status: 200, contentType: 'text/html', body: '<title>Carnet (destination contrôlée)</title><h1 data-carnet-navigation-proof>Mon Carnet</h1>' });
        }
        return request.continue();
      };
      page.on('request', catchCarnet);
      await act(book + ' [data-loic-path-detail=tasting] button');
      await wait('[data-carnet-navigation-proof]');
      assert.equal(new URL(page.url()).pathname, '/arene/carnet/regular');
      await page.setRequestInterception(false);
      page.off('request', catchCarnet);
      await page.goto(url);
      await act(guide + ' ' + control('book'));
      await act(paths + '[data-loic-point-path=arena]');
      await act(book + ' [data-loic-path-detail=arena] summary');
      await act(book + ' [data-loic-path-detail=arena] button');
      await wait('[data-loic-arena-modes]');
      assert.equal(new URL(page.url()).searchParams.get('view'), 'competition');
      assert.equal(new URL(page.url()).searchParams.get('guide'), 'loic-dice');
      await wait('#kq-ranked-note');
      assert.match(await page.$eval('#kq-ranked-note', el => el.textContent), /fermées/);
      assert.equal(await page.$eval('button[aria-describedby=kq-ranked-note]', el => el.disabled), true);
      await page.evaluate(() => Array.from(document.querySelectorAll('button')).find(el => el.textContent === 'Retour à l’intérieur')?.click());
      await act('[data-arena-station=competition-board]');
      await wait('[data-loic-arena-board]');
      if (await page.$(guide + ' ' + closeGuide)) await act(guide + ' ' + closeGuide);
      await act('[data-kq-guide-reopen=competition]');
      await wait('[data-kq-building-tutorial=competition] button[aria-expanded=true]');
      assert.match(await page.$eval('[data-kq-building-tutorial=competition]', el => el.innerText), /Table de dés/);
      const afterPaths = await fixtureState(page);
      // A hard navigation rebuilds the fixture clock; all actual game records
      // must stay identical across the three read-only destinations.
      const unchanged = ({ clock, ...production }) => {
        assert(Number.isFinite(clock));
        return production;
      };
      assert.deepEqual(unchanged(afterPaths.production), unchanged(beforePaths.production));
      assert.deepEqual(afterPaths.calls.filter(call => call.method === 'POST'), beforePaths.calls.filter(call => call.method === 'POST'));
      await page.evaluate(() => localStorage.removeItem('kq:sylvain-guide:v1:loic-local-fixture'));
      await page.goto(url);
      await act(guide + ' ' + control('start'));
      await waitForCompletion(page, 'warehouse');
      assert.equal(new URL(page.url()).searchParams.get('view'), 'workshop');
      const fresh = await fixtureState(page);
      await act(guide + ' ' + control('book'));
      await wait(book);
      await act(book + ' ' + control('skip'));
      await page.waitForSelector(book, { hidden: true });
      const skipped = await guideState(page);
      assert(skipped.skipped.includes('install'));
      await act(guide + ' ' + control('book'));
      await act(book + ' [data-sylvain-lesson=install] summary');
      await act(book + ' [data-sylvain-select=install]');
      await wait(guide + ' ' + control('follow'));
      assert.equal(await page.$(highlight), null);
      assert.deepEqual((await guideState(page)).skipped, skipped.skipped);
      await act(guide + ' ' + control('follow'));
      assert.deepEqual((await fixtureState(page)).production, fresh.production);
      await page.evaluate(() => localStorage.removeItem('kq:sylvain-guide:v1:loic-local-fixture'));
      await page.goto(url + '&history-test=partial');
      await page.waitForFunction(() => document.querySelector('[data-sylvain-guide]')?.dataset.mode === 'off');
      await openBook();
      await wait('[data-loic-history=partial]');
      assert.equal(await page.$eval(book + ' [role=meter]', el => el.getAttribute('aria-valuenow')), '3');
      assert.equal(await page.$('[data-sylvain-initial-complete]'), null);
      assert.deepEqual((await guideState(page)).skipped, []);
      const ids = await page.$$eval(book + ' [data-sylvain-lesson]', els => els.map(el => el.dataset.sylvainLesson));
      assert.equal(ids.length, 41);
      assert.equal(new Set(ids).size, 41);
      await snapshot('apres-carnet');
      const restored = await fixtureState(page);
      await act(book + ' [data-sylvain-lesson=launch] summary');
      await act(book + ' [data-sylvain-select=launch]');
      await wait(guide + ' ' + control('follow'));
      assert.equal(await page.$(highlight), null);
      assert.deepEqual((await fixtureState(page)).production, restored.production);
      assert.deepEqual((await fixtureState(page)).calls.filter(c => c.method === 'POST'), restored.calls.filter(c => c.method === 'POST'));
      await page.evaluate(() => localStorage.removeItem('kq:sylvain-guide:v1:loic-local-fixture'));
      await page.goto(url + '&section=storage&history-test=error');
      await page.waitForSelector('[data-sylvain-warehouse-room=storage]');
      await act(guide + ' ' + control('book'));
      await wait('[data-loic-history=error]');
      assert.equal(await page.$(book + ' [role=meter]'), null);
      await page.evaluate(() => { window.loicFixture.historyRepaired = true; });
      await act(book + ' [data-loic-history=error] button');
      await wait(book + ' [role=meter]');
      await act(book + ' [data-loic-here=storage]');
      const storage = book + ' [data-sylvain-lesson=storage] details[open]';
      await wait(storage);
      if (width === 390) {
        await page.setViewport({ ...viewport, width: 844, height: 390 });
        await wait(storage);
        await page.setViewport(viewport);
        await wait(storage);
      }
      assert.equal(await page.$eval(book, el => el.scrollWidth <= el.clientWidth + 1), true);
      await snapshot('stockage');
      await page.keyboard.press('Escape');
      await page.waitForSelector(book, { hidden: true });
      if (await page.$(guide + ' ' + closeGuide)) await act(guide + ' ' + closeGuide);
      assert.equal(new URL(page.url()).searchParams.get('section'), 'storage');
      assert.equal((await guideState(page)).mode, 'off');
      assert.deepEqual(errors, []);
      results.push({ width, height, mobile, steps: skipped.skipped, restored: 3, lessons: ids.length, paths: 3, arenaRankedClosed: true, noWrite: true, errors });
      await writeFile(resolve(target, width + '-verification.json'), JSON.stringify(results.at(-1), null, 2));
    } catch (error) {
      console.error(error, errors, await page.evaluate(() => document.body.innerText.slice(0, 450)));
      await snapshot('error').catch(() => {});
      throw error;
    } finally { await context.close(); }
  }
  assert(results.length > 0);
  await writeFile(resolve(target, 'rapport.json'), JSON.stringify(results, null, 2));
}

async function auditLoicInviteMobile(browser,origin,output) {
  const target=resolve(output,"loic-invitation");
  await mkdir(target,{recursive:true});
  const result=[];
  for(const [width,height] of [[320,568],[390,844],[568,320],[844,390],[1440,900]]) {
    const context=await browser.createBrowserContext();
    try {
      const page=await context.newPage();
      const touch=width<1000;
      await page.setViewport({width,height,hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
      await page.goto(origin+"/arene/placard?welcome&empty&persist&poor",{waitUntil:"domcontentloaded"});
      await page.waitForSelector(guide+" [data-invitation]",{visible:true,timeout:60000});
      const visible=await page.$$eval(guide+" [data-invitation] button", nodes=>{
        const anchor=document.querySelector("[data-sylvain-guide]").getBoundingClientRect();
        return nodes.map(node=>{
          const rect=node.getBoundingClientRect();
          const hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
          return {height:rect.height,inside:rect.x>=0&&rect.right<=innerWidth+1&&rect.y>=Math.max(0,anchor.top)-1&&rect.bottom<=Math.min(anchor.bottom,innerHeight)+1,hit:node===hit||node.contains(hit)};
        });
      });
      assert(visible.length>=2&&visible.every(item=>item.height>=44&&item.inside&&item.hit),JSON.stringify({width,height,visible}));
      const button=await page.waitForSelector(guide+" "+control("book"),{visible:true});
      if(touch) await button.tap(); else {await button.focus();await page.keyboard.press("Enter");}
      await page.waitForSelector(book,{visible:true});
      assert.deepEqual(await page.$$eval(book+" [data-loic-point-path]",els=>els.map(el=>el.dataset.loicPointPath)),["farm","arena","tasting"]);
      assert.deepEqual((await fixtureState(page)).calls.filter(call=>call.method==="POST"),[]);
      const choices=book+" [data-loic-point-path]";
      const layout=await page.$$eval(choices,buttons=>buttons.map(button=>{
        const {top,bottom,left,right,height}=button.getBoundingClientRect();
        return {name:button.textContent,top,bottom,height,hit:document.elementFromPoint((left+right)/2,(top+bottom)/2)===button};
      }));
      assert.deepEqual(layout.map(item=>item.name),["Ferme","Table","Carnet"]);
      assert(layout.every(item=>item.top>=0&&item.bottom<=height&&item.height>=44&&item.hit),JSON.stringify(layout));
      await page.screenshot({path:resolve(target,`${width}x${height}.png`)});
      await page.evaluate(()=>document.documentElement.style.fontSize="150%");
      await page.focus(choices+"[data-loic-point-path=tasting]");
      await page.keyboard.press("Enter");
      const summary=book+" [data-loic-path-detail=tasting] summary";
      await page.focus(summary);
      await page.keyboard.press("Enter");
      assert(await page.$eval(summary,node=>node.parentElement.open&&node.matches(":focus-visible")&&node.closest("[data-app-dialog-body]").scrollWidth<=node.closest("[data-app-dialog-body]").clientWidth+1));
      await page.evaluate(()=>document.documentElement.style.removeProperty("font-size"));
      if(width===390) {
        await page.tap(book+" [data-loic-point-path=arena]");
        const arena=await page.waitForSelector(book+" [data-loic-path-detail=arena] button",{visible:true});
        await arena.tap();
        await page.waitForSelector("[data-loic-arena-modes]",{visible:true,timeout:60000});
        assert.equal(new URL(page.url()).searchParams.get("guide"),"loic-dice");
        assert.deepEqual((await fixtureState(page)).calls.filter(call=>call.method==="POST"),[]);
      }
      if (width===320 || width===1440) {
        const key=async selector=>{
          await page.waitForSelector(selector,{visible:true,timeout:10000});
          await page.focus(selector);
          await page.keyboard.press("Enter");
        };
        const focused=selector=>page.waitForFunction(sel=>document.activeElement?.matches(sel),{timeout:5000},selector);
        const menu="[data-placard-menu-trigger]";
        const back="[data-village-toolbar-return]";
        await page.keyboard.press("Escape");
        await focused(guide+" "+control("book"));
        await key(menu);
        for (const [id,building] of [["competition","collection"],["school","arena"],["arena",""]]) {
          const item='dialog[open] [data-placard-nav="'+id+'"]';
          await page.focus(item);
          await page.waitForFunction(place=>document.querySelector("[data-village-focus]")?.dataset.villageFocus===place,{timeout:5000},building);
          const size=await page.$eval(item,el=>{
            const caption=el.querySelector("small");
            return {overflow:el.scrollWidth-el.clientWidth,lines:caption.getBoundingClientRect().height/parseFloat(getComputedStyle(caption).lineHeight)};
          });
          assert(size.overflow<=1&&size.lines<=2.1,JSON.stringify({id,size,width}));
        }
        await page.screenshot({path:resolve(target,`menu-${width}.png`)});
        await key('dialog[open] [data-placard-nav="school"]');
        await page.waitForSelector("[data-school-home]",{visible:true,timeout:10000});
        assert(await page.$eval("[data-school-destination=ranking]",button=>button.closest("details")?.open===false));
        await key("[data-school-home] details summary");
        await key("[data-school-destination=ranking]");
        await key("[data-school-home-return]");
        await focused("[data-school-destination=ranking]");
        await key(back);
        await focused(menu);
        await key("[data-village-objective-trigger]");
        await focused("[data-placard-lobby]");
        await key(back);
        await key("[data-village-building=arena]");
        await page.waitForSelector("[data-school-library-only]");
        await key(back);
        await focused("[data-village-building=arena]");
        await key("[data-village-building=collection]");
        const entry='[data-building=collection] a[href$="view=competition"]';
        await key(entry);
        await page.waitForSelector("[data-kq-competition]");
        assert.equal(await page.$("[data-placard-back=hub]"),null);
        await key(back);
        await focused(entry);
        assert.deepEqual((await fixtureState(page)).calls.filter(call=>call.method==="POST"),[]);
      }
      result.push({width,height,layout,controls:visible.length,gameWrites:0});
      console.log("Guide Loïc",width,height,"invitation et trois parcours OK");
    } finally {await context.close();}
  }
  await writeFile(resolve(target,"rapport.json"),JSON.stringify(result,null,2));
}
