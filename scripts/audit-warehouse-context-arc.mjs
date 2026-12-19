import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { Launcher } from "chrome-launcher";
import puppeteer from "puppeteer-core";
import { checkNoDripInShop, selectDepartment } from "./lib/warehouse-installation-browser.mjs";

// Start scripts/audit-placard-warehouse-v4.mjs --preview with the same port.
const port = Number(process.env.KQ_WAREHOUSE_AUDIT_PORT ?? 3248);
const output = "output/warehouse-v4/contextual";
const cases = [
  { width: 320, height: 640, mobile: true },
  { width: 568, height: 320, mobile: true },
  { width: 1440, height: 900, mobile: false },
];
const map = "[data-warehouse-iso-map]";
const arc = "[data-warehouse-context-arc]";
const equipment = '[data-warehouse-context-action="equipment"]';
const confirm = "[data-warehouse-confirm-placement]:enabled";
const draft = '[data-warehouse-draft="true"]';
const cart = '[data-handling-marker="SIM-LOGISTICS-02"]';

await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: Launcher.getInstallations()[0],
  headless: true,
  args: ["--no-sandbox"],
});
const results = [];
try {
  for (const { width, height, mobile } of cases) {
    const page = await browser.newPage();
    page.setDefaultTimeout(25_000);
    await page.setViewport({ width, height, hasTouch: mobile, isMobile: mobile, deviceScaleFactor: 1 });
    await page.goto(`http://127.0.0.1:${port}/?compact`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-warehouse-mode="arrangement"]');
    await page.click('[data-warehouse-mode="arrangement"]');
    const primaryVisible = await page.$eval('[data-warehouse-action="shop"]', node => {
      const bounds = node.getBoundingClientRect();
      return bounds.top >= 0 && bounds.bottom <= innerHeight;
    });
    assert(primaryVisible, "The primary arrangement action is visible on entry");
    await page.waitForSelector(`${map}:is([data-renderer="webgl"], [data-renderer="plan"])`);
    await page.screenshot({ path: `${output}/entry-${width}.png` });
    const isHall = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const openFromButton = () => page.$$eval("button", elements => elements.find(element => element.textContent.trim() === "Sol libre").click());
    const checkArc = () => page.$eval(arc, node => {
      const map = node.closest("[data-warehouse-iso-map]").getBoundingClientRect();
      return [...node.querySelectorAll("button")].every(button => {
        const rect = button.getBoundingClientRect();
        return rect.left >= map.left && rect.right <= map.right
          && rect.top >= map.top && rect.bottom <= map.bottom
          && rect.width >= 44 && rect.height >= 44;
      });
    });
    await page.$eval(map, node => node.scrollIntoView({ block: "center" }));
    await openFromButton();
    await page.waitForSelector(equipment);
    assert(await checkArc(), "All arc controls fit inside the scene and meet the touch target size");
    await page.click('[aria-label="Afficher les actions en liste"]');
    assert(await page.$eval(arc, node => node.dataset.list === "true"));
    assert(await checkArc(), "The list alternative fits inside the scene");
    await page.keyboard.press("Escape");
    await page.waitForSelector(arc, { hidden: true });
    // Test a floor tap away from the starter's extractor and its touch target.
    const points = await page.$eval(map, node => {
      const bounds = node.getBoundingClientRect();
      return [.65, .35, .58, .42, .5].map(ratio => ({ x: bounds.x + bounds.width * ratio, y: bounds.y + bounds.height / 2 }))
        .filter(({x,y}) => {
          const target = document.elementFromPoint(x,y);
          return target && node.contains(target) && !target.closest('button, [data-device-body-hit]');
        });
    });
    for (const point of points) {
      if (mobile) await page.touchscreen.tap(point.x, point.y);
      else await page.mouse.move(point.x, point.y);
      assert.equal(await page.$(arc), null, "Previewing the square keeps its actions closed");
      if (!await page.$("[data-warehouse-highlight]")) continue;
      if (mobile) await page.touchscreen.tap(point.x, point.y);
      else await page.mouse.click(point.x, point.y);
      if (await page.$(equipment)) break;
      await page.keyboard.press("Escape");
    }
    await page.waitForSelector(equipment, { timeout: 3000 });
    assert(await checkArc());
    await page.screenshot({ path: `${output}/arc-${width}.png` });
    await page.click(equipment);
    await checkNoDripInShop(page);
    await selectDepartment(page, "logistics");
    await page.click('[data-warehouse-shop-choose="SIM-LOGISTICS-02"]');
    await page.waitForSelector(confirm);
    assert(await page.$eval(cart, node => node.hasAttribute("data-equipment-ghost")));
    assert.equal(await page.evaluate(() => window.__requests.length), 0);
    assert.equal(await page.$(draft), null);
    if (!mobile) {
      await page.click("[data-grow-zoom-in]");
      const bounds = await page.$eval(map, node => {
        node.scrollIntoView({ block: "center" });
        return node.getBoundingClientRect().toJSON();
      });
      const beforePan = await page.$eval(map, element => element.dataset.panX);
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 30);
      await page.mouse.down();
      await page.mouse.move(bounds.x + bounds.width / 2 + 60, bounds.y + 30, { steps: 5 });
      await page.mouse.up();
      assert.notEqual(await page.$eval(map, element => element.dataset.panX), beforePan);
      assert.equal(await page.$(draft), null);
      assert(await page.$(confirm));
      await page.click("[data-grow-reset]");
    }
    await page.screenshot({ path: `${output}/preview-${width}.png` });
    await page.click(confirm);
    await page.waitForSelector(cart + ':not([data-equipment-ghost])');
    await page.waitForSelector(draft);
    assert.equal(await page.evaluate(() => window.__requests.length), 0);
    await page.click('[aria-label="Annuler la dernière modification"]');
    await page.waitForSelector(draft, { hidden: true });
    await page.click('[aria-label="Rétablir la modification"]');
    await page.waitForSelector(cart);
    assert.equal(await page.$eval(cart, node => node.hasAttribute("data-equipment-ghost")), false);
    assert(await isHall(), "The warehouse fits the viewport");
    results.push({ width, height, mobile, floorTap: true, alternativeList: true, escape: true, dripUnavailable: true, draftConfirmation: true, undoRedo: true });
    await page.close();
  }
  const integration = await browser.newPage();
  integration.setDefaultTimeout(30_000);
  integration.on("dialog", dialog => { void dialog.accept(); });
  await integration.setViewport({ width: 1440, height: 900 });
  const rotationUrl = `http://127.0.0.1:${port}/?compact&contextRotation&persist=context-arc`;
  await integration.goto(rotationUrl, { waitUntil: "domcontentloaded" });
  await integration.waitForSelector('[data-warehouse-mode="arrangement"]');
  await integration.click('[data-warehouse-mode="arrangement"]');
  await integration.click('[data-grow-pick="starter-storage"]');
  await integration.click('[data-warehouse-context-action="rotate-zone"]');
  await integration.waitForSelector('[data-warehouse-confirm-zone]:enabled');
  await integration.focus(map);
  await integration.keyboard.press("ArrowRight");
  await integration.waitForSelector('[data-warehouse-confirm-zone]:enabled');
  assert.equal(await integration.$(draft), null, "Move and rotate first stay in preview");
  await integration.click('[data-warehouse-confirm-zone]');
  await integration.waitForSelector(draft);
  await integration.waitForFunction(() => sessionStorage.getItem("lcb:warehouse-draft:v1:warehouse-audit-context-arc"));
  const originalCash = await integration.evaluate(() => window.__snapshot.cashCents);
  await integration.reload({ waitUntil: "domcontentloaded" });
  await integration.waitForSelector(draft);
  await integration.evaluate(() => { window.__loseResponseOnce = true; });
  const save = '[data-warehouse-action="save"]:enabled';
  await integration.waitForSelector(save);
  await integration.click(save);
  await integration.waitForSelector("[data-warehouse-plan-error]");
  assert.equal(await integration.evaluate(() => window.__snapshot.revision), 2, "The request installed the draft before the response was lost");
  await integration.waitForSelector(save);
  await integration.click(save);
  await integration.waitForSelector(draft, { hidden: true });
  const purchase = await integration.evaluate(() => {
    const { x, y, width, height } = window.__snapshot.state.serviceZones.find(zone => zone.id === "starter-storage");
    return {
      position: { x, y, width, height },
      revision: window.__snapshot.revision,
      cash: window.__snapshot.cashCents,
      costs: window.__requests.map(request => request.expectedCostCents),
      keys: window.__requests.map(request => request.requestKey),
    };
  });
  assert.deepEqual(purchase.position, { x: 3, y: 6, width: 1, height: 2 });
  assert.equal(purchase.cash, originalCash);
  assert.equal(purchase.revision, 2);
  assert.deepEqual(purchase.costs, [0, 0]);
  assert.equal(purchase.keys[0], purchase.keys[1]);
  await integration.goto(`http://127.0.0.1:${port}/?compact&cultures&outage`, { waitUntil: "domcontentloaded" });
  await integration.waitForSelector("[data-warehouse-priorities]:enabled");
  await integration.click("[data-warehouse-priorities]");
  await integration.click('[data-warehouse-alert="power"] button');
  await integration.waitForFunction(() => Number(document.querySelector("[data-warehouse-iso-map]").dataset.zoom) >= 2);
  assert.equal(await integration.$eval('[data-grow-pick="starter"]', node => node.getAttribute("aria-pressed")), "true");
  assert.equal(await integration.evaluate(() => window.__requests.length), 0);
  await integration.screenshot({ path: `${output}/priority-1440.png` });
  await writeFile(`${output}/report.json`, JSON.stringify({
    browser: await browser.version(), cases: results, cameraPanDuringPreview: true,
    ownedZoneMovedAndRotated: true, draftRestored: true, lostResponseIdempotent: true, priorityLocalized: true,
  }, null, 2));
  console.log(results);
} finally {
  await browser.close();
}
