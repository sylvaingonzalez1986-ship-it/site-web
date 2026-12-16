// Exercise the real player culture component with simulated network latency.
import assert from "node:assert/strict";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer, transformWithOxc } from "vite";
import { Launcher } from "chrome-launcher";
import puppeteer from "puppeteer-core";

const root = process.cwd(), output = resolve(root,"output/secondary-loading");
const port = 3471, origin = `http://127.0.0.1:${port}`;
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
    import { KqLivingBedControls } from "/src/components/placard/KqLivingBedControls";
    import { KqMediumWorkbench } from "/src/components/placard/KqMediumWorkbench";
    import { KqOnlineSalesJournal } from "/src/components/placard/KqOnlineSalesJournal";
    import { KqRank } from "/src/components/contest/KqRank";
    const params=new URLSearchParams(location.search), speed=params.get("speed"), error=speed==="error";
    const secondary=params.get("secondary");
    if (secondary) { const real=window.fetch; window.fetch=async (url,options)=>{
      if (!String(url).startsWith("/api/")) return real(url,options);
      await new Promise(resolve=>setTimeout(resolve,1250));
      return Response.json({error:"Lecture temporairement indisponible."},{status:503});
    }; }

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
        const wait=speed==="slow"?({bootstrap:1200,runs:440,warehouse:1000}[route]??0):speed==="long"&&route==="bootstrap"?8600:8;
        await new Promise(resolve=>setTimeout(resolve,wait));
        timing.end=performance.now();
        if(options.signal?.aborted) throw new DOMException("Aborted","AbortError");
        if(route==="bootstrap"&&error&&++attempts===1)return Response.json({error:"Lecture temporairement indisponible."},{status:503});
        if(route==="bootstrap")return Response.json(data);
        if(route==="sales"){await new Promise(resolve=>setTimeout(resolve,1250));return Response.json({receipts:[],nextCursor:null});}
        if(route==="warehouse")return Response.json({state:layout,revision:1,cashCents:10000,stockGrams:0,salesGramsPerDay:0,migrationCreditCents:0,activeRuns:[],activeRun:false});
        if(params.has("warehouse")&&route!=="collection")return Response.json({error:"Service hors périmètre de cet essai."},{status:503});
        if(route==="session"||route==="runs")return Response.json(session);
        return Response.json({entries:[],flowers:[],battles:[],progress:null});
      }};
    function Fixture(){
      const [screen,setScreen]=React.useState("culture");
      if(secondary)return <main className={"shell "+arena.surface}><KqTutorialApiProvider api={api}>{
        secondary==="bed"?<KqLivingBedControls zoneId="zone-01" onPaid={()=>{}} disabled={false}/>:
        secondary==="pots"?<KqMediumWorkbench equipment="pots"/>:
        secondary==="sales"?<KqOnlineSalesJournal revision="test"/>:<KqRank/>
      }</KqTutorialApiProvider></main>;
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
  const loader="[data-culture-loader]", sprout="[data-culture-sprout]", stem="[data-sprout-ready] [data-sprout-image]";
  const ready="[data-culture-view]";
  const open=async(speed,width,height,motion="no-preference",extra="",blockAtlas=false)=>{
    await page?.close();
    page=await browser.newPage();
    page.on("pageerror",error=>errors.push(error.message));
    if(blockAtlas){
      await page.setCacheEnabled(false);
      await page.setRequestInterception(true);
      page.on("request",req=>/culture-sprout-.*-v2\./.test(req.url()) ? req.abort() : req.continue());
    }
    await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:motion}]);
    await page.setViewport({width,height,isMobile:width<1000,hasTouch:width<1000});
    await page.goto(origin+"/?speed="+speed+extra,{waitUntil:"domcontentloaded"});
  };
  const requireSelector=async(sel)=>page.waitForSelector(sel,{visible:true,timeout:14000}).catch(async cause=>{
    console.error("Context",errors,await page.evaluate(()=>document.body.innerText.slice(0,700)));
    throw cause;
  });
  const secondary = [
    ["bed", /Lecture du bac/, null],
    ["pots", /Lecture du matériel/, null],
    ["sales", /Chargement des ventes/, "details summary"],
    ["rank", /Lecture du classement/, 'button[aria-haspopup="dialog"]'],
  ];
  for (const [width,height] of [[390,844],[844,390]]) for (const [key,label,click] of secondary) {
    await open("slow",width,height,"no-preference","&secondary="+key);
    if(click){await requireSelector(click);await page.tap(click);}
    const status='[data-kq-game-loading]';
    await requireSelector(status+" "+sprout);
    assert.match(await page.$eval(status,n=>n.textContent),label);
    await requireSelector(status+" "+stem);
    assert(await page.$eval(status+" "+stem,n=>n.naturalWidth>0));
    assert(await page.$eval(status+" [data-kq-loading-content]", n=>{
      const art=n.firstElementChild.getBoundingClientRect(), label=n.lastElementChild.getBoundingClientRect();
      return label.top>=art.bottom && Math.abs(art.left+art.width/2-label.left-label.width/2)<2;
    }));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    await page.waitForFunction(()=>!document.querySelector("[data-kq-game-loading]"),{timeout:5000});
    if(key==="sales") assert.match(await page.evaluate(()=>document.body.innerText),/Aucune vente/);
    if(key==="rank") assert.match(await page.evaluate(()=>document.body.innerText),/Relevé indisponible/);
    await page.screenshot({path:resolve(output,`suite-${width}-${key}.png`)});
    report.checks.push({key,width,height,label:String(label),result:key==="sales"?"empty":"refused"});
  }
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,"report.json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
} finally { await browser?.close(); await server.close(); }
