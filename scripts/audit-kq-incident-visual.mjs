// Real warehouse and zone care. All run responses and receipts stay in browser memory.
// For comparison, pass --before with KQ_INCIDENT_BASE_REF set to the revision
// preceding the redesign. Only the examination panel, guide and CSS are swapped.
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { resolve } from "node:path";

const out = resolve("output/kq-incident-visual");
await mkdir(out, {recursive:true});
const before = process.argv.includes("--before");
if (before) {
  const base = process.env.KQ_INCIDENT_BASE_REF ?? "d8aa8e747c3901823cf658bcc90fe674a62a3867";
  const dir = resolve(out, "baseline-source");
  await mkdir(dir,{recursive:true});
  for (const name of ["KqLivingIncidentPanel.tsx","KqCultureCare.module.css","KqCareFieldGuide.tsx"]) {
    await writeFile(resolve(dir,name),execFileSync("git",["show",base+":src/components/placard/"+name]));
  }
}
const fixture = await readFile("scripts/fixtures/kq-incident-visual.jsx", "utf8");
// Reuse the warehouse audit's Vite/Next shims and plan without running its test cases.
const source = (await readFile("scripts/audit-placard-warehouse-v4.mjs","utf8"))
  .split("if(process.argv.includes('--preview'))")[0]
  .replace("?? 3248", "?? 3429")
  .replace("output/warehouse-v4", "output/kq-incident-visual")
  .replace("export default function Link", "export const useLinkStatus=()=>({pending:false}); export default function Link")
  .replace("    window.__closeCount=0;", () => fixture + "\n    window.__closeCount=0;")
  .replace("embedded={!query.has('modal')}", "workspaceNavigation renderZoneCulture={()=> <section>ACDC</section>} embedded")
  .replace(".render(<Fixture/>);", '.render(<div data-kq-skin="estran"><Fixture/></div>);')
  .replace("async load(id){", "async load(id){" + (before ? `
    if (id.endsWith('/KqCareFieldGuide.tsx') || id.endsWith('/KqLivingIncidentPanel.tsx') || id.endsWith('/KqCultureCare.module.css'))
      return readFile(resolve(output, 'baseline-source', id.split('/').pop()), 'utf8');
  ` : ""));
assert(source.includes("window.releaseInspection") && source.includes("workspaceNavigation"));
const harness = resolve(`scripts/.kq-incident-${process.pid}.mjs`);
let browser, server;
try {
  await writeFile(harness, source + "\nexport {server,origin,puppeteer,Launcher};\n");
  const runtime = await import(harness);
  server = runtime.server;
  browser = await runtime.puppeteer.launch({executablePath:process.env.CHROME_PATH || runtime.Launcher.getInstallations()[0], headless:true, args:["--no-sandbox","--disable-gpu"]});
  console.log(await browser.version());
  const focused = process.argv.includes("--actions");
  for (const [width,height] of focused ? [[390,740]] : [[390,844],[320,740],[844,390],[1280,900],[390,740]]) {
    const page = await browser.newPage();
    page.setDefaultTimeout(7500);
    page.setDefaultNavigationTimeout(90000);
    page.on("pageerror", e => console.error(e.message));
    await page.setRequestInterception(true);
    page.on("request", r => r.url().startsWith(runtime.origin + "/") && !r.url().includes("/api/") || /^(blob|data):/.test(r.url()) ? r.continue() : r.abort());
    const touch = width < 1000;
    await page.setViewport({width,height,hasTouch:touch,isMobile:touch});
    async function tap(selector) {
      const node = await page.waitForSelector(selector,{visible:true});
      await node.scrollIntoView();
      if (touch) await node.tap(); else await node.click();
    }
    const panel = "[data-living-incidents]";
    async function open(scenario) {
      await page.goto(runtime.origin + "/?compact&cultures&scenario=" + scenario, {waitUntil:"domcontentloaded"});
      await tap("[data-plan-access-list] > summary");
      await tap('[data-grow-pick="starter"]');
      await tap('dialog[open] [data-zone-section="care"]');
      await tap('dialog[open] [data-zone-health-toggle]');
      await page.waitForSelector(panel, {visible:true});
      await page.evaluate(async () => {await document.fonts.ready; await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
    }
    try {
      await open("stable");
      await page.$eval(panel, el => el.scrollIntoView({block:"start",behavior:"instant"}));
      await page.screenshot({path:resolve(out,`${before?"avant":"apres"}-${width}${height===740 && width===390?"-740":""}.png`)});
      console.log(width, "capture");
      if (before) continue;
      const read = sel => page.$eval(sel,e=>e.innerText);
      const screen = await read(panel);
      assert.match(screen, /stable/i);
      assert.match(screen, /Dégâts persistants/i);
      assert.match(screen, /Stress réversible\s*7 pts/);
      assert.match(screen, /−32 %/);
      const checkLabels = async () => {
        const labels = await page.$eval(panel, root => [root.innerText,...Array.from(root.querySelectorAll("[aria-label],[title],[alt]"))
          .filter(e=>e.getClientRects().length).map(e=>[e.ariaLabel,e.title,e.alt].join(" "))].join(" "));
        assert.doesNotMatch(labels,/magnésium|magnesium|epsom|terralba|CARE-|en forme/i);
      };
      await checkLabels();
      assert(await page.$("[data-incident-history]:not([open])"));
      assert(await page.$("[data-incident-observation-visual] [role=img] svg"));
      const layout = await page.$eval(panel,e=>{
        const body = e.closest("[data-app-dialog-body]");
        const visual = e.querySelector("[data-incident-observation-visual]");
        const buttons = [...visual.querySelectorAll("button")];
        return {overflow:[e,body,visual,...buttons].some(n=>n.scrollWidth>n.clientWidth+1),
          targets:buttons.map(b=>Math.round(b.getBoundingClientRect().height)), first:visual.getBoundingClientRect().top};
      });
      console.log(width,layout);
      assert(!layout.overflow && layout.targets.length===3 && Math.min(...layout.targets)>=40 && layout.first<height);
      const detail = "[data-incident-clue-detail]";
      await tap("[data-incident-clue]:nth-child(2)");
      assert.match(await read(detail),/nervures restent vertes/);
      await page.focus("[data-incident-clue]:nth-child(2)");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      assert.match(await read(detail),/contraste/);
      assert(await page.$('[data-incident-clue][aria-pressed=true]:focus-visible'));
      await checkLabels();
      assert.deepEqual(await page.evaluate(()=>window.actions),[]);
      if (width!==390 || height!==740) continue;
      await tap("[data-incident-history] > summary");
      assert.match(await read("[data-incident-history]"), /28 jours/);
      await tap("[data-incident-history] > summary");
      await tap("[data-care-field-guide] > summary");
      await tap("[data-care-field-guide-return]");
      await page.waitForSelector("[data-care-field-guide]:not([open])");
      const isolate = "[data-incident-other] button";
      await tap("[data-incident-other] > summary");
      await tap(isolate);
      const modal = "[data-care-confirmation][open]";
      await page.waitForSelector(modal);
      assert.match(await read(modal), /Culture 1, case 2, 1/);
      assert.match(await read(modal), /0 € · aucun produit/);
      await page.keyboard.press("Escape");
      await page.waitForSelector(isolate+":focus");
      assert.deepEqual(await page.evaluate(()=>window.actions),[]);
      await tap(panel+' [data-incident-category="input"]');
      const product = panel+' [data-incident-product="CARE-TERRALBA-FRASS-N"]';
      await tap(product);
      await page.waitForSelector("[data-incident-treatment-quote]:focus");
      const quote = await read(panel+" [data-incident-treatment]");
      assert.match(quote,/Culture 1, case 2, 1 · 1 m²/);
      assert.match(quote,/1 charge · 0 € à payer/);
      await tap(panel+' [data-incident-treatment] ::-p-xpath(.//button[normalize-space(.)="Annuler"])');
      await page.waitForSelector(product+":focus");
      assert.deepEqual(await page.evaluate(()=>window.actions),[]);
      console.log("Guide, quote and cancellation OK");
      await open("multi");
      const select = "[data-incident-focus] select";
      await page.select(select,"local-b");
      await page.waitForSelector('[data-observation-id="local-b"]');
      assert.match(await read(detail),/signe inédit/);
      assert.equal(await page.$("[data-incident-observation-visual] [role=img] svg"),null);
      await page.select(select,"local-a");
      await page.waitForSelector('[data-observation-id="local-a"]');
      await tap("[data-incident-inspect]");
      await page.waitForFunction(()=>window.releaseInspection!==undefined);
      await tap("[data-incident-inspect]");
      assert(await page.$(select+":disabled"));
      await page.evaluate(()=>window.releaseInspection());
      await page.waitForSelector("[data-incident-signs][open]");
      assert.match(await read("[data-incident-signs]"),/nervures restent vertes/);
      assert.deepEqual(await page.evaluate(()=>window.actions),[{id:"local-a",action:"inspect"}]);
      await page.select(select,"local-b");
      await tap("[data-incident-other] > summary");
      await tap(isolate);
      await page.waitForSelector(modal);
      assert.match(await read(modal), /Culture 1, case 1, 1/);
      await tap("[data-care-confirm-apply]");
      await page.waitForFunction(()=>document.querySelector("[data-living-incidents]")?.innerText.includes("isolée"));
      assert.deepEqual(await page.evaluate(()=>window.actions),[{id:"local-a",action:"inspect"},{id:"local-b",action:"isolate"}]);
      // The selected observation disappears during a second inspection.
      await tap("[data-incident-inspect]");
      await page.waitForFunction(()=>window.actions.length===3);
      await page.evaluate(()=>window.releaseInspection());
      await page.waitForSelector("[data-incident-focus] [role=status]");
      assert.match(await read(panel),/foyer précédent/);
      assert.equal(await page.$("[data-incident-inspect], [data-incident-other]"),null);
      assert.equal(await page.$eval(select,e=>e.value),"");
      console.log("Multiple targets, stale selection and delayed inspection OK");
      if (focused) continue;
      await open("pending");
      assert.match(await read("[data-incident-pending]"), /3 jours/);
      await open("controlled");
      assert.match(await read(panel), /maîtrisé|aucun signe actif/i);
      await open("readonly");
      assert.equal(await page.$(panel+" [data-incident-other], "+panel+" [data-incident-inspect], "+panel+" [data-incident-treatment]"), null);
      console.log("Pending, controlled, read only OK");
    } catch (error) {
      console.error(await page.evaluate(()=>document.body.innerText.slice(-1000)));
      throw error;
    } finally {await page.close();}
  }
} finally {
  await browser?.close();
  await server?.close();
  await rm(harness,{force:true});
}
