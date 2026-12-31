import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { checkoutRevision } from "./lib/kq-mobile-release-evidence.mjs";

export async function auditCapitainerieNavigation({origin, output, browser, root}) {
  const revision=checkoutRevision(root), directory=resolve(output,"capitainerie-"+new Date().toISOString().replace(/[:.]/g,"-"));
  await mkdir(directory,{recursive:true});
  const report={revision,physicalDevice:false,localOnly:true,results:[],errors:[],blocked:[],passed:false};
  const room='[data-building-room="shop"]', menu='button[data-placard-menu-trigger]';
  try {
    for(const [width,height] of [[320,640],[390,844],[844,390]]) {
      const context=await browser.createBrowserContext();
      try{
        const page=await context.newPage();page.setDefaultTimeout(45000);
        page.on("pageerror",error=>report.errors.push(error.message));
        await page.setRequestInterception(true);
        page.on("request",request=>{const url=new URL(request.url());if(["data:","blob:"].includes(url.protocol))return void request.continue();if(url.origin!==origin||url.pathname.startsWith("/api/")||request.method()!=="GET"){report.blocked.push({path:url.pathname,method:request.method()});return void request.abort();}void request.continue();});
        await page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true});
        await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
        await page.evaluateOnNewDocument(()=>{localStorage.setItem("kanab-quest.language.v1","fr");localStorage.setItem("kq:sylvain-guide:v1:journey-local-fixture",JSON.stringify({mode:"off"}));});
        const tap=async(sel)=>{const el=await page.waitForSelector(sel,{visible:true});await el.evaluate(node=>node.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"}));assert.ok(await el.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),sel+" non accessible");await el.tap();};
        const openMenu=async()=>{await tap(menu);await page.waitForSelector("dialog[open] [data-placard-nav]");};
        await page.goto(origin+"/arene",{waitUntil:"domcontentloaded"});
        const play='[data-arena-place="jouer"] [data-arena-label]';
        await page.waitForSelector(play,{visible:true});
        await page.$eval(play,e=>e.scrollIntoView({block:"center",behavior:"instant"}));
        await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),page.tap(play)]);
        await page.waitForSelector("[data-placard-world]",{visible:true});
        // From an unrelated activity, global navigation opens the hall, not a
        // paid packs surface and not a stale contextual return to the School.
        await openMenu();await tap('dialog[open] [data-more-activities]');await tap('dialog[open] [data-placard-nav="school"]');
        await page.waitForFunction(()=>new URL(location.href).searchParams.get("view")==="school");
        await openMenu();await tap('dialog[open] [data-placard-nav="shop"]');
        await page.waitForSelector(room,{visible:true});
        assert.match(await page.$eval(room+" h1",e=>e.textContent),/Capitainerie/);
        let query=new URL(page.url()).searchParams;
        assert.equal(query.get("room"),"shop");assert.equal(query.has("from"),false);
        assert.equal(await page.evaluate(()=>window.__calls.filter(c=>c.method!=="GET").length),0,"le hall n'attribue ni n'achète de pack");
        const routes=["collection","packs","buddies"];
        for(const key of routes)await page.waitForSelector(room+' [data-building-object="'+key+'"]',{visible:true});
        const geometry=await page.$$eval(room+" [data-building-object]",els=>els.filter(e=>e.getBoundingClientRect().width).map(e=>({label:e.textContent,href:e.getAttribute("href"),width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height})));
        assert.ok(geometry.every(e=>e.width>=44&&e.height>=44));assert.equal(await page.$eval(room,e=>e.scrollWidth<=e.clientWidth+1),true);
        await page.screenshot({path:resolve(directory,"capitainerie-"+width+".png")});
        const tested=[];
        for(const key of routes){
          await tap(room+' [data-building-object="'+key+'"]');
          await page.waitForSelector('[data-cards-tab="'+(key==="collection"?"collection":"packs")+'"][aria-current="page"]',{visible:true});
          query=new URL(page.url()).searchParams;
          assert.equal(query.get("view"),"shop");assert.equal(query.get("fromRoom"),"shop");
          if(key==="collection")assert.equal(query.get("tab"),"collection");
          if(key==="buddies")assert.equal(query.get("section"),"buddies");
          if(key==="packs"){
            const close=await page.waitForSelector('button[aria-label="Quitter la boutique"]',{visible:true});
            assert.ok(await close.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44;}),"bouton fermer au moins 44 px");
          }
          await tap('a[aria-label="Retour à la Capitainerie"]');await page.waitForSelector(room,{visible:true});
          assert.equal(new URL(page.url()).searchParams.get("room"),"shop");
          tested.push(key);
        }
        await tap("[data-village-toolbar-return]");await page.waitForFunction(()=>!new URL(location.href).searchParams.has("room")&&!new URL(location.href).searchParams.has("view"));
        assert.equal(await page.evaluate(()=>window.__calls.filter(c=>c.method!=="GET").length),0);
        report.results.push({width,height,entryFromSchool:true,geometry,tested,returnedToVillage:true,mutations:0});
      }finally{await context.close();}
    }
    assert.deepEqual(report.errors,[]);assert.deepEqual(report.blocked,[]);report.passed=true;
  }finally{await writeFile(resolve(directory,"rapport.json"),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,formats:report.results.map(r=>r.width),directory}));}
}
