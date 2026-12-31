import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { contrastRatio, paintedTextContrast } from './lib/kq-rendered-contrast.mjs';
import { SCHEMA, FORMATS, checkoutRevision, captureDigest, menuContrastPassed } from './lib/kq-mobile-release-evidence.mjs';

/** Called by the existing isolated journey harness; no remote account, no requests to real APIs. */
export async function auditMobileReleaseEntry({ origin, output, browser, root }) {
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
  const revision = checkoutRevision(root);
  const generatedAt = new Date().toISOString();
  const directory = resolve(output, generatedAt.replace(/[:.]/g, '-'));
  await mkdir(directory, { recursive: false });
  const errors = [], blockedRequests = [], results = [], arenaDailyJourney = [];
  const report = { schema: SCHEMA, kind: 'private-fixture', runner: 'chromium-puppeteer', physicalDevice: false,
    scope: 'local-real-components-fixture', revision, generatedAt, browserVersion: await browser.version(),
    localNetworkOnly: true, realApiCalls: 0, passed: false, results, arenaDailyJourney, errors, blockedRequests };
  let context, page;let expectedNavigation=null, observedNavigation=null;
  const menuSelector = 'button[aria-label="Ouvrir le menu du quartier"]';
  const save = async name => {
    const path = name + '.png';
    await page.screenshot({path:resolve(directory,path)});
    return {path, sha256:captureDigest(resolve(directory,path))};
  };
  try {
    for (const format of [...FORMATS, "320x640"]) {
      const [width,height] = format.split('x').map(Number);
      context = await browser.createBrowserContext(); page = await context.newPage();
      page.setDefaultTimeout(45000); page.setDefaultNavigationTimeout(120000);
      page.on('pageerror', e => errors.push(String(e.message)));
      await page.evaluateOnNewDocument(()=>{try{if(location.protocol==='http:')localStorage.setItem('kanab-quest.language.v1','fr');}catch{}});
      await page.setRequestInterception(true);
      page.on('request', request => {
        const url = new URL(request.url());
        if (['data:', 'blob:'].includes(url.protocol)) return void request.continue();
        if (request.isNavigationRequest() && url.origin===origin && expectedNavigation===url.pathname+url.search) {observedNavigation=expectedNavigation;return void request.respond({status:200,contentType:'text/html',body:'<!doctype html><title>Destination fixture</title><p>Navigation locale enregistrée</p>'});}
        if (url.origin !== origin || url.pathname.startsWith('/api/') || request.method() !== 'GET') {
          blockedRequests.push({origin:url.origin, path:url.pathname, method:request.method()});
          return void request.abort();
        }
        void request.continue();
      });
      await page.setViewport({width,height,deviceScaleFactor:1,isMobile:true,hasTouch:true});
      await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
      await page.goto(origin+'/arene',{waitUntil:'domcontentloaded'});
      assert.equal(new URL(page.url()).pathname,'/arene');
      const place = '[data-arena-place="jouer"]';
      assert.equal(await (await page.waitForSelector(place)).evaluate(el=>el.getAttribute('href')),'/arene/placard');
      await page.waitForFunction(()=>document.querySelector('[data-arena-scene] > img')?.naturalWidth > 0);
      await page.evaluate(()=>document.fonts.ready);
      // Tap the real map's label, only after confirming it's reachable by hit test.
      const label = place+' [data-arena-label]';
      await page.$eval(label, el=>el.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
      const position = await page.$eval(label, el=>{
        const r=el.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;
        return {x,y,inside:x>=0&&x<innerWidth&&y>=0&&y<innerHeight,hit:document.elementFromPoint(x,y)?.closest('[data-arena-place]')?.getAttribute('data-arena-place')};
      });
      assert.equal(position.inside,true,format+' : libellé Jouer hors écran');
      assert.equal(position.hit,'jouer',format+' : libellé Jouer masqué');
      const captures = [await save('arene-'+format)];
      await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.touchscreen.tap(position.x,position.y)]);
      assert.equal(new URL(page.url()).pathname,'/arene/placard');
      await page.waitForSelector('[data-placard-world][data-kq-skin="estran"]',{visible:true});
      const menu = await page.waitForSelector(menuSelector,{visible:true});
      assert.equal(await menu.evaluate(el=>{
        const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        return r.width>=44&&r.height>=44&&x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&el.contains(document.elementFromPoint(x,y));
      }),true,format+' : menu non accessible au toucher (44 px)');
      await menu.tap();
      await page.waitForFunction(s=>document.querySelector(s)?.getAttribute('aria-expanded')==='true',{},menuSelector);
      const viewport = await page.evaluate(()=>({width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth+1}));
      assert.deepEqual(viewport,{width,height,overflow:false});
      const calls = await page.evaluate(()=>({mutations:window.__calls.filter(call=>call.method!=='GET').length,unexpected:window.__unexpected.map(({path,method,status})=>({path,method,status}))}));
      assert.equal(calls.mutations,0,'Aucune mutation même fictive attendue');
      assert.deepEqual(calls.unexpected,[],'Appels inattendus dans la fixture');
      assert.deepEqual(errors,[]); assert.deepEqual(blockedRequests,[]);
      captures.push(await save('quartier-menu-'+format));
      const firstChoices = await page.$$eval('dialog[open] [data-placard-nav]', nodes => nodes.filter(el => el.getClientRects().length).map(el => el.dataset.placardNav));
      assert.deepEqual(firstChoices, ['workshop','harvests','market','staff','missions','shop']);
      await page.click('dialog[open] [data-more-activities]');
      await page.waitForSelector('dialog[open] [data-placard-nav="hub"]', { visible: true });
      const contrast = await auditMenuContrast(page);
      // Real user entry into the new daily front door, from menu then stable HUD.
      const tap=async selector=>{const el=await page.waitForSelector(selector,{visible:true});await el.evaluate(node=>node.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));assert.ok(await el.evaluate(node=>{const r=node.getBoundingClientRect();return r.width>=44&&r.height>=44&&node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),selector+' not reachable');await el.tap();};
      const hud='[data-village-arena-daily]';
      const dailyMenu='dialog[open] [data-arena-daily-destination] [data-placard-nav="competition"]';
      // The private daily-results feature now reads the existing authenticated board once in the calm village. Verify this is bounded, not a new polling loop.
      const readBoardCount=()=>page.evaluate(()=>window.__calls.filter(c=>c.path.endsWith('/competition-v8')&&c.query==='?action=board').length);
      await page.waitForFunction(()=>window.__calls.some(c=>c.path.endsWith('/competition-v8')&&c.query==='?action=board'));
      assert.equal(await readBoardCount(),1,'Une seule lecture du classement dans le village');
      await new Promise(resolve=>setTimeout(resolve,1700));
      assert.equal(await readBoardCount(),1,'Aucune relecture périodique du classement au repos');
      assert.equal(await page.$eval(dailyMenu,el=>el.closest('nav').firstElementChild.contains(el)),true);
      await tap(dailyMenu);
      await page.waitForSelector('[data-kq-competition][data-arena-daily-state="open"]',{visible:true});
      assert.equal(new URL(page.url()).searchParams.get('view'),'competition');
      await page.waitForFunction(()=>!document.querySelector('[class*=navigationFeedback]'));
      // Test the initial guide remains available and does not obstruct the primary CTA.
      const initialCta=await page.$eval('[data-arena-station="competition-table"]',el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height,visible:r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};});
      assert.ok(initialCta.width>=44&&initialCta.height>=44&&initialCta.visible,`CTA initial visible ${format}: ${JSON.stringify(initialCta)}`);
      if(await page.$('[data-sylvain-guide]:not([hidden]) button[aria-label="Fermer le guide"]')){await tap('[data-sylvain-guide]:not([hidden]) button[aria-label="Fermer le guide"]');await page.waitForFunction(()=>!document.querySelector('[data-sylvain-guide]:not([hidden])'));}
      await page.waitForSelector('[data-arena-week][data-week-state="unranked"]');
      assert.match(await page.$eval('[data-arena-week]',el=>el.textContent),/Pas encore classé/);
      const dailyCaptures=[await save('arena-daily-open-'+format)];
      await tap('[data-kq-competition] [data-kq-chapter] button');
      await page.waitForFunction(()=>!document.querySelector('[data-kq-competition]'));
      // A new daily result may open the summary on returning from a match.
      await page.waitForFunction(()=>document.querySelector('[data-village-arena-daily]')?.getClientRects().length ||
        document.querySelector('[data-placard-lobby] [data-kq-daily-tour]')?.getClientRects().length);
      if (await page.$('[data-village-prototype][data-activity-open] [data-placard-lobby] [data-kq-daily-tour]')) {
        await tap('[data-village-toolbar-return]');
        await page.waitForSelector(hud, {visible:true});
      }
      const hudGeometry=await page.$$eval('[data-village-arena-hud] > header > nav > button',nodes=>nodes.map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};}));
      assert.equal(hudGeometry.length,4);assert.ok(hudGeometry.every(item=>item.w>=44&&item.h>=44&&item.hit&&item.x>=0&&item.x+item.w<=width&&item.y>=0&&item.y+item.h<=height),JSON.stringify(hudGeometry));
      const cameraHit=await page.$$eval('[data-village-arena-hud] [class*=cameraControls] button',nodes=>nodes.filter(el=>el.getBoundingClientRect().width>0).map(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));assert.ok(cameraHit.every(Boolean));
      const badge=await page.$eval(hud+' [data-kq-palette-badge]',el=>({fg:getComputedStyle(el).color,bg:getComputedStyle(el).backgroundColor,text:el.textContent}));const rgb=v=>v.match(/\d+/g).map(Number);assert.equal(badge.text,'!');assert.ok(contrastRatio(rgb(badge.fg),rgb(badge.bg))>=4.5,'Readable badge');
      dailyCaptures.push(await save('arena-daily-hud-'+format));
      await tap(hud);
      await page.waitForSelector('[data-kq-competition][data-arena-daily-state="open"]',{visible:true});
      await page.waitForSelector('[data-arena-week][data-week-state="unranked"]');
      const rankControl='[data-arena-station="competition-board"]';
      assert.match(await page.$eval(rankControl,el=>el.textContent),/Classement/);
      const cards=await page.$$eval('[data-kq-competition] button',nodes=>nodes.filter(el=>el.textContent.trim()==='Mon jeu de duel').map(el=>({w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height})));
      assert.equal(cards.length,1);assert.ok(cards[0].w>=44&&cards[0].h>=44);
      const secondary='[data-kq-competition] details';
      assert.equal(await page.$eval(secondary,el=>el.open),false);
      await tap(secondary+' summary');
      assert.ok(await page.$('[data-arena-daily-challenge]'));assert.ok(await page.$('[data-arena-training]'));
      await tap(secondary+' summary');
      if(format==='390x844'){
        await tap(menuSelector);await page.waitForSelector('dialog[open] [data-kq-language-switch] button[lang="en"]');
        await page.click('dialog[open] [data-kq-language-switch] button[lang="en"]');
        await page.waitForFunction(()=>document.querySelector('[data-kq-language="en"]')&&document.querySelector('[data-arena-daily-destination]')?.textContent.includes('Daily Arena'));
        await page.click('dialog[open] button[class*=drawerClose]');
        await page.waitForFunction(()=>document.querySelector('[data-kq-competition]')?.textContent.includes('Prepare my game'));
        dailyCaptures.push(await save('arena-daily-en-'+format));
        await tap('button[data-placard-menu-trigger]');await page.click('dialog[open] [data-kq-language-switch] button[lang="fr"]');await page.waitForSelector('[data-kq-language="fr"]');
        await page.click('dialog[open] button[aria-label="Fermer le menu"]');
      }
      await page.evaluate(()=>window.__control.arenaMode('unavailable'));
      await page.waitForSelector('[data-kq-competition][data-arena-daily-state="unavailable"] [data-arena-daily-retry]');
      await page.evaluate(()=>window.__control.arenaMode('deposited'));
      await page.waitForSelector('[data-kq-competition][data-arena-daily-state="deposited"] [data-arena-result="available"]');
      assert.equal(await page.$eval('[data-arena-week]',el=>el.dataset.weekState),'ranked');
      assert.match(await page.$eval('[data-arena-week]',el=>el.textContent),/130/);
      dailyCaptures.push(await save('arena-daily-deposited-'+format));
      assert.deepEqual(await page.evaluate(()=>window.__calls.filter(call=>call.method!=='GET')),[]);
      assert.deepEqual(await page.evaluate(()=>window.__unexpected),[]);
      // Observe a real click's intended static page URL without loading the
      // separate game or issuing any real API call; solo iframe separately tested.
      let action='[data-arena-station="competition-table"]';
      expectedNavigation='/kanab-quest/arene-v9/index.html?vue=duels';
      if(format==='390x844'){await tap('[data-kq-competition] details summary');action='[data-arena-daily-challenge]';expectedNavigation='/kanab-quest/arene-v9/index.html?vue=defi';}
      if(format==='844x390'){await page.evaluate(()=>window.__control.arenaMode('open'));await page.waitForSelector('[data-kq-competition][data-arena-daily-state="open"]');await page.waitForSelector('[data-arena-week][data-week-state="unranked"]');expectedNavigation='/kanab-quest/arene-v9/index.html?vue=preparation';}
      if(format==='320x640'){action='[data-arena-result="available"]';expectedNavigation='/kanab-quest/arene-v9/index.html?vue=duels&jour=2026-12-25';}
      observedNavigation=null;
      await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),tap(action)]);
      assert.equal(observedNavigation,expectedNavigation);expectedNavigation=null;
      arenaDailyJourney.push({format,menuEntry:true,hudGeometry,badgeContrast:contrastRatio(rgb(badge.fg),rgb(badge.bg)),initialCta,directRankCards:true,unavailable:true,deposited:true,previousResult:true,staticDestination:observedNavigation,captures:dailyCaptures});
      // Use Back for the original fixture invariants and account state checks.
      await page.goBack({waitUntil:'domcontentloaded'});await page.waitForSelector('[data-placard-world]');
      assert.deepEqual(await page.evaluate(()=>window.__calls.filter(call=>call.method!=='GET')),[]);
      assert.deepEqual(errors,[]); assert.deepEqual(blockedRequests,[]);
      const row={format,width,height,contrast,startPath:'/arene',endPath:'/arene/placard',mutations:calls.mutations,captures,
        checks:{entry:true,'touch-navigation':true,'game-shell':true,viewport:true,menu:true,'menu-contrast':menuContrastPassed(contrast),'no-unexpected-requests':true,'no-mutations':true}};
      if(FORMATS.includes(format))results.push(row);
      else report.extraSmallScreen=row;
      assert.ok(row.checks['menu-contrast'], JSON.stringify(contrast.filter(c=>c.ratio<4.5)));
      await context.close(); context=null; page=null;
    }
    assert.deepEqual(checkoutRevision(root),revision,'Le commit et l’arbre ont changé pendant le test');
    assert.ok(results.every(item=>item.checks['menu-contrast']), JSON.stringify(results.flatMap(item=>item.contrast.filter(c=>c.ratio<4.5).map(c=>({...c,format:item.format})))));
    report.passed=true;
  } catch (error) {
    errors.push(String(error.stack ?? error));
    if(page) await save('failure').catch(()=>{});
    throw error;
  } finally {
    await context?.close();
    await writeFile(resolve(directory,'fixture-report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
    console.log(JSON.stringify({passed:report.passed,formats:results.map(r=>r.format),report:resolve(directory,'fixture-report.json')}));
  }
}

/** Inspect actual painted text on the real nine-slice material, not transparent CSS backgrounds.
 * Disabled is exercised on an existing destination as an isolated presentation state,
 * without triggering navigation or modifying the fixture model. */
async function auditMenuContrast(page) {
  const checks=[];
  const session=await page.createCDPSession();
  await session.send('DOM.enable'); await session.send('CSS.enable');
  const {root}=await session.send('DOM.getDocument');
  const scope='dialog[open][aria-label="Menu de Kanab Quest"]';
  const destinations=await page.$$eval(scope+' :is([data-placard-nav],[data-placard-nav-workshop])',els=>els.map(el=>el.getAttribute('data-placard-nav')??'atelier'));
  assert.ok(destinations.includes('hub')&&destinations.includes('market'));
  const measure=async(key,state,classes=[],sub=false)=>{
    const selector=scope+(key==='atelier'?' [data-placard-nav-workshop]':` [data-placard-nav="${key}"]`);
    await page.$eval(selector,el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
    const {nodeId}=await session.send('DOM.querySelector',{nodeId:root.nodeId,selector});
    await session.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:classes});
    const label=await page.$(selector+' > span:not([aria-hidden])'+(sub?' > small':''));
    const meta=await label.evaluate(el=>{
      const r=el.getBoundingClientRect(),button=el.closest('button'); const style=getComputedStyle(el),buttonStyle=getComputedStyle(button);
      // Resolve the actual winning border-image source, not a custom property
      // which another selector might have overridden. For this stencil the
      // central face is the second filled path; panels have just one fill.
      const rgb=value=>{const m=value.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/);return m?m.slice(1).map(Number):null;};
      let backgroundRgb=null,material=null;
      for(let node=button;node&&!backgroundRgb;node=node.parentElement){
        const cs=getComputedStyle(node),source=cs.borderImageSource;
        if(source!=='none'){
          const svg=decodeURIComponent(source).match(/<svg\b[\s\S]*<\/svg>/)?.[0];
          if(svg){const doc=new DOMParser().parseFromString(svg,'image/svg+xml');const fills=[...doc.querySelectorAll('path[fill]')].map(p=>p.getAttribute('fill')).filter(fill=>/^#[0-9a-f]{6}$/i.test(fill));const face=fills[doc.documentElement.getAttribute('width')==='204'?1:0];if(face){material=face;backgroundRgb=face.slice(1).match(/../g).map(hex=>parseInt(hex,16));break;}}
          throw Error('Matière non reconnue (pas de mesure CSS fiable)');
        }
        const solid=rgb(cs.backgroundColor);if(solid){backgroundRgb=solid;material=cs.backgroundColor;}
      }
      let foregroundRgb=rgb(style.color);
      // Shared choice hover uses brightness on the whole control. Resolve it
      // for both foreground and face; actual pixel sampling checks the hub.
      const brightness=buttonStyle.filter.match(/^brightness\(([\d.]+)\)$/);
      if(brightness&&foregroundRgb&&backgroundRgb){const apply=values=>values.map(v=>Math.min(255,Math.round(v*Number(brightness[1]))));foregroundRgb=apply(foregroundRgb);backgroundRgb=apply(backgroundRgb);}
      return {text:el.textContent,foreground:style.color,foregroundRgb,backgroundRgb,material,hoverMedia:matchMedia('(hover: hover)').matches,hoverBranchRules:window.__kqHoverProbe?.length??0,outline:buttonStyle.outlineStyle==='solid'&&parseFloat(buttonStyle.outlineWidth)>=2,clip:{x:Math.floor(r.x),y:Math.floor(r.y),width:Math.ceil(r.right)-Math.floor(r.x),height:Math.ceil(r.bottom)-Math.floor(r.y)},ariaCurrent:button.getAttribute('aria-current'),disabled:button.disabled};
    });
    const {clip}=meta;
    assert.ok(clip.x>=0&&clip.y>=0&&clip.x+clip.width<=page.viewport().width&&clip.y+clip.height<=page.viewport().height,`Libellé rogné : ${key} ${JSON.stringify(clip)}`);
    let measurement;
    try {
      assert.ok(meta.foregroundRgb&&meta.backgroundRgb, 'Paire encre/face non reconnue '+key);
      if(state==='focus-visible')assert.equal(meta.outline,true,'Contour focus absent : '+key);
      if(state==='hover')assert.ok(meta.hoverMedia||meta.hoverBranchRules>=2,'Branche CSS de survol non active dans la sonde');
      if(key==='hub'&&state==='current') {
        const capture=async()=>{const {data}=await session.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:true});return sharp(Buffer.from(data,'base64')).extract({left:clip.x,top:clip.y,width:clip.width,height:clip.height}).png().toBuffer();};
        const visible=await capture();
        const prior=await label.evaluate(el=>{const style=el.getAttribute('style');el.style.setProperty('visibility','hidden','important');return style;});
        let hidden;
        try {hidden=await capture();}
        finally {await label.evaluate((el,style)=>style===null?el.removeAttribute('style'):el.setAttribute('style',style),prior);}
        measurement={method:'painted-pixels',...await paintedTextContrast(visible,hidden)};
      } else measurement={method:'computed-face',ratio:Number(contrastRatio(meta.foregroundRgb,meta.backgroundRgb).toFixed(2))};
    } finally {await session.send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:[]});}
    const result={key,state:sub?state+'-detail':state,...meta,...measurement};checks.push(result); console.log('menu-contrast',JSON.stringify({key,state:result.state,ratio:result.ratio,material:result.material,method:result.method}));
  };
  try {
    assert.equal(await page.$eval(scope+' [data-placard-nav="hub"]',el=>el.getAttribute('aria-current')),'page');
    // All real menu destinations at rest, including current item.
    for(const key of destinations){await measure(key,key==='hub'?'current':'rest'); if(key==='hub'&&checks[0].ratio<4.5)return checks; if(await page.$(scope+` [data-placard-nav="${key}"] > span:not([aria-hidden]) > small`))await measure(key,'rest',[],true);}
    await measure('hub','focus-visible',['focus','focus-visible']);
    await measure('market','focus-visible',['focus','focus-visible']);
    // Press state in the original touchscreen media configuration.
    for(const key of ['hub','market'])await measure(key,'pressed',['active']);
    await page.$eval(scope+' [data-placard-nav="market"]',el=>el.disabled=true);
    try {await measure('market','disabled-presentation');}finally{await page.$eval(scope+' [data-placard-nav="market"]',el=>el.disabled=false);}
    // Headless Chromium may have no desktop pointer at all (even when touch
    // emulation is disabled). Exercise the original CSS hover declarations by
    // changing only the matching media condition in this isolated test DOM.
    // This is a synthetic CSS branch probe, not proof of a physical mouse.
    await session.send('Emulation.setTouchEmulationEnabled',{enabled:false});
    await page.evaluate(()=>{
      if(matchMedia('(hover: hover)').matches)return;
      window.__kqHoverProbe=[];
      for(const sheet of document.styleSheets)for(const rule of sheet.cssRules){
        if(rule instanceof CSSMediaRule && /^\(hover:\s*hover\)$/.test(rule.conditionText) && /navDestination|data-kq-palette/.test(rule.cssText)){
          window.__kqHoverProbe.push([rule,rule.media.mediaText]);rule.media.mediaText='all';
        }
      }
      if(window.__kqHoverProbe.length<2)throw Error('Règles de survol du menu non trouvées');
    });
    for(const key of ['hub','market'])await measure(key,'hover',['hover']);
  } finally {
    await page.evaluate(()=>{for(const [rule,media] of window.__kqHoverProbe??[])rule.media.mediaText=media;delete window.__kqHoverProbe;});
    await session.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});await session.detach();
  }
  return checks;
}
