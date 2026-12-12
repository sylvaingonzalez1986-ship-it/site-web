/** Real cutaway components with fixture data only; no request leaves localhost. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import {resolve} from "node:path";
import { createServer, transformWithOxc } from "vite";
import puppeteer from "puppeteer-core";
import { Launcher } from "chrome-launcher";
const root=process.cwd(), output=resolve(root,"output/kq-living-bed-parity"), port=Number(process.env.KQ_BED_AUDIT_PORT??3441);
await mkdir(output,{recursive:true});
const source=`
import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {KqBedAquarium} from "@/components/placard/KqBedAquarium";
import {KqBedLiveCutaway} from "@/components/placard/KqBedLiveCutaway";
import {createKqCultureCycle} from "@/lib/kanab-quest-culture-cycle";
import {getKqBuddieCultivationProfile} from "@/lib/kanab-quest-buddie-cultivation";
const first=Date.parse("2026-12-11T00:00:00Z");
const cycle=createKqCultureCycle({profile:getKqBuddieCultivationProfile("HH2026-002",2),businessStartedAt:new Date(first).toISOString(),plantedAt:first});
const open=cycle.events.map(e=>Date.parse(e.opensAt));
const close=cycle.events.map(e=>Date.parse(e.closesAt));
const between=(a,b,f)=>a+(b-a)*f;
const clocks=[first,between(open[0],open[1],.6),between(open[1],open[2],.6),between(open[2],open[3],.24),between(open[2],open[3],.67),between(open[3],open[4],.82),close[4],close[0],open[1]-1];
const base={area:1,volumeMl:250000,revision:1,cycles:1,covered:true,worms:true,springtails:true,reserve:2,careDue:false,feedReadyAt:null,colonies:{habitat:{active:true,airIndex:58,wormAirBonus:3,airNow:false},worms:{points:3},springtails:{points:4},woodlice:{points:2},decomposers:{fungi:"active"}}};
const capacity={capacityMlPerM2:250000,minBaseMlPerM2:50000,biocharMlPerGram:5,max:{verm:150,structure:150,compost:140,biochar:3000}};
function App(){
 const [n,setN]=useState(0),[cover,setCover]=useState("leaves"),[step,setStep]=useState(5);
 const bed={...base,mulch:{code:cover,active:true,since:"2026-12-11T00:00:00Z",until:"2027-01-01T00:00:00Z"}};
 return <main><div style={{height:location.search.includes("scroll")?"120vh":0}}/><label>Vermiculite<input type="range" min="0" max="150" value={n} onChange={e=>setN(+e.target.value)}/></label>
 <KqBedLiveCutaway dosage={{verm:n,structure:0,compost:0,biochar:0}} capacity={capacity} area={1} pour={n?{key:"verm",id:n}:null}/>
 <label>Paillage<select value={cover} onChange={e=>setCover(e.target.value)}>{["residues","leaves","straw","chips","jute"].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Stade<select id="stage" value={step} onChange={e=>setStep(+e.target.value)}>{["Germination","Plantule","Croissance","Premières fleurs","Fleurs en formation","Pleine floraison","Fin de floraison","Fermeture de la fenêtre Installation","Avant le prochain jalon"].map((x,i)=><option value={i} key={x}>{x}</option>)}</select></label>
 <KqBedAquarium bed={bed} cycle={cycle} serverNow={clocks[step]} running/>
 </main>;
}
createRoot(document.getElementById("root")).render(<App/>);`;
const server=await createServer({root,cacheDir:resolve(output,"cache"),configFile:false,resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{host:"127.0.0.1",port,strictPort:true},plugins:[{
 name:"kq-bed-fixture",configureServer(server){server.middlewares.use((req,res,next)=>{if(req.url?.split("?")[0]!=="/")return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;background:#f8efd5;font:16px system-ui}main{container:terrarium / inline-size;max-width:74rem;margin:auto;padding:.6rem}button,select{min-height:44px}</style><div id="root"></div><script type="module" src="/lab-kq-bed.tsx"></script>');});},
 resolveId(id){if(id==="/lab-kq-bed.tsx")return resolve(root,"lab-kq-bed.tsx");},
 async load(id){if(id.endsWith("lab-kq-bed.tsx"))return (await transformWithOxc(source,id,{jsx:{runtime:"automatic"}})).code;}
}]});
let browser;
try{
 await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
 const report=[];
 for(const [w,h,touch] of [[320,760,true],[390,844,true],[667,375,true],[844,390,true],[1024,768,true],[1440,1000,false]]){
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
  const caption=()=>page.$eval("[data-bed-aquarium] figcaption",el=>el.innerText);
  assert.match(await caption(),/sans nourrir la faune/);
  await page.select("select","leaves");
  assert.match(await caption(),/Litière vite transformée/);
  const cycle=[];
  for(let phase=0;phase<7;phase++){
    await page.select("#stage",String(phase));
    const roots=await page.waitForSelector(`[data-live-roots="${phase}"]`);
    const evidence={phase,extension:Number(await roots.evaluate(n=>n.dataset.rootExtension)),branches:(await roots.$$("[data-live-root-branch]")).length};
    if(phase===0) assert.equal(await page.$("[data-live-plant]"),null);
    else await page.waitForSelector(`[data-live-plant="${phase}"]`);
    if(phase===5) await page.waitForSelector('[data-live-floral-art="pleine"]');
    cycle.push(evidence);
    if(w===390&&[0,2,5,6].includes(phase)){
      await page.evaluate(async()=>{for(const n of document.querySelectorAll("[data-live-plant] image")){const image=new Image();image.src=n.getAttribute("href");await image.decode();}});
      await (await page.$("[data-bed-aquarium] svg")).screenshot({path:resolve(output,`cycle-390-${phase}.png`)});
    }
  }
  assert.ok(cycle[0].extension<cycle[1].extension&&cycle[1].extension<cycle[2].extension);
  assert.ok(cycle[2].branches>cycle[1].branches&&cycle[5].branches>=cycle[2].branches);
  await page.select("#stage","7");
  await page.waitForSelector('[data-live-plant="1"]');
  const atDeadline=Number(await page.$eval("[data-live-roots]",n=>n.dataset.rootExtension));
  await page.select("#stage","8");
  await page.waitForFunction(a=>Number(document.querySelector("[data-live-roots]")?.dataset.rootExtension)>a,{},atDeadline);
  const betweenDeadlines=Number(await page.$eval("[data-live-roots]",n=>n.dataset.rootExtension));
  await page.select("#stage","5");
  const worm=await page.waitForSelector("[data-live-worms] > g:not([data-live-galleries]) animateMotion");
  assert.ok(worm);
  const scene=await page.$("[data-bed-aquarium]");
  await scene.evaluate(n=>n.scrollIntoView({block:"center"}));
  await page.waitForFunction(()=>!document.querySelector("[data-bed-aquarium] svg").animationsPaused());
  const wormPoint=()=>worm.evaluate(anim=>anim.parentElement.getCTM().f);
  await page.waitForFunction(start=>Math.abs(document.querySelector("[data-live-worms] > g:not([data-live-galleries]) animateMotion").parentElement.getCTM().f-start)>.1,{},await wormPoint());
  const pause=await page.$('[aria-label="Mettre en pause"]');
  await pause.click();
  await page.waitForFunction(()=>document.querySelector("[data-bed-aquarium] svg").animationsPaused());
  await scene.screenshot({path:resolve(output,`all-${w}.png`)});
  const play=await page.$('[aria-label="Animer la coupe"]');
  await play.click();
  const wormPick=await page.waitForFunction(()=>[...document.querySelectorAll("button")].find(b=>b.textContent==="Vers"));
  if(touch)await wormPick.asElement().tap();else await wormPick.asElement().click();
  assert.equal(await scene.evaluate(el=>el.dataset.observing),"worms");
  assert.match(await caption(),/Bonus des galeries : \+3 pts/);
  const rootsPick=await page.waitForFunction(()=>[...document.querySelectorAll("button")].find(b=>b.textContent==="Racines"));
  if(touch)await rootsPick.asElement().tap();else{await rootsPick.asElement().focus();await page.keyboard.press("Enter");}
  assert.equal(await scene.evaluate(el=>el.dataset.observing),"roots");
  assert.match(await caption(),/Air aux racines : 58\/100/);
  const zoomRoots=await page.waitForFunction(()=>[...document.querySelectorAll("button")].find(b=>b.textContent==="Voir de près"));
  await zoomRoots.asElement().click();
  assert.equal(await page.$eval("[data-bed-aquarium] svg",n=>n.getAttribute("viewBox")),"340 250 338 291");
  await scene.screenshot({path:resolve(output,`roots-${w}.png`)});
  const overview=await page.waitForFunction(()=>[...document.querySelectorAll("button")].find(b=>b.textContent==="Tout voir"));
  await overview.asElement().click();
  await page.waitForSelector("[data-litter-thread]");
  assert.equal((await page.$$("[data-litter-thread]")).length,64);
  for(const [name,kind] of [["Cloportes","wood"],["Collemboles","spring"]]){
    const pick=await page.waitForFunction(n=>[...document.querySelectorAll("button")].find(b=>b.textContent===n),{},name);
    if(touch)await pick.asElement().tap();else await pick.asElement().click();
    const zoom=await page.waitForFunction(()=>[...document.querySelectorAll("button")].find(b=>b.textContent==="Voir de près"));
    if(touch)await zoom.asElement().tap();else await zoom.asElement().click();
    const specimen=await page.waitForSelector(`[data-bed-specimen-macro="${kind}"]`,{visible:true});
    assert.ok((await specimen.$$("path")).length>=6);
    await page.waitForSelector(`[data-macro-photo="${kind}"]`);
    await specimen.screenshot({path:resolve(output,`macro-${kind}-${w}.png`)});
    const back=await page.waitForFunction(()=>[...document.querySelectorAll("button")].find(b=>b.textContent==="Retour au bac"));
    if(touch)await back.asElement().tap();else await back.asElement().click();
    await page.waitForSelector("[data-bed-specimen-macro]",{hidden:true});
  }
  const lens=await page.waitForFunction(()=>[...document.querySelectorAll("button")].find(b=>b.textContent==="Galeries"));
  if(touch)await lens.asElement().tap();else await lens.asElement().click();
  const macro=await page.waitForFunction(()=>[...document.querySelectorAll("button")].find(b=>b.textContent==="Voir de près"));
  if(touch)await macro.asElement().tap();else await macro.asElement().click();
  assert.equal(await page.$eval("[data-bed-aquarium] svg",n=>n.getAttribute("viewBox")),"390 249 280 269");
  await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
  await page.waitForFunction(()=>document.querySelector("[data-bed-aquarium] svg").animationsPaused());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);
  await page.screenshot({path:resolve(output,`bac-${w}.png`),fullPage:true});
  if(w===390){
    await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"no-preference"}]);
    await page.setCacheEnabled(false);
    page.removeAllListeners("request");
    page.on("request",r=>void(r.url().startsWith(`http://127.0.0.1:${port}/`)&&r.resourceType()!=="image"||r.url().startsWith("data:")?r.continue():r.abort()));
    await page.goto(`http://127.0.0.1:${port}/?scroll`,{waitUntil:"networkidle0"});
    await page.waitForSelector("[data-botanical-fallback]");
    await page.waitForSelector("[data-soil-fallback]");
    await page.waitForFunction(()=>!document.querySelector("[data-bed-aquarium] svg image"));
    await page.waitForFunction(()=>document.querySelector("[data-bed-aquarium] svg").animationsPaused());
    await page.$eval("[data-bed-aquarium]",el=>el.scrollIntoView({block:"center"}));
    await page.waitForFunction(()=>!document.querySelector("[data-bed-aquarium] svg").animationsPaused());
    await (await page.$("[data-bed-aquarium]")).screenshot({path:resolve(output,"without-media.png")});
    const cutaway=await page.$("[data-bed-aquarium] svg");
    await cutaway.evaluate(n=>n.pauseAnimations());
    for(const frame of [0,1,2,3,4,5]){
      await cutaway.evaluate((n,t)=>n.setCurrentTime(t),frame*1.35);
      await cutaway.screenshot({path:resolve(output,`motion-${frame}.png`)});
    }
    assert.deepEqual(errors,[]);
  }
  report.push({width:w,height:h,touch,keyboard:true,matchedMulch:5,cycle,atDeadline,betweenDeadlines,flowering:true,macro:true,reducedMotion:true});
  await page.close();
 }
 await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
