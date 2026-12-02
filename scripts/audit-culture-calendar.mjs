import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Use the warehouse audit's local assets, fonts, browser and Vite aliases.
const before = process.argv.includes("--before");
const folder = resolve("output/calendrier-culture", before ? "fiches-avant" : "fiches-apres");
await mkdir(folder, { recursive: true });
let fixture = (await readFile("scripts/audit-placard-warehouse-v4.mjs", "utf8")).split("if(process.argv.includes('--preview'))")[0];
const entry = `
import React from "react"; import { createRoot } from "react-dom/client";
import { KqBuddieCarousel } from "/src/components/placard/KqBuddieCarousel";
import { KqFarmAgenda } from "/src/components/placard/KqFarmAgenda";
import { KqCultureTimeline } from "/src/components/placard/KqCultureTimeline";
import { KQ_BUDDIES } from "/src/lib/kanab-quest-game";
import { createKqCultureCycle } from "/src/lib/kanab-quest-culture-cycle";
import { getKqBuddieCultivationProfile } from "/src/lib/kanab-quest-buddie-cultivation";
import retro from "/src/components/contest/ArenaRetro.module.css";
import layout from "/src/components/placard/KqCultureBuddies.module.css";
import board from "/src/components/placard/KqWarehousePilotage.module.css";
const buddie = KQ_BUDDIES[0], origin = "2026-12-01T10:00:00Z";
const cycle = createKqCultureCycle({ profile: getKqBuddieCultivationProfile(buddie.code,2), businessStartedAt: origin, plantedAt: Date.parse(origin) });
const now = Date.parse(cycle.events[0].opensAt);
cycle.events[0].status = "available";
function Fixture() {
  const [selected, select] = React.useState(buddie.code);
  return <main className={retro.surface + " " + board.board}><KqFarmAgenda origin={origin} now={now} runs={[{buddieCode:buddie.code,cultureCycle:cycle}]} labelZone={()=>"Zone 1"} />
    <div className={layout.picker}><KqBuddieCarousel buddies={KQ_BUDDIES} title="Un Buddie pour la zone 1" artwork={{}} selectedCode={selected} onSelect={select} cultivationContext={{plantedOn:"2024-01-01",zoneLabel:"Zone 1",areaM2:4,estimatedHarvestGrams:650,controlledLighting:true}} /></div>
    <KqCultureTimeline cycle={cycle} serverNowMs={now} businessStartedAt={origin} /></main>;
}
createRoot(document.getElementById("root")).render(<Fixture/>);`;
fixture = fixture.replace("const server = await createServer", `modules['warehouse-v4-entry']=${JSON.stringify(entry)};\nconst server = await createServer`)
  .replace("'output/warehouse-v4'", JSON.stringify(relative(process.cwd(), folder).replaceAll("\\","/")))
  .replace("?? 3248", "?? 3649");
if (before) {
  const originals = {};
  for (const name of ["KqBuddieCarousel.tsx","KqBuddieVarietyPopover.tsx","KqBuddieVarietyPopover.module.css","KqBuddieCarousel.module.css"]) {
    const path = "src/components/placard/" + name;
    originals[resolve(path).replaceAll("\\","/")] = execFileSync("git", ["show","HEAD:" + path], { encoding:"utf8" });
  }
  fixture = fixture.replace("async load(id){", "async load(id){const original=" + JSON.stringify(originals) + "[id.split('?')[0]];if(original)return original;");
}
fixture += `
let browser;
try {
  browser=await puppeteer.launch({executablePath:Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
  const page=await browser.newPage(), errors=[];
  page.setDefaultTimeout(90000);
  page.setDefaultTimeout(90000);
  page.on("pageerror",error=>errors.push(error.message));
  for (const width of [320,1440]) {
    await page.setViewport({width,height:width===320?800:1000,hasTouch:width===320});
    await page.goto(origin,{waitUntil:"domcontentloaded"});
    const choice="[data-buddie-variety-card]";
    await page.waitForSelector(choice,{visible:true});
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:resolve(output,"selection-"+width+".png")});
    await page.click(choice);
    const modal="[data-buddie-variety-popover]";
    await page.waitForSelector(modal,{visible:true});
    await page.screenshot({path:resolve(output,"fiche-"+width+".png")});
    await page.keyboard.press("Escape");
    assert.ok(await page.$eval(choice,n=>n===document.activeElement));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    if (${!before}) {
      assert.equal(await page.$$eval("[data-buddie-cultivation-profile]",n=>n.length),52);
      await page.click('button[aria-haspopup="dialog"]');
      await page.waitForSelector("dialog[open]");
      await page.select('select[aria-label="Mois de l’exploitation"]',"1");
      assert.equal(await page.$$eval('button[aria-label^="29 février"]',n=>n.length),1);
      await page.screenshot({path:resolve(output,"calendrier-"+width+".png")});
      await page.keyboard.press("Escape");
      const timeline=await page.$("[data-culture-timeline]");
      await timeline.screenshot({path:resolve(output,"frise-"+width+".png")});
    }
  }
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,"rapport.json"),JSON.stringify({widths:[320,1440],reference:${before},errors,passed:true},null,2));
} finally { await browser?.close(); await server.close(); }
`;
const script = resolve(folder, "fixture.mjs");
await writeFile(script, fixture);
await import(pathToFileURL(script).href);
