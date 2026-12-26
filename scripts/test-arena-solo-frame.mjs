import http from "node:http";
import vm from "node:vm";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
import configLoader from "next/dist/server/config.js";
import {run} from "../src/lib/kq-v8/service.mjs";
const repo=path.resolve(import.meta.dirname,".."), day=process.env.ARENA_DAY??"2026-12-25", now=Date.parse(day+"T12:00:00Z");
const player={owner:"fixture",id:101,name:"Joueur fictif",owned:[1,2,3,4]};
const db={async seed(){return 93287},async get(){return null},async recent(){return []},async entries(){return []},async count(){return 0},async save(){throw Error("unexpected write")}};
const config=await configLoader.default("phase-production-build",repo);
const policy=await config.headers();
const childPath="/kanab-quest/arene-v9/defis-32f4ff92e95f.html";
const childSource=await fs.readFile(path.join(repo,"public",childPath),"utf8");
const profileStart=childSource.indexOf("const BUDDIES=["),profileEnd=childSource.indexOf("],ART=",profileStart);
const engineStart=childSource.indexOf("const KQ=(()=>{"),engineEnd=childSource.indexOf("const $=s=>document.querySelector(s)",engineStart);
const core=vm.runInNewContext(childSource.slice(profileStart,profileEnd)+"];\n"+childSource.slice(engineStart,engineEnd)+";({KQ,D130})",{structuredClone});
const challenge=core.D130.dayChallenge(day);
const winning=core.KQ.options(challenge.g,0).filter(o=>core.D130.evaluate(day,{dice:o.dice,id:o.id,boost:o.boost}).won);
assert(winning.length>0);
const solution=day==="2026-12-25"?{dice:[1,0,2,4],id:36,boost:-1}:winning.find(o=>o.boost!==-1)??winning[0];
assert(core.D130.evaluate(day,{dice:solution.dice,id:solution.id,boost:solution.boost}).won);
const headersFor=(pathname)=>Object.fromEntries(policy.filter(rule=>rule.source==="/(.*)"||rule.source===pathname).flatMap(rule=>rule.headers.map(h=>[h.key,h.value])));
assert.equal(headersFor(childPath)["X-Frame-Options"],"SAMEORIGIN");
assert.equal(headersFor(childPath)["Content-Security-Policy"],"frame-ancestors 'self'");
assert.equal(headersFor("/kanab-quest/arene-v9/defis-a08f6a7f908d.html")["X-Frame-Options"],"SAMEORIGIN");
for(const pathname of ["/","/profil","/arene/placard","/kanab-quest/arene-v9/index.html","/kanab-quest/arene-v9/defis-90c82be880f2.html"]){
 assert.equal(headersFor(pathname)["X-Frame-Options"],"DENY");
}
const posts=[];const mime={".html":"text/html",".js":"application/javascript",".webp":"image/webp",".png":"image/png",".css":"text/css",".woff2":"font/woff2"};
for(const xfo of ["DENY","SAMEORIGIN"]){
const server=http.createServer(async(req,res)=>{
const u=new URL(req.url,"http://127.0.0.1");
const json=(status,x)=>res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(x));
try{
if(u.pathname==="/api/arena/placard/bottes-v10")return json(200,{album:[3,18],foil:[18],available:2});
if(u.pathname==="/api/arena/placard/competition-v8"){if(req.method!=="GET")posts.push(req.method);return json(200,await run(db,player,{action:u.searchParams.get("action")??"board",...(u.searchParams.get("day")?{day:u.searchParams.get("day")}:{})},now))}
if(u.pathname.startsWith("/api/"))return json(404,{error:"fixture"});
const root=path.join(repo,"public"),f=path.join(root,decodeURIComponent(u.pathname));if(!f.startsWith(root+path.sep))return json(404,{error:"fixture"});
res.writeHead(200,{"Content-Type":mime[path.extname(f)]??"application/octet-stream",...(xfo==="DENY"?{"X-Frame-Options":"DENY"}:headersFor(u.pathname))}).end(await fs.readFile(f))
}catch(e){if(!res.headersSent)json(e.status??404,{error:e.message});else res.end()}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
const browser=await puppeteer.launch({executablePath:process.env.ARENA_CHROME,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
const p=await browser.newPage(); await p.emulate({name:"iPhone",userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",viewport:{width:Number(process.env.ARENA_WIDTH??390),height:Number(process.env.ARENA_HEIGHT??844),isMobile:true,hasTouch:true,deviceScaleFactor:1}});
if(process.env.ARENA_REDUCED==="1")await p.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
const errors=[];p.on("console",m=>{if(m.type()==="error")errors.push(m.text())});p.on("pageerror",e=>errors.push(String(e)));
await p.setRequestInterception(true);p.on("request",r=>r.url().startsWith(origin)||r.url().startsWith("data:")?r.continue():r.abort());
const direct=process.env.ARENA_DIRECT==="1";
await p.goto(origin+"/kanab-quest/arene-v9/index.html?vue="+(direct?"defi":"duels"),{waitUntil:"domcontentloaded"});
if(!direct){await p.waitForSelector('[data-act="solo120"]',{timeout:15000}); await p.click('[data-act="solo120"]');}
else await p.waitForSelector("#solo120",{timeout:15000});
await new Promise(r=>setTimeout(r,1500));const child=p.frames().find(f=>f.parentFrame());const result=child?await child.evaluate(()=>({url:location.href,text:document.body?.innerText?.slice(0,1000),buttons:[...document.querySelectorAll("button")].filter(b=>!b.disabled).length})):null;
console.log(JSON.stringify({xfo,result,errors,posts}));if(process.env.ARENA_OUT)await p.screenshot({path:path.join(process.env.ARENA_OUT,"defis-"+xfo+"-"+(process.env.ARENA_WIDTH??390)+(day==="2026-12-25"?"":"-"+day)+".png")});
if(xfo==="DENY"){assert.equal(result?.buttons,0);assert(errors.some(e=>e.includes("X-Frame-Options")))}
if(xfo==="SAMEORIGIN"){
 assert(result?.buttons>0);assert(!result.text.includes("Chargement de la journée"));assert.equal(posts.length,0);assert.deepEqual(errors,[]);
 const art=await child.$$eval(".dailyMaterials130 .artPreview130 img",imgs=>imgs.map(i=>({width:i.naturalWidth,alt:i.alt})));
 assert.equal(art.length,2);assert(art.every(x=>x.width>100));assert.equal(art[0].alt,core.KQ.C[challenge.theme.id][0]);assert.equal(art[1].alt,core.KQ.profile(challenge.theme.buddy).name);
 await child.click('[data-preview130="'+challenge.theme.id+'"]');await child.waitForSelector("#zoom[open]");assert((await child.$eval("#preview",n=>n.textContent)).includes(core.KQ.C[challenge.theme.id][0]));await child.click("#back");
 // Real complete daily challenge through the newly illustrated table.
 const recorder=process.env.ARENA_RECORD?await p.screencast({path:process.env.ARENA_RECORD,fps:30,scale:2}):null;
 const pause=async(ms)=>{if(recorder)await new Promise(r=>setTimeout(r,ms));};await pause(1300);
 let dragged=false;
 for(const [axis,die] of solution.dice.entries()){
  if(!die)continue;
  const fromSelector='[data-dd="'+die+'"]',toSelector='[data-da="'+axis+'"]';
  if(process.env.ARENA_DRAG==="1"&&!dragged){
   const from=await child.$(fromSelector),to=await child.$(toSelector);
   const a=await from.boundingBox(),b=await to.boundingBox();
   assert(a&&b);const x=a.x+a.width/2,y=a.y+a.height/2,xx=b.x+b.width/2,yy=b.y+b.height/2;
   await p.touchscreen.touchStart(x,y);
   for(let i=1;i<=8;i++){await p.touchscreen.touchMove(x+(xx-x)*i/8,y+(yy-y)*i/8);await new Promise(r=>setTimeout(r,19))}
   await p.touchscreen.touchEnd();await child.waitForFunction(sel=>document.querySelector(sel)?.dataset.filled==="true",{},toSelector);
   await new Promise(r=>setTimeout(r,120));dragged=true;
  }else{await child.click(fromSelector);await child.click(toSelector);}
  await pause(650);
 }
 assert.match(await child.$eval(".turnHead130",n=>n.textContent),/3 \/ 3/);
 if(solution.id)await child.click("#paid130");await pause(1000);if(solution.boost!==-1)await child.click('[data-db="'+solution.boost+'"]');assert.equal(await child.$$eval('.goalChip130[data-met="true"]',n=>n.length),challenge.theme.axis===null?1:2);
 if(day==="2026-12-25")assert.match(await child.$eval('[data-da="2"] .delta130',n=>n.textContent),/\+2 effet/);
 if(process.env.ARENA_OUT)await p.screenshot({path:path.join(process.env.ARENA_OUT,"defis-visual-placement-"+(process.env.ARENA_WIDTH??390)+(day==="2026-12-25"?"":"-"+day)+".png")});
 await pause(900);await child.click("#confirm130");await child.waitForFunction(()=>document.querySelector(".outcome130")?.textContent.includes("Objectif réussi"),{timeout:10000});
 assert.match(await child.$eval("#count",n=>n.textContent),/1 \/ 1/);assert.equal(posts.length,0);await pause(2300);await recorder?.stop();
 if(process.env.ARENA_OUT)await p.screenshot({path:path.join(process.env.ARENA_OUT,"defis-visual-success-"+(process.env.ARENA_WIDTH??390)+(day==="2026-12-25"?"":"-"+day)+".png")});
 await child.click("#retry130");assert.match(await child.$eval(".turnHead130",n=>n.textContent),/0 \/ 3/);
 assert.match(await child.$eval("#count",n=>n.textContent),/1 \/ 1/);
 await child.click("#tab130-guide");assert(await child.$eval("#art img",n=>n.naturalWidth>0));
 await child.click("#tab130-daily");
 await child.click("#hint130");assert.match(await child.$eval("#hint130",b=>b.textContent),/Masquer/);
 await child.click("#tab130-missions");assert.match(await child.evaluate(()=>document.body.innerText),/Missions/);assert(await child.$$eval(".masteryGrid130 img",nodes=>nodes.some(n=>n.naturalWidth>0)));if(process.env.ARENA_OUT)await p.screenshot({path:path.join(process.env.ARENA_OUT,"defis-visual-missions-"+(process.env.ARENA_WIDTH??390)+".png")});
 await p.click("#solo120 > div > button");await p.waitForFunction(()=>!document.querySelector("#solo120"));assert.equal(posts.length,0);
 // A second origin must still be refused even for the permitted child.
 const external=http.createServer((req,res)=>res.writeHead(200,{"Content-Type":"text/html"}).end('<iframe src="'+origin+childPath+'"></iframe>'));
 await new Promise(r=>external.listen(0,"127.0.0.1",r));
 try{
  const alien=await browser.newPage(), denied=[];
  alien.on("console",m=>denied.push(m.text()));
  await alien.goto("http://127.0.0.1:"+external.address().port,{waitUntil:"load"});
  await alien.waitForFunction(()=>document.querySelector("iframe"));
  await new Promise(r=>setTimeout(r,500));
  assert(denied.some(m=>/frame-ancestors|X-Frame-Options/.test(m)),"cross-origin iframe must be refused");
  console.log("Cross-origin framing refused; same-origin challenge, hint, missions and return passed.");
  await alien.close();
 }finally{await new Promise(r=>external.close(r))}

}
}finally{await browser.close();await new Promise(r=>server.close(r))}
}
