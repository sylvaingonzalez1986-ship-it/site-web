import assert from "node:assert/strict";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";

const output = resolve(process.env.KQ_OPENING_AUDIT_OUTPUT ?? "output/kq-opening-plans");
await mkdir(output, { recursive: true });
process.env.KQ_WAREHOUSE_PILOTAGE_OUTPUT = output;

const fixture = await readFile(new URL("audit-warehouse-pilotage.mjs", import.meta.url), "utf8");
const boundary = fixture.indexOf("if (preview) {\n  console.log('Soins manuels");
assert.ok(boundary > 0);
const src = fixture.slice(0, boundary)
  .replace("state:layout,cashCents:3000000", "state:layout,cashCents:Number(query.get('cash') ?? 1000000)");
assert.notEqual(src, fixture.slice(0, boundary));
const tmp = resolve("scripts", `.kq-opening-audit-${process.pid}.mjs`);
await writeFile(tmp, src + "\nexport {server,origin};\n");
let server;
let browser;
try {
  const local = await import(pathToFileURL(tmp));
  server = local.server;
  const webkit = process.env.KQ_PLAYWRIGHT_MODULE
    ? (await import(pathToFileURL(process.env.KQ_PLAYWRIGHT_MODULE))).webkit : null;
  browser = webkit ? await webkit.launch() : await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? "/usr/bin/chromium",
    args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const result = [];
  for (const [width, cash, expected] of [[320, 1000000, ["5", "1", "10"]], [390, 200000, ["1"]]]) {
    const page = webkit ? await browser.newPage({ viewport: {width, height: 844}, isMobile: true, hasTouch: true })
      : await browser.newPage();
    if (!webkit) await page.setViewport({ width, height: 844, isMobile: true, hasTouch: true });
    const activate = selector => webkit
      ? (cash === 200000 ? page.locator(selector).press("Enter") : page.locator(selector).tap())
      : page.tap(selector);
    await page.goto(local.origin+`/?scenario=vide&cash=${cash}`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-warehouse-first-plan]", { visible: true });
    const options = await page.$$eval("[data-warehouse-first-plan]", nodes => nodes.map(n => n.getAttribute("data-warehouse-first-plan")));
    assert.deepEqual(options, expected);
    if (expected.length > 1) {
      assert.match(await page.$eval('[data-warehouse-first-plan="5"]', n => n.textContent), /conseillé/);
    }
    const before = await page.evaluate(() => ({ cash: window.__snapshot.cashCents, calls: window.__requests.length }));
    await activate(`[data-warehouse-first-plan="${expected[0]}"]`);
    await page.waitForSelector("[data-warehouse-first-quote=true]", { visible: true });
    const after = await page.evaluate(() => ({ cash: window.__snapshot.cashCents, calls: window.__requests.length }));
    assert.deepEqual(after, before, "opening a quote does not buy anything");
    assert.equal(await page.$eval('[data-warehouse-action="save"]', node => node.disabled), false);
    await page.screenshot({path: resolve(output, `devis-${width}.png`)});
    await activate('[data-warehouse-action="save"]');
    await page.waitForFunction(() => window.__snapshot.state.zones.some(z => z.id === 'premiere-zone'));
    const saved = await page.evaluate(() => ({ cash: window.__snapshot.cashCents,
      area: window.__snapshot.state.zones[0].width * window.__snapshot.state.zones[0].height,
      calls: window.__requests.length }));
    assert.equal(saved.area, Number(expected[0]));
    assert.equal(saved.calls, before.calls + 1);
    assert.ok(saved.cash < before.cash);
    result.push({width, cash, options, saved, input: webkit && cash === 200000 ? "keyboard" : "touch"});
    await writeFile(resolve(output, "verification-partial.json"), JSON.stringify(result, null, 2));
    await page.close();
  }
  await writeFile(resolve(output,"verification.json"), JSON.stringify(result,null,2));
  console.log(result);
} finally {
  await browser?.close();
  server?.close();
  await unlink(tmp).catch(() => undefined);
}
