/** Navigation regression on the isolated playable preview. No account data. */
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
const origin = process.env.KQ_TARGET ?? "http://127.0.0.1:3797";
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/chromium", args: ["--no-sandbox", "--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
try {
  for (const [width,height] of [[667,375],[844,390],[390,844],[1440,900]]) {
    const page=await browser.newPage(), errors=[];
    const touch=width<1024;
    page.on("pageerror", e=>errors.push(e.message));
    await page.setViewport({width,height,hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
    await page.goto(origin+"/arene/placard/?compact&cultures&twoStocks&view=workshop&section=drying",{waitUntil:"domcontentloaded"});
    async function activate(selector) {
      const node=await page.waitForSelector(selector,{visible:true,timeout:20000});
      await node.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
      if(touch)await node.tap();else await node.press("Enter");
    }
    const assertRoom = async (room, plan) => {
      await page.waitForSelector(`[data-farm-room="${room}"][aria-current="page"]`,{visible:true,timeout:20000});
      if(plan)await page.waitForSelector(plan,{visible:true,timeout:16000});
      assert.equal(await page.$('[data-warehouse-context-navigation] details'),null);
      assert.equal(await page.$('[data-workspace-scene]'),null);
      assert.equal(await page.evaluate(()=>[...document.querySelectorAll("button,a,summary")].some(n=>/pièce en 3d/i.test(n.textContent))),false);
    };
    await assertRoom("drying","[data-dryer-air-plan]");
    await activate('[data-farm-room="storage"][href]');
    await assertRoom("storage","[data-storage-plan]");
    await activate('[data-farm-room="warehouse"][href]');
    await assertRoom("warehouse","[data-warehouse-v4]");
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({width,height,rooms:["Séchoir","Stockage","Entrepôt"],shortcutAbsent:true,plansPresent:true}));
    await page.close();
  }
} finally { await browser.close(); }
