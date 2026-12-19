/** Run against scripts/audit-placard-journey-continuity.mjs --loic-welcome --preview.
 * KQ_JOURNEY_PORT=3674 CHROME_PATH=… node scripts/kq-recette-accueil.mjs [--map | --contrast]
 * Tests only the local Loïc fixture. No remote calls, real saves or purchases. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import puppeteer from "puppeteer-core";

const origin = "http://127.0.0.1:" + Number(process.env.KQ_JOURNEY_PORT ?? 3674);
const contrast = process.argv.includes("--contrast");
const map = process.argv.includes("--map");
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-dev-shm-usage", ...(map ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--disable-webgl"])],
});
const out = "output/parcours-loic/recette";
await mkdir(out, { recursive: true });
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const go = async (p, selector) => {
  await p.waitForSelector(selector, { visible: true });
  await p.tap(selector);
  await pause(250);
};
const viewport = (width, height) => ({ width, height, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const geometry = (selector, count) => {
  const elements = [...document.querySelectorAll(selector)];
  return elements.length === count && elements.every(element => {
    const { left, top, width, height, bottom, right } = element.getBoundingClientRect();
    return top >= 0 && bottom <= innerHeight && left >= 0 && right <= innerWidth && width > 0 && height > 0 &&
      element.contains(document.elementFromPoint(left + width / 2, top + height / 2));
  });
};
async function check(p, selector, count = 1) {
  await p.waitForFunction(geometry, { timeout: 15000 }, selector, count);
  console.log(selector, await p.$$eval(selector, ns => ns.map(n => {
    const r = n.getBoundingClientRect();
    return [n.textContent.trim().slice(0, 15), Math.round(r.top), Math.round(r.bottom)];
  })));
}
const close = 'button[aria-label="Fermer les activités du bâtiment"]';
const bank = '[data-village-building=bank]';
const guide = '[data-sylvain-guide]:not([hidden])';
async function checkMap(p, size) {
  await go(p, '[data-sylvain-control=off]');
  await p.waitForSelector('[data-village-building=bank][data-offscreen=false]', { visible: true });
  await pause(700);
  await check(p, '[data-village-building]', 9);
  await go(p, bank);
  for (const shape of [size, viewport(390, 844), viewport(844, 390)]) {
    if (shape !== size) await p.setViewport(shape);
    await pause(500);
    await check(p, close);
    await check(p, '#village-building-activities h2');
    assert.equal(await p.$('[data-map-camera]'), null);
    assert.equal(await p.$eval('[data-village-activity-state]', n => n.offsetHeight), 0);
  }
  await go(p, close);
  assert.equal(await p.$('#village-building-activities'), null);
  await check(p, '[data-village-building]', 9);
  await p.focus(bank);
  await p.keyboard.press('Enter');
  await p.waitForSelector(close, { visible: true });
  await p.keyboard.press('Escape');
  await p.waitForSelector('#village-building-activities', { hidden: true });
  await p.waitForSelector(bank + ':focus', {timeout: 4000});
}
async function checkArrival(p, size) {
  await go(p, '[data-arrival-create]');
  await p.waitForSelector('input[autocomplete=nickname]');
  await p.type('input[autocomplete=nickname]', 'Marin29');
  const next = '[data-profile-next]:enabled';
  await go(p, next);
  const choices = '[aria-label="Choisir une spécialité"] button';
  await check(p, choices, 4);
  await check(p, next);
  await p.screenshot({path:out+'/choix-'+size.width+'.png'});
  await go(p, choices+':nth-child(2)');
  await go(p, next);
  await check(p, 'input[name=confirm-strength]');
  await check(p, '[data-profile-next]:disabled');
  assert.match(await p.$eval('[data-profile-next]', b => document.getElementById(b.getAttribute("aria-describedby")).innerText), /Confirme ta spécialité/);
  await p.screenshot({path:out+'/confirmation-'+size.width+'.png'});
  await go(p, 'input[name=confirm-strength]');
  await go(p, next);
  const start = '[data-sylvain-control=start]';
  await p.waitForSelector(start);
  assert.equal(await p.$('[data-placard-beta]'), null);
  assert.equal(await p.$eval(start, button => {
    const send = (name, x=10) => button.dispatchEvent(new PointerEvent(name, {clientX:x,bubbles:true,isPrimary:true,pointerId:133,pointerType:'touch'}));
    const isDown = () => button.hasAttribute('data-kq-press');
    send('pointerdown');
    const down = isDown() && getComputedStyle(button).filter.includes('brightness');
    send('pointercancel');
    const cancel = !isDown();
    send('pointerdown');
    send('pointermove',36);
    const scrolled = !isDown();
    send('pointerup');
    return down && cancel && scrolled && !!button.closest('[data-mode=invited]');
  }), true);
  await go(p, start);
  await go(p, '[data-sylvain-control=locate]');
  await p.waitForSelector(guide+'[data-lesson=install]');
  await check(p, '[data-sylvain-highlight][data-plan-edit-toggle]');
  assert.equal(await p.$('[data-kq-building-tutorial]'), null);
  await go(p, '[data-sylvain-highlight][data-plan-edit-toggle]');
  await pause(450);
  await check(p, '[data-sylvain-highlight][data-warehouse-action=shop]');
  await check(p, '[data-sylvain-control=close]');
  await p.screenshot({path:out+'/materiel-'+size.width+'.png'});
  await go(p, '[data-sylvain-control=pause]');
  await go(p, '[data-sylvain-control=resume]');
  await go(p, '[data-sylvain-control=close]');
  assert.equal(await p.$(guide+', [data-kq-building-tutorial]'), null);
  assert.equal(await p.evaluate(() => window.loicFixture.calls.filter(call => call.method === 'POST' && call.path === '/api/arena/chanvrier').length), 1);
  await p.evaluate(() => {
    const profile = JSON.parse(sessionStorage.getItem('loic-character'));
    sessionStorage.setItem('loic-character', JSON.stringify({...profile,createdAt:'2026-12-09T14:00:00Z'}));
  });
  await p.goto(origin+'/arene/placard?view=hub&welcome&empty&persist&poor&avatar',{waitUntil:'domcontentloaded'});
  await p.waitForSelector('[data-sylvain-guide][data-mode=off]');
  assert.equal(await p.$('[data-placard-beta]'), null, 'No obsolete announcement, including for a profile created before 11 December');
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForSelector('[data-sylvain-guide][data-mode=off]');
  assert.equal(await p.$('[data-placard-beta]'), null);
}
async function checkContrast(p) {
  await p.waitForFunction(() => [...document.querySelectorAll('summary')].some(s => s.textContent.includes("Duels : règles")), { timeout: 25000 });
  await p.evaluate(() => [...document.querySelectorAll('summary')].find(s=>s.textContent.includes('Duels : règles')).setAttribute('data-recette-contrast',''));
  const selector='[data-recette-contrast]';
  const measure = async (label) => {
    const stats = await p.$eval(selector, s => {
      const css = getComputedStyle(s);
      function light(rgb) {
        const [r,g,b] = rgb.match(/[0-9.]+/g).map(Number).map(c => {
          c /= 255;
          return c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
        });
        return .2126*r+.7152*g+.0722*b;
      }
      return {color:css.color,background:css.backgroundColor,ratio:(light(css.backgroundColor)+.05)/(light(css.color)+.05),height:s.offsetHeight,focused:s.matches(':focus-visible'),outline:css.outlineStyle,open:s.parentNode.open};
    });
    console.log(label,stats);
    assert.ok(stats.ratio>=4.5 && stats.height>=44);
    return stats;
  };
  for (const value of ['light','dark']) {
    await p.emulateMediaFeatures([{name:'prefers-color-scheme',value}]);
    await p.mouse.move(1,1);
    await p.$eval(selector,s=>{ s.blur();s.scrollIntoView({block:'center',behavior:'instant'}); });
    await pause(250);
    await measure(value+' normal');
    await p.hover(selector);
    await measure(value+' hover');
    await p.mouse.move(1,1);
    await p.focus(selector);
    await p.keyboard.press('Tab');
    await p.keyboard.down('Shift'); await p.keyboard.press('Tab'); await p.keyboard.up('Shift');
    const focused=await measure(value+' focus');
    assert.ok(focused.focused && focused.outline!=='none');
    await p.keyboard.press('Enter');
    assert.equal((await measure(value+' ouvert')).open,true);
    await p.keyboard.press('Space');
    assert.equal(await p.$eval(selector,s=>s.parentNode.open),false);
  }
}
try {
  for (const size of (contrast ? [viewport(390,844)] : map ? [viewport(667,375)] : [viewport(667,375),viewport(844,390)])) {
    const ctx = await browser.createBrowserContext();
    const p = await ctx.newPage();
    p.setDefaultTimeout(60000);
    await p.setRequestInterception(true);
    p.on('request', r => !['data:','blob:'].includes(new URL(r.url()).protocol) && new URL(r.url()).origin!==origin ? r.abort() : r.continue());
    await p.setViewport(size);
    await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
    console.log(size.width, contrast?'Contraste jury':map?'Quartier WebGL':'Première partie sans WebGL');
    await p.goto(origin+(contrast?'/arene/placard?view=arena&welcome&empty&persist&poor':'/arene/placard?view=hub&welcome&empty&persist&poor'+(map?'':'&avatar')),{waitUntil:'domcontentloaded'});
    await (contrast ? checkContrast : map ? checkMap : checkArrival)(p, size);
    await ctx.close();
  }
} finally { await browser.close(); }
