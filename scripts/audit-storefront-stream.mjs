/** Reproduce delayed storefront content pushing the footer during first paint.
 * Focused Chromium test: no account, checkout, or remote request.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { Launcher } from "chrome-launcher";
import puppeteer from "puppeteer-core";

const css = await readFile(new URL("../src/app/boutique/StorefrontFrame.module.css", import.meta.url), "utf8");
const server = createServer((request, response) => {
  const page = new URL(request.url, "http://localhost");
  if (page.pathname === "/favicon.ico") {
    response.writeHead(204).end();
    return;
  }
  const enabled = page.searchParams.get("frame") !== "0";
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  response.end(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Chargement catalogue fictif</title><style>
    body{margin:0} header{height:60px} footer{background:#00563f;color:white;min-height:75vh} .loaded{height:165vh}
    ${css}
    </style></head><body>
    <header>Les Chanvriers Bretons</header><main><div id="catalogue"${enabled ? ' class="frame"' : ""}></div></main>
    <footer><p>Pied de page</p></footer><script>
    window.shifts = [];
    new PerformanceObserver(list => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.shifts.push(e.value); }).observe({type:'layout-shift',buffered:true});
    window.before = document.querySelector('footer').getBoundingClientRect().top;
    window.deliver = () => {
      catalogue.innerHTML='<section class="loaded"><h1>Fleurs · catalogue fictif</h1><a href="#format">Choisir un format</a></section>';
      window.finished = true;
    };
    </script></body></html>`);
});

let browser;
try {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || Launcher.getInstallations()[0],
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage();
  const results = [];
  for (const width of [320, 390, 1440]) {
    const height = 844;
    await page.setViewport({ width, height, isMobile: width < 600, hasTouch: width < 600 });
    const modes = [];
    for (const mode of [0, 1]) {
      await page.goto(`http://127.0.0.1:${server.address().port}/?frame=${mode}`);
      await page.screenshot(); // Ensure the initial shell has painted before delivering the streamed content.
      await page.evaluate(() => window.deliver());
      await page.waitForFunction(() => window.finished);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      modes.push(await page.evaluate(() => ({
        footerBefore: window.before,
        footerAfter: document.querySelector("footer").getBoundingClientRect().top,
        shift: window.shifts.reduce((n, value) => n + value, 0),
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        firstLink: document.querySelector("main a")?.textContent,
      })));
    }
    const [before, after] = modes;
    assert.equal(after.overflow, false);
    assert.equal(after.firstLink, "Choisir un format");
    assert(before.footerBefore < height && before.footerAfter >= height, "The short shell must reproduce the footer jumping out of the first screen");
    if (width < 600) {
      assert(before.footerBefore < height && after.footerBefore >= height);
      assert(after.footerAfter >= height, "The footer remains outside the first screen after content arrives");
      assert(after.shift <= 0.01, "The initially off-screen footer must not shift visible content");
    } else {
      assert.equal(after.footerBefore, before.footerBefore, "No new desktop floor");
    }
    results.push({ width, before, after });
  }
  console.log(JSON.stringify(results));
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
