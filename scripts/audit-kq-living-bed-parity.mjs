/** Real cutaway components with fixture data only; no request leaves localhost. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import {resolve} from "node:path";
import { createServer, transformWithOxc } from "vite";
import puppeteer from "puppeteer-core";
import { Launcher } from "chrome-launcher";
const root=process.cwd(), output=resolve(root,"output/kq-living-bed-parity"), port=3441;
await mkdir(output,{recursive:true});
const source=`
import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {KqBedAquarium} from "@/components/placard/KqBedAquarium";
import {KqBedLiveCutaway} from "@/components/placard/KqBedLiveCutaway";
const first=Date.parse("2026-12-11T00:00:00Z");
const base={area:1,volumeMl:250000,revision:1,cycles:1,covered:true,worms:true,springtails:true,reserve:2,careDue:false,feedReadyAt:null,colonies:{worms:{points:3},springtails:{points:4},woodlice:{points:2},decomposers:{fungi:"active"}}};
const capacity={capacityMlPerM2:250000,minBaseMlPerM2:50000,biocharMlPerGram:5,max:{verm:150,structure:150,compost:140,biochar:3000}};
function App(){
 const [n,setN]=useState(0),[cover,setCover]=useState("leaves"),[stage,setStage]=useState("maturation");
 const bed={...base,mulch:{code:cover,active:true,since:"2026-12-11T00:00:00Z",until:"2027-01-01T00:00:00Z"}};
 const cycle={stage,events:[{kind:stage,opensAt:new Date(first).toISOString(),closesAt:new Date(first+3600000).toISOString()}]};
 return <main><label>Vermiculite<input type="range" min="0" max="150" value={n} onChange={e=>setN(+e.target.value)}/></label>
 <KqBedLiveCutaway dosage={{verm:n,structure:0,compost:0,biochar:0}} capacity={capacity} area={1} pour={n?{key:"verm",id:n}:null}/>
 <label>Paillage<select value={cover} onChange={e=>setCover(e.target.value)}>{["residues","leaves","straw","chips","jute"].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Stade<select value={stage} onChange={e=>setStage(e.target.value)}>{["installation","growth","flowering","maturation","harvest"].map(x=><option key={x}>{x}</option>)}</select></label>
 <KqBedAquarium bed={bed} cycle={cycle} serverNow={first+3400000} running/>
 </main>;
}
createRoot(document.getElementById("root")).render(<App/>);`;
const server=await createServer({root,cacheDir:resolve(output,"cache"),configFile:false,resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{host:"127.0.0.1",port,strictPort:true},plugins:[{
 name:"kq-bed-fixture",configureServer(server){server.middlewares.use((req,res,next)=>{if(req.url!=="/")return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;background:#f8efd5;font:16px system-ui}main{max-width:74rem;margin:auto;padding:.6rem}button,select{min-height:44px}</style><div id="root"></div><script type="module" src="/lab-kq-bed.tsx"></script>');});},
 resolveId(id){if(id==="/lab-kq-bed.tsx")return resolve(root,"lab-kq-bed.tsx");},
 async load(id){if(id.endsWith("lab-kq-bed.tsx"))return (await transformWithOxc(source,id,{jsx:{runtime:"automatic"}})).code;}
}]});
let browser;
try{
 await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
 const report=[];
 for(const [w,h,touch] of [[320,760,true],[390,844,true],[844,390,true],[1440,1000,false]]){
  const page=await browser.newPage();const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.setRequestInterception(true);
  page.on("request",r=>void(r.url().startsWith(`http://127.0.0.1:${port}/`)||r.url().startsWith("data:")?r.continue():r.abort()));
  await page.setViewport({width:w,height:h,isMobile:touch,hasTouch:touch});
  await page.goto(`http://127.0.0.1:${port}/`,{waitUntil:"networkidle0"});
  await page.waitForSelector("[data-bed-aquarium]");
  const range=await page.$("input[type=range]");
  await range.focus();await page.keyboard.press("End");
  assert.equal(await page.$eval("[data-live-bed-cutaway]",n=>n.dataset.levelMl),"150000");
  await page.keyboard.press("Home");
  assert.equal(await page.$eval("[data-live-bed-cutaway]",n=>n.dataset.levelMl),"0");
  assert.equal(await page.$("[data-pour]"),null);
  for(const name of ["residues","leaves","straw","chips","jute"]){
    await page.select("select",name);assert.ok(await page.$(`[data-live-mulch="${name}"]`));
  }
  await page.select("select","leaves");await page.waitForSelector("[data-live-plant='5']");
  const worm=await page.waitForSelector("[data-live-worms] animateMotion");
  assert.ok(worm);
  const lens=await page.waitForFunction(()=>[...document.querySelectorAll("button")].find(b=>b.textContent==="Galeries"));
  if(touch)await lens.asElement().tap();else await lens.asElement().click();
  const macro=await page.waitForFunction(()=>[...document.querySelectorAll("button")].find(b=>b.textContent==="Voir de près"));
  if(touch)await macro.asElement().tap();else await macro.asElement().click();
  assert.ok(await page.$eval("[data-bed-aquarium] svg",n=>n.getAttribute("viewBox")!=="0 0 1000 667"));
  await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
  await page.waitForFunction(()=>document.querySelector("[data-bed-aquarium] svg").animationsPaused());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);
  await page.screenshot({path:resolve(output,`bac-${w}.png`),fullPage:true});
  report.push({width:w,height:h,touch,keyboard:true,matchedMulch:5,flowering:true,macro:true,reducedMotion:true});
  await page.close();
 }
 await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
