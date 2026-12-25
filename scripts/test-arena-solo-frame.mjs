import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
import configLoader from "next/dist/server/config.js";
import {run} from "../src/lib/kq-v8/service.mjs";
const repo=path.resolve(import.meta.dirname,".."), day="2026-12-25", now=Date.parse(day+"T12:00:00Z");
const player={owner:"fixture",id:101,name:"Joueur fictif",owned:[1,2,3,4]};
const db={async seed(){return 93287},async get(){return null},async recent(){return []},async entries(){return []},async count(){return 0},async save(){throw Error("unexpected write")}};
const config=await configLoader.default("phase-production-build",repo);
const policy=await config.headers();
const childPath="/kanab-quest/arene-v9/defis-a08f6a7f908d.html";
const headersFor=(pathname)=>Object.fromEntries(policy.filter(rule=>rule.source==="/(.*)"||rule.source===pathname).flatMap(rule=>rule.headers.map(h=>[h.key,h.value])));
assert.equal(headersFor(childPath)["X-Frame-Options"],"SAMEORIGIN");
assert.equal(headersFor(childPath)["Content-Security-Policy"],"frame-ancestors 'self'");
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
const p=await browser.newPage(); await p.emulate({name:"iPhone",userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",viewport:{width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1}});
const errors=[];p.on("console",m=>{if(m.type()==="error")errors.push(m.text())});p.on("pageerror",e=>errors.push(String(e)));
await p.setRequestInterception(true);p.on("request",r=>r.url().startsWith(origin)||r.url().startsWith("data:")?r.continue():r.abort());
await p.goto(origin+"/kanab-quest/arene-v9/index.html?vue=duels",{waitUntil:"domcontentloaded"});
await p.waitForSelector('[data-act="solo120"]',{timeout:15000}); await p.click('[data-act="solo120"]');
await new Promise(r=>setTimeout(r,1500));const child=p.frames().find(f=>f.parentFrame());const result=child?await child.evaluate(()=>({url:location.href,text:document.body?.innerText?.slice(0,1000),buttons:[...document.querySelectorAll("button")].filter(b=>!b.disabled).length})):null;
console.log(JSON.stringify({xfo,result,errors,posts}));if(process.env.ARENA_OUT)await p.screenshot({path:path.join(process.env.ARENA_OUT,"defis-"+xfo+".png")});
if(xfo==="DENY"){assert.equal(result?.buttons,0);assert(errors.some(e=>e.includes("X-Frame-Options")))}
if(xfo==="SAMEORIGIN"){
 assert(result?.buttons>0);assert(!result.text.includes("Chargement de la journée"));assert.equal(posts.length,0);assert.deepEqual(errors,[]);
 await child.click("#hint130");assert.match(await child.$eval("#hint130",b=>b.textContent),/Masquer/);
 await child.click("#tab130-missions");assert.match(await child.evaluate(()=>document.body.innerText),/Missions/);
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
