/** Vérifie le vrai shell de l'essai, jamais un compte de production. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import puppeteer from "puppeteer-core";

const origin = process.env.KQ_TARGET ?? "http://127.0.0.1:3797";
const out = "output/estran-review/finance";
await mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/chromium", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const layout = [[667,375],[844,390],[320,760],[390,844],[1024,768],[1440,900]];
try {
  for (const [width, height] of layout) {
    const page = await browser.newPage(), requests = [], errors = [];
    await page.setViewport({ width, height, isMobile:width<1024, hasTouch:width<1024, deviceScaleFactor:1 });
    page.on("pageerror", e => errors.push(e.message));
    await page.setRequestInterception(true);
    page.on("request", r => {
      const url = new URL(r.url());
      if (url.protocol === "data:" || url.protocol === "blob:") return void r.continue();
      if (url.origin !== origin || /\/placard\/ui\/(?:control-|panel-)/.test(url.pathname)) { requests.push(url.pathname); return void r.abort(); }
      void r.continue();
    });
    const go = query => page.goto(origin+"/arene/placard/?compact&"+query,{waitUntil:"domcontentloaded"});
    async function check(selector,{disabled=false, primary=false}={}) {
      const el = await page.waitForSelector(selector,{visible:true,timeout:12000});
      const values = await el.evaluate(n => {
        n.scrollIntoView({block:"center",behavior:"instant"});
        const s=getComputedStyle(n);
        return {legacy:s.borderImageSource.includes(".webp"),source:s.borderImageSource, height:n.getBoundingClientRect().height, disabled:"disabled" in n && n.disabled, bg:s.backgroundColor, width:document.documentElement.scrollWidth, viewport:innerWidth};
      });
      assert.equal(values.legacy,false, selector);
      assert.equal(values.source,"none", selector);
      assert.equal(values.disabled,disabled,selector);
      assert.ok(values.height>=44,selector);
      assert.ok(values.width<=values.viewport+1,selector);
      assert.notEqual(values.bg,"rgba(0, 0, 0, 0)",selector);
      if(primary) assert.equal(values.bg,"rgb(237, 182, 65)",selector);
      if(disabled) assert.equal(values.bg,"rgb(223, 217, 199)",selector);
      return el;
    }
    const tap = async el => width<1024 ? el.tap() : el.press("Enter");
    await go("view=treasury&section=loans");
    await check('[data-kq-section-header] > a[href]');
    const review=await check('[data-bank-review]',{primary:true});
    await page.screenshot({path:out+"/banque-"+width+".png"});
    await tap(review);
    const cancel=await check('dialog[open] [data-bank-cancel]');
    await check('dialog[open] [data-bank-confirm]');
    await tap(cancel);
    await page.waitForSelector('dialog[open] [data-bank-confirm]',{hidden:true});
    await go("view=staff&section=accounting");
    await tap(await page.waitForSelector('[data-guide-invoices-tab]',{visible:true}));
    await page.waitForFunction(()=>document.querySelector('[data-guide-finances-ready="true"]'));
    const pay=await check("[data-pay-all-invoices]",{primary:true});
    await page.screenshot({path:out+"/factures-"+width+".png"});
    await tap(pay);
    await page.waitForSelector('dialog[open][data-management-confirmation]',{visible:true});
    await page.keyboard.press("Escape");
    await page.waitForSelector('dialog[open][data-management-confirmation]',{hidden:true});
    await go("view=staff&section=accounting&factures-indisponibles");
    await tap(await page.waitForSelector('[data-guide-invoices-tab]',{visible:true}));
    await check("[data-pay-all-invoices]",{disabled:true});
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({width,height,loan:"contrat ouvert et annulé",invoices:"solde chargé, annulation et cas indisponible",blocked:requests}));
    await page.close();
  }
} finally { await browser.close(); }
