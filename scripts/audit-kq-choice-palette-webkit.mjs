/** Real mission controls and pinned objective, isolated from every live game API. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createServer} from 'vite';
import tailwindcss from '@tailwindcss/postcss';
import { pathToFileURL } from 'node:url';

const root=process.cwd(), output=resolve(root,'output/stabilize-palette-webkit'), port=3699;
const modules={
 '@/components/navigation/NavigationLink': `import React from 'react';export default function Link(props){return React.createElement('a',props);}`,
 'mission-hud': 'export function KqPlacardHud(){return null;}',
 'next/dynamic': `import React from 'react';export default function dynamic(loader,options={}){const Component=React.lazy(async()=>({default:await loader()}));return props=>React.createElement(React.Suspense,{fallback:options.loading?React.createElement(options.loading):null},React.createElement(Component,props));}`,
 'next/image': `import React from 'react';export default function Image({src,fill,priority,preload,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return React.createElement('img',{...props,src,style:{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}});}`,
 'next/link': `import React from 'react';export default function Link({prefetch,scroll,replace,...props}){return React.createElement('a',props);}`,
 'next/navigation': `export const useRouter=()=>({push:()=>{},refresh:()=>{},replace:()=>{}});export const usePathname=()=>'/arene/placard';export const useSearchParams=()=>new URLSearchParams();`,
};
const server=await createServer({root,cacheDir:resolve(output,'vite-cache'),configFile:false,envDir:false,publicDir:resolve(root,'public'),optimizeDeps:{include:['react','react-dom/client','lucide-react']},resolve:{alias:{'@':resolve(root,'src')}},css:{postcss:{plugins:[tailwindcss({base:root})]}},plugins:[{name:'objective-audit',enforce:'pre',resolveId(id){if(id.endsWith('/components/navigation/NavigationLink'))return '\0@/components/navigation/NavigationLink';if(id.endsWith('/KqPlacardHud'))return '\0mission-hud';if(id in modules)return '\0'+id;},load(id){if(id.startsWith('\0'))return modules[id.slice(1)];}}],server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null}});

assert.ok(process.env.KQ_PLAYWRIGHT_MODULE,"Use an isolated Playwright installation");
const {webkit}=await import(pathToFileURL(resolve(process.env.KQ_PLAYWRIGHT_MODULE)).href);
const results=[];
let browser;
try {
 await mkdir(output,{recursive:true});await server.listen();
 browser=await webkit.launch({headless:true});
 const origin="http://127.0.0.1:"+port;
 const only=process.env.KQ_ONLY?.split(",");
 for(const [width,height] of [[320,640],[390,844],[844,390],[1440,900]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<845,isMobile:width<845});
  const errors=[],remote=[],writes=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",route=>{const r=route.request(),u=new URL(r.url());if(r.method()!=="GET")writes.push(r.url());if(u.origin!==origin&&u.protocol!=="data:"){remote.push(r.url());return route.abort();}return route.continue();});
  for(const view of ["palette","bac","culture","entrepot","personnel","commerce","ecole","arene","objectifs","carnet"].filter(v=>!only||only.includes(v))){
   const query=view==="objectifs"?"kq-personal-objectives-fixture/index.html?owner=webkit-fictif-"+width:view==="carnet"?"kq-notebook-learning-fixture/index.html?owner=webkit-fictif-"+width:"kq-choice-palette-fixture/index.html?view="+view;
   await page.goto(origin+"/scripts/"+query,{waitUntil:"domcontentloaded"});
   if(view==="objectifs"){await page.getByRole("button",{name:"Objectif",exact:true}).click();await page.locator("[data-personal-objectives]").waitFor();}
   await page.locator("[data-kq-palette]").first().waitFor({state:"visible"});
   const check=async()=>{
    const result=await page.evaluate(()=>{
     const visible=n=>!!n.getClientRects().length&&getComputedStyle(n).visibility!=="hidden";
     const lum=rgb=>rgb.map(v=>{const k=v/255;return k<=.04045?k/12.92:((k+.055)/1.055)**2.4;}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
     const face=el=>[...decodeURIComponent(getComputedStyle(el).borderImageSource).matchAll(/<path fill=['"](#[0-9a-f]{6})['"]/gi)][1]?.[1]?.toLowerCase();
     const ratio=(color,bg)=>{if(!bg)return 0;const a=color.match(/\d+/g).slice(0,3).map(Number),b=bg.slice(1).match(/../g).map(h=>parseInt(h,16));const l=lum(a),r=lum(b);return(Math.max(l,r)+.05)/(Math.min(l,r)+.05);};
     const groups=[...document.querySelectorAll("[data-kq-palette]")].filter(visible).map(g=>[...g.querySelectorAll(g.dataset.kqPalette==="families"?":scope > div > button":":scope > :is(button,a[href],span[data-farm-room])")].filter(n=>visible(n)&&!n.matches(':disabled,[aria-disabled="true"]')).map(n=>({label:n.innerText,face:face(n),selected:n.matches('[aria-current]:not([aria-current="false"]),[aria-pressed="true"],[aria-selected="true"],[aria-expanded="true"]'),contrast:ratio(getComputedStyle(n).color,face(n))}))).filter(g=>g.length);
     return {groups,overflow:document.documentElement.scrollWidth>innerWidth+1};
    });
    assert.equal(result.overflow,false,JSON.stringify({view,width,result}));
    for(const g of result.groups){
     assert.equal(new Set(g.map(c=>c.face)).size,g.length,JSON.stringify({view,width,g}));
     assert.ok(g.every(c=>c.face&&c.contrast>=4.5&&(!c.selected||c.face==="#efbb4b")),JSON.stringify({view,width,g}));
    }
    assert.ok(result.groups.length>0,view);
    return result.groups;
   };
   const before=await check();
   if(width===390)await page.screenshot({path:resolve(output,view+"-390.png"),fullPage:true});
   const target=({bac:'[data-life-tab="companions"]',culture:'[data-culture-tab="harvest"]',personnel:'[data-staff-tab="planning"]',entrepot:'[data-farm-room="storage"]',commerce:'[data-commerce-space="studio"]',objectifs:'[data-objective-path="arena"]',carnet:'[data-learning-family="citrus"]'})[view];
   if(target){await page.locator(target).click();await check();}
   results.push({view,width,height,groups:before});console.log(view,width,"OK");
  }
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);assert.deepEqual(writes,[]);
  await page.close();
 }
 console.log("WebKit",browser.version(),results.length,"component-format combinations, no duplicate colors");
}finally{await writeFile(resolve(output,"report.json"),JSON.stringify(results,null,2));await browser?.close();await server.close();}
