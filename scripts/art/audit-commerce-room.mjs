// Isolated render through the same BuildingRoom component and Three.js renderer as production.
// No player session or network requests leave the local fixture. Renders saved as local evidence only.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer, transformWithOxc } from "vite";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
const root=process.cwd(), out=resolve(root,"output/kq-commerce-room");

await mkdir(out,{recursive:true});
const links={"commerce-overview":"view=market&section=overview","commerce-prospect":"view=market&section=prospecting","commerce-boutique":"view=market&section=showcase","commerce-studio":"view=market&section=management&business=brand","commerce-collections":"view=market&section=management&business=merch","communication":"view=market&section=management&business=marketing"};
const ids=Object.keys(links);
const jsx=`import React from "react";import {createRoot} from "react-dom/client";import BuildingRoom from "/src/components/placard/world/BuildingRoom";import {VillageNightContext} from "/src/components/placard/world/VillageNightContext";import '/src/app/globals.css';const params=new URL(location.href).searchParams;const room=params.get("room")||"market",night=location.href.includes("night=1");
function navigate(href){document.body.dataset.destination=href;document.querySelector("output").textContent="Destination sélectionnée : "+href;}
document.addEventListener("click",event=>{const link=event.target.closest("a[data-building-object]");if(link){event.preventDefault();navigate(link.getAttribute("href"))}});
createRoot(document.querySelector("main")).render(<VillageNightContext.Provider value={night}><BuildingRoom id={room} onNavigate={navigate}/></VillageNightContext.Provider>);`;
const html='<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>Intérieurs Kanab Quest</title><style>body{margin:0;background:#f8eed3;color:#19352e}main{max-width:1000px;margin:auto}</style><main></main><output role="status" style="display:block;padding:10px;overflow-wrap:anywhere;max-width:1000px;margin:auto"></output><script type="module" src="/@id/__x00__civic.tsx"></script>';
const server=await createServer({root,configFile:false,envDir:false,cacheDir:resolve(root,"output/kq-commerce-room/cache"),resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom","three"]},optimizeDeps:{include:["react","react-dom","react-dom/client","react/jsx-dev-runtime","react/jsx-runtime","three","three/addons/geometries/RoundedBoxGeometry.js","three/addons/utils/BufferGeometryUtils.js"]},oxc:{jsx:{runtime:"automatic"}},plugins:[{name:"civic-harness",enforce:"pre",configureServer(v){v.middlewares.use((req,res,next)=>{if(!req.url?.startsWith("/?"))return next();res.setHeader("Content-Type","text/html");res.end(html);});},resolveId(id){if(id==="civic.tsx")return "\0civic.tsx";if(id==="next/image")return "\0fixture-image.tsx";}, async load(id){if(id==="\0civic.tsx"||id==="\0fixture-image.tsx")return(await transformWithOxc(id.includes("fixture")?'export default function Image({src, unoptimized, priority, fill, preload, ...props}) { return <img {...props} src={typeof src==="string"?src:src.src}/>; }':jsx,id,{lang:"tsx",jsx:{runtime:"automatic"}})).code;}}],server:{host:"127.0.0.1",port:Number(process.env.COMMERCE_ROOM_PORT||0),hmr:false,watch:null}});
const report=[];
let browser;
const canvasSelector='[data-building-room="market"] canvas[data-live="true"]';
const rootSelector='[data-building-room="market"]';
const sign=id=>`${rootSelector} [data-building-object="${id}"]`;
const href=id=>`/arene/placard?${links[id]}&fromRoom=market`;
const paint=async page=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const highlight=async(page,id)=>page.waitForFunction((id)=>document.querySelector('[data-building-room="market"]').dataset.roomHighlight===id,{timeout:5000},id);
const capture=async (page,canvas)=>{const css=await page.addStyleTag({content:`html,body{background:transparent!important}`});try{await paint(page);return await canvas.screenshot({type:"png",omitBackground:true})}finally{await css.evaluate(node=>node.remove());await css.dispose()}};
const differentPixels=async(a,b)=>{const [rawA,rawB]=await Promise.all([sharp(a).ensureAlpha().raw().toBuffer(),sharp(b).ensureAlpha().raw().toBuffer()]);assert.equal(rawA.length,rawB.length);let count=0;for(let i=0;i<rawA.length;i+=4)if(Math.abs(rawA[i]-rawB[i])+Math.abs(rawA[i+1]-rawB[i+1])+Math.abs(rawA[i+2]-rawB[i+2])>22)count++;return count};
const expectedLinks=async page=>{const values=await page.$$eval(`${rootSelector} a[data-building-object]`,els=>els.map(el=>[el.dataset.buildingObject,el.getAttribute("href"),el.offsetHeight,el.tabIndex]));assert.deepEqual(values.map(([id,path])=>[id,path]),ids.map(id=>[id,href(id)]));assert(values.every(([, ,height,tab])=>height>=44&&tab===0));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));};
const points=async(page,canvas)=>{await canvas.evaluate(node=>node.scrollIntoView({block:"center",behavior:"instant"}));return canvas.evaluate((node,ids)=>{const b=node.getBoundingClientRect(),room=node.closest('[data-building-room]'),out={};for(let row=0;row<32;row++)for(let col=0;col<40;col++){const x=Math.round(b.left+b.width*(col+.5)/40),y=Math.round(b.top+b.height*(row+.5)/32);if(document.elementFromPoint(x,y)!==node)continue;node.dispatchEvent(new PointerEvent("pointermove",{pointerType:"mouse",clientX:x,clientY:y}));const id=room.dataset.roomHover;if(ids.includes(id))(out[id]??=[]).push([x,y])}node.dispatchEvent(new PointerEvent("pointerleave",{pointerType:"mouse"}));return Object.fromEntries(Object.entries(out).map(([id,positions])=>{const center=positions.reduce(([x,y],[a,b])=>[x+a/positions.length,y+b/positions.length],[0,0]);return [id,positions.sort((a,b)=>Math.hypot(a[0]-center[0],a[1]-center[1])-Math.hypot(b[0]-center[0],b[1]-center[1]))[0]]}))},ids)};
if(process.argv.includes("--preview")){
 await server.listen();console.log("http://127.0.0.1:"+server.httpServer.address().port+"/?room=market");
 await new Promise(resolve=>{process.once("SIGINT",resolve);process.once("SIGTERM",resolve)});await server.close();process.exit(0)
}
try{
 await server.listen();const origin="http://127.0.0.1:"+server.httpServer.address().port;
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
 for(const [width,height] of [[320,568],[390,844],[844,390],[1440,1000]]){
   const mobile=width<1000;const page=await browser.newPage(),faults=[];page.on("pageerror",e=>faults.push(e.message));
   await page.setViewport({width,height,deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
   await page.setRequestInterception(true);page.on("request",r=>r.url().startsWith(origin+"/")||r.url().startsWith("data:")?r.continue():r.abort());
   await page.goto(origin+"/?room=market",{waitUntil:"domcontentloaded"});const canvas=await page.waitForSelector(canvasSelector,{visible:true,timeout:60000});
   await expectedLinks(page);await canvas.evaluate(node=>node.scrollIntoView({block:"center",behavior:"instant"}));await paint(page);
   const allPoints=await points(page,canvas);assert.deepEqual(Object.keys(allPoints).sort(),[...ids].sort(),`${width}: each of six real geometry hit targets is reachable at the default angle`);
   const clicked=[];
   for(const id of ids){const [x,y]=allPoints[id];await page.mouse.move(x,y);await highlight(page,id);assert(await page.$eval(sign(id),el=>el.hasAttribute("data-highlighted")));await page.evaluate(()=>delete document.body.dataset.destination);if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);await page.waitForFunction(h=>document.body.dataset.destination===h,{timeout:5000},href(id));clicked.push(id);}
   // A selected pointer/keyboard sign also lights the associated physical object.
   await page.mouse.move(1,1);await page.focus(sign("commerce-overview"));await highlight(page,"commerce-overview");assert(await page.$eval(sign("commerce-overview"),el=>el.hasAttribute("data-highlighted")));
   await page.$eval(sign("commerce-overview"),el=>el.blur());
   const rotate='button[aria-label="Faire pivoter à droite"]';await page.click(rotate);await paint(page);await page.waitForFunction(()=>document.querySelector('[aria-label="Commandes de la scène 3D"] [aria-live="polite"]').textContent.includes('45°'));
   const centred='button[aria-label="Recentrer la scène"]';for(let i=0;i<7;i++)await page.click(rotate);await page.waitForFunction(()=>document.querySelector('[aria-label="Commandes de la scène 3D"] [aria-live="polite"]').textContent.includes('0°'));
   await page.click('button[aria-label="Agrandir le zoom"]');await paint(page);await page.waitForFunction(()=>document.querySelector('[aria-label="Commandes de la scène 3D"] [aria-live="polite"]').textContent.includes('115 %'));await page.click(centred);await paint(page);
   await canvas.evaluate(node=>node.scrollIntoView({block:"center",behavior:"instant"}));const afterReset=await points(page,canvas);assert.deepEqual(Object.keys(afterReset).sort(),[...ids].sort());
   await page.screenshot({path:resolve(out,`market-${width}.png`),fullPage:true});assert.deepEqual(faults,[]);report.push({width,height,clicked,rotated:360,zoomReset:true,overflow:false,faults});console.log(width,clicked.length,"activities, 360° and zoom OK");
   await page.close();
 }
 const poster=await browser.newPage();await poster.setViewport({width:1440,height:1000,deviceScaleFactor:1.5});await poster.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);await poster.setRequestInterception(true);poster.on("request",r=>r.url().startsWith(origin+"/")||r.url().startsWith("data:")?r.continue():r.abort());
 for(const night of [false,true]){
   await poster.goto(origin+"/?room=market&night="+Number(night),{waitUntil:"domcontentloaded"});const canvas=await poster.waitForSelector(canvasSelector,{visible:true,timeout:60000});await canvas.evaluate(node=>node.scrollIntoView({block:"center",behavior:"instant"}));await paint(poster);const base=await capture(poster,canvas);const name=night?"market-night":"market";const save=async(name,buffer)=>{const output=resolve(out,name+".webp");await sharp(buffer).resize({width:920}).webp({quality:85}).toFile(output)};await save(name,base);
   for(const id of ids){await poster.focus(sign(id));await highlight(poster,id);const shown=await capture(poster,canvas);assert(await differentPixels(base,shown)>80,`${id} modifies the real render`);await save("market-"+id+(night?"-night":""),shown);await poster.$eval(sign(id),el=>el.blur());await highlight(poster,"");}
 }
 await poster.close();
 const fallback=await browser.newPage();await fallback.setViewport({width:320,height:568,isMobile:true,hasTouch:true});await fallback.evaluateOnNewDocument(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(context,...args){return ["webgl","webgl2","experimental-webgl"].includes(context)?null:original.call(this,context,...args)}});await fallback.goto(origin+"/?room=market",{waitUntil:"domcontentloaded"});await fallback.waitForSelector(`${rootSelector} canvas[data-live="false"]`);await expectedLinks(fallback);assert.equal(await fallback.$eval('[aria-label="Commandes de la scène 3D"]',el=>el.checkVisibility()),false);await fallback.focus(sign("commerce-prospect"));await highlight(fallback,"commerce-prospect");const bg=await fallback.$eval('[style*="building-rooms"]',node=>getComputedStyle(node).backgroundImage);assert(bg.includes('market-commerce-prospect.webp'));await fallback.close();report.push({fallback:true,width:320,links:ids.length,posterHighlight:true});
}finally{await writeFile(resolve(out,"report.json"),JSON.stringify(report,null,2));await browser?.close();await server.close()}
