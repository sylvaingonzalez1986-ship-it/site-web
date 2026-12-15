// Exercise the real player culture component with simulated network latency.
import assert from "node:assert/strict";
import sharp from "sharp";
import { mkdir, writeFile, readFile } from "node:fs/promises";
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
    import arena from "/src/components/contest/ArenaRetro.module.css";
    import EntryLoading from "/src/app/arene/placard/loading";
    import { KqWarehouse } from "/src/components/placard/KqWarehouse";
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
        const wait=speed==="slow"?({bootstrap:1200,runs:440,warehouse:1000}[route]??0):speed==="long"&&route==="bootstrap"?8600:speed==="cycle"&&(route==="bootstrap"||route==="warehouse")?4300:8;
        await new Promise(resolve=>setTimeout(resolve,wait));
        timing.end=performance.now();
        if(options.signal?.aborted) throw new DOMException("Aborted","AbortError");
        if(route==="bootstrap"&&error&&++attempts===1)return Response.json({error:"Lecture temporairement indisponible."},{status:503});
        if(route==="bootstrap")return Response.json(data);
        if(route==="warehouse")return Response.json({state:layout,revision:1,cashCents:10000,stockGrams:0,salesGramsPerDay:0,migrationCreditCents:0,activeRuns:[],activeRun:false});
        if(params.has("warehouse")&&route!=="collection")return Response.json({error:"Service hors périmètre de cet essai."},{status:503});
        if(route==="session"||route==="runs")return Response.json(session);
        return Response.json({entries:[],flowers:[],battles:[],progress:null});
      }};
    function Fixture(){
      const [screen,setScreen]=React.useState("culture");
      return <main className={"shell "+arena.surface}><header><button type="button" onClick={()=>setScreen("retour")}>← Mes cultures</button><strong>Culture</strong></header>
        {params.has("entry")?<EntryLoading/>:params.has("warehouse")?<KqTutorialApiProvider api={api}><KqWarehouse embedded onClose={()=>setScreen("retour")}/></KqTutorialApiProvider>:screen==="culture"?<KqTutorialApiProvider api={api}><KanabQuestDicePrototype apiScope="player" viewMode="game" showAdminOperations={false}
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
  optimizeDeps:{noDiscovery:true,include:["react","react-dom","react-dom/client","react/jsx-runtime","react/jsx-dev-runtime","next/dynamic","lucide-react","@vercel/analytics/react"]},
  resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},
  plugins:[{name:"culture-loading-audit",enforce:"pre",resolveId(id){if(id.endsWith("/public/placard/warehouse-v2/manifest.json"))return "\0warehouse-assets";if(id in modules)return "\0"+id;},
    async load(id){if(id==="\0warehouse-assets")return "export default "+await readFile(resolve(root,"public/placard/warehouse-v2/manifest.json"),"utf8");if(id.startsWith("\0")&&modules[id.slice(1)])return (await transformWithOxc(modules[id.slice(1)],id+".tsx",{lang:"tsx",jsx:{runtime:"automatic"}})).code;},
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
  let page;
  const loader="[data-culture-loader]", sprout="[data-culture-sprout]", stem="[data-sprout-ready]";
  const ready="[data-culture-view]";
  const open=async(speed,width,height,motion="no-preference",extra="",blockAtlas=false)=>{
    await page?.close();
    page=await browser.newPage();
    page.on("pageerror",error=>errors.push(error.message));
    if(blockAtlas){
      await page.setCacheEnabled(false);
      await page.setRequestInterception(true);
      page.on("request",req=>req.url().endsWith("/culture-sprout-poses-v1.webp") ? req.abort() : req.continue());
    }
    await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:motion}]);
    await page.setViewport({width,height,isMobile:width<1000,hasTouch:width<1000});
    await page.goto(origin+"/?speed="+speed+extra,{waitUntil:"domcontentloaded"});
  };
  const requireSelector=async(sel)=>page.waitForSelector(sel,{visible:true,timeout:14000}).catch(async cause=>{
    console.error("Context",errors,await page.evaluate(()=>document.body.innerText.slice(0,700)));
    throw cause;
  });
  await open("fast",390,844);
  await requireSelector(ready);
  assert.equal(await page.$(loader),null);
  report.checks.push("Rapide : écran disponible sans durée minimale imposée.");
  for(const [width,height,motion] of [[320,740,"reduce"],[390,844,"no-preference"],[667,375,"no-preference"],[844,390,"no-preference"],[1280,900,"no-preference"]]){
    await open("slow",width,height,motion);
    await requireSelector(sprout);
    await requireSelector(stem);
    const frames=await page.$eval(stem,async n=>{
      const samples=[];
      for(let i=0;i<18;i++){
        const css=getComputedStyle(n);
        samples.push(css.transform);
        await new Promise(resolve=>setTimeout(resolve,21));
      }
      return samples;
    });
    assert.equal(new Set(frames).size,motion==="reduce"?1:4);
    assert(await page.$eval(stem,n=>n.naturalWidth>0&&getComputedStyle(n).opacity==="1"));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    if(width===390||width===320)await page.screenshot({path:resolve(output,`pousse-${width}.png`)});
    await requireSelector(ready);
    assert.equal(await page.$(loader),null);
    report.checks.push(`${width} × ${height} : ${motion==="reduce"?"plante fixe visible":"quatre étapes animées"} puis disparition.`);
  }
  await open("slow",390,844,"no-preference","&entry",true);
  await requireSelector(sprout+" [data-sprout-fallback]");
  assert.equal(await page.$(stem),null);
  assert.match(await page.$eval('[data-kq-game-loading]',n=>n.textContent),/Kanab Quest/);
  report.checks.push("Image bloquée : dessin intégré visible au chargement de la route.");
  const fallbackCycle=await page.$eval("[data-sprout-growth]",async n=>{
    const samples=[];
    for(let i=0;i<32;i++){
      samples.push(getComputedStyle(n).transform);
      await new Promise(resolve=>setTimeout(resolve,36));
    }
    return samples;
  });
  assert(new Set(fallbackCycle).size>=4);
  assert(fallbackCycle.slice(16).includes(fallbackCycle[0]));
  report.checks.push("Image bloquée : la pousse SVG grandit et recommence.");
  await open("slow",390,844,"reduce","&entry",true);
  await requireSelector("[data-sprout-growth]");
  assert.equal(await page.$eval("[data-sprout-growth]",n=>n.getAnimations().length),0);
  await open("slow",844,390,"no-preference","&entry");
  await requireSelector(stem);
  const atlasCycle=await page.$eval(stem,async n=>{
    const samples=[];
    for(let i=0;i<50;i++){
      const css=getComputedStyle(n);
      samples.push(css.transform);
      await new Promise(resolve=>setTimeout(resolve,21));
    }
    return samples;
  });
  assert.equal(new Set(atlasCycle.slice(0,23)).size,4);
  assert.equal(new Set(atlasCycle.slice(23,46)).size,4);
  report.checks.push("Image disponible : quatre poses répétées tant que le chargement dure.");
  // Confirm paint, not merely computed styles: sample each of the four
  // half-open frame intervals twice on both sizes of the actual component.
  for (const [variant, blockAtlas, target] of [
    ["entry", false, stem], ["", false, stem], ["entry", true, "[data-sprout-growth]"],
  ]) {
    await open("long",390,844,"no-preference",variant ? "&entry" : "",blockAtlas);
    await requireSelector(target);
    const duration=await page.$eval(target,n=>n.getAnimations()[0].effect.getComputedTiming().duration);
    assert(Math.abs(duration-4*1000/24)<.1,"Quatre poses à 24 images/s");
    const art=await page.$(sprout);
    const frames=[];
    for (let frame=0;frame<8;frame++) {
      await page.$eval(target,async(n,ms)=>{
        const motion=n.getAnimations()[0];
        motion.pause(); motion.currentTime=ms;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      },frame*1000/24+10);
      const png=await art.screenshot({path:resolve(output,`image-${variant||"culture"}-${blockAtlas?"svg":"atlas"}-${frame}.png`)});
      frames.push(await sharp(png).removeAlpha().raw().toBuffer());
    }
    const different=(a,b)=>{ assert.equal(a.length,b.length); let pixels=0;
      for(let i=0;i<a.length;i+=3) if(Math.max(...[0,1,2].map(j=>Math.abs(a[i+j]-b[i+j])))>4)pixels++;
      return pixels/(a.length/3);
    };
    for(let i=0;i<4;i++) {
      for(let j=i+1;j<4;j++) assert(different(frames[i],frames[j])>.025,"Quatre rendus réellement différents");
      assert(different(frames[i],frames[i+4])<.015,"Les mêmes dessins reviennent, à l’antialiasing près");
    }
    report.checks.push(`Captures 390 px : quatre images à 24 i/s, boucle répétée (${variant||"culture"}, ${blockAtlas?"SVG":"atlas"}).`);
  }


  await open("slow",844,390,"no-preference","&warehouse");
  await requireSelector(sprout);
  await requireSelector('[data-grow-isometric]');
  assert.equal(await page.$(sprout),null);
  report.checks.push("Entrepôt : la pousse apparaît pendant la lecture de l’installation.");
  for (const [extra,blocked,element,after] of [["",false,stem,ready],["",true,"[data-sprout-growth]",ready],["&warehouse",true,"[data-sprout-growth]",'[data-grow-isometric]']]) {
    await open("cycle",390,844,"no-preference",extra,blocked);
    await requireSelector(element);
    const samples=await page.$eval(element,async n=>{
      const samples=[],start=performance.now();
      while(n.isConnected && performance.now()-start<3250){
        const css=getComputedStyle(n);
        samples.push({t:performance.now()-start,pose:css.transform});
        await new Promise(resolve=>setTimeout(resolve,21));
      }
      return samples;
    });
    const cycle=(from,to)=>new Set(samples.filter(v=>v.t>=from&&v.t<to).map(v=>v.pose));
    assert(samples.at(-1)?.t>=2900,"Deux cycles observés sans déplacer le temps");
    assert(cycle(0,1020).size===4 && cycle(1020,2040).size===4,"Croissance visible pendant les deux cycles");
    await requireSelector(after);
    assert.equal(await page.$(element),null);
    report.checks.push(`Temps réel : 2 cycles puis disparition (${extra?'compact':'culture'}, ${blocked?'image bloquée':'image chargée'}).`);
  }
  await open("long",390,844);
  await page.waitForFunction(()=>document.querySelector('[data-culture-loader] [role="status"]')?.textContent.includes("plus de temps"),{timeout:14000});
  await page.click("header button");
  await requireSelector("[data-return]");
  assert.equal(await page.$(loader),null);
  report.checks.push("Long : message explicite après 8 s, retour toujours disponible.");
  await open("error",390,844);
  await requireSelector('[data-culture-selection] [role="alert"]');
  assert.equal(await page.$(loader),null);
  await page.click('[data-culture-selection] button');
  await requireSelector(ready);
  assert.equal(await page.evaluate(()=>window.timings.filter(t=>t.route==="bootstrap").length),2);
  report.checks.push("Erreur : message sans animation, Réessayer reprend la lecture une seule fois.");
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
} finally { await browser?.close(); await server.close(); }
