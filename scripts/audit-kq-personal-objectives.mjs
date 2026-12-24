/** Real mission controls and pinned objective, isolated from every live game API. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createServer} from 'vite';
import tailwindcss from '@tailwindcss/postcss';
import {Launcher} from 'chrome-launcher';
import puppeteer from 'puppeteer-core';

const root=process.cwd(), output=resolve(root,'output/personal-objectives'), port=3498;
const modules={
 '@/components/navigation/NavigationLink': `import React from 'react';export default function Link(props){return React.createElement('a',props);}`,
 'mission-hud': 'export function KqPlacardHud(){return null;}',
 'next/dynamic': `import React from 'react';export default function dynamic(loader,options={}){const Component=React.lazy(async()=>({default:await loader()}));return props=>React.createElement(React.Suspense,{fallback:options.loading?React.createElement(options.loading):null},React.createElement(Component,props));}`,
 'next/image': `import React from 'react';export default function Image({src,fill,priority,preload,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return React.createElement('img',{...props,src,style:{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}});}`,
 'next/link': `import React from 'react';export default function Link({prefetch,scroll,replace,...props}){return React.createElement('a',props);}`,
 'next/navigation': `export const useRouter=()=>({push:()=>{},refresh:()=>{},replace:()=>{}});export const usePathname=()=>'/arene/placard';export const useSearchParams=()=>new URLSearchParams();`,
};
const server=await createServer({root,cacheDir:resolve(output,'vite-cache'),configFile:false,envDir:false,publicDir:resolve(root,'public'),optimizeDeps:{include:['react','react-dom/client','lucide-react']},resolve:{alias:{'@':resolve(root,'src')}},css:{postcss:{plugins:[tailwindcss({base:root})]}},plugins:[{name:'objective-audit',enforce:'pre',resolveId(id){if(id.endsWith('/components/navigation/NavigationLink'))return '\0@/components/navigation/NavigationLink';if(id.endsWith('/KqPlacardHud'))return '\0mission-hud';if(id in modules)return '\0'+id;},load(id){if(id.startsWith('\0'))return modules[id.slice(1)];}}],server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null}});
let browser;
try {
 await mkdir(output,{recursive:true});await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.KQ_CHROME||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
 const page=await browser.newPage(),errors=[],observations=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.setRequestInterception(true);page.on('request',r=>{const u=new URL(r.url());if(u.protocol==='data:'||(u.hostname==='127.0.0.1'&&u.port===String(port)))void r.continue();else void r.abort();});
 const goto=async(query='')=>{await page.goto('http://127.0.0.1:'+port+'/scripts/kq-personal-objectives-fixture/index.html?'+query,{waitUntil:'networkidle0'});await page.waitForSelector('main');};
 const clickText=async(text)=>page.$$eval('button',(buttons,text)=>{const button=buttons.find(b=>b.textContent===text);if(!button)throw new Error('Missing button '+text);button.click();},text);
 const check=async(name,width)=>{
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,name+' overflow');
  assert.deepEqual(await page.evaluate(()=>window.__writes),[]);
  const skin=await page.evaluate(()=>{
   const root=document.querySelector('[data-personal-objectives]');if(!root)return null;
   const canonical=s=>decodeURIComponent(s.trim().replace(/^url\(["']?/,'').replace(/["']?\)$/,''));
   const style=getComputedStyle(root);
   const official=['paper','gold','teal','ink','apricot','berry','sage','sky','violet','clay','ochre','rose','moss','blue'].map(t=>canonical(style.getPropertyValue('--estran-control-'+t)));
   const controls=[...root.querySelectorAll('button,a')].filter(el=>el.getClientRects().length);
   const invalid=controls.filter(el=>!official.includes(canonical(getComputedStyle(el).borderImageSource))).map(el=>el.innerText);
   const face=el=>[...canonical(getComputedStyle(el).borderImageSource).matchAll(/<path fill='(#[0-9a-f]{6})'/gi)][1]?.[1];
   const lum=rgb=>rgb.map(v=>{const n=v/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
   const ratio=(color,bg)=>{const a=color.match(/\d+/g)?.slice(0,3).map(Number);if(!a||!bg)return 0;const b=bg.slice(1).match(/../g).map(h=>parseInt(h,16));const l=lum(a),r=lum(b);return (Math.max(l,r)+.05)/(Math.min(l,r)+.05);};
   const active=root.querySelector('[data-objective-path][aria-pressed="true"]');
   return {skin:root.dataset.kqSkin,controls:controls.length,invalid,faces:[...new Set(controls.map(face))],
      contrastBad:controls.filter(el=>!el.disabled).flatMap(el=>[el,...el.querySelectorAll('span,strong,small,b,em')].filter(inner=>inner.textContent.trim()).filter(inner=>ratio(getComputedStyle(inner).color,face(el))<4.5).map(inner=>inner.textContent.trim())),
      font:controls.every(el=>getComputedStyle(el).fontFamily.includes("KQ Baloo 2")&&getComputedStyle(el).textTransform==="none"),official:official.every(v=>v.startsWith('data:image/svg+xml')),selected:!active||canonical(getComputedStyle(active).borderImageSource)===canonical(style.getPropertyValue('--estran-control-gold'))};
  });
  if(skin){assert.equal(skin.skin,'estran');assert.equal(skin.official,true);assert.equal(skin.font,true);assert.deepEqual(skin.contrastBad,[],JSON.stringify({name,width,skin}));assert.equal(skin.faces.includes('#fff4d8'),false);if(name==='simulation-mission')assert.ok(skin.faces.length>=4);assert.equal(skin.selected,true);assert.deepEqual(skin.invalid,[],JSON.stringify({name,width,skin}));}
  observations.push({name,width,skin});
 };
 const panel='[data-personal-objectives]';
 const open=async()=>{await clickText('Objectif');await page.waitForSelector(panel);await page.waitForFunction(()=>document.querySelector('[data-personal-objectives] [role="meter"]')||document.querySelector('[data-personal-objectives] h3'));};
 for(const [width,height] of [[320,640],[390,844],[844,390],[1440,900]]){
  await page.setViewport({width,height,hasTouch:true,isMobile:width<600});
  await goto('owner=fiction-'+width);assert.equal(await page.evaluate(()=>window.__reads.length),0,'no background objective requests');
  await open();await page.waitForFunction(()=>document.body.innerText.includes('Tes premiers fidèles'));
  assert.equal(await page.$eval(panel+' [role="meter"]',e=>e.getAttribute('aria-valuetext')),'1 / 2');
  assert.equal(await page.$$eval(panel+' :is(button,a)',els=>els.every(e=>e.getBoundingClientRect().height>=44)),true);
  await page.waitForFunction(()=>{const art=document.querySelector('[data-objective-path="notebook"] img');return art?.complete&&art.naturalWidth===390&&art.getAttribute("src")==="/contest/mascot/tasting/tasting-start.png"&&art.getAttribute("src")===document.querySelector("[data-existing-carnet-cover] img")?.getAttribute("src");});
  assert.equal(await page.evaluate(()=>window.__reads.includes('/api/arena/placard/objectives-arena')),false);
  await page.$$eval(panel+' summary',els=>els.find(e=>e.textContent.includes('10 parcours')).click());
  assert.equal(await page.$$eval(panel+' details li',els=>els.length),10);await check('simulation-ten-families',width);
  await page.$$eval(panel+' summary',els=>els.find(e=>e.textContent.includes('10 parcours')).click());
  await page.evaluate(()=>document.fonts.ready);assert.equal(await page.evaluate(()=>document.fonts.check('700 16px "KQ Baloo 2"')),true);await check('official-notebook-art',width);await check('simulation-mission',width);await page.screenshot({path:resolve(output,'simulation-'+width+'.png'),fullPage:true});if(width===390)await (await page.$(panel)).screenshot({path:resolve(output,'simulation-panel-390.png')});
  await page.focus('[data-objective-path="arena"]');await page.keyboard.press('Enter');await page.waitForFunction(()=>document.body.innerText.includes('La partie du jour'));await page.waitForFunction(()=>window.__reads.includes('/api/arena/placard/objectives-arena')&&document.querySelector('[data-personal-objectives] [role="meter"]'));await check('arena-open',width);
  await page.$$eval(panel+' summary',els=>els.find(e=>e.textContent==='Parcours duelliste').click());
  await page.waitForFunction(()=>document.body.innerText.includes('Non confirmé')&&document.body.innerText.includes('L’équipe des cinq'));
  assert.equal(await page.$$eval(panel+' details li',els=>els.length),6);await check('arena-six-goals',width);
  await page.screenshot({path:resolve(output,'arena-'+width+'.png'),fullPage:true});if(width===390)await (await page.$(panel)).screenshot({path:resolve(output,'arena-panel-390.png')});
  await page.click('[data-objective-path="notebook"]');await page.waitForFunction(()=>document.body.innerText.includes('Exercice gratuit'));assert.equal(await page.$eval(panel+' a',e=>e.getAttribute('href')),'/arene/carnet/apprendre');await check('notebook-practice',width);
  await page.$$eval(panel+' summary',els=>els.find(e=>e.textContent.includes('6 étapes')).click());assert.equal(await page.$$eval(panel+' details li',els=>els.length),6);await check('notebook-six-goals',width);
  await page.screenshot({path:resolve(output,'notebook-'+width+'.png'),fullPage:true});
  await page.click('[data-objective-path="simulation"]');await clickText('Voir ce défi');await page.waitForSelector('[data-mission-track="online"]');assert.deepEqual(await page.evaluate(()=>window.__routes),['missions:online']);await check('mission-destination',width);
 }
 await goto('owner=reward&mode=reward&arena=complete&proof=yes');await open();await page.waitForFunction(()=>document.body.innerText.includes('La première facture réglée'));await check('reward-ready',1440);await page.click('[data-objective-path="arena"]');await page.waitForFunction(()=>document.body.innerText.includes('Partie déposée'));await clickText('Voir mes duels');assert.deepEqual(await page.evaluate(()=>window.__routes),['competition:duels']);await check('ranked-destination',1440);
 await clickText('Objectif');await page.waitForSelector(panel);await page.click('[data-objective-path="notebook"]');await page.waitForFunction(()=>document.body.innerText.includes('1 / 6'));await check('practice-proof',1440);
 await goto('owner=other&mode=error&arena=error');await open();await page.waitForFunction(()=>document.body.innerText.includes('Défis à vérifier'));assert.equal(await page.$$(panel+' [role="meter"]').then(x=>x.length),0);await check('unknown-is-not-zero',1440);
 await page.click('[data-objective-path="arena"]');await page.waitForFunction(()=>document.body.innerText.includes('État non confirmé'));await page.$$eval(panel+' summary',els=>els.find(e=>e.textContent==='Parcours duelliste').click());await page.waitForFunction(()=>document.body.innerText.includes('Historique non confirmé'));await check('arena-error',1440);
 await page.click('[data-objective-path="notebook"]');await page.waitForFunction(()=>document.body.innerText.includes('Exercice gratuit'));await check('owner-isolation',1440);
 await page.evaluate(()=>{window.__mode='started';window.__arena='open';window.__refresh();});await page.click('[data-objective-path="simulation"]');await page.waitForFunction(()=>document.body.innerText.includes('Tes premiers fidèles'));await check('retry',1440);
 await goto('owner=collection-check&training=yes');await open();await page.click('[data-objective-path="arena"]');
 await page.waitForFunction(()=>document.body.innerText.includes('Mes défis de collection'));await page.$$eval(panel+' summary',els=>els.find(e=>e.textContent==='Parcours duelliste').click());await page.waitForFunction(()=>document.body.innerText.includes('Essai fait'));await check('training-loic-proof',1440);await clickText('Mes défis de collection');
 await page.waitForSelector('[data-mission-track="collection"]');assert.deepEqual(await page.evaluate(()=>window.__routes),['missions:collection']);await check('collection-destination',1440);
 await clickText('Objectif');await page.waitForSelector(panel);await page.click('[data-objective-path="arena"]');
 await page.waitForFunction(()=>document.body.innerText.includes('Mes anciens concours de fleurs'));await clickText('Mes anciens concours de fleurs');
 await page.waitForSelector('[data-mission-track="jury"]');assert.deepEqual(await page.evaluate(()=>window.__routes),['missions:collection','missions:jury']);await check('jury-destination',1440);
 await goto('owner=stale&switched=yes');await clickText('Objectif');await page.waitForSelector(panel);await page.waitForFunction(()=>document.body.innerText.includes('Compte changé'));assert.equal(await page.$$(panel+' [data-objective-path]').then(els=>els.length),0);assert.equal(await page.$$(panel+' [role=meter]').then(els=>els.length),0);await check('stale-owner-response-rejected',1440);
 await goto('owner=old-server&legacy=yes');await open();await page.waitForFunction(()=>document.body.innerText.includes('Défis à vérifier'));assert.equal(await page.$$(panel+' [role=meter]').then(els=>els.length),0);assert.equal(await page.evaluate(()=>document.body.innerText.includes('Compte changé')),false);await check('missing-owner-echo-unconfirmed',1440);
 await goto('owner=test&tutorial=1');await clickText('Objectif');assert.equal(await page.$$(panel).then(x=>x.length),0);assert.equal(await page.evaluate(()=>window.__reads.length),0);await check('tutorial-isolated',1440);
 assert.deepEqual(errors,[]);await writeFile(resolve(output,'report.json'),JSON.stringify({passed:true,observations,errors,noGameMutations:true,scope:"isolated real objectives component and mission center; shell navigation callbacks mocked"},null,2));console.log('Personal objectives '+observations.length+' checks, zero writes or JS errors');
} finally { const closing=setTimeout(()=>{browser?.process()?.kill();server.httpServer?.closeAllConnections();},5000);try{await browser?.close();server.httpServer?.closeAllConnections();await server.close();}finally{clearTimeout(closing);} }
