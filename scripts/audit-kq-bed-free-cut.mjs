/** Real dashboard and dialog; scoped read-only and writes simulated in the browser fixture. Run kq-living-beds.test.ts for the real SQL. */
import assert from "node:assert/strict";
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
  assert(externalHtml);
  await page.setRequestInterception(true);
  page.on("request",r=>{if(r.method()!=="GET")writes.push(r.method());if(/^https?:/.test(r.url())){remote.push(r.url());return void r.abort();}void r.continue();});
  page.on("pageerror",err=>errors.push(err.message));
  await page.setViewport({width,height,hasTouch:true,isMobile:true});
  const reduced=width===320;
  await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:reduced?"reduce":"no-preference"}]);
  await page.goto(address+"?libre",{waitUntil:"domcontentloaded"});
  const wait=s=>page.waitForSelector(s,{visible:true,timeout:12000});
  const press=async s=>{const el=await wait(s);await el.tap();};
  await press("[data-bed-ecosystem-open]");
  await press("[data-bed-training-open]");
  const panel="[data-bed-free-cut]";
  await wait(panel);
  const proof=async name=>await page.screenshot({path:resolve(output,`libre-${width}-${name}.png`)});
  const assertText = async s=>assert.match(await page.$eval(panel+' [role="status"]',n=>n.textContent),s);
  const dataset=()=>page.$eval(panel,n=>({...n.dataset}));
  await page.waitForFunction(()=>document.querySelector('[data-bed-ecosystem] canvas').dataset.trialArt==="ready");
  await press("[data-free-mode=stem]");
  const pointAt=async(x,y)=>page.evaluate(({x,y})=>{
   const el=document.querySelector('[data-bed-ecosystem] canvas[role=img]');
   const rect=el.getBoundingClientRect();const s=Number(el.dataset.cutScale);
   return {x:rect.left+(Number(el.dataset.cutX)+x*s)*rect.width/el.width,
     y:rect.top+(Number(el.dataset.cutY)+y*s)*rect.height/el.height};
  },{x,y});
  await proof("avant");
  const point=await pointAt(498.8,-93.45);
  assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.tagName,point),"CANVAS");
  await page.touchscreen.tap(point.x,point.y);
  await wait(panel+'[data-free-pick="tronc3"]');
  assert.ok(Math.abs(Number((await dataset()).freeHeight)-.5)<.055);
  await assertText(/2 départs conservés juste sous la coupe/);assert.equal((await dataset()).freeLeaves,"10");
  assert.equal((await dataset()).freeKept,"2");
  assert.equal(await page.$(panel+' input[type="range"]'),null);
  const sameSegment=await pointAt(498.8,-79);
  await page.touchscreen.tap(sameSegment.x,sameSegment.y);await wait(panel+'[data-free-pick="tronc3"][data-free-height="0.500"]');
  await proof("apercu");
  await press("[data-free-confirm]");
  await wait(panel+'[data-free-leaves="8"]');assert.equal((await dataset()).freeStems,"3");
  await assertText(/Tige sectionnée/);
  const c='[data-bed-ecosystem] canvas[role="img"]';
  await page.waitForFunction((selector,still)=>{const canvas=document.querySelector(selector);const phase=canvas?.dataset.prunedDeparture;return Number(canvas?.dataset.prunedTexturePixels)>100&&(still?phase==="static":phase==="leaving"&&Number(canvas?.dataset.prunedOffset)<-40);},{timeout:2000},c,reduced);
  await proof("fragment");
  await page.waitForFunction(selector=>!document.querySelector(selector)?.dataset.prunedDeparture,{timeout:2000},c);
  await proof("coupe");
  await press("[data-free-observe]");await wait(panel+'[data-free-readings="1"]');
  await press("[data-free-observe]");await wait(panel+'[data-free-readings="2"]');
  await proof("reprise");
  const newTargets=await page.$$eval(panel+" select option",opts=>opts.map(x=>x.value).filter(x=>x.startsWith("rameau")));
  assert(newTargets.length,"at least one sustained new branch becomes a real stem target");
  await page.select(panel+" select",newTargets[0]);await wait(panel+'[data-free-pick="'+newTargets[0]+'"]');
  await press("[data-free-mode=leaf]");
  const cdp=await page.createCDPSession();
  const draw=async y=>{
   const from=await pointAt(411,y),to=await pointAt(606,y-2);
   for(const at of [from,to])assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.tagName,at),"CANVAS");
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[from]});
   await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[to]});
   await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
   await wait(panel+"[data-strip-line]");
  };
  const leafCount=Number((await dataset()).freeLeaves),stems=Number((await dataset()).freeStems);
  await draw(-13);
  const low=await dataset();
  assert.ok(Number(low.stripCount)>0);
  assert.equal(Number(low.freeLeaves),leafCount);
  await draw(-86);
  const raised=await dataset();
  assert.ok(Number(raised.stripCount)>Number(low.stripCount));
  assert.ok(Number(raised.stripWork)>Number(low.stripWork));
  assert.equal(Number(raised.freeLeaves),leafCount);
  await assertText(/min de travail/);
  await proof("trait");
  // Use the same touch session as the drag so the emulated pointer is released.
  const confirm=await wait("[data-free-confirm]");
  const box=await confirm.boundingBox();
  assert(box);
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
  await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  await wait(panel+'[data-free-leaves="'+(leafCount-Number(raised.stripCount))+'"]');
  assert.equal(Number((await dataset()).freeStems),stems);
  await assertText(/min de travail/);
  await proof("effeuillage");
  // Reload the private trial so a high defoliation does not pick the test's branches.
  await page.reload({waitUntil:"domcontentloaded"});
  await press("[data-bed-ecosystem-open]");await press("[data-bed-training-open]");await press("[data-free-mode=stem]");
  const freshCut=await pointAt(498.8,-93.45);
  await page.touchscreen.tap(freshCut.x,freshCut.y);await wait(panel+'[data-free-pick="tronc3"]');
  await press("[data-free-confirm]");
  for(let n=1;n<=14;n++){await press("[data-free-observe]");await wait(panel+'[data-free-readings="'+n+'"]');}
  await press("[data-free-mode=bend]");
  const before=JSON.parse((await dataset()).bendHandles);
  assert.equal(before.length,2);
  assert.deepEqual(JSON.parse((await dataset()).branchTiers),[3,3]);
  const lengths=await dataset();
  const finger=await page.createCDPSession();
  const bend=async (h,degrees,cancel=false)=>{
   const angle=degrees*Math.PI/180,dx=h.tip.x-h.base.x,dy=h.tip.y-h.base.y;
   const from=await pointAt(h.tip.x,h.tip.y),to=await pointAt(h.base.x+dx*Math.cos(angle)-dy*Math.sin(angle),h.base.y+dx*Math.sin(angle)+dy*Math.cos(angle));
   assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.tagName,from),"CANVAS");
   await finger.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[from]});
   await finger.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[to]});
   await wait(panel+"[data-bend-preview]");
   await finger.send("Input.dispatchTouchEvent",{type:cancel?"touchCancel":"touchEnd",touchPoints:[]});
   await page.waitForFunction(selector=>!document.querySelector(selector)?.hasAttribute("data-bend-preview"),{},panel);
  };
  await bend(before[0],23,true);assert.equal((await dataset()).bendPositions,"{}");
  await bend(before[0],23);
  const moved=JSON.parse((await dataset()).bendHandles);
  assert.deepEqual(moved[0].base,before[0].base);
  assert.notDeepEqual(moved[0].tip,before[0].tip);
  assert.deepEqual(moved.slice(1),before.slice(1));
  assert.equal((await dataset()).freeStems,lengths.freeStems);
  assert.equal((await dataset()).freeLeaves,lengths.freeLeaves);
  await bend(moved.at(-1),-26);
  const after=JSON.parse((await dataset()).bendHandles);
  assert.deepEqual(after[0],moved[0]);
  assert.notDeepEqual(after.at(-1).tip,moved.at(-1).tip);
  await assertText(/Lumière/);
  await proof("palissage");
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(remote,[]);
  report.push({width,height,midpointTouch:true,sameSegmentSameCut:true,offcut:reduced?"static":"leaving",axilsRetained:2,stripGesture:true,variableWork:true,twoIndependentBends:true,leafyTiers:[3,3],pointerCancel:true,newBranchTarget:true,readings:2,gameWrites:0});console.log(report.at(-1));await page.close();
 }
 await writeFile(resolve(output,"report-free-cut.json"),JSON.stringify(report,null,2));
}finally{await browser?.close();await server.close();}
