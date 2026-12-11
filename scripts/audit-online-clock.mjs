/** Compare the real listing editor and shelf with a frozen, fictional checkout. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build, transformWithOxc } from 'vite';
import { Launcher } from 'chrome-launcher';
import puppeteer from 'puppeteer-core';

const root = process.cwd();
const baselineRef = process.argv[2] ?? '0d993f9';
const out = resolve(root, 'output/online-clock');
const entry = resolve(out, 'entry.tsx');
await mkdir(out, { recursive: true });
const font = (name) => readFile(resolve(root,'src/app/fonts',name)).then(buf=>buf.toString('base64'));
const display = await font('BarlowCondensed-Latin-Black.woff2');
const body = await font('SpaceGrotesk-Latin-Variable.woff2');
const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kanab Quest · Horloge du comptoir</title><link rel="stylesheet" href="./game.css"><style>@font-face{font-family:AuditDisplay;src:url(data:font/woff2;base64,${display});font-weight:900}@font-face{font-family:AuditBody;src:url(data:font/woff2;base64,${body});font-weight:300 700}:root{--font-display:AuditDisplay,Arial;--font-body:AuditBody,system-ui;--font-sans:AuditBody,system-ui}*{box-sizing:border-box}body{margin:0;background:#f6efd9;color:#162e25;font-family:AuditBody,system-ui,sans-serif}#root{max-width:980px;padding:12px;margin:auto}button,input{font:inherit}</style><main id="root"></main><script src="./game.js" defer></script></html>`;
const modules = {
  'next/image': 'import React from "react";export default function Image({fill,sizes,priority,...props}){return <img {...props}/>}',
  'next/link': 'import React from "react";export default function Link({prefetch,replace,scroll,...props}){return <a {...props}/>}',
  'next/navigation': 'export const useRouter=()=>({push:()=>{},replace:()=>{}});export const usePathname=()=>"/";export const useSearchParams=()=>new URLSearchParams(location.search);',
};
await writeFile(entry, `
  import React from 'react';
  import {createRoot} from 'react-dom/client';
  import {KqOnlineDashboard,KqOnlineStore} from '@/components/placard/KqOnlineStore';
  import {createKqOnlinePreview} from '@/lib/kanab-quest-online';
  import {createKqBusinessPreview} from '@/lib/kanab-quest-business';
  const at=Date.UTC(2026,11,10,12), fast=location.search.includes('fast'), prepare=location.search.includes('prepare');
  const online=createKqOnlinePreview(at);
  online.followers=200;
  online.listings=[{id:'essai',stockId:'stock',name:'Récolte d’essai',route:'raw',formatGrams:5,packagingCode:'kraft-5',
    packetPriceCents:913,initialPackets:4,remainingPackets:4,soldPackets:0,status:'active',qualityScore:5.8,baseUnitCents:180,
    createdAt:new Date(at-(4*3600000-5*60000)/(fast?3:1)).toISOString()}];
  const business=createKqBusinessPreview(at);
  const data={online,business,gameClockCutoverAt:fast?new Date(at-7200000).toISOString():undefined,
    cashCents:10000,reputation:0,clients:0,revision:0,computerOwned:true,internetRenew:false,
    campaign:null,stocks:[],receipts:[],rawLots:[],electricityOutstandingCents:0,marketVolumes:{},ownVolumes:{},routeSales:{}};
  const stock={id:'stock',flowerName:'Récolte d’essai',route:'raw',juryScore:5.8,baseUnitCents:180,initialUnits:300,remainingUnits:300};
  if(prepare){online.listings=[];data.stocks=[stock];}
  window.actions=[];
  createRoot(document.getElementById('root')).render(prepare?<KqOnlineStore data={data} busy={false} selectedStockId='stock' onAsk={(...args)=>window.actions.push(args)} onOpenShop={()=>{}}/>:<KqOnlineDashboard data={data} busy={false}
    onAsk={(...args)=>window.actions.push(args)} onOpenShop={()=>{}} onPrepareStock={()=>{}}/>);
`);

const trackedPaths = ['src/components/placard/KqListingPricing.tsx', 'src/components/placard/KqOnlineStore.tsx', 'src/lib/kanab-quest-shop-strategy.ts'];
for (const phase of ['before', 'after']) {
  const dist = resolve(out, phase);
  const baseline = new Map(phase === 'before' ? trackedPaths.map(path =>
    [resolve(root, path), execFileSync('git', ['show', baselineRef + ':' + path], { encoding:'utf8' })]) : []);
  await build({ root, configFile:false, publicDir:false, envDir:false, logLevel:'error', base:'./',
    resolve:{ alias:{ '@':resolve(root,'src') } }, define:{ 'process.env.NODE_ENV':JSON.stringify('production') },
    plugins:[{name:'kq-clock-audit', enforce:'pre',
      resolveId(id){ if (Object.hasOwn(modules,id)) return '\0'+id; },
      async load(id){ if (baseline.has(id)) return baseline.get(id);
        if(id.startsWith('\0') && Object.hasOwn(modules,id.slice(1))) return (await transformWithOxc(modules[id.slice(1)],'stub.tsx',{lang:'tsx',jsx:{runtime:'automatic'}})).code;
      }}],
    build:{outDir:dist,emptyOutDir:true,lib:{entry,name:'KqClockAudit',formats:['iife'],fileName:()=> 'game.js',cssFileName:'game'}}});
  await writeFile(resolve(dist,'index.html'),html);
}

const browser=await puppeteer.launch({executablePath:Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
const results=[];
try {
  const page=await browser.newPage();
  const errors=[];
  // Serve image files requested by the actual game UI without contacting a server.
  await page.setRequestInterception(true);
  page.on('request', async request=>{
    const url=new URL(request.url());
    if(url.protocol==='file:' && url.pathname.startsWith('/placard/')){
      const path=resolve(root,'public','.'+decodeURIComponent(url.pathname));
      if(!path.startsWith(resolve(root,'public/placard')+'/')) return void request.abort();
      try { return void await request.respond({contentType:path.endsWith('.webp')?'image/webp':'image/png',body:await readFile(path)}); }
      catch { return void request.abort(); }
    }
    return void (url.protocol==='file:' || url.protocol==='data:' ? request.continue() : request.abort());
  });
  page.on('pageerror',error=>{errors.push(error.message);console.error(error.message)});
  for(const [width,height] of [[320,740],[390,844],[844,390],[1440,900]]){
    const touch=width<1000;
    await page.setViewport({width,height,isMobile:touch,hasTouch:touch});
    for(const phase of ['before','after']){
      const rates=[];
      for(const fast of [false,true]){
        await page.goto('file://'+resolve(out,phase,'index.html')+(fast?'?fast=1':''));
        const card=await page.waitForSelector('[data-online-listing]');
        const shelf=await card.evaluate(node=>node.innerText.match(/([\d,]+) commande.*jour réel/)[1]);
        const button=await page.waitForSelector('[data-online-listing] button[aria-expanded]');
        if(touch) await button.tap(); else { await button.focus(); await page.keyboard.press('Enter'); }
        const form=await page.waitForSelector('[data-online-listing] form');
        await page.evaluate(()=>document.fonts.ready.then(()=>true));
        const result=await form.evaluate(node=>({
          rate:[...node.querySelectorAll('dt')].find(t=>t.textContent.includes('jour réel')).nextElementSibling.textContent,
          text:node.innerText, price:node.querySelector('input').value,
          fits:document.documentElement.scrollWidth <= window.visualViewport.width+1,
        }));
        assert.equal(result.price,'9.13');
        assert.equal(result.fits,true);
        if (phase==='after'){
          assert.equal(result.rate,shelf);
          assert.match(result.text,fast?/1 min 40 s en temps réel/:/5 min en temps réel/);
        } else if (fast) assert.notEqual(result.rate,shelf);
        if(width===390) await form.screenshot({path:resolve(out,`${phase}-${fast?'fast':'normal'}-390.png`)});
        // A preset exposes the seven-day panel; its inspection must not submit a price change.
        const preset=await form.$('button[aria-pressed]');
        if(touch) await preset.tap(); else { await preset.focus(); await page.keyboard.press('Enter'); }
        const summary=await form.$('summary');
        if(touch) await summary.tap(); else { await summary.focus(); await page.keyboard.press('Enter'); }
        assert.match(await form.evaluate(node=>node.querySelector('details').innerText),/Contribution estimée sur 7 jours réels/);
        const close=await page.evaluateHandle(()=>[...document.querySelectorAll('[data-online-listing] form button')].find(b=>b.textContent.trim()==='Fermer'));
        if(touch) await close.asElement().tap(); else { await close.asElement().focus(); await page.keyboard.press('Enter'); }
        await page.waitForSelector('[data-online-listing] form',{hidden:true});
        assert.match(await page.evaluate(()=>document.activeElement.textContent),/Modifier le prix/);
        assert.deepEqual(await page.evaluate(()=>window.actions),[]);
        await page.goto('file://'+resolve(out,phase,'index.html')+'?prepare=1'+(fast?'&fast=1':''));
        await page.waitForFunction(()=>document.querySelector('input[type=number][min="0.01"]'));
        const priceInput=await page.$('input[type=number][min="0.01"]');
        await priceInput.focus();
        assert.equal(await priceInput.evaluate(node=>node.value),''); await priceInput.type('9.13');
        const prepareRate=await page.evaluate(()=>document.body.innerText.match(/([\d,]+) commande[^\n]*\n?par jour réel/)?.[1]);
        assert.equal(prepareRate,shelf,'Prepare and shelf use the same rate with the same audience');
        assert.deepEqual(await page.evaluate(()=>window.actions),[]);
        results.push({width,height,phase,speed:fast?3:1,prepare:prepareRate,shelf,editor:result.rate});
        rates.push(result.rate);
      }
      if(phase==='after') assert.notEqual(rates[0],rates[1]);
      else assert.equal(rates[0],rates[1]);
    }
  }
  assert.deepEqual(errors,[]);
  await writeFile(resolve(out,'report.json'),JSON.stringify(results,null,2));
  console.log(JSON.stringify(results));
} finally { await browser.close(); }
