import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {run} from "../src/lib/kq-v8/service.mjs";
import K from "../src/lib/kq-v8/moteur.mjs";
import { checkoutRevision, captureDigest } from "./lib/kq-mobile-release-evidence.mjs";

export async function auditArenaHome({origin,output,browser,root}) {
  const directory=resolve(output,"arena-home-"+new Date().toISOString().replace(/[:.]/g,"-"));
  await mkdir(directory,{recursive:true});
  const report={revision:checkoutRevision(root),physicalDevice:false,passed:false,realApiCalls:0,results:[],errors:[]};
  const cases={ready:["#3 sur 3","Jouer la partie du jour"],new:["Pas encore classé","Préparer ma partie"],resume:["#3 sur 3","Reprendre ma partie"],alone:["#3 sur 3","Voir mes duels"],done:["#3 sur 3","Voir mes duels"],hidden:["Résultat masqué","Jouer la partie du jour"]};
  try {
    for(const [w,h] of [[390,844],[320,640],[844,390],[1440,900]]){
      const ctx=await browser.createBrowserContext();const page=await ctx.newPage();page.setDefaultTimeout(45000);
      try {
        await page.setViewport({width:w,height:h,isMobile:w<1000,hasTouch:w<1000,deviceScaleFactor:1});
        await page.evaluateOnNewDocument(()=>{localStorage.setItem("kq:sylvain-guide:v1:journey-local-fixture",JSON.stringify({mode:"off"}));});
        await page.setRequestInterception(true);
        page.on("request",r=>{const u=new URL(r.url());if(u.origin!==origin&&u.protocol!=="data:"&&u.protocol!=="blob:"||u.pathname.startsWith("/api/")||r.method()!=="GET")return void r.abort();void r.continue();});
        page.on("pageerror",error=>report.errors.push(error.message));
        await page.goto(origin+"/arene",{waitUntil:"domcontentloaded"});
        const play='[data-arena-place="jouer"] [data-arena-label]';
        await page.waitForSelector(play,{visible:true});await page.$eval(play,e=>e.scrollIntoView({block:"center"}));await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),page.click(play)]);
        const tour='[data-kq-daily-tour]';
        if(w===390){
          await page.waitForSelector(tour,{visible:true});
          await page.click(tour+' [data-daily-action="arena"] button');
        }else{
          await page.waitForSelector('[data-village-arena-daily]',{visible:true});
          const openTour=await page.$(tour);
          if(openTour&&await openTour.evaluate(e=>e.getClientRects().length>0))await page.click(tour+' footer button');
          await page.waitForFunction(()=>!document.querySelector('[data-kq-daily-tour]'));
          await page.click('[data-village-arena-daily]');
        }
        await page.waitForSelector('[data-kq-competition]',{visible:true});
        assert.equal(new URL(page.url()).searchParams.get("view"),"competition");
        for (const [mode,[rank,cta]] of Object.entries(cases)){
          if(w!==390&&mode!=="ready")continue;
          await page.evaluate(mode=>{
            window.__arenaBoardMode="home-"+mode;
            window.__arenaPulseMode=["alone","done"].includes(mode)?"deposited":"open";
            localStorage.removeItem("kq.v9.5.soir122.2026-12-25.hold");
            if(mode==="hidden")localStorage.setItem("kq.v9.5.soir122.2026-12-25.hold","true");
            window.__control.notify("arena:progress-updated");
          },mode);
          await page.waitForFunction(([rank,cta])=>document.querySelector('[data-arena-week]')?.textContent.includes(rank)&&document.querySelector('[data-arena-station="competition-table"]')?.textContent.includes(cta),{},[rank,cta]);
          await page.evaluate(()=>document.fonts.ready);
          await page.waitForFunction(()=>!document.querySelector("[data-kq-navigation-feedback]"));
          const geo=await page.$$eval('[data-arena-week],[data-arena-station="competition-table"],[data-arena-station="competition-board"]',els=>els.map(e=>{
            const r=e.getBoundingClientRect();const panel=e.closest('#placard-content');const clip=panel?.getBoundingClientRect();return {text:e.textContent,x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,clipBottom:Math.min(innerHeight,clip?.bottom??innerHeight),clipTop:Math.max(0,clip?.top??0),hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
          }));
          assert.ok(geo.every(e=>e.y>=e.clipTop&&e.bottom<=e.clipBottom&&e.hit),JSON.stringify({w,h,mode,geo}));
          assert.ok(geo.slice(1).every(e=>e.w>=44&&e.h>=44),JSON.stringify(geo));
          assert.equal(await page.$eval('[data-kq-competition]',e=>e.scrollWidth<=e.clientWidth+1),true);
          assert.equal(await page.$eval('[data-kq-competition] details',e=>e.open),false);
          if(mode==="hidden"){
            const text=await page.$eval('[data-kq-competition]',e=>e.textContent);
            assert.ok(!text.includes("350")&&!text.includes("64,5")&&!text.includes("#2"),text);
          }
          if(mode==="done")assert.match(await page.$eval('[data-arena-daily-label]',e=>e.textContent),/50 \/ 100 pts/);
          if(mode==="alone")assert.match(await page.$eval('[data-arena-daily-label]',e=>e.textContent),/premier adversaire/);
          const path=resolve(directory,mode+"-"+w+"x"+h+".png");await page.screenshot({path});
          report.results.push({mode,format:w+"x"+h,geometry:geo,capture:path,sha256:captureDigest(path)});
        }
        assert.equal(await page.evaluate(()=>window.__calls.filter(c=>c.method!=="GET").length),0);
        if(w===390){
          // Rotate the same session while a previous result is protected.
          await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true,deviceScaleFactor:1});
          await page.waitForFunction(()=>document.querySelector('[data-arena-week]')?.textContent.includes("Résultat masqué"));
          await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});
          await page.evaluate(()=>{document.documentElement.style.fontSize="125%";});
          await page.waitForFunction(()=>document.querySelector('[data-kq-competition]').scrollWidth<=document.querySelector('[data-kq-competition]').clientWidth+1);
          await page.$eval('[data-arena-station="competition-table"]',e=>e.scrollIntoView({block:"center"}));
          assert.ok(await page.$eval('[data-arena-station="competition-table"]',e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
          await page.evaluate(()=>{document.documentElement.style.fontSize="";});
          report.rotationAndLargeText=true;
          await page.evaluate(()=>{window.__arenaBoardMode="unavailable";window.__control.notify("arena:progress-updated");});
          await page.waitForFunction(()=>document.querySelector('[data-arena-week]')?.textContent.includes("indisponible"));
          assert.ok(await page.$('[data-arena-daily-retry]'));
          await page.evaluate(()=>{window.__control.owner("other-fixture");});
          await page.waitForFunction(()=>!document.querySelector('[data-arena-week]')?.textContent.includes("350"));
        }
      }finally{await ctx.close();}
    }
    // Real entry, real React CTA, actual static preparation and server-engine
    // confirmation. All writes below are isolated in an in-memory save.
    const ctx=await browser.createBrowserContext();const page=await ctx.newPage();page.setDefaultTimeout(45000);
    const me={owner:"fixture-arena-home",id:5,name:"Profil fictif",owned:[1]},saved=new Map(),commands=[];
    const day="2026-12-26",now=Date.parse(day+"T14:00:00Z");
    const db={async seed(){return 70437},async get(o,d){return structuredClone(saved.get(o+d)??null)},async recent(){return []},async entries(d){return [...saved.values()].filter(x=>x.day===d&&x.entry).map(x=>x.entry)},async count(d){return (await this.entries(d)).length},async save(owner,d,expected,state,entry){const old=saved.get(owner+d);if((old?.revision??null)!==expected||old?.entry)return false;saved.set(owner+d,structuredClone({owner,day:d,revision:expected===null?0:expected+1,state,entry}));return true;}};
    try {
      await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});
      await page.evaluateOnNewDocument(deck=>{
        localStorage.setItem("kq:sylvain-guide:v1:journey-local-fixture",JSON.stringify({mode:"off"}));
        localStorage.setItem("kq.v9.5.equippedBuddy","1");
        localStorage.setItem("kq.v9.5.equippedDeck",JSON.stringify(deck));
      },K.models[0][1]);
      page.on("pageerror",error=>report.errors.push(error.message));
      await page.setRequestInterception(true);
      page.on("request",async r=>{
        const url=new URL(r.url());
        if(url.origin===origin&&url.pathname==="/api/arena/placard/bottes-v10")return void r.respond({status:200,contentType:"application/json",body:JSON.stringify({album:[3,18],foil:[],available:2})});
        if(url.origin===origin&&url.pathname==="/api/arena/placard/competition-v8"){
          try {
            const cmd=r.method()==="POST"?JSON.parse(r.postData()??"{}"):{action:url.searchParams.get("action")??"board",...(url.searchParams.get("day")?{day:url.searchParams.get("day")}:{})};
            if(r.method()==="POST"){
              assert.equal(r.headers()["x-kq-arena-player"],String(me.id));commands.push(cmd);
            }
            return void r.respond({status:200,contentType:"application/json",body:JSON.stringify(await run(db,me,cmd,now))});
          }catch(e){return void r.respond({status:e.status??500,contentType:"application/json",body:JSON.stringify({error:e.message})});}
        }
        if(url.origin!==origin&&url.protocol!=="data:"&&url.protocol!=="blob:"||url.pathname.startsWith("/api/")||r.method()!=="GET")return void r.abort();void r.continue();
      });
      // Open the existing village with no popup by acknowledging it first.
      await page.goto(origin+"/arene",{waitUntil:"domcontentloaded"});
      const play='[data-arena-place="jouer"] [data-arena-label]';
      await page.waitForSelector(play,{visible:true});await page.$eval(play,e=>e.scrollIntoView({block:"center"}));await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),page.tap(play)]);
      const tour='[data-kq-daily-tour]';await page.waitForSelector(tour,{visible:true});await page.tap(tour+' footer button');await page.waitForSelector(tour,{hidden:true});
      await page.evaluate(()=>{window.__arenaBoardMode="home-new";window.__control.notify("arena:progress-updated");});
      await page.waitForSelector('[data-village-arena-daily]',{visible:true});await page.tap('[data-village-arena-daily]'); // 1
      await page.waitForFunction(()=>document.querySelector('[data-arena-station="competition-table"]')?.textContent.includes("Préparer ma partie"));
      assert.equal(commands.length,0);
      await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),page.tap('[data-arena-station="competition-table"]')]); // 2
      assert.equal(new URL(page.url()).searchParams.get("vue"),"preparation");
      const confirm='[data-act="prepConfirm9"]';await page.waitForSelector(confirm+':enabled',{visible:true});
      assert.equal(commands.length,0);
      await page.$eval(confirm,e=>e.scrollIntoView({block:"center"}));await page.tap(confirm); // 3
      await page.waitForFunction(()=>!!document.querySelector('[data-act="lock"]'));
      assert.equal(commands.length,1);assert.equal(commands[0].action,"start");assert.equal(commands[0].buddie,1);assert.equal(saved.size,1);
      const entry=await db.get(me.owner,day);assert.equal(entry.revision,0);assert.equal(entry.state.at,0);
      report.threeGestures={fromVillage:3,starts:1,scope:"in-memory fixture",confirmedRevision:entry.revision};
    }finally{await ctx.close();}
    assert.deepEqual(report.errors,[]);report.passed=true;
  } finally {await writeFile(resolve(directory,"report.json"),JSON.stringify(report,null,2));console.log(JSON.stringify({directory,passed:report.passed,results:report.results.length,errors:report.errors}));}
}
