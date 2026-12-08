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
 let failedOnce=false;
 const events=new EventTarget();
 const payload=()=>({...state,serverNow:new Date(now+60000).toISOString(),filEnabled:true,filReactions});
 const api={isTutorial:false,notify:name=>events.dispatchEvent(new Event(name)),
  subscribe:(names,callback)=>{names.forEach(n=>events.addEventListener(n,callback));return()=>names.forEach(n=>events.removeEventListener(n,callback));},
  request:async(path,options={})=>{
   if(path==="/api/arena/placard/social/player")return Response.json({firstName:"Malo",profile:null});
   if(path!=="/api/arena/placard/social") return new Response(null,{status:404});
   if(options.method!=="POST")return Response.json(payload());
   try{
    const c=JSON.parse(options.body);
    if(c.action==="retry-fil-reaction"){
      const post=state.history.find(e=>e.id===c.postId&&e.filIntegrated&&e.action==="publish");
      if(!post) return Response.json({error:"Publication absente"},{status:404});
      const count=Number(localStorage.getItem("retries")||"0")+1;
      localStorage.setItem("retries",String(count));
      if(count===1)return Response.json({...payload(),filRetryOutcome:"quiet"});
      filReactions.push({entryId:post.id,person:"anne",name:"Anne",text:"Ça se voit sur la parcelle. Le nez et le volume, ce sont deux choses différentes."});
      localStorage.setItem("reactions",JSON.stringify(filReactions));
      return Response.json({...payload(),filRetryOutcome:"saved"});
    }
    if(c.action==="fil-publish"&&!failedOnce){
      failedOnce=true;
      return Response.json({error:"Échec fictif : recommence."},{status:409});
    }
    const next=applyKqSocialCommand(state,c,now,0,50,false,false,false,false,{unified:true});
    const e=next.history[0];
    if(e.filIntegrated && !(e.action==="publish"&&e.platform==="instagram")){filReactions.push({entryId:e.id,person:"anne",name:"Anne",text:e.filRootId?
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
 for(const width of [320,390,844,1440]){
  const context=await browser.createBrowserContext(),page=await context.newPage(); await page.setViewport({width,height:width===844?390:width<500?710:900,isMobile:width<=844,hasTouch:width<=844});
  const external=[],errors=[]; page.on("pageerror",error=>{errors.push(error.message);console.error(error.message);}); await page.setRequestInterception(true);
  page.on("request",r=>{if(r.url().startsWith(origin+"/")||r.url().startsWith("data:"))void r.continue();else{external.push(r.url());void r.abort();}});
  if(width<=844)await page.evaluateOnNewDocument(()=>{
    // iOS can shrink the visible viewport without resizing the document.
    const viewport=new EventTarget();
    let height=null;
    Object.defineProperties(viewport,{height:{get:()=>height??window.innerHeight},offsetTop:{value:0},scale:{value:1}});
    Object.defineProperty(window,"visualViewport",{value:viewport,configurable:true});
    window.__simulateKeyboard=value=>{height=value;viewport.dispatchEvent(new Event("resize"));};
  });
  await page.goto(origin+"/",{waitUntil:"networkidle0"});
  const counts=()=>page.$$eval('[data-social-mini-stats] dd',els=>Object.fromEntries(els.map(el=>[el.dataset.socialMetric,Number(el.textContent)])));
  await page.waitForSelector('[data-social-mini-stats]',{visible:true});
  assert.equal((await counts()).posts,0);
  assert.equal((await counts()).replies,0);
  const openWrite=async()=>{
    const button=await page.waitForFunction(()=>[...document.querySelectorAll('button')].find(el=>el.textContent.trim()==='Publier')||false);
    assert.ok(await button.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight),'Entry action fits the first viewport');
    if(width<=844)await button.asElement().tap();else{await button.asElement().focus();await page.keyboard.press('Enter');}
  };
  assert.equal(await page.$('[data-social-journal]'),null);
  await openWrite();
  await page.waitForFunction(()=>[...document.querySelectorAll("legend")].some(n=>n.textContent.includes("Sujets du jour")));
  const choices=await page.evaluate(()=>[...document.querySelectorAll("fieldset")].find(n=>n.textContent.includes("Sujets du jour")).querySelectorAll("button").length);
  assert.equal(choices,3);
  const draftInput = "form textarea";
  const topic = index => page.locator("fieldset").filter(el=>el.querySelector("legend")?.textContent.includes("Sujets du jour")).waitHandle()
    .then(async fieldset => {
      const button=(await fieldset.$$("button"))[index];
      if(width<=844) await button.tap(); else { await button.focus(); await page.keyboard.press("Enter"); }
    });
  const waitDraft = value => page.waitForFunction((selector, v) => document.querySelector(selector)?.value===v, {}, draftInput, value);
  const setDraft = value => page.$eval(draftInput, (input, v) => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(input,v);
    input.dispatchEvent(new Event("input",{bubbles:true}));
  }, value);
  const publish = () => page.locator("form button[type=submit]").filter(el=>el.textContent.includes("Publier · 12 pts")).click();
  assert.ok(!(await page.$eval("body",n=>/Essayer les personnages|OpenAI|Personnage IA/i.test(n.innerText))));
  await topic(2);
  await page.waitForFunction(()=>[...document.querySelectorAll("button")].some(n=>n.textContent.trim()==="Texte 1"));
  await page.evaluate(()=>[...document.querySelectorAll("button")].find(n=>n.textContent.trim()==="Texte 1").click());
  await page.waitForFunction(()=>[...document.querySelectorAll("button")].some(n=>n.textContent.includes("Publier · 12 pts")&&!n.disabled));
  await page.waitForFunction(()=>document.querySelector("form img")?.src.includes("fil-fair-price"));
  const dry="Cette sécheresse va donner un coup aux rendements. Plus concentrés en terps c’est un point positif!";
  await setDraft(dry);
  await page.waitForFunction(()=>{const img=document.querySelector("form img"); return img?.src.includes("fil-dry-field")&&img.naturalWidth>0;});
  await topic(1);
  await waitDraft("");
  const other="Cette année, j’attends de voir ce qui ressort au séchage avant de parler de la récolte."
  await setDraft(other);
  await topic(2);
  await waitDraft(dry);
  await page.click('[data-platform="x"]');
  await waitDraft(dry);
  assert.equal(await page.$("form figure"),null);
  await page.click('[data-platform="instagram"]');
  await waitDraft(dry);
  await topic(1);
  await waitDraft(other);
  await topic(2);
  await waitDraft(dry);
  assert.equal(await page.evaluate(()=>localStorage.getItem("state")),null);
  await setDraft("Pas de grosse promo chez nous : on pratique des prix justes toute l’année.");
  await page.waitForFunction(()=>document.querySelector("form img")?.src.includes("fil-fair-price"));
  await page.locator("fieldset").filter(el=>el.querySelector("legend")?.textContent.includes("Sujets du jour")).waitHandle()
    .then(fieldset=>fieldset.evaluate(el=>el.scrollIntoView({block:"start"})));
  await page.screenshot({path:resolve(output,`brouillons-${width}.png`)});
  await setDraft(dry);
  await publish();
  await page.waitForFunction(()=>document.body.innerText.includes("Échec fictif : recommence."));
  await waitDraft(dry);
  await publish();
  await page.waitForSelector("[data-fil-retry]");
  assert.ok(await page.$('[data-social-inline-result]'));
  assert.equal(await page.$('[data-social-result-continue]'),null);
  assert.equal(await page.$('fieldset'),null);
  const saved = await page.evaluate(()=>localStorage.getItem("state"));
  assert.equal(await page.$("[data-fil-ai-comment]"),null);
  const retryButton=async()=>{const el=await page.waitForSelector("[data-fil-retry]:enabled");
    if(width<=844)await el.tap();else {await el.focus();await page.keyboard.press("Enter");}};
  await page.screenshot({path:resolve(output,`fil-relance-${width}.png`)});
  await retryButton();
  await page.waitForFunction(()=>document.body.innerText.includes("Aucune réaction pertinente"));
  assert.equal(await page.evaluate(()=>localStorage.getItem("state")),saved);
  await retryButton();
  await page.waitForSelector("[data-fil-ai-comment]");
  assert.equal(await page.evaluate(()=>localStorage.getItem("state")),saved);
  assert.equal(await page.evaluate(()=>localStorage.getItem("retries")),"2");
  assert.equal(await page.$("[data-fil-retry]"),null);
  await page.waitForFunction(()=>{const img=document.querySelector("[data-social-published] figure img"); return img?.src.includes("fil-dry-field")&&img.naturalWidth>0;});
  await page.$eval("[data-social-published] article",node=>node.scrollIntoView({block:"start"}));
  await page.screenshot({path:resolve(output,`art-instagram-${width}.png`)});
  assert.ok(!(await page.$eval("[data-fil-ai-comment]",n=>/Personnage IA/i.test(n.innerText))));
  if(width===320 || width===390){
    const reply='[aria-label="Discussion sous le post"] textarea';
    const input=await page.waitForSelector(reply,{visible:true});
    if(width===320)await page.$eval("main",el=>{el.style.height='96vh';el.style.overflowY='auto';});
    // Test the nested game panel at 320 px and ordinary page scroll at 390 px.
    await input.tap();
    await page.evaluate(()=>window.__simulateKeyboard(310));
    await page.waitForFunction(selector=>{
      const input=document.querySelector(selector);
      const rect=input?.getBoundingClientRect();
      return document.activeElement===input && rect.top>=8 && rect.bottom<=248
        && parseFloat(getComputedStyle(input).fontSize)>=16;
    },{timeout:8000},reply);
    await page.screenshot({path:resolve(output,`clavier-simule-${width}.png`)});
    await input.evaluate(el=>el.blur());
    await page.evaluate(()=>window.__simulateKeyboard(null));
    await page.waitForFunction(()=>!document.querySelector('[data-social-networks]')?.style.getPropertyValue('--kq-social-keyboard-space'));
    if(width===320)await page.$eval("main",el=>{el.style.height='';el.style.overflowY='';});
  }
  await page.type('[aria-label="Discussion sous le post"] textarea',"Je parle du prix payé, pas du prix barré.");
  await page.click('[aria-label="Discussion sous le post"] button[type="submit"]');
  await page.waitForFunction(()=>document.querySelectorAll("[data-fil-ai-comment]").length>=2);
  assert.ok(await page.$eval('[data-social-inline-result]', el=>el.textContent.includes('Réponse publiée · −4')));
  assert.equal((await counts()).posts,1);
  assert.equal((await counts()).replies,1);
  assert.equal(await page.$('[data-social-result-continue]'),null);
  assert.equal(await page.$('fieldset'),null);
  await page.click('[data-social-view="report"]');
  await page.waitForSelector('[data-social-journal]',{visible:true});
  assert.equal(await page.$('[data-social-published]'),null);
  await page.click('[data-social-view="story"]');
  await page.waitForSelector('[data-fil-ai-comment]',{visible:true});
  await page.reload({waitUntil:"networkidle0"});
  await page.waitForFunction(()=>document.querySelectorAll("[data-fil-ai-comment]").length>=2);
  assert.ok(await page.$eval("body", n=>n.innerText.includes("Je parle du prix payé, pas du prix barré.")));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  await page.screenshot({path:resolve(output,`fil-discussion-${width}.png`),fullPage:true});
  await page.click('[data-platform="x"]');
  await page.waitForFunction(()=>document.body.innerText.includes("Post du jour déjà publié"));
  assert.equal((await counts()).posts,0,'X does not count an Instagram post');
  assert.equal((await counts()).replies,0,'X does not count an Instagram reply');
  await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.includes('Voir mon post sur Instagram')));
  await page.click('[data-social-view="sponsors"]');
  await page.waitForSelector("[data-social-locked-offers], [data-social-available-offers]");
  await page.evaluate(()=>localStorage.clear());
  await page.reload({waitUntil:"networkidle0"});
  await page.click('[data-platform="x"]');
  await openWrite();
  await topic(2);
  await page.waitForSelector("form textarea");
  await page.type("form textarea","Un message sans illustration.");
  assert.equal(await page.$("form figure"),null);
  await publish();
  await page.waitForFunction(()=>document.body.innerText.includes("Échec fictif : recommence."));
  await waitDraft("Un message sans illustration.");
  await publish();
  await page.waitForSelector('[data-social-published]');
  assert.equal(await page.$('[data-social-published] figure'),null);
  await page.$eval("[data-social-published] article",node=>node.scrollIntoView({block:"start"}));
  await page.screenshot({path:resolve(output,`art-x-${width}.png`)});
  assert.deepEqual(errors,[]); assert.deepEqual(external,[]);
  console.log(`${width} px : brouillons indépendants, reprise après rejet, Instagram → X, discussion et verrou quotidien vérifiés.`);
  await context.close();
 }
}finally{await browser?.close();await server.close();}
