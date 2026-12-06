/** Test the real social components and reducer with a local API and fictitious replies. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer, transformWithOxc } from "vite";
import { Launcher } from "chrome-launcher";
import puppeteer from "puppeteer-core";

const root=process.cwd(), output=resolve(root,"output/fil-unifie");
await mkdir(output,{recursive:true});
const origin="http://127.0.0.1:3438";
const modules={
 entry:`import React from "react";import {createRoot} from "react-dom/client";
 import {KqSocialNetworks} from "/src/components/placard/KqSocialNetworks";
 import {KqTutorialApiProvider} from "/src/components/placard/KqTutorialApiContext";
 import {applyKqSocialCommand,createKqSocialSnapshot} from "/src/lib/kanab-quest-social";
 const now=Date.parse("2026-12-05T16:00:00Z");
 let state=JSON.parse(localStorage.getItem("state")||"null")||createKqSocialSnapshot(now);
 let filReactions=JSON.parse(localStorage.getItem("reactions")||"[]");
 const events=new EventTarget();
 const payload=()=>({...state,filEnabled:true,filReactions});
 const api={isTutorial:false,notify:name=>events.dispatchEvent(new Event(name)),
  subscribe:(names,callback)=>{names.forEach(n=>events.addEventListener(n,callback));return()=>names.forEach(n=>events.removeEventListener(n,callback));},
  request:async(path,options={})=>{
   if(path==="/api/arena/placard/social/player")return Response.json({firstName:"Malo",profile:null});
   if(path!=="/api/arena/placard/social") return new Response(null,{status:404});
   if(options.method!=="POST")return Response.json(payload());
   try{
    const c=JSON.parse(options.body),next=applyKqSocialCommand(state,c,now,0,50,false,false,false,false,{unified:true});
    const e=next.history[0];
    if(e.filIntegrated){filReactions.push({entryId:e.id,person:"anne",name:"Anne",text:e.filRootId?
      "C’est le prix final que je compare, pas la taille du chiffre barré.":
      c.text?.includes("sécheresse") ? "Ça se voit sur la parcelle. Le nez et le volume, ce sont deux choses différentes." : "Si je retrouve le même prix mardi prochain, je peux commander quand j’en ai besoin."});}
    state=next;localStorage.setItem("state",JSON.stringify(state));localStorage.setItem("reactions",JSON.stringify(filReactions));
    return Response.json(payload());
   }catch(e){return Response.json({error:e.message},{status:409});}
  }};
 createRoot(document.querySelector("#root")).render(<KqTutorialApiProvider api={api}><KqSocialNetworks/></KqTutorialApiProvider>);`,
 "next/image":`import React from "react";export default function Image({src,fill,priority,preload,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return <img {...props} src={typeof src==="string"?src:src.src}/>;}`,
 "next/link":`import React from "react";export const useLinkStatus=()=>({pending:false});export default function Link({prefetch,scroll,replace,...p}){return <a {...p}/>;}`,
 "next/navigation":`export const usePathname=()=>"/";export const useSearchParams=()=>new URLSearchParams();export const useRouter=()=>({push:()=>{},replace:()=>{},refresh:()=>{}});`,
};
const html=`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Recette du fil unifié</title><style>body{background:#f4edd7;color:#172923;font:16px/1.5 system-ui;margin:0;padding:12px}main{max-width:1180px;margin:auto}button{cursor:pointer}h1{font-size:1.1rem}</style></head><body><main><h1>Recette du fil unifié · réponses simulées</h1><div id="root"></div></main><script type="module" src="/@id/__x00__entry"></script></body></html>`;
const server=await createServer({root,configFile:false,envDir:false,cacheDir:resolve(output,"vite-cache"),resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},
 plugins:[{name:"social-unified-fixture",enforce:"pre",resolveId(id){if(id in modules)return "\0"+id;},
 async load(id){if(id.startsWith("\0")&&modules[id.slice(1)])return (await transformWithOxc(modules[id.slice(1)],id+".tsx",{lang:"tsx",jsx:{runtime:"automatic"}})).code;},
 configureServer(vite){vite.middlewares.use((request,response,next)=>{if(request.url?.startsWith("/api/")){response.statusCode=403;return response.end();}if(request.url!=="/")return next();response.setHeader("Content-Type","text/html");response.end(html);});}}],
 server:{host:"127.0.0.1",port:3438,strictPort:true,hmr:false,watch:null}});
await server.listen();
let browser;
try{
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
 for(const width of [390,1280]){
  const context=await browser.createBrowserContext(),page=await context.newPage(); await page.setViewport({width,height:900});
  const external=[],errors=[]; page.on("pageerror",error=>{errors.push(error.message);console.error(error.message);}); await page.setRequestInterception(true);
  page.on("request",r=>{if(r.url().startsWith(origin+"/")||r.url().startsWith("data:"))void r.continue();else{external.push(r.url());void r.abort();}});
  await page.goto(origin+"/",{waitUntil:"networkidle0"});
  await page.waitForSelector('fieldset[aria-label="Sujets du jour"] button', {timeout:3000}).catch(()=>undefined);
  await page.waitForFunction(()=>[...document.querySelectorAll("legend")].some(n=>n.textContent.includes("Sujets du jour")));
  const choices=await page.evaluate(()=>[...document.querySelectorAll("fieldset")].find(n=>n.textContent.includes("Sujets du jour")).querySelectorAll("button").length);
  assert.equal(choices,3);
  assert.ok(!(await page.$eval("body",n=>/Essayer les personnages|OpenAI|Personnage IA/i.test(n.innerText))));
  await page.evaluate(()=>[...document.querySelectorAll("fieldset")].find(n=>n.textContent.includes("Sujets du jour")).querySelectorAll("button")[2].click());
  await page.waitForFunction(()=>[...document.querySelectorAll("button")].some(n=>n.textContent.trim()==="Texte 1"));
  await page.evaluate(()=>[...document.querySelectorAll("button")].find(n=>n.textContent.trim()==="Texte 1").click());
  await page.waitForFunction(()=>[...document.querySelectorAll("button")].some(n=>n.textContent.includes("Publier · 12 pts")&&!n.disabled));
  await page.waitForFunction(()=>document.querySelector("form img")?.src.includes("fil-fair-price"));
  const dry="Cette sécheresse va donner un coup aux rendements. Plus concentrés en terps c’est un point positif!";
  await page.evaluate(text=>{
    const input=document.querySelector("form textarea");
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(input,text);
    input.dispatchEvent(new Event("input",{bubbles:true}));
  },dry);
  await page.waitForFunction(()=>{const img=document.querySelector("form img"); return img?.src.includes("fil-dry-field")&&img.naturalWidth>0;});
  await page.screenshot({path:resolve(output,`art-composer-${width}.png`),fullPage:true});
  await page.evaluate(()=>[...document.querySelectorAll("button")].find(n=>n.textContent.includes("Publier · 12 pts")).click());
  await page.waitForSelector("[data-fil-ai-comment]");
  await page.waitForFunction(()=>{const img=document.querySelector("[data-social-published] figure img"); return img?.src.includes("fil-dry-field")&&img.naturalWidth>0;});
  await page.$eval("[data-social-published] article",node=>node.scrollIntoView({block:"start"}));
  await page.screenshot({path:resolve(output,`art-instagram-${width}.png`)});
  assert.ok(!(await page.$eval("[data-fil-ai-comment]",n=>/Personnage IA/i.test(n.innerText))));
  await page.type('[aria-label="Discussion sous le post"] textarea',"Je parle du prix payé, pas du prix barré.");
  await page.click('[aria-label="Discussion sous le post"] button[type="submit"]');
  await page.waitForFunction(()=>document.querySelectorAll("[data-fil-ai-comment]").length>=2);
  await page.reload({waitUntil:"networkidle0"});
  await page.waitForFunction(()=>document.querySelectorAll("[data-fil-ai-comment]").length>=2);
  assert.ok(await page.$eval("body", n=>n.innerText.includes("Je parle du prix payé, pas du prix barré.")));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  await page.screenshot({path:resolve(output,`fil-discussion-${width}.png`),fullPage:true});
  await page.click('[data-platform="x"]');
  await page.waitForFunction(()=>document.body.innerText.includes("Sujet du jour déjà publié"));
  await page.click('[data-social-view="sponsors"]');
  await page.waitForSelector("[data-social-locked-offers], [data-social-available-offers]");
  await page.evaluate(()=>localStorage.clear());
  await page.reload({waitUntil:"networkidle0"});
  await page.click('[data-platform="x"]');
  await page.evaluate(()=>[...document.querySelectorAll("fieldset")].find(n=>n.textContent.includes("Sujets du jour")).querySelectorAll("button")[2].click());
  await page.waitForSelector("form textarea");
  await page.type("form textarea","Un message sans illustration.");
  assert.equal(await page.$("form figure"),null);
  await page.evaluate(()=>[...document.querySelectorAll("button")].find(n=>n.textContent.includes("Publier · 12 pts")).click());
  await page.waitForSelector('[data-social-published]');
  assert.equal(await page.$('[data-social-published] figure'),null);
  await page.$eval("[data-social-published] article",node=>node.scrollIntoView({block:"start"}));
  await page.screenshot({path:resolve(output,`art-x-${width}.png`)});
  assert.deepEqual(errors,[]); assert.deepEqual(external,[]);
  console.log(`${width} px : trois sujets, pas de fil séparé, discussion conservée au rechargement, verrou X et partenariats vérifiés.`);
  await context.close();
 }
}finally{await browser?.close();await server.close();}
