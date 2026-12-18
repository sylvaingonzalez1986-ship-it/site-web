/** Real dashboard and dialog; scoped read-only and writes simulated in the browser fixture. Run kq-living-beds.test.ts for the real SQL. */
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createServer} from "vite";
import puppeteer from "puppeteer-core";
import {Launcher} from "chrome-launcher";

const externalHtml=process.env.KQ_TRAINING_HTML;
const root=process.cwd(), output=resolve(root,externalHtml?"output/bed-training/offline-evidence":"output/bed-training"),port=Number(process.env.KQ_TEST_BED_PORT)||3678;
await mkdir(output,{recursive:true});
const server=await createServer({root,cacheDir:resolve(output,"cache"),configFile:false,define:{"process.env.NODE_ENV":JSON.stringify("development")},optimizeDeps:{exclude:["next/image"]},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{fs:{allow:[root,resolve(root,"node_modules")]},host:"127.0.0.1",port,strictPort:true,hmr:false,watch:null},plugins:[{
 enforce:"pre",name:"bed-training",configureServer(s){s.middlewares.use((req,res,next)=>{if(!req.url.match(/^\/(\?|$)/))return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;background:#143731;color:#fdf1d5;font:16px system-ui}</style><div id="root"></div><script type="module" src="/scripts/fixtures/kq-bed-training.jsx"></script>');});},
 resolveId(id){if(id==="next/image")return "\0kq-test-next-image";},
 load(id){if(id==="\0kq-test-next-image")return 'import {createElement} from "react"; export default p=>createElement("img",p);';}
}]});
const address=externalHtml?pathToFileURL(resolve(root,externalHtml)).href:`http://127.0.0.1:${port}/`;
let browser;
try{
 if(!externalHtml)await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
 const report=[];
 for(const [width,height] of [[320,640],[390,844],[844,390]]){
  const page=await browser.newPage(),errors=[],writes=[],remote=[];
  if(externalHtml){
    await page.setRequestInterception(true);
    page.on("request",r=>/^https?:/.test(r.url())?r.abort():r.continue());
  }
  page.on("pageerror",err=>errors.push(err.message));
  page.on("request",r=>{if(r.method()!=="GET")writes.push(r.method());if(externalHtml&&/^https?:/.test(r.url()))remote.push(r.url());});
  await page.setViewport({width,height,hasTouch:true,isMobile:true});
  await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
  await page.goto(address,{waitUntil:"domcontentloaded"});
  if(externalHtml)assert.equal(await page.evaluate(()=>document.characterSet),"UTF-8");
  const wait=s=>page.waitForSelector(s,{visible:true,timeout:12000});
  const press=async s=>{const el=await wait(s);await el.tap();};
  await press("[data-bed-ecosystem-open]");
  await press("[data-bed-training-open]");
  await wait("[data-bed-training]");
  const view=async()=>createHash("sha256").update(await page.$eval("dialog[open] canvas[role=img]",e=>e.toDataURL())).digest("hex");
  const proof=async name=>await page.screenshot({path:resolve(output,`${width}-${name}.png`)});
  const panel="[data-bed-training]";
  const selection=panel+" select";
  const choose=async()=>{const v=await page.$$eval(selection+" option",es=>es[1]?.value);assert(v);await page.select(selection,v);return v;};
  await page.waitForFunction(()=>document.querySelector('[data-bed-ecosystem] canvas').dataset.trialArt==="ready");
  await proof("avant");
  const original=await view();
  const touch=async id=>{
   const at=await page.evaluate(value=>window.kqTrainingWitness.point(value),id);
   assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.tagName,at),"CANVAS");
   await page.touchscreen.tap(at.x,at.y);
   await page.waitForFunction(value=>document.querySelector("[data-bed-training] select")?.value===value,{},id);
  };
  await touch("outer");
  assert.match(await page.$eval(panel+' [role="status"]',n=>n.textContent),/lumière inchangée/);
  assert.equal(await page.$eval(panel,n=>n.dataset.bedTrainingLeaves),"0");
  await press("[data-bed-training-apply]");
  await wait('[data-bed-training-leaves="1"][data-bed-light="ombre"]');
  assert.equal(await page.$("[data-bed-training-next]"),null);
  await proof("temoin");
  await touch("cover");
  assert.match(await page.$eval(panel+' [role="status"]',n=>n.textContent),/1 départ éclairé/);
  await proof("apercu");
  await press("[data-bed-training-apply]");
  await wait('[data-bed-training-leaves="2"][data-bed-light="ouvert"][data-bed-light-reports="0"]');
  await proof("feuille");
  const prunedLeaf=await view();assert.notEqual(prunedLeaf,original);
  await press("[data-bed-training-next]");await wait('[data-bed-light-reports="1"]');await proof("lumiere-1");
  const firstLight=await view();
  await press("[data-bed-training-next]");await wait('[data-bed-light-reports="2"]');await proof("lumiere-2");
  assert.notEqual(await view(),firstLight);
  await press('[data-bed-training-tool="tie"]');await press('[data-bed-training-stake-side="1"]');
  await choose();await press("[data-bed-training-apply]");
  await page.waitForFunction(()=>document.querySelector("[data-bed-training]")?.dataset.bedTrainingTie);
  await proof("tuteur");
  const attached=await view();assert.notEqual(attached,prunedLeaf);
  await press('[data-bed-training-tool="tip"]');
  const at=await page.evaluate(()=>window.kqTrainingWitness.apexPoint());
  const tag=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.tagName,at);
  assert.equal(tag,"CANVAS",`Pointe touchable, ${width} px`);
  await page.touchscreen.tap(at.x,at.y);
  await page.waitForFunction(()=>document.querySelector("[data-bed-training] select")?.value==="apex");
  await press("[data-bed-training-apply]");
  await wait('[data-bed-training-apex="1"]');
  await proof("pointe");
  const cut=await view();assert.notEqual(cut,attached);
  await press("[data-bed-training-next]");await wait('[data-bed-training-apex="2"]');
  await proof("reprise");const buds=await view();assert.notEqual(buds,cut);
  await press("[data-bed-training-next]");await wait('[data-bed-training-apex="3"]');
  await proof("deux-departs");assert.notEqual(await view(),buds);
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(remote,[]);
  report.push({width,height,touch:"two leaf targets and apex on actual 2D canvas",leaf:true,shadowControl:true,lightReadings:2,stake:true,regrowth:true,gameWrites:writes.length});
  console.log(report.at(-1));await page.close();
 }
 const p=await browser.newPage();
 await p.goto(address+"?control",{waitUntil:"domcontentloaded"});
 await (await p.waitForSelector("[data-bed-ecosystem-open]")).click();
 await p.waitForSelector("dialog[open] canvas[role=img]");
 assert.equal(await p.$("[data-bed-training-open]"),null);
 console.log("Normal game component has no trial controls.");
 await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
}finally{await browser?.close();await server.close();}
