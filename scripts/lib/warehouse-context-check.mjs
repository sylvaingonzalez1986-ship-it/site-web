import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {connectCareRegister, checkCareJourney} from './warehouse-care-browser.mjs';
import {checkArcEdges,checkInstallation} from './warehouse-installation-browser.mjs';
import {checkStationCareJourney} from './warehouse-station-care-browser.mjs';

export async function checkWarehouseContext({page, origin, output, width, baseline, measurements, checks}) {
  page.setDefaultTimeout(45000);
  const register = baseline ? null : await connectCareRegister(page);
  try {
  await page.goto(origin + '/?compact&scenario=actif', {waitUntil:'domcontentloaded', timeout:60000});
  const mode = '[data-warehouse-mode="arrangement"]';
  const scene = '[data-warehouse-iso-map]';
  await page.waitForSelector(mode, {visible:true});
  await page.click(mode);
  await page.waitForSelector(mode + '[aria-pressed="true"]');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForSelector(scene);
  await page.evaluate(() => document.fonts.ready);
  if (!baseline) await page.waitForFunction(sel => document.querySelector(sel)?.dataset.renderer === 'webgl',{},scene);
  await page.screenshot({path:resolve(output, 'amenager-' + width + '.png')});
  const layout = await page.$eval(scene, el => {
    const box = el.getBoundingClientRect();
    return {sceneTop: Math.round(box.top), sceneHeight: Math.round(box.height),
      visibleHeight: Math.max(0, Math.round(Math.min(innerHeight, box.bottom) - Math.max(0, box.top))),
      overflow: document.documentElement.scrollWidth - innerWidth};
  });
  assert.equal(layout.overflow, 0);
  await page.$eval(scene, el => el.scrollIntoView({block:'center', behavior:'instant'}));
  await page.waitForFunction(sel => document.querySelector(sel)?.dataset.renderer === 'webgl'
    || document.querySelector(sel)?.querySelector('[data-grow-fallback-plan]'), {timeout:30000}, scene);
  const frames = await page.evaluate(async () => {
    const times = [];
    for (let i = 0; i < 61; i++) times.push(await new Promise(r => requestAnimationFrame(r)));
    const delta = times.slice(1).map((t,i) => t-times[i]).sort((a,b) => a-b);
    return {rAFMedianMs:delta[30], rAFP95Ms:delta[56], renderer:document.querySelector('[data-warehouse-iso-map]').dataset.renderer};
  });
  measurements.push({width, ...layout, ...frames, browser:await page.browser().version(), gpu:'SwiftShader demandé', dpr:1});
  await (await page.$(scene)).screenshot({path:resolve(output, 'scene-' + width + '.png')});
  checks.push({name:'Mode aménagement et scène', width, result:'ok', baseline});
  if (register) {
    await checkInstallation({page,origin,output,width,checks});
    await checkArcEdges(page,width,checks);
    await checkCareJourney({page,origin,output,width,checks,...register});
    await checkStationCareJourney({page,origin,output,width,checks,...register});
  }
  } finally { await register?.db.close(); }
}
