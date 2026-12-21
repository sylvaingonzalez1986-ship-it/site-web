// Lance un serveur local avec parties fictives et le vrai moteur de championnat.
// Playwright installé séparément : ARENA_PLAYWRIGHT=/chemin/playwright/index.mjs.
// ARENA_ENGINE=webkit pour WebKit, ARENA_OUT pour les captures.
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import {pathToFileURL} from "node:url";
const repo=process.cwd();
const {run}=await import(pathToFileURL(path.join(repo,"src/lib/kq-v8/service.mjs")));
const {default:K}=await import(pathToFileURL(path.join(repo,"src/lib/kq-v8/moteur.mjs")));
const out=process.env.ARENA_OUT, day="2026-12-21", now=Date.parse(day+"T12:00:00Z");
const states=new Map(),posts=[], chosen=[1,2,3,4], fixture={one:[1],two:[1,2],three:[1,2,3],four:chosen,zero:[],rival:[4]};
const owners=Object.keys(fixture).map((tag,index)=>[tag,{owner:tag,id:index+100,name:"Joueur fictif "+tag,owned:fixture[tag]}]);
const me=new Map(owners);
const db={
 async seed(){return 93287},
 async get(owner,d){return structuredClone(states.get(owner+d)??null)},
 async recent(owner){return ({one:[1,1],two:[2,1],three:[3,2],four:[3,2]})[owner]??[]},
 async entries(d){return [...states.values()].filter(x=>x.day===d&&x.entry).map(x=>x.entry)},
 async count(d){return (await this.entries(d)).length},
 async save(owner,d,expected,state,entry){const old=states.get(owner+d);if((old?.revision??null)!==expected||old?.entry)return false;states.set(owner+d,structuredClone({owner,day:d,revision:expected===null?0:expected+1,state,entry}));return true}
};
const mime={".html":"text/html",".js":"application/javascript",".webp":"image/webp",".png":"image/png",".css":"text/css",".woff2":"font/woff2"};
const send=(res,status,x)=>res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(x));
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1");
 const player=me.get(req.headers["x-fixture-arena"]);
 try{
 if(u.pathname==="/api/arena/placard/bottes-v10")return send(res,player?200:401,{album:[3,18],foil:[18],available:2});
 if(u.pathname==="/api/arena/placard/competition-v8"){
  if(!player)return send(res,401,{error:"Connecte-toi à ton compte Kanab Quest"});
  let c={action:u.searchParams.get("action")??"board",...(u.searchParams.get("day")?{day:u.searchParams.get("day")}:{})};
  if(req.method==="POST"){let s="";for await(const part of req)s+=part;c=JSON.parse(s);posts.push({owner:player.owner,...c});}
  return send(res,200,await run(db,player,c,now));
 }
 const root=path.join(repo,"public");
 const filename=path.join(root,decodeURIComponent(u.pathname));
 if(!filename.startsWith(root+path.sep))return send(res,404,{error:"Fichier hors fixture"});
 const contents=await fs.readFile(filename);
 res.writeHead(200,{"Content-Type":mime[path.extname(filename)]??"application/octet-stream"}).end(contents);
 }catch(e){if(!res.headersSent)send(res,e.status??404,{error:e.message});}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port, pageurl=origin+"/kanab-quest/arene-v9/index.html";
const engine=process.env.ARENA_ENGINE||"chromium";
const {chromium,webkit,devices}=await import(process.env.ARENA_PLAYWRIGHT||"playwright");
const browser=await (engine==="webkit"?webkit:chromium).launch(process.env.ARENA_CHROME?{executablePath:process.env.ARENA_CHROME}:{});
const sel=a=>'[data-act="'+a+'"]',field=k=>'[data-prep9="'+k+'"]';
async function boot(view,tag,w=390,h=844){
 const touch=w<1000;
 const ctx=await browser.newContext({...touch&&devices["iPhone 13"],viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,locale:"fr-FR",extraHTTPHeaders:{"X-Fixture-Arena":tag}});
 await ctx.route("**/*",route=>route.request().url().startsWith(origin+"/")?route.continue():route.abort());
 const p=await ctx.newPage(),errors=[];
 p.on("pageerror",e=>errors.push(String(e)));
 await p.goto(pageurl+(view?"?vue="+view:""));
 return {ctx,p,errors,w,touch}
}
async function press(x,a){
 const b=x.p.locator(sel(a));
 if(x.touch)await b.tap();else {await b.focus();await b.press("Enter")}
}
const waitText=(x,t)=>x.p.getByText(t,{exact:false}).first().waitFor({state:"visible"});
const choose=(x,k,n)=>x.p.locator(field(k)).selectOption(String(n));
const prep= x=>x.p.locator("section.prep9").waitFor();
const notWide = x=>x.p.evaluate(()=>document.documentElement.scrollWidth <= document.documentElement.clientWidth+1);
const lay=x=>x.p.locator(".table.play7").waitFor();
const reveal=x=>x.p.locator(".table.revealed").waitFor();
const sleep=()=>new Promise(r=>setTimeout(r,325));
async function snap(x,name){
 if(!out)return;
 await x.p.waitForFunction(()=>[...document.querySelectorAll(".prep9 img")].filter(i=>i.getClientRects().length).every(i=>i.complete&&i.naturalWidth>0));
 await x.p.screenshot({path:path.join(out,engine+"-"+name+".png")})
}
const tap=async(x,a)=>{await sleep();await press(x,a)};
const turn=async(x,local,last)=>{
 if(local){await tap(x,"see");await lay(x)}
 await tap(x,"lock");
 if(local){await tap(x,"see");await lay(x);await tap(x,"lock")}
 await reveal(x);
 if(!last){await tap(x,"next");if(!local)await lay(x)}
};
const expectFalse=async l=>assert.equal(await l.count(),0);
const runtime=x=>x.p.evaluate(()=>({buddies:g.buddies,skills:g.skills,decks:g.decks,at:g.at}));
try{
 const sizes=engine==="webkit"?[[390,844]]:[[320,740],[390,844],[844,390],[1440,900]];
 for(const [w,h] of sizes){
  const x=await boot("duel-local","four",w,h);
  await prep(x);await waitText(x,"Préparer le joueur 1");
  await choose(x,"buddy",2);
  assert.equal(await x.p.locator(field("buddy")).inputValue(),"2");
  await x.p.locator(".prep9-cards summary").click();
  const first=K.stages[0][1].find(n=>n!==K.models[0][1][0]);
  await choose(x,"card0",first);
  assert.equal(await x.p.evaluate(()=>document.activeElement?.dataset.prep9),"card0");
  assert(await notWide(x));
  if(w===390)await snap(x,"joueur-1");
  await tap(x,"prepConfirm9");await waitText(x,"Préparer le joueur 2");
  await choose(x,"buddy",4);
  const power=K.pool(4).at(-1);await choose(x,"skill",power);
  await press(x,"prepBack9");await waitText(x,"Préparer le joueur 1");
  assert.equal(await x.p.locator(field("buddy")).inputValue(),"2");
  await tap(x,"prepConfirm9");await waitText(x,"Préparer le joueur 2");
  assert.equal(await x.p.locator(field("buddy")).inputValue(),"4");
  if(w===390)await snap(x,"joueur-2");
  await tap(x,"prepConfirm9");
  const started=await runtime(x);
  assert.deepEqual(started.buddies,[2,4]);assert.equal(started.skills[1],power);assert.equal(started.decks[0][0],first);
  for(let i=0;i<6;i++)await turn(x,true,i===5);
  assert(await notWide(x));assert.deepEqual(x.errors,[]);
  assert.equal(posts.length,0);
  console.log(engine,"DUEL",w,h,"J1 2 · J2 4, six étapes, zéro écriture");
  await x.ctx.close();
 }
 for(const [tag,available] of [["zero",0],["one",1],["two",1],["three",1],["four",2]]){
  const x=await boot("",tag);
  await tap(x,"cup");await prep(x);
  await waitText(x,available+" disponible"+(available===1?"":"s")+" sur "+fixture[tag].length);
  if(!available)await expectFalse(x.p.locator(sel("prepConfirm9")));
  else{
   const ds=await x.p.locator(field("buddy")).locator("option:disabled").allTextContents();
   if(tag==="three"||tag==="four")assert(ds.filter(t=>t.includes("Au repos")).length===2);
   if(tag==="three"){
    assert.equal(await x.p.locator(field("buddy")).inputValue(),"0");
    await expectFalse(x.p.locator(sel("prepConfirm9")));
    await choose(x,"buddy",1);
    assert.equal(await x.p.locator(sel("prepConfirm9")).count(),1);
   }
  }
  assert.equal(posts.length,0);
  if(tag==="three")await snap(x,"rotation");
  await x.ctx.close();
 }
 const solo=await boot("entrainement","three");
 await tap(solo,"solo");await prep(solo);await choose(solo,"buddy",3);
 await press(solo,"prepBack9");await waitText(solo,"Contre l’ordinateur");
 await tap(solo,"solo");await prep(solo);await choose(solo,"buddy",2);
 await tap(solo,"prepConfirm9");await lay(solo);
 assert.equal((await runtime(solo)).buddies[0],2);
 for(let i=0;i<6;i++)await turn(solo,false,i===5);
 assert.equal(posts.length,0); assert.deepEqual(solo.errors,[]);await solo.ctx.close();
 const ranked=await boot("","four");
 await tap(ranked,"cup");await prep(ranked);
 await choose(ranked,"buddy",4);
 const power=K.pool(4).at(-1);
 await choose(ranked,"skill",power);
 await ranked.p.locator(".prep9-cards summary").click();
 const card=K.stages[0][1].find(n=>n!==K.models[0][1][0]);await choose(ranked,"card0",card);
 await tap(ranked,"prepConfirm9");await lay(ranked);
 assert.equal(posts.length,1);assert.equal(posts[0].buddie,4);assert.equal(posts[0].skill,power);assert.equal(posts[0].deck[0],card);
 await tap(ranked,"lock");await reveal(ranked);
 await ranked.p.reload();await lay(ranked);
 const resumed=await runtime(ranked);assert.equal(resumed.at,1);assert.equal(resumed.buddies[0],4);assert.equal(resumed.skills[0],power);assert.equal(resumed.decks[0][0],card);
 for(let i=1;i<6;i++){
  await tap(ranked,"lock");
  if(i<5){await reveal(ranked);await tap(ranked,"next");await lay(ranked);}
 }
 await waitText(ranked,"En attente du premier adversaire");
 assert.equal(posts.filter(p=>p.action==="start").length,1);assert.equal(posts.filter(p=>p.action==="step").length,6);
 assert.deepEqual(ranked.errors,[]);
 await ranked.ctx.close();
 console.log(engine,"CLASSÉ/ENTRAÎNEMENT: rotation, annulation, choix effectifs, six étapes, reprise, un départ classé");
}finally{await browser.close();await new Promise(r=>server.close(r));}
