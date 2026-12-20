/** Real dashboard and dialog; scoped read-only and writes simulated in the browser fixture. Run kq-living-beds.test.ts for the real SQL. */
import assert from "node:assert/strict";
import {selectKqBedCarouselCommand} from "./fixtures/kq-bed-carousel-navigation.mjs";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer} from "vite";
import puppeteer from "puppeteer-core";
import {Launcher} from "chrome-launcher";

const root=process.cwd(), output=resolve(root,"output/bed-nutrient-route"),port=Number(process.env.KQ_TEST_BED_PORT)||3694;
await mkdir(output,{recursive:true});
const witness=JSON.parse(await readFile(process.env.KQ_CONTINUOUS_BED_WITNESS||"../proofs/Releves-Azote-Commun.json","utf8"));
const server=await createServer({root,cacheDir:resolve(output,"cache"),configFile:false,define:{"process.env.NODE_ENV":JSON.stringify("development")},optimizeDeps:{exclude:["next/image"]},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{fs:{allow:[root,resolve(root,"node_modules")]},host:"127.0.0.1",port,strictPort:true},plugins:[{
 enforce:"pre",name:"bed-active-worms",configureServer(s){s.middlewares.use((req,res,next)=>{if(!req.url.match(/^\/(\?|$)/))return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;background:#143731;color:#fdf1d5;font:16px system-ui}</style><div id="root"></div><script>window.kqNutrientWitness='+JSON.stringify(witness)+'</script><script type="module" src="/scripts/fixtures/kq-bed-nutrient-route.jsx"></script>');});},
 resolveId(id){if(id==="next/image")return "\0kq-test-next-image";},
 load(id){if(id==="\0kq-test-next-image")return 'import {createElement} from "react"; export default p=>createElement("img",p);';}
}]});
let browser;
try{
 await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
 const report=[];
 if(process.env.KQ_TEST_FAUNA_ONLY!=="1"&&process.env.KQ_TEST_CONNECTED_ONLY!=="1")for(const [width,height,reduced] of [[320,640,false],[390,844,false],[844,390,true]]){
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  if(reduced)await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
  await page.setViewport({width,height,hasTouch:true,isMobile:true});
  await page.goto(`http://127.0.0.1:${port}/`);
  const wait=s=>page.waitForSelector(s,{visible:true,timeout:8500});
  const press=async s=>{const el=await wait(s);if(reduced){await el.focus();await page.keyboard.press("Enter");}else await el.tap();};
  await press("[data-bed-ecosystem-open]");
  await selectKqBedCarouselCommand(page,"journal",press);
  await press("[data-bed-open-readings]");
  await wait("[data-bed-timeline]");
  assert.equal(await page.$("[data-bed-nutrient-open]"),null);
  await page.evaluate(()=>window.kqNutrients.refresh());
  await press("[data-bed-nutrient-open]");
  await wait('[data-bed-nutrient-route="release"]');
  assert.match(await page.$eval("[data-bed-nutrient-summary]",e=>e.textContent),/\+2 N · \+1 P · \+2 K/);
  const markers=()=>page.$eval('dialog[data-bed-ecosystem] canvas',c=>{
   const a=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
   let pixels=0,rowSum=0;for(let i=0;i<a.length;i+=4)if(a[i]===181&&a[i+1]===238&&a[i+2]===133){pixels++;rowSum+=Math.floor(i/4/c.width);}
   return {pixels,y:pixels?rowSum/pixels:null};
  });
  await new Promise(r=>setTimeout(r,300));
  const start=await markers();
  if(!reduced)await new Promise(r=>setTimeout(r,2250));
  const end=await markers();
  assert.ok(end.pixels>8,"markers should actually be painted in the cutaway");
  if(!reduced)assert.ok(start.y===null||end.y-start.y>4,"release markers should descend into the soil");
  await page.screenshot({path:resolve(output,`${width}-liberes.png`)});
  await press('[data-bed-nutrient-route] button[aria-pressed="false"]');
  await wait('[data-bed-nutrient-route="absorb"]');
  assert.match(await page.$eval("[data-bed-nutrient-summary]",e=>e.textContent),/5 N du sol vers les racines/);
  if(!reduced)await new Promise(r=>setTimeout(r,2550));
  assert.ok((await markers()).pixels>8,"uptake should reach drawn roots even without mycorrhiza");
  await page.screenshot({path:resolve(output,`${width}-preleves.png`)});
  await press('[data-bed-nutrient-route] button[aria-label="Retour au journal"]');
  await wait("[data-bed-open-readings]");
  assert.equal(await page.$("[data-bed-nutrient-route]"),null);
  assert.equal(await page.evaluate(()=>window.kqNutrients.post),0);
  await page.goto(`http://127.0.0.1:${port}/?final=1`);
  await press("[data-bed-ecosystem-open]");
  assert.equal(await page.$("[data-bed-nutrient-route]"),null,"reload should not start a replay");
  await selectKqBedCarouselCommand(page,"journal",press);
  await press("[data-bed-open-readings]");
  await wait("[data-bed-nutrient-open]");
  await press('[aria-label="Fermer le journal"]');
  await press('[data-cutaway-dashboard] [data-bed-panel="reserve"]');
  await press('[data-cutaway-panel="reserve"] button::-p-text(Voir le trajet des nutriments)');
  await wait('[data-bed-nutrient-route="release"]');
  assert.equal(await page.evaluate(()=>window.kqNutrients.post),0);
  assert.deepEqual(errors,[]);
  report.push({width,height,reduced,release:[2,1,2],uptake:5,requestsWritten:0});
  await page.close();
 }
 if(process.env.KQ_TEST_FAUNA_FLOW==="1"){
  assert.ok(witness.find(x=>x.mode==="comfrey-woodlice").history[0].habitat,"Use the fresh SQL witness with the complete habitat");
  for(const [width,height,reduced] of [[320,640,false],[390,844,false],[844,390,true]]){
   const page=await browser.newPage(),errors=[];
   page.on("pageerror",err=>errors.push(err.message));
   if(reduced)await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
   await page.setViewport({width,height,hasTouch:true,isMobile:true});
   const wait=s=>page.waitForSelector(s,{visible:true,timeout:8500});
   const press=async s=>{const el=await wait(s);if(reduced){await el.focus();await page.keyboard.press("Enter");}else await el.tap();};
   const txt=s=>page.$eval(s,e=>e.textContent);
   const scrap=()=>page.$eval("dialog[data-bed-ecosystem] canvas",c=>{
    const a=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
    let pixels=0,position=0;for(let i=0;i<a.length;i+=4)if(a[i]===239&&a[i+1]===178&&a[i+2]===84){pixels++;position+=Math.floor(i/4/c.width);}
    return {pixels,y:pixels?position/pixels:null};
   });
   await page.goto(`http://127.0.0.1:${port}/?faune=1`);
   await press("[data-bed-ecosystem-open]");
   assert.equal(await page.$("[data-bed-auto-flow]"),null);
   await page.evaluate(()=>window.kqNutrients.refresh());
   if(!reduced){
    await wait('[data-bed-auto-flow="matter"]');
    assert.match(await txt('[data-bed-auto-flow]'),/Cloportes/);
    await new Promise(r=>setTimeout(r,760));
    const a=await scrap();
    await new Promise(r=>setTimeout(r,2350));
    const b=await scrap();
    assert.ok(a.pixels>3&&b.pixels>3&&Math.abs(a.y-b.y)>2,JSON.stringify({a,b}));
    await page.screenshot({path:resolve(output,`${width}-cloportes.png`)});
    await wait('[data-bed-auto-flow="release"]');
    assert.equal(await page.$('[data-bed-auto-flow="absorb"]'),null);
    await page.waitForSelector('[data-bed-auto-flow]',{hidden:true,timeout:6500});
    await page.evaluate(()=>window.kqNutrients.refreshSame());
    await new Promise(r=>setTimeout(r,420));
    assert.equal(await page.$('[data-bed-auto-flow]'),null,"same response must not replay");
   }else{
    await new Promise(r=>setTimeout(r,520));
    assert.equal(await page.$('[data-bed-auto-flow]'),null);
    await selectKqBedCarouselCommand(page,"journal",press);
    await press('[data-bed-open-readings]');await press('[data-bed-nutrient-open]');
    await wait('[data-bed-nutrient-route="matter"]');
    assert.match(await txt('[data-bed-nutrient-summary]'),/Cloportes/);
    await new Promise(r=>setTimeout(r,270));
    assert.ok((await scrap()).pixels>3,"static scraps should still appear in reduced motion");
    await page.screenshot({path:resolve(output,`${width}-cloportes.png`)});
   }
   await page.goto(`http://127.0.0.1:${port}/?faune=1&final=1`);
   await press("[data-bed-open-mulch]");
   const activity='[data-cutaway-panel="mulch"] [data-litter-activity]';
   await wait(activity);
   assert.match(await txt(activity),/fragmentation relevée/);
   await page.$eval(activity,e=>e.scrollIntoView({block:"center"}));
   await page.screenshot({path:resolve(output,`${width}-fragmentation-relevee.png`)});
   await page.goto(`http://127.0.0.1:${port}/?faune=1&refuge=1`);
   await press("[data-bed-open-mulch]");
   await wait(activity);
   assert.match(await txt(activity),/Cloportes à l’abri/);
   assert.equal(await page.$('[data-bed-auto-flow="matter"]'),null);
   await page.$eval(activity,e=>e.scrollIntoView({block:"center"}));
   await page.screenshot({path:resolve(output,`${width}-refuge-releve.png`)});
   assert.equal(await page.evaluate(()=>window.kqNutrients.post),0);
   assert.deepEqual(errors,[]);
   report.push({width,height,reduced,cloportes:true,newReadingAutoplays:!reduced,requestsWritten:0});
   await page.close();
  }
 }
 if(process.env.KQ_TEST_CONNECTED_FLOW==="1"){
  assert.ok(witness.find(x=>x.mode==="comfrey-root-only").history[2].routeSnapshot,"Missing the authenticated GET witness");
  for(const [width,height] of [[320,640],[390,844],[844,390]]){
   const page=await browser.newPage(),errors=[];
   page.on("pageerror",err=>errors.push(err.message));
   await page.setViewport({width,height,hasTouch:true,isMobile:true});
   const wait=s=>page.waitForSelector(s,{visible:true,timeout:8500});
   const press=async s=>{const el=await wait(s);await el.tap();};
   // Simulate a return after the passive reader's 90 s resume threshold.
   // Keep performance.now and animation frames on the same real clock.
   await page.evaluateOnNewDocument(()=>{
    const wall=Date.now;
    let offset=0;
    Date.now=()=>wall()+offset;
    window.resumeBed=()=>{offset+=91000;window.kqNutrients.refresh();};
   });
   await page.goto(`http://127.0.0.1:${port}/?sauvegarde=1`);
   await press("[data-bed-ecosystem-open]");
   await page.waitForFunction(()=>!document.querySelector('[data-bed-ecosystem] [role="status"]')?.textContent?.includes("Dernier relevé"));
   await new Promise(r=>setTimeout(r,450));
   assert.equal(await page.$("[data-bed-auto-flow]"),null);
   await page.evaluate(()=>window.resumeBed());
   await wait('[data-bed-auto-flow="release"]');
   await wait('[data-bed-auto-flow="absorb"]');
   await page.screenshot({path:resolve(output,`${width}-sauvegarde-preleve.png`)});
   await page.waitForSelector("[data-bed-auto-flow]",{hidden:true,timeout:6500});
   await selectKqBedCarouselCommand(page,"journal",press);
   await press("[data-bed-open-readings]");
   await press("[data-bed-nutrient-open]");
   await press('[data-bed-flow-phase="absorb"]');
   assert.match(await page.$eval("[data-bed-nutrient-summary]",e=>e.textContent),/5 N du sol vers les racines/);
   assert.equal(await page.evaluate(()=>window.kqNutrients.post),0);
   assert.deepEqual(errors,[]);
   report.push({width,height,staleParentCulture:true,connectedGetWitness:true,automaticAbsorption:5,requestsWritten:0});
   await page.close();
  }
 }
 await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
 console.log(report);
}finally{await browser?.close();await server.close();}
