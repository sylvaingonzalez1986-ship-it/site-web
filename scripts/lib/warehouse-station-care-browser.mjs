import assert from "node:assert/strict";
import { resolve } from "node:path";

export async function checkStationCareJourney({page, origin, output, width, checks, db, owners}) {
  const scenario = "centrale";
  const panel = "[data-warehouse-care-orders]";
  const details = panel + " details";
  const quote = "[data-care-order-quote]";
  const zone = "starter";
  const waterLevel = async () => {
    const text = await page.$eval(panel + " fieldset li small", node => node.textContent);
    const match = text.match(/(\d+) % d’eau/);
    assert.ok(match, "La réserve d’eau apparaît dans la liste des cultures");
    return Number(match[1]);
  };
  const clickText = async (selector, label) => {
    const handle = await page.waitForFunction((css, text) =>
      [...document.querySelectorAll(css)].find(node => node.textContent.trim() === text && !node.disabled && node.getClientRects().length),
    {}, selector, label);
    try { await handle.asElement().click(); } finally { await handle.dispose(); }
  };
  const waitForText = (selector, label) => page.waitForFunction((css, text) =>
    document.querySelector(css)?.textContent.includes(text), {}, selector, label);
  const openPanel = async () => {
    await page.waitForSelector(panel + ' button[aria-expanded="false"]', {visible:true});
    await page.click(panel + ' button[aria-expanded="false"]');
    await page.waitForSelector(panel + " fieldset li small", {visible:true});
  };

  await page.goto(origin + "/?compact&scenario=" + scenario, {waitUntil:"domcontentloaded",timeout:60000});
  await waitForText(panel, "1 culture a besoin d’eau");
  assert.equal(await page.evaluate(() => window.__snapshot.state.stationPlacements.length), 1);
  await openPanel();
  const before = await waterLevel();
  await page.click(details + " summary");
  await waitForText(details, "Installée · aucun arrosage programmé");
  await page.$eval(details, node => node.scrollIntoView({block:"center"}));
  await page.screenshot({path:resolve(output, "centrale-installee-" + width + ".png")});

  const owner = owners.get(scenario);
  assert.ok(owner, "Le profil fictif et la culture ont été créés par le registre");
  const readWater = async () => (await db.query(
    "SELECT warehouse_water_percent::float AS level, warehouse_water_target AS target FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id=$2",
    [owner,zone],
  )).rows[0];
  await page.select(details + ' select:has(option[value="85"])', "85");
  await waitForText(panel, "Consigne enregistrée pour les prochains passages.");
  assert.equal(await waterLevel(), before);
  assert.deepEqual(await readWater(), {level:null,target:85});

  await clickText(details + " button", "Programmer l’arrosage");
  await waitForText(details, "Arrosage programmé");
  assert.equal(await waterLevel(), before);
  const scheduled = (await db.query(`
    SELECT next_care_at > clock_timestamp() AS future FROM kq_warehouse_irrigation_programs
    WHERE user_id=$1 AND station_id='centrale' AND zone_id=$2 AND program_kind='water'
  `, [owner,zone])).rows[0];
  assert.equal(scheduled.future, true);

  // Reserve a manual visit for the same target while its automatic program
  // is still pending, then advance the two true deadlines in the fixture DB.
  const target = panel + ' fieldset li input[type="checkbox"]';
  if (!await page.$eval(target, input => input.checked)) await page.click(target);
  await clickText(panel + " button", "Vérifier l’ordre");
  await waitForText(quote, "Envoyer mon personnage");
  await clickText(quote + " button", "Envoyer mon personnage");
  await waitForText(panel, "En déplacement");
  await db.query(`
    UPDATE kq_warehouse_irrigation_programs SET next_care_at=clock_timestamp()-interval '2 seconds'
    WHERE user_id=$1 AND zone_id=$2 AND program_kind='water'
  `, [owner,zone]);
  await db.query(`
    UPDATE kq_warehouse_cleaning_work
    SET starts_at=clock_timestamp()-interval '22 seconds',works_at=clock_timestamp()-interval '14 seconds',
      ends_at=clock_timestamp()-interval '1 second'
    WHERE user_id=$1 AND zone_id=$2 AND step='water' AND care_status='active'
  `, [owner,zone]);
  await page.reload({waitUntil:"domcontentloaded",timeout:60000});
  await openPanel();
  await page.waitForSelector('[data-care-mission-status="blocked"]', {visible:true});
  await waitForText('[data-care-mission-status="blocked"]', "Hydratation proche de la consigne");
  await waitForText(panel + " fieldset li small", "Eau suffisante");
  assert.equal(await waterLevel(), 85);
  assert.deepEqual(await readWater(), {level:85,target:85});
  assert.equal(await page.$('[data-care-mission-status="completed"]'), null, "La centrale a rendu la visite manuelle inutile");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await page.$eval(panel + ' fieldset', node => node.scrollIntoView({block:"center"}));
  await page.screenshot({path:resolve(output, "centrale-arrosage-realise-" + width + ".png")});
  checks.push({name:"Centrale installée, consigne sans gain, arrosage à échéance et visite manuelle devenue inutile",width,result:"ok",db:"PGlite"});
}
