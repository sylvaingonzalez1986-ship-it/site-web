/** Real fictional learning component, local identity fixture; no real API or account data. */
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer} from "vite";
import tailwindcss from "@tailwindcss/postcss";
import {Launcher} from "chrome-launcher";
import puppeteer from "puppeteer-core";

const root=process.cwd(), output=resolve(root,"output/notebook-learning"), port=3503;
const modules={
  "next/link": `import React from'react';export default function Link({prefetch,scroll,replace,...props}){return React.createElement('a',props);}`,
  "next/image": `import React from'react';export default function Image({src,fill,priority,preload,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return React.createElement('img',{...props,src:typeof src==='string'?src:src.src,style:{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}})}`,
};
const server=await createServer({root,configFile:false,envDir:false,publicDir:resolve(root,"public"),cacheDir:resolve(output,"vite-cache"),esbuild:{jsx:"automatic"},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},optimizeDeps:{include:["react","react-dom","react-dom/client","react/jsx-runtime","lucide-react"]},css:{postcss:{plugins:[tailwindcss({base:root})]}},plugins:[{name:"learning-fixture",enforce:"pre",resolveId(id){if(id in modules)return "\0"+id},load(id){if(id.startsWith("\0"))return modules[id.slice(1)];}}],server:{host:"127.0.0.1",port,strictPort:true,hmr:false,watch:null}});
const errors=[],requests=[],checks=[],screens=[];
const origin="http://127.0.0.1:"+port;
let browser;
try{
 await mkdir(output,{recursive:true});await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.KQ_CHROME||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
 const page=await browser.newPage();
 page.on("pageerror",error=>errors.push(error.message));
 await page.setRequestInterception(true);
 page.on("request",r=>{const url=new URL(r.url());if (r.method()!=="GET") requests.push({method:r.method(),url:r.url()});if(url.protocol==="data:"||(url.hostname==="127.0.0.1"&&url.port===String(port))) void r.continue();else {requests.push({remote:r.url()});void r.abort();}});
 const waitStage=id=>page.waitForSelector('[data-active-stage="'+id+'"]',{visible:true});
 const selectStage=async id=>{await page.click('[data-learning-stage="'+id+'"]');await waitStage(id);};
 const progress=()=>page.evaluate(()=>window.__learning.progress());
 const check=async(name,width)=>{
  const geometry=await page.evaluate(()=>{
    const desk=document.querySelector('[data-notebook-learning]');
    const canonical=s=>decodeURIComponent(s.trim().replace(/^url\(["']?/,'').replace(/["']?\)$/,''));
    const style=getComputedStyle(desk);
    const official=['paper','gold','teal','ink','apricot','berry','sage','sky','violet','clay','ochre','rose','moss','blue'].map(t=>canonical(style.getPropertyValue('--estran-control-'+t)));
    const buttons=[...desk.querySelectorAll('button,a')].filter(el=>el.getClientRects().length);
    const face=el=>[...canonical(getComputedStyle(el).borderImageSource).matchAll(/<path fill='(#[0-9a-f]{6})'/gi)][1]?.[1];
   const lum=rgb=>rgb.map(v=>{const n=v/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
   const ratio=(color,bg)=>{const a=color.match(/\d+/g)?.slice(0,3).map(Number);if(!a||!bg)return 0;const b=bg.slice(1).match(/../g).map(h=>parseInt(h,16));const l=lum(a),r=lum(b);return (Math.max(l,r)+.05)/(Math.min(l,r)+.05);};
   const active=desk.querySelector('[aria-current="step"]');
    return {overflow:desk.scrollWidth>desk.clientWidth+1||document.documentElement.scrollWidth>innerWidth+1,
      skin:desk.dataset.kqSkin,font:buttons.every(el=>getComputedStyle(el).fontFamily.includes("KQ Baloo 2")&&getComputedStyle(el).textTransform==="none"),official:official.every(v=>v.startsWith('data:image/svg+xml')),
      selected:!!active&&canonical(getComputedStyle(active).borderImageSource)===canonical(style.getPropertyValue('--estran-control-gold')),
      invalid:buttons.filter(el=>!official.includes(canonical(getComputedStyle(el).borderImageSource))).map(el=>el.innerText),
      stageFaces:[...desk.querySelectorAll("[data-learning-stage]")].map(face),familyFaces:[...desk.querySelectorAll("[data-learning-family]")].map(face),buttons:buttons.length,faces:[...new Set(buttons.map(face))],
      contrastBad:buttons.filter(el=>!el.disabled).flatMap(el=>[el,...el.querySelectorAll('span,strong,small,b,em')].filter(inner=>inner.textContent.trim()).filter(inner=>ratio(getComputedStyle(inner).color,face(el))<4.5).map(inner=>inner.textContent.trim())),
      controls:[...desk.querySelectorAll('button,a,select,summary')].filter(el=>el.getClientRects().length).map(el=>({height:el.getBoundingClientRect().height,tag:el.tagName,text:el.innerText?.trim()})).filter(el=>el.height<43.5)};
  });assert.equal(geometry.overflow,false,JSON.stringify({name,width,geometry}));assert.deepEqual(geometry.controls,[],JSON.stringify({name,width,geometry}));assert.equal(geometry.skin,'estran');assert.equal(geometry.official,true);assert.equal(geometry.font,true);assert.deepEqual(geometry.contrastBad,[],JSON.stringify({name,width,geometry}));assert.equal(geometry.faces.includes('#fff4d8'),false);assert.equal(new Set(geometry.stageFaces).size,6,JSON.stringify(geometry));if(name==='initial-official-illustration')assert.equal(new Set(geometry.familyFaces).size,5,JSON.stringify(geometry));assert.equal(geometry.selected,true);assert.deepEqual(geometry.invalid,[],JSON.stringify({name,width,geometry}));checks.push({name,width,skin:geometry.skin,buttons:geometry.buttons,faces:geometry.faces});
 };
 const visit=async owner=>{await page.goto(origin+"/scripts/kq-notebook-learning-fixture/index.html?owner="+owner,{waitUntil:"networkidle0"});await page.waitForSelector("[data-learning-stage]");};
 const screenshot=async(name,width)=>{const path=resolve(output,name+"-"+width+".png");await page.screenshot({path,fullPage:false});screens.push(path);};
 for(const [width,height] of [[320,640],[390,844],[844,390],[1440,900]]){
  await page.setViewport({width,height,hasTouch:true,isMobile:width<600});
  await visit("fiction-"+width);
  assert.equal((await progress()).count,0);
  await page.waitForFunction(()=>{const art=document.querySelector("[data-notebook-learning] header img");return art?.complete&&art.naturalWidth===390&&art.getAttribute("src")==="/contest/mascot/tasting/tasting-start.png";});
  await page.evaluate(()=>document.fonts.ready);assert.equal(await page.evaluate(()=>document.fonts.check('700 16px "KQ Baloo 2"')),true);await check("initial-official-illustration",width);await screenshot("start",width);
  await page.focus('[data-learning-stage="families"]');await page.keyboard.press("Enter");await waitStage("families");
  await page.waitForFunction(()=>document.activeElement?.textContent?.includes("Les familles")&&document.activeElement?.getAttribute("tabindex")==="-1");
  for(const family of ["citrus","floral","woody"]){await page.click('[data-learning-family="'+family+'"]');}
  await page.click('[data-learning-family="citrus"]');
  assert.equal((await progress()).stages[0].current,3); assert.equal((await progress()).stages[0].done,true);
  await check("three-distinct-openings",width);
  await selectStage("practice");
  assert.equal(await page.$eval("[data-learning-practice]",el=>el.getAttribute("href")),"/arene/carnet/regular?learn=notebook&retour=apprendre");
  // Existing lesson proof: fixture only; no claim or mutation is made by this component.
  await page.evaluate(()=>window.__learning.existingPracticeFixture());await page.waitForFunction(()=>document.body.innerText.includes("Exercice terminé sur cet appareil"));
  assert.equal((await progress()).stages[1].done,true);await check("existing-owner-practice-proof",width);
  await selectStage("recognition");
  await page.select('[data-learning-recognize="citrus"]',"floral");assert.equal((await progress()).stages[2].current,0);
  await page.select('[data-learning-recognize="citrus"]',"citrus");
  await page.select('[data-learning-recognize="floral"]',"floral");
  await page.reload({waitUntil:"networkidle0"});await waitStage("recognition");
  assert.equal((await progress()).stages[2].current,2);
  assert.equal(await page.$eval('[data-learning-recognize="citrus"]',el=>el.disabled),true);
  for(const family of ["woody","herbal","sweet_gourmand"])await page.select('[data-learning-recognize="'+family+'"]',family);
  await check("correct-families-and-reload",width);
  await selectStage("comparison");
  assert.equal(await page.$eval("[data-learning-compare]",el=>el.disabled),true);
  for(const id of ["fiction-a","fiction-b","fiction-c"]){
   await page.select('[data-learning-profile="'+id+'"] [data-profile-field="dominant"]',"citrus");
   await page.select('[data-learning-profile="'+id+'"] [data-profile-field="secondary"]',"floral");
   await page.select('[data-learning-profile="'+id+'"] [data-profile-field="strength"]',"medium");
  }
  assert.equal((await progress()).stages[3].done,false);
  await page.click("[data-learning-compare]");await page.waitForSelector("[data-learning-comparison]");
  assert.equal((await progress()).stages[3].done,true);await check("three-profiles-and-compare",width);await screenshot("comparison",width);
  // From bottom of a long step, next must bring the heading back into view.
  await page.$$eval('[data-active-stage] button',buttons=>buttons.find(button=>button.textContent?.includes("Étape suivante")).click());
  await waitStage("quiz");
  await page.waitForFunction(()=>{const r=document.querySelector("#learningStepTitle").getBoundingClientRect();return r.top>=-1&&r.bottom<=innerHeight+1;});
  let questions=await page.evaluate(()=>window.__learning.questions(0));
  for(let i=0;i<questions.length;i++){
    const q=questions[i];await page.waitForSelector('[data-question-id="'+q.id+'"]');
    await page.click('[data-quiz-answer="'+(i<7?q.correct:(q.correct+1)%3)+'"]');
    if(i<9)await page.click("[data-learning-quiz-next]");
  }
  await page.click("[data-learning-quiz-submit]");await page.waitForFunction(()=>document.body.innerText.includes("7/10"));
  assert.equal((await progress()).stages[4].done,false);
  await check("seven-correct-refused",width);await page.click("[data-learning-quiz-restart]");
  const retry=await page.evaluate(()=>window.__learning.questions(1));
  assert.notDeepEqual(retry.map(q=>q.id),questions.map(q=>q.id));
  for(let i=0;i<retry.length;i++){
    const q=retry[i];await page.waitForSelector('[data-question-id="'+q.id+'"]');
    await page.click('[data-quiz-answer="'+(i<8?q.correct:(q.correct+1)%3)+'"]');
    if(i<9)await page.click("[data-learning-quiz-next]");
  }
  await page.click("[data-learning-quiz-submit]");await page.waitForFunction(()=>document.body.innerText.includes("8/10"));
  assert.equal((await progress()).count,6);await check("eight-correct-passed",width); await screenshot("quiz",width);
  await selectStage("complete");await check("six-steps-bilan",width);await screenshot("completed",width);
  await page.reload({waitUntil:"networkidle0"});await waitStage("complete");assert.equal((await progress()).count,6);
  await check("completed-resume",width);
  await visit("other-"+width);assert.equal((await progress()).count,0);await check("owner-separated",width);
 }
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 await writeFile(resolve(output,"report.json"),JSON.stringify({passed:true,checks,screens,errors,requests,scope:"real learning component, fictional owner and existing lesson proof fixture; authenticated route covered separately by Vitest; no live account mutation"},null,2));
 console.log("Carnet learning "+checks.length+" browser checks, no remote access or writes; screenshots in output/notebook-learning");
}finally{
 const closing=setTimeout(()=>{browser?.process()?.kill();server.httpServer?.closeAllConnections();},5000);
 try{await browser?.close();server.httpServer?.closeAllConnections();await server.close();}finally{clearTimeout(closing);}
}
