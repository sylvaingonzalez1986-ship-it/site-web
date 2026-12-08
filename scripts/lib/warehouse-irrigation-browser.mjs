import assert from "node:assert/strict";
import { resolve } from "node:path";
import { connectCareRegister } from "./warehouse-care-browser.mjs";

const installation = "[data-irrigation-installation]";
const dashboard = "[data-irrigation-dashboard]";
const station = "[data-irrigation-station]";
const zone = id => `[data-irrigation-zone="${id}"]`;
const link = id => `[data-irrigation-link="${id}"]`;
const tools = "[data-irrigation-tools]";
const planButton = '[data-care-hub-tool="plan"]';
const followButton = '[data-care-hub-tool="follow"]';
const shelfButton = "[data-care-plan-shelf]";
const nutrition = "[data-irrigation-nutrition]";
const equipment = "[data-irrigation-equipment]";
const zoneSettings = "[data-irrigation-zone-settings]";
const flow = "[data-irrigation-flow-zone]";

export async function checkIrrigationJourney({ page, origin, output, width, measurements, checks }) {
  const reduced = width === 320;
  const touch = width <= 390;
  page.setDefaultTimeout(35000);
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
  async function openModule(name) {
    const picker = "[data-warehouse-module-select]";
    if (await page.$eval(picker, el => el.getClientRects().length > 0).catch(() => false)) {
      await page.select(picker, name);
    } else await activate(`[data-warehouse-module=${name}]`);
  }
  async function expand(selector) {
    if (selector === tools) {
      await rendered(planButton);
      if (await page.$eval(planButton, node => node.getAttribute("aria-expanded")) !== "true") await activate(planButton);
      if (await page.$(shelfButton) && await page.$eval(shelfButton, node => node.getAttribute("aria-expanded")) !== "true") await activate(shelfButton);
      return;
    }
    await rendered(selector + " > summary");
    if (!await page.$eval(selector, el => el.open)) await activate(selector + " > summary");
  }
  async function confirmCycle() { await activate("[data-irrigation-confirm-cycle]"); }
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
    await page.waitForSelector("[data-warehouse-module-select], [data-warehouse-module=irrigation]");
    await openModule("irrigation");
    await rendered(dashboard);
    assert.equal(await page.$(tools), null);
    await expand(tools);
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
    step = "fiche de la zone";
    await openModule("production");
    await activate('[data-warehouse-stage-zone="starter"]');
    const card = '[data-warehouse-culture="starter"]';
    await rendered(card);
    assert.match(await page.$eval(`${card} [data-culture-zone-status]`, element => element.textContent), /Croissance|Floraison|Végétation|Arroser|Voir les soins/i);
    assert.match(await page.$eval(`${card} [data-culture-zone-equipment]`, element => element.textContent), /Éclairage.+Ventilation.+Irrigation/s);
    await activate(`${card} [data-culture-zone-status] button`);
    await rendered(dashboard);
    if (await page.$('[data-irrigation-section=manual]')) await page.keyboard.press("Escape");
    await rendered("[data-care-hub]");
    pass("La fiche de zone affiche le stade et le matériel ; son raccourci rouvre les soins");
    step = "ordre manuel";
    await expand(tools);
    await selectZone("starter");
    await activate("[data-irrigation-manual]");
    await page.keyboard.press("Escape");
    await selectZone("starter");
    await activate("[data-irrigation-manual]");
    await activate("[data-care-order-preview]");
    await activate("[data-care-order-enqueue]");
    await activate(followButton);
    await rendered("[data-care-mission-status]");
    await snap("manuel");
    await page.waitForFunction(() => !document.querySelector('[data-care-mission-status="working"],[data-care-mission-status="travel"],[data-care-mission-status="queued"]'), { timeout: 50000 });
    await expand(tools);
    assert.equal(await distributed(owner, "starter"), 6);
    assert.equal(await distributed(owner, "est"), 0);
    pass("Ordre manuel localisé et un seul débit de 6 L pour la culture ouest");
    step = "placement de centrale";
    await activate(station);
    await activate("[data-irrigation-install]");
    await activate("[data-irrigation-suggest-location]");
    await activate("[data-warehouse-confirm-placement]");
    await activate("[data-warehouse-plan-review] [data-warehouse-action=save]");
    await expand(tools);
    await rendered('[data-irrigation-station]:not([data-irrigation-station=""])');
    await activate(station);
    await expand(nutrition);
    assert.match(await page.$eval(nutrition, element => element.textContent), /Aucune zone raccordée/);
    assert.equal(await page.$('[data-irrigation-prepare-nutrition]'), null);
    await expand(equipment);
    await rendered("[data-irrigation-zone-picker]", true);
    pass("Centrale non raccordée : raison et accès au raccordement visibles");
    step = "achat et pose des lignes";
    await selectZone("est");
    await expand(zoneSettings);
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
    await selectZone("est");
    await expand('[data-irrigation-section=zone] details:has([data-care-open-products])');
    await activate("[data-care-open-products]");
    await activate('[data-care-zone-product="WAREHOUSE-NUTRITION-BASE"]');
    await rendered(popup);
    assert.match(await page.$eval(`${popup} [data-care-dose-target]`, element => element.textContent), /Culture est|Zone 2/);
    await page.keyboard.press("Escape");
    await page.waitForSelector(popup, { hidden: true });
    assert.deepEqual({ quantity: await storedNutrition(), cash: await cash() }, beforePreview);
    pass("Apport préparé depuis la zone par appuis, sans revenir au plan ni débiter le stock");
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
    const boxes = "[data-station-links] fieldset input[type=checkbox]";
    if (!await page.$eval(boxes, el => el.checked)) await page.click(boxes);
    await activate("[data-irrigation-fill]");
    await rendered('[data-irrigation-litres="60"]');
    assert.equal(await page.$eval(nutrition, element => element.open), false);
    await expand(nutrition);
    assert.match(await page.$eval(nutrition, element => element.textContent), /contient de l’eau/);
    await expand(equipment);
    await rendered("[data-irrigation-flush]", true);
    pass("Cuve pleine d’eau : motif dans Nutrition, rinçage dans Gérer la centrale");
    step = "distribution";
    await activate("[data-irrigation-cycle]");
    assert.match(await page.$eval('[aria-label="Récapitulatif de la distribution"]', el => el.textContent), /Culture est/);
    assert.equal(await page.$(flow), null);
    await confirmCycle();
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
    await expand(equipment);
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
    await expand(nutrition);
    await activate("[data-irrigation-prepare-nutrition]");
    await rendered('[aria-label="Produits pour l’apport"] img');
    await rendered('[aria-label="Aperçu de la préparation"]');
    await snap("preparation");
    assert.equal(await scalar("SELECT quantity AS value FROM kq_warehouse_input_stock WHERE user_id=$1 AND code='WAREHOUSE-NUTRITION-BASE'", [owner]), 40);
    pass("Préparation avec zones et produits illustrés, consultation sans débit du stock");
    await activate("[data-irrigation-fill]");
    await rendered('[data-irrigation-litres="6"]');
    assert.equal(await storedNutrition(), 39);
    await activate("[data-irrigation-cycle]");
    assert.match(await page.$eval('[aria-label="Récapitulatif de la distribution"]', el => el.textContent), /Culture est/);
    assert.equal(await page.$(flow), null);
    await confirmCycle();
    await rendered('[data-irrigation-flow-zone="est"]');
    await rendered('[data-irrigation-litres="0"]');
    assert.equal(await distributed(owner, "est"), 12);
    assert.equal(await distributed(owner, "starter"), 6);
    assert.equal(await storedNutrition(), 39);
    pass("Apport préparé puis distribué à la zone choisie, une seule dose débitée");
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

export async function checkQuickWater({ page, origin, output, width, checks, measurements, mixed = false }) {
  const { db, owners, request } = await connectCareRegister(page, { network: true });
  const scenario = "cuve-pleine";
  const label = '[data-station-links] label:has(input)';
  const wantedZone = mixed ? "est" : "starter";
  const wantedCrop = mixed ? "Culture est" : "Culture ouest";
  const excludedCrop = mixed ? "Culture ouest" : "Culture est";
  const otherCrops = "[data-irrigation-other-crops]";
  const action = "[data-irrigation-cycle]";
  const confirm = "[data-irrigation-confirm-cycle]";
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(45000);
  const ok = name => checks.push({ name, width, result: "ok", db: "PGlite" });
  async function open() {
    await page.goto(`${origin}/?compact&scenario=${scenario}`, { waitUntil: "domcontentloaded" });
    const picker = "[data-warehouse-module-select]";
    await page.waitForSelector(picker + ", [data-warehouse-module=irrigation]");
    if (await page.$eval(picker, el => el.getClientRects().length > 0).catch(() => false)) await page.select(picker, "irrigation");
    else await page.click("[data-warehouse-module=irrigation]");
  }
  async function toggle(selector) {
    await page.waitForSelector(selector, { visible: true });
    if (page.viewport().hasTouch) await page.tap(selector);
    else await page.click(selector);
  }
  try {
    await open();
    await toggle('[data-care-hub-zone="starter"] button');
    await page.waitForSelector("[data-irrigation-manual]", { visible: true });
    assert.equal(await page.$(tools), null);
    await toggle("[data-irrigation-manual]");
    await toggle("[data-care-order-preview]");
    await page.waitForSelector("[data-care-order-quote]");
    assert.match(await page.$eval("[data-care-order-quote]", el => el.textContent), /Culture ouest/);
    assert.doesNotMatch(await page.$eval("[data-care-order-quote]", el => el.textContent), /Culture est/);
    ok("Arrosage manuel d’une seule culture, sans ouvrir le plan");

    const owner = owners.get(scenario);
    assert.ok(owner);
    // Seed the chosen topology in an isolated copy of the real database.
    // Reuse the production geometry so invalid links cannot pass the test.
    await db.query("UPDATE kq_runs SET warehouse_water_percent=50, warehouse_water_at=now() WHERE user_id=$1", [owner]);
    const links = await db.query(`INSERT INTO kq_warehouse_irrigation_links(user_id,zone_id,station_id,line_units,geometry,connected)
      SELECT user_id,z->>'id','centrale',kq_irrigation_line_units(z),kq_irrigation_geometry(state,z->>'id','centrale'),true
      FROM kq_warehouse_layouts CROSS JOIN LATERAL jsonb_array_elements(state->'zones') z
      WHERE user_id=$1 AND z->>'id'=ANY($2::text[]) RETURNING zone_id`, [owner, mixed ? [wantedZone] : ['starter','est']]);
    assert.equal(links.rows.length, mixed ? 1 : 2);
    await db.query("INSERT INTO kq_warehouse_irrigation_tanks VALUES($1,'centrale','water',NULL,60,$2::text[])", [owner, mixed ? [wantedZone] : ['starter','est']]);
    await open();
    await toggle(`[data-care-hub-zone="${wantedZone}"] button`);
    const viaStation = await page.waitForFunction(() => [...document.querySelectorAll('[data-irrigation-section="zone"] button')].find(el => /^(Arroser via la centrale|Voir la cuve)$/.test(el.textContent.trim()) && el.getClientRects().length));
    await viaStation.asElement().click();
    await viaStation.dispose();
    await page.waitForSelector(action, { visible: true });
    assert.equal(await page.$(tools), null);
    assert.equal(await page.$eval(nutrition, el => el.open), false);
    assert.equal(await page.$eval(equipment, el => el.open), false);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.equal(await page.$$eval(label, els => els.filter(el => el.querySelector("input").checked).length), 1);
    if (mixed) {
      assert.equal(await page.$$eval(label, els => els.length), 1);
      await toggle(otherCrops + " > summary");
      assert.match(await page.$eval(otherCrops, el => el.textContent), /Culture ouest/);
      await toggle(otherCrops + " > summary");
    }
    assert.match(await page.$eval(action, el => el.textContent), new RegExp(`Arroser · ${wantedCrop}`));
    await page.evaluate(() => document.fonts.ready);
    const panel = await page.$(dashboard);
    await panel.screenshot({path: resolve(output, `irrigation-simple-${width}.png`)});
    await toggle(action);
    const recap = '[aria-label="Récapitulatif de la distribution"]';
    assert.match(await page.$eval(recap, el => el.textContent), new RegExp(wantedCrop));
    assert.doesNotMatch(await page.$eval(recap, el => el.textContent), new RegExp(excludedCrop));
    assert.equal((await db.query("SELECT count(*)::int count FROM kq_warehouse_irrigation_cycles WHERE user_id=$1", [owner])).rows[0].count, 0);
    await page.waitForFunction(selector => document.activeElement?.matches(selector), {}, confirm);
    await page.keyboard.press("Escape");
    await page.waitForSelector(confirm, { hidden: true });
    await toggle(action);
    await toggle(confirm);
    await page.waitForFunction(crop => document.querySelector('[data-station-links] [aria-label="Distribution"]')?.textContent.includes(crop), {}, wantedCrop);
    const cycles = (await db.query("SELECT zone_id FROM kq_warehouse_irrigation_cycles WHERE user_id=$1", [owner])).rows;
    assert.deepEqual(cycles, [{ zone_id: wantedZone }]);
    // Wait for the real 14-second cycle to settle rather than simulating a volume.
    await page.waitForFunction(() => document.querySelector('[data-station-links]')?.textContent.includes("54 / 60 L"), { timeout: 35000 });
    const settled = await request(scenario, null);
    assert.deepEqual(settled.body.network.history.filter(item => item.kind === "distributed").map(item => [item.zoneId, item.waterLitres]), [[wantedZone, 6]]);
    ok("Une seule culture arrosée après confirmation, 6 L consommés, rien sur la deuxième");

    await toggle(nutrition + " > summary");
    assert.match(await page.$eval(nutrition, el => el.textContent), /contient de l’eau/);
    assert.equal(await page.$("[data-irrigation-prepare-nutrition]"), null);
    ok("Cuve pleine : explication dans Nutrition, sans bouton grisé");
    if (mixed) {
      // The dry manual crop stays reachable without switching the central circuit.
      await toggle(otherCrops + " > summary");
      await toggle(otherCrops + " button");
      assert.match(await page.$eval("[data-irrigation-section=zone]", el => el.textContent), /Arrosage manuel/);
      await toggle("[data-irrigation-manual]");
      await toggle("[data-care-order-preview]");
      await page.waitForSelector("[data-care-order-quote]");
      assert.match(await page.$eval("[data-care-order-quote]", el => el.textContent), /Culture ouest/);
      assert.doesNotMatch(await page.$eval("[data-care-order-quote]", el => el.textContent), /Culture est/);
      await toggle("[data-care-order-enqueue]");
      await page.waitForSelector("[data-irrigation-section=zone]");
      const afterManual = await request(scenario, null);
      assert.deepEqual(afterManual.body.missions.map(item => [item.kind, item.zoneId]), [["water", "starter"]]);
      assert.equal(afterManual.body.network.stations[0].remainingLitres, 54);
      ok("Le soin à la main ne vise que l’autre culture et ne débite pas la centrale");
    }
    assert.deepEqual(errors, []);
    measurements.push({ width, browser: await page.browser().version(), tankBefore: 60, tankAfter: 54 });
  } finally { await db.close(); }
}

export async function checkCultureZoneWater({ page, origin, output, width, checks, measurements }) {
  const { db, owners, request } = await connectCareRegister(page, { network: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(45000);
  const scenario = "cuve-pleine";
  const url = `${origin}/?compact&scenario=${scenario}`;
  const panel = "[data-culture-zone-water]";
  const button = async (label, area = "main") => {
    const handle = await page.waitForFunction((text, root) => [...document.querySelectorAll(root+" button")]
      .find(node => node.textContent.trim() === text && !node.disabled && node.getClientRects().length), {}, label, area);
    const el = handle.asElement();
    if (page.viewport().hasTouch) await el.tap(); else await el.click();
    await handle.dispose();
  };
  const action = async (selector) => {
    await page.waitForSelector(selector, { visible: true });
    if (page.viewport().hasTouch) await page.tap(selector); else await page.click(selector);
  };
  try {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.querySelectorAll("[data-culture-overview-run]").length === 2);
    await page.waitForFunction(() => !document.body.innerText.includes("Soins à vérifier"));
    const owner = owners.get(scenario); assert.ok(owner);
    // One healthy crop and one thirsty crop. Real geometry and real care RPC in an isolated database.
    await db.query("UPDATE kq_runs SET warehouse_water_percent=CASE WHEN warehouse_zone_id='est' THEN 50 ELSE 80 END, warehouse_water_at=now() WHERE user_id=$1", [owner]);
    const links = await db.query(`INSERT INTO kq_warehouse_irrigation_links(user_id,zone_id,station_id,line_units,geometry,connected)
      SELECT user_id,z->>'id','centrale',kq_irrigation_line_units(z),kq_irrigation_geometry(state,z->>'id','centrale'),true
      FROM kq_warehouse_layouts CROSS JOIN LATERAL jsonb_array_elements(state->'zones') z
      WHERE user_id=$1 AND z->>'id'='est' RETURNING zone_id`, [owner]);
    assert.deepEqual(links.rows, [{zone_id:"est"}]);
    await db.query("INSERT INTO kq_warehouse_irrigation_tanks VALUES($1,'centrale','water',NULL,60,ARRAY['est'])", [owner]);
    await page.reload({waitUntil:"domcontentloaded"});
    await page.waitForFunction(() => document.querySelector('[data-zone="est"]')?.innerText.includes("Arrosage conseillé"));
    assert(!(await page.$eval('[data-zone="starter"]', node=>node.innerText.includes("Arrosage conseillé"))));
    assert(await page.$eval('[data-zone="starter"]', node=>node.innerText.includes("Prochain lancer dans")));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.screenshot({path:resolve(output,`mes-cultures-${width}.png`)});
    await action('[data-zone="starter"] [data-culture-open]');
    await page.waitForSelector(`${panel}[data-state="quiet"]`);
    assert(!await page.$(`${panel} button`));
    await button("Mes cultures");
    await page.waitForFunction(()=>document.activeElement?.closest('[data-zone="starter"]')?.hasAttribute("data-culture-overview-run"));
    if (!await page.$eval('[aria-controls$="-plan"]', el => el.getAttribute("aria-expanded") === "true")) await button("Plan");
    await action('[data-culture-plan-zone="est"]');
    await page.waitForSelector(`${panel}[data-culture-zone-water="est"][data-state="ready"]`);
    await button("Arroser via la centrale",panel);
    assert.match(await page.$eval("[data-zone-water-confirm]", el => el.textContent), /Culture est uniquement.*6 L de la cuve/);
    assert.equal((await db.query("SELECT count(*)::int count FROM kq_warehouse_irrigation_cycles WHERE user_id=$1",[owner])).rows[0].count,0);
    await button("Confirmer l’arrosage",panel);
    await page.waitForSelector('[data-water-result="success"]');
    assert.deepEqual((await db.query("SELECT zone_id FROM kq_warehouse_irrigation_cycles WHERE user_id=$1",[owner])).rows,[{zone_id:"est"}]);
    await page.waitForFunction(()=>!Array.from(document.querySelectorAll('[data-culture-zone-water] button')).some(b=>b.textContent.includes("Arroser via")));
    // Wait for settlement rather than deriving or simulating the actual water volume on the client.
    await page.waitForFunction(()=>document.querySelector('[data-culture-zone-water]')?.getAttribute("data-state")==="quiet",{timeout:35000});
    const settled=await request(scenario,null);
    assert.deepEqual(settled.body.network.history.filter(item=>item.kind==="distributed").map(item=>[item.zoneId,item.waterLitres]),[["est",6]]);
    assert.equal(settled.body.network.stations[0].remainingLitres,54);
    await db.query("UPDATE kq_runs SET warehouse_water_percent=50, warehouse_water_at=now() WHERE user_id=$1 AND warehouse_zone_id='starter'",[owner]);
    await button("Mes cultures");
    await action('[data-zone="starter"] [data-culture-open]');
    await button("Arroser à la main",panel);
    assert.match(await page.$eval("[data-zone-water-confirm]", el => el.textContent), /Culture ouest uniquement.*travail en jeu/);
    await button("Confirmer l’arrosage",panel);
    await page.waitForSelector('[data-water-result="success"]');
    const manual=await request(scenario,null);
    assert.deepEqual(manual.body.missions.map(item=>[item.kind,item.zoneId]),[["water","starter"]]);
    assert.equal(manual.body.network.stations[0].remainingLitres,54);
    assert.deepEqual(errors,[]);
    checks.push({name:"Liste et plan, zone calme sans bouton, centrale et manuel sur les zones exactes, résultat dans la fiche",width,result:"ok",db:"PGlite"});
    measurements.push({width,tankBefore:60,tankAfter:54,centralZone:"est",manualZone:"starter"});
  } finally { await db.close(); }
}
