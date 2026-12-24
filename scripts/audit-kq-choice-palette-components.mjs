/** Real mission controls and pinned objective, isolated from every live game API. */
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createServer} from 'vite';
import tailwindcss from '@tailwindcss/postcss';
import puppeteer from 'puppeteer-core';

const root=process.cwd(), output=resolve(root,'output/choice-palette-components'), port=3698;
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
 browser=await puppeteer.launch({executablePath:process.env.KQ_CHROME||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-gpu"]});
 const page=await browser.newPage(),errors=[],results=[];
 const only=process.env.KQ_ONLY?.split(",");
 await page.setRequestInterception(true);
 page.on("request",r=>{const u=new URL(r.url());if(u.protocol==="data:"||(u.hostname==="127.0.0.1"&&u.port===String(port)))void r.continue();else void r.abort();});
 page.on("pageerror",e=>errors.push(e.message));
 for(const [width,height] of [[320,640],[390,844],[844,390],[1440,900]]){
  await page.setViewport({width,height,hasTouch:true,isMobile:width<600});
  for(const view of ["palette","bac","culture","personnel","entrepot","ecole","arene","commerce"].filter(view=>!only||only.includes(view))){
   await page.goto("http://127.0.0.1:"+port+"/scripts/kq-choice-palette-fixture/index.html?view="+view,{waitUntil:"networkidle0"});
   await page.waitForSelector("[data-kq-palette]");
   const check=async()=>{
    const result=await page.evaluate(()=>{
     const visible=n=>!!n.getClientRects().length&&getComputedStyle(n).visibility!=="hidden";
     const lum=rgb=>rgb.map(v=>{const k=v/255;return k<=.04045?k/12.92:((k+.055)/1.055)**2.4;}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
     const face=el=>[...decodeURIComponent(getComputedStyle(el).borderImageSource).matchAll(/<path fill='(#[0-9a-f]{6})'/gi)][1]?.[1];
     const ratio=(color,bg)=>{if(!bg)return 0;const a=color.match(/\d+/g).slice(0,3).map(Number),b=bg.slice(1).match(/../g).map(h=>parseInt(h,16));const l=lum(a),r=lum(b);return(Math.max(l,r)+.05)/(Math.min(l,r)+.05);};
     const groups=[...document.querySelectorAll("[data-kq-palette]")].filter(visible).map(g=>[...g.querySelectorAll(":scope > :is(button,a[href],span[data-farm-room])")].filter(n=>visible(n)&&!n.matches(':disabled,[aria-disabled="true"]')).map(n=>({label:n.innerText,face:face(n),selected:n.matches('[aria-current],[aria-pressed="true"],[aria-selected="true"]'),contrast:ratio(getComputedStyle(n).color,face(n))}))).filter(g=>g.length);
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
   const target=({bac:'[data-life-tab="companions"]',culture:'[data-culture-tab="harvest"]',personnel:'[data-staff-tab="planning"]',entrepot:'[data-farm-room="storage"]',commerce:'[data-commerce-space="studio"]'})[view];
   if(target){await page.click(target);await check();}
   results.push({view,width,groups:before});
  }
 }
 assert.deepEqual(errors,[]);
 await writeFile(resolve(output,only?"report-"+only.join("-")+".json":"report.json"),JSON.stringify(results,null,2));
 console.log("Palette checks",results.length,"component-format combinations, no duplicates, contrast >=4.5:1 and selection retained");
}finally{await browser?.close();await server.close();}
