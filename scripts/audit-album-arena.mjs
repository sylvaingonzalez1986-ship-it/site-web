/** Real album components and hook, local synthetic API responses, no credentials. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer, transformWithOxc } from 'vite';
import tailwindcss from '@tailwindcss/postcss';
import { Launcher } from 'chrome-launcher';
import puppeteer from 'puppeteer-core';

const root = process.cwd(), output = resolve(root, 'output/placard-workshop/album');
const controlsOnly = process.argv.includes('--controls-only');
const dataOnly = process.argv.includes('--data-only');
const modules = {
  'album-entry': `import React from 'react';import {createRoot} from 'react-dom/client';import '/src/app/globals.css';
    import '/src/app/site-ui-preview.css';import '/src/components/site-preview/quartier-commerce.css';import '/src/components/site-preview/quartier-account.css';
    import {SiteUiMaterials} from '/src/components/site-preview/SiteUiMaterials';
    import {CollectionAlbumContent} from '/src/components/account/CollectionAlbumClient';
    import {LOTTERY_POINTS_PACK_COST, LOTTERY_DUPLICATE_BURN_RULES} from '/src/lib/lottery-collection';
    import {RARITY_ORDER,rarityLabels} from '/src/lib/lottery-card-ui';
    import profiles from '/src/lib/kq-v8/profils.json';
    const params=new URLSearchParams(location.search),empty=params.has('empty')||params.has('preview');
    const imageUrl='/app/lottery/tcg-card-back-sylvain-v2.webp';
    const reward={rewardDefinitionId:'reward-1',code:'reward',title:'Réduction de collection',description:'Une récompense de démonstration.',kind:'discount',imageUrl:'',discountPercent:10,customPayload:{},priority:1,isActive:true};
    // Only the explicit reload scenario persists a fake server response. No auth or production data.
    const saveKey=params.get('save');
    const state=(saveKey&&JSON.parse(sessionStorage.getItem('mock-'+saveKey)))||{
      tickets: Array.from({length:empty?0:params.has('large')?372:1},(_,i)=>({id:'pack-'+(i+1),ticketNumber:'DEMO-'+(i+1),status:'available'})),
      points:empty?0:params.has('large')?1028:LOTTERY_POINTS_PACK_COST*3,
      burned:false,claimed:false,
    };
    const persist=()=>{if(saveKey)sessionStorage.setItem('mock-'+saveKey,JSON.stringify(state));};
    const tickets=state.tickets;
    function collection(){
      const pages=RARITY_ORDER.map((rarity,p)=>{
        const slots=profiles.filter(x=>x.rarity===rarity).map(({id,name,buddieCode:code},i)=>{
          const owned=!empty&&(![4,8,12,17,24,31,42,49].includes(id)||(params.has('complete')&&rarity==='common'));
          const copies=owned&&id===20&&!state.burned?10:0;
          return {slotIndex:i,cardDefinitionId:'demo-'+id,code,cardNumber:id,name,rarity,imageUrl,description:'Carte de démonstration.',isOwned:owned,
            ownedCount:owned?1+copies:0,burnableCount:copies,burnableInstanceIds:Array.from({length:copies},(_,j)=>code+'-copy-'+j)};
        });
        const owned=slots.filter(s=>s.isOwned).length, total=slots.length;
        const duplicateGroups=slots.filter(s=>s.burnableCount).map(s=>({...s,duplicateCount:s.burnableCount}));
        return {rarity,pageNumber:p+1,label:rarityLabels[rarity],title:'Les '+rarityLabels[rarity],totalSlots:total,ownedUnique:owned,
          missingCount:total-owned,duplicateCopies:duplicateGroups.length?10:0,completionPercent:owned/total*100,isComplete:owned===total,
          rewardStatus:owned<total?'locked':rarity==='common'&&!state.claimed?'claimable':'claimed',
          selectedRewardDefinitionId:rarity==='common'&&state.claimed?reward.rewardDefinitionId:null,
          rewardOptions:[reward],burnOffer:LOTTERY_DUPLICATE_BURN_RULES[rarity]??null,slots,duplicateGroups};
      });
      const totalCards=profiles.length,ownedUnique=pages.reduce((n,p)=>n+p.ownedUnique,0),duplicateCopies=pages[0].duplicateCopies;
      return {collectionId:'demo',collectionCode:'demo',collectionTitle:'Les Buddies',isActive:true,pageOrder:RARITY_ORDER,
        summary:{totalCards,ownedUnique,totalOwnedCopies:ownedUnique+duplicateCopies,duplicateCopies,completionPercent:ownedUnique/totalCards*100,
        completedPages:pages.filter(p=>p.isComplete).length,claimablePages:pages.filter(p=>p.rewardStatus==='claimable').length,availableClaims:state.claimed?1:0},
        pages,availableClaims:state.claimed?[{source:'page_completion',sourceRarity:'common',claim:{id:'claim-1',reward}}]:[],generatedAt:'2026-09-10'};
    }
    window.__writes=[];window.__failPack=params.has('packError');window.__ticketsFailure=params.get('ticketsFailure');
    const json=x=>new Response(JSON.stringify(x),{headers:{'Content-Type':'application/json'}}),realFetch=window.fetch.bind(window);
    window.fetch=async(url,init={})=>{
      if(!String(url).startsWith('/api/'))return realFetch(url,init);
      if(init.method==='POST')window.__writes.push({url,body:init.body?JSON.parse(init.body):null});
      if(String(url).endsWith('/scratch')){
        await new Promise(r=>setTimeout(r,params.has('slow')?1800:80));
        if(window.__failPack){window.__failPack=false;return new Response(JSON.stringify({error:'Réseau momentanément indisponible. Réessaie.'}),{status:503});}
        const cards=RARITY_ORDER.map((rarity,i)=>({id:'reward-card-'+i,cardNumber:i+1,name:['La découverte','Reflet argenté','Pépite dorée','Éclat épique','Héritage légendaire'][i],rarity,imageUrl,ownedCount:i===1?2:1,isBonus:i===3,description:'Carte de démonstration.'}));
        tickets[0].status='scratched';persist();return json({ticketId:'pack-1',ticketNumber:'DEMO-1',scratchedAt:'2026-09-11',card:cards[0],cards,inventory:collection().summary,bonusPrize:{title:'Bonus de démonstration'}});
      }
      if(url==='/api/account/welcome-pack')return json({eligible:params.has('welcome')});
      if(url==='/api/account/pioneer-pack')return json({eligible:!empty,claimed:!empty,available:false,cashCents:500000});
      if(url==='/api/public/collection-preview')return json({album:collection()});
      if(url==='/api/arena/placard/bootstrap')return json({collection:{cards:[]}});
      if(url==='/api/account/collection')return json(collection());
      if(url==='/api/account/tickets'){
        if(init.method==='POST'){const {packCount}=JSON.parse(init.body);state.points-=packCount*LOTTERY_POINTS_PACK_COST;tickets.push({id:'pack-2',ticketNumber:'DEMO-2',status:'available'});persist();return json({granted:packCount});}
        if(window.__ticketsFailure==='network')throw new TypeError('fetch failed');
        if(window.__ticketsFailure==='http')return new Response(JSON.stringify({error:'Lecture des points et packs momentanément indisponible.'}),{status:503,headers:{'Content-Type':'application/json'}});
        if(window.__ticketsFailure==='malformed')return json({tickets});
        return json({tickets,loyalty:{spendablePoints:state.points},config:{seasonLabel:'Saison 01',albumSubtitle:'Les cartes de ta collection, réunies au même endroit.'}});
      }
      if(url==='/api/account/collection/claim'){state.claimed=true;persist();return json({claim:{id:'claim-1'}});}
      if(url==='/api/account/collection/burn'){state.burned=true;persist();return json({claim:{id:'burn-1'}});}
      throw new Error('Route absente de la démonstration : '+url);
    };

    createRoot(document.getElementById('root')).render(React.createElement(React.Fragment,null,React.createElement(SiteUiMaterials),React.createElement(CollectionAlbumContent,{gameOpen:true,embedded:params.has('embedded')})));`,
  'next/image': `import React from 'react';export default function Image({src,fill,priority,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return React.createElement('img',{...props,src,style:{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}});}`,
  'next/link': `import React from 'react';export const useLinkStatus=()=>({pending:false});export default function Link({prefetch,scroll,replace,onNavigate,...props}){return React.createElement('a',props);}`,
  'next/navigation': `export const useRouter=()=>({push:()=>{},refresh:()=>{},replace:()=>{}});export const usePathname=()=>'/profil/collection';export const useSearchParams=()=>new URLSearchParams();`,
  '/src/context/CartContext.tsx': `export const useCart=()=>({isAuthenticated:!new URLSearchParams(location.search).has('preview'),authLoading:false,user:new URLSearchParams(location.search).has('preview')?null:{id:new URLSearchParams(location.search).get('save')||'album-demo'},refreshSession:async()=>{}});`,
};
const server = await createServer({
  root, configFile:false, envDir:false, cacheDir:resolve(output,'vite-cache'), publicDir:resolve(root,'public'),
  optimizeDeps:{include:['react','react-dom','react-dom/client','react/jsx-runtime','react/jsx-dev-runtime','lucide-react','gsap','next/dynamic']},
  resolve:{alias:{'@':resolve(root,'src')}},css:{postcss:{plugins:[tailwindcss({base:root})]}},
  plugins:[{
    name:'album-audit',enforce:'pre',
    resolveId(id){if(id.replaceAll('\\','/').endsWith('/src/context/CartContext'))return '\0/src/context/CartContext.tsx';if(id in modules)return '\0'+id;},
    async load(id){
      if(id.startsWith('\0')&&modules[id.slice(1)])return (await transformWithOxc(modules[id.slice(1)],id+'.tsx',{lang:'tsx',jsx:{runtime:'automatic'}})).code;
    },
    configureServer(vite){vite.middlewares.use((req,res,next)=>{
      if(req.url?.split('?')[0]!=='/')return next();
      res.setHeader('Content-Type','text/html; charset=utf-8');
      res.end(`<!doctype html><html lang="fr" data-site-ui="quartier"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>Album</title><style>@font-face{font-family:AuditDisplay;src:url('/src/app/fonts/BarlowCondensed-Latin-ExtraBold.woff2');font-weight:800}@font-face{font-family:AuditDisplay;src:url('/src/app/fonts/BarlowCondensed-Latin-Black.woff2');font-weight:900}@font-face{font-family:AuditBody;src:url('/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2');font-weight:300 700}:root{--font-display:AuditDisplay;--font-body:AuditBody;--font-sans:AuditBody}body{margin:0}</style><div id="root"></div><script type="module" src="/@id/__x00__album-entry"></script></html>`);
    });},
  }],
  server:{host:'127.0.0.1',port:3197,strictPort:true,hmr:false,watch:{ignored:['**/output/**','**/.next/**']}},
});
let browser,page;const errors=[],results=[];
try {
  await mkdir(output,{recursive:true});await server.listen();
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,defaultViewport:{width:320,height:900,isMobile:true,hasTouch:true},userDataDir:resolve(output,'chrome-profile'),args:['--no-sandbox','--disable-gpu']});
  page=await browser.newPage();page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
  await page.setRequestInterception(true);page.on('request',r=>{const u=new URL(r.url());if(u.protocol==='data:'||(u.hostname==='127.0.0.1'&&u.port==='3197'))void r.continue();else void r.abort();});
  const waitScreen=async(screen)=>{await page.waitForSelector(`[data-album-screen="${screen}"]`);await page.evaluate(()=>document.fonts.ready);};
  const visit=async(query='',screen='lobby')=>{await page.goto('http://127.0.0.1:3197/'+query,{waitUntil:'load',timeout:90000});await waitScreen(screen);};
  const writes=()=>page.evaluate(()=>window.__writes.length);
  const enter=async(mode)=>{
    const before=await writes();
    await page.click(`[data-album-mode-button="${mode}"]`);await waitScreen(mode);
    assert.equal(new URL(page.url()).searchParams.get('albumScreen'),mode);
    assert.equal(await writes(),before,'navigation must not make a POST');
    assert.equal(await page.$('[aria-label="Ouverture du booster"]'),null,'Boosters opens its content before an explicit pack action');
  };
  const back=async()=>{await page.locator('button::-p-text(Retour à l’album)').click();await waitScreen('lobby');};
  const openBooster=async()=>{
    await enter('boosters');await page.locator('button::-p-text(Ouvrir un booster)').click();
    await page.waitForSelector('[aria-label="Glissez pour ouvrir le booster"]');
  };
  const shot=async(name)=>{
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
    return page.screenshot({path:resolve(output,name+'.png')});
  };
  const layout=()=>page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,brokenImages:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src)}));
  const checkFocus=async(selector)=>{
    await page.keyboard.press('Tab');await page.focus(selector);
    assert.ok(await page.$eval(selector,node=>node===document.activeElement&&node.matches(':focus-visible')&&getComputedStyle(node).outlineStyle!=='none'),'keyboard focus stays visible');
  };
  const checkMaterials=async()=>{
    // Read the finished colours, including when reduced motion compresses the opening transition.
    await page.$eval('[data-album-screen]',async root=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      await Promise.allSettled(root.getAnimations().filter(a=>a.effect.getComputedTiming().endTime<1000).map(a=>a.finished));
    });
    const materials=await page.evaluate(()=>{
      const root=document.querySelector('[data-album-screen]');
      const measure=node=>{
        const style=getComputedStyle(node),box=node.getBoundingClientRect();
        return {label:node.textContent.trim().slice(0,70),art:style.borderImageSource,slice:style.borderImageSlice,background:style.backgroundColor,
          border:style.borderTopColor,shadow:style.boxShadow,height:box.height};
      };
      const controls=[...root.querySelectorAll('button[data-album-return], [data-album-tab], [data-album-mode-button], nav[aria-label="Espaces de l’album"] button, [data-ui-shape="control"]')].filter(node=>node.getClientRects().length);
      const panels=new Set(root.querySelectorAll('[data-ui-shape="panel"]'));
      return {background:getComputedStyle(root).backgroundColor,controls:controls.map(measure),panels:[...panels].filter(node=>node.getClientRects().length).map(measure),
        overflow:document.documentElement.scrollWidth>innerWidth+1};
    });
    assert.equal(materials.background,'rgb(255, 249, 235)','the album uses its cream paper background');
    assert.equal(materials.overflow,false);
    assert(materials.controls.length>=4,'navigation controls are present');
    for(const [kind,items] of [['control',materials.controls],['panel',materials.panels]])for(const item of items){
      assert.match(item.art,kind==='control'?/control-[a-z-]+-v2\.webp/:/panel-[a-z-]+-v1\.webp/,`${kind} artwork: ${item.label}`);
      assert.match(item.slice,/fill/,`${kind} artwork fills its centre`);
      assert.equal(item.background,'rgba(0, 0, 0, 0)',`${kind} native background is transparent`);
      assert.equal(item.border,'rgba(0, 0, 0, 0)',`${kind} native border is transparent`);
      assert.equal(item.shadow,'none',`${kind} has no rectangular decorative shadow`);
    }
    if(await page.$('[data-album-screen="boosters"]'))assert(materials.panels.length>0,'content uses printed panels');
    return materials;
  };
  const checkNavigation=async()=>{
    for(const mode of ['boosters','cards','rewards']){
      await visit(`?tab=collection&albumScreen=${mode}&albumPage=silver#album-test`,mode);
      assert.equal(await writes(),0);assert.equal(await page.$('[aria-label="Ouverture du booster"]'),null);
      await page.reload({waitUntil:'domcontentloaded'});await waitScreen(mode);
      if(mode==='cards'){
        await page.waitForSelector('[data-album-sheet]:not([inert]) [data-album-slot="HH2026-010"]');
        await enter('boosters');await page.goBack();await waitScreen('cards');
      }else{
        await back();
        assert.equal(new URL(page.url()).searchParams.get('albumScreen'),null);
        await page.goBack();await waitScreen(mode);
        await page.goForward();await waitScreen('lobby');
        await enter(mode);
      }
      const url=new URL(page.url());assert.equal(url.searchParams.get('tab'),'collection');assert.equal(url.searchParams.get('albumPage'),'silver');assert.equal(url.hash,'#album-test');assert.equal(await writes(),0);
    }
    await visit('?embedded=1&tab=collection&albumPage=silver#album-test');
    await page.evaluate(()=>history.replaceState({...history.state,albumAuditState:'preserved'},''));
    await enterPlacard();await back();await enter('rewards');
    const url=new URL(page.url());assert.equal(url.searchParams.get('albumPage'),'silver');
    assert.equal(url.searchParams.get('embedded'),'1');assert.equal(url.searchParams.get('tab'),'collection');assert.equal(url.hash,'#album-test');
    assert.equal(await page.evaluate(()=>history.state.albumAuditState),'preserved');assert.equal(await writes(),0);
    await visit('?embedded=1&albumScreen=cards&albumCollection=placard','cards');
    await page.waitForSelector('[aria-label="Progression Botte du Chanvrier"]');
    assert.equal(await writes(),0);
    results.push({navigation:{singleClick:true,deepLinks:['boosters','cards','rewards','placard'],reload:true,backForward:true,preservedQueryAndHash:true,preservedHistoryState:true,noWrites:true}});
  };
  const enterPlacard=async()=>{
    await page.locator('[data-album-collections]').click();
    await page.locator('[data-album-mode-button="placard"]').click();
    await page.waitForSelector('[aria-label="Progression Botte du Chanvrier"]');
    assert.equal(new URL(page.url()).searchParams.get('albumCollection'),'placard');
  };
  const checkKeyboard=async()=>{
    const before=await writes();
    await checkFocus('[data-album-mode-button="boosters"]');
    await page.keyboard.press('Enter');await waitScreen('boosters');
    assert.equal(await page.$('[aria-label="Ouverture du booster"]'),null);
    await checkFocus('[data-album-return]');await page.keyboard.press('Enter');await waitScreen('lobby');
    await checkFocus('[data-album-tab="index"]');await page.keyboard.press('Space');await page.waitForSelector('[data-album-entry]');
    await checkFocus('[data-album-tab="book"]');await page.keyboard.press('Enter');await page.waitForSelector('[data-album-binder]');
    assert.equal(await writes(),before,'keyboard navigation must not make a POST');
  };
  const closeDialog=async()=>{
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.querySelector('[role="dialog"]')&&!history.state?.lcbOverlays);
  };
  const checkReader=async(width)=>{
    const strawberry='[data-album-slot="HH2026-020"]', detail='[data-album-reader="HH2026-020"][open]';
    await checkFocus(strawberry);await page.keyboard.press('Enter');await page.waitForSelector(detail);
    assert.match(await page.$eval('[data-album-story]',node=>node.textContent),/Dinamed/i);
    assert.doesNotMatch(await page.$eval(detail,node=>node.textContent),/écouter/i);
    assert.equal(await page.$('audio'),null);
    assert(await page.$('[data-album-reader] a[href^="/arene/placard?"][href*="buddy=HH2026-020"]'));
    assert.equal((await layout()).overflow,false);await shot('detail-'+width);
    await page.locator('[data-album-related="HH2026-037"]').click();await page.waitForSelector('[data-album-reader="HH2026-037"][open]');
    await page.locator('[data-album-reader-back]').click();await page.waitForSelector(detail);
    await page.locator('[data-album-reader-next]').click();await page.waitForSelector('[data-album-reader="HH2026-021"][open]');
    await page.locator('[data-album-reader-prev]').click();await page.waitForSelector(detail);
    await page.locator('[data-album-zoom]').click();await page.waitForSelector('dialog[data-album-zoomed][open]');
    await page.keyboard.press('Escape');await page.waitForSelector('dialog[data-album-zoomed]',{hidden:true});
    await closeDialog();assert(await page.$eval(strawberry,node=>node===document.activeElement));
    await page.locator('[data-album-tab="stories"]').click();await page.waitForSelector(detail);await closeDialog();
    assert.equal(await writes(),0);
  };
  const checkIndex=async(width)=>{
    await page.locator('[data-album-missing]').click();await page.waitForSelector('[data-album-filter="missing"]');
    const count=async n=>page.waitForFunction(n=>document.querySelectorAll('[data-album-entry]').length===n,{},n);
    await count(8);
    await page.locator('[data-album-entry="HH2026-024"]').click();
    await page.waitForSelector('[data-album-reader="HH2026-024"][open]');
    assert(await page.$('[data-album-story]'));
    assert.equal(await page.$('[data-album-reader] img[src*="hh2026-024"]'),null,'missing art stays covered');
    await closeDialog();
    await page.locator('[data-album-filter="dupes"]').click();await count(1);
    await page.locator('[data-album-filter="all"]').click();await count(52);
    await shot('index-'+width);
    const input=await page.waitForSelector('input[type="search"]');
    await input.type('Strawberry');
    await page.waitForFunction(()=>document.querySelectorAll('[data-album-entry]').length<52);
    await page.locator('[data-album-entry="HH2026-020"]').click();await page.waitForSelector('[data-album-reader="HH2026-020"][open]');
    await closeDialog();assert.equal(await input.evaluate(e=>e.value),'Strawberry');
    await page.locator('[data-album-tab="book"]').click();await page.waitForSelector('[data-album-binder]');
    assert.equal(await writes(),0);
  };

  const checkSheets=async(width)=>{
    const sheet=i=>'[data-album-sheet="'+i+'"]:not([inert])';
    await page.waitForSelector(sheet(1));
    if(width===390){
      const slot=await page.waitForSelector('[data-album-slot="HH2026-022"]'),bounds=await slot.boundingBox();
      const x=Math.floor(bounds.x+bounds.width/2),y=Math.floor(bounds.y+bounds.height/2);
      await page.touchscreen.touchStart(x,y);
      for(let dx=20;dx<=240;dx+=20)await page.touchscreen.touchMove(x-dx,y);
      await page.touchscreen.touchEnd();
    }else await page.locator('[data-album-next]').click();
    await page.waitForSelector(sheet(1),{hidden:true});
    await page.waitForFunction(()=>{const n=document.querySelector('[data-album-sheet]:not([inert])');return n&&n.getBoundingClientRect().left>=0});
    await page.locator('[data-album-prev]').click();await page.waitForSelector(sheet(1));
    await page.locator('[data-album-contents]').click();
    await page.locator('[data-album-chapter="silver"]').click();
    await page.waitForFunction(()=>new URL(location.href).searchParams.get('albumPage')==='silver');
    await page.waitForSelector('[data-album-sheet]:not([inert]) [data-album-slot="HH2026-010"]');
    await page.locator('[data-album-contents]').click();await page.locator('[data-album-chapter="common"]').click();
    await page.waitForSelector(sheet(1));
    await page.waitForFunction(()=>new URL(location.href).searchParams.get('albumPage')!=='silver');
    assert.equal(await writes(),0);
  };
  const checkBalances=async()=>{
    await visit('?large=1');
    assert.match(await page.$eval('[data-album-lobby] h1 + p',n=>n.textContent),/44 \/ 52/);
    assert.match(await page.$eval('[data-album-points]',n=>n.textContent),/1\s?028 points/);
    assert.match(await page.$eval('[data-album-mode-button="boosters"]',n=>n.textContent),/372 boosters/i);
    await enter('boosters');await back();await enter('rewards');await back();
    assert.match(await page.$eval('[data-album-mode-button="boosters"]',n=>n.textContent),/372 boosters/i);
    assert.equal(await writes(),0);
    results.push({points:1028,packs:372,owned:44,total:52,noWrites:true});
  };

  await checkBalances();
  if (dataOnly) {
    for (const failure of ['http','network','malformed']) {
      await visit('?ticketsFailure='+failure);
      await page.waitForSelector('[data-album-load-error]');
      const lobby=await page.$eval('[data-album-lobby]',el=>el.textContent);
      assert.match(lobby,/Points indisponibles/);assert.doesNotMatch(lobby,/0 booster|0 points disponibles/);
      await enter('boosters');
      assert.equal(await page.$eval('[data-ui-account="points-action"]',el=>el.disabled),true);
      assert.equal(await page.$('button::-p-text(Ouvrir un booster)'),null);
      assert.equal((await layout()).overflow,false);await shot('data-unavailable-'+failure);
      assert.equal(await writes(),0);
      await page.evaluate(()=>{window.__ticketsFailure=null;});
      await page.locator('[data-album-load-error] button').click();
      await page.waitForFunction(()=>!document.querySelector('[data-album-load-error]')&&!document.querySelector('[data-ui-account="points-action"]').disabled);
      assert.match(await page.$eval('[data-ui-account="album-action"]',el=>el.textContent),/300/);
      assert(await page.$('button::-p-text(Ouvrir un booster)'));assert.equal(await writes(),0);
      results.push({failure,unknownInsteadOfZero:true,manualReadRecovery:true,noWrites:true});
    }
    await visit();await enter('boosters');
    await page.evaluate(()=>{window.__ticketsFailure='http';});
    await page.locator('[data-ui-account="points-action"]').click();
    await page.waitForSelector('[data-album-load-error]');
    assert.match(await page.$eval('[data-ui-account="album-action"]',el=>el.textContent),/300/,'failed refresh preserves the last confirmed balance');
    assert.match(await page.$eval('[data-album-load-error]',el=>el.textContent),/derniers montants connus/);
    assert(await page.$eval('[data-ui-account="points-action"]',el=>el.disabled));
    assert(await page.$eval('button::-p-text(Ouvrir un booster)',el=>el.disabled));
    assert.equal(await writes(),1);await shot('data-stale-after-purchase');
    await page.evaluate(()=>{window.__ticketsFailure=null;});
    await page.locator('[data-album-load-error] button').click();
    await page.waitForFunction(()=>!document.querySelector('[data-album-load-error]'));
    assert.match(await page.$eval('[data-ui-account="album-action"]',el=>el.textContent),/200/);
    assert.match(await page.$eval('[data-album-screen]',el=>el.textContent),/2 boosters disponibles/);
    assert.equal(await writes(),1,'recovery never replays the purchase');
    await shot('data-recovered-after-purchase');
    results.push({refreshFailurePreservesKnownData:true,staleActionsDisabled:true,recoveredPoints:200,recoveredPacks:2,noPurchaseReplay:true});
    await visit('?empty=1');await enter('boosters');
    assert.equal(await page.$('[data-album-load-error]'),null);assert.match(await page.$eval('[data-album-screen]',el=>el.textContent),/0 booster disponible/);
    assert(await page.$eval('[data-ui-account="points-action"]',el=>el.disabled));
    assert.deepEqual(errors,[]);
    await writeFile(resolve(output,'data-report.json'),JSON.stringify({passed:true,results,confirmedEmpty:true,errors},null,2));
    console.log(JSON.stringify({passed:true,checks:results.length+1,output}));
  } else {
  await checkNavigation();
  if (controlsOnly) {
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
    const checkReturn = async (label) => {
      const control = await page.$eval('[data-album-return]', node => {
        const style = getComputedStyle(node), box = node.getBoundingClientRect();
        const icon = node.querySelector('svg').getBoundingClientRect(), text = node.querySelector('span').getBoundingClientRect();
        return { label: node.textContent, height: box.height, art: style.borderImageSource, slice: style.borderImageSlice,
          aligned: Math.abs(icon.y + icon.height / 2 - text.y - text.height / 2) <= 2,
          contained: icon.left >= box.left + 8 && icon.right < text.left && text.right <= box.right - 8,
          overflow: document.documentElement.scrollWidth > innerWidth + 1 };
      });
      if(label==='L’Arène'){
        assert.match(control.label,/Kanab Quest.*Arène/);
        assert.equal(await page.$eval('[data-album-return]',node=>node.getAttribute('href')),'/arene');
        assert.ok(control.height>=44 && control.aligned && !control.overflow);
        return control;
      }
      assert.equal(control.label, label);
      assert.ok(control.height >= 44, 'return controls retain a touch target');
      assert.match(control.art, /control-(?:paper|gold)-v2\.webp/, 'complete plate artwork');
      assert.match(control.slice, /fill/, 'the plate includes a filled centre');
      assert.ok(control.aligned && control.contained, 'icon and text are centred inside the plate');
      assert.equal(control.overflow, false);
      return control;
    };
    for (const width of [320,390,768,1440]) {
      console.log('Album control audit:',width);
      await page.setViewport({width,height:900,isMobile:width<700,hasTouch:width<700});
      await visit();
      results.push({width,screen:'lobby',...await checkReturn('L’Arène'),materials:await checkMaterials()});
      await page.$('[data-album-return]').then(button=>button.screenshot({path:resolve(output,`return-arena-${width}.png`)}));
      await checkFocus('[data-album-return]');
      await shot(`controls-lobby-${width}`);
      await checkKeyboard();
      for (const mode of ['boosters','rewards']) {
        await enter(mode);
        results.push({width,screen:mode,...await checkReturn('Retour à l’album'),materials:await checkMaterials()});
        if(mode==='boosters') {
          const points=await page.$eval('[data-ui-account="album-action"]',node=>({text:node.textContent,foreground:getComputedStyle(node.querySelector('strong')).color,input:getComputedStyle(node.querySelector('input')).backgroundColor}));
          assert.match(points.text,/Points disponibles/);
          console.log(JSON.stringify({width,points}));
        }
        await shot(`controls-${mode}-${width}`);
        await page.focus('[data-album-return]');await page.keyboard.press('Enter');await page.waitForSelector('[data-album-lobby]');
      }
    }
    await visit('?embedded=1');
    await page.evaluate(()=>{document.documentElement.dataset.siteUi='original';});
    results.push({embedded:true,...await checkReturn('L’Arène'),materials:await checkMaterials()});
    await enter('rewards');
    results.push({embedded:true,...await checkReturn('Retour à l’album'),materials:await checkMaterials()});
    assert.deepEqual(errors,[]);
    await writeFile(resolve(output,'controls-report.json'),JSON.stringify({passed:true,results,errors},null,2));
    console.log(JSON.stringify({passed:true,checks:results.length,output}));
  } else {
  for(const width of [320,390,768,1440]) {
    console.log('Album and booster audit:',width);
    await page.setViewport({width,height:width<700?844:1000,isMobile:width<700,hasTouch:width<700});await visit();
    await shot('album-'+width);const check=await layout();assert.equal(check.overflow,false);assert.deepEqual(check.brokenImages,[]);
    assert(await page.$('img[src="/app/lottery/album-classeur.webp"]'));
    assert.equal(await page.$$eval('[data-album-tab]',els=>els.length),3);
    const materials={lobby:await checkMaterials()};await checkKeyboard();
    await enter('rewards');materials.rewards=await checkMaterials();await checkFocus('[data-album-return]');await back();
    await checkReader(width);await checkIndex(width);await checkSheets(width);
    await enterPlacard();assert.equal((await layout()).overflow,false);await shot('placard-'+width);
    await back();await enter('boosters');materials.boosters=await checkMaterials();await checkFocus('[data-album-return]');
    await page.locator('button::-p-text(Ouvrir un booster)').click();await page.waitForSelector('[aria-label="Glissez pour ouvrir le booster"]');
    assert.equal(await writes(),0,'displaying a pack does not open it');
    assert(await page.$('img[src="/app/lottery/sealed-booster-pack-sylvain-v3.webp"]'));
    await new Promise(r=>setTimeout(r,750));await shot('pack-sealed-'+width);
    const pack=await page.$('[aria-label="Glissez pour ouvrir le booster"]'),bounds=await pack.boundingBox();
    if(width===390){
      const x=bounds.x+bounds.width*.15,y=bounds.y+bounds.height*.4;
      await page.touchscreen.touchStart(x,y);await page.touchscreen.touchMove(x+20,y);await page.touchscreen.touchEnd();assert.equal(await page.evaluate(()=>window.__writes.length),0);
      await page.touchscreen.touchStart(x,y);await page.touchscreen.touchMove(x+bounds.width*.75,y);await page.touchscreen.touchEnd();
    }else{
      await page.locator('::-p-text(Ouvrir le pack)').click();
      await page.evaluate(()=>document.querySelector('[aria-label="Glissez pour ouvrir le booster"]')?.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})));
    }
    await page.waitForSelector('[data-pack-phase="opening"]');await shot('pack-tear-'+width);await page.waitForSelector('[data-pack-phase="cards"]');
    assert.equal(await page.evaluate(()=>window.__writes.filter(w=>w.url.endsWith('/scratch')).length),1);
    const rarities=['common','silver','gold','epic','legendary'];
    for(let i=0;i<5;i++){
      await page.waitForSelector('[data-card-motion="ready"]');
      assert(await page.$('[data-card-revealed="false"]'));
      if(width===390&&i===1){const box=await (await page.$('[data-card-revealed]')).boundingBox();await page.touchscreen.touchStart(box.x+box.width*.85,box.y+box.height*.5);await page.touchscreen.touchMove(box.x+box.width*.15,box.y+box.height*.5);await page.touchscreen.touchEnd();}
      else{await page.focus('[data-card-revealed]');await page.keyboard.press('Enter');}
      await page.waitForSelector('[data-card-motion="revealed"]');assert(await page.$('[data-card-revealed="true"]'));
      assert.equal(await page.$eval('[data-pack-phase]',e=>e.dataset.rarity),rarities[i]);
      await new Promise(r=>setTimeout(r,180));await shot('pack-'+rarities[i]+'-'+width);
      assert.equal((await layout()).overflow,false);
      if(i<4)await page.click('button[aria-label="Carte suivante"]');
    }
    await page.locator('button::-p-text(Voir les cartes)').click();await page.waitForSelector('[data-pack-phase="recap"]');await new Promise(r=>setTimeout(r,1000));await shot('pack-recap-'+width);
    assert.equal(await page.$$eval('button[aria-label^="Revoir "]',els=>els.length),5);
    await page.locator('button::-p-text(Terminer)').click();assert.equal(await page.$('[aria-label="Ouverture du booster"]'),null);
    results.push({width,...check,materials,pages:true,cardDetails:true,originalBooster:true});
  }
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await visit('?complete=1&save=member');
  await page.locator('[data-album-contents]').click();await page.locator('[data-album-pioneers]').click();
  await page.waitForSelector('#pack-pionniers[open]');
  await page.locator('[data-album-contents]').click();await page.locator('[data-album-claim="common"]').click();
  await page.waitForSelector('#page-reward-title');await closeDialog();
  assert.equal(await writes(),0,'visiting pioneers and checking an available reward does not claim anything');
  await enter('boosters');await shot('boosters-390');
  await page.locator('[data-ui-account="points-action"]').click();await page.waitForFunction(()=>window.__writes.some(w=>w.url==='/api/account/tickets'));
  assert.deepEqual(await page.evaluate(()=>window.__writes[0].body),{packCount:1});
  await page.waitForFunction(()=>document.querySelector('[data-ui-account="album-action"]').textContent.includes('200'));
  await back();await enter('rewards');await shot('rewards-390');
  await page.locator('::-p-text(Choisir mon lot)').click();await page.waitForSelector('#page-reward-title');await shot('reward-390');
  await page.locator('[data-ui-account="reward-option"]').click();await page.waitForFunction(()=>!document.querySelector('[role="dialog"]')&&!history.state?.lcbOverlays);
  await page.locator('::-p-text(Gérer mes doublons)').click();await page.waitForSelector('#duplicate-manager-title');await shot('duplicates-390');
  await page.locator('[data-ui-account="manager-item"]').click();await page.waitForSelector('#duplicate-burn-title');
  await page.locator('::-p-text(Cadeau en grammes)').click();assert.equal(await writes(),2,'previewing a choice does not consume any card');
  await page.locator('button::-p-text(Recycler x10)').click();
  await page.waitForFunction(()=>!document.querySelector('[role="dialog"]')&&!history.state?.lcbOverlays);
  assert.deepEqual(await page.evaluate(()=>window.__writes),[
    {url:'/api/account/tickets',body:{packCount:1}},
    {url:'/api/account/collection/claim',body:{pageRarity:'common',rewardDefinitionId:'reward-1'}},
    {url:'/api/account/collection/burn',body:{rarity:'common',instanceIds:Array.from({length:10},(_,i)=>'HH2026-020-copy-'+i),rewardChoice:'gift'}},
  ]);
  await page.reload({waitUntil:'domcontentloaded'});await waitScreen('rewards');
  assert.match(await page.$eval('[data-album-available-rewards]',node=>node.textContent),/Réduction de collection/);
  assert.match(await page.$eval('[data-ui-account="album-action"]',node=>node.textContent),/Lots à choisir/);
  assert.match(await page.$eval('[aria-label="Progression des récompenses"]',node=>node.textContent),/Lot réclamé · Réduction de collection/);
  assert.deepEqual(await page.$$eval('button[data-ui-account="album-action"]',items=>items.map(i=>i.disabled)),[true,true]);
  await back();
  assert.match(await page.$eval('[data-album-points]',n=>n.textContent),/200 points/);
  assert.match(await page.$eval('[data-album-mode-button="boosters"]',n=>n.textContent),/2 boosters/i);
  await page.locator('[data-album-tab="index"]').click();
  await page.locator('[data-album-entry="HH2026-020"]').click();await page.waitForSelector('[data-album-reader="HH2026-020"][open]');
  assert(await page.$('[data-album-reader] img[src*="hh2026-020"]'),'the original card survives recycling');
  await closeDialog();assert.equal(await writes(),0,'no action replay on refresh');
  await visit('?empty=1&save=other');
  assert.match(await page.$eval('[data-album-points]',node=>node.textContent),/^0 point/);
  assert.match(await page.$eval('[data-album-lobby] h1 + p',node=>node.textContent),/^0 \/ 52/);
  assert.equal(await page.$('[data-album-slot] img'),null,'no card illustration carried over from the previous member');
  assert.equal(await writes(),0);
  results.push({separateProfiles:true,purchaseOnce:true,claimOnce:true,duplicateIdsVerified:true,retainedOriginal:true,verifiedOnReload:true});

  assert(await page.$eval('[data-album-mode-button="boosters"]',e=>e.textContent.includes('0 booster')));assert.equal((await layout()).overflow,false);await shot('empty-390');
  await enter('boosters');assert(await page.$eval('[data-ui-account="points-action"]',e=>e.disabled));
  assert.equal(await page.$('button::-p-text(Ouvrir un booster)'),null);
  await visit('?preview=1');assert(await page.$('a[href="/compte/inscription?next=/profil/collection"]'));assert.equal((await layout()).overflow,false);await shot('preview-390');
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);await visit('?embedded=1');
  await page.evaluate(()=>{document.documentElement.dataset.siteUi='original';});
  await checkMaterials();await checkKeyboard();await enter('rewards');await checkMaterials();assert.equal((await layout()).overflow,false);
  await visit('?packError=1');await openBooster();await page.focus('[aria-label="Glissez pour ouvrir le booster"]');await page.keyboard.press('Enter');
  await page.waitForSelector('[data-pack-phase="error"]');await shot('pack-error');await page.locator('::-p-text(Réessayer)').click();await page.waitForSelector('[data-pack-phase="cards"]');
  assert.equal(await page.evaluate(()=>window.__writes.filter(w=>w.url.endsWith('/scratch')).length),2);
  await page.locator('::-p-text(Tout révéler)').click();await page.waitForSelector('[data-pack-phase="recap"]');
  await new Promise(r=>setTimeout(r,3300));assert(await page.$('[data-pack-phase="recap"]'));
  await page.click('button[aria-label^="Revoir Héritage légendaire"]');assert(await page.$('[data-card-revealed="true"]'));
  assert(await page.$$eval('[data-pack-phase] *',els=>els.every(el=>getComputedStyle(el).animationName==='none')));
  await page.keyboard.press('Escape');assert.equal(await page.$('[aria-label="Ouverture du booster"]'),null);
  await page.setViewport({width:320,height:480,isMobile:true,hasTouch:true});await visit('?slow=1');await openBooster();
  await page.locator('::-p-text(Ouvrir le pack)').click();await page.locator('::-p-text(Passer l’animation)').click();await page.waitForSelector('[data-pack-phase="cards"]');
  assert.equal(await page.evaluate(()=>window.__writes.filter(w=>w.url.endsWith('/scratch')).length),1);
  await page.locator('::-p-text(Tout révéler)').click();await shot('pack-small-height');assert.equal((await layout()).overflow,false);
  await page.focus('button[aria-label="Fermer"]');await page.keyboard.down('Shift');await page.keyboard.press('Tab');await page.keyboard.up('Shift');assert(await page.$eval('[role="dialog"]',el=>el.contains(document.activeElement)));
  await page.keyboard.press('Escape');
  assert.deepEqual(errors,[]);await writeFile(resolve(output,'report.json'),JSON.stringify({passed:true,results,purchase:true,claim:true,duplicates:true,empty:true,preview:true,reducedMotion:true,pack:{touch:true,keyboard:true,allRarities:true,bonus:true,noDuplicateRequests:true,retry:true,skip:true,manualRecap:true,shortViewport:true,focusTrap:true},errors},null,2));
  console.log(JSON.stringify({passed:true,output}));
  }
  }
} catch(error) {
  await page?.screenshot({path:resolve(output,'failure.png')}).catch(()=>{});
  console.error(JSON.stringify({errors,url:page?.url(),state:await page?.evaluate(()=>document.body.innerText.slice(0,600)).catch(()=>''),error:error.message}));
  throw error;
} finally {await browser?.close();await server.close();}
