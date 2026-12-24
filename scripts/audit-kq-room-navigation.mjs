/** Real shell, workshop, commerce and confirmations. All data and purchases are local fixtures. */
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = resolve('output/kq-room-navigation');
await mkdir(out, { recursive: true });
let fixture = (await readFile('scripts/audit-placard-warehouse-v4.mjs', 'utf8')).split("if(process.argv.includes('--preview'))")[0];
function replace(from, to) { assert.ok(fixture.includes(from), from); fixture = fixture.replace(from, to); }
replace("'output/warehouse-v4'", JSON.stringify(out));
replace('?? 3248', '?? '+(process.argv.includes('--baseline')?3696:3697));
replace("import { Launcher } from 'chrome-launcher';", "import { Launcher } from 'chrome-launcher';\nimport tailwindcss from '@tailwindcss/postcss';");
replace("import {KqWarehouse} from '/src/components/placard/KqWarehouse';", `
    import '/src/app/globals.css';
    import {PlacardPlayerShell} from '/src/components/placard/PlacardPlayerShell';
    import {KqTutorialApiProvider,createKqTutorialApi} from '/src/components/placard/KqTutorialApiContext';
    import {createKqOperationsLesson,applyKqOperationsRequest,getKqOperationsCommerce} from '/src/lib/kanab-quest-operations-lesson';
    import {createKqOnlinePreview} from '/src/lib/kanab-quest-online';
    let commerce=createKqOperationsLesson('market');
    const queryForCommerce=new URLSearchParams(location.search);
    if(queryForCommerce.has('twoStocks')) commerce=applyKqOperationsRequest(commerce,{path:'/api/arena/placard/commerce',method:'POST',body:{action:'prepare',flowerId:'operations-lesson-flower',route:'raw',expectedCostCents:0}}).state;
    const data=commerce.trial.commerce;
    data.computerOwned=queryForCommerce.has('ownedComputer');
    if(!data.computerOwned){
      const empty=createKqOnlinePreview(commerce.trial.clock);
      empty.site={...empty.site,createdAt:null,active:false};
      data.online=empty;
      data.business.shop={...data.business.shop,createdAt:null,active:false,name:null};
    }
    data.cashCents=queryForCommerce.has('poor')?100:575115;
    if(queryForCommerce.has('twoStocks')){
      const common=data.stocks[0], full=common.equivalentUnits, flower=Math.floor(full/2), extract=Math.min(60,flower-1);
      data.stocks=[{...common,id:'flower-stock',initialUnits:flower,remainingUnits:flower,equivalentUnits:flower},{...common,id:'extract-stock',route:'dry-sift',batchRoute:'dry-sift',initialUnits:extract,remainingUnits:extract,equivalentUnits:full-flower}];
    }
    window.__runFixture=()=>commerce;
    window.__purchases=[];window.__refuseOnce=false;
  `);
replace('window.__requests=[];', "window.__snapshot.businessStartedAt='2026-10-13T00:00:00Z';window.__snapshot.serverNow='2026-10-13T04:00:00Z';window.__snapshot.cashCents=575115;window.__requests=[];");
replace("      if(String(url)==='/api/arena/placard/collection')", `      const path=String(url).split('?')[0];
      if(path==='/api/arena/placard/commerce'){
        if(!init.method||init.method==='GET')return Response.json(getKqOperationsCommerce(commerce));
        const body=JSON.parse(init.body);window.__purchases.push(body);
        if(body.action!=='buy-computer' && !(queryForCommerce.has('twoStocks') && ['quote','sell'].includes(body.action)))throw Error('Écriture hors recette');
        if(window.__refuseOnce){window.__refuseOnce=false;return Response.json({error:'Achat indisponible pour le test'},{status:503});}
        try {
          const result=applyKqOperationsRequest(commerce,{path,method:'POST',body});commerce=result.state;
          // This scenario runs outside tutorial mode. The server issues UUIDs
          // while the offline lesson uses short labels for its own quotes.
          if(body.action==='quote'){
            const label=result.payload.quoteId;
            const quoteId=crypto.randomUUID();
            commerce.quotes[quoteId]=commerce.quotes[label];
            delete commerce.quotes[label];
            return Response.json({...result.payload,quoteId});
          }
          return Response.json(result.payload);
        } catch(error) { console.error(error); return Response.json({error:error.message},{status:400}); }
      }
      if(init.method&&init.method!=='GET')throw Error('Aucun autre achat autorisé pour la recette');
      if(String(url)==='/api/arena/placard/collection')`);
replace("if(String(url)!=='/api/arena/placard/warehouse')throw Error('Unexpected fixture API: '+url);", "if(path!=='/api/arena/placard/warehouse')return Response.json({error:'Hors recette'},{status:404});");
replace("    createRoot(document.getElementById('root')).render(<Fixture/>);", `
    const api=createKqTutorialApi(async (input,init)=>window.fetch(input,init));api.isTutorial=false;api.nativeWarehouse=true;
    createRoot(document.getElementById('root')).render(<KqTutorialApiProvider api={api}><PlacardPlayerShell draftOwnerId="navigation-recette"/></KqTutorialApiProvider>);`);
replace('function Fixture(){const [closed,setClosed]=React.useState(false);return closed?<p data-warehouse-closed>Entrepôt fermé</p>:<KqWarehouse embedded={!query.has(\'modal\')} draftOwnerId={persistenceKey ?? undefined} onClose={()=>{window.__closeCount++;setClosed(true);}}/>;}','');
replace('const server = await createServer', `modules['next/link']+='export const useLinkStatus=()=>({pending:false});';
modules['next/navigation']+='export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);';
modules['next/dynamic']=\`import React from 'react';export default function dynamic(loader,options={}){const Component=React.lazy(()=>loader().then(m=>({default:m.default||m})));return props=><React.Suspense fallback={options.loading?<options.loading/>:null}><Component {...props}/></React.Suspense>}\`;
const server = await createServer`);
replace("publicDir: resolve(root, 'public'), resolve: {alias: {'@': resolve(root, 'src')}},",
  "publicDir: resolve(root, 'public'), define:{'process.env.NEXT_PUBLIC_KQ_ROOM_EQUIPMENT_PREVIEW':'undefined'}, css:{postcss:{plugins:[tailwindcss({base:root})]}}, resolve:{alias:{'@':resolve(root,'src')},dedupe:['react','react-dom']},");
replace("'react-dom/client', 'lucide-react']", "'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'lucide-react', 'three', '@react-three/fiber', '@vercel/analytics/react', 'three/addons/controls/OrbitControls.js', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/utils/BufferGeometryUtils.js']");
replace("if(req.url?.split('?')[0]!=='/')return next();", "if(!['/','/arene/placard'].includes(req.url?.split('?')[0]))return next();");
fixture += String.raw`
const baseline=process.argv.includes('--baseline');
const results=[],errors=[];let browser;
try {
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
  const page=await browser.newPage();page.setDefaultTimeout(Number(process.env.KQ_ROOM_TIMEOUT_MS??26000));page.on('pageerror',e=>errors.push(e.message));
  await page.setRequestInterception(true);
  page.on('request',req=>{const url=new URL(req.url());if(url.protocol==='data:'||url.protocol==='blob:'||url.origin===origin&&!url.pathname.startsWith('/api/'))void req.continue();else void req.abort();});
  const closeBanner=async()=>{const el=await page.$('[data-kq-beta-close]');if(el&&await el.isVisible())await el.click();};
  const closeGuide=async()=>{const guide=await page.$('[data-kq-guide-close]');if(guide&&await guide.isVisible())await guide.click();};
  const go=async q=>{await page.goto(origin+'/arene/placard?compact&'+q,{waitUntil:'domcontentloaded'});};
  const press=async (selector,mobile)=>{const el=await page.waitForSelector(selector,{visible:true});await el.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));if(mobile){
    await page.waitForFunction(e=>{
      const r=e.getBoundingClientRect();
      return !e.disabled && e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    },{timeout:5000},el).catch(async err=>{console.error(await el.evaluate(e=>{const r=e.getBoundingClientRect();return [e.innerText,e.disabled,r.toJSON(),document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.outerHTML.slice(0,200)]}));throw err});
    await el.tap();
  }else{await el.focus();await page.keyboard.press('Enter');}};
  const shot=async label=>{await page.evaluate(()=>document.fonts.ready);await page.$eval('[data-village-activity-panel]',e=>e.scrollTop=0);await page.screenshot({path:resolve(output,label+'.png')});};
  for(const [width,height] of [[320,640],[390,844],[844,390],[1440,900]]){
    if(process.env.KQ_TEST_WIDTH && width!==Number(process.env.KQ_TEST_WIDTH))continue;
    const mobile=width<1000;console.log('Atelier '+width);
    await page.setViewport({width,height,hasTouch:mobile,isMobile:mobile});
    await go(baseline?'view=workshop&catalog=equipment&equipment=COMPUTER&from=market&fromSection=sales&ownedComputer':'view=workshop&section=processing&workshop=machines&from=market&fromSection=sales&ownedComputer');
    await page.waitForSelector('[data-workshop-tabs]',{visible:true});await closeGuide();await closeBanner();
    if(!baseline){
      await page.waitForFunction(()=>document.querySelector('[data-sylvain-control="close"], [data-warehouse-context-navigation] [data-kq-guide-reopen]'));
      const invitation=await page.$('[data-sylvain-control="close"]');
      if(invitation)await press('[data-sylvain-control="close"]',mobile);
    }
    await page.waitForSelector(baseline?'[aria-label="Matériel de vente en ligne"]':'[data-workshop-scene]',{visible:true});
    const layout=await page.$eval('[data-warehouse-v4]',root=>{
      const tabs=root.querySelector('[data-workshop-tabs]');
      const before=[...root.querySelectorAll('button,a[href],summary')].filter(e=>e.checkVisibility() && !!(e.compareDocumentPosition(tabs)&Node.DOCUMENT_POSITION_FOLLOWING)).map(e=>e.textContent.trim());
      return {before,tabsTop:Math.round(tabs.getBoundingClientRect().top-root.getBoundingClientRect().top),horizontalOverflow:root.scrollWidth>root.clientWidth+1};
    });
    await shot('atelier-'+width);
    assert.equal(layout.horizontalOverflow,false);
    if(baseline){results.push({width,...layout});continue;}
    assert.equal(await page.$('[aria-label="Matériel de vente en ligne"]'),null);
    assert.deepEqual(await page.$$eval('nav[aria-label="Commandes du quartier"] > button',nodes=>nodes.filter(n=>n.checkVisibility()).map(n=>n.innerText.trim().replace(/\s+/g,' '))),['Menu','Quartier','Objectif','Mon rang et mes gains']);
    await page.waitForSelector('[data-warehouse-context-navigation] [data-kq-guide-reopen]',{visible:true});
    assert.equal(layout.before.filter(label=>/^(Commerce|Retour au village|Entrepôt)$/.test(label)).length,1,'One visible back destination');
    await press('[data-warehouse-context-navigation] summary',mobile);
    await press('[data-warehouse-action="bilan"]',mobile);
    await page.waitForSelector('[data-warehouse-dashboard]',{visible:true});
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-warehouse-dashboard]',{hidden:true});
    await page.focus('[data-warehouse-context-navigation] summary');await page.keyboard.press('Escape');
    assert.equal(await page.$eval('[data-warehouse-context-navigation] details',el=>el.open),false);
    await press('[data-placard-back="market"]',mobile);
    await page.waitForFunction(()=>new URLSearchParams(location.search).get('section')==='sales');
    assert.deepEqual(await page.evaluate(()=>window.__purchases),[]);

    // Bookmarks and Commerce both lead to the same actual management screen.
    await go('view=workshop&catalog=equipment&equipment=COMPUTER&from=market&fromSection=sales&fromFlower=exact-flower');
    await page.waitForSelector('[data-commerce-computer-buy]',{visible:true});
    assert.equal(new URL(page.url()).searchParams.get('view'),'market');
    assert.equal(new URL(page.url()).searchParams.get('flower'),'exact-flower');
    await shot('commerce-'+width);
    await press('[data-commerce-computer-buy]',mobile);
    await page.waitForSelector('dialog[data-management-confirmation][open]');
    assert.match(await page.$eval('[data-management-confirmation-cost]',e=>e.textContent),/450/);
    await press('[data-management-cancel]',mobile);
    await page.waitForSelector('dialog[data-management-confirmation][open]',{hidden:true});
    assert.equal(await page.evaluate(()=>document.activeElement?.hasAttribute('data-commerce-computer-buy')),true);
    assert.deepEqual(await page.evaluate(()=>window.__purchases),[]);
    if(width===320 || width===390 || width===1440){
      console.log("Retour au lot exact "+width);
      const witness='view=market&section=sales&flower=operations-lesson-flower&lot=extract-stock&twoStocks';
      const back='[aria-label="Retour à la vente"]';
      const online='[data-sales-channel="online"] button';
      await go(witness);
      await page.waitForSelector('[data-commerce-lot="extract-stock"]');
      await press(online,mobile);
      await press('[data-online-computer-link]',mobile);
      await page.waitForSelector('[data-commerce-computer-buy]',{visible:true});
      assert.equal(new URL(page.url()).searchParams.get('lot'),'extract-stock');
      await press('[data-commerce-computer-buy]',mobile);
      await page.waitForSelector('dialog[data-management-confirmation][open]');
      assert.match(await page.$eval('[data-management-confirmation-cost]',e=>e.textContent),/30 min/);
      await press('[data-management-cancel]',mobile);
      await press(back,mobile);
      await page.waitForSelector('[data-commerce-lot="extract-stock"] [data-sales-channel="online"]');
      assert.deepEqual(await page.evaluate(()=>window.__purchases),[]);
      await press(online,mobile);
      await press('[data-online-computer-link]',mobile);
      await page.waitForSelector('[data-commerce-computer-buy]',{visible:true});
      await page.evaluate(()=>window.__runFixture().trial.commerce.stocks[1].remainingUnits=0);
      await press(back,mobile);
      await page.waitForSelector('[data-commerce-missing-lot="extract-stock"]');
      assert.equal(await page.$('[data-commerce-lot="flower-stock"]'),null);
      assert.deepEqual(await page.evaluate(()=>window.__purchases),[]);
    }
    if(width===390){
      console.log('Première vente sans ordinateur');
      await go('view=market&section=sales&flower=operations-lesson-flower&lot=flower-stock&twoStocks');
      await press('[data-sales-channel="wholesale"] button',mobile);
      await page.waitForSelector('[data-sale-estimate]',{visible:true}).catch(async error=>{console.error(await page.$eval('[data-screen]',e=>e.innerText));throw error;});
      await press('[data-sale-review]',mobile);
      await page.waitForSelector('dialog[open] [id="commerce-confirm-title"]').catch(async error=>{console.error(await page.$eval('[data-screen]',e=>e.innerText));throw error;});
      const confirmSale='dialog[aria-labelledby="commerce-confirm-title"][open] footer button:last-child';
      await page.waitForFunction(selector=>document.querySelector(selector)?.textContent.includes('Confirmer'),{},confirmSale);
      await press(confirmSale,mobile);
      await page.waitForSelector('[data-commerce-sale-receipt]',{visible:true}).catch(async error=>{console.error(await page.evaluate(()=>({dialog:document.querySelector('dialog[open]')?.innerText,purchases:window.__purchases})));throw error;});
      assert.deepEqual(await page.evaluate(()=>window.__purchases.map(x=>x.action)),['quote','sell']);
      assert.equal(await page.evaluate(()=>window.__runFixture().trial.commerce.computerOwned),false);
      await go('view=market&section=management&flower=exact-flower');
      await page.waitForSelector('[data-commerce-computer-buy]',{visible:true});
      await page.evaluate(()=>{window.__refuseOnce=true});
      await press('[data-commerce-computer-buy]',mobile);await press('[data-management-confirm]',mobile);
      await page.waitForSelector('[data-management-confirmation-error]',{visible:true});
      await press('[data-management-confirm]',mobile);
      await page.waitForFunction(()=>document.querySelector('[role=status]')?.textContent?.includes('Ordinateur acheté')||document.body.textContent.includes('Ordinateur acheté. Tu peux ouvrir ta boutique ici.'));
      await page.waitForSelector('[data-commerce-computer-buy]',{hidden:true});
      await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(e=>e.textContent.includes('Ouvrir gratuitement') && e.checkVisibility()));
      await page.waitForFunction(()=>document.activeElement?.textContent?.includes('Ordinateur acheté.'));
      assert.match(await page.$eval('[aria-label="Développer ma boutique en ligne"] header',e=>e.textContent),/5[\s\u202f]301,15/);
      assert.deepEqual(await page.evaluate(()=>window.__purchases.map(x=>x.action)),['buy-computer','buy-computer']);
      assert.equal(await page.evaluate(()=>new Set(window.__purchases.map(x=>x.requestKey)).size),1);
      await go('view=market&section=dashboard&flower=exact-flower');
      await press('[data-online-computer-link]',mobile);
      await page.waitForSelector('[data-commerce-computer-buy]',{visible:true});
      assert.equal(new URL(page.url()).searchParams.get('flower'),'exact-flower');
      await page.goBack();
      await page.waitForSelector('[data-online-computer-link]',{visible:true});
      assert.deepEqual(await page.evaluate(()=>window.__purchases),[]);
      for(const section of ['equipment','drying','storage']){
        await go('view=workshop&section='+section);
        await page.waitForSelector('[data-warehouse-v4] [data-kq-chapter] h1',{visible:true});
        assert.equal(await page.$$eval('[data-village-toolbar-return], [data-warehouse-v4] [data-placard-back="hub"]', nodes => nodes.length),1);
        assert.equal(await page.$$eval('[data-village-activity-panel] h1', nodes => nodes.length),1);
        assert.deepEqual(await page.$$eval('nav[aria-label="Commandes du quartier"] > button',nodes=>nodes.filter(n=>n.checkVisibility()).map(n=>n.innerText.trim().replace(/\s+/g,' '))),['Menu','Quartier','Objectif','Mon rang et mes gains']);
        assert.equal(await page.$('[data-warehouse-context-navigation] a[href*="room="], [data-workspace-scene]'),null);
        if(section!=='equipment'){
          assert.equal(await page.$('[data-warehouse-context-navigation] summary'),null);
          await page.waitForSelector(section==='drying'?'[data-dryer-air-plan]':'[data-storage-plan]',{visible:true});
        }
      }
      await go('view=market&section=management&poor');
      const poor=await page.waitForSelector('[data-commerce-computer-buy]',{visible:true});assert.equal(await poor.evaluate(e=>e.disabled),true);
      assert.deepEqual(await page.evaluate(()=>window.__purchases),[]);
      await go('view=market&section=management&ownedComputer');
      // The current Commerce exposes the site under Boutique > Site internet,
      // not the old standalone manager tabs. Verify both active destinations
      // and the loaded progression, not just a visible shell.
      await page.waitForSelector('[data-commerce-space="boutique"][aria-current="page"]',{visible:true});
      await page.waitForSelector('[data-market-section="management"][aria-current="page"]',{visible:true});
      await page.waitForSelector('[data-online-progression]',{visible:true});
      assert.equal(await page.$('[data-commerce-computer-buy]'),null);
      assert.deepEqual(await page.evaluate(()=>window.__purchases),[]);
    }
    results.push({width,...layout,cancelNoPurchase:true,retrySameRequest:width===390,contextualReturn:true,oldLink:true});
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify(results));
  await writeFile(resolve(output,process.env.KQ_TEST_WIDTH?'result-'+process.env.KQ_TEST_WIDTH+'.json':'result.json'),JSON.stringify(results,null,2));
}finally{await browser?.close();await server.close();}
`;
const entry = resolve(out,'fixture.mjs');
await writeFile(entry, fixture);
await import(pathToFileURL(entry).href);
