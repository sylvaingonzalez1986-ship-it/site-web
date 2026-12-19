/** Real dashboard and dialog; scoped read-only and writes simulated in the browser fixture. Run kq-living-beds.test.ts for the real SQL. */
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer} from "vite";
import puppeteer from "puppeteer-core";
import {Launcher} from "chrome-launcher";

const root=process.cwd(), output=resolve(root,"output/bed-topdress"),port=Number(process.env.KQ_TEST_BED_PORT)||3698;
await mkdir(output,{recursive:true});
const server=await createServer({root,cacheDir:resolve(output,"cache"),configFile:false,define:{"process.env.NODE_ENV":JSON.stringify("development")},optimizeDeps:{exclude:["next/image"]},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{fs:{allow:[root,resolve(root,"node_modules")]},host:"127.0.0.1",port,strictPort:true},plugins:[{
 enforce:"pre",name:"bed-active-worms",configureServer(s){s.middlewares.use((req,res,next)=>{if(!req.url.match(/^\/(\?|$)/))return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;background:#143731;color:#fdf1d5;font:16px system-ui}</style><div id="root"></div><script type="module" src="/scripts/fixtures/kq-bed-topdress.jsx"></script>');});},
 resolveId(id){if(id==="next/image")return "\0kq-test-next-image";},
 load(id){if(id==="\0kq-test-next-image")return 'import {createElement} from "react"; export default p=>createElement("img",p);';}
}]});
let browser;
try{
 await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
 const report=[];
 for(const [width,height] of [[320,502],[390,664],[402,690],[844,320],[1440,900]]){
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  await page.setViewport({width,height,hasTouch:true,isMobile:true});
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.evaluate(()=>localStorage.removeItem("topdress-ui-v1"));await page.reload();
  const wait=s=>page.waitForSelector(s,{visible:true,timeout:8500});
  const press=async s=>{const el=await wait(s);await el.evaluate(e=>e.scrollIntoView({block:"center"}));await el.tap();};
  const text=s=>page.$eval(s,e=>e.textContent);
  const open=async()=>{await press("[data-bed-ecosystem-open]");await press("[data-cutaway-dashboard] [data-bed-panel=reserve]");};
  await open();
  const surface='[data-nutrition-open="surface"]';
  const panel='[data-cutaway-panel="reserve"]';
  await wait(surface);
  await page.waitForFunction(()=>[...document.querySelectorAll("[data-nutrition-grid] img")].every(i=>i.complete && i.naturalWidth>0));
  assert.doesNotMatch(await text(panel),/terralba/i);
  assert.equal(await page.$eval("[data-cutaway-dashboard]",el=>el.getBoundingClientRect().bottom<=innerHeight+1),true,"Cadrans visibles");
  assert.equal(await page.$(panel+' details, '+panel+' [data-warehouse-supply]'),null);
  assert.equal(await page.$$eval(panel+' [data-nutrition-grid] button',buttons=>buttons.length),6);
  assert.equal(await page.$eval(panel,root=>{
   const box=root.getBoundingClientRect();
   return root.scrollWidth<=root.clientWidth+1&&[...root.querySelectorAll("button")].every(button=>{
    const r=button.getBoundingClientRect();
    return r.width>=44&&r.height>=44&&r.bottom<=box.bottom+1&&r.top>=box.top-1&&
     button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   });
  }),true,"Toutes les actions doivent être accessibles sans défiler");
  await page.screenshot({path:resolve(output,`${width}-nutrition.png`)});
  for(const entry of ["report","compost","myco"]){
   const trigger='[data-nutrition-open="'+entry+'"]';
   await press(trigger);
   await wait('[data-nutrition-page="'+entry+'"]');
   assert.doesNotMatch(await text(panel),/terralba/i);
   if(entry==="report"){
    for(const tab of ["roots","stocks"]){
     await press('[data-nutrition-tab="'+tab+'"]');
     await wait('[data-nutrition-page="'+tab+'"]');
     assert.doesNotMatch(await text(panel),/terralba/i);
    }
    await page.keyboard.press("Escape");
   }else{
    await wait(panel+' [data-bed-purchase]');
    assert.equal(await page.$$eval(panel+' [data-warehouse-buy-pack]',els=>els.length),1);
    await press('[data-nutrition-back]');
   }
   await wait(trigger);
   assert.equal(await page.$eval(trigger,e=>document.activeElement===e),true,"Retour sur la case d’origine");
   assert.equal(await page.evaluate(()=>window.kqTopdress.writes.length),0);
  }
  await press('[data-nutrient-select="p"]');
  await press(surface);
  await wait('[data-bed-topdress-choice="kitchen-compost"][aria-pressed=true]');
  await press('[data-nutrition-back]');
  await press('[data-nutrient-select="k"]');
  await press(surface);
  await wait('[data-bed-topdress-choice="terralba-comfrey"][aria-pressed=true]');
  assert.match(await text('[data-bed-topdress]'),/Consoude.*K 8/s);
  await press('[data-bed-topdress-recommended]');
  await wait('[data-bed-confirmation]');
  assert.equal(await page.$$eval('[data-bed-confirmation]',els=>els.length),1);
  await press('[data-bed-confirmation] button:last-child');
  assert.equal(await page.evaluate(()=>window.kqTopdress.writes.length),0);
  await page.screenshot({path:resolve(output,`${width}-choix.png`)});
  await press('[data-bed-topdress-recommended]');
  await wait('[data-bed-confirmation]');
  assert.equal(await page.evaluate(()=>window.kqTopdress.writes.length),0);
  await press('[data-bed-confirmation] [data-primary]');
  await wait('[data-bed-topdress-progress]');
  assert.match(await text('[data-bed-topdress-progress]'),/Consoude.*0 %/s);
  assert.match(await text('[data-bed-topdress]'),/Paillage conservé/);
  const [command]=await page.evaluate(()=>window.kqTopdress.writes);
  assert.deepEqual({...command,requestKey:undefined},{action:"bed-topdress",zoneId:"north",expectedRevision:3,material:"terralba-comfrey",origin:"stock",expectedCents:0,expectedMinutes:30,requestKey:undefined});
  assert.equal(await page.evaluate(()=>window.kqTopdress.writes.length),1);
  assert.equal(await page.$eval('[data-bed-cover]',e=>e.getAttribute("data-bed-cover")),"straw");
  assert.equal(await page.$eval('dialog[data-bed-ecosystem] canvas',e=>e.getAttribute("data-bed-extra-deposit")),"terralba-comfrey");
  await page.reload();await open();await press(surface);await wait('[data-bed-topdress-progress]');
  assert.equal(await page.$('[data-bed-topdress-action]'),null);
  assert.equal(await page.evaluate(()=>window.kqTopdress.writes.length),0);
  await page.screenshot({path:resolve(output,`${width}-apport-et-paillage.png`)});
  assert.deepEqual(errors,[]);
  report.push({width,height,cover:"straw",material:command.material,writes:1,persisted:true});
  await page.close();
 }
 await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
 console.log(report);
}finally{await browser?.close();await server.close();}
