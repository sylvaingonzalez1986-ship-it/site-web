import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { checkoutRevision, captureDigest } from "./lib/kq-mobile-release-evidence.mjs";

// Real public entry -> real Shell/Loïc/Entrepôt/Buddies and static V9 practice.
// The existing Loïc fixture models all account calls locally; browser network is
// allowlisted to this server and never sends an API request to a real backend.
export async function auditFirstMinutes({ origin, browser, root }) {
  const revision = checkoutRevision(root);
  const dir = resolve(root, 'output/onboarding-private', new Date().toISOString().replace(/[:.]/g,'-'));
  await mkdir(dir,{recursive:true});
  const report={revision,physicalDevice:false,runner:'Chromium/Puppeteer tactile; moteur et composants réels, compte fictif',formats:[],networkBlocked:[],errors:[],realApiCalls:0,passed:false};
  const guide='[data-sylvain-guide]';
  const quick='[data-kq-first-minutes]';
  const stateKey='kq:sylvain-guide:v1:loic-local-fixture';
  const proofKey='kq:loic:dice:proof:v1:loic-local-fixture';
  try {
    const formats=[[320,640],[375,558],[844,390],[390,844]];
    for (const [width,height] of formats.filter(([w,h])=>!process.env.KQ_FIRST_MINUTES_FORMATS||process.env.KQ_FIRST_MINUTES_FORMATS.split(',').includes(`${w}x${h}`))) {
      const format=`${width}x${height}`;
      const context=await browser.createBrowserContext();
      const page=await context.newPage();
      let phase='entry';
      const captures=[];
      try {
        page.setDefaultTimeout(20000);
        page.on('pageerror',e=>report.errors.push({format,phase,error:e.message}));
        await page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true});
        await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
        await page.evaluateOnNewDocument(()=>{try{if(!localStorage.getItem('kanab-quest.language.v1'))localStorage.setItem('kanab-quest.language.v1','fr');}catch{}});
        await page.setRequestInterception(true);
        page.on('request',req=>{
          const url=new URL(req.url());
          if(['data:','blob:'].includes(url.protocol)) return void req.continue();
          if(url.origin!==origin||url.pathname.startsWith('/api/')||req.method()!=='GET') {report.networkBlocked.push({format,path:url.pathname,method:req.method()});return void req.abort();}
          void req.continue();
        });
        const wait=(s)=>page.waitForSelector(s,{visible:true});
        const tap=async(sel, scroll=true)=>{
          const el=await wait(sel);
          if(scroll) await el.evaluate(n=>n.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
          assert(await el.evaluate(n=>{const r=n.getBoundingClientRect();return r.width>=44&&r.height>=44&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}), sel+' is not touchable');
          await el.tap();
        };
        const take=async(name)=>{const path=`${name}-${format}.png`;await page.screenshot({path:resolve(dir,path)});captures.push({path,sha256:captureDigest(resolve(dir,path))});};
        const guideState=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),stateKey);
        const fixture=()=>page.evaluate(()=>({farm:window.loicFixture.read(),calls:window.loicFixture.calls,pack:window.__fixture && {points:window.__fixture.points,counts:window.__fixture.buddieCounts,requests:window.__fixture.requests,tickets:window.__fixture.tickets}}));
        await page.goto(origin+'/arene',{waitUntil:'domcontentloaded'});
        const place=await wait('[data-arena-place="jouer"] [data-arena-label]');
        await place.evaluate(n=>n.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
        assert(await place.evaluate(n=>{const r=n.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('[data-arena-place]')?.getAttribute('data-arena-place')==='jouer';}));
        await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),place.tap()]);
        assert.equal(new URL(page.url()).pathname,'/arene/placard');
        await wait(quick);
        await page.evaluate(()=>document.fonts.ready);
        await page.waitForFunction(()=>document.querySelector('[data-village-unavailable=true]')||[...document.querySelectorAll('[data-village-prototype] [role=status]')].some(n=>n.textContent.startsWith('Village 3D prêt')),{timeout:60000});
        phase='first-actions geometry';
        const geometry=await page.$$eval(quick+' button',nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();const a=node.closest('[data-sylvain-guide]').getBoundingClientRect();return {name:node.textContent.trim(),w:r.width,h:r.height,full:r.left>=0&&r.right<=innerWidth+1&&r.top>=Math.max(0,a.top)-1&&r.bottom<=Math.min(a.bottom,innerHeight)+1,hit:node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};}));
        assert.equal(geometry.length,3);
        assert.equal(geometry[0].name,"Préparer mon bac");
        assert.equal(geometry[1].name,"Plus tard");
        assert.equal(await page.$(quick+' [data-first-minute=arena], '+quick+' [data-first-minute=cards]'),null);
        assert(geometry.every(x=>x.w>=44&&x.h>=44&&x.hit&&x.full),JSON.stringify(geometry));
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
        assert.equal(await guideState(),null);
        await take('arrivee');
        const before=await fixture();
        assert.deepEqual(before.farm.ownedBuddies,[]);
        assert.equal(before.pack.points,0);
        assert.deepEqual(before.calls.filter(c=>c.method!=='GET'),[]);
        if(width===320) {
          phase='incomplete history, direct retry';
          await page.goto(origin+'/arene/placard?view=hub&history-test=error',{waitUntil:'domcontentloaded'});
          const retry=guide+' [data-sylvain-control=start]';
          await wait(retry);
          assert.equal(await page.$(quick),null);
          assert.match(await page.$eval(retry,n=>n.textContent),/Vérifier ma progression/);
          await take('historique');
          await page.evaluate(()=>{window.loicFixture.historyRepaired=true;});
          await tap(retry);
          await wait(quick);
          assert.equal(await page.$('[data-sylvain-library]'),null);
          assert.equal(await guideState(),null);
          assert.deepEqual((await fixture()).calls.filter(c=>c.method!=='GET'),[]);
          report.historyRetry={direct:true,writeFree:true};
        }
        if(width===390) {
          phase='pack welcome';
          // The previous direct invitation link remains valid. In a regular game
          // this choice is reached while looking for a variety at sowing time.
          await page.goto(origin+'/arene/placard?view=shop&section=buddies&guide=first-packs',{waitUntil:'domcontentloaded'});
          await wait('[data-buddie-pack-shop]');
          assert.equal(new URL(page.url()).searchParams.get('section'),'buddies');
          assert.equal(new URL(page.url()).searchParams.get('guide'),'first-packs');
          await wait('[data-buddie-pack-welcome]:enabled');
          assert.equal(await page.$(guide+':not([hidden])'),null,'no repeated invitation while opening the welcome pack');
          assert.deepEqual((await fixture()).calls.filter(c=>c.method==='POST'),[]);
          await take('pack-offert');
          await tap('[data-buddie-pack-welcome]:enabled');
          await wait('[data-buddie-pack-open]:enabled');
          assert.deepEqual((await fixture()).farm.ownedBuddies,[]);
          await tap('[data-buddie-pack-open]:enabled');
          await tap('[data-pack-phase=idle] [data-open-action]:enabled');
          await wait('[data-pack-phase=cards]');
          await (await page.waitForFunction(()=>[...document.querySelectorAll('[data-pack-phase=cards] button')].find(x=>x.textContent.trim()==='Tout révéler'))).asElement().tap();
          await wait('[data-pack-phase=recap]');
          assert.equal(await page.$$eval('[data-pack-phase=recap] button[data-buddie]',n=>n.length),3);
          await take('pack-ouvert');
          await (await page.waitForFunction(()=>[...document.querySelectorAll('[data-pack-phase=recap] button')].find(x=>x.textContent.trim()==='Terminer'))).asElement().tap();
          await page.waitForSelector('[data-pack-phase]',{hidden:true});
          const awarded=await fixture();
          assert.equal(awarded.farm.ownedBuddies.length,3);
          assert.equal(awarded.pack.points,0);
          assert.equal(awarded.farm.cashCents,before.farm.cashCents);
          assert.equal(awarded.pack.requests.filter(c=>c.method==='POST'&&c.url==='/api/account/welcome-pack').length,1);
          assert.equal(awarded.pack.requests.filter(c=>c.method==='POST'&&c.url.endsWith('/scratch')).length,1);
          assert.equal(await guideState(),null,'Opening packs is not proof of farm gestures');
          await tap('[data-village-toolbar-return]');
          await wait(quick);
          assert.equal(new URL(page.url()).searchParams.get('guide'),null);
          phase='Arena real training';
          await tap(quick+' [data-sylvain-control=book]',false);
          await tap('[data-loic-point-path=arena]');
          await tap('[data-loic-path-detail=arena] button');
          await wait('[data-loic-v9-launch]');
          assert.equal(new URL(page.url()).searchParams.get('guide'),'loic-dice');
          assert.equal(await page.evaluate(k=>localStorage.getItem(k),proofKey),null);
          await take('table-prete');
          await tap('[data-loic-v9-launch]');
          const click=async act=>{await new Promise(r=>setTimeout(r,350));const button=await wait('[data-act="'+act+'"]');await button.tap();};
          await click('loicStart9');
          await wait('.table.play7');
          await click('slot-0');await click('slot-1');
          await take('table-premier-geste');
          for(let index=0;index<5;index++){
            await click('lock');await wait('.table.revealed');
            if(index<4){await click('next');await wait('.table.play7');}
          }
          assert.equal(await page.evaluate(k=>localStorage.getItem(k),proofKey),null);
          await click('menu');await click('loicExit9');
          await wait('[data-loic-v9-launch]');
          assert.match(await page.$eval('[data-loic-v9-launch]',n=>n.textContent),/Reprendre/);
          await page.reload({waitUntil:'domcontentloaded'});await wait('[data-loic-v9-launch]');
          await tap('[data-loic-v9-launch]');
          await wait('.table.revealed');await click('next');await wait('.table.play7');
          await click('lock');await page.waitForFunction(()=>document.body.textContent.includes('Six étapes terminées'));
          await click('loicExit9');await wait('[data-loic-v9-launch]');
          await page.waitForFunction(k=>localStorage.getItem(k)?.startsWith('loic-v9:'),{},proofKey);
          const proof=await page.evaluate(k=>localStorage.getItem(k),proofKey);
          assert.match(proof,/^loic-v9:[a-z0-9-]+$/);
          await take('table-terminee');
          await page.reload({waitUntil:'domcontentloaded'});await wait('[data-loic-v9-launch]');
          assert.equal(await page.evaluate(k=>localStorage.getItem(k),proofKey),proof);
          assert.equal(await guideState(),null);
          const afterPractice=await fixture();
          assert.equal(afterPractice.farm.cashCents,before.farm.cashCents);
          assert.deepEqual(afterPractice.pack.counts,awarded.pack.counts);
          assert.deepEqual(afterPractice.pack.tickets,awarded.pack.tickets);
          assert.equal(afterPractice.pack.points,awarded.pack.points);
          report.practice={sixRounds:true,interruptionAtFive:true,proofUnique:true,packNotGrantedByPractice:true};
          report.welcome={oneClaim:true,oneOpen:true,threeBuddies:true,zeroPoints:true,zeroGameCashDelta:true};
          await tap('[data-village-toolbar-return]');await wait(quick);
          assert.equal(new URL(page.url()).searchParams.get('guide'),null, 'practice marker cannot escape the training view');
          await tap('[data-village-arena-daily]');
          await wait('[data-kq-competition][data-arena-daily-state]');
          assert.equal(await page.$('[data-loic-v9-launch]'),null, 'normal Arena does not open training again');
          await tap('[data-village-toolbar-return]');await wait(quick);
          // English uses the same component and real language preference.
          await page.evaluate(()=>localStorage.setItem('kanab-quest.language.v1','en'));
          await page.reload({waitUntil:'domcontentloaded'});await wait(quick);
          await page.waitForFunction(()=>document.querySelector('[data-kq-first-minutes] h2')?.textContent==='Your first steps');
          assert.equal(await page.$eval(quick+' [data-first-minute=farm]',n=>n.textContent.trim()),'Prepare my bed');
          await take('anglais');
          await page.evaluate(()=>localStorage.setItem('kanab-quest.language.v1','fr'));
          await page.reload({waitUntil:'domcontentloaded'});await wait(quick);
        }
        phase='farm route and receipt';
        await tap(quick+' [data-first-minute=farm]',false);
        await wait('[data-placard-view=workshop]');
        await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.completed.includes('warehouse'),{},stateKey);
        assert.equal((await guideState()).mode,'active');
        assert.equal((await guideState()).completed.includes('install'),false);
        assert.equal((await fixture()).farm.cashCents,before.farm.cashCents);
        assert.equal(await page.$eval(guide+' [data-sylvain-control=close] svg',node=>getComputedStyle(node).display!=='none'&&node.getBoundingClientRect().width>0),true);
        await take('premier-geste');
        if(width===390) {
          await tap('[data-warehouse-first-plan]:enabled');
          if(await page.$('[data-sylvain-target~=install-review]:enabled'))await tap('[data-sylvain-target~=install-review]:enabled');
          await wait('[data-warehouse-plan-payable-cents]');
          const quote=await page.$eval('[data-warehouse-plan-payable-cents]',n=>Number(n.dataset.warehousePlanPayableCents));
          assert(quote>0);
          assert.equal((await guideState()).completed.includes('install'),false);
          await take('devis');
          await tap('[data-warehouse-action=save]:enabled');
          await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.completed.includes('install'),{},stateKey);
          assert.equal((await fixture()).farm.cashCents,before.farm.cashCents-quote);
          const state=await guideState();
          await page.reload({waitUntil:'domcontentloaded'});await wait(guide);
          assert.deepEqual((await guideState()).completed,state.completed);
          assert.equal((await fixture()).farm.cashCents,before.farm.cashCents-quote);
          report.farm={quote,once:true,guideReceipt:true};
        }
        phase='dismissal and former guides';
        await page.evaluate(k=>localStorage.setItem(k,JSON.stringify({version:1,mode:'paused',completed:['warehouse'],skipped:[],selected:null})),stateKey);
        await page.goto(origin+'/arene/placard?view=hub',{waitUntil:'domcontentloaded'});
        await wait(guide+'[data-mode=paused]');
        assert.equal(await page.$(quick),null);
        await tap(guide+' [data-sylvain-control=close]');
        await page.reload({waitUntil:'domcontentloaded'});
        await page.waitForSelector(guide+'[data-mode=off]');
        assert.equal(await page.$(quick),null);
        assert.deepEqual((await guideState()).completed,['warehouse']);
        if(width===375) {
          await page.evaluate(k=>localStorage.removeItem(k),stateKey);
          await page.reload({waitUntil:'domcontentloaded'});await wait(quick);
          await tap(quick+' [data-sylvain-control=close]',false);
          await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector(guide+'[data-mode=off]');
          assert.equal(await page.$(quick),null);
          assert.deepEqual((await guideState()).completed,[]);
          report.directLaterPersists=true;
        }
        report.formats.push({format,geometry,captures,firstRoute:true,pausedPreserved:true,dismissedPersisted:true});
      } catch(error) {
        await page.screenshot({path:resolve(dir,'echec-'+format+'.png')}).catch(()=>undefined);
        report.errors.push({format,phase,error:String(error),captures});
        throw error;
      } finally {await context.close();}
    }
    assert.deepEqual(report.errors,[]);
    assert.deepEqual(report.networkBlocked,[]);
    assert.deepEqual(checkoutRevision(root),revision);
    report.passed=true;
  } finally {await writeFile(resolve(dir,'rapport.json'),JSON.stringify(report,null,2));}
}
