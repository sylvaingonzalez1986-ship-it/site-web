/** Real cutaway and plant panel. Local HTTP fixture with the server command
 * reducer, an independent clock and an in-memory journal. No Supabase access. */
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {createServer} from "vite";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import puppeteer from "puppeteer-core";
const root=process.cwd(),out=resolve(process.env.KQ_PLANT_EVIDENCE??"output/plant-care");
await mkdir(out,{recursive:true});
const zoneId="bac-essai",start=Date.UTC(2026,11,17,6);
const at=h=>new Date(start+h*3600000).toISOString();
const cycle={version:1,plantedAt:at(-24),stage:"growth",events:["installation","growth","flowering","maturation","harvest"].map((kind,i)=>({kind,opensAt:at([-10,0,18,24,30][i]),closesAt:at([-1,17,23,29,33][i]),status:"available"}))};
let plantCare,hour,fail,commands,conflict,powerOutage,reading,loseReply,delayReply,canopyDelay=0,canopyFail=false,canopyGate=null;
const generation="beta-conduite-fixture";
const server=await createServer({root,cacheDir:resolve(out,"cache"),configFile:false,optimizeDeps:{include:["lucide-react"],exclude:["next/image"]},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{host:"127.0.0.1",port:3679,strictPort:true,hmr:false,watch:null},plugins:[{
 name:"plant-fixture",enforce:"pre",configureServer(s){s.middlewares.use(async(req,res,next)=>{
  if(req.url.startsWith("/?hour=")){
   res.setHeader("Content-Type","text/html");
   return res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;background:#143731;color:#fdf1d5;font:16px system-ui}</style><div id="root"></div><script type="module" src="/scripts/fixtures/kq-plant-care.jsx"></script>');
  }
  if(req.url.startsWith("/api/arena/placard/warehouse/medium")){
   res.setHeader("Content-Type","application/json");
   const bed={area:1,volumeMl:250000,revision:1,cycles:0,covered:true,reserve:2,careDue:false,feedReadyAt:null,
    mulch:{code:"straw",since:at(0),until:at(33),active:true},timeline:{events:[]}};
   return res.end(JSON.stringify({cashCents:0,inventory:{},rules:{ingredients:{}},zones:[{id:zoneId,name:"Bac Est",area:1,running:true}],
    livingSoil:{beds:{[zoneId]:bed},requiredZoneIds:[zoneId],mlPerM2:250000,springtailPriceCents:450,compostFree:1}}));
  }
  if(req.url!=="/api/arena/placard/runs/11111111-2222-4333-8444-555555555555/plant")return next();
  res.setHeader("Content-Type","application/json");
  const serverNow=at(hour);
  if(req.method==="GET"){
   if(canopyGate)await canopyGate;
   if(canopyDelay)await new Promise(r=>setTimeout(r,canopyDelay));
   if(canopyFail){res.statusCode=503;return res.end(JSON.stringify({error:"Relevé temporairement indisponible."}));}
   return res.end(JSON.stringify({zoneId,cycle:reading??cycle,stageIndex:1,serverNow,plantCare,generation,powerOutage}));
  }
  let body="";for await(const chunk of req)body+=chunk;
  const input=JSON.parse(body);
  commands.push(input);
  const state={phase:"playing",rulesVersion:3,stageIndex:1,warehouse:{version:2,zoneId},cultureCycle:cycle,plantCare};
  if(fail){fail=false;res.statusCode=503;return res.end(JSON.stringify({error:"Échec temporaire."}));}
  if(conflict){
   conflict=false;
   state.plantCare=prepareKqPlantCommand(state,Date.parse(serverNow),{...input,command:{kind:"defoliate",id:"base@2"}}).plantCare;
   plantCare=state.plantCare;
  }
  const saved=prepareKqPlantCommand(state,Date.parse(serverNow),input);
  if(!saved){res.statusCode=409;return res.end(JSON.stringify({error:"Conflit"}));}
  plantCare=saved.plantCare;
  if(delayReply)await new Promise(r=>setTimeout(r,350));
  if(loseReply){loseReply=false;return res.end("{");}
  res.end(JSON.stringify({...saved,serverNow}));
 });},
 resolveId(id){if(id==="next/image")return "\0fixture-image";},
 load(id){if(id==="\0fixture-image")return 'import{createElement}from"react";export default ({unoptimized,...props})=>createElement("img",props)';}
}]});
const {prepareKqPlantCommand,getKqPlantView}=await server.ssrLoadModule("/src/lib/kq-plant-care.ts");
let browser;
try{
 await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox","--disable-gpu"]});
 const report=[];
 const lastLeaf=process.argv.includes("--last-leaf");
 const foliage=process.argv.includes("--foliage"),witness=process.argv.includes("--witness"),cache=process.argv.includes("--cache");
 const unified=process.argv.includes("--unified");
 const resilience=process.argv.includes("--conduire-resilience");
 const mobileConduire=process.argv.includes("--mobile-conduire");
 const sizes=unified?[[320,568],[390,844],[667,375],[844,390],[1250,940]]:lastLeaf?[[320,568],[390,844],[568,320],[844,390],[1250,940]]:[[320,640],[390,844],[844,390],[1250,940]];
 for(const [width,height] of sizes){
  if(witness&&width!==320&&width!==1250||(foliage||cache)&&width!==320)continue;
  hour=2;plantCare=null;commands=[];fail=conflict=false;
  const p=await browser.newPage(),errors=[];
  if(cache)await p.evaluateOnNewDocument(()=>{
   const original=CanvasRenderingContext2D.prototype.getImageData;
   window.atlasCrops=0;
   CanvasRenderingContext2D.prototype.getImageData=function(...args){
    if(args[2]===720&&args[3]===581)window.atlasCrops++;
    return original.apply(this,args);
   };
  });
  p.on("pageerror",e=>{errors.push(e.message);console.error(e.message);});
  await p.setViewport({width,height,hasTouch:true,isMobile:true});
  await p.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
  const press=async s=>{
   const el=await p.waitForSelector(s,{visible:true,timeout:30000});
   await el.evaluate(e=>e.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"}));
   await el.tap();
  };
  const rev=async n=>p.waitForSelector('[data-plant-revision="'+n+'"]',{visible:true,timeout:30000});
  const snap=async label=>{await p.screenshot({path:resolve(out,width+"-"+label+".png")});
   assert.equal(await p.$eval("dialog[open] dialog",d=>d.scrollWidth>d.clientWidth+1),false);};
  const cutaway=async(n,query="")=>{
   await p.goto("http://127.0.0.1:3679/?hour="+hour+query);
   await press("[data-bed-ecosystem-open]");
   if(n)await p.waitForSelector('[data-plant-saved="'+n+'"]',{visible:true,timeout:30000});
   await p.evaluate(()=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent==="Cime").click());
  };
  const canopy=async n=>{
   await p.waitForSelector('[data-plant-saved="'+n+'"]',{visible:true,timeout:30000});
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
   return createHash("sha256").update(await p.$eval("[data-plant-saved]",(e,wide)=>{
    const crop=document.createElement("canvas");crop.width=e.width;crop.height=e.height*(wide?.67:.4);
    crop.getContext("2d").drawImage(e,0,0);return crop.toDataURL();
   },foliage||cache)).digest("hex");
  };
  const close=async()=>{
   await p.keyboard.press("Escape");
   await p.waitForFunction(()=>document.activeElement?.matches("[data-plant-open]"));
  };
  const open=async n=>{
   await cutaway(n);
   await press("[data-plant-open]");await rev(n);
   await p.waitForFunction(()=>document.querySelector("[data-plant-revision] canvas").width!==300);
  };
  const select=async(kind,id)=>{
   await press('[data-plant-tool="'+kind+'"]');
   const selector="[data-plant-revision] fieldset select";
   const hasChoice=()=>p.$eval(selector,(e,value)=>Array.from(e.options).some(option=>option.value===value),id);
   if(kind==="section"&&!(await hasChoice()))await press('[data-plant-height="'+id.at(-1)+'"]');
   assert(await hasChoice(),kind+" "+id+" must be available");
   assert.deepEqual(await p.select(selector,id),[id]);
  };
  const submit=async n=>{await press("[data-plant-confirm]");await rev(n);};
  if(process.argv.includes("--floral-render")||process.argv.includes("--nodal-floral-render")){
   // Replay the same recorded fictional canopy into both real UI entry
   // points; inspect two readings without firing a simulation mutation.
   if(process.argv.includes("--nodal-floral-render"))cycle.plantModelVersion=2;
   const now=Date.parse(at(8)),{tick}=getKqPlantView(cycle,now);
   plantCare=prepareKqPlantCommand({phase:"playing",rulesVersion:3,stageIndex:1,warehouse:{version:2,zoneId},cultureCycle:cycle},
    now,{expectedZoneId:zoneId,expectedTick:tick,expectedStageIndex:1,expectedGeneration:generation,expectedRevision:0,command:{kind:"section",key:"1",level:0}}).plantCare;
   const before=JSON.stringify(plantCare);
   for(const readingHour of [21,29]){
    hour=readingHour;
    if(process.argv.includes("--nodal-floral-render")){
     const reached=getKqPlantView(cycle,Date.parse(at(hour)),plantCare).study;
     assert.ok(Object.keys(reached.nodalFloral.sites).length>4);
     assert.equal(Object.keys(reached.florets).length,0);
    }
    await cutaway(1);
    await p.waitForSelector('dialog[data-bed-ecosystem][open] canvas[data-plant-saved="1"]',{visible:true});
    await p.screenshot({path:resolve(out,width+"-bac-floral-"+hour+".png")});
    await press("[data-plant-open]");await rev(1);
    await p.waitForFunction(()=>document.querySelector("[data-plant-revision] canvas").width!==300);
    await snap("conduire-floral-"+hour);
    assert.equal(JSON.stringify(plantCare),before);
   }
   assert.deepEqual(errors,[]);assert.equal(commands.length,0);
   report.push({width,height,readings:[21,29],views:["Mon bac","Conduire"],revision:plantCare.revision,commands:commands.length});
   console.log(JSON.stringify(report.at(-1)));await p.close();continue;
  }
  if(process.argv.includes("--canopy-opening")){
   await p.evaluateOnNewDocument(()=>{
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    window.bedCanopies=[];
    CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
     if(this.canvas.matches?.("[data-plant-display]")){
      if(source instanceof HTMLCanvasElement&&source.width===1080&&source.height===720)window.bedCanopies.push("saved");
      else if(source instanceof HTMLCanvasElement&&source.width===1180||source instanceof HTMLImageElement&&source.src.includes("/placard/"))window.bedCanopies.push("illustration");
     }
     return draw.call(this,source,...args);
    };
   });
   const canvas='dialog[data-bed-ecosystem][open] canvas[data-plant-display]';
   const heard=()=>p.evaluate(()=>[...new Set(window.bedCanopies)]);
   const snapshot=(label)=>p.screenshot({path:resolve(out,width+"-"+label+".png")});
   hour=8;
   // Hold the real saved-state response until the waiting UI has been observed.
   // A slow browser must not make a fixed delay expire before the assertion.
   let releaseCanopy; canopyGate=new Promise(resolve=>{releaseCanopy=resolve;});
   // A previous command makes the real plant visibly different from the generic plant.
   const now=Date.parse(at(hour)),{tick}=getKqPlantView(cycle,now);
   plantCare=prepareKqPlantCommand({phase:"playing",rulesVersion:3,stageIndex:1,warehouse:{version:2,zoneId},cultureCycle:cycle},
    now,{expectedZoneId:zoneId,expectedTick:tick,expectedStageIndex:1,expectedGeneration:generation,expectedRevision:0,command:{kind:"section",key:"1",level:0}}).plantCare;
   assert.equal(plantCare.revision,1);
   await cutaway(0);
   assert.equal(await p.$eval(canvas,e=>e.dataset.plantDisplay),"waiting");
   assert.match(await p.$eval("dialog[data-bed-ecosystem]",d=>d.textContent),/Chargement de ta plante/);
   assert.deepEqual(await heard(),[]);
   if(width===390)await snapshot("chargement");
   releaseCanopy(); canopyGate=null;
   await p.waitForFunction(()=>window.bedCanopies.includes("saved"));
   assert.deepEqual(await heard(),["saved"]);
   assert.equal(await p.$eval(canvas,e=>e.dataset.plantSaved),"1");
   if(width===390)await snapshot("plante-sauvegardee");
   // Cold reload + error: never substitute the older silhouette; retry only reads.
   canopyFail=true;
   await cutaway(0);
   await p.waitForFunction(()=>document.querySelector("dialog[data-bed-ecosystem][open]")?.textContent.includes("Plante indisponible"));
   assert.deepEqual(await heard(),[]);
   canopyFail=false;
   await p.evaluate(()=>Array.from(document.querySelectorAll("dialog[data-bed-ecosystem] button")).find(b=>b.textContent==="Réessayer")?.click());
   await p.waitForFunction(()=>window.bedCanopies.includes("saved"));
   assert.deepEqual(await heard(),["saved"]);
   assert.equal(commands.length,0);
   // A failed refresh must not remove the last confirmed picture.
   await p.evaluate(()=>document.querySelector("dialog[data-bed-ecosystem][open]").close());
   await p.waitForSelector(canvas,{hidden:true});
   canopyFail=true;
   await press("[data-bed-ecosystem-open]");
   await p.waitForSelector('[data-plant-error="read"]',{visible:true});
   assert.equal(await p.$eval(canvas,e=>e.dataset.plantSaved),"1");
   assert.deepEqual(await heard(),["saved"]);
   assert.equal(commands.length,0);
   canopyFail=false;
   // Reopen at first flowers with optional image requests that never resolve
   // and a browser that refuses the optional pixel readback. The plant must
   // still be drawn from the saved checkpoint, never an old generic sprite.
   await p.evaluateOnNewDocument(()=>{
    const read=CanvasRenderingContext2D.prototype.getImageData;
    window.canopyReadbackDenied=0;
    CanvasRenderingContext2D.prototype.getImageData=function(...args){
     if(args[2]===1080&&args[3]===720){window.canopyReadbackDenied++;throw new Error("fixture: readback unavailable");}
     return read.apply(this,args);
    };
   });
   await p.setCacheEnabled(false);
   await p.setRequestInterception(true);
   const stalled=[];
   const intercept=request=>{
    if(/\/floraison-(debut|formation|pleine|fin)\.webp$/.test(request.url()))stalled.push(request);
    else void request.continue().catch(()=>{});
   };
   p.on("request",intercept);
   hour=21;
   await cutaway(0);
   await p.waitForFunction(()=>window.bedCanopies.includes("saved"),{timeout:15000});
   assert.equal(await p.$eval(canvas,e=>e.dataset.plantSaved),"1");
   assert.equal(await p.$eval(canvas,e=>e.dataset.plantTick),"21");
   assert.deepEqual(await heard(),["saved"]);
   assert.equal(stalled.length,4);
   assert.ok(await p.evaluate(()=>window.canopyReadbackDenied>0));
   assert.equal(await p.$("[data-plant-error]"),null);
   if(width===390)await snapshot("floraison-secours-modele");
   for(const request of stalled)await request.abort().catch(()=>{});
   p.off("request",intercept);
   await p.setRequestInterception(false);
   assert.equal(commands.length,0);
   await cutaway(0,"&legacy");
   await p.waitForFunction(()=>window.bedCanopies.includes("illustration"));
   assert.equal(await p.$eval(canvas,e=>e.dataset.plantDisplay),"illustration");
   assert.deepEqual(errors,[]);
   canopyDelay=0;
   report.push({width,height,firstDraw:"saved",retry:true,retainedOnRefresh:true,stalledFlowers:true,readbackDenied:true,illustrationWhenLegacy:true,commands:commands.length});
   console.log(JSON.stringify(report.at(-1)));
   await p.close();continue;
  }
  if(process.argv.includes("--conduire-impact")){
   const details='[data-plant-impact]';
   const read=()=>p.$eval(details,d=>Array.from(d.querySelectorAll("dt,dd")).map(el=>el.textContent.trim()));
   async function preview(kind,id){
    await select(kind,id);
    await p.waitForSelector(details,{visible:true});
    const result=await read();
    assert.deepEqual(result.filter((_,i)=>!(i%2)),["Tout de suite","Lumière directe","Aux prochains relevés"]);
    assert.equal(commands.length,0);
    return result;
   }
   hour=8;await open(0);
   const cut=await preview("section","1:0");
   assert.match(cut[1],/Retrait définitif : sommet/);
   assert.match(cut[5],/Relevé du bac incomplet/);
   assert.equal(await p.$eval(details+" details",d=>d.open),false);
   if(width===390){await p.$eval(details,e=>e.scrollIntoView({block:"center"}));await snap("conduire-avant-de-confirmer");}
   await press("[data-plant-cancel]");
   assert.equal(await p.$(details),null);
   await select("orient","0");
   await p.focus("[data-plant-revision] input");
   await p.keyboard.press("End");
   const move=await read();
   assert.match(move[1],/Rien n’est retiré/);
   await close();
   reading={...cycle,events:cycle.events.map((e,i)=>i===1?{...e,openedAt:at(0),plantVitality:60}:e)};
   await open(0);
   const stressed=await preview("section","1:0");
   assert.match(stressed[5],/déjà freinée/);
   await close();
   reading=undefined;powerOutage=true;
   await open(0);
   const dark=await preview("section","1:0");
   assert.match(dark[3],/aucun rayon direct/);
   assert.match(dark[5],/lampe est éteinte/);
   await close();powerOutage=false;hour=29;
   await open(0);
   const late=await preview("section","1:0");
   assert.match(late[5],/Floraison en cours/);
   assert.equal(commands.length,0);
   assert.deepEqual(errors,[]);
   report.push({width,height,cut,move,stressed,dark,late,commands:commands.length});
   console.log(width,"aperçus de cinq situations sans enregistrement");
   await p.close();continue;
  }
  if(process.argv.includes("--conduire-receipt")){
   hour=8;loseReply=false;delayReply=true;await open(0);
   await select("section","1:0");
   const confirm=await p.waitForSelector("[data-plant-confirm]:enabled");
   await confirm.evaluate(e=>{e.click();e.click();});
   await rev(1);
   await p.waitForFunction(()=>document.querySelector("[data-plant-last]")?.textContent.includes("Coupe basse"));
   assert.equal(commands.length,1);
   assert.equal(plantCare.revision,1);
   if(width===390)await snap("geste-enregistre");
   await close();await open(1);
   assert.match(await p.$eval("[data-plant-last]",e=>e.textContent),/Coupe basse · relevé 8/);
   await select("defoliate","base@0");
   loseReply=true;await press("[data-plant-confirm]");
   await p.waitForSelector("[data-plant-review]:enabled",{visible:true,timeout:30000}).catch(async e=>{throw Error(JSON.stringify({commands,revision:plantCare.revision,message:await p.$eval("[data-plant-revision]",n=>n.closest("dialog").innerText.slice(0,320))}),{cause:e});});
   assert.equal(plantCare.revision,2);
   assert.equal(commands.length,2);
   assert.equal(await p.$("[data-plant-confirm]:enabled"),null);
   assert.equal(await p.$("[data-plant-last]"),null);
   await press("[data-plant-review]");await rev(2);
   assert.match(await p.$eval("[data-plant-last]",e=>e.textContent),/Effeuillage/);
   assert.equal(await p.$("[data-plant-confirm]"),null);
   assert.equal(commands.length,2);
   await select("orient","0");
   await p.focus("[data-plant-revision] input");await p.keyboard.press("End");
   await p.waitForSelector("[data-plant-confirm]:enabled");
   fail=true;await press("[data-plant-confirm]");await p.waitForSelector("[data-plant-review]:enabled");
   assert.equal(plantCare.revision,2);
   await press("[data-plant-review]");await rev(2);
   assert.match(await p.$eval("[data-plant-last]",e=>e.textContent),/Effeuillage/);
   assert.equal(await p.$("[data-plant-confirm]"),null);
   assert.equal(commands.length,3);
   await cutaway(2);await press("[data-plant-open]");await rev(2);
   assert.match(await p.$eval("[data-plant-last]",e=>e.textContent),/Effeuillage/);
   assert.equal(commands.length,3);
   assert.deepEqual(errors,[]);
   delayReply=false;
   report.push({width,height,saved:2,attempted:3,doubleTap:true,lostReply:true,failedReply:true,reopened:true});
   console.log(JSON.stringify(report.at(-1)));
   await p.close();continue;
  }
  if(resilience){
   hour=8;await open(0);
   await press('[data-plant-tool="section"]');
   await press('[data-plant-loupe]');
   const canvas='[data-plant-revision] canvas';
   await p.$eval(canvas,e=>e.scrollIntoView({block:"center"}));
   const {study}=getKqPlantView(cycle,Date.parse(at(hour)));
   const {branches}=await server.ssrLoadModule("/src/components/placard/kq-four-study.ts");
   const ids=await p.$$eval("[data-plant-revision] fieldset select option",opts=>opts.map(o=>o.value));
   const points=branches(study).flatMap(b=>b.points.filter((_,i)=>ids.includes(b.key+":"+i)));
   const frame=await p.$eval(canvas,e=>{
    const {a,e:x,f:y}=e.getContext("2d").getTransform(),b=e.getBoundingClientRect();
    const d=e.width/e.clientWidth;
    return {x:b.left+x/d,y:b.top+y/d,k:a/d,l:b.left,r:b.right,t:b.top,b:b.bottom};
   });
   const point=points.map(([x,y])=>[frame.x+x*frame.k,frame.y+y*frame.k]).find(([x,y])=>x>frame.l+20&&x<frame.r-20&&y>frame.t+20&&y<frame.b-20);
   assert(point);
   await p.touchscreen.tap(...point);
   if(await p.$('[aria-label="Cibles proches"] button'))await press('[aria-label="Cibles proches"] button');
   await p.waitForSelector('[data-plant-confirm]:enabled',{timeout:30000});
   await press('[data-sylvain-target="plant-light"]');
   assert.equal(await p.$eval("[data-plant-loupe]",e=>e.getAttribute("aria-pressed")),"true");
   assert.equal(commands.length,0);
   await press("[data-plant-confirm]");
   await rev(1);
   await p.waitForFunction(()=>!document.querySelector("[data-plant-confirm]"));
   assert.equal(commands.length,1);
   await select("orient","0");
   await p.focus("[data-plant-revision] input");
   await p.keyboard.press("End");
   await p.waitForSelector('[data-plant-confirm]:enabled',{timeout:30000});
   hour=9;
   await press("[data-plant-confirm]");
   await p.waitForFunction(()=>document.body.textContent.includes("Choisis à nouveau ton geste"));
   assert.equal(plantCare.revision,1);
   assert.equal(await p.$("[data-plant-confirm]"),null);
   assert.equal(commands.length,2);
   assert.deepEqual(errors,[]);
   report.push({width,height,zoomTap:true,saveClears:true,conflictClears:true});
   console.log(JSON.stringify(report.at(-1)));
   await p.close();continue;
  }
  if(mobileConduire){
   hour=8;
   await p.goto("http://127.0.0.1:3679/?hour="+hour);
   await press("[data-bed-ecosystem-open]");
   await p.waitForSelector('[data-plant-saved="0"]',{visible:true});
   const capture=async name=>{
    await p.evaluate(()=>Promise.all(Array.from(document.querySelectorAll("dialog[open] img"))
      .filter(image=>image.offsetWidth).map(image=>image.decode())));
    await p.screenshot({path:resolve(out,width+"-"+name+".png")});
   };
   await p.waitForSelector('[data-plant-open] [data-kq-gesture="taille"]',{visible:true});
   await capture("bac");
   for(const name of ["qualite","enregistrer"]){
    await press("[data-bed-command-next]");
    await p.waitForSelector('[data-bed-command-action] [data-kq-gesture="'+name+'"]',{visible:true});
   }
   await press("[data-plant-open]");await rev(0);
   await p.waitForFunction(()=>document.querySelector("[data-plant-revision] canvas").width!==300);
   await capture("conduire");
   const gestures=await p.$$eval("[data-plant-tool]",buttons=>buttons.map(button=>{
    const {width,height}=button.getBoundingClientRect();
    const label=button.querySelector("span");
    return {width,height,words:label.textContent,oneLine:label.clientHeight<=Math.ceil(parseFloat(getComputedStyle(label).lineHeight)),
      fits:button.scrollWidth<=button.clientWidth+1,art:button.querySelector('img[alt=""]')?.naturalWidth};
   }));
   assert.equal(gestures.length,4);
   assert(gestures.every(g=>g.art&&g.words&&g.oneLine&&g.fits&&g.width>=44&&g.height>=44),JSON.stringify(gestures));
   await select("orient","0");
   const angle="[data-plant-revision] input[type=range]";
   await p.focus(angle);
   await p.keyboard.press("End");
   assert.equal(await p.$eval(angle,e=>e.value),"60");
   assert(await p.$eval(angle,e=>{
    const b=e.getBoundingClientRect();
    return b.height>=44&&e.matches(":focus-visible")&&document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===e;
   }));
   await capture("angle");
   await p.keyboard.press("Home");
   await p.keyboard.press("ArrowRight");
   assert.equal(await p.$eval(angle,e=>e.getAttribute("aria-valuetext")),"-59°");
   await press("[data-plant-cancel]");
   assert.equal(commands.length,0);
   const {exposure}=await server.ssrLoadModule("/src/components/placard/kq-four-study.ts");
   const {plantLightSites}=await server.ssrLoadModule("/src/components/placard/kq-plant-markers.ts");
   const sites=plantLightSites(exposure(getKqPlantView(cycle,Date.parse(at(hour))).study));
   const sel='[data-sylvain-target="plant-light"]';
  await press(sel);
  assert.match(await p.$eval("[data-plant-revision]",e=>e.innerText),/Touche la plante/);
  const target=sites.find(s=>s.direct===0);
  assert(target);
  if(width<500){
   // Pick two close anatomical points rather than tapping a shifted disc.
   const canvas='[data-plant-revision] canvas';
   await p.$eval(canvas,e=>e.scrollIntoView({block:"center"}));
   const frame=await p.$eval(canvas,e=>{
    const {a,e:x,f:y}=e.getContext("2d").getTransform(),b=e.getBoundingClientRect();
    const d=e.width/e.clientWidth;
    return {x:b.left+x/d,y:b.top+y/d,k:a/d};
   });
   const pair=sites.flatMap((first,i)=>sites.slice(i+1).map(second=>({first,second})))
    .find(({first,second})=>Math.hypot((first.p[0]-second.p[0])*frame.k,(first.p[1]-second.p[1])*frame.k)<22);
   assert(pair);
   await p.touchscreen.tap(frame.x+(pair.first.p[0]+pair.second.p[0])/2*frame.k,frame.y+(pair.first.p[1]+pair.second.p[1])/2*frame.k);
   await p.waitForSelector('[aria-label="Points proches"] button',{visible:true});
   await press('[aria-label="Points proches"] button');
   assert.equal(commands.length,0);
  }
  await p.select("[data-plant-light-select]", target.id);
  assert.match(await p.$eval("[data-plant-light-reading]",e=>e.innerText),/lumière indirecte/);
  if(width===390){
   await p.$eval("[data-plant-revision] canvas",e=>e.scrollIntoView({block:"start"}));
   await p.screenshot({path:resolve(out,"conduire-inspection-390.png")});
  }
  // Only one marker answers by default; the map can still show every point.
  const button='button[aria-pressed][data-plant-map-depth]';
  assert.equal(await p.$eval(button,e=>e.getAttribute("aria-pressed")),"false");
  await press(button);
  assert.equal(await p.$eval(button,e=>e.getAttribute("aria-pressed")),"true");
  await press(button);
  await press('[data-plant-loupe]');
  assert.equal(await p.$eval('[data-plant-loupe]',e=>e.getAttribute("aria-pressed")),"true");
  await press('[data-plant-loupe]');
  assert.equal(await p.$eval('[data-plant-loupe]',e=>e.getAttribute("aria-pressed")),"false");
  const cdp=await p.createCDPSession();
  if(width<500){
   await cdp.send("Emulation.setPageScaleFactor",{pageScaleFactor:1.5});
   await p.waitForFunction(()=>document.querySelector("dialog[data-plant-visual-viewport]"),{timeout:10000});
   const fit=await p.$eval("dialog[open] dialog",d=>({screen:visualViewport.width,layout:d.clientWidth,scroll:d.scrollWidth}));
   assert(fit.layout<=fit.screen+1&&fit.scroll<=fit.layout+1,JSON.stringify(fit));
   await cdp.send("Emulation.setPageScaleFactor",{pageScaleFactor:1});
  }
  await press('[data-plant-tool="section"]');
  await p.$eval('dialog[open] dialog',d=>d.scrollTop=0);
  await capture('tailler');
  const menu='[data-plant-revision] fieldset select';
  const selectedCut=await p.$eval(menu,e=>Array.from(e.options).find(o=>o.value)?.value);
  assert(selectedCut,"eligible target");
  await p.select(menu,selectedCut);
  await p.waitForSelector('[data-plant-confirm]:enabled');
  assert.match(await p.$eval("[data-plant-impact]",e=>e.textContent),/Avant de confirmer/);
  assert.equal(commands.length,0);
  await press("[data-plant-cancel]");
  assert.equal(await p.$("[data-plant-confirm]"),null);
  assert.equal(commands.length,0);
  await p.select(menu,selectedCut);
  await press("[data-plant-confirm]");
  await p.waitForSelector('[data-plant-revision="1"]',{timeout:14000});
  assert.equal(commands.length,1);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({width,height,observed:target.id,mapToggle:true,zoom:true,previewCancel:0,save:commands.length}));
  if(width===390)await p.screenshot({path:resolve(out,"conduire-390.png")});

   report.push({width,height,mobileConduire:true,commands:commands.length});
   await p.close();continue;
  }
  if(unified){
   function seed(key,degrees){
    const now=Date.parse(at(hour)),{tick}=getKqPlantView(cycle,now,plantCare??undefined);
    const state={phase:"playing",rulesVersion:3,stageIndex:1,warehouse:{version:2,zoneId},cultureCycle:cycle,plantCare};
    const command={kind:"orient",key,angle:degrees*Math.PI/180};
    plantCare=prepareKqPlantCommand(state,now,{expectedZoneId:zoneId,expectedTick:tick,expectedStageIndex:1,
     expectedGeneration:generation,expectedRevision:plantCare?.revision??0,command}).plantCare;
   }
   seed("2",54);seed("3",-60);
   const toggle="[data-sylvain-target=plant-light]",list="[data-plant-light-select]",panel="[data-plant-light-reading]";
   const setAngle=degrees=>p.$eval("[data-plant-revision] input", (e,d)=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,String(d));
    e.dispatchEvent(new Event("input",{bubbles:true}));
    e.dispatchEvent(new Event("change",{bubbles:true}));
   },degrees);
   const selectBourgeon=async()=>{
    await press(toggle);await p.select(list,"n:2#0/-1");await p.waitForSelector(panel,{visible:true});
   };
   await open(2);
   if(process.argv.includes("--rays")){
    const reading=()=>p.$eval(panel,n=>n.textContent);
    const see=async name=>{
     await p.$eval("[data-plant-revision] canvas",e=>e.closest("dialog").scrollTo(0,0));
     await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     await snap(name);
    };
    const again=async()=>{
     await press(toggle);await p.select(list,"n:1#1/-1");
     await p.waitForSelector(panel,{visible:true});
    };
    await again();
    assert.match(await reading(),/2G².*0 % de direct.*haute droite/);
    await select("section","1:1");
    assert.match(await reading(),/aperçu inchangé.*basse droite/);
    await submit(3);await select("section","0:0");await submit(4);
    await press('[data-plant-tool="thin"]');
    assert.match(await reading(),/2G².*0 % de direct.*5 bloqués.*basse droite.*tige 2/);
    assert.match(await p.$eval("[data-plant-revision] fieldset",f=>f.textContent),/0,84 u/);
    await see("2g-deux-coupes");
    await press("[data-plant-revision] canvas + button");await see("2g-loupe");
    await press("[data-plant-try-leaf]");
    assert.match(await reading(),/0 % → 80 % de direct.*1 bloqué.*basse gauche/);
    assert.equal(commands.length,2);
    await see("2g-apercu");
    await press("[data-plant-cancel]");
    assert.match(await reading(),/0 % de direct.*basse droite/);
    assert.equal(commands.length,2);
    await press("[data-plant-try-leaf]");await submit(5);
    assert.equal(plantCare.last.command.id,"1@1");
    await cutaway(5);await press("[data-plant-open]");await rev(5);await again();
    assert.match(await reading(),/80 % de direct.*basse gauche/);
    await press("[data-plant-try-leaf]");
    assert.match(await reading(),/80 % → 100 % de direct.*5\/5/);
    await submit(6);
    assert.equal(plantCare.last.command.id,"1@0");
    assert.equal(commands.length,4);assert.deepEqual(errors,[]);
    await see("2g-direct");
    report.push({width,height,direct:[0,80,100],confirmed:commands.length,revision:plantCare.revision});
    console.log(report.at(-1));await p.close();continue;
   }
   if(width===320){
    await press('[data-plant-tool="defoliate"]');
    const leafMenu="[data-plant-revision] fieldset select";
    const ids=await p.$$eval(leafMenu+" option",opts=>opts.map(o=>o.value).filter(Boolean));
    assert.equal(ids.length,19);
    for(const id of ids){
     await p.select(leafMenu,id);
     await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>r())));
     assert.deepEqual(errors,[],id);
     assert.ok(await p.$("[data-plant-confirm]:enabled"),id);
    }
    assert.equal(commands.length,0);
   }
   await select("orient","3");await selectBourgeon();
   assert.equal(await p.$$eval(list+" option",opts=>opts.filter(o=>o.value).length),27);
   assert.match(await p.$eval(panel,n=>n.textContent),/0 % de direct/);
   await snap("unifie-ombre");
   await setAngle(-38);await p.waitForFunction(()=>document.querySelector("[data-plant-light-reading]")?.textContent.includes("100 % de direct"));
   await snap("unifie-avant-confirmation");
   assert.equal(commands.length,0);
   await press("[data-plant-cancel]");
   assert.match(await p.$eval(panel,n=>n.textContent),/0 % de direct/);
   await p.select("[data-plant-revision] fieldset select","3");await setAngle(-38);await submit(3);
   assert.equal(commands.length,1);assert.equal(commands[0].expectedGeneration,generation);
   assert.equal(plantCare.last.command.key,"3");
   await cutaway(3);await press("[data-plant-open]");await rev(3);await selectBourgeon();
   assert.match(await p.$eval(panel,n=>n.textContent),/100 % de direct/);
   assert.equal(commands.length,1);assert.deepEqual(errors,[]);
   await snap("unifie-reprise");
   hour=29;await open(3);await snap("unifie-floraison");
   const ending=getKqPlantView(cycle,Date.parse(at(hour)),plantCare).study;
   assert.ok(ending.progress["2:0"]>0);
   report.push({width,height,direct:[0,100],confirmed:commands.length,revision:plantCare.revision,
    progress:ending.progress["2:0"],floralFill:ending.blooms["2:0"]??0});
   console.log(report.at(-1));await p.close();continue;
  }
  if(lastLeaf){
   // Replay actual journal entries up to the penultimate leaf. No fabricated score.
   const {baseLeaves,branches}=await server.ssrLoadModule("/src/components/placard/kq-four-study.ts");
   const now=Date.parse(at(hour)),{study,tick}=getKqPlantView(cycle,now);
   const leaves=[...branches(study).flatMap(b=>b.leaves),...baseLeaves(study)].map(l=>l.id);
   for(const id of leaves.slice(0,-2)){
    const state={phase:"playing",rulesVersion:3,stageIndex:1,warehouse:{version:2,zoneId},cultureCycle:cycle,plantCare};
    plantCare=prepareKqPlantCommand(state,now,{expectedZoneId:zoneId,expectedTick:tick,expectedStageIndex:1,
     expectedGeneration:generation,expectedRevision:plantCare?.revision??0,command:{kind:"defoliate",id}}).plantCare;
   }
   await open(plantCare.revision);
   await select("defoliate",leaves.at(-2));
   assert.ok(await p.$("[data-plant-cancel]"));
   await submit(leaves.length-1);
   await select("orient","1");
   assert.ok(await p.$("[data-plant-cancel]"));
   await select("defoliate",leaves.at(-1));
   await p.focus("[data-plant-confirm]");
   assert.match(await p.$eval("[data-plant-confirm]",b=>document.getElementById(b.getAttribute("aria-describedby")).innerText),/risques de perdre/);
   const actions = await p.$$eval("[data-plant-confirm], [data-plant-cancel]",buttons=>buttons.map(button=>{
     const r=button.getBoundingClientRect();
     return {top:r.top, bottom:r.bottom, visible:r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight && button.scrollWidth<=button.clientWidth+1};
   }));
   assert.equal(actions.length,2);
   assert.ok(actions.every(a=>a.visible),JSON.stringify({width,actions}));
   await snap("derniere-feuille");
   await p.keyboard.press("Tab");
   assert(await p.$eval("[data-plant-cancel]",b=>b.matches(":focus-visible")));
   await p.keyboard.press("Enter");
   assert(await p.$eval("[data-plant-revision] select",s=>s.matches(":focus")&&!s.value));
   assert.equal(await p.$("[data-plant-confirm]"),null);
   await close();assert.equal(commands.length,1);assert.deepEqual(errors,[]);
   report.push({width,height,commands:commands.length,cancelled:true});
   console.log(width,"dernière feuille, palissage et annulation OK");
   await p.close();continue;
  }
  if(foliage){
   await open(0);await select("section","1:0");await submit(1);
   const journal=JSON.stringify(plantCare),views=[];
   for(const deficient of [false,true]){
    await cutaway(1,deficient?"&deficient":"");
    if(deficient)await p.waitForSelector('[data-bed-foliage="deficient"]');
    const bed=await canopy(1);
    await press("[data-plant-open]");await rev(1);
    await p.waitForFunction(()=>document.querySelector("[data-plant-revision] canvas").width!==300);
    const panel=createHash("sha256").update(await p.$eval("[data-plant-revision] canvas",e=>e.toDataURL())).digest("hex");
    const {readings,caption}=await p.$eval("[data-plant-revision]",e=>{
     const note=e.querySelector("[data-plant-nutrition]");
     const caption=note?.innerText??"";
     return {caption,readings:e.innerText.replace(caption,"").trim().replace(/\s+/g," ")};
    });
    views.push({deficient,bed,panel,readings,caption});
    await snap(deficient?"carence":"neutre");
   }
   assert.notEqual(views[0].bed,views[1].bed);assert.notEqual(views[0].panel,views[1].panel);
   assert.doesNotMatch(views[0].caption,/Carence simulée/);
   assert.match(views[1].caption,/N · feuilles basses jaunes/);
   assert.equal(views[0].readings,views[1].readings);
   assert.equal(JSON.stringify(plantCare),journal);assert.equal(commands.length,1);assert.deepEqual(errors,[]);
   report.push({width,height,views,commands,errors});await p.close();continue;
  }
  if(cache){
   // Hold the host bed’s observation time constant through the stale command and reload.
   await p.goto("http://127.0.0.1:3679/?hour=3");
   await p.waitForSelector("[data-bed-ecosystem-open]",{visible:true});
   const count=()=>p.evaluate(()=>window.atlasCrops);
   const crops=[await count()];
   assert.equal(await p.evaluate(()=>performance.getEntriesByType("resource").some(r=>r.name.endsWith("/atlas.png"))),false);
   await press("[data-bed-ecosystem-open]");
   await p.evaluate(()=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent==="Cime").click());
   const initial=await canopy(0);
   crops.push(await count());
   await press("[data-plant-open]");await rev(0);await close();
   const untouched=await canopy(0);
   assert.equal(initial,untouched);assert.equal(commands.length,0);assert.equal(plantCare,null);
   for(let i=0;i<3;i++){
    await press("[data-plant-open]");await rev(i?1:0);
    await p.waitForFunction(()=>document.querySelector("[data-plant-revision] canvas").width!==300);
    if(i===0){
     await select("section","1:0");hour=3;await press("[data-plant-confirm]");
     await p.waitForFunction(()=>document.body.textContent.includes("La culture a changé"));
     assert.equal(plantCare,null);
     await select("section","1:0");await submit(1);
    }
    await close();await canopy(1);crops.push(await count());
   }
   const after=await canopy(1);assert.notEqual(initial,after);
   await cutaway(1);const resumed=await canopy(1);assert.equal(after,resumed);
   // This fixture opens a procedural plant: the four legacy crops must not
   // be decoded on opening, saving or resuming; visual hashes still must agree.
   assert.deepEqual(crops,[0,0,0,0,0]);
   assert.equal(await p.evaluate(()=>performance.getEntriesByType("resource").some(r=>r.name.endsWith("/atlas.png"))),false);
   assert.deepEqual(errors,[]);
   assert.deepEqual(commands.map(c=>c.expectedTick),[2,3]);
   report.push({width,height,crops,initial,untouched,after,resumed,commands,errors});
   await p.close();continue;
  }
  await open(0);await snap("ouverture");
  if(width===320){
   // Exercise the real preview, including the eight upper leaves (@2 and @3).
   await press('[data-plant-tool="defoliate"]');
   const menu="[data-plant-revision] select";
   const ids=await p.$$eval(menu+" option",opts=>opts.map(o=>o.value).filter(Boolean));
   assert.equal(ids.filter(id=>/^[0-3]@[23]$/.test(id)).length,8);
   for(const id of ids){
    await p.select(menu,id);
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.deepEqual(errors,[],id);
    assert.equal(await p.$eval(menu,e=>e.value),id);
    assert.ok(await p.$("[data-plant-confirm]:enabled"),id);
   }
   assert.equal(commands.length,0);
   console.log("Aperçus sans enregistrement",ids.length);
  }
  if(width===320||width===1250){
   await select("orient","1");await p.focus("[data-plant-revision] input");await p.keyboard.press("End");
   const delta=await p.$eval("[data-plant-revision] fieldset",f=>f.innerText.match(/bourgeon [^ ]+ (\d+) % → (\d+) %/));
   assert.ok(delta&&Number(delta[2])>Number(delta[1]),"L’orientation doit éclairer un bourgeon identifiable");
   await snap("palissage");
   await press("[data-plant-revision] details:last-child summary");
   const rows=await p.$$eval("[data-plant-revision] details:last-child tbody tr",rs=>rs.map(r=>r.innerText));
   assert.ok(rows.some(t=>t.includes("→")));assert.equal(commands.length,0);
   await close();hour=29;await open(0);await snap("temoin");
   await select("orient","0");await press("[data-plant-revision] canvas + button");
   await snap("temoin-loupe");
   if(witness){
    report.push({width,height,delta,rows,commands:commands.length,errors});assert.deepEqual(errors,[]);await p.close();continue;
   }
   await close();hour=2;await open(0);
  }
  await select("section","1:0");assert.equal(commands.length,0);
  await snap("coupe");await submit(1);
  assert.equal(plantCare.last.command.kind,"section");
  hour=15;await open(1);await select("thin","1:1");await snap("gourmands");
  await submit(2);
  await close();const before=await canopy(2);
  await p.screenshot({path:resolve(out,width+"-bac-avant.png")});
  await press("[data-plant-open]");await rev(2);
  await select("orient","0");await p.focus("[data-plant-revision] input");await p.keyboard.press("ArrowRight");await p.keyboard.press("End");
  await submit(3);assert.ok(plantCare.last.command.angle>0);
  await close();const after=await canopy(3);
  assert.notEqual(after,before);
  await p.screenshot({path:resolve(out,width+"-bac-apres.png")});
  await cutaway(3);assert.equal(await canopy(3),after);
  await p.screenshot({path:resolve(out,width+"-bac-reprise.png")});
  await press("[data-plant-open]");await rev(3);
  await select("defoliate","base@0");fail=true;await press("[data-plant-confirm]");
  await p.waitForSelector("[data-plant-review]:enabled");
  assert.equal(plantCare.revision,3);
  await press("[data-plant-review]");await rev(3);
  await select("defoliate","base@0");
  conflict=true;await submit(4);
  assert.equal(plantCare.last.command.id,"base@2");
  assert.ok(await p.evaluate(()=>document.body.textContent.includes("La culture a changé")));
  await select("defoliate","base@0");await submit(5);
  hour=29;await open(5);await snap("fleurs");
  await select("orient","2");await press('[data-plant-revision] canvas + button');await snap("loupe");
  await press('[data-plant-revision] canvas + button');
  await press("[data-plant-revision] summary");await p.waitForSelector("[data-plant-revision] td",{visible:true});
  await snap("exposition");
  await p.keyboard.press("Escape");
  await p.waitForFunction(()=>document.activeElement?.matches("[data-plant-open]"));
  assert.deepEqual(errors,[]);
  report.push({width,height,before,after,commands:commands.length,revision:plantCare.revision,errors});
  console.log(report.at(-1));await p.close();
 }
 await writeFile(resolve(out,process.argv.includes("--rays")?"rayons-2G.json":unified?"conduite-unifiee.json":lastLeaf?"derniere-feuille.json":foliage?"feuillage.json":cache?"cache.json":witness?"temoins.json":"resultats.json"),JSON.stringify({browser:await browser.version(),report},null,2));
}finally{await browser?.close();await server.close();}
