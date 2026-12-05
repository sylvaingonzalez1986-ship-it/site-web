// Exercise the real player culture component with simulated network latency.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer, transformWithOxc } from "vite";
import { Launcher } from "chrome-launcher";
import puppeteer from "puppeteer-core";

const root = process.cwd(), output = resolve(root,"output/culture-loading");
const port = 3452, origin = `http://127.0.0.1:${port}`;
const modules = {
  "next/image": `import React from "react";export default function Image({src,fill,priority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return <img {...props} src={src}/>;}`,
  "next/link": `import React from "react";export const useLinkStatus=()=>({pending:false});export default function Link({prefetch,scroll,replace,...p}){return <a {...p}/>;}`,
  "next/navigation": `export const usePathname=()=>"/arene/placard";export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push:()=>{},replace:()=>{},refresh:()=>{}});`,
  "culture-loading-entry": `
    import React from "react"; import { createRoot } from "react-dom/client";
    import { KanabQuestDicePrototype } from "/src/components/placard/KanabQuestDicePrototype";
    import { KqTutorialApiProvider } from "/src/components/placard/KqTutorialApiContext";
    import { createKqWarehouseStarter } from "/src/lib/kanab-quest-warehouse";
    const params=new URLSearchParams(location.search), speed=params.get("speed"), error=speed==="error";
    const layout=createKqWarehouseStarter();
    const session={activeRun:null,activeRuns:[],flowers:[],battles:[],progress:null,buddieRotation:null};
    const data={playerSession:session,collection:{ownerFound:true,collectionActive:true,inventory:{},cultureTokenBalance:0},ownedBuddieCodes:[],heritage:{cards:[]}};
    const events=new EventTarget();
    let attempts=0; window.timings=[];
    const api={isTutorial:false,notify:name=>events.dispatchEvent(new Event(name)),
      subscribe:(names,callback)=>{names.forEach(n=>events.addEventListener(n,callback));return()=>names.forEach(n=>events.removeEventListener(n,callback));},
      request:async(path,options={})=>{
        const route=String(path).split("?")[0].split("/").at(-1);
        const timing={route,start:performance.now()};
        window.timings.push(timing);
        const wait=speed==="slow"?({bootstrap:620,runs:440,warehouse:520}[route]??0):speed==="long"&&route==="bootstrap"?8300:8;
        await new Promise(resolve=>setTimeout(resolve,wait));
        timing.end=performance.now();
        if(options.signal?.aborted) throw new DOMException("Aborted","AbortError");
        if(route==="bootstrap"&&error&&++attempts===1)return Response.json({error:"Lecture temporairement indisponible."},{status:503});
        if(route==="bootstrap")return Response.json(data);
        if(route==="warehouse")return Response.json({state:layout,revision:1,cashCents:10000});
        if(route==="session"||route==="runs")return Response.json(session);
        return Response.json({entries:[],flowers:[],battles:[],progress:null});
      }};
    function Fixture(){
      const [screen,setScreen]=React.useState("culture");
      return <main className="shell"><header><button type="button" onClick={()=>setScreen("retour")}>← Mes cultures</button><strong>Culture</strong></header>
        {screen==="culture"?<KqTutorialApiProvider api={api}><KanabQuestDicePrototype apiScope="player" viewMode="game" showAdminOperations={false}
           showWarehouseNavigation={false} cultureSection="active" onCultureSection={()=>setScreen("retour")}/></KqTutorialApiProvider>:<p data-return>Mes cultures</p>}
      </main>;
    }
    createRoot(document.querySelector("#root")).render(<Fixture/>);`,
};
const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Chargement Culture</title>
<style>@font-face{font-family:Display;src:url('/src/app/fonts/BarlowCondensed-Latin-Bold.woff2')}
@font-face{font-family:Body;src:url('/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2')}
:root{--font-display:Display, sans-serif;--font-body:Body, sans-serif;--font-sans:Body, sans-serif}
body{margin:0;background:#295749;color:#172923;font-family:Body,Arial}*{box-sizing:border-box}
.shell{max-width:970px;min-height:80vh;margin:12px auto;background:#f8efd2;padding:12px;border:3px solid #17352a;border-radius:4px;}
@media(max-width:1000px){.shell{margin:8px;}}
header{display:flex;align-items:center;gap:14px;padding:8px 0 14px;border-bottom:2px solid #17352a;margin-bottom:8px}
header button{min-height:44px;background:#fff9e6;font:700 14px Body;border:2px solid #17352a;padding:0 10px;color:inherit}header strong{font:800 30px Display}
</style><div id="root"></div><script type="module" src="/@id/__x00__culture-loading-entry"></script></html>`;
const server = await createServer({root,configFile:false,envDir:false,cacheDir:resolve(output,"vite-cache"),
  resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},
  plugins:[{name:"culture-loading-audit",enforce:"pre",resolveId(id){if(id in modules)return "\0"+id;},
    async load(id){if(id.startsWith("\0")&&modules[id.slice(1)])return (await transformWithOxc(modules[id.slice(1)],id+".tsx",{lang:"tsx",jsx:{runtime:"automatic"}})).code;},
    configureServer(vite){vite.middlewares.use((request,response,next)=>{
      if(request.url?.startsWith("/api/")) {response.statusCode=403;return response.end();}
      if(request.url?.split("?")[0]!=="/")return next();response.setHeader("Content-Type","text/html");response.end(html);
    });}}],
  server:{host:"127.0.0.1",port,strictPort:true,hmr:false,watch:null}});
const errors=[], report={checks:[],timings:[]};
let browser;
try {
  await mkdir(output,{recursive:true});
  await server.listen();
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
  const page=await browser.newPage();
  page.on("pageerror",error=>errors.push(error.message));
  let artworkLoaded=false;
  page.on("response",response=>{if(response.url().endsWith("/culture-sprout-poses-v1.webp")&&response.ok())artworkLoaded=true;});
  const loader="[data-culture-loader]", sprout="[data-culture-sprout]", stem="[data-culture-sprout-stem]";
  const ready="[data-culture-view]";
  const open=async(speed,width,motion="no-preference")=>{
    await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:motion}]);
    await page.setViewport({width,height:width<600?844:900,isMobile:width<600,hasTouch:width<600});
    await page.goto(origin+"/?speed="+speed,{waitUntil:"domcontentloaded"});
  };
  await open("fast",390);
  await page.waitForSelector(ready);
  assert.equal(await page.$(loader),null);
  report.checks.push("Rapide : écran disponible sans durée minimale imposée.");
  for(const [width,motion] of [[320,"reduce"],[390,"no-preference"],[1280,"no-preference"]]){
    await open("slow",width,motion);
    await page.waitForSelector(sprout,{visible:true});
    const motionCheck=await page.$eval(stem,n=>getComputedStyle(n).animationName);
    assert.equal(motionCheck==="none",motion==="reduce");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    if(width===390) {
      await page.screenshot({path:resolve(output,"pousse-mobile.png")});
    }
    await page.waitForSelector(ready);
    assert.equal(await page.$(loader),null);
    const timings=await page.evaluate(()=>window.timings.filter(t=>["bootstrap","runs","warehouse","session"].includes(t.route)));
    assert.ok(timings.some(t=>t.route==="bootstrap"&&t.end-t.start>=600));
    assert.ok(timings.some(t=>t.route==="runs"&&t.end-t.start>=400));
    assert.ok(timings.some(t=>t.route==="warehouse"&&t.end-t.start>=500));
    report.timings.push({width,motion,timings});
    report.checks.push(`Lent à ${width}px : aperçu ${motion==="reduce"?"statique":"animé"}, sortie automatique sans débordement.`);
  }
  await open("long",390);
  if (process.env.KQ_CAPTURE_LOADER === "1") {
    await page.waitForSelector(sprout,{visible:true});
    const clip={x:0,y:0,width:390,height:365};
    for (let frame=0;frame<20;frame++) {
      await page.$eval(loader,(node,time)=>{
        for(const animation of node.getAnimations({subtree:true})) {animation.pause();animation.currentTime=time;}
      }, 285+frame*126);
      await page.screenshot({path:resolve(output,`frame-${String(frame).padStart(2,"0")}.png`),clip});
    }
  }
  await page.waitForFunction(()=>document.querySelector('[data-culture-loader] [role="status"]')?.textContent.includes("plus de temps"));
  await page.click("header button");
  await page.waitForSelector("[data-return]");
  assert.equal(await page.$(loader),null);
  report.checks.push("Long : message explicite après 8 s, retour toujours disponible.");
  await open("error",390);
  await page.waitForSelector('[data-culture-selection] [role="alert"]');
  assert.equal(await page.$(loader),null);
  await page.click('[data-culture-selection] button');
  await page.waitForSelector(ready);
  assert.equal(await page.evaluate(()=>window.timings.filter(t=>t.route==="bootstrap").length),2);
  report.checks.push("Erreur : message sans animation, Réessayer reprend la lecture une seule fois.");
  assert.ok(artworkLoaded,"The ImageGen sprite atlas must load");
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
} finally { await browser?.close(); await server.close(); }
