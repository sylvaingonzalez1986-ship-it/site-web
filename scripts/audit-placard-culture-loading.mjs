// Exercise the real player culture component with simulated network latency.
import assert from "node:assert/strict";
import sharp from "sharp";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer, transformWithOxc } from "vite";
import { Launcher } from "chrome-launcher";
import puppeteer from "puppeteer-core";

const root = process.cwd(), output = resolve(root,process.env.WEBKIT_MODULE?"output/culture-loading-webkit":"output/culture-loading");
const port = process.env.WEBKIT_MODULE?3453:3452, origin = `http://127.0.0.1:${port}`;
const modules = {
  "next/image": `import React from "react";export default function Image({src,fill,priority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return <img {...props} src={src}/>;}`,
  "next/link": `import React from "react";export const useLinkStatus=()=>({pending:false});export default function Link({prefetch,scroll,replace,...p}){return <a {...p}/>;}`,
  "next/navigation": `export const usePathname=()=>"/arene/placard";export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push:()=>{},replace:()=>{},refresh:()=>{}});`,
  "culture-loading-entry": `
    import React from "react"; import { createRoot } from "react-dom/client";
    import arena from "/src/components/contest/ArenaRetro.module.css";
    import EntryLoading from "/src/app/arene/placard/loading";
    import { KqGameLoading } from "/src/components/placard/KqGameLoading";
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
        const wait=speed==="slow"?({bootstrap:1200,runs:440,warehouse:1000}[route]??0):speed==="long"&&route==="bootstrap"?8600:speed==="cycle"&&(route==="bootstrap"||route==="warehouse")?7500:8;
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
      return <main className={"shell "+arena.surface} data-motion={params.has("motion-off")?"off":undefined}><header><button type="button" onClick={()=>setScreen("retour")}>← Mes cultures</button><strong>Culture</strong></header>
        {params.has("compact")?<KqGameLoading>Chargement en cours…</KqGameLoading>:params.has("entry")?<EntryLoading/>:params.has("warehouse")?<KqTutorialApiProvider api={api}><KqWarehouse embedded onClose={()=>setScreen("retour")}/></KqTutorialApiProvider>:screen==="culture"?<KqTutorialApiProvider api={api}><KanabQuestDicePrototype apiScope="player" viewMode="game" showAdminOperations={false}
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
const errors=[], report={engine:process.env.WEBKIT_MODULE?"WebKit":"Chromium",checks:[],pixels:[]};
let browser, context, page;
try {
  await mkdir(output,{recursive:true});
  await server.listen();
  const nativeWebKit=process.env.WEBKIT_MODULE ? (await import(pathToFileURL(resolve(process.env.WEBKIT_MODULE)).href)).webkit : null;
  browser=nativeWebKit ? await nativeWebKit.launch() : await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
  const loader="[data-culture-loader]", sprout="[data-culture-sprout]", visibleImage="[data-sprout-ready] [data-sprout-image]";
  const ready="[data-culture-view]";
  const open=async(speed,width,height,motion="no-preference",extra="",blockImage=false)=>{
    await page?.close();
    await context?.close();
    if(nativeWebKit){
      context=await browser.newContext({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000,reducedMotion:motion});
      page=await context.newPage();
      if(blockImage)await page.route("**/culture-sprout-*-v2.*",route=>route.abort());
    }else{
      page=await browser.newPage();
      if(blockImage){
        await page.setCacheEnabled(false);
        await page.setRequestInterception(true);
        page.on("request",req=>/culture-sprout-.*-v2\./.test(req.url())?req.abort():req.continue());
      }
      await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:motion}]);
      await page.setViewport({width,height,isMobile:width<1000,hasTouch:width<1000});
    }
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto(origin+"/?speed="+speed+extra,{waitUntil:"domcontentloaded"});
  };
  const requireSelector=async(sel)=>page.waitForSelector(sel,nativeWebKit?{state:"visible",timeout:14000}:{visible:true,timeout:14000}).catch(async cause=>{
    console.error("Context",errors,await page.evaluate(()=>document.body.innerText.slice(0,700)));
    throw cause;
  });
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const diff=(a,b)=>{
    assert.equal(a.length,b.length);
    let pixels=0;
    for(let i=0;i<a.length;i+=3)if(Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>10)pixels++;
    return pixels/(a.length/3);
  };
  const takeFrames=async(name,count)=>{
    const node=await requireSelector(sprout);
    const box=await node.boundingBox();
    assert(box && box.width>=40,"Pousse lisible sur écran étroit");
    const clip={x:Math.floor(box.x),y:Math.floor(box.y),width:Math.floor(box.width),height:Math.floor(box.height)};
    const frames=[];
    const start=Date.now();
    for(let i=0;i<count;i++){
      const buf=await page.screenshot(nativeWebKit?{clip,animations:"allow"}:{clip});
      if(i===0||i===3||i===6||i===9)await writeFile(resolve(output,name+"-"+i+".png"),buf);
      frames.push({time:Date.now()-start,data:await sharp(buf).removeAlpha().raw().toBuffer()});
      await wait([109,157,207][i%3]);
    }
    return frames;
  };
  const assertCentered=async()=>{
    const rects=await page.$eval("[data-kq-loading-content]",root=>{
      const art=root.firstElementChild.getBoundingClientRect(),label=root.lastElementChild.getBoundingClientRect();
      return {delta:Math.abs((art.left+art.width/2)-(label.left+label.width/2)),gap:label.top-art.bottom,overflow:document.documentElement.scrollWidth>innerWidth+1};
    });
    assert(rects.delta<2 && rects.gap>=0 && !rects.overflow,JSON.stringify(rects));
  };
  await open("fast",390,844);
  await requireSelector(ready);
  assert.equal(await page.$(loader),null);
  report.checks.push("Rapide : aucune durée minimale imposée.");
  for(const [width,height] of [[320,640],[390,844],[844,390],[1280,900]]){
    await open("slow",width,height,"no-preference","&compact");
    await requireSelector(visibleImage);
    await assertCentered();
    if(width===390)await page.screenshot({path:resolve(output,"centrage-390.png")});
    report.checks.push(width+" × "+height+" : libellé sous la pousse, axes alignés.");
  }
  for(const [name,extra,blocked,motion] of [
    ["image-native","&compact",false,"no-preference"],
    ["svg-secours","&entry",true,"no-preference"],
    ["mouvement-reduit","&compact",false,"reduce"],
    ["mouvement-coupe","&compact&motion-off",false,"no-preference"],
  ]){
    await open("cycle",390,844,motion,extra,blocked);
    if(blocked)await requireSelector("[data-sprout-fallback]");
    else if(name!=="mouvement-coupe")await requireSelector(visibleImage);
    await assertCentered();
    if(motion==="reduce")assert(await page.$eval("[data-sprout-image]",n=>n.currentSrc.endsWith("/culture-sprout-still-v2.webp")));
    const snapshots=await takeFrames(name,blocked||name==="image-native"?19:6);
    const deltas=snapshots.slice(1).map((next,i)=>diff(snapshots[i].data,next.data));
    if(blocked||name==="image-native"){
      assert(snapshots.at(-1).time>3600,"Observation spontanée sur presque deux cycles");
      assert(deltas.slice(0,8).filter(x=>x>.02).length>=2 && deltas.slice(8).filter(x=>x>.02).length>=2,name+": "+JSON.stringify(deltas));
    }else assert(deltas.every(x=>x<.004),name+": la réduction de mouvement doit être respectée.");
    report.pixels.push({name,tempsMs:snapshots.at(-1).time,variations:deltas.map(x=>Math.round(x*1000)/1000)});
  }
  await open("cycle",390,844,"no-preference","&warehouse");
  await requireSelector(visibleImage);
  await assertCentered();
  await requireSelector("[data-grow-isometric]");
  assert.equal(await page.$(sprout),null);
  report.checks.push("Entrepôt : affichage provisoire puis disparition à la réponse.");
  await open("long",390,844);
  await page.waitForFunction(()=>document.querySelector('[data-culture-loader] [role="status"]')?.textContent.includes("plus de temps"),...(nativeWebKit?[undefined,{timeout:14000}]:[{timeout:14000}]));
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
