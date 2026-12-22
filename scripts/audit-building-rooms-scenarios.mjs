import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const roomActivities = {
  bank: {
    bank: 'view=treasury&pole=bank&section=loans',
    savings: 'view=treasury&pole=bank&section=savings',
    stocks: 'view=treasury&pole=bank&section=stocks',
    crypto: 'view=treasury&pole=bank&section=crypto',
  },
  office: {team: 'view=staff', 'team-register': 'view=staff&section=team', recruitment: 'view=staff&section=candidates', accounts: 'view=staff&section=accounting'},
  market: {'commerce-overview': 'view=market&section=overview', 'commerce-prospect': 'view=market&section=prospecting', 'commerce-boutique': 'view=market&section=showcase', 'commerce-studio': 'view=market&section=management&business=brand', 'commerce-collections': 'view=market&section=management&business=merch', communication: 'view=market&section=management&business=marketing'},
  missions: {missions: 'view=missions', community: 'view=missions&section=community'},
  arena: {jury: 'view=arena', 'arena-storage': 'view=harvests&section=storage'},
  shop: {packs: 'view=shop', collection: 'view=shop&tab=collection', buddies: 'view=shop&section=buddies'},
};
const path = '/arene/placard';
const activityBubble = '#village-building-activities';
const activityPanel = '[data-village-activity-panel]';
const roomQuery = id => `view=hub&room=${id}`;
const roomSelector = id => `[data-building-room="${id}"]`;
const link = query => `a[href="${path}?${query}"]`;
const fromRoom = (id, query) => `${query}&fromRoom=${id}`;
const liveCanvas = 'canvas[data-live="true"]';
const firstRoomAction = {office: 'team', missions: 'missions', arena: 'jury', shop: 'collection'};
const expandRoomActions = async (page, id) => {
  const selector = `${roomSelector(id)} [data-room-more]`;
  const disclosure = await page.$(selector);
  if (!disclosure || !(await disclosure.isVisible())) return;
  if (await disclosure.evaluate(node => node.getAttribute('aria-expanded') === 'false')) {
    const room = roomSelector(id);
    assert.equal(await page.$eval(`${room} [data-room-primary]`, node => node.dataset.buildingObject), firstRoomAction[id]);
    assert(await page.$eval(`${room} ${link('view=hub')}`, node => node.getBoundingClientRect().height >= 44), 'The village exit is visible with other actions folded');
    assert(await page.$eval(selector, node => document.getElementById(node.getAttribute('aria-controls')).getBoundingClientRect().height === 0));
    await disclosure.click();
    assert.equal(await disclosure.evaluate(node => node.getAttribute('aria-expanded')), 'true');
  }
};
export const bankReturnLink = `${activityPanel} ${link(roomQuery('bank'))}`;

export async function auditNightBuildingRooms({page, visit, results, output, exportPosters, exportDayPosters}) {
  const {default: sharp} = await import('sharp');
  const screenshotDir = resolve(output, 'building-rooms-night');
  await mkdir(screenshotDir, {recursive: true});
  const nightRoomQuery = id => `${roomQuery(id)}&world=3d&villageDay=1&villageMinute=1380`;
  const openNightRoom = id => page.evaluate(query => {
    history.replaceState(history.state, '', `/arene/placard?scenario=starter&${query}`);
    dispatchEvent(new PopStateEvent('popstate'));
  }, nightRoomQuery(id));
  const phase = minute => page.evaluate(minute => {
    const url = new URL(location.href);
    url.searchParams.set('villageMinute', minute);
    history.replaceState(history.state, '', url);
    dispatchEvent(new PopStateEvent('popstate'));
  }, minute);
  const capture = async selector => {
    const canvas = await page.waitForSelector(selector, {visible: true});
    const transparent = await page.addStyleTag({content: `
      html, body { background: transparent !important; }
      body * { visibility: hidden !important; }
      [data-building-room] ${liveCanvas} { visibility: visible !important; }
    `});
    try {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      return await canvas.screenshot({type: 'png', omitBackground: true});
    } finally {
      await transparent.evaluate(node => node.remove());
      await canvas.dispose();
    }
  };
  const enterService = async (id, destinations) => {
    const [object, query] = Object.entries(destinations)[0];
    const sign = `${roomSelector(id)} [data-building-object="${object}"]`;
    await expandRoomActions(page, id);
    await page.focus(sign);
    await page.keyboard.press('Enter');
    const url = new URLSearchParams(fromRoom(id, query));
    await page.waitForFunction(expected => {
      const current = new URLSearchParams(location.search);
      return Object.entries(expected).every(([key, value]) => current.get(key) === value) && !current.has('room');
    }, {}, Object.fromEntries(url));
    await page.waitForSelector(activityPanel, {visible: true});
    if (id === 'bank') await page.waitForSelector('#bank-panel-loans [data-bank-offer]', {visible: true});
    if (id === 'office') await page.waitForSelector('[data-staff-desk]', {visible: true});
  };
  await page.setViewport({width: 1440, height: 1000, deviceScaleFactor: 1.5});
  await visit('starter', nightRoomQuery('bank'));
  for (const [id, destinations] of Object.entries(roomActivities)) {
    await openNightRoom(id);
    const canvas = `${roomSelector(id)} ${liveCanvas}`;
    const absent = `${canvas}[data-residents="absent"]`;
    const original = await page.waitForSelector(absent, {visible: true});
    const night = await capture(absent);
    await phase(720);
    const day = await capture(`${canvas}[data-residents="present"]`);
    await phase(1380);
    const nightAfterDay = await capture(absent);
    assert.equal(await original.evaluate(node => node.isConnected && node.dataset.residents === 'absent'), true);
    await original.dispose();
    const pixels = await sharp(night).ensureAlpha().raw().toBuffer({resolveWithObject: true});
    const pixelsDay = await sharp(day).ensureAlpha().raw().toBuffer();
    const pixelsAfterDay = await sharp(nightAfterDay).ensureAlpha().raw().toBuffer();
    assert.equal(pixels.data[3], 0, `${id}: the poster background is transparent`);
    assert(pixels.data.some((value, index) => index % 4 === 3 && value === 255), `${id}: the scene is rendered`);
    assert(pixels.data.reduce((count, value, index) => count + Number(Math.abs(value - pixelsDay[index]) > 12), 0) > 500, `${id}: the rendered occupant changes`);
    assert.equal(pixels.data.equals(pixelsAfterDay), true, `${id}: no resident or stale daytime shadow after nightfall`);
    const webp = await sharp(night).resize({width: 920}).webp({quality: 88}).toBuffer();
    await writeFile(resolve(screenshotDir, `${id}-night.webp`), webp);
    if (exportPosters) await writeFile(resolve('public/placard/building-rooms', `${id}-night.webp`), webp);
    if (exportDayPosters) await sharp(day).resize({width: 920}).webp({quality: 88}).toFile(resolve('public/placard/building-rooms', `${id}.webp`));
    console.log(`${id}: stable nocturnal render`);
    await enterService(id, destinations);
    results.push({scenario: 'isometric-building-room-night', room: id, existingCanvas: true, shadowMatchesFirstNight: true, service: Object.keys(destinations)[0]});
  }
  const noWebGL = await page.evaluateOnNewDocument(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (context, ...args) {
      return ['webgl', 'webgl2', 'experimental-webgl'].includes(context) ? null : getContext.call(this, context, ...args);
    };
  });
  try {
    await page.setViewport({width: 320, height: 568, isMobile: true, hasTouch: true});
    await visit('starter', nightRoomQuery('bank'));
    for (const [id, destinations] of Object.entries(roomActivities)) {
      await openNightRoom(id);
      const poster = `${roomSelector(id)} [style*="${id === "market" ? "market-commerce-overview" : id + "-night"}.webp"]`;
      if (id === "market") assert(await page.$eval(roomSelector(id), node => node.textContent.includes("illustration de jour")));
      await page.waitForSelector(poster, {visible: true});
      await page.$eval(poster, async node => {
        const image = new Image();
        image.src = getComputedStyle(node).backgroundImage.slice(5, -2);
        await image.decode();
      });
      assert.equal(await page.$(`${roomSelector(id)} ${liveCanvas}`), null);
      await enterService(id, destinations);
      results.push({scenario: 'isometric-building-room-night-without-webgl', room: id, width: 320, poster: true, service: Object.keys(destinations)[0]});
    }
  } finally {
    await page.removeScriptToEvaluateOnNewDocument(noWebGL.identifier);
  }
}

export async function assertBankService(page, section) {
  await page.waitForSelector('[data-treasury-bank]', {visible: true});
  await page.waitForSelector(`#bank-panel-${section}[role="region"]`, {visible: true});
  assert.deepEqual(await page.$$eval('[id^="bank-panel-"]', nodes => nodes.map(node => node.id)), [`bank-panel-${section}`]);
  assert.equal(await page.$('[id^="bank-desk-"], [aria-label="Guichets de la banque"], img[src*="bureau-bank-"]'), null);
  // The shared toolbar stays visible above the service. Only the local header
  // offers a bank return, with no cross-service shortcut in the activity panel.
  assert.equal(await page.$(`${activityPanel} a[href*="view=treasury"]`), null);
  const toolbar = '[data-village-stable-hud] nav[aria-label="Commandes du quartier"]';
  await page.waitForSelector(`${toolbar} button[aria-label="Ouvrir le menu du quartier"]`, {visible: true});
  await page.waitForSelector(`${toolbar} button[data-village-toolbar-return][aria-label="Quartier : revenir au village 3D"]`, {visible: true});
  const headerControls = await page.$$eval(`${activityPanel} > header :is(a,button)`, nodes => nodes.filter(node => node.checkVisibility()).map(node => ({
    label: node.textContent.trim(), name: node.getAttribute('aria-label') || node.textContent.trim(), href: node.getAttribute('href'),
  })));
  assert.deepEqual(headerControls, [{label: 'Retour à la banque', name: 'Retour à la banque', href: `${path}?${roomQuery('bank')}`}]);
}

export async function auditBuildingRooms({page, visit, click, assertNoOverflow, results, output, bankOfficeOnly = false}) {
  const rooms = Object.entries(roomActivities).filter(([id]) => !bankOfficeOnly || id === 'bank' || id === 'office');
  const screenshotDir = resolve(output, 'building-rooms');
  await mkdir(screenshotDir, {recursive: true});
  const assertQuery = async query => {
    const expected = Object.fromEntries(new URLSearchParams(query));
    try {
      await page.waitForFunction(expected => {
        const params = new URLSearchParams(location.search);
        return Object.entries(expected).every(([key, value]) => params.get(key) === value);
      }, {timeout: 12000}, expected);
    } catch (cause) {
      throw new Error(`Expected ${query}, current URL is ${page.url()}`, {cause});
    }
    assert.equal(new URL(page.url()).pathname, path);
  };
  const assertActivity = async (id, query) => {
    await assertQuery(query);
    const section = new URLSearchParams(query).get('section') ?? 'overview';
    if (id === 'bank') {
      await assertBankService(page, section);
      const content = {loans: '[data-bank-offer]', savings: 'button[aria-label="Actualiser le livret"]', stocks: '[data-stock-logo]', crypto: '[data-crypto-logo]'};
      await page.waitForSelector(`#bank-panel-${section} ${content[section]}`, {visible: true});
      await assertNoOverflow(`bank service ${section}`);
    } else if (id === 'office' && section === 'accounting') {
      await page.waitForSelector('[data-staff-accounting] [data-guide-invoices-tab][aria-pressed="true"]', {visible: true});
      await page.waitForSelector('[data-staff-accounting] [data-guide-finances-ready]', {visible: true});
    } else if (id === 'office') {
      await page.waitForSelector(`[data-staff-tab="${section}"][aria-selected="true"]`, {visible: true});
      await page.waitForSelector(`[data-staff-panel="${section}"]`, {visible: true});
    }
  };
  const keyActivate = async (selector, visibleFocus = false) => {
    await page.waitForSelector(selector, {visible: true});
    if (visibleFocus) await page.keyboard.press('Tab');
    await page.focus(selector);
    assert.equal(await page.$eval(selector, node => node === document.activeElement), true, selector);
    if (visibleFocus) {
      assert.equal(await page.$eval(selector, node => {
        const style = getComputedStyle(node);
        return node.matches(':focus-visible') && style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2;
      }), true, `${selector} has a visible keyboard focus outline`);
    }
    await page.keyboard.press('Enter');
  };
  const openVillageBuilding = async (id, query, label = 'Entrer dans le bâtiment', subtitle = null) => {
    const closeBubble = `${activityBubble} button`;
    if (await page.$(closeBubble)) await keyActivate(closeBubble);
    await keyActivate(`[data-village-building="${id}"]`);
    const entry = await page.waitForSelector(`${activityBubble}[data-building="${id}"] nav a`, {visible: true});
    assert.deepEqual(await entry.evaluate(node => ({
      label: node.querySelector("span").firstChild.textContent.trim(),
      href: node.getAttribute('href'),
      subtitle: node.querySelector('small')?.textContent ?? null,
    })), {label, href: `${path}?${query}`, subtitle}, `${id}: the first link opens the building`);
    if (id === 'bank' || id === 'office') {
      const activities = roomActivities[id];
      const shortcuts = id === 'bank' ? Object.values(activities) : [activities.team, activities.accounts];
      assert.deepEqual(await page.$$eval(`${activityBubble} nav a`, nodes => nodes.map(node => node.search.slice(1))), [query, ...shortcuts]);
    }
  };
  const enterRoom = async id => {
    // The former jury plot opens the encyclopedia directly. The jury room
    // remains accessible from the Jury & duels activity header.
    if (id === 'arena') {
      await visit('starter', 'view=arena');
      await assertQuery('view=arena');
      await keyActivate(`${activityPanel} [data-kq-section-header] ${link(roomQuery(id))}`);
      await assertQuery(roomQuery(id));
      return;
    }
    await openVillageBuilding(id, roomQuery(id));
    await keyActivate(`${activityBubble} ${link(roomQuery(id))}`);
    await assertQuery(roomQuery(id));
  };
  const checkBackToRoom = async (id, input = 'keyboard') => {
    const back = id === 'bank' ? bankReturnLink : `${activityPanel} ${link(roomQuery(id))}[aria-label]`;
    if (input === 'touch') await page.tap(back);
    else if (input === 'mouse') await click(back);
    else if (id === 'bank') {
      await page.focus(`${activityPanel} > header h1`);
      await page.keyboard.down('Shift');
      await page.keyboard.press('Tab');
      await page.keyboard.up('Shift');
      assert.equal(await page.$eval(back, node => node === document.activeElement && node.matches(':focus-visible')), true);
      await page.keyboard.press('Enter');
    } else await keyActivate(back);
    await assertQuery(roomQuery(id));
    await page.waitForSelector(roomSelector(id), {visible: true});
    if (id === 'bank') {
      const params = new URL(page.url()).searchParams;
      params.delete('world');
      assert.deepEqual(Object.fromEntries(params), {view: 'hub', room: 'bank'});
    }
  };
  const exitRoom = async id => {
    await keyActivate(`${roomSelector(id)} ${link('view=hub')}`);
    await page.waitForSelector(roomSelector(id), {hidden: true});
    assert.equal(new URL(page.url()).searchParams.has('room'), false);
  };
  const checkRoom = async (id, activities) => {
    const room = roomSelector(id);
    await page.waitForSelector(room, {visible: true});
    await expandRoomActions(page, id);
    await assertNoOverflow(`${id} room`);
    assert.deepEqual(await page.$$eval(`${room} [data-building-object]`, nodes => nodes.map(node => node.dataset.buildingObject).sort()), Object.keys(activities).sort());
    for (const [object, query] of Object.entries(activities)) {
      const destination = `${room} ${link(fromRoom(id, query))}[data-building-object="${object}"]`;
      await page.waitForSelector(destination, {visible: true});
      assert.equal(await page.$eval(destination, node => node.tabIndex), 0);
    }
    return room;
  };
  const furniturePoints = async (room, objects) => {
    const selector = `${room} ${liveCanvas}`;
    await page.waitForSelector(selector, {visible: true});
    const points = await page.$eval(selector, (node, objects) => {
      node.scrollIntoView({block: 'center', behavior: 'instant'});
      const bounds = node.getBoundingClientRect();
      const scene = node.closest('[data-building-room]');
      const samples = new Map(objects.map(id => [id, []]));
      const columns = 34, rows = 26;
      // Sample real projected surfaces before issuing a native click or tap.
      // The raycast's public hover state identifies the furniture beneath each point.
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
          const x = Math.round(bounds.left + bounds.width * (col + .5) / columns);
          const y = Math.round(bounds.top + bounds.height * (row + .5) / rows);
          if (document.elementFromPoint(x, y) !== node) continue;
          node.dispatchEvent(new PointerEvent('pointermove', {pointerType: 'mouse', clientX: x, clientY: y}));
          samples.get(scene.dataset.roomHover)?.push([(x - bounds.left) / bounds.width, (y - bounds.top) / bounds.height]);
        }
      }
      node.dispatchEvent(new PointerEvent('pointerleave', {pointerType: 'mouse'}));
      const result = {};
      for (const [id, points] of samples) {
        if (!points.length) continue;
        const centre = points.reduce(([x, y], [a, b]) => [x + a / points.length, y + b / points.length], [0, 0]);
        const distance = ([x, y]) => Math.hypot(x - centre[0], y - centre[1]);
        result[id] = points.sort((a, b) => distance(a) - distance(b))[0];
      }
      return result;
    }, objects);
    assert.deepEqual(Object.keys(points), objects, `${room} exposes a canvas hit for each object`);
    return points;
  };
  const activateFurniture = async (room, object, coordinates, touch = false) => {
    const selector = `${room} ${liveCanvas}`;
    const point = await page.$eval(selector, (node, {coordinates: [horizontal, vertical], object}) => {
      node.scrollIntoView({block: 'center', behavior: 'instant'});
      const bounds = node.getBoundingClientRect();
      const x = bounds.left + bounds.width * horizontal, y = bounds.top + bounds.height * vertical;
      if (document.elementFromPoint(x, y) !== node) throw Error('Canvas furniture is covered');
      node.dispatchEvent(new PointerEvent('pointermove', {pointerType: 'mouse', clientX: x, clientY: y}));
      const hovered = node.closest('[data-building-room]').dataset.roomHover;
      if (hovered !== object) throw Error(`Canvas point for ${object} hits ${hovered || 'nothing'} after returning to the room`);
      return {x, y};
    }, {coordinates, object});
    if (touch) {
      await page.touchscreen.tap(point.x, point.y);
    } else {
      await page.mouse.move(point.x, point.y);
      await page.waitForSelector(`${room}[data-room-hover="${object}"]`, {timeout: 5000});
      await page.mouse.click(point.x, point.y);
    }
  };
  const visitFurniture = async (id, room, activities, touch = false) => {
    const points = await furniturePoints(room, Object.keys(activities));
    for (const [object, query] of Object.entries(activities)) {
      await page.waitForSelector(`${room} ${liveCanvas}`, {visible: true});
      await activateFurniture(room, object, points[object], touch);
      const destination = fromRoom(id, query);
      await assertActivity(id, destination);
      if ((object === 'bank' || object === 'accounts') && [320,1440].includes(page.viewport().width)) {
        await page.screenshot({path: resolve(screenshotDir, `${id}-${object === 'bank' ? 'loans' : 'accounting'}-${page.viewport().width}.png`)});
      }
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const params = new URL(page.url()).searchParams;
      params.delete('world');
      assert.deepEqual(Object.fromEntries(params), Object.fromEntries(new URLSearchParams(destination)), `${object} keeps its exact destination after the pointer event sequence`);
      await checkBackToRoom(id, id === 'bank' ? (touch ? 'touch' : 'mouse') : 'keyboard');
    }
    return Object.keys(points);
  };
  const visitFurnitureByKeyboard = async (id, room, activities) => {
    for (const [object, query] of Object.entries(activities)) {
      const destination = fromRoom(id, query);
      // Returning mounts a new compact room with its secondary actions folded.
      await expandRoomActions(page, id);
      await keyActivate(`${room} ${link(destination)}[data-building-object="${object}"]`, true);
      await assertActivity(id, destination);
      if (page.viewport().width === 1440 && object === 'accounts') {
        const department = name => `[data-staff-department="${name}"]`;
        await keyActivate(department('team'));
        await assertActivity(id, fromRoom(id, activities.team));
        assert.equal(await page.$eval(department('team'), node => node.getAttribute('aria-pressed')), 'true');
        await keyActivate(department('accounting'));
        await assertActivity(id, destination);
        await page.goBack();
        await assertActivity(id, fromRoom(id, activities.team));
        await page.goForward();
        await assertActivity(id, destination);
        assert.equal(await page.$eval(department('accounting'), node => node.getAttribute('aria-pressed')), 'true');
        results.push({scenario: 'staff-department-history', width: 1440, sections: ['accounting','team','accounting'], backForward: true});
      }
      await checkBackToRoom(id);
    }
    return Object.keys(activities);
  };

  // A focused pass for scene changes. The default audit still covers every service.
  if (process.env.BUILDING_ROOMS_PHASE === 'mobile-scenes') {
    await page.setViewport({width: 320, height: 568, isMobile: true, hasTouch: true, deviceScaleFactor: 1});
    await page.emulateMediaFeatures([{name: 'prefers-reduced-motion', value: 'no-preference'}]);
    const probe = await page.evaluateOnNewDocument(() => {
      const proto = WebGL2RenderingContext.prototype;
      const draw = proto.drawElements;
      proto.drawElements = function (...args) {
        this.canvas.roomDraws = (this.canvas.roomDraws || 0) + 1;
        return draw.apply(this, args);
      };
    });
    try {
      await visit('starter', roomQuery('bank') + '&villageDay=1&villageMinute=720');
      for (const [id, activities] of rooms) {
        console.log(`Checking ${id} on mobile`);
        if (id !== 'bank') await enterRoom(id);
        const room = await checkRoom(id, activities);
        const canvas = await page.waitForSelector(`${room} ${liveCanvas}:not([data-residents="absent"])`, {visible: true});
        const toggle = `${room} button[aria-pressed]`;
        await page.tap(toggle);
        await page.waitForSelector(`${toggle}[aria-pressed="true"]`);
        await canvas.evaluate(node => node.scrollIntoView({block: 'center', behavior: 'instant'}));
        const count = () => canvas.evaluate(node => node.roomDraws);
        await new Promise(resolve => setTimeout(resolve, 500));
        const paused = await count();
        assert(paused > 0);
        await new Promise(resolve => setTimeout(resolve, 1500));
        assert.equal(await count(), paused, `${id}: paused canvas keeps its last frame`);
        await page.tap(toggle);
        await page.waitForSelector(`${toggle}[aria-pressed="false"]`);
        await canvas.evaluate(node => node.scrollIntoView({block: 'center', behavior: 'instant'}));
        await new Promise(resolve => setTimeout(resolve, 450));
        const resumed = await count();
        await page.waitForFunction((node, before) => node.roomDraws > before, {timeout: 11000}, canvas, resumed);
        const [object, query] = Object.entries(activities)[0];
        await page.tap(`${room} [data-building-object="${object}"]`);
        await assertQuery(fromRoom(id, query));
        await checkBackToRoom(id, 'touch');
        await expandRoomActions(page, id);
        await exitRoom(id);
        results.push({scenario: 'mobile-room-playback', room: id, width: 320, paused, resumed, service: object, touchReturn: true});
      }
    } finally {
      await page.removeScriptToEvaluateOnNewDocument(probe.identifier);
    }
    return;
  }

  await page.setViewport({width: 1440, height: 1000, deviceScaleFactor: 1});
  await visit('starter');
  await page.waitForSelector('canvas[data-village-ready="true"]');
  if (!bankOfficeOnly) {
    await keyActivate('[data-village-building="arena"][aria-label="Encyclopédie"]');
    await assertQuery('view=school&section=learn&from=hub');
    // --building-rooms stubs KqSchool. The real library is exercised by --competition-route.
    const section = await page.waitForSelector('[data-destination="KqSchool"] [data-school-section]', {visible: true});
    assert.equal(await section.evaluate(node => node.textContent), 'learn');
    await keyActivate('button[data-village-toolbar-return]');
    await page.waitForSelector(activityPanel, {hidden: true});
    await openVillageBuilding('warehouse', 'view=workshop', 'Aménager mon entrepôt');
    await openVillageBuilding('collection', 'view=competition', 'Entrer dans l’Arène', 'Joue les six étapes avec ton buddy, tes cartes et les dés.');
  }
  for (const [id, activities] of rooms) {
    console.log(`Checking ${id} on desktop`);
    await enterRoom(id);
    const room = await checkRoom(id, activities);
    const canvas = await page.waitForSelector(`${room} ${liveCanvas}`, {visible: true});
    await canvas.screenshot({path: resolve(screenshotDir, `${id}.png`)});
    const query = fromRoom(id, Object.values(activities)[0]);
    await keyActivate(`${room} ${link(query)}`, true);
    await assertActivity(id, query);
    await page.waitForSelector(activityPanel, {visible: true});
    assert.equal(new URL(page.url()).searchParams.has('room'), false);
    await page.goBack();
    await assertQuery(roomQuery(id));
    await checkRoom(id, activities);
    await page.goForward();
    await assertActivity(id, query);
    await checkBackToRoom(id);
    if (id === 'bank') {
      await exitRoom(id);
      await click('button[aria-label="Ouvrir le menu du quartier"]');
      await click('dialog[open] [data-placard-nav="treasury"]');
      await assertQuery(roomQuery(id));
      assert.equal(new URL(page.url()).searchParams.has('fromRoom'), false);
    }
    await page.waitForSelector(`${room} ${liveCanvas}`, {visible: true});
    if (id === 'bank') {
      assert.equal(await page.$eval(`${room} ${liveCanvas}`, node => {
        const loseContext = node.getContext('webgl2')?.getExtension('WEBGL_lose_context');
        loseContext?.loseContext();
        window.__restoreRoomContext = () => loseContext?.restoreContext();
        return Boolean(loseContext);
      }), true, 'WebGL context loss triggered by the browser extension');
      await page.waitForSelector(`${room} ${liveCanvas}`, {hidden: true});
      await checkRoom(id, activities);
      await page.evaluate(() => window.__restoreRoomContext());
      await page.waitForSelector(`${room} ${liveCanvas}`, {visible: true});
      await page.screenshot({path: resolve(screenshotDir, 'bank-desktop-page.png')});
    }
    const furnitureClicked = await visitFurniture(id, room, activities);
    const keyboardFurniture = await visitFurnitureByKeyboard(id, room, activities);
    results.push({scenario: 'isometric-building-room', room: id, width: 1440, village: id !== 'arena', activities, history: true, activityEntry: true, contextRestored: id === 'bank', furnitureClicked, keyboardFurniture, visibleFocus: true});
    await exitRoom(id);
  }

  for (const [width, height] of [[320, 568], [844, 390]]) {
    await page.setViewport({width, height, isMobile: true, hasTouch: true, deviceScaleFactor: 2});
    await visit('starter', roomQuery('bank'));
    for (const [id, activities] of rooms) {
      if (id !== 'bank') await enterRoom(id);
      const room = await checkRoom(id, activities);
      await page.waitForSelector(`${room} ${liveCanvas}`, {visible: true});
      if (id === 'bank' || id === 'office') {
        await page.screenshot({path: resolve(screenshotDir, `${id}-${width === 320 ? 'mobile' : 'landscape'}-page.png`)});
      }
      const furnitureTapped = await visitFurniture(id, room, activities, true);
      results.push({scenario: 'isometric-building-room', room: id, width, height, liveWebGL: true, furnitureTapped});
      await exitRoom(id);
    }
  }

  for (const width of [320, 1440]) {
    await page.setViewport({width, height: width === 320 ? 568 : 1000, isMobile: width === 320, hasTouch: width === 320});
    for (const query of Object.values(roomActivities.bank)) {
      await visit('starter', query);
      assert.equal(new URL(page.url()).searchParams.has('fromRoom'), false);
      await assertActivity('bank', query);
      await checkBackToRoom('bank', width === 320 ? 'touch' : 'keyboard');
    }
    results.push({scenario: 'bank-direct-services', width, services: ['loans', 'savings', 'stocks', 'crypto'], returnToBank: true});
  }

  const noWebGL = await page.evaluateOnNewDocument(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (context, ...args) {
      if (['webgl', 'webgl2', 'experimental-webgl'].includes(context)) return null;
      return getContext.call(this, context, ...args);
    };
  });
  try {
    await page.setViewport({width: 320, height: 568, isMobile: true, hasTouch: true, deviceScaleFactor: 2});
    await visit('starter');
    await page.waitForSelector('[data-village-unavailable]', {visible: true});
    for (const [id, activities] of rooms) {
      await enterRoom(id);
      let room = await checkRoom(id, activities);
      if (id === 'bank') {
        await page.reload({waitUntil: 'networkidle0'});
        await assertQuery(roomQuery(id));
        room = await checkRoom(id, activities);
      }
      assert.equal(await page.$(`${room} ${liveCanvas}`), null);
      assert.equal(await page.$eval(`${room} [style*="/placard/building-rooms/"]`, async (node, id) => {
        const background = getComputedStyle(node).backgroundImage.match(/^url\("(.*)"\)$/)?.[1];
        if (!background) return false;
        const image = new Image();
        image.src = new URL(background, location.href).href;
        await image.decode();
        return node.checkVisibility() && new URL(image.src).pathname === `/placard/building-rooms/${id === "market" ? "market-commerce-overview" : id}.webp` && image.naturalWidth > 0;
      }, id), true, `${id}: static room poster is available`);
      const keyboardFurniture = await visitFurnitureByKeyboard(id, room, activities);
      results.push({scenario: 'isometric-building-room-without-webgl', room: id, width: 320, keyboardFurniture, visibleFocus: true, reload: id === 'bank', activities, activityBack: true});
      await exitRoom(id);
    }
  } finally {
    await page.removeScriptToEvaluateOnNewDocument(noWebGL.identifier);
  }
}
