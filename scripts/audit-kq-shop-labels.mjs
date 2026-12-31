/** Integrated Commerce → Ma boutique browser recipe; only fictional state and loopback HTTP. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer, transformWithOxc } from "vite";
import puppeteer from "puppeteer-core";
import { Launcher } from "chrome-launcher";

const root = process.cwd(), out = resolve(root,"output/shop-labels");
const port = Number(process.env.KQ_SHOP_REHEARSAL_PORT ?? 3486), origin = "http://127.0.0.1:"+port;
const entry = `import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {KqMarketHub} from '/src/components/placard/KqMarketHub';
import {KqLanguageScope} from '/src/components/placard/KqLanguage';
import {KqStaffRecoveryProvider} from '/src/components/placard/KqStaffRecoveryContext';
import {KqTutorialApiProvider} from '/src/components/placard/KqTutorialApiContext';
import {createKqOperationsLesson,applyKqOperationsRequest,getKqOperationsCommerce} from '/src/lib/kanab-quest-operations-lesson';
import {normalizeKqShopLabel} from '/src/lib/kq-shop-label';
const key='shop-labels-browser-fixture-v1', base='/api/arena/placard/commerce';
let state=createKqOperationsLesson('market');
let auction=0, orders=[], album=[], labels={}, drop='';
const run=(path,method,body={})=>{const result=applyKqOperationsRequest(state,{path,method,body});state=result.state;return result.payload;};
const old=sessionStorage.getItem(key);
if(old){({state,auction,orders,album,labels,drop}=JSON.parse(old));}
else {
 const lot=getKqOperationsCommerce(state).rawLots[0];
 run(base,'POST',{action:'prepare',flowerId:lot.flowerId,route:'raw',expectedCostCents:lot.options.find(row=>row.route==='raw').market.processingCostCents});
 const s=state.trial.commerce.stocks[0], units=Math.floor(s.remainingUnits/2);
 state.trial.commerce.stocks=[{...s,id:'11111111-1111-4111-8111-111111111111',name:'Brume bretonne',initialUnits:units,remainingUnits:units,equivalentUnits:units},{...s,id:'22222222-2222-4222-8222-222222222222',name:'Rivage de test',initialUnits:units,remainingUnits:units,equivalentUnits:units}];
 state.trial.commerce.business.shop.name='Maison témoin';
}
const save=()=>sessionStorage.setItem(key,JSON.stringify({state,auction,orders,album,labels,drop}));
const snapshot=()=>{const result=getKqOperationsCommerce(state);return {...result,online:{...result.online,labelAlbum:album,listings:result.online.listings.map(l=>({...l,label:labels[l.id]??null}))}}};
window.fixture={snapshot,requests:()=>orders,failNext:command=>{drop=command;save();}};
const api={isTutorial:false,notify(){},subscribe(){return ()=>{};},request:async(input,init={})=>{
 const u=new URL(String(input),location.origin);const path=u.pathname+u.search;const method=init.method??'GET';
 if(method==='GET'&&u.pathname===base){
   const view=snapshot();
   // An inventory refresh can reorder the stocks while a draft is open.
   if(orders.some(order=>order.command==='buy-packaging'))view.stocks=[...view.stocks].reverse();
   return Response.json(view);
 }
 const body=init.body?JSON.parse(init.body):{};
 try {
  if(method==='POST')orders.push({command:body.command??body.action,key:body.requestKey,payload:body.payload});
  if(body.command==='save-label'){
   const label=normalizeKqShopLabel(body.payload.label);
   if(!label)throw Error('Étiquette invalide');
   if(!album.some(p=>JSON.stringify(p)===JSON.stringify(label)))album=[label,...album].slice(0,32);
   save();return Response.json({action:'save-label',labelAlbum:album});
  }
  const previousListings=body.command==='create-listing'?new Set(snapshot().online.listings.map(l=>l.id)):null;
  const value=run(path,method,body);
  if(previousListings){
   const listingId=value.listingId??snapshot().online.listings.find(l=>!previousListings.has(l.id))?.id;
   if(listingId&&!(listingId in labels))labels[listingId]=body.payload.label??null;
  }
  if(method==='POST')save();
  if(drop&&(drop===body.command)){
   drop='';save();await Promise.resolve();throw new TypeError('Réponse perdue après validation');
  }
  return Response.json(value);
 }catch(e){if(e instanceof TypeError)throw e;return Response.json({error:e.message},{status:400});}
}};
function Game(){const [section,setSection]=useState('dashboard');const [listingId,setListingId]=useState();
 return <KqLanguageScope><KqStaffRecoveryProvider ownerId="11111111-aaaa-4111-8111-111111111111"><KqTutorialApiProvider api={api}>
 <main><KqMarketHub section={section} initialListingId={listingId} onSectionChange={(section,id)=>{setSection(section);setListingId(id)}} onOpenShop={()=>{}} /></main>
 </KqTutorialApiProvider></KqStaffRecoveryProvider></KqLanguageScope>;
}
createRoot(document.getElementById('root')).render(<Game/>);`;
const modules = {
  entry,
  "next/image": "import React from 'react';export default function Image({src,fill,priority,preload,unoptimized,loader,quality,placeholder,blurDataURL,style,...props}){return <img {...props} src={typeof src==='string'?src:src.src} style={style}/>;}",
  "next/link": "import React from 'react';export const useLinkStatus=()=>({pending:false});export default function Link({prefetch,scroll,replace,...p}){return <a {...p}/>;}",
  "next/navigation": "export const usePathname=()=>'/arene/placard';export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push(){},replace(){},refresh(){}});",
  "next/dynamic": "import React from 'react';export default function dynamic(load){const View=React.lazy(()=>load().then(x=>({default:x.default??x})));return p=><React.Suspense fallback={null}><View {...p}/></React.Suspense>;}",
};
const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Boutique de recette</title><style>
@font-face{font-family:AuditDisplay;src:url(/src/app/fonts/BarlowCondensed-Latin-Bold.woff2);font-weight:700 900}
@font-face{font-family:AuditBody;src:url(/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2);font-weight:400 700}
:root{--font-display:AuditDisplay, sans-serif;--font-body:AuditBody,sans-serif;--font-sans:AuditBody,sans-serif;--font-game-display:AuditDisplay,sans-serif}
*{box-sizing:border-box}body{margin:0;color:#182b23;background:#274a41;font-family:var(--font-body)}main{background:#fff3d8;max-width:1120px;padding:8px;margin:auto}button,input,select{font-family:inherit}
</style><div id="root"></div><script type="module" src="/@id/__x00__entry"></script></html>`;
await mkdir(out,{recursive:true});
const server=await createServer({root,configFile:false,envDir:false,cacheDir:resolve(out,"vite-cache"),resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},
 optimizeDeps:{noDiscovery:true,include:["react","react-dom","react-dom/client","react/jsx-runtime","react/jsx-dev-runtime","lucide-react","@vercel/analytics/react"]},
 plugins:[{name:"shop-label-rehearsal",enforce:"pre",resolveId(id){if(id in modules)return "\0"+id;},
 async load(id){if(id.startsWith("\0")&&modules[id.slice(1)])return(await transformWithOxc(modules[id.slice(1)],id+".tsx",{lang:"tsx",jsx:{runtime:"automatic"}})).code;},
 configureServer(vite){vite.middlewares.use((req,res,next)=>{if(req.url?.split("?")[0]!=="/")return next();res.setHeader("Content-Type","text/html");res.end(html);});}}],
 server:{host:"127.0.0.1",port,strictPort:true,hmr:false,watch:null}});
const reports=[];
let browser,page;
try {
 await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
 const widths=process.env.KQ_SHOP_SINGLE_WIDTH ? [[Number(process.env.KQ_SHOP_SINGLE_WIDTH),844]] : [[320,640],[390,844],[844,390],[1366,800]];
 for(const [width,height] of widths){
  page=await browser.newPage();page.setDefaultTimeout(25000);
  const external=[],errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.setRequestInterception(true);
  page.on("request",r=>{if(r.url().startsWith(origin+"/")||r.url().startsWith("data:"))void r.continue();else{external.push(r.url());void r.abort();}});
  await page.setViewport({width,height,hasTouch:width<1000,isMobile:width<1000});
  await page.evaluateOnNewDocument(()=>{localStorage.setItem("kanab-quest.language.v1","fr");});
  await page.goto(origin+"/",{waitUntil:"domcontentloaded",timeout:120000});
  const select=async(sel)=>{console.log(width,sel);const target=await page.waitForSelector(sel,{visible:true});await (width<1000?target.tap():target.click());};
  const textButton=async(text,scope)=>{console.log(width,text);const target=await page.waitForFunction((label,scope)=>[...document.querySelectorAll(scope+" button")].find(b=>!b.disabled&&b.getClientRects().length&&b.textContent.trim().includes(label)),{},text,scope);await (width<1000?target.asElement().tap():target.asElement().click());};
  const fixture=()=>page.evaluate(()=>window.fixture.snapshot());
  const attempts=()=>page.evaluate(()=>window.fixture.requests());
  const edit='dialog[open]:has([data-ink-scroll])';
  const fields=edit+' [data-ink-row] input:not([type=checkbox])';
  const tabs=edit+' [role=tab]';
  const confirm='dialog[open]:not(:has([data-ink-scroll]))';
  const workshop=()=>select('[data-shop-workspace-tab=atelier]');
  await workshop();
  const pack = '[data-shop-packing]';
  const form = '[aria-label="Préparer des paquets pour la vente en ligne"]';
  await page.waitForSelector(pack+' [data-shop-my-lot]',{visible:true});
  assert.equal(await page.$$eval('[data-workspaces] button',buttons=>buttons.filter(b=>b.getClientRects().length).length),0);
  assert.equal(await page.$(pack+' select, '+pack+' [type=range]'),null);
  assert.equal(await page.$$eval('[data-shop-my-lot] button',buttons=>buttons.length),1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Packaging fits');
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>setTimeout(r,200))});
  const metrics=await page.$eval(form,node=>({height:node.offsetHeight,quantityOffset:Math.round(node.querySelector('input[type=number]').getBoundingClientRect().top-node.getBoundingClientRect().top)}));
  console.log('Mesures',width,JSON.stringify(metrics));
  await page.screenshot({path:resolve(out,`paquets-${width}.png`),fullPage:true});
  await select(pack+' header button');
  await page.waitForSelector('[data-shop-workspace-tab=ventes][aria-selected=true]',{visible:true});
  await workshop();
  await textButton("Changer de lot",form);
  await select('[aria-label="Choisir le lot"] button:last-child');
  assert.match(await page.$eval(form+' h3',n=>n.textContent),/Rivage de test/);
  await select(form+' [type=radio][value="10"]');
  assert.equal(await page.$eval(form+' [type=radio][value="10"]',n=>n.checked),true);
  await select(form+' [type=radio][value="printed"]');
  await page.waitForFunction(()=>document.body.textContent.includes("Active ton identité de marque"));
  await select(form+' [type=radio][value="kraft"]');
  await select(form+' [type=radio][value="5"]');
  await textButton("Changer de lot",form);
  await select('[aria-label="Choisir le lot"] button:first-child');
  await page.type(form+' [inputmode=decimal]','9,13');
  await textButton("Revenir à",form);
  assert.equal((await attempts()).length,0,"Choosing stock, format or packaging never writes");
  if(width===320){
    // Leave and re-enter so the default lot, never explicitly picked, is tested as well.
    await select(pack+' header button');
    await workshop();
  }
  await select('[data-shop-my-lot] button:first-of-type');
  await page.waitForSelector(fields,{visible:true});
  assert.deepEqual(await page.$$eval(tabs,n=>n.map(x=>x.textContent.trim())),["Décor","Style","Texte","Album"]);
  const write=async i=>{const h=(await page.$$(fields))[i];await h.focus();await page.keyboard.down("Control");await page.keyboard.press("a");await page.keyboard.up("Control");await page.keyboard.type(["Brume atelier","Édition du large","Série 1 · 5 g"][i]);};
  await write(0);await page.keyboard.press("Enter");
  await write(1);await page.keyboard.press("Enter");
  await write(2);await page.keyboard.press("Enter");
  assert.deepEqual(await page.$$eval(fields,x=>x.map(n=>n.value)),["Brume atelier","Édition du large","Série 1 · 5 g"]);
  await page.screenshot({path:resolve(out,`etiquette-${width}.png`)});
  const before=await fixture();assert.equal((await attempts()).length,0,"Editing must not write");
  await select(edit+' [aria-label="Fermer sans imprimer"]');
  await select('[data-shop-my-lot] button:first-of-type'); // Reprise on the same draft.
  assert.deepEqual(await page.$$eval(fields,x=>x.map(n=>n.value)),["Brume atelier","Édition du large","Série 1 · 5 g"]);
  await select(edit+' [data-primary]');
  await page.waitForSelector(edit,{hidden:true});
  assert.deepEqual((await fixture()).stocks,before.stocks);
  assert.equal((await fixture()).cashCents,before.cashCents);
  assert.equal((await fixture()).online.labelAlbum[0].name,"Brume atelier");
  const qty=form+' [aria-label^="Quantité de"]';
  assert.equal(await page.$eval(qty,el=>el.value),"2","Only the missing packages are prefilled");
  if(width===390){
    await page.focus(qty);await page.keyboard.down("Control");await page.keyboard.press("a");await page.keyboard.up("Control");await page.keyboard.type("10");
  }
  await page.evaluate(()=>window.fixture.failNext("buy-packaging"));
  await textButton("Acheter ·","[class*=purchase]");
  await textButton("Confirmer",confirm);
  await page.waitForFunction(()=>window.fixture.requests().some(x=>x.command==="buy-packaging"));
  if(width===390){
    await page.waitForSelector(confirm+' [role="alert"]');
    await select(confirm+' [aria-label="Fermer la confirmation"]');
    await textButton("Reprendre la demande","body");
    await page.waitForSelector(confirm,{visible:true});
    const reprise=await page.$eval(confirm,n=>n.innerText);
    assert.doesNotMatch(reprise,/Aucun débit immédiat/i);
    assert.match(reprise,/2,50/);
  }
  await textButton("Confirmer",confirm);
  await page.waitForSelector(confirm,{hidden:true});
  const purchase=(await attempts()).filter(x=>x.command==="buy-packaging");
  assert.equal(purchase.length,2);assert.equal(purchase[0].key,purchase[1].key);
  assert.equal((await fixture()).online.packaging.find(x=>x.code==="kraft-5").quantity,width===390?10:2);
  assert.match(await page.$eval(form+' h3',n=>n.textContent),/Brume bretonne/);
  await page.type(form+' [inputmode=decimal]', '9,13');
  await textButton("mettre en vente",'[aria-label="Préparer des paquets pour la vente en ligne"]');
  await textButton("Confirmer",confirm);
  await page.waitForSelector('[data-shop-workspace-tab=vitrine]',{visible:true});
  const saved=await fixture();
  assert.equal(saved.online.listings.length,1);
  assert.equal(saved.online.listings[0].packetPriceCents,913);
  assert.equal(saved.online.listings[0].stockId,before.stocks[0].id);
  assert.equal(saved.online.listings[0].label.variety,"Édition du large");
  assert.equal(saved.stocks[0].remainingUnits,before.stocks[0].remainingUnits-100);
  await select('[data-shop-workspace-tab=vitrine]');
  await page.waitForSelector("[data-shop-featured]",{visible:true});
  await textButton("Vue client","[data-shop-showcase]");
  await textButton("Ajouter au panier test","[data-shop-showcase]");
  assert.ok(await page.$('[data-shop-cart-listing]'));
  assert.deepEqual(await fixture(),saved,"The test basket cannot mutate sales, cash or stock");
  await page.screenshot({path:resolve(out,`vitrine-${width}.png`)});
  await page.reload({waitUntil:"domcontentloaded",timeout:120000});
  await select('[data-shop-workspace-tab=vitrine]');
  await page.waitForSelector("[data-shop-featured]",{visible:true});
  assert.equal((await fixture()).online.listings[0].label.name,"Brume atelier");
  assert.deepEqual(external,[]);
  assert.deepEqual(errors,[]);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), "No horizontal page overflow");
  const description=`${width}×${height}: live components, three editable texts, draft restore, lost-response purchase replay without debit twice, immutable listing, basket and reload.`;
  reports.push(description);console.log(description);
  await page.close();
 }
 await writeFile(resolve(out,"report.json"),JSON.stringify({ok:true,reports},null,2));
} catch(e) {
 if(page) await page.screenshot({path:resolve(out,"failure.png")}).catch(()=>{});
 await writeFile(resolve(out,"report.json"),JSON.stringify({ok:false,reports,error:e.message},null,2));
 throw e;
} finally { await browser?.close(); await server.close(); }
