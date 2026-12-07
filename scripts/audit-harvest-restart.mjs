import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

export async function auditHarvestRestart({ origin, output, browser }) {
  const folder = resolve(output, "relance-recolte");
  await mkdir(folder, { recursive: true });
  const result = [];
  for (const [width, height] of [[320, 800], [390, 844], [1440, 900]]) {
    const context = await browser.createBrowserContext();
    try {
      const page = await context.newPage(), errors = [], remote = [];
      const touch = width < 500;
      page.on("pageerror", error => errors.push(error.message));
      await page.setRequestInterception(true);
      page.on("request", req => {
        if (req.url().startsWith(origin + "/") || /^(data|blob):/.test(req.url())) void req.continue();
        else { remote.push(req.url()); void req.abort(); }
      });
      await page.setViewport({ width, height, isMobile: touch, hasTouch: touch });
      await page.evaluateOnNewDocument(() => localStorage.setItem("kq:sylvain-guide:v1:journey-local-fixture", JSON.stringify({ mode: "off" })));
      const activate = async selector => {
        const node = await page.waitForSelector(selector, { visible: true, timeout: 45000 });
        if (touch) { await node.scrollIntoView(); await node.tap(); }
        else { await node.focus(); await page.keyboard.press("Enter"); }
      };
      for (const [name, expectation] of [["weak", "quality"], ["empty", "empty"], ["healthy", null], ["dead", null], ["rotation", "quality"]]) {
        await page.goto(`${origin}/arene/placard?scenario=harvest-restart-${name}&view=game&run=61000000-0000-4000-8000-000000000001`, { waitUntil: "domcontentloaded" });
        await page.waitForSelector('[data-culture-phase="complete"]', { visible: true, timeout: 45000 });
        if (!expectation) {
          assert.equal(await page.$('[data-harvest-restart]'), null);
          if (name === "dead") await page.waitForSelector('[data-culture-recovery-action="prepare"]', { visible: true });
        } else {
          const panel = `[data-harvest-restart="${expectation}"]`;
          await page.waitForSelector(panel, { visible: true, timeout: 10000 });
          assert(await page.$eval(panel, node => node.scrollWidth <= node.clientWidth));
          if (name === "weak") {
            assert.match(await page.$eval("[data-harvest-moment] button", node => node.textContent), /Ranger ma récolte/);
            if (width === 390) {
              await page.$eval(panel, node => node.scrollIntoView({ block: "center", behavior: "instant" }));
              await page.screenshot({ path: resolve(folder, "Repartir-apres-une-petite-recolte.png") });
            }
            const zoneId = await page.$eval('[data-culture-phase="complete"]', node => node.dataset.cultureZone);
            assert.ok(zoneId);
            await activate("[data-harvest-restart-prepare]");
            await page.waitForSelector("[data-culture-start-review]", { visible: true, timeout: 45000 });
            assert.equal(new URL(page.url()).searchParams.has("run"), false);
            assert.equal(new URL(page.url()).searchParams.get("zone"), zoneId);
            await activate("[data-culture-start-review]");
            await page.waitForSelector("[data-sowing-reserve]", { visible: true, timeout: 45000 });
            assert.match(await page.$eval("[data-sowing-reserve]", node => node.textContent), /Il manque .* pour cette réserve/);
            await page.waitForSelector("[data-culture-confirm-start]:enabled", { visible: true, timeout: 20000 });
            assert(await page.$eval("[data-sowing-reserve]", node => node.scrollWidth <= node.clientWidth));
            if (width === 390) await page.screenshot({ path: resolve(folder, "Reserve-du-prochain-lot.png") });
          } else if (name === "rotation") {
            await activate("[data-harvest-restart-prepare]");
            await page.waitForFunction(() => {
              const button = document.querySelector("[data-culture-start-review]");
              return button?.disabled && /après avoir utilisé/.test(button.parentElement.textContent);
            }, { timeout: 20000 });
          }
        }
        assert.deepEqual(await page.evaluate(() => window.__calls.filter(call => call.method !== "GET")), []);
        result.push({ width, name, expectation, writes: 0 });
        console.log(width, name, "ok");
      }
      assert.deepEqual(errors, []);
      assert.deepEqual(remote, []);
    } catch (error) {
      const current = (await context.pages())[0];
      if (current) console.error(await current.evaluate(() => ({
        route: location.search, headings: [...document.querySelectorAll("h1,h2")].map(node => node.textContent),
        sowing: document.querySelector('[data-sowing-confirmation]')?.textContent?.slice(0, 360),
        lastCalls: window.__calls?.slice(-8).map(call => call.path),
        fixtureErrors: window.__unexpected,
      })).catch(() => null));
      throw error;
    } finally { await context.close(); }
  }
  await writeFile(resolve(folder, "rapport.json"), JSON.stringify(result, null, 2));
}
