import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { checkoutRevision } from "./lib/kq-mobile-release-evidence.mjs";

const loupe = '[data-card-code="BOTTE-032"]';
const detail = "dialog[data-tutorial-card-detail][open]";
const filters = '[data-collection-panel="botte"] details > summary';
const packsControls = [
  '[data-cards-tab="collection"]', '[data-shop-section="botte"]',
  '[data-shop-section="buddies"]', 'button[aria-label="Quitter la boutique"]',
];

export async function auditCollectionNavigation({ origin, browser, root }) {
  const directory = resolve(root, "output/kq-collection-navigation");
  const report = { revision: checkoutRevision(root), physicalDevice: false, results: [], errors: [], passed: false };
  await mkdir(directory, { recursive: true });
  try {
    for (const [width, height] of [[320, 640], [390, 844], [844, 390], [1440, 900]]) {
      const context = await browser.createBrowserContext();
      try {
        const page = await context.newPage();
        page.setDefaultTimeout(30000);
        page.on("pageerror", error => report.errors.push(error.message));
        await page.setRequestInterception(true);
        page.on("request", request => {
          const url = new URL(request.url());
          if (["data:", "blob:"].includes(url.protocol)) return void request.continue();
          if (url.origin !== origin || url.pathname.startsWith("/api/") || request.method() !== "GET") return void request.abort();
          void request.continue();
        });
        await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: width < 1000, hasTouch: true });
        await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
        await page.evaluateOnNewDocument(() => {
          localStorage.setItem("kanab-quest.language.v1", "fr");
          localStorage.setItem("kq:sylvain-guide:v1:journey-local-fixture", JSON.stringify({ mode: "off" }));
        });
        const snap = async name => {
          await page.evaluate(async () => {
            await document.fonts.ready;
            await Promise.all([...document.images].filter(img => img.getClientRects().length && img.loading !== "lazy")
              .map(img => img.decode().catch(() => undefined)));
            await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
          });
          await page.screenshot({ path: resolve(directory, name + "-" + width + ".png") });
        };
        await page.goto(origin + "/arene/placard?view=shop&tab=collection&fromRoom=shop", { waitUntil: "domcontentloaded" });
        await page.waitForSelector(loupe, { visible: true });
        await snap("collection");
        const metrics = await page.$eval('[data-collection-panel="botte"]', panel => ({
          first: Math.round(panel.querySelector("[data-card-code]").getBoundingClientRect().top),
          panelOverflow: panel.scrollWidth - panel.clientWidth,
        }));
        assert.ok(metrics.first > 0 && metrics.first < height - 90, "Première carte hors écran");
        assert.equal(metrics.panelOverflow, 0);
        await page.$eval(loupe, el => el.scrollIntoView({ block: "center", behavior: "instant" }));
        await page.tap(loupe);
        await page.waitForSelector(detail, { visible: true });
        await snap("loupe");
        const effect = await page.$eval('[data-duel-effect="BOTTE-032"]', el => el.textContent);
        assert.match(effect, /Récolte.*1 jeton.*0,6 point.*stock reste intact/s);
        assert.equal(await page.$eval(detail, el => el.scrollWidth - el.clientWidth), 0);
        await page.keyboard.press("Escape");
        await page.waitForSelector(detail, { hidden: true });
        await page.waitForFunction(selector => document.activeElement?.matches(selector), {}, loupe);

        await page.tap(filters);
        await page.waitForSelector('[aria-label="Afficher les cartes"] button', { visible: true });
        await page.tap('[aria-label="Afficher les cartes"] button:last-child');
        await page.waitForFunction(() => document.querySelectorAll("[data-card-code]").length === 27);
        await page.tap(filters);
        await page.click("[data-card-code][data-owned=false]");
        await page.waitForSelector(detail, { visible: true });
        assert.match(await page.$eval(detail, el => el.innerText), /Aucun exemplaire en stock/i);
        await snap("manquante");
        await page.keyboard.press("Escape");
        await page.waitForSelector(detail, { hidden: true });

        await page.$eval('[data-cards-tab="packs"]', el => el.scrollIntoView({ block: "center", behavior: "instant" }));
        await page.tap('[data-cards-tab="packs"]');
        await page.waitForSelector('[data-shop-section="botte"]', { visible: true });
        await snap("packs");
        for (const selector of packsControls) {
          const reachable = await page.$eval(selector, el => {
            const r = el.getBoundingClientRect();
            return r.width >= 44 && r.height >= 44 && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          });
          assert.ok(reachable, width + " · " + selector);
        }
        await page.tap('[data-cards-tab="collection"]');
        await page.waitForSelector(loupe, { visible: true });
        await page.focus('[data-collection-tab="botte"]');
        await page.keyboard.press("ArrowRight");
        await page.waitForSelector('[data-collection-tab="buddies"][aria-selected="true"]');
        await page.keyboard.press("ArrowLeft");
        await page.waitForSelector('[data-collection-tab="botte"][aria-selected="true"]');
        const writes = await page.evaluate(() => window.__calls.filter(call => call.method !== "GET").length);
        assert.equal(writes, 0);
        report.results.push({ width, height, ...metrics, writes });
      } finally {
        await context.close();
      }
    }
    assert.deepEqual(report.errors, []);
    report.passed = true;
  } finally {
    await writeFile(resolve(directory, "report.json"), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ passed: report.passed, directory }));
  }
}
