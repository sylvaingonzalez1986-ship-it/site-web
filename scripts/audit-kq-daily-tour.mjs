import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { checkoutRevision, captureDigest } from "./lib/kq-mobile-release-evidence.mjs";

export async function auditDailyTour({ origin, output, browser, root }) {
  const revision = checkoutRevision(root);
  const generatedAt = new Date().toISOString();
  const directory = resolve(output, generatedAt.replace(/[:.]/g,"-"));
  await mkdir(directory,{recursive:true});
  const report={revision,generatedAt,webglDisabled:["local","manual"].includes(process.env.KQ_FIRST_SALE_HANDOFF),runner:"Chromium avec composants réels, API et état fictifs",physicalDevice:false,passed:false,results:[],errors:[],blockedRequests:[],realApiCalls:0};
  const isolate=async page=>{
    page.on("pageerror",error=>report.errors.push(error.message));
    await page.setRequestInterception(true);
    page.on("request",request=>{
      const url=new URL(request.url());
      if(["data:","blob:"].includes(url.protocol))return void request.continue();
      // The rank shortcut hands off to the real static championship. Isolate
      // its one read as well; this test proves navigation, not remote standings.
      if(url.origin===origin&&url.pathname==="/api/arena/placard/competition-v8"&&request.method()==="GET"&&request.frame()?.url().startsWith(origin+"/kanab-quest/arene-v9/index.html")){
        (report.rankBoardMockReads??=[]).push(url.search);
        return void request.respond({status:503,contentType:"application/json",body:JSON.stringify({error:"Classement distant hors périmètre de la recette locale."})});
      }
      if(url.origin!==origin||url.pathname.startsWith("/api/")||request.method()!=="GET"){report.blockedRequests.push({path:url.pathname,method:request.method()});return void request.abort();}
      void request.continue();
    });
  };
  try {
    const formats=[[375,558],[390,844],[844,390],[320,640]];
    const selected=process.env.KQ_DAILY_FOCUS_FORMATS?.split(",");
    if(selected?.some(format=>!formats.some(([w,h])=>format===w+"x"+h)))throw Error("Format de recette inconnu");
    for(const [width,height] of formats.filter(([w,h])=>!selected||selected.includes(w+"x"+h))) {
      const format=width+"x"+height, context=await browser.createBrowserContext();
      try {
        const page=await context.newPage();page.setDefaultTimeout(120000);
        await page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true});
        await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
        await page.evaluateOnNewDocument(()=>{localStorage.setItem("kq:sylvain-guide:v1:journey-local-fixture",JSON.stringify({mode:"off"}));});
        await isolate(page);
        const captures=[];
        const take=async(name)=>{const path=name+"-"+format+".png";await page.screenshot({path:resolve(directory,path)});captures.push({path,sha256:captureDigest(resolve(directory,path))});};
        const tap=async(sel)=>{const el=await page.waitForSelector(sel,{visible:true});await el.evaluate(node=>node.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"}));assert.ok(await el.evaluate(node=>{const r=node.getBoundingClientRect();return r.width>=44&&r.height>=44&&node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),sel+" non accessible");await el.tap();};
        const visibleTour='[data-kq-daily-tour]';
        await page.goto(origin+"/arene",{waitUntil:"domcontentloaded"});
        const play='[data-arena-place="jouer"] [data-arena-label]';
        await page.waitForSelector(play,{visible:true});await page.$eval(play,e=>e.scrollIntoView({block:"center",behavior:"instant"}));await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),page.tap(play)]);
        assert.equal(new URL(page.url()).pathname,"/arene/placard");
        await page.waitForSelector(visibleTour,{visible:true});
        await page.waitForFunction(()=>document.querySelectorAll("[data-daily-action]").length===3);
        await page.evaluate(()=>document.fonts.ready);
        assert.deepEqual(await page.$$eval("[data-daily-action]",rows=>rows.map(r=>r.getAttribute("data-daily-action"))),["culture","lot","arena"]);
        assert.equal(await page.$$eval("[data-placard-next-action]",nodes=>nodes.length),1,"une seule priorité à l’arrivée");
        assert.ok(await page.$('[data-daily-action="culture"][data-placard-next-action]'),"le tour porte directement la priorité");
        assert.equal(await page.$('[data-resume-notice="ready-lots"]'),null,"pas de double accès à la vente");
        assert.equal(await page.$$eval('[data-kq-daily-tour] [data-tone="gold"]',nodes=>nodes.length),1);
        // The arrival itself must not show a stale navigation overlay. Also
        // require the complete controls in the actual scroll panel, not just
        // their nominal dimensions (the previous landscape footer was clipped).
        const visibleControls=async()=>{
          assert.equal(await page.$("[data-kq-navigation-feedback]"),null,"pas de faux loader sur le tour déjà résident");
          const values=await page.waitForFunction(()=>{
            const tour=document.querySelector('[data-kq-daily-tour]'), panel=tour?.closest('#placard-content');
            if(!tour||!panel||document.querySelector('[data-kq-navigation-feedback]'))return false;
            const clip=panel.getBoundingClientRect();
            const top=Math.max(0,clip.top), bottom=Math.min(innerHeight,clip.bottom);
            const left=Math.max(0,clip.left),right=Math.min(innerWidth,clip.right);
            const title=tour.querySelector('h2');
            if(!title)return false;
            const tr=title.getBoundingClientRect(),th=document.elementFromPoint(tr.x+tr.width/2,tr.y+tr.height/2);
            if(tr.top<top||tr.bottom>bottom||!th||!title.contains(th))return false;
            const controls=[...tour.querySelectorAll('button')].map(el=>{
              const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
              return {text:el.textContent,w:r.width,h:r.height,top:r.top,bottom:r.bottom,clipTop:top,clipBottom:bottom,full:r.top>=top&&r.bottom<=bottom&&r.left>=left&&r.right<=right,hit:!!hit&&el.contains(hit)};
            });
            return controls.length===4&&controls.every(g=>g.w>=44&&g.h>=44&&g.full&&g.hit)?controls:false;
          },{timeout:10000});
          return values.jsonValue();
        };
        let geometry;
        try{geometry=await visibleControls();}
        catch(error){await take("tour-arrivee-echec");throw error;}
        assert.equal(await page.$eval(visibleTour,node=>node.scrollWidth<=node.clientWidth+1),true);
        await page.waitForFunction(()=>[...document.querySelectorAll("[data-daily-action] > img")].every(i=>i.complete&&i.naturalWidth>0));
        assert.deepEqual(await page.$$eval("[data-daily-action] > img",els=>els.map(i=>i.dataset.kqGesture)),["des","vendre","cartes"]);
        await take("tour-ouvert");
        if(width===390 && !process.env.KQ_DAILY_CONTINUITY_ONLY && !process.env.KQ_DAILY_RENDEZVOUS_ONLY && !process.env.KQ_VILLAGE_EVOLUTION_ONLY){
          await page.evaluate(()=>{window.__control.storage("malformed");window.__control.notify("kq:storage-updated");});
          await page.waitForSelector("[data-resume-retry]",{visible:true,timeout:10000});
          await page.evaluate(()=>window.__control.storage("known"));
          await page.focus("[data-resume-retry]");
          await page.keyboard.press("Enter");
          await page.waitForFunction(()=>!document.querySelector("[data-resume-retry]")&&document.activeElement?.id==="daily-tour-heading",{timeout:10000});
          assert.ok(await page.$('[data-daily-action="culture"][data-placard-next-action]'));
          report.keyboardRecovery=true;
        }
        if(process.env.KQ_DAILY_CONTINUITY_ONLY==="1") {
          const closeTour=async()=>{await tap(visibleTour+' footer button');await page.waitForSelector(visibleTour,{hidden:true});await page.waitForSelector('[data-kq-daily-shortcut]',{visible:true});};
          await closeTour();
          // Same event, different obligatory action. The prior check receipt
          // cannot acknowledge the still unsaved review.
          await page.evaluate(()=>{window.__dailyPhase="enregistrer";window.__control.notify("arena:progress-updated");});
          await page.waitForFunction(()=>document.querySelector('[data-daily-action="culture"]')?.textContent.includes("Bilan à enregistrer"));
          assert.match(await page.$eval('[data-daily-action="culture"]',e=>e.textContent),/Avant.*Paris/);
          assert.match(await page.$eval('[data-daily-action="culture"] button',e=>e.textContent),/Ouvrir pour enregistrer/);
          await page.waitForFunction(()=>document.querySelector('[data-placard-next-action][data-priority="culture"]')?.textContent.includes('Bilan à enregistrer'));
          await page.waitForSelector('[data-daily-action="culture"] > [data-kq-gesture="enregistrer"]');
          await take("bilan-a-enregistrer");
          await closeTour();
          await page.evaluate(()=>window.__control.notify("arena:progress-updated"));
          await new Promise(r=>setTimeout(r,1100));
          assert.equal(await page.$(visibleTour),null,"pas de rappel répété de la même validation");
          assert.match(await page.$eval('[data-kq-daily-shortcut]',e=>e.textContent),/Bilan à enregistrer/);
          await take("bilan-rappel-persistant");
          // Press Arena and hold before the new event arrives. The popup cannot
          // steal the deliberate input. The pending action must still exist on return.
          const arenaHud='[data-village-arena-daily]';
          // On short screens the closing tap can leave the village header above the viewport.
          const point=await page.$eval(arenaHud,e=>{
            e.scrollIntoView({block:"nearest",behavior:"instant"});
            const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
            return {x,y,hit:e.contains(document.elementFromPoint(x,y))};
          });
          assert.ok(point.hit,"la commande Arène reçoit le premier contact");
          await page.touchscreen.touchStart(point.x,point.y);
          await page.evaluate(()=>{window.__dailyEvent='event-after-player-input';window.__control.notify('arena:progress-updated');});
          await new Promise(r=>setTimeout(r,1000));
          assert.equal(await page.$(visibleTour),null,"rappel suspendu pendant le toucher");
          await page.touchscreen.touchEnd();
          await page.waitForSelector('[data-kq-competition]',{visible:true});
          assert.equal(new URL(page.url()).searchParams.get('view'),'competition');
          await new Promise(r=>setTimeout(r,750));assert.equal(await page.$(visibleTour),null,"pas de détournement de l'Arène");
          await tap('[data-village-toolbar-return]');
          await page.waitForFunction(()=>document.querySelector('[data-daily-action="culture"]')?.textContent.includes('Bilan à enregistrer'));
          await closeTour();
          const additional={runId:'c0a00003-0000-4000-8000-000000000003',zoneId:'culture-2',zoneName:'Zone témoin 02',eventId:'other-event',kind:'enregistrer'};
          await page.evaluate(additional=>{window.__dailySecondCulture=additional;window.__control.notify('arena:progress-updated');},additional);
          await page.waitForSelector('[data-daily-other-cultures]',{visible:true});
          await tap('[data-daily-other-cultures] summary');
          const target='[data-daily-culture-target="'+additional.runId+'"]';
          await page.waitForSelector(target,{visible:true});
          assert.match(await page.$eval('[data-daily-other-cultures]',e=>e.textContent),/Zone témoin 02/);
          await take('deux-cultures');
          await tap(target);
          await page.waitForFunction(expected=>new URL(location.href).searchParams.get('run')===expected,{},additional.runId);
          const query=new URL(page.url()).searchParams;
          assert.equal(query.get('zone'),additional.zoneId);assert.equal(query.get('focus'),'cycle');
          assert.equal(await page.evaluate(()=>window.__calls.filter(c=>c.method!=='GET').length),0);
          report.results.push({format,geometry,captures,reviewNewAction:true,repeatSuppressed:true,persistent:true,deliberateArenaTap:true,pendingAfterReturn:true,otherZoneTarget:true});
          continue;
        }
        if(width===390 && process.env.KQ_VILLAGE_EVOLUTION_ONLY!=='1' && process.env.KQ_DAILY_RENDEZVOUS_ONLY!=='1') {
          const life='[data-kq-world-life]';
          // Initial confirmed rows without an invented retrospective celebration.
          await page.waitForSelector(life);
          assert.equal(await page.$(life+' [data-fresh]'),null);
          await page.evaluate(()=>{window.__worldStep='changed';window.__control.notify("kq:commerce-updated");});
          await page.waitForSelector(life+':not([hidden])');
          await tap(life+' > summary');
          await page.waitForSelector(life+' [data-kind="shop"]',{visible:true});
          assert.match(await page.$eval(life+' [data-kind="shop"]',e=>e.textContent),/Boutique témoin/);
          assert.match(await page.$eval(life+' [data-kind="clients"]',e=>e.textContent),/solde de clients/);
          assert.equal(await page.$eval(life,e=>e.scrollWidth<=e.clientWidth+1),true);
          await page.$eval(life+' [data-kind="shop"]',e=>e.scrollIntoView({block:"center",behavior:"instant"}));
          await take("monde-vivant-contact");
          await page.evaluate(()=>{window.__worldStep='unavailable';window.__control.notify("kq:commerce-updated");});
          await page.waitForFunction(()=>!document.querySelector('[data-kq-world-life] [data-kind="shop"]'));
          await page.evaluate(()=>{window.__worldStep='changed';window.__control.notify("kq:commerce-updated");});
          await page.waitForFunction(()=>window.__calls.filter(c=>c.path.endsWith('/commerce')).length>=3);
          await new Promise(r=>setTimeout(r,700));
          assert.equal(await page.$(life+' [data-kind="shop"]'),null,"pas de succès reconstitué après erreur");
          report.worldReading={sameScope:true,clientBalance:true,noReplayAfterError:true};
        }
        await tap(visibleTour+" footer button");
        await page.waitForSelector(visibleTour,{hidden:true});
        await page.waitForSelector("[data-kq-daily-shortcut]",{visible:true});
        assert.match(await page.$eval("[data-kq-daily-shortcut]",e=>e.textContent),/À faire · 3/);
        await take("tour-apres-fermeture");
        if(process.env.KQ_DAILY_RENDEZVOUS_ONLY==='1') {
          const result='[data-daily-result="ranked"]', shortcut='[data-kq-daily-shortcut]';
          const boardCount=()=>page.evaluate(()=>window.__calls.filter(c=>c.path.endsWith('/competition-v8')&&c.query==='?action=board').length);
          const read=async(mode,reason='resume',rollover=false)=>{
            if(reason==='resume')await new Promise(r=>setTimeout(r,1600));
            const before=await boardCount();
            await page.evaluate(({mode,reason,rollover})=>{window.__arenaBoardMode=mode;if(rollover)window.__arenaNow=Date.parse('2026-12-26T20:01:00Z');window.__control.notify(reason==='resume'?'focus':'arena:progress-updated');},{mode,reason,rollover});
            await page.waitForFunction(before=>window.__calls.filter(c=>c.path.endsWith('/competition-v8')&&c.query==='?action=board').length>before,{},before);
          };
          const pause=async()=>{
            const toggle='[data-village-motion-toggle]';
            const exists=await page.$(toggle);
            if(!exists)return false;
            if(await exists.evaluate(e=>e.getAttribute('aria-pressed')==='false'))await tap(toggle);
            await tap(toggle);
            await page.waitForSelector('[data-village-paused]');
            return true;
          };
          // Board confirms no personal deposit at rollover; no score or penalty.
          await read('none','progress',true);
          await page.waitForFunction(()=>document.querySelector('[data-kq-daily-shortcut]')?.textContent.includes('Arène'));
          await new Promise(r=>setTimeout(r,350));
          assert.equal(await page.$(visibleTour),null);
          const paused=width===390&&await pause();
          await read('late');
          await page.waitForFunction(()=>document.querySelector('[data-kq-daily-shortcut]')?.textContent.includes('Résultat Arène')||document.querySelector('[data-daily-result="ranked"]'));
          if(paused){assert.equal(await page.$(visibleTour),null,"pas d'interruption pendant pause");await tap('[data-village-motion-toggle]');}
          await page.waitForSelector(result,{visible:true});
          assert.match(await page.$eval(result,e=>e.textContent),/#2 · 64,5 pts/);
          assert.equal(await page.$eval(result,e=>e.scrollWidth<=e.clientWidth+1),true);
          await take('tour-resultat-21h');
          const resultGeometry=await page.$eval(result,e=>[...e.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect();return {text:b.textContent,w:r.width,h:r.height};}));
          assert.equal(resultGeometry.length,2);
          assert.ok(resultGeometry.every(g=>g.w>=44&&g.h>=44));
          await tap('label:has([data-tour-reminders])');
          assert.equal(await page.$eval('[data-tour-reminders]',e=>e.checked),false);
          await tap(visibleTour+' footer button');
          await page.waitForSelector(visibleTour,{hidden:true});
          // Opt-out suppresses pop-up, never the existing critical shortcut.
          await page.evaluate(()=>{window.__dailyEvent='rendezvous-critical';window.__control.notify('arena:progress-updated');});
          await new Promise(r=>setTimeout(r,500));
          assert.equal(await page.$(visibleTour),null);
          await page.waitForSelector(shortcut,{visible:true});
          await tap(shortcut+' button');
          await page.waitForSelector(result,{visible:true});
          assert.equal(await page.$eval('[data-tour-reminders]',e=>e.checked),false);
          // The same old result cannot be replayed after restoration.
          for(const mode of ['wrong-owner','stale','malformed','unavailable']){
            await read(mode);
            await page.waitForSelector('[data-tour-results-unavailable]',{visible:true});
            assert.equal(await page.$(result),null,mode+" ne doit pas montrer un ancien score");
          }
          await page.evaluate(()=>window.__arenaBoardMode='alone');
          await tap('[data-tour-results-unavailable] button');
          await page.waitForSelector('[data-daily-result="unranked"]',{visible:true});
          assert.match(await page.$eval('[data-daily-result="unranked"]',e=>e.textContent),/Aucune confrontation classée/);
          assert.doesNotMatch(await page.$eval('[data-daily-result="unranked"]',e=>e.textContent),/#| pts/);
          await take('tour-depot-seul');
          await read('late');await page.waitForSelector(result,{visible:true});
          await tap('label:has([data-tour-reminders])');
          assert.equal(await page.$eval('[data-tour-reminders]',e=>e.checked),true);
          await tap(visibleTour+' footer button');await page.waitForSelector(visibleTour,{hidden:true});
          await read('late');await new Promise(r=>setTimeout(r,300));
          assert.equal(await page.$(visibleTour),null,"aucun replay d'un résultat déjà montré");
          await tap(shortcut+' button');
          await page.waitForSelector(result,{visible:true});
          await tap(result+' [data-tour-play]');
          await page.waitForSelector('[data-kq-competition]',{visible:true});
          assert.equal(new URL(page.url()).searchParams.get('view'),'competition');
          await page.waitForSelector('[data-arena-result="available"]',{visible:true});
          assert.match(await page.$eval('[data-arena-result="available"]',e=>e.textContent),/#2 · 64,5 pts/);
          await page.evaluate(()=>{window.__dailyEvent='not-while-arena';window.__control.notify('arena:progress-updated');});
          await new Promise(r=>setTimeout(r,350));
          assert.equal(await page.$(visibleTour),null);
          await take('arene-resultat-personnel');
          assert.equal(await page.evaluate(()=>window.__calls.filter(c=>c.method!=="GET").length),0);
          assert.deepEqual(await page.evaluate(()=>window.__unexpected),[]);
          let resultNavigation=false;
          let resultReturn=false;
          if(width===390){
            // Return to the Tour through actual navigation and use its own date-specific result CTA.
            await tap('[data-village-toolbar-return]');
            await page.waitForSelector(shortcut,{visible:true});
            // A newly confirmed culture may legitimately open the panel after the Arena.
            if(!await page.$(visibleTour))await tap(shortcut+' button');
            await page.waitForSelector(result,{visible:true});
            await tap(result+' [data-tour-result]');
            await page.waitForFunction(()=>location.pathname==='/kanab-quest/arene-v9/index.html'&&new URL(location.href).searchParams.get('vue')==='duels'&&new URL(location.href).searchParams.get('jour')==='2026-12-26');
            resultNavigation=true;
            // The real static view uses an isolated 503, but its actual Return button
            // must still navigate to the Arena and from there back to the village.
            await tap('[data-act="exit9"]');
            await page.waitForSelector('[data-kq-competition]',{visible:true});
            await tap('[data-village-toolbar-return]');
            await page.waitForFunction(()=>new URL(location.href).searchParams.get('view')==='hub'||!new URL(location.href).searchParams.has('view'));
            resultReturn=true;
          }
          assert.deepEqual(report.blockedRequests,[]);
          report.results.push({format,geometry,resultGeometry,captures,automatic:true,late:true,paused,reminderOptOut:true,unranked:true,noReplay:true,wrongOwnerCleared:true,staleCleared:true,malformedCleared:true,errorCleared:true,playNavigation:true,resultNavigation,resultReturn,realApiCalls:0,entry:"/arene → /arene/placard"});continue;
        }
        if(process.env.KQ_VILLAGE_EVOLUTION_ONLY==='1') {
          const stage='[data-village-prototype]';
          await page.waitForFunction(()=>document.querySelector('canvas[data-village-ready="true"]')||document.querySelector('[data-village-unavailable]'));
          const market='[data-village-building="market"]';
          const sign=market+' [data-village-evolution-sign]';
          const read=async(step)=>{await page.evaluate(step=>{window.__worldStep=step;window.__control.notify("kq:commerce-updated");},step);};
          // Error first establishes a fresh baseline rather than replaying a prior receipt.
          await read('unavailable');await page.waitForFunction(sel=>!document.querySelector(sel),{},sign);
          await read('zero');await page.waitForFunction(sel=>document.querySelector(sel)?.dataset.villageEvolutionSign?.includes('0 contacts · 0 clients'),{},sign);
          assert.equal(await page.$(sign+'[data-fresh]'),null);
          await take('village-zero');
          await read('changed');await page.waitForFunction(sel=>document.querySelector(sel)?.dataset.villageEvolutionSign?.includes('1 contact'),{},sign);
          await take('village-evolue');
          const webgl=await page.$('canvas[data-village-ready="true"]')!==null;
          if(webgl)await page.waitForFunction(()=>document.querySelector('canvas[data-village-ready]')?.getAttribute('data-active-activities')?.includes('network'));
          const menu='[data-placard-menu-trigger]';
          const visitScene='[data-village-visit-scene][data-building="market"]';
          const openDirectory=async()=>{
            await tap(menu);
            const directory=await page.waitForSelector('[data-village-menu-directory-trigger]',{visible:true});
            if(!await directory.evaluate(e=>e.closest('details').open))await tap('[data-village-menu-directory-trigger]');
            assert.deepEqual((await page.$$eval('[data-village-menu-visit]',rows=>rows.map(e=>e.dataset.villageMenuVisit))).filter(x=>!['loic','korrigans','mailbox'].includes(x)).sort(),
              ['arena','bank','collection','hemp-farm','market','missions','office','shop','warehouse']);
            assert.equal(await page.$$eval('[data-village-menu-visit="loic"], [data-village-menu-visit="korrigans"]',rows=>rows.length),1);
            assert.ok(await page.$('[data-village-menu-visit="mailbox"]'));
          };
          const openMarket=()=>tap(market);
          const closeMarket=async()=>{
            await tap(visitScene+' button[aria-label="Fermer les activités du bâtiment"]');
            await page.waitForSelector(visitScene,{hidden:true});
          };
          assert.equal(await page.$('[data-village-place-directory]'),null,"un seul menu du quartier");
          await openMarket();await page.waitForSelector('[data-village-evolution-board="market"]',{visible:true});
          const board='[data-village-evolution-board="market"]';
          assert.match(await page.$eval(board,e=>e.textContent),/Mes contacts \(1\)/);
          assert.match(await page.$eval(market,e=>e.textContent),/1 lot à vendre/);
          assert.equal(await page.$eval(board+' a',e=>new URL(e.href).searchParams.get('section')), 'sales');
          await tap(board+' [data-contacts-open]');
          const book='[data-village-contact-book]';
          await page.waitForSelector(book,{visible:true});
          assert.match(await page.$eval(book,e=>e.textContent),/Boutique témoin.*Rennes/);
          assert.equal(await page.$eval(book+' a',e=>new URL(e.href).searchParams.get('contact')), 'world-shop-fixture');
          await take('village-contacts');
          await tap('[data-contacts-back]');
          await page.waitForSelector(board,{visible:true});
          assert.equal(await page.$eval('[data-contacts-open]',e=>e===document.activeElement),true);
          await closeMarket();
          await page.waitForFunction(({market,menu})=>[document.querySelector(market),document.querySelector(menu)].includes(document.activeElement),{},{market,menu});
          if(webgl){
            // Deliberately hide map labels and use only the real Menu: no
            // projected sign may be required to visit a location.
            await tap('[data-village-settings] > summary');
            await tap('[data-village-toggle-labels]');
            await page.waitForSelector('[data-hide-labels]');
          }
          await openDirectory();
          await tap('[data-village-menu-visit="market"]');
          await page.waitForSelector(visitScene,{visible:true});
          await closeMarket();
          await page.waitForFunction(sel=>document.querySelector(sel)===document.activeElement,{},menu);
          if(webgl){
            await tap('[data-village-settings] > summary');
            await tap('[data-village-toggle-labels]');
            await page.waitForSelector('[data-hide-labels]',{hidden:true});
          }
          await read('more');await page.waitForFunction(sel=>document.querySelector(sel)?.dataset.villageEvolutionSign?.includes('3 contacts'),{},sign);
          if(webgl)await page.waitForFunction(()=>document.querySelector('canvas[data-village-ready]')?.getAttribute('data-active-activities')?.includes('networkMany'));
          await take('village-reseau-etendu');
          await read('wrong-owner');await page.waitForFunction(sel=>!document.querySelector(sel),{},sign);
          await read('more');await page.waitForFunction(sel=>document.querySelector(sel)?.dataset.villageEvolutionSign?.includes('3 contacts'),{},sign);
          assert.equal(await page.$(sign+'[data-fresh]'),null);
          await read('unavailable');await page.waitForFunction(sel=>!document.querySelector(sel),{},sign);
          await read('more');await page.waitForFunction(sel=>document.querySelector(sel)?.dataset.villageEvolutionSign?.includes('3 contacts'),{},sign);
          assert.equal(await page.$(sign+'[data-fresh]'),null);
          assert.equal(await page.evaluate(()=>window.__calls.filter(c=>c.method!=="GET").length),0);
          assert.deepEqual(await page.evaluate(()=>window.__unexpected),[]);
          assert.ok(await page.$(stage));
          let prospectNavigation=false,contactNavigation=false,menuCommerceNavigation=false;
          if(width===390){
            // Verify direct Menu → Commerce as a separate path from visiting
            // the building and coming back to the same village.
            await tap(menu);
            await tap('[data-placard-nav="market"]');
            await page.waitForFunction(()=>new URL(location.href).searchParams.get('view')==='market');
            await page.waitForSelector('[data-activity-open="true"]',{visible:true});
            await tap('[data-village-toolbar-return]');
            await page.waitForFunction(()=>!document.querySelector('[data-activity-open="true"]'));
            await page.waitForFunction(sel=>document.activeElement===document.querySelector(sel),{},menu);
            menuCommerceNavigation=true;
            await openMarket();await page.waitForSelector(board,{visible:true});
            await tap(board+' [data-contacts-open]');
            await page.waitForSelector(book,{visible:true});
            await tap(book+' a[href*="contact=world-shop-fixture"]');
            await page.waitForFunction(()=>new URL(location.href).searchParams.get('contact')==='world-shop-fixture'&&new URL(location.href).searchParams.get('section')==='sales');
            await page.waitForSelector('[data-activity-open="true"]',{visible:true});
            await take('village-contact-devis');
            await tap('[data-village-toolbar-return]');
            await page.waitForFunction(()=>!document.querySelector('[data-activity-open="true"]'));
            if(await page.$(visitScene)) await closeMarket();
            contactNavigation=true;
            await openMarket();await page.waitForSelector(board,{visible:true});
            await tap(board+' a[href*="section=prospecting"]');
            await page.waitForFunction(()=>new URL(location.href).searchParams.get('section')==='prospecting');
            await page.waitForSelector('[data-prospecting-heading]',{visible:true});
            await take('village-prospection');
            await page.goBack({waitUntil:'domcontentloaded'});
            await page.waitForSelector(stage,{visible:true});
            await page.waitForFunction(()=>!document.querySelector('[data-activity-open="true"]'));
            prospectNavigation=true;
          }
          assert.equal(await page.evaluate(()=>window.__calls.filter(c=>c.method!=="GET").length),0);
          report.results.push({format,webgl,zero:true,evolved:true,wrongOwnerCleared:true,noReplayAfterError:true,prospectNavigation,contactNavigation,menuCommerceNavigation,hiddenLabelsMenu:true,captures});
          continue;
        }
        // The real Rank dialog shares the same world shell; its reward GET is
        // mocked with the existing game test fixture, never a customer account.
        await page.evaluate(mode=>{window.__rankMode=mode;},width===375?"surprise":width===844?"active":"frozen");
        const rankTrigger="[data-kq-rank-trigger]", rankDialog='dialog[open] section[aria-label="Mon rang et mes gains"]';
        await tap(rankTrigger);
        await page.waitForSelector(rankDialog,{visible:true});
        const rankText=await page.$eval(rankDialog,e=>e.textContent);
        assert.match(rankText,/Pot de la Canopée/);
        assert.match(rankText,/Part estimée/);
        assert.match(rankText,/Aucun lot attribué/);
        if(width!==844)assert.match(rankText,/Saison clôturée/);
        if(width===375)assert.match(rankText,/Fleur Surprise.*une chance sur 1/);
        const rankGeometry=await page.$$eval('dialog[open] button, dialog[open] summary',nodes=>nodes.filter(e=>e.getClientRects().length).map(el=>{const r=el.getBoundingClientRect();return {text:el.textContent,w:r.width,h:r.height};}));
        assert.ok(rankGeometry.every(g=>g.w>=44&&g.h>=44),JSON.stringify(rankGeometry));
        assert.equal(await page.$eval(rankDialog,node=>node.scrollWidth<=node.clientWidth+1),true);
        await take("rang-ouvert");
        await tap('dialog[open] > div:first-child button');
        await page.waitForSelector(rankDialog,{hidden:true});
        await page.waitForFunction(()=>document.querySelector('[data-kq-rank-trigger]')?.getAttribute('aria-expanded')==='false');
        assert.equal(await page.$eval(rankTrigger,el=>el===document.activeElement),true,"retour du focus au rang");
        await tap(rankTrigger);
        await page.waitForSelector(rankDialog,{visible:true});
        assert.equal(await page.$$eval('dialog[open]',els=>els.length),1);
        await tap('dialog[open] > div:first-child button');
        await page.waitForSelector(rankDialog,{hidden:true});
        (report.rankChecks??=[]).push({format,geometry:rankGeometry,reopened:true,focusReturned:true,readOnly:true});

        await page.evaluate(()=>window.__control.notify("arena:progress-updated"));
        await new Promise(r=>setTimeout(r,850));assert.equal(await page.$(visibleTour),null,"pas de réouverture au même événement");
        await tap("[data-kq-daily-shortcut] button");
        await page.waitForSelector(visibleTour,{visible:true});
        try { await visibleControls(); }
        catch(error){await take("tour-reouverture-echec");throw error;}
        await take("tour-reouvert");
        // Each format checks the actual navigation through the shell, without performing the activity.
        if(width===390) {
          const expected=await page.evaluate(async()=>{const r=await(await fetch("/api/arena/placard/runs?resume=1")).json();return r.dailyCulture[0];});
          await tap('[data-daily-action="culture"] button');
          await page.waitForFunction(()=>new URL(location.href).searchParams.get("focus")==="cycle");
          const params=new URL(page.url()).searchParams;
          assert.equal(params.get("run"),expected.runId);
          assert.equal(params.get("zone"),expected.zoneId);
          // The action opens the actual culture panel; do not throw dice or save any result.
          await page.waitForSelector('[data-culture-run="'+expected.runId+'"]',{visible:true});
        } else if(width===375) {
          await tap('[data-daily-action="arena"] button');
          await page.waitForSelector('[data-kq-competition]',{visible:true});
          assert.equal(new URL(page.url()).searchParams.get("view"),"competition");
          await page.evaluate(()=>{window.__dailyEvent="new-event";window.__control.notify("arena:progress-updated");});
          await new Promise(r=>setTimeout(r,750));assert.equal(await page.$(visibleTour),null,"pas d'interruption Arène");
        } else if(width===844) {
          await tap('[data-daily-action="lot"] button');
          await page.waitForSelector('[data-placard-stage="market"]',{visible:true});
          assert.equal(new URL(page.url()).searchParams.get("section"),"sales");
        } else {
          await tap(visibleTour+" footer button");
          await page.waitForSelector(visibleTour,{hidden:true});
          await page.evaluate(()=>{window.__dailyEvent="next-confirmed";window.__control.notify("arena:progress-updated");});
          await page.waitForSelector(visibleTour,{visible:true});
          await take("tour-nouvel-evenement");
          await tap(visibleTour+" footer button");
          await page.waitForSelector(visibleTour,{hidden:true});
          await page.evaluate(()=>{window.__dailyNoCulture=true;window.__arenaPulseMode="unavailable";window.__control.owner("different-fixture");});
          await page.waitForFunction(()=>window.__calls.filter(c=>c.path.endsWith("/equipment")).length>=2);
          await new Promise(r=>setTimeout(r,700));
          assert.equal(await page.$(visibleTour),null,"pas d'ancien accueil après changement de compte");
          assert.equal(await page.$("[data-kq-daily-shortcut]"),null);
          report.ownerChangeNoStaleAlert=true;
        }
        assert.equal(await page.evaluate(()=>window.__calls.filter(c=>c.method!=="GET").length),0,"aucune mutation même fictive");
        assert.deepEqual(await page.evaluate(()=>window.__unexpected.map(({path,method,status})=>({path,method,status}))),[]);
        report.results.push({format,geometry,captures,automatic:true,persistent:true,notRepeated:true,entry:"/arene → /arene/placard"});
      } finally {await context.close();}
    }
    if(process.env.KQ_DAILY_RENDEZVOUS_ONLY==='1'&&(!selected||selected.includes('390x844'))){
      const ctx=await browser.createBrowserContext();
      try{
        const page=await ctx.newPage();await isolate(page);await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
        await page.evaluateOnNewDocument(()=>{
          localStorage.setItem("kq:sylvain-guide:v1:journey-local-fixture",JSON.stringify({mode:"off"}));
          const store=Storage.prototype.setItem;
          Storage.prototype.setItem=function(name,value){if(name.startsWith('kq:daily-reminders:'))throw new DOMException('Quota test','QuotaExceededError');return store.call(this,name,value);};
        });
        await page.goto(origin+"/arene/placard?view=hub&dailyEmpty=1",{waitUntil:"domcontentloaded"});
        await page.waitForFunction(()=>window.__calls?.some(c=>c.query==='?action=board')&&window.__calls?.some(c=>c.path.endsWith('/storage')));
        await new Promise(r=>setTimeout(r,500));
        assert.equal(await page.$('[data-kq-daily-shortcut]'),null);
        assert.equal(await page.$('[data-kq-daily-tour]'),null);
        await page.tap('[data-village-objective-trigger]');
        await page.waitForSelector('[data-kq-daily-tour] [data-tour-reminders]',{visible:true});
        assert.equal(await page.$('[data-daily-action]'),null);
        await page.tap('label:has([data-tour-reminders])');
        assert.equal(await page.$eval('[data-tour-reminders]',e=>e.checked),false);
        await page.tap('[data-kq-daily-tour] footer button');
        await page.waitForSelector('[data-kq-daily-tour]',{hidden:true});
        await page.tap('[data-village-objective-trigger]');
        await page.waitForSelector('[data-kq-daily-tour] [data-tour-reminders]',{visible:true});
        assert.equal(await page.$eval('[data-tour-reminders]',e=>e.checked),false);
        report.emptyPreferenceAndDeniedStorage=true;
        assert.equal(await page.evaluate(()=>window.__calls.filter(c=>c.method!=='GET').length),0);
      }finally{await ctx.close();}
      const guideCtx=await browser.createBrowserContext();
      try{
        const page=await guideCtx.newPage();await isolate(page);await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
        await page.evaluateOnNewDocument(()=>localStorage.setItem("kq:sylvain-guide:v1:journey-local-fixture",JSON.stringify({mode:"paused", completed:[], skipped:[], selected:null})));
        await page.goto(origin+"/arene/placard?view=hub",{waitUntil:"domcontentloaded"});
        await page.waitForSelector('[data-sylvain-guide]:not([hidden])',{visible:true});
        await page.evaluate(()=>{window.__arenaNow=Date.parse('2026-12-26T20:01:00Z');window.__arenaBoardMode='late';window.__control.notify('arena:progress-updated');});
        await new Promise(r=>setTimeout(r,500));
        assert.equal(await page.$('[data-kq-daily-tour]'),null);
        assert.equal(await page.evaluate(()=>window.__calls.filter(c=>c.query==='?action=board').length),0);
        await page.tap('[data-sylvain-guide] [data-sylvain-control="close"]');
        await page.waitForSelector('[data-daily-result="ranked"]',{visible:true});
        assert.equal(await page.evaluate(()=>window.__calls.filter(c=>c.method!=='GET').length),0);
        report.guideDeferred=true;
      }finally{await guideCtx.close();}
    }
    if(process.env.KQ_DAILY_CONTINUITY_ONLY==='1'||process.env.KQ_VILLAGE_EVOLUTION_ONLY==='1'||process.env.KQ_DAILY_RENDEZVOUS_ONLY==='1'){assert.deepEqual(report.errors,[]);assert.deepEqual(report.blockedRequests,[]);report.passed=true;return;}
    const context=await browser.createBrowserContext();
    try{
      const page=await context.newPage();await isolate(page);await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
      await page.evaluateOnNewDocument(()=>localStorage.setItem("kq:sylvain-guide:v1:journey-local-fixture",JSON.stringify({mode:"off"})));
      await page.goto(origin+"/arene/placard?view=hub&dailyEmpty=1",{waitUntil:"domcontentloaded"});
      await page.waitForFunction(()=>window.__calls?.some(c=>c.path.endsWith("/storage"))&&window.__calls?.some(c=>c.path.endsWith("/equipment")));
      await new Promise(r=>setTimeout(r,1500));
      assert.equal(await page.$("[data-kq-daily-tour]"),null);
      assert.equal(await page.$("[data-kq-daily-shortcut]"),null);
      report.emptyDoesNotInterrupt=true;
      await page.tap('[data-kq-rank-trigger]');
      await page.waitForSelector('dialog[open] section[aria-label="Mon rang et mes gains"]',{visible:true});
      const rankCta=await page.waitForFunction(()=>[...document.querySelectorAll('dialog[open] button')].find(e=>e.textContent.includes("Classement de l’Arène")));
      const rankElement=rankCta.asElement();
      await rankElement.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
      await rankElement.tap();
      await page.waitForFunction(()=>location.pathname==="/kanab-quest/arene-v9/index.html"&&new URL(location.href).searchParams.get("vue")==="semaine");
      assert.equal(await page.$("dialog[open] section[aria-label='Mon rang et mes gains']"),null);
      report.rankCompetitionNavigation=true;
      report.rankCompetitionTarget=new URL(page.url()).pathname+new URL(page.url()).search;
      // Wait for the static page's actual first read before closing it. The
      // request interceptor supplies a synthetic 503; no championship played.
      for(let attempt=0;!(report.rankBoardMockReads?.length)&&attempt<150;attempt++)await new Promise(resolve=>setTimeout(resolve,100));
      assert.ok(report.rankBoardMockReads?.length,"lecture classement statique isolée par un 503 fictif");

      await page.close();

      const guideContext=await browser.createBrowserContext();
      try {
      const guidePage=await guideContext.newPage();guidePage.setDefaultTimeout(120000);await isolate(guidePage);await guidePage.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
      await guidePage.evaluateOnNewDocument(()=>{localStorage.setItem("kq:sylvain-guide:v1:journey-local-fixture",JSON.stringify({mode:"paused", completed:[], skipped:[], selected:null}));localStorage.removeItem("kq:daily-tour:v1:journey-local-fixture");});
      await guidePage.goto(origin+"/arene/placard?view=hub",{waitUntil:"domcontentloaded"});
      await guidePage.waitForSelector("[data-sylvain-guide]:not([hidden])",{visible:true});
      await guidePage.waitForFunction(()=>window.__calls?.some(c=>c.path.endsWith("/storage"))&&window.__calls?.some(c=>c.path.endsWith("/runs")));
      assert.equal(await guidePage.$("[data-kq-daily-tour]"),null,"guide jamais interrompu");
      await guidePage.tap('[data-sylvain-guide] [data-sylvain-control="close"]');
      await guidePage.waitForSelector("[data-kq-daily-tour]",{visible:true});
      assert.equal(await guidePage.$("[data-kq-navigation-feedback]"),null,"tour après guide sans loader parasite");
      report.guideDeferred=true;
      const tapObjective=async label=>{
        const found=await guidePage.waitForFunction(label=>[...document.querySelectorAll('[data-personal-objectives] button')].find(e=>e.textContent.includes(label)&&!e.disabled&&e.getClientRects().length),{},label);
        const element=found.asElement();
        await element.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
        // Require an actual unobstructed hit after scrolling. A stale DOM
        // handle or a covered button is not a successful mobile tap.
        const position=await guidePage.waitForFunction(label=>{
          const e=[...document.querySelectorAll('[data-personal-objectives] button')].find(e=>e.textContent.includes(label)&&!e.disabled&&e.getClientRects().length);
          if(!e)return null;
          const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
          const hit=document.elementFromPoint(x,y);
          return r.width>=44&&r.height>=44&&hit&&e.contains(hit)?{x,y}:null;
        },{timeout:15000},label);
        const {x,y}=await position.jsonValue();
        await guidePage.touchscreen.tap(x,y);
      };
      await tapObjective("Voir mes missions");
      try { await guidePage.waitForFunction(()=>new URL(location.href).searchParams.get("view")==="missions",{timeout:15000}); }
      catch(error){await guidePage.screenshot({path:resolve(directory,"personal-objective-navigation-failed.png")});throw error;}
      await guidePage.waitForSelector('[data-village-toolbar-return]',{visible:true});
      await guidePage.tap('[data-village-toolbar-return]');
      await guidePage.waitForSelector('[data-village-objective-trigger]',{visible:true});
      await guidePage.tap('[data-village-objective-trigger]');
      await guidePage.waitForSelector('[data-personal-objectives] [data-objective-path="arena"]',{visible:true});
      await guidePage.$eval('[data-personal-objectives] [data-objective-path="arena"]',e=>e.scrollIntoView({block:"center",behavior:"instant"}));
      await guidePage.tap('[data-personal-objectives] [data-objective-path="arena"]');
      await tapObjective("Ouvrir l’Arène");
      await guidePage.waitForFunction(()=>new URL(location.href).searchParams.get("view")==="competition"&&!new URL(location.href).searchParams.has("section"));
      assert.equal(await guidePage.evaluate(()=>window.__calls.filter(c=>c.method!=="GET").length),0);
      assert.deepEqual(await guidePage.evaluate(()=>window.__unexpected),[]);
      report.personalNavigation=true;
      }finally{await guideContext.close();}
    }finally{await context.close();}
    assert.deepEqual(report.errors,[]);assert.deepEqual(report.blockedRequests,[]);report.passed=true;
  }catch(error){report.failure=String(error.stack??error);throw error;}
  finally{await writeFile(resolve(directory,"daily-tour-report.json"),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,results:report.results.length,report:resolve(directory,"daily-tour-report.json")}));}
}
