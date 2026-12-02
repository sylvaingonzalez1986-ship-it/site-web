import assert from "node:assert/strict";
import { resolve } from "node:path";
import { connectCareRegister } from "./warehouse-care-browser.mjs";

const installation = "[data-irrigation-installation]";
const dashboard = "[data-irrigation-dashboard]";
const station = "[data-irrigation-station]";
const zone = id => `[data-irrigation-zone="${id}"]`;
const link = id => `[data-irrigation-link="${id}"]`;
const flow = "[data-irrigation-flow-zone]";

export async function checkIrrigationJourney({ page, origin, output, width, measurements, checks }) {
  const reduced = width === 320;
  const touch = width <= 390;
  page.setDefaultTimeout(15000);
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }]);
  const { db, owners } = await connectCareRegister(page, { network: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const rendered = (selector, enabled = false) => page.waitForFunction((css, enabled) =>
    [...document.querySelectorAll(css)].find(node => node.getClientRects().length && (!enabled || !node.disabled)), {}, selector, enabled);
  async function activate(selector, keyboard = !touch) {
    const handle = (await rendered(selector, true)).asElement();
    try {
      await handle.evaluate(el => el.scrollIntoView({ block: "nearest", behavior: "instant" }));
      if (keyboard) { await handle.focus(); await page.keyboard.press("Enter"); }
      else await handle.tap();
    } finally { await handle.dispose(); }
  }
  async function snap(name) {
    await page.$eval(dashboard, el => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await page.evaluate(() => document.fonts.ready);
    await page.$$eval(`${installation} img`, async images => {
      await Promise.all(images.filter(image => image.getClientRects().length).map(image => image.decode()));
    });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "Débordement horizontal");
    await page.screenshot({ path: resolve(output, `${name}-${width}.png`) });
  }
  const pass = name => checks.push({ name, width, result: "ok", reduced, touch, db: "PGlite" });
  const selectZone = id => activate(touch ? `[data-irrigation-mobile-zone="${id}"],${zone(id)}` : zone(id));
  async function selectLink(id) {
    if (touch) await selectZone(id);
    await activate(link(id));
  }
  async function open(scenario = "irrigation") {
    await page.goto(`${origin}/?compact&scenario=${scenario}&persist=${scenario}`, { waitUntil: "domcontentloaded", timeout: 90000 });
    await activate("[data-warehouse-module=irrigation]");
    await rendered(dashboard);
  }
  const scalar = async (sql, args) => (await db.query(sql, args)).rows[0].value;
  const distributed = (owner, zoneId) => scalar("SELECT coalesce(sum(litres),0)::int value FROM kq_warehouse_irrigation_history WHERE user_id=$1 AND zone_id=$2 AND kind='distributed'", [owner, zoneId]);
  let step = "ouverture";
  try {
    await open();
    await rendered(touch ? '[data-irrigation-mobile-zone="starter"]' : zone("starter"));
    const owner = owners.get("irrigation");
    assert.ok(owner);
    await rendered("[data-care-map]");
    await rendered("[data-care-shelf]");
    await snap("tableau");
    step = "ordre manuel";
    await selectZone("starter");
    await activate("[data-irrigation-manual]");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.activeElement?.getAttribute("data-irrigation-zone") === "starter");
    await activate("[data-irrigation-manual]");
    await activate("[data-care-order-preview]");
    await activate("[data-care-order-enqueue]");
    await rendered("[data-irrigation-mission]");
    await snap("manuel");
    await page.waitForFunction(() => !document.querySelector('[data-irrigation-mission="working"],[data-irrigation-mission="travel"],[data-irrigation-mission="queued"]'), { timeout: 50000 });
    assert.equal(await distributed(owner, "starter"), 6);
    assert.equal(await distributed(owner, "est"), 0);
    pass("Ordre manuel localisé et un seul débit de 6 L pour la culture ouest");
    step = "placement de centrale";
    await activate(station);
    await activate("[data-irrigation-install]");
    await activate("[data-irrigation-suggest-location]");
    await activate("[data-warehouse-confirm-placement]");
    await activate("[data-warehouse-plan-review] [data-warehouse-action=save]");
    await rendered('[data-irrigation-station]:not([data-irrigation-station=""])');
    step = "achat et pose des lignes";
    await selectZone("est");
    await activate("[data-irrigation-equip]");
    const cash = () => scalar("SELECT cash_cents::int value FROM kq_equipment_wallets WHERE user_id=$1", [owner]);
    const initialCash = await cash();
    const buyButton = (await rendered("[data-irrigation-buy-lines]", true)).asElement();
    assert.match(await buyButton.evaluate(el => el.parentElement.parentElement.textContent), /€/);
    await buyButton.dispose();
    await activate("[data-irrigation-buy-lines]");
    await rendered("[data-irrigation-lay-lines]", true);
    assert.equal(initialCash - await cash(), 6 * 271);
    assert.equal(await page.$(link("est")), null);
    await activate("[data-irrigation-lay-lines]");
    await rendered('[data-irrigation-line-status="laid"]');
    await snap("lignes-posees");
    assert.equal(await page.$(flow), null);
    step = "raccordement";
    await activate("[data-irrigation-preview]");
    await rendered("[data-irrigation-preview-route]");
    assert.equal(await scalar("SELECT connected AS value FROM kq_warehouse_irrigation_links WHERE user_id=$1 AND zone_id='est'", [owner]), false);
    await activate("[data-irrigation-connect]");
    await rendered('[data-irrigation-line-status="connected"]');
    assert.equal(initialCash - await cash(), 6 * 271);
    pass("Prix affiché, achat unique, pose séparée et raccordement confirmé après aperçu gratuit");
    step = "devis localisé depuis l’étagère et la centrale";
    const storedNutrition = () => scalar(
      "SELECT quantity AS value FROM kq_warehouse_input_stock WHERE user_id=$1 AND code='WAREHOUSE-NUTRITION-BASE'", [owner],
    );
    const beforePreview = { quantity: await storedNutrition(), cash: await cash() };
    const popup = "[data-care-dose-dialog][open]";
    const stationChoice = '[data-care-map] [data-care-target-station]';
    await activate('[data-care-shelf] [data-care-product="WAREHOUSE-NUTRITION-BASE"]');
    await activate(stationChoice);
    await rendered(popup);
    assert.equal(await page.$eval(`${popup} select`, element => element.value), "", "La centrale n’ajoute aucune zone implicitement");
    assert.equal(await page.$eval(`${popup} [data-care-dose-preview]`, element => element.disabled), true);
    await page.select(`${popup} select`, "est");
    await activate(`${popup} [data-care-dose-preview]`);
    await rendered(`${popup} [data-care-dose-water]`);
    assert.match(await page.$eval(`${popup} [data-care-dose-water]`, element => element.textContent), /6 L de solution/);
    assert.match(await page.$eval(popup, element => element.textContent), /Coût immédiat\s*0\s*€/);
    await page.screenshot({ path: resolve(output, `centrale-devis-${width}.png`) });
    await page.keyboard.press("Escape");
    await page.waitForSelector(popup, { hidden: true });
    assert.deepEqual({ quantity: await storedNutrition(), cash: await cash() }, beforePreview);
    assert.equal(await page.$('[data-irrigation-litres="0"]') !== null, true, "Le devis garde la cuve vide");
    assert.equal(await distributed(owner, "est"), 0);
    pass("Dépôt sur la centrale, choix explicite de la zone est, 6 L et 0 €, annulation sans mutation");
    step = "remplissage";
    await activate(station);
    await activate("[data-irrigation-prepare-water]");
    await activate("[data-irrigation-fill]");
    await rendered('[data-irrigation-litres="60"]');
    step = "distribution";
    await activate("[data-irrigation-cycle]");
    await rendered('[data-irrigation-flow-zone="est"]');
    assert.equal(await page.$('[data-irrigation-flow-zone="starter"]'), null);
    if (reduced) assert.equal(await page.$eval(flow, el => el.getAnimations({ subtree: true }).length), 0);
    await snap("distribution");
    await rendered('[data-irrigation-litres="54"]');
    assert.equal(await page.$(flow), null);
    assert.equal(await distributed(owner, "est"), 6);
    pass("Cuve de 60 à 54 L, flux limité à la desserte validée, arrêt à la fin du cycle");
    step = "suspension du programme";
    await selectLink("est");
    await activate('[data-irrigation-section=network] details:has([data-irrigation-program]) > summary');
    await activate("[data-irrigation-program]");
    await activate(station);
    await activate('[data-station-links] details:has([data-irrigation-injector]) > summary');
    await activate("[data-irrigation-flush]");
    await activate("[data-irrigation-confirm-flush]");
    await rendered('[data-irrigation-litres="0"]');
    await db.query("UPDATE kq_warehouse_irrigation_links SET next_at=now()-interval '1 second' WHERE user_id=$1 AND zone_id='est'", [owner]);
    await open();
    await rendered('[data-irrigation-litres="0"]');
    await selectLink("est");
    assert.equal(await page.$(flow), null);
    assert.equal(await distributed(owner, "est"), 6);
    assert.match(await scalar("SELECT block_reason AS value FROM kq_warehouse_irrigation_links WHERE user_id=$1 AND zone_id='est'", [owner]), /cuve/i);
    await snap("cuve-vide");
    pass("Cuve vide, blocage local persistant au rechargement, aucun nouveau débit");
    step = "préparation nutritive";
    await activate(station);
    await activate("[data-irrigation-prepare-nutrition]");
    await rendered('[aria-label="Produits pour l’apport"] img');
    await rendered('[aria-label="Aperçu de la préparation"]');
    await snap("preparation");
    assert.equal(await scalar("SELECT quantity AS value FROM kq_warehouse_input_stock WHERE user_id=$1 AND code='WAREHOUSE-NUTRITION-BASE'", [owner]), 40);
    pass("Préparation avec zones et produits illustrés, consultation sans débit du stock");
    step = "zones hors soins";
    await open("repos");
    await rendered(touch ? '[data-irrigation-mobile-zone="est"]' : zone("est"));
    await selectZone("starter");
    await snap("repos");
    assert.equal(await page.$(flow), null);
    assert.equal(await page.$("[data-care-order-enqueue]"), null);
    pass("Zones et équipement consultables en l’absence de culture en soins");
    step = "entrepôt vide";
    await open("vide");
    await activate("[data-irrigation-create-zone]");
    await rendered("[data-warehouse-shop]");
    assert.deepEqual(errors, []);
    pass("Première zone accessible depuis l’état vide");
    measurements.push({ width, browser: await page.browser().version(), touch, reduced, tankBefore: 60, tankAfter: 54 });
  } catch (error) {
    const visible = await page.evaluate(() => [...document.querySelectorAll('[data-irrigation-dashboard] button,[data-irrigation-dashboard] summary')].filter(el => el.getClientRects().length).map(el => el.textContent.trim()).slice(-28));
    throw new Error(`${step} · ${error.message} · ${JSON.stringify(visible)} · ${errors.join(", ")}`, { cause: error });
  } finally { await db.close(); }
}
