/** Real culture dashboard and care hook with a read-only local game fixture. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer, transformWithOxc } from "vite";
import tailwindcss from "@tailwindcss/postcss";
import { Launcher } from "chrome-launcher";
import puppeteer from "puppeteer-core";

const root=process.cwd(), output=resolve(root,"output/culture-needs");
const baseline=process.env.KQ_RECIPE_BASELINE;
const changed=["src/components/placard/KqCultureOverview.tsx","src/lib/kq-bed-liquid-advice.ts"];
const old=baseline ? new Map(changed.map(file=>[resolve(root,file),
  execFileSync("git",["show",baseline+":"+file],{encoding:"utf8"})])) : new Map();
const mode=baseline?"before":"after";
const port=Number(process.env.KQ_RECIPE_PORT??3713),origin="http://127.0.0.1:"+port;
const entry=`
import React from 'react'; import {createRoot} from 'react-dom/client';
import '/src/app/globals.css'; import retro from '/src/components/contest/ArenaRetro.module.css';
import {KqCultureOverview} from '/src/components/placard/KqCultureOverview';
import {KqLanguageScope,KqLanguageSwitch} from '/src/components/placard/KqLanguage';
import {KqTutorialApiProvider,createKqTutorialApi} from '/src/components/placard/KqTutorialApiContext';
import {getKqBuddieCultivationProfile} from '/src/lib/kanab-quest-buddie-cultivation';
import {createKqCultureCycle} from '/src/lib/kanab-quest-culture-cycle';
import {startKqGame} from '/src/lib/kanab-quest-game';
const now='2026-03-01T10:00:00Z',runId='lot-1',zoneId='zone-1',buddieCode='HH2026-005';
const state=startKqGame(1,{varietyCode:buddieCode});
state.cultureCycle=createKqCultureCycle({profile:getKqBuddieCultivationProfile(buddieCode,2),businessStartedAt:now,plantedAt:Date.parse(now)});
state.cultureCycle.events[0].rootNitrogen={at:now,status:'deficient',taken:3,demand:6,availableBefore:3,credited:0,remaining:0,shortStreak:2,deficiencyActive:true};
window.recipe={calls:[],selection:null};
const api=createKqTutorialApi(async (input,init)=>{
 const path=new URL(String(input),location.origin).pathname,method=init?.method??'GET';
 window.recipe.calls.push({method,path});
 if(method!=='GET'||path!=='/api/arena/placard/warehouse/care-orders')throw Error('Unexpected game API');
 return Response.json({serverNow:now,needs:[{zoneId,runId,status:'care',nutritionStatus:'due',pending:'working'}],
  missions:[{id:'watering',zoneId,runId,kind:'water',status:'working',endsAt:null}],programs:[],
  network:{zones:[],stations:[],cycles:[],history:[]},sourceState:{zones:[]}});
});
api.isTutorial=false;
createRoot(document.getElementById('root')).render(<main className={retro.gameSurface}><KqLanguageScope>
 <KqLanguageSwitch/><KqTutorialApiProvider api={api}><KqCultureOverview artwork={{}} runs={[{runId,zoneId,buddieCode,startedAt:now,updatedAt:now,burnReceipts:[],state}]}
 onOpen={value=>window.recipe.selection=value} onOpenPilotage={value=>window.recipe.selection=value}/></KqTutorialApiProvider>
</KqLanguageScope></main>);
`;
const stubs={ entry,
 "next/image": "import React from 'react'; export default function Image({src,fill,priority,preload,unoptimized,loader,quality,...props}){return <img {...props} src={typeof src==='string'?src:src.src} style={{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}}/>;}",
 "next/link": "import React from 'react'; export const useLinkStatus=()=>({pending:false}); export default function Link({prefetch,scroll,replace,...props}){return <a {...props}/>;}",
 "next/navigation":"export const useRouter=()=>({push(){},replace(){},refresh(){},prefetch(){}}); export const usePathname=()=>location.pathname; export const useSearchParams=()=>new URLSearchParams(location.search);"
};
const server=await createServer({root,configFile:false,envDir:false,cacheDir:resolve(output,"cache-"+mode),
  resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},
  css:{postcss:{plugins:[tailwindcss({base:root})]}},
  server:{host:"127.0.0.1",port,strictPort:true,hmr:false,watch:null},
  plugins:[{name:"culture-needs-fixture",enforce:"pre",
    resolveId(id){if(Object.hasOwn(stubs,id))return "\0"+id;},
    async load(id){
      if(old.has(id))return old.get(id);
      const source=stubs[id.slice(1)];
      if(id.startsWith("\0")&&source)return(await transformWithOxc(source,id+".tsx",{lang:"tsx",jsx:{runtime:"automatic"}})).code;
    },
    configureServer(vite){vite.middlewares.use((req,res,next)=>{
      if(req.url?.split("?")[0]!=="/")return next();
      res.setHeader("Content-Type","text/html; charset=utf-8");
      res.end('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}#root{max-width:1280px;margin:auto;padding:12px;box-sizing:border-box}</style><div id="root"></div><script type="module" src="/@id/__x00__entry"></script></html>');
    });}
  }]
});
let browser;
const results=[],errors=[];
try{
 await mkdir(output,{recursive:true});await server.listen();
 if(process.env.KQ_RECIPE_WEBKIT){
  const {webkit}=await import(process.env.KQ_RECIPE_WEBKIT);
  browser=await webkit.launch({headless:true});
  for(const [width,height] of [[320,740],[390,844],[844,390],[1440,900]]){
   const context=await browser.newContext({viewport:{width,height},hasTouch:width<900,isMobile:width<900,locale:"fr-FR"});
   try{
    await context.addInitScript(()=>{try{localStorage.setItem("kanab-quest.language.v1","fr");}catch{/* Blank or opaque documents */}});
    await context.route("**/*",route=>new URL(route.request().url()).origin===origin ? route.continue() : route.abort());
    const page=await context.newPage();page.on("pageerror",error=>errors.push(error.message));
    await page.goto(origin,{waitUntil:"networkidle"});
    const dashboard=page.locator("[data-culture-dashboard]");
    await page.waitForFunction(()=>document.querySelector('[data-culture-dashboard]')?.textContent.includes('Arrosage en cours'));
    const copy=await dashboard.textContent();
    assert.equal(copy.includes("Manque d’azote"),!baseline);assert(!copy.includes("Arrosage conseillé"));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    if(width===390)await page.screenshot({path:resolve(output,mode+"-webkit-390.png"),fullPage:true});
    const pilot=page.locator("[data-culture-pilot]");
    if(width<900)await pilot.tap();else await pilot.press("Enter");
    assert.deepEqual(await page.evaluate(()=>window.recipe.selection),{runId:"lot-1",zoneId:"zone-1"});
    assert.equal(await page.evaluate(()=>window.recipe.calls.some(call=>call.method!=="GET")),false);
    if(!baseline&&width===390){
     await page.locator('[data-kq-language-switch] button[lang="en"]').click();
     await page.waitForFunction(()=>document.querySelector("[data-culture-dashboard]")?.textContent.includes("Nitrogen deficiency"));
     assert.match(await dashboard.textContent(),/Watering in progress/);
     await page.screenshot({path:resolve(output,"after-webkit-390-en.png"),fullPage:true});
    }
    results.push({width,height,engine:"WebKit",controls:width<900?"touch":"keyboard",overflow:false,shortfallVisible:!baseline});
   } finally {await context.close();}
  }
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,mode+"-webkit.json"),JSON.stringify({results,errors},null,2)+"\n");
  console.log(mode,results);
 }else{
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 const page=await browser.newPage();page.on("pageerror",error=>errors.push(error.message)); await page.setRequestInterception(true);
 await page.evaluateOnNewDocument(()=>{try{localStorage.setItem("kanab-quest.language.v1","fr");}catch{/* Blank or opaque documents */}});
 page.on("pageerror",error=>console.error(error.message));
 page.on("request",request=>{if(new URL(request.url()).origin===origin)void request.continue();else void request.abort();});
 for(const [width,height] of [[320,740],[390,844],[844,390],[1440,900]]){
  await page.setViewport({width,height,hasTouch:width<900,isMobile:width<900});
  await page.goto(origin,{waitUntil:"networkidle0"});
  await page.waitForFunction(()=>document.querySelector('[data-culture-dashboard]')?.textContent.includes('Arrosage en cours'));
  const dashboard=await page.$eval("[data-culture-dashboard]",node=>node.textContent);
  assert.equal(dashboard.includes("Manque d’azote"),!baseline);assert(!dashboard.includes("Arrosage conseillé"));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  if(width===390)await page.screenshot({path:resolve(output,mode+"-390.png"),fullPage:true});
  if(width<900)await page.tap("[data-culture-pilot]");else{await page.focus("[data-culture-pilot]");await page.keyboard.press("Enter");}
  assert.deepEqual(await page.evaluate(()=>window.recipe.selection),{runId:"lot-1",zoneId:"zone-1"});
  assert.equal(await page.evaluate(()=>window.recipe.calls.some(call=>call.method!=="GET")),false);
  results.push({width,height,controls:width<900?"touch":"keyboard",overflow:false,shortfallVisible:!baseline});
  if(!baseline && width===390){
   await page.click('[data-kq-language-switch] button[lang="en"]');
   await page.waitForFunction(()=>document.querySelector("[data-culture-dashboard]")?.textContent.includes("Nitrogen deficiency"));
   assert.match(await page.$eval("[data-culture-dashboard]",node=>node.textContent),/Watering in progress/);
   await page.screenshot({path:resolve(output,"after-390-en.png"),fullPage:true});
   await page.click('[data-kq-language-switch] button[lang="fr"]');
   await page.waitForFunction(()=>document.querySelector("[data-culture-dashboard]")?.textContent.includes("Manque d’azote"));
  }
 }
 assert.deepEqual(errors,[]);
 await writeFile(resolve(output,mode+".json"),JSON.stringify({results,errors},null,2)+"\n");
 console.log(mode,results);
 }
}finally{await browser?.close();await server.close();}
