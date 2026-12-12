/** Real shell + local fixture only. Inspect the first viewport BEFORE any scroll or tap. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import puppeteer from "puppeteer-core";
const origin = "http://127.0.0.1:" + Number(process.env.KQ_WAREHOUSE_AUDIT_PORT || 3697);
const out = "output/kq-finance-landscape";
await mkdir(out, { recursive:true });
const browser = await puppeteer.launch({ executablePath:process.env.CHROME_PATH || "/usr/bin/chromium",
  args:["--no-sandbox","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const report = [];
try {
  for (const [width,height] of [[667,375],[844,390]]) {
    const page = await browser.newPage();
    await page.setViewport({width,height,hasTouch:true,isMobile:true,deviceScaleFactor:1});
    await page.setRequestInterception(true);
    page.on("request", r => {
      const url = new URL(r.url());
      if (["data:","blob:"].includes(url.protocol) || (url.origin===origin && !url.pathname.startsWith("/api/"))) return void r.continue();
      void r.abort();
    });
    for (const [screen,query,action,total,dialog] of [
      ["factures","view=staff&section=accounting","[data-pay-all-invoices]","[aria-label='Situation avant règlement'] strong","[data-management-cancel]"],
      ["banque","view=treasury&section=loans","[data-bank-review]","[aria-label='Projection du remboursement'] dl div:last-child dd","[data-bank-cancel]"]
    ]) {
      await page.goto(origin+"/arene/placard/?compact&"+query,{waitUntil:"domcontentloaded"});
      await page.waitForSelector(action,{visible:true,timeout:60000});
      await page.evaluate(()=>document.fonts.ready);
      await new Promise(resolve=>setTimeout(resolve,350));
      const proof = await page.evaluate((action,total)=>{
        function read(selector) {
          const el=document.querySelector(selector);
          const {x,y,width,height}=el.getBoundingClientRect();
          return {text:el.innerText,top:y,bottom:y+height,hit:el.contains(document.elementFromPoint(x+width/2,y+height/2)),x:x+width/2,y:y+height/2};
        }
        return {action:read(action),total:read(total),overflow:document.documentElement.scrollWidth>innerWidth+1};
      },action,total);
      console.log(width,screen,JSON.stringify(proof));
      await page.screenshot({path:out+"/"+screen+"-"+width+".png"});
      assert.equal(proof.overflow,false);
      for(const field of [proof.action,proof.total]) assert.ok(field.top>=0 && field.bottom<=height && field.hit);
      await page.touchscreen.tap(proof.action.x,proof.action.y);
      await page.waitForSelector("dialog[open] "+dialog,{visible:true});
      await page.keyboard.press("Escape");
      await page.waitForSelector("dialog[open] "+dialog,{hidden:true});
      report.push({width,height,screen,...proof});
    }
    await page.close();
  }
  await writeFile(out+"/results.json",JSON.stringify(report,null,2));
} finally { await browser.close(); }
