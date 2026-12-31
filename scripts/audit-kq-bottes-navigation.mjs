/** Browser regression for the real static Bottes entry. All requests stay local and read-only. */
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,mkdir} from "node:fs/promises";
import {resolve,extname} from "node:path";
import {Launcher} from "chrome-launcher";
import puppeteer from "puppeteer-core";
const root=resolve("public"), out=resolve(process.env.ARENA_OUT||"output/kq-bottes-navigation");
await mkdir(out,{recursive:true});
const entry="/kanab-quest/bottes-v10/index.html";
const state={album:[34],foil:[],pack:[34,34,34,34,34],available:2,compensation:1,days:2,weekPacks:1,copies:4,protect:false,nextId:"11111111-2222-4333-8444-000000000001",nextKind:"replay",isNew:[true,false,false,false,false],gift:-1};
let code=200, mutations=0;
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,"http://localhost");
  if(req.method!=="GET"){mutations++;res.writeHead(405);res.end();return}
  if(url.pathname==="/api/arena/placard/bottes-v10"){res.writeHead(code,{"Content-Type":"application/json"});res.end(JSON.stringify(code===200?state:{error:"Test"}));return}
  if(url.pathname==="/arene/placard"){res.writeHead(200,{"Content-Type":"text/html"});res.end('<h1>Destination témoin</h1><a href="'+entry+'">Mes cartes</a>');return}
  if(url.pathname==="/compte/connexion"){res.writeHead(200,{"Content-Type":"text/html"});res.end("<h1>Connexion témoin</h1>");return}
  try{
    const path=resolve(root,"."+url.pathname);
    if(!path.startsWith(root+"/"))throw new Error("Outside public");
    const mime={".html":"text/html",".css":"text/css",".js":"application/javascript",".webp":"image/webp",".woff2":"font/woff2"}[extname(path)]||"application/octet-stream";
    const body=await readFile(path);res.writeHead(200,{"Content-Type":mime});res.end(body);
  }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
 for(const [w,h] of [[320,640],[390,844],[844,390],[1440,900]]){
  const context=await browser.createBrowserContext(), page=await context.newPage(), errors=[];
  page.on("pageerror",error=>errors.push(String(error)));
  await page.setViewport({width:w,height:h,isMobile:w<1000,hasTouch:w<1000});
  await page.setRequestInterception(true);
  page.on("request",r=>r.url().startsWith(origin+"/")?r.continue():r.abort());
  const exit=async(expected,label,tab=null)=>{
   await page.waitForSelector('[data-a="exit"]',{visible:true});
   const target=await page.$('[data-a="exit"]');
   assert.equal(await target.evaluate(el=>el.textContent),label);
   assert.ok(await target.evaluate(el=>el.getBoundingClientRect().height>=44));
   await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),target.click()]);
   assert.equal(new URL(page.url()).searchParams.get("view"),expected);
   assert.equal(new URL(page.url()).searchParams.get("tab"),tab);
  };
  await page.goto(origin+"/arene/placard?view=competition");
  await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),page.click("a")]);
  await page.waitForSelector(".home .collectionExit");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
  assert.equal(await page.$eval("h1",el=>el.textContent),"Bottes du Chanvrier");
  await page.waitForFunction(()=>[...document.images].every(img=>img.complete&&img.naturalWidth>0));
  await page.screenshot({path:resolve(out,`packs-${w}.png`)});
  await exit("competition","Retour à l’Arène");
  await page.goBack({waitUntil:"domcontentloaded"});
  assert.equal(new URL(page.url()).searchParams.get("view"),"competition");
  for(const [query,view,label] of [["?vue=album","competition","Retour à l’Arène"],["?origine=maison&vue=album","shop","Retour à la Capitainerie"],["?origine=https%3A%2F%2Fexample.com","competition","Retour à l’Arène"]]){
   await page.goto(origin+entry+query);
   await exit(view,label);
  }
  await page.goto(origin+entry+"?origine=maison&vue=album&retour=collection");
  await page.waitForSelector('[data-a="try-32"]');
  assert.equal(await page.$eval('[data-a="try-32"] em',e=>e.textContent),"Hors album");
  assert.equal(await page.$eval('[data-a="try-34"] em',e=>e.textContent),"En album");
  assert.match(await page.$eval('.hint',e=>e.textContent),/stock du Quartier est séparé/);
  await page.click('[data-a="try-32"]');await page.waitForSelector('.practice');
  assert.match(await page.$eval('.practice',e=>e.innerText),/Jouable hors album/);
  await page.click('[data-a="back"]');await page.waitForSelector('[data-a="try-32"]');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
  await exit("shop","Retour à la Capitainerie","collection");
  await page.goto(origin+entry+"?retour=collection");
  await exit("competition","Retour à l’Arène");
  code=401;
  await page.goto(origin+entry+"?origine=maison&vue=album&retour=collection#lot="+state.nextId);
  await page.waitForSelector('[data-a="login"]');
  await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),page.click('[data-a="login"]')]);
  const next=new URL(new URL(page.url()).searchParams.get("next"),origin);
  assert.equal(next.searchParams.get("origine"),"maison");assert.equal(next.searchParams.get("vue"),"album");assert.equal(next.searchParams.get("retour"),"collection");assert.equal(next.hash,"#lot="+state.nextId);
  code=503;await page.goto(origin+entry);await exit("competition","Retour à l’Arène");code=200;
  assert.deepEqual(errors,[]);await context.close();
  console.log(`${w}×${h}: retour Arène/album/Maison, historique, origine inconnue, connexion et panne (0 mutation)`);
 }
 assert.equal(mutations,0);
}finally{await browser.close();await new Promise(r=>server.close(r))}
