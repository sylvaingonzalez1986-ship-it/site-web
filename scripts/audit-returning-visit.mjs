import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

export async function auditReturningVisit({ origin, output, browser, targetId, decoyId }) {
  const folder = resolve(output, "retour-de-partie");
  await mkdir(folder, { recursive: true });
  const result = [];
  for (const [width, height, hours] of [[390, 844, 24], [1440, 900, 72]]) {
    for (const [scenario, expected] of [["storage-return", "affinage"], ["resume-care-return", "culture"], ["resume-care-return-checking", null]]) {
      const context = await browser.createBrowserContext();
      try {
        const page = await context.newPage();
        const touch = width < 500;
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        await page.setViewport({ width, height, isMobile: touch, hasTouch: touch });
        await page.evaluateOnNewDocument(() => localStorage.setItem("kq:sylvain-guide:v1:journey-local-fixture", JSON.stringify({ mode: "off" })));
        await page.goto(`${origin}/arene/placard?scenario=${scenario}&view=hub`, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => typeof window.__fixture === "function", { timeout: 45000 });
        const seed = await page.evaluate(async ({ hours, targetId, decoyId }) => {
          const storage = await (await fetch("/api/arena/placard/storage")).json();
          const account = await (await fetch("/api/arena/placard/equipment")).json();
          const runId = window.__fixture()?.production?.game?.campaign?.leaderRunId;
          const previous = { at: new Date(Date.parse(storage.serverNow) - hours * 3600000).toISOString(),
            cashCents: account.cashCents, readyLotCount: 0, progress: {
              culture: runId ? { kind: "waiting", runId, waitingFor: "dice", until: storage.serverNow } : null,
              lots: { [targetId]: "curing", [decoyId]: "ready" },
            } };
          localStorage.setItem("kq:visit:v1:journey-local-fixture:1", JSON.stringify(previous));
          localStorage.setItem("kq:sylvain-guide:v1:journey-local-fixture", JSON.stringify({ mode: "off" }));
          return { runId };
        }, { hours, targetId, decoyId });
        const activate = async selector => {
          const button = await page.waitForSelector(selector, { visible: true, timeout: 45000 });
          if (touch) { await button.scrollIntoView(); await button.tap(); }
          else { await button.focus(); await page.keyboard.press("Enter"); }
        };
        await activate('[data-village-objective-trigger="true"]');
        const primary = '[data-placard-next-action]';
        await page.waitForSelector(primary, { visible: true, timeout: 45000 });
        const changes = '[data-visit-change]';
        if (!expected) {
          const checking = primary + '[data-priority="culture-waiting"]';
          await page.waitForSelector(checking, { visible: true, timeout: 45000 });
          assert.match(await page.$eval(checking, node => node.textContent), /disponibilité des dés reste à confirmer/);
          assert.equal(await page.$(changes), null);
        } else {
          const mainChange = `${changes}[data-visit-change="${expected}"]`;
          await page.waitForSelector(mainChange, { visible: true, timeout: 45000 });
          assert.equal(await page.$$eval(changes, list => list.length), 1);
          assert(await page.$eval(mainChange, node => node.scrollWidth <= node.clientWidth));
          if (width === 390) await page.screenshot({ path: resolve(folder, `Retour-${expected}-mobile.png`) });
          if (expected === "affinage") {
            assert.match(await page.$eval(mainChange, node => node.textContent), /Cherry Abacus a fini de s’affiner/);
            await activate(mainChange + ' button');
            const selected = `[data-conservation-lot="${targetId}"][data-selected="true"]`;
            await page.waitForSelector(selected, { visible: true, timeout: 45000 });
            assert.equal(await page.$(`[data-conservation-lot="${decoyId}"][data-selected="true"]`), null);
            assert.equal(new URL(page.url()).searchParams.get("flower"), targetId);
          } else {
            assert.match(await page.$eval(mainChange, node => node.textContent), /prochain lancer est disponible/);
            assert.equal(await page.$(mainChange + ' button'), null, "one exact culture action is enough");
            await activate(primary + ' > button');
            await page.waitForSelector(`[data-culture-run="${seed.runId}"]`, { visible: true, timeout: 45000 });
            assert.equal(new URL(page.url()).searchParams.get("run"), seed.runId);
          }
        }
        assert.deepEqual(errors, []);
        result.push({ width, hours, scenario, expected });
        console.log(width, hours, scenario, "ok");
      } finally { await context.close(); }
    }
  }
  await writeFile(resolve(folder, "rapport.json"), JSON.stringify(result, null, 2));
}
