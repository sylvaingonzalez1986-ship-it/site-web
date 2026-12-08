import assert from "node:assert/strict";
import { resolve } from "node:path";
import { connectCareRegister } from "./warehouse-care-browser.mjs";

export async function checkWarehouseCareHub({ page, origin, output, width, checks }) {
  const { db, owners } = await connectCareRegister(page, { network: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const timeout = 25000;
  const visible = selector => page.waitForSelector(selector, { visible: true, timeout });
  async function activate(selector) {
    const node = await visible(selector);
    if (width <= 390 || width === 844) await node.tap();
    else { await node.focus(); await page.keyboard.press("Enter"); }
    await node.dispose();
  }
  const hub = "[data-care-hub]";
  const dashboard = "[data-irrigation-dashboard]";
  const button = (where, label) => page.waitForFunction((where, label) =>
    [...document.querySelectorAll(where + " button")].some(node => node.getClientRects().length && node.textContent.trim() === label), { timeout }, where, label);
  const tool = name => `[data-care-hub-tool="${name}"]`;
  const add = name => checks.push({ name, width, result: "ok", db: "PGlite" });
  try {
    await page.goto(origin + "/?compact&scenario=irrigation", { waitUntil: "domcontentloaded", timeout: 90000 });
    const picker = "[data-warehouse-module-select]";
    if (await page.$eval(picker, node => node.getClientRects().length > 0).catch(() => false)) await page.select(picker, "irrigation");
    else await activate("[data-warehouse-module=irrigation]");
    await visible(hub + " [data-care-hub-zone]");
    assert.equal(await page.$("[data-care-map]"), null, "Le plan ne monte pas avant d’être demandé");
    assert.equal(await page.$("[data-care-shelf]"), null, "Le stock ne monte pas avant d’être demandé");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    if (width <= 390) {
      assert.equal(await page.$eval(hub+" [data-care-hub-zone] button", node => {
        const rect = node.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= innerHeight;
      }), true, "Premier geste dans le premier écran mobile");
    }
    await page.$eval(dashboard, node => node.scrollIntoView({ block: "start" }));
    await page.screenshot({path:resolve(output,`priorites-${width}.png`)});
    add("Priorités et gestes visibles, outils 3D et stock fermés");
    const rows = await page.$$eval(hub+" [data-care-hub-zone]", nodes => nodes.map(node => ({id:node.dataset.careHubZone, text:node.textContent})));
    for (const id of ["starter", "est"]) {
      assert.match(await page.$eval(`${hub} [data-care-hub-zone="${id}"] strong`, node => node.textContent), /Charlotte.s Web/i);
    }
    const eastern = await page.$eval(hub+" [data-care-hub-zone=est] small", node => node.textContent);
    const western = await page.$eval(hub+" [data-care-hub-zone=starter] small", node => node.textContent);
    assert.notEqual(eastern.split(" · ")[0], western.split(" · ")[0], "Même Buddy, zones distinctes");
    const east = rows.find(row=> row.id === "est");
    assert.ok(east, JSON.stringify(rows));
    const selected = hub + " [data-care-hub-zone=est] button";
    await activate(selected);
    if (!east.text.includes("Choisir un apport")) {
      const section = "[data-irrigation-zone-settings]";
      await page.waitForSelector(section, { visible:true });
      await activate("[data-irrigation-section=zone] details:has([data-care-open-products]) > summary");
      await activate("[data-care-open-products]");
    }
    await activate('[data-care-zone-product="WAREHOUSE-NUTRITION-BASE"]');
    const popup = "[data-care-dose-dialog][open]";
    await visible(popup);
    assert.match(await page.$eval(popup+" [data-care-dose-target]", node=>node.textContent), /Culture est|Zone 2/);
    const owner=owners.get("irrigation");
    assert.ok(owner);
    const quantity = async () => (await db.query("SELECT quantity FROM kq_warehouse_input_stock WHERE user_id=$1 AND code='WAREHOUSE-NUTRITION-BASE'",[owner])).rows[0].quantity;
    const before = await quantity();
    await activate(popup+" [data-care-dose-preview]");
    await visible(popup+" [data-care-dose-confirm]");
    assert.match(await page.$eval(popup,node=>node.textContent), /Coût immédiat\s*0\s*€/);
    await page.keyboard.press("Escape");
    await page.waitForSelector(popup,{hidden:true,timeout});
    assert.equal(await quantity(),before,"Annulation sans prélèvement");
    await activate('[data-care-zone-product="WAREHOUSE-NUTRITION-BASE"]');
    await activate(popup+" [data-care-dose-preview]");
    await activate(popup+" [data-care-dose-confirm]");
    await page.waitForSelector(popup,{hidden:true,timeout});
    const missionCount = (await db.query("SELECT count(*)::int AS n FROM kq_warehouse_cleaning_work WHERE user_id=$1",[owner])).rows[0].n;
    assert.equal(missionCount,1);
    add("Apport ciblé, coût avant validation, annulation sans mutation, un seul ordre");
    await activate(tool("stock"));
    await visible("[data-care-shelf]");
    assert.equal(await page.$("[data-care-map]"), null);
    await activate(tool("plan"));
    await visible("[data-care-map]");
    assert.equal(await page.$("[data-care-shelf]"),null);
    await activate("[data-care-plan-shelf]");
    await visible("[data-care-shelf]");
    await activate(tool("follow"));
    await button(hub+" nav","Suivi");
    await visible("[aria-label='Suivi des interventions']");
    assert.equal(await page.$("[data-care-map]"),null);
    assert.equal(await page.$("[data-care-shelf]"),null);
    const bilan = '[data-warehouse-action="bilan"]';
    const report = 'dialog[data-warehouse-dashboard][open]';
    assert.equal(await page.$('[data-warehouse-dashboard]'), null, "Rapport absent de l’écran de soin");
    await activate(bilan);
    await visible(report + ' [data-warehouse-summary-tab="performance"][aria-selected="true"]');
    assert.match(await page.$eval(report, node => node.innerText), /Récolte et séchage/);
    await activate(report + ' [data-warehouse-summary-tab="costs"]');
    await visible(report + ' [data-warehouse-summary-tab="costs"][aria-selected="true"]');
    await activate(report + ' [data-warehouse-summary-tab="reserve"]');
    await visible(report + ' [data-warehouse-summary-tab="reserve"][aria-selected="true"]');
    assert.equal(await page.$eval(report, node => node.scrollWidth <= node.clientWidth + 1),true,"Bilan sans débordement horizontal");
    await page.keyboard.press("Escape");
    await page.waitForSelector(report, {hidden:true,timeout});
    await page.waitForFunction(selector => document.activeElement?.matches(selector), {timeout}, bilan);
    await visible("[aria-label='Suivi des interventions']");
    add("Bilan, coûts et réserve dans une seule vue ; fermeture et retour au suivi");
    assert.deepEqual(errors,[]);
    add("Stock, plan et suivi accessibles indépendamment après un soin");
  } finally { await db.close(); }
}
