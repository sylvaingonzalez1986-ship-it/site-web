/** Real dashboard and dialog; scoped read-only and writes simulated in the browser fixture. Run kq-living-beds.test.ts for the real SQL. */
import assert from "node:assert/strict";
import {mkdir, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer} from "vite";
import puppeteer from "puppeteer-core";
import {Launcher} from "chrome-launcher";

const root=process.cwd(), output=resolve(root,"output/bed-alert-actions"),port=3676;
await mkdir(output,{recursive:true});
const server=await createServer({root,cacheDir:resolve(output,"cache"),configFile:false,define:{"process.env.NODE_ENV":JSON.stringify("development")},optimizeDeps:{exclude:["next/image"]},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{fs:{allow:[root,resolve(root,"node_modules")]},host:"127.0.0.1",port,strictPort:true},plugins:[{
 enforce:"pre",name:"bed-alert-actions",configureServer(s){s.middlewares.use((req,res,next)=>{if(!req.url.match(/^\/(\?|$)/))return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;background:#143731;color:#fdf1d5;font:16px system-ui}</style><div id="root"></div><script type="module" src="/scripts/fixtures/kq-bed-alert-actions.jsx"></script>');});},
 resolveId(id){if(id==="next/image")return "\0kq-test-next-image";},
 load(id){if(id==="\0kq-test-next-image")return 'import {createElement} from "react"; export default p=>createElement("img",p);';}
}]});
let browser;
try{
 await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
 const report=[];
 for(const [w,h,touch] of [[667,375,true],[844,390,true],[390,844,true],[1440,900,false]]){
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.setViewport({width:w,height:h,isMobile:touch,hasTouch:touch});
  const wait=sel=>page.waitForSelector(sel,{visible:true,timeout:6500});
  const tap=async(sel)=>{const el=await wait(sel);await el.evaluate(e=>e.scrollIntoView({block:"nearest"}));if(touch)await el.tap();else{await el.focus();await page.keyboard.press("Enter");}};
  const text=sel=>page.$eval(sel,e=>e.innerText);
  const post=()=>page.evaluate(()=>window.kqBedBench.posts);
  const film=()=>page.evaluate(()=>{
    const box=document.querySelector('[data-bed-aquarium] svg').getBoundingClientRect();
    const view=document.querySelector('[data-app-dialog-body]').getBoundingClientRect();
    return {visible:Math.min(box.bottom,view.bottom)-Math.max(box.top,view.top),full:box.height,overflow:document.documentElement.scrollWidth>innerWidth};
  });
  const button=(label)=>"::-p-xpath(//dialog[@open]//button[normalize-space(.)='"+label+"'])";
  const close=()=>tap('dialog[open] [aria-label="Fermer"]');
  const capture=name=>page.screenshot({path:resolve(output,`${w}-${name}.png`)});
  await page.goto(`http://127.0.0.1:${port}/?bac=est`);
  await page.evaluate(()=>localStorage.removeItem("kq-bed-alerts-fixture-v2"));await page.reload();
  await wait("[data-bed-dashboard]");await wait("[data-bed-aquarium]");
  const firstView=await film();
  assert(firstView.visible>95&&firstView.visible>=firstView.full-1&&!firstView.overflow, JSON.stringify(firstView));
  assert.match(await text("[data-bed-dashboard]"),/surpopulation/);await capture("excedent");
  await tap('[data-bed-panel="reserve"]');await wait(button("Préparer le semis"));
  await tap('[data-bed-panel="reserve"]');
  await tap("[data-bed-relocate]");
  assert.match(await text('[aria-label="Confirmation du bac"]'),/Bac Est.*30 min.*0 €/s);
  await tap('[aria-label="Confirmation du bac"] button:last-child');
  assert.equal((await post()).length,0);
  await page.evaluate(()=>{window.kqBedBench.refuse=true;});
  await tap("[data-bed-relocate]");await tap('[aria-label="Confirmation du bac"] [data-primary]');
  await wait('[aria-label="Confirmation du bac"] [role="alert"]');
  assert.match(await text("[data-bed-dashboard]"),/surpopulation/);
  assert.doesNotMatch(await text("[data-living-bed]"),/Retrait confirmé/);
  await tap('[aria-label="Confirmation du bac"] button:last-child');
  await page.evaluate(()=>{window.kqBedBench.refuse=false;});
  await tap("[data-bed-relocate]");await tap('[aria-label="Confirmation du bac"] [data-primary]');
  await page.waitForFunction(()=>document.querySelector('[data-living-bed]')?.innerText.includes("Retrait confirmé"));
  assert.equal(await page.$("[data-bed-relocate]"),null);
  assert.equal((await post()).length,2);
  assert((await post()).every(cmd=>cmd.action==="bed-relocate-fauna"&&cmd.zoneId==="est"&&cmd.expectedRevision===1));
  assert.equal((await post())[0].requestKey,(await post())[1].requestKey);
  await wait("[data-live-worms]");
  await close();await tap('[data-fixture-bed="ouest"]');
  await wait('[data-living-bed="ouest"][data-living-bed] [data-bed-dashboard]');await wait("[data-bed-open-water]");
  assert.match(await text("[data-bed-dashboard]"),/Sol trop sec/);
  assert.equal(await page.$("[data-bed-relocate]"),null);
  assert.equal(await page.$("[data-live-worms]"),null);
  assert(await page.$("[data-live-springtails]"));
  await capture("sec");
  await tap("[data-bed-open-water]");await wait('[data-fixture-water="ouest"]');
  assert.equal((await post()).length,2);
  await close();await wait('[data-living-bed="ouest"] [data-bed-dashboard]');
  await page.reload();await wait('[data-living-bed="ouest"] [data-bed-dashboard]');
  assert.match(await text("[data-bed-dashboard]"),/Sol trop sec/);
  await close();await tap('[data-fixture-bed="attente"]');await wait('[data-living-bed="attente"] [data-bed-dashboard]');
  assert.match(await text("[data-bed-dashboard]"),/Réserve épuisée.*0\/4.*Apport en cours/s);
  await tap('[data-bed-panel="reserve"]');
  assert.match(await text('[aria-label="Réserves du bac"]'),/11:30/);
  assert.equal(await page.$(button("Préparer le semis")),null);
  await close();await tap('[data-fixture-bed="est"]');await wait('[data-living-bed="est"] [data-bed-dashboard]');
  assert.equal(await page.$("[data-bed-relocate]"),null);await wait("[data-live-worms]");
  assert.equal((await post()).length,0);
  assert.deepEqual(errors,[]);
  report.push({w,h,touch,firstView,sameBed:true,noMutationOnCancelOrWater:true,refusalPreservedAlert:true,sameRequestKey:true,adjacentBedUnchanged:true,pendingReserveDoesNotPermitSowing:true});
  await page.close();
 }
 await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
