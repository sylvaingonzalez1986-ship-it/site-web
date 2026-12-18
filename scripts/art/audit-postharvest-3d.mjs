import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer, transformWithOxc } from "vite";
import puppeteer from "puppeteer-core";
const phase=process.argv[2]||"before", root=process.cwd();
const out=resolve(root,"output/kq-postharvest",phase);
await mkdir(out,{recursive:true});
const ids=["drying","storage"];
const primary={drying:"drying-controls",storage:"storage-controls"};
const jsx=`import React from "react";import {createRoot} from "react-dom/client";import BuildingRoom from "/src/components/placard/world/BuildingRoom";import '/src/app/globals.css'; import {createKqWarehouseStarter} from "/src/lib/kanab-quest-warehouse";import {getKqPostHarvestRoomView} from "/src/lib/kanab-quest-post-harvest-room";const room=new URL(location.href).searchParams.get("room")||"drying";
const state={...createKqWarehouseStarter(), storageClimateCode:"SIM-STORAGE-CLIMATE-02"};
const request=window.fetch.bind(window);
window.fetch=(url,options)=>String(url).includes("/warehouse?layout=")?Promise.resolve(Response.json(getKqPostHarvestRoomView(state,room))):request(url,options);
createRoot(document.querySelector("main")).render(<BuildingRoom id={room} onNavigate={href=>document.body.dataset.destination=href}/>);`;
const html='<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>Intérieurs Kanab Quest</title><style>body{margin:0;background:#f8eed3;color:#19352e}main{max-width:1000px;margin:auto}</style><main></main><script type="module" src="/@id/__x00__civic.tsx"></script>';
const server=await createServer({root,configFile:false,envDir:false,cacheDir:resolve(root,"output/kq-postharvest/cache"),resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom","three"]},optimizeDeps:{include:["react","react-dom","react-dom/client","react/jsx-dev-runtime","react/jsx-runtime","three","three/addons/geometries/RoundedBoxGeometry.js","three/addons/utils/BufferGeometryUtils.js"]},oxc:{jsx:{runtime:"automatic"}},plugins:[{name:"civic-harness",enforce:"pre",configureServer(v){v.middlewares.use((req,res,next)=>{if(!req.url?.startsWith("/?"))return next();res.setHeader("Content-Type","text/html");res.end(html);});},resolveId(id){if(id==="civic.tsx")return "\0civic.tsx";if(id==="next/image")return "\0fixture-image.tsx";}, async load(id){if(id==="\0civic.tsx"||id==="\0fixture-image.tsx")return(await transformWithOxc(id.includes("fixture")?'export default function Image({src, unoptimized, priority, fill, preload, ...props}) { return <img {...props} src={typeof src==="string"?src:src.src}/>; }':jsx,id,{lang:"tsx",jsx:{runtime:"automatic"}})).code;}}],server:{host:"127.0.0.1",port:0,hmr:false,watch:null}});
const report=[];
let browser;
try {
 await server.listen();
 const origin="http://127.0.0.1:"+server.httpServer.address().port;
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/tmp/kq-chrome/chrome-headless-shell-linux64/chrome-headless-shell",headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
 for(const [width,height] of [[320,568],[390,844]]){
  const page=await browser.newPage();
  const faults=[];
  page.on("pageerror",error=>faults.push(error.message));
  await page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await page.setRequestInterception(true);
  page.on("request",r=>r.url().startsWith(origin+"/")||r.url().startsWith("data:")?r.continue():r.abort());
  for(const id of ids){
    await page.goto(origin+"/?room="+id,{waitUntil:"domcontentloaded"});
    await page.waitForSelector('a[data-building-object^="postharvest:"]',{timeout:25000});
    await page.waitForSelector('canvas[data-live="true"]',{visible:true,timeout:60000});
    const canvas=await page.$('canvas[data-live="true"]');
    await canvas.evaluate(el=>el.scrollIntoView({block:"center"}));
    await new Promise(r=>setTimeout(r,500));
    await canvas.screenshot({path:resolve(out,`${id}-${width}.png`)});
    await page.$('button[data-room-more]').then(async disclosure=>{if(disclosure&&await disclosure.isVisible()&&await disclosure.evaluate(el=>el.getAttribute("aria-expanded")==="false"))await disclosure.tap();});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
    const links=await page.$$eval("a[data-building-object]",els=>els.map(el=>[el.dataset.buildingObject,el.getAttribute("href")]));
    assert(links.length>=2);
    assert(links.every(([,href])=>href.endsWith("&fromRoom="+id)));
    const verified=[];
    if(phase==="after"){
      await page.focus("[data-building-room]");
      for(let n=0;n<28&&verified.length<links.length;n++){
        await page.keyboard.press("Tab");
        const key=await page.evaluate(()=>document.activeElement?.matches(":focus-visible")?document.activeElement.dataset.buildingObject:null);
        if(key&&!verified.includes(key))verified.push(key);
      }
      assert.equal(verified.length,links.length,"Navigation Tab visible : "+id);
      await canvas.evaluate(el=>el.scrollIntoView({block:"center"}));
      const b=await canvas.boundingBox();
      const equipment=links.find(([key])=>key.startsWith("postharvest:"))?.[0];
      assert(equipment);
      for (const target of [primary[id],equipment]) {
        const expected=links.find(([key])=>key===target)?.[1];
        assert(expected);
        let matched=false;
        search: for(let y=21;y<87;y+=3) for(let x=14;x<89;x+=3){
          const px=b.x+b.width*x/100,py=b.y+b.height*y/100;
          await page.mouse.move(px,py);
          if(await page.$eval("[data-building-room]",node=>node.dataset.roomHover)===target){
            await page.evaluate(()=>delete document.body.dataset.destination);
            await page.touchscreen.tap(px,py);
            const chosen=await page.waitForFunction(href=>document.body.dataset.destination===href,{timeout:1300},expected).catch(()=>null);
            if(chosen){matched=true;break search;}

          }
        }
        assert(matched,`${id}: ${target} non trouvé sur le vrai canvas à ${width}px`);
      }
    }
    assert.deepEqual(faults,[]);
    report.push({id,width,height,links,keyboard:verified,tap:phase==="after"?[primary[id],links.find(([key])=>key.startsWith("postharvest:"))?.[0]]:undefined});
    console.log(phase,id,width,links.length,"OK");
  }
  await page.close();
 }
} finally {await writeFile(resolve(out,"rapport.json"),JSON.stringify(report,null,2));await browser?.close();await server.close();}
