import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
const out='output/choice-palette';
await mkdir(out,{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.KQ_CHROME||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(process.env.KQ_PALETTE_2D==='1'?['--disable-webgl']:[])]});
const origin=process.env.KQ_TARGET||'http://127.0.0.1:3697';
const routes=[
 ['quartier','','[data-village-building="warehouse"]'],
 ['culture','view=game','[data-warehouse-v4]'],
 ['entrepot','view=workshop','[data-warehouse-v4]'],
 ['sechoir','view=workshop&section=drying','[data-warehouse-v4]'],
 ['stockage','view=workshop&section=storage','[data-warehouse-v4]'],
 ['atelier','view=workshop&section=processing','[data-warehouse-v4]'],
 ['recoltes','view=harvests','[data-placard-stage="harvests"]'],
 ['commerce','view=market&section=management','[data-placard-stage="market"]'],
 ['cartes','view=shop','[data-placard-stage="shop"]'],
 ['ecole','view=school','[data-placard-stage="school"]'],
 ['duels','view=competition','[data-placard-stage="competition"]'],
 ['missions','view=missions','[data-placard-stage="missions"]'],
 ['reseaux','view=social','[data-placard-stage="social"]'],
 ['personnel','view=staff','[data-placard-stage="staff"]'],
 ['banque','view=treasury&section=loans','[data-placard-stage="treasury"]'],
 ['factures','view=staff&section=accounting','[data-placard-stage="staff"]'],
];
const results=[];
const only=process.env.KQ_ONLY?.split(',');
try{
 for(const [name,query,marker] of routes.filter(([name])=>!only||only.includes(name))){
  for(const [width,height] of (process.env.KQ_PALETTE_FAST==='1'?[[390,844]]:['quartier','commerce','entrepot','missions'].includes(name)?[[320,640],[390,844],[844,390],[1440,900]]:[[390,844]])){
   const page=await browser.newPage(),errors=[];
   try{
    await page.setViewport({width,height,hasTouch:width<1024,isMobile:width<1024,deviceScaleFactor:1});
    await page.setRequestInterception(true);
    page.on('request',r=>{const u=new URL(r.url());if(!['data:','blob:'].includes(u.protocol)&&u.origin!==origin)return void r.abort();void r.continue();});
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/arene/placard/?compact&cultures&twoStocks&'+query,{waitUntil:'domcontentloaded'});
    await page.waitForSelector(marker,{visible:true,timeout:15000});
    if(name==='factures'){const tab=await page.$('[data-guide-invoices-tab]');if(tab)await tab.click();}
    await page.evaluate(()=>document.fonts.ready);
    const groups=await page.evaluate(()=>{
     const visible=n=>!!n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden'&&getComputedStyle(n).display!=='none';
     const luminance=rgb=>rgb.map(v=>{const k=v/255;return k<=.04045?k/12.92:((k+.055)/1.055)**2.4;}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
     const ratio=(color,face)=>{if(!face)return 0;const a=color.match(/\d+/g)?.slice(0,3).map(Number);const b=face.slice(1).match(/../g).map(h=>parseInt(h,16));const l=luminance(a),r=luminance(b);return(Math.max(l,r)+.05)/(Math.min(l,r)+.05);};
     const face=el=>{const raw=decodeURIComponent(getComputedStyle(el).borderImageSource);return [...raw.matchAll(/<path fill='(#[0-9a-f]{6})'/gi)][1]?.[1]??null;};
     return [...document.querySelectorAll('[data-kq-palette]')].filter(visible).map(g=>{
      const controls=[...g.querySelectorAll(g.dataset.kqPalette==='families'?':scope > div > button':':scope > :is(button,a[href],span[data-farm-room])')].filter(n=>visible(n)&&!n.matches(':disabled,[aria-disabled="true"],[data-placard-unavailable]')).map(n=>({label:n.innerText.trim(),face:face(n),selected:n.matches('[aria-current]:not([aria-current="false"]),[aria-selected="true"],[aria-pressed="true"],[aria-expanded="true"]'),contrast:ratio(getComputedStyle(n).color,face(n))}));
      return {label:g.getAttribute('aria-label')||g.getAttribute('class')||'',controls};
     }).filter(g=>g.controls.length>0);
    });
    const violations=groups.flatMap(g=>{
     const bad=g.controls.filter(c=>!c.face||c.contrast<4.5||c.selected&&c.face!=='#efbb4b');
     const ordinary=g.controls.filter(c=>!c.selected);
     return [...bad.map(c=>({group:g.label,control:c})),...(new Set(ordinary.map(c=>c.face)).size!==ordinary.length?[{group:g.label,duplicates:ordinary}]:[])];
    });
    const contentGroups=groups.filter(g=>g.label!=='Commandes du quartier').length;
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
    if(process.env.KQ_PALETTE_SCREENSHOTS!=='0')await page.screenshot({path:out+'/'+name+'-'+width+'.png'});
    results.push({name,width,height,groups,contentGroups,violations,overflow,errors,ok:!violations.length&&!overflow&&!errors.length});
   }catch(e){results.push({name,width,height,ok:false,error:String(e).split('\n')[0],errors});}
   finally{await page.close();}
   console.log(JSON.stringify(results.at(-1),null,0));
  }
 }
}finally{await browser.close();await writeFile(out+'/report'+(process.env.KQ_PALETTE_2D==='1'?'-2d':'')+'.json',JSON.stringify(results,null,2));}
assert.ok(results.every(r=>r.ok),'Palette route failures: '+results.filter(r=>!r.ok).map(r=>r.name+'-'+r.width).join(','));
