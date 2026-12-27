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
process.env.KQ_BUDDIE_SIGNATURE_FIRST_DAY=day;
const states=new Map(),posts=[], chosen=[1,2,3,4], fixture={one:[1],two:[1,2],three:[1,2,3],four:chosen,zero:[],rival:[4],lots:Array.from({length:44},(_,i)=>i+1),legacy:chosen};
const owners=Object.keys(fixture).map((tag,index)=>[tag,{owner:tag,id:index+100,name:"Joueur fictif "+tag,owned:fixture[tag]}]);
const me=new Map(owners);
const db={
 async seed(){return 93287},
 async get(owner,d){return structuredClone(states.get(owner+d)??null)},
 async recent(owner){return ({one:[1,1],two:[2,1],three:[3,2],four:[3,2],lots:[44,43]})[owner]??[]},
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
 if(u.pathname==="/arene/placard"&&u.searchParams.get("view")==="competition")return res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end("<h1>Accueil fictif de l’Arène</h1>");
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
 p.setDefaultTimeout(18000);
 p.on("pageerror",e=>errors.push(String(e)));
 await p.goto(pageurl+(view?"?vue="+view:""));
 return {ctx,p,errors,w,touch}
}
async function press(x,a){
 const b=x.p.locator(sel(a));
 if(x.touch)await b.tap();else {await b.focus();await b.press("Enter")}
}
const waitText=(x,t)=>x.p.getByText(t,{exact:false}).first().waitFor({state:"visible"});
const value=(x,k)=>x.p.locator(field(k)+' [aria-pressed="true"]').getAttribute('data-prep-choice');
const choice=(x,k,n)=>x.p.locator(field(k)+' [data-prep-choice="'+n+'"]');
const choose=async(x,k,n)=>{
 const button=choice(x,k,n);
 if(x.touch)await button.tap();else {await button.focus();await button.press("Enter");}
 assert.equal(await value(x,k),String(n));
};
const openCards=x=>x.p.locator(".prep9-cards summary").click();
const assertLayout=async x=>{
 assert.equal(await x.p.locator("section.prep9 select").count(),0);
 assert.equal(await x.p.locator(".prep9-step .prep9-rail").count(),6);
 assert.deepEqual(await x.p.locator(".prep9-step h3").allTextContents(),K.stages.map(([label],i)=>(i+1)+". "+label));
};
const assertCardEffects = async x => {
 await x.p.evaluate(async()=>document.fonts.load('500 14px S'));
 const effects = await x.p.locator(".prep9-step").evaluateAll(steps=>steps.map((step,i)=>({
  rows: [...step.querySelectorAll("button[data-prep-choice]")].map(card=>{
   const note=card.querySelector(".prep9-card-effect"),img=card.querySelector("img");
   const bounds=card.getBoundingClientRect(),txt=note?.getBoundingClientRect(),picture=img?.getBoundingClientRect();
   const range=document.createRange();if(note)range.selectNodeContents(note);
   const lines=[...range.getClientRects()];
   const fits=Boolean(txt&&picture&&txt.left>=picture.right&&txt.right<=bounds.right&&txt.bottom<=bounds.bottom&&
    lines.length&&lines.every(line=>line.left>=txt.left-1&&line.right<=txt.right+1&&line.bottom<=bounds.bottom)&&
    picture.width>=79&&parseFloat(getComputedStyle(note).fontSize)>=13);
   return {id:Number(card.dataset.prepChoice),text:note?.textContent,fits,native:explanation(Number(card.dataset.prepChoice))};
  }),
  detached: Boolean(step.querySelector("p,[data-prep-summary='card"+i+"']")),
 })));
 assert.equal(effects.length,6);
 for(let stage=0;stage<effects.length;stage++){
  const {rows,detached}=effects[stage];
  assert.equal(detached,false);
  assert.deepEqual(rows.map(row=>row.id),K.stages[stage][1]);
  for(const row of rows){
   assert.equal(row.text,row.native);
   assert(row.fits,"Illustration ou effet tronqué : carte "+row.id+" à "+x.w+" px");
  }
 }
 assert.equal(effects[5].rows[0].text,"+0,3 pt de terpènes et −5 g. Il faut un dé en Rendement.");
 assert.match(effects[1].rows.find(row=>row.id===37).text,/plus petit dé.*égalité/);
};
const prep= x=>x.p.locator("section.prep9").waitFor();
const notWide = x=>x.p.evaluate(()=>document.documentElement.scrollWidth <= document.documentElement.clientWidth+1);
const lay=x=>x.p.locator(".table.play7").waitFor();
const reveal=x=>x.p.locator(".table.revealed").waitFor();
const sleep=()=>new Promise(r=>setTimeout(r,325));
async function snap(x,name){
 if(!out)return;
 await x.p.evaluate(async()=>{
  const visible=[...document.querySelectorAll(".prep9 img")].filter(i=>{
   const rect=i.getBoundingClientRect(),rail=i.closest(".prep9-rail")?.getBoundingClientRect();
   return rect.width>0&&rect.height>0&&rect.bottom>0&&rect.top<innerHeight&&(!rail||rect.right>rail.left&&rect.left<rail.right);
  });
  await Promise.all(visible.map(i=>i.decode()));
 });
 await x.p.screenshot({path:path.join(out,engine+"-"+name+".png")})
}
async function decodeStageCards(x,i){
 const rail=x.p.locator(field("card"+i));
 await rail.scrollIntoViewIfNeeded();
 const count=await rail.evaluate(async root=>{
  const bounds=root.getBoundingClientRect();
  const images=[...root.querySelectorAll("img")].filter(img=>{
   const r=img.getBoundingClientRect();
   return r.right>bounds.left&&r.left<bounds.right
  });
  await Promise.all(images.map(img=>img.decode()));
  return images.filter(img=>img.complete&&img.naturalWidth>0).length;
 });
 assert(count>0,"Aucune illustration décodée à l’étape "+(i+1));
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
const confirmDisabled=async x=>{const b=x.p.locator(sel("prepConfirm9"));assert.equal(await b.isVisible(),true);assert.equal(await b.isDisabled(),true);assert.equal(await b.getAttribute("aria-disabled"),"true")};
const runtime=x=>x.p.evaluate(()=>({buddies:g.buddies,skills:g.skills,decks:g.decks,at:g.at}));
try{
 const sizes=engine==="webkit"?[[390,844]]:[[320,740],[390,844],[844,390],[1440,900]];
 for(const [w,h] of sizes){
  const x=await boot("duel-local","four",w,h);
  await prep(x);await waitText(x,"Préparer le joueur 1");
  await choose(x,"buddy",2);
  assert.equal(await value(x,"buddy"),"2");
  await openCards(x);await assertLayout(x);
  if(w===390||w===320)await assertCardEffects(x);
  const first=K.stages[0][1].find(n=>n!==K.models[0][1][0]);
  await choose(x,"card0",first);
  assert.equal(await x.p.evaluate(()=>document.activeElement?.closest(".prep9-rail")?.dataset.prep9),"card0");
  if(w===390||w===320)await snap(x,"joueur-1-cartes-"+w);
  if(w===390||w===320)for(let i=0;i<6;i++)await decodeStageCards(x,i);
  const last=K.stages[5][1].find(n=>n!==K.models[0][1][5]);
  await choose(x,"card5",last);
  assert.equal(await value(x,"card0"),String(first));
  assert.equal(await value(x,"card5"),String(last));
  if(w===390||w===320){
   const drying=choice(x,"card5",last);
   await drying.evaluate(card=>card.closest(".prep9-step").scrollIntoView({block:"start"}));
   assert.match(await drying.innerText(),/Séchage patient\n✓ Équipée\n\+0,3 pt de terpènes et −5 g/);
   assert.equal(await x.p.locator("#speak").textContent(),"Séchage patient équipée · Séchage");
   await snap(x,"sechage-"+w);
  }
  if(!x.touch){
   const initial=Number(await value(x,"card5")),next=K.stages[5][1][0];
   await choice(x,"card5",initial).press("Home");
   assert.equal(await x.p.evaluate(()=>document.activeElement?.dataset.prepChoice),String(next));
   // Parcourir au clavier n'équipe rien avant la confirmation du choix.
   assert.equal(await value(x,"card5"),String(initial));
   await x.p.keyboard.press("End");
   assert.equal(await x.p.evaluate(()=>document.activeElement?.dataset.prepChoice),String(K.stages[5][1].at(-1)));
  }
  assert(await notWide(x));
  if(w===390)await snap(x,"joueur-1");
  await tap(x,"prepConfirm9");await waitText(x,"Préparer le joueur 2");
  await choose(x,"buddy",4);
  const power=K.signature(4);
  await waitText(x,K.skill[power][0]);
  assert.equal(await x.p.locator(field("skill")).count(),0);
  await press(x,"prepBack9");await waitText(x,"Préparer le joueur 1");
  assert.equal(await value(x,"buddy"),"2");
  await tap(x,"prepConfirm9");await waitText(x,"Préparer le joueur 2");
  assert.equal(await value(x,"buddy"),"4");
  if(w===390)await snap(x,"joueur-2");
  await tap(x,"prepConfirm9");
  const started=await runtime(x);
  assert.deepEqual(started.buddies,[2,4]);assert.equal(started.skills[1],power);assert.equal(started.decks[0][0],first);assert.equal(started.decks[0][5],last);
  for(let i=0;i<6;i++)await turn(x,true,i===5);
  assert(await notWide(x));assert.deepEqual(x.errors,[]);
  assert.equal(posts.length,0);
  console.log(engine,"DUEL",w,h,"J1 2 · J2 4, six étapes, zéro écriture");
  await x.ctx.close();
 }
 for(const [tag,available] of [["zero",0],["one",1],["two",1],["three",1],["four",2]]){
  const x=await boot("preparation",tag);
  await prep(x);
  await waitText(x,available+" disponible"+(available===1?"":"s")+" sur "+fixture[tag].length);
  if(!available)await confirmDisabled(x);
  else{
   const ds=await x.p.locator(field("buddy")).locator("[aria-disabled=true]").allTextContents();
   if(tag==="three"||tag==="four")assert(ds.filter(t=>t.includes("Au repos")).length===2);
   if(tag==="three"){
    await expectFalse(x.p.locator(field("buddy")+" [aria-pressed=true]"));
    await confirmDisabled(x);
    await choose(x,"buddy",1);
    assert.equal(await x.p.locator(sel("prepConfirm9")+":visible").count(),1);
    assert.equal(await x.p.locator(sel("prepConfirm9")).isEnabled(),true);
    assert.equal(await x.p.locator(sel("prepConfirm9")).getAttribute("aria-disabled"),"false");
   }
  }
  assert.equal(posts.length,0);
  if(tag==="three")await snap(x,"rotation");
  await x.ctx.close();
 }
 const lots=await boot("preparation","lots",390,844);
 await prep(lots);await waitText(lots,"42 disponibles sur 44");
 const rail=lots.p.locator(field("buddy"));
 assert.equal(await rail.locator("[data-prep-choice]").count(),44);
 const warmed=await rail.locator('img[loading="eager"]').count();
 assert(warmed>=1&&warmed<=5,"Seule la tranche visible et ses voisines sont chargées en priorité");
 assert.equal(await rail.locator("[data-prep-choice][aria-disabled=true]").count(),2);
 const before=await rail.evaluate(el=>el.scrollLeft);
 const nav=lots.p.locator('[aria-controls="prep9-buddy"][data-prep-nav="1"]');
 await nav.tap();
 await lots.p.waitForFunction(pos=>document.getElementById("prep9-buddy").scrollLeft>pos+2,before);
 await sleep();
 console.log(engine,"CARROUSEL 44 : flèche validée");
 if(engine==="chromium"){
  const client=await lots.ctx.newCDPSession(lots.p);
  const rect=await rail.boundingBox(),old=await rail.evaluate(el=>el.scrollLeft);
  const selectedBefore=await rail.locator('[aria-pressed="true"]').allTextContents();
  const y=Math.round(rect.y+rect.height/2),x0=Math.round(rect.x+rect.width-29);
  await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:x0,y}]});
  for(let dx=20;dx<=200;dx+=20){await client.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x0-dx,y}]});await lots.p.waitForTimeout(22)}
  await client.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  await lots.p.waitForFunction(pos=>document.getElementById("prep9-buddy").scrollLeft>pos+2,old);
  // Keep the tap on distant Buddie 42 separate from the preceding inertial swipe.
  // An immediate automation tap may land on the card still moving under the finger.
  await rail.evaluate(el=>new Promise((resolve,reject)=>{
   let scroll=el.scrollLeft,changed=performance.now();
   const begin=changed;
   const check=now=>{
    if(el.scrollLeft!==scroll){scroll=el.scrollLeft;changed=now}
    if(now-changed>=150)return resolve();
    if(now-begin>3500)return reject(new Error("Le balayage du carrousel ne se stabilise pas"));
    requestAnimationFrame(check);
   };
   requestAnimationFrame(check);
  }));
  assert.deepEqual(await rail.locator('[aria-pressed="true"]').allTextContents(),selectedBefore);
  await client.detach();
  console.log(engine,"CARROUSEL 44 : balayage tactile validé");
 }
 const distantBuddie=choice(lots,"buddy",42);
 await distantBuddie.evaluate(btn=>btn.scrollIntoView({block:"nearest",inline:"start",behavior:"instant"}));
 await lots.p.waitForFunction(()=>{
  const btn=document.querySelector('#prep9-buddy [data-prep-choice="42"]');
  const r=btn.getBoundingClientRect();
  return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===btn;
 });
 await choose(lots,"buddy",42);
 await choice(lots,"buddy",44).dispatchEvent("click");
 assert.equal(await value(lots,"buddy"),"42");
 assert(await notWide(lots));
 assert.equal(posts.length,0);
 await snap(lots,"44-buddies");
 await lots.ctx.close();
 const solo=await boot("entrainement","three");
 await prep(solo);await choose(solo,"buddy",3);
 await press(solo,"prepBack9");await solo.p.waitForURL("**/arene/placard?view=competition");
 await waitText(solo,"Accueil fictif de l’Arène");
 await solo.p.goto(pageurl+"?vue=entrainement");await prep(solo);await choose(solo,"buddy",2);
 await tap(solo,"prepConfirm9");await lay(solo);
 assert.equal((await runtime(solo)).buddies[0],2);
 for(let i=0;i<6;i++)await turn(solo,false,i===5);
 assert.equal(posts.length,0); assert.deepEqual(solo.errors,[]);await solo.ctx.close();
 const ranked=await boot("preparation","four");
 await prep(ranked);
 await choose(ranked,"buddy",4);
 const power=K.signature(4);
 await waitText(ranked,K.skill[power][0]);
 assert.equal(await ranked.p.locator(field("skill")).count(),0);
 await openCards(ranked);await assertLayout(ranked);
 const card=K.stages[0][1].find(n=>n!==K.models[0][1][0]);await choose(ranked,"card0",card);
 const finish=K.stages[5][1].find(n=>n!==K.models[0][1][5]);await choose(ranked,"card5",finish);
 await tap(ranked,"prepConfirm9");await lay(ranked);
 assert.equal(posts.length,1);assert.equal(posts[0].buddie,4);assert.equal(posts[0].skill,power);assert.equal(posts[0].deck[0],card);assert.equal(posts[0].deck[5],finish);
 await tap(ranked,"lock");await reveal(ranked);
 await ranked.p.reload();await lay(ranked);
 const resumed=await runtime(ranked);assert.equal(resumed.at,1);assert.equal(resumed.buddies[0],4);assert.equal(resumed.skills[0],power);assert.equal(resumed.decks[0][0],card);assert.equal(resumed.decks[0][5],finish);
 for(let i=1;i<6;i++){
  await tap(ranked,"lock");
  if(i<5){await reveal(ranked);await tap(ranked,"next");await lay(ranked);}
 }
 await waitText(ranked,"En attente du premier adversaire");
 assert.equal(posts.filter(p=>p.action==="start").length,1);assert.equal(posts.filter(p=>p.action==="step").length,6);
 assert.deepEqual(ranked.errors,[]);
 await ranked.ctx.close();
 // Jusqu'à la bascule de la journée classée, le choix historique reste disponible.
 delete process.env.KQ_BUDDIE_SIGNATURE_FIRST_DAY;
 const legacy=await boot("preparation","legacy");
 await prep(legacy);await choose(legacy,"buddy",4);
 assert.equal(await legacy.p.locator("section.prep9 select").count(),0);
 const oldPower=K.pool(4).find(k=>k!==K.signature(4));
 await choose(legacy,"skill",oldPower);
 await tap(legacy,"prepConfirm9");await lay(legacy);
 assert.equal(posts.at(-1).skill,oldPower);
 assert.equal((await runtime(legacy)).skills[0],oldPower);
 await tap(legacy,"lock");await reveal(legacy);
 // Une partie commencée ne change pas de pouvoir, même après activation de la règle.
 process.env.KQ_BUDDIE_SIGNATURE_FIRST_DAY=day;
 await legacy.p.reload();await lay(legacy);
 assert.equal((await runtime(legacy)).skills[0],oldPower);
 assert.deepEqual(legacy.errors,[]);await legacy.ctx.close();
 console.log(engine,"CLASSÉ/ENTRAÎNEMENT: 44 Buddies, swipe et flèches, 6 rails, rotation, reprise nouvelle et historique");
}finally{await browser.close();await new Promise(r=>server.close(r));}
