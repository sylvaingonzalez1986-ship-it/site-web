/** A/B on the existing VillagePrototype harness. Browser-test backend is synthetic. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import puppeteer from "puppeteer-core";

const [origin, output] = process.argv.slice(2);
if (!origin || !output || !process.env.CHROME_PATH) {
  throw new Error("Usage: CHROME_PATH=… node scripts/art/bench-village.mjs <origin> <output>");
}
await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const results = [];
try {
  const sizes = process.env.KQ_SIZES?.split(",").map(size => size.split("x").map(Number))
    ?? [[390,844],[320,640],[844,390],[1440,900]];
  for (const [width, height] of sizes) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: 1, hasTouch: width < 1000, isMobile: width < 1000 });
    const ready = "canvas[data-village-ready=true]";
    const errors = [];
    const traffic = await page.createCDPSession();
    const requests = new Map(), transfers = [];
    await traffic.send("Network.enable");
    await traffic.send("Network.setCacheDisabled", {cacheDisabled: true});
    traffic.on("Network.responseReceived", ({requestId, response, type}) => requests.set(requestId, {url: response.url, type}));
    traffic.on("Network.loadingFinished", ({requestId, encodedDataLength}) => {
      const row = requests.get(requestId);
      if (row?.url.startsWith(origin + "/")) transfers.push({...row, bytes: encodedDataLength});
    });
    page.on("pageerror", e => errors.push(e.message));
    await page.setRequestInterception(true);
    page.on("request", r => {
      if (r.url().startsWith(origin + "/api/")) return r.respond({contentType:"application/json",status:200,body:JSON.stringify({activeRun:false,cashCents:50000,readyLotCount:0})});
      if (r.url().startsWith(origin+"/") || r.url().startsWith("data:") || r.url().startsWith("blob:")) return r.continue();
      return r.abort();
    });
    await page.evaluateOnNewDocument(() => {
      const observer = new MutationObserver(() => {
        if (document.querySelector("canvas[data-village-ready=true]")) {
          performance.mark("kq-canvas-ready");
          observer.disconnect();
        }
      });
      observer.observe(document, {subtree:true,attributes:true,childList:true});
    });
    await page.goto(origin, {waitUntil:"domcontentloaded",timeout:120_000});
    await page.waitForSelector(ready, { timeout:120_000 });
    const first = await page.evaluate(() => performance.getEntriesByName("kq-canvas-ready")[0].startTime);
    const up = 'button[aria-label="Agrandir le village"]';
    const down = 'button[aria-label="Réduire le village"]';
    await page.waitForSelector(up, {visible:true});
    const bytes = transfers.reduce((t,r)=>t+r.bytes,0);
    const engine = transfers.filter(r=>/(three|village)/i.test(r.url)).reduce((t,r)=>t+r.bytes,0);
    const intervals = await page.evaluate(async (up, down) => {
      const frames = [];
      const start = performance.now();
      let previous;
      const zoom = [up,down,up,down].map(sel => document.querySelector(sel));
      let step=0;
      return new Promise(resolve => {
        function frame(time) {
          if (previous !== undefined) frames.push(time-previous);
          if (step < zoom.length && time - start >= step * 550) zoom[step++].click();
          previous = time;
          if (time-start >= 2400) resolve(frames.sort((a,b)=>a-b)); else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
    }, up, down);
    await page.screenshot({path:`${output}/village-${width}x${height}.png`});
    const stats=await page.$eval(ready,node=>({ pixels:[node.width,node.height],
      dpr:window.devicePixelRatio,camera:node.dataset.cameraTransition ?? null }));
    const quantile=q=>intervals[Math.min(intervals.length-1,Math.floor(intervals.length*q))];
    const row={width,height,firstMs:Math.round(first),loopbackAllWireBytes:bytes,threeVillageUrlSubsetWireBytes:engine,
      stats,samples:intervals.length,p50Ms:quantile(.5),p95Ms:quantile(.95),maxMs:intervals.at(-1),over50:intervals.filter(v=>v>50).length,errors};
    results.push(row); console.log(JSON.stringify(row));
    await writeFile(`${output}/metrics.json`, JSON.stringify({browser:await browser.version(),backend:"Vite localhost, synthetic game state, uncached new context, SwiftShader",results},null,2));
    assert.deepEqual(errors,[]);
    await context.close();
  }
} finally { await browser.close(); }
