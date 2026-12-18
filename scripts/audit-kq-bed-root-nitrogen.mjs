/** Render persisted test reports through the mounted Nutrition component; do not make a gameplay request. */
import assert from "node:assert/strict";
import {mkdir, readFile, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer} from "vite";
import puppeteer from "puppeteer-core";
import {Launcher} from "chrome-launcher";

const readings=JSON.parse(await readFile(process.env.KQ_CONTINUOUS_BED_WITNESS||"../Releves-Azote-Commun.json","utf8"));
const root=process.cwd(), output=resolve(root,"output/bed-root-nitrogen"),port=3687;
await mkdir(output,{recursive:true});
const server=await createServer({root,cacheDir:resolve(output,"cache"),configFile:false,define:{"process.env.NODE_ENV":JSON.stringify("development")},optimizeDeps:{exclude:["next/image"]},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{fs:{allow:[root,resolve(root,"node_modules")]},host:"127.0.0.1",port,strictPort:true},plugins:[{
 enforce:"pre",name:"bed-root-nitrogen",configureServer(s){s.middlewares.use((req,res,next)=>{if(!req.url.match(/^\/(\?|$)/))return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;background:#182e26;color:#fdf1d5;font:16px system-ui}</style><div id="root"></div><script>window.kqRootWitness='+JSON.stringify(readings)+'</script><script type="module" src="/scripts/fixtures/kq-bed-root-nitrogen.jsx"></script>');});},
 resolveId(id){if(id==="next/image")return "\0kq-test-next-image";},
 load(id){if(id==="\0kq-test-next-image")return 'import {createElement} from "react"; export default p=>createElement("img",p);';}
}]});
let browser;
try {
 await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
 const report=[];
 for(const [w,h,touch] of [[320,640,true],[390,844,true],[844,390,true],[1440,900,false]]){
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.setViewport({width:w,height:h,isMobile:touch,hasTouch:touch});
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForSelector("[data-soil-nitrogen-taken]",{visible:true});
  const result=await page.$eval("[data-soil-nitrogen-taken]",e=>e.textContent);
  assert.match(result,/Dont 5 du sol vivant/);
  const control=await page.$('[data-nutrient-select="k"]');
  if(touch)await control.tap();else {await control.focus();await page.keyboard.press("Enter");}
  await page.waitForSelector('[data-root-mineral="k"][data-root-mineral-status="covered"]');
  assert.equal(await page.$('[data-soil-nitrogen-taken]'),null);
  const n=await page.$('[data-nutrient-select="n"]');
  if(touch)await n.tap();else {await n.focus();await page.keyboard.press("Enter");}
  await page.waitForSelector("[data-soil-nitrogen-taken]",{visible:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);
  await page.screenshot({path:resolve(output,`${w}-azote.png`)});
  report.push({width:w,height:h,input:touch?"tactile émulé":"clavier",result});
  await page.close();
 }
 await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
}finally{await browser?.close();await server.close();}
