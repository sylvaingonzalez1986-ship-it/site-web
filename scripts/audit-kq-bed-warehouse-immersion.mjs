import {execFileSync} from "node:child_process";
import {readFile,mkdir,writeFile,rm} from "node:fs/promises";
import assert from "node:assert/strict";
import {resolve} from "node:path";
const out=resolve("output/kq-warehouse-immersion");
await mkdir(out,{recursive:true});
let source=(await readFile("scripts/audit-placard-warehouse-v4.mjs","utf8")).split("if(process.argv.includes('--preview'))")[0];
source=source.replace("'output/warehouse-v4'","'output/kq-warehouse-immersion'").replace("?? 3248","?? "+(process.env.KQ_BASELINE==="1"?3397:3396)).replace("export default function Link","export const useLinkStatus=()=>({pending:false}); export default function Link");
if(process.env.KQ_BASELINE==="1"){
 const old=execFileSync("git",["show","407a71f:src/components/placard/KqLivingBedControls.tsx"],{encoding:"utf8"});
 source=source.replace("async load(id){", "async load(id){if(id.endsWith('/src/components/placard/KqLivingBedControls.tsx'))return "+JSON.stringify(old)+";");
}
source=source.replace("  optimizeDeps: {include: ['react', 'react-dom', 'react-dom/client', 'lucide-react']},", "  optimizeDeps: {noDiscovery: true,include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'lucide-react', '@vercel/analytics/react']},");
assert(source.includes("const fetchOriginal=window.fetch.bind(window);"));
const refugeWitness=await readFile("scripts/fixtures/kq-bed-refuge-outcomes.json","utf8").then(JSON.parse,error=>{
 if(error.code==="ENOENT")return null;
 throw error;
});
const timelineWitness=await readFile("scripts/fixtures/kq-bed-timeline-outcomes.json","utf8").then(JSON.parse,error=>{
 if(error.code==="ENOENT")return null;
 throw error;
});
const matterWitness=await readFile("scripts/fixtures/kq-bed-matter-outcomes.json","utf8").then(JSON.parse,error=>{
 if(error.code==="ENOENT")return null;
 throw error;
});
source=source.replace("const fetchOriginal=window.fetch.bind(window);", `
    const original=window.__snapshot.state.zones[0];
    const z1={...original,optionCodes:["SIM-SUBSTRATE-01"],x:1,y:1,width:1,height:1};
    const z2={...z1,id:"east",name:"Bac est",x:4};
    window.__snapshot.state={...window.__snapshot.state,zones:[z1,z2]};
    const watered=sessionStorage.getItem("test-water-snapshot")==="yes";
    window.__snapshot.serverNow=watered?"2026-12-13T17:10:00.000Z":"2026-12-13T17:00:00.000Z";
    window.__mediumReads=0;window.__mediumWrites=0;
    const c={points:3,capacity:4,status:"steady"};
    const individual=(id,layer,health)=>({id,layer,health,age:9,stage:"adult"});
    const bed=(id)=>({area:1,volumeMl:250000,revision:7,cycles:1,covered:true,worms:true,springtails:true,residueUnits:2,careDue:false,feedReadyAt:null,reserve:3,
      mulch:{code:"leaves",active:true,since:"2026-01-01",until:"2026-01-20"},
      colonies:{worms:c,springtails:c,woodlice:c,decomposers:{fungi:"active"},habitat:{active:true,water:id===1?(watered?76:52):71,airIndex:73,pressure:"none",samples:3,
       pockets:{water:id===1?(watered?[74,77,77]:[46,53,57]):[61,73,79],worms:[1,1,1],springtails:[2,1,0],woodlice:[3,0,0]},galleries:{top:8,mid:17,deep:10},mycelium:[24,12,4],
       wormLife:{epigeic:{animals:[individual(id,0,81)]},endogeic:{animals:[individual(id+1,1,69)]},anecic:{animals:[individual(id+2,2,91)]}},
       arthropodLife:{springtails:{animals:[{...individual(id+3,0,70),activity:"refuge"}]},woodlice:{animals:[{...individual(id+4,0,61),activity:"fragment"}]}}}}});
    const lifeCase=query.get("faunaCase");
    const displayBed=(id)=>{
      const state=bed(id);
      if(!lifeCase||id!==1)return state;
      const habitat=state.colonies.habitat;
      habitat.active=false;habitat.restSamples=3;
      habitat.wormLife={};habitat.arthropodLife={};
      state.colonies.observation=lifeCase==="extinction"
        ? {epigeic:"extinct",endogeic:"extinct",anecic:"extinct",springtails:"extinct",woodlice:"extinct"}
        : {epigeic:"absent",endogeic:"introduced",anecic:"absent",springtails:"absent",woodlice:"unknown"};
      state.colonies.wormGuilds=lifeCase==="extinction"
        ? {epigeic:true,endogeic:true,anecic:true}
        : {epigeic:false,endogeic:true,anecic:false};
      state.colonies.canRelocate=false;
      state.mulchNutrients={returned:{n:1,p:0,k:3},layer:{decomposedPercent:34,reactive:true,released:{n:1,p:0,k:3},remaining:{n:5,p:3,k:4}}};
      return state;
    };
    const medium={cashCents:10000,zones:[z1,z2].map(z=>({id:z.id,area:1,running:false})),inventory:{},rules:{ingredients:{}},livingSoil:{mulchWorkMinutes:120,mulchOptions:{
       residues:{priceCents:null,collectMinutes:null,days:12,slow:15,matter:1,food:1},
       leaves:{priceCents:500,collectMinutes:105,days:10,slow:12,matter:1,food:1},
       straw:{priceCents:450,collectMinutes:90,days:16,slow:18,matter:1,food:1},
       chips:{priceCents:650,collectMinutes:150,days:30,slow:10,matter:1,food:1},
       jute:{priceCents:950,collectMinutes:null,days:24,slow:16,matter:0,food:0}
     },requiredZoneIds:[z1.id,z2.id],beds:{[z1.id]:displayBed(1),[z2.id]:displayBed(21)},mlPerM2:250000,compostFree:0}};
    const dense=medium.livingSoil.beds.east.colonies.habitat;
    dense.mycelium=[0,0,24];
    dense.pockets={water:[61,73,79],worms:[6,6,6],springtails:[0,0,1],woodlice:[0,0,1]};
    for(const [layer,guild] of ["epigeic","endogeic","anecic"].entries()){
      dense.wormLife[guild].animals=Array.from({length:6},(_,i)=>individual(18+i,layer,i===5?91:80));
    }
    for(const kind of ["springtails","woodlice"]){
      Object.assign(dense.arthropodLife[kind].animals[0],{layer:2,activity:"refuge"});
    }
    const witness=${JSON.stringify(refugeWitness)};
    if(witness&&(lifeCase==="refuges"||lifeCase==="refuges-arroses")) {
      // Fixed snapshots obtained from SQL fixtures, not a second engine in the browser.
      const other=lifeCase==="refuges-arroses"?witness.afterWater:witness.topWet;
      for(const [fixture,zoneId] of [[witness.bottomWet,z1.id],[other,z2.id]]) {
        const state=medium.livingSoil.beds[zoneId];
        state.colonies.habitat=fixture;
        state.colonies.observation=undefined;
      }
    }
    const matterWitness=${JSON.stringify(matterWitness)};
    if(matterWitness&&lifeCase==="matiere") {
      const stage=query.get("etat")||"avant";
      for(const [fixture,zoneId] of [[matterWitness[stage]??matterWitness.avant,z1.id],[matterWitness.ancien,z2.id]]) {
        if(fixture)medium.livingSoil.beds[zoneId]={...medium.livingSoil.beds[zoneId],...fixture};
      }
    }
    const timelineWitness=${JSON.stringify(timelineWitness)};
    if(timelineWitness&&lifeCase==="journal") {
      for(const [fixture,zoneId] of [[query.get("vue")==="apres"?timelineWitness.afterWater:timelineWitness.followed,z1.id],[timelineWitness.other,z2.id]]) {
        if(fixture)medium.livingSoil.beds[zoneId]={...medium.livingSoil.beds[zoneId],...fixture};
      }
    }
    const fetchOriginal=window.fetch.bind(window);`);
source=source.replace("if(!String(url).startsWith('/api/'))","if(String(url).includes('/warehouse/medium')){if(init.method==='POST')window.__mediumWrites++;else window.__mediumReads++;return Response.json(medium,{headers:{'X-Kq-Medium-Account':'warehouse-observation-test'}});}if(!String(url).startsWith('/api/'))");
source=source.replace("embedded={!query.has('modal')}",'workspaceNavigation renderZoneCulture={()=>null} embedded={!query.has("modal")}');
const temp=resolve(process.env.KQ_BASELINE==="1"?"scripts/.kq-bed-warehouse-baseline.mjs":"scripts/.kq-bed-warehouse-fixture.mjs");
await writeFile(temp,source+"\nexport {server,origin,puppeteer,Launcher};\n");
const {server,origin,puppeteer}=await import(temp);
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-gpu"]});
try{
 for(const [width,height] of [[390,844],[844,390],[667,375],[320,640]]){
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  console.log("Début",width,height);
  await page.setViewport({width,height,hasTouch:true,isMobile:true});
  if(width===320)await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
  // Observe the actual selection ring. The player still touches the canvas;
  // no component state is modified by this probe.
  await page.evaluateOnNewDocument(()=>{
   const arc=CanvasRenderingContext2D.prototype.arc;
   CanvasRenderingContext2D.prototype.arc=function(x,y,...args){
    if(this.canvas.matches("dialog[data-bed-ecosystem] canvas")&&this.strokeStyle==="#f4d284"){
     const r=this.canvas.getBoundingClientRect(),m=this.getTransform();
     window.lastRing={y,clientX:r.left+(m.a*x+m.e)*r.width/this.canvas.width,clientY:r.top+(m.d*y+m.f)*r.height/this.canvas.height};
    }
    return arc.call(this,x,y,...args);
   };
  });
  await page.goto(origin+"/?compact",{waitUntil:"domcontentloaded"});
  const tap=async(sel)=>{const entry=await page.waitForSelector(sel,{visible:true,timeout:14000});await entry.tap();};
  for(const [id,fixtureId] of [["starter",1],["east",21]]){
   console.log("Zone",id);
   const menu='dialog[data-warehouse-unified-zone="'+id+'"][open]';
   const list=await page.waitForSelector("[data-plan-access-list]",{visible:true,timeout:20000});
   if(!await list.evaluate(e=>e.open))await tap("[data-plan-access-list] > summary");
   await tap('[data-grow-pick="'+id+'"]');
   await tap(menu+' [data-zone-section=soil]');
   const entry=menu+' [data-living-bed="'+id+'"] [data-bed-aquarium-entry]';
   await page.waitForSelector(entry,{visible:true,timeout:10000});
   assert(await page.$(entry+' [data-bed-ecosystem-open]'),"La coupe du véritable panneau de zone doit ouvrir la vue immersive");
   assert.equal(await page.$(entry+" summary"),null);
   await tap(entry+" [data-bed-ecosystem-open]");console.log("Coupe ouverte",id);
   const dlg="dialog[data-bed-ecosystem][open]";
   await page.waitForSelector(dlg+" canvas[role=img]",{visible:true});
   const sample=()=>page.$eval(dlg+" canvas[role=img]",c=>c.toDataURL());
   const motion=()=>new Promise(r=>setTimeout(r,350));
   const btn=()=>page.$eval(dlg+' footer button',x=>x.textContent);
   if(width===320){assert.equal(await btn(),"Animer");const a=await sample();await motion();assert.equal(await sample(),a);await tap(dlg+" footer button");}
   const a=await sample();await motion();assert.notEqual(await sample(),a);
   await tap(dlg+" footer button");await motion();
   const b=await sample();await motion();assert.equal(await sample(),b);
   if(id==="east"){
    const selectRing=async value=>{
     await page.evaluate(()=>{window.lastRing=null;});
     await page.select(dlg+" select",value);
     await page.waitForFunction(()=>window.lastRing!==null,{timeout:5000});
     const ring=await page.evaluate(()=>window.lastRing);
     assert(ring.y>=125+2*395/3&&ring.y<520,value+" must be deep");
     return ring;
    };
    for(const key of ["springtails:24","woodlice:25"]){
     const ring=await selectRing(key);
     await tap(dlg+' button[aria-label="Fermer l’observation"]');
     await page.waitForSelector(dlg+" article",{hidden:true});
     await page.touchscreen.tap(ring.clientX,ring.clientY);
     await page.waitForSelector(dlg+' [data-kq-individual="'+key+'"] [data-kq-habitat-layer="2"]',{timeout:3000});
     assert.match(await page.$eval(dlg+" [data-kq-habitat-live]",el=>el.textContent),/À l’abri/);
    }
    await selectRing("fungi");
    await page.waitForFunction(()=>document.querySelector("dialog[data-bed-ecosystem] [data-kq-habitat-live]")?.textContent.includes("profonde"),{timeout:3000});
    await selectRing("anecic:23");
    await tap(dlg+" aside button");
    await page.waitForFunction(()=>document.querySelector("dialog[data-bed-ecosystem] aside button")?.textContent==="Arrêter le suivi");
    await motion();
    assert(await page.$eval(dlg+" article",a=>a.parentElement.clientHeight>=96&&!a.textContent.includes("Hors de vue")));
    assert(await page.evaluate(()=>document.elementFromPoint(window.lastRing.clientX,window.lastRing.clientY)?.matches("canvas[role=img]")),"Suivi : la fiche ne doit pas recouvrir l’animal");
    await page.screenshot({path:resolve(out,"suivi-"+width+"x"+height+".png")});
    await tap(dlg+" aside button");
   }
   await page.select(dlg+" select","anecic:"+(fixtureId+2));
   await page.waitForSelector(dlg+' [data-kq-individual="anecic:'+(fixtureId+2)+'"]');
   const groups=await page.$$eval(dlg+" select optgroup",els=>els.map(group=>group.label));
   assert.equal(groups.length,5,"Les trois familles de vers et les deux groupes d’arthropodes ont leur propre groupe");
   assert.match(await page.$eval(dlg+' [data-kq-habitat-live]',e=>e.textContent),/Mouvement illustré/);

   assert.equal(await page.$eval(dlg+' [data-kq-individual-health]',e=>e.textContent),"91/100");
   await tap(dlg+' button[aria-label="Zoom avant"]');
   assert(await page.$eval(dlg,e=>e.getBoundingClientRect().width>=innerWidth-1));
   assert(await page.$eval(dlg+' footer',e=>{const notes=e.parentElement.querySelector('aside');return !notes||notes.getBoundingClientRect().bottom<=e.getBoundingClientRect().top;}));
   if(id==="starter")await page.screenshot({path:resolve(out,width+"x"+height+".png")});
   await page.$eval(dlg+" footer",e=>[...e.querySelectorAll("button")].find(b=>b.textContent==="Indices").click());
   await page.waitForSelector(dlg+" [data-bed-observed-galleries]",{visible:true});
   const gallery=await page.$eval(dlg+" [data-bed-observed-galleries]",e=>e.textContent);
   assert(gallery.includes("8 · 17 · 10"));
   assert((await page.$eval(dlg+' aside[aria-label="Indices du sol"]',e=>e.textContent)).includes(id==="starter"?"Eau moyenne : 52":"Eau moyenne : 71"));
   await tap(dlg+' header button:last-child');
   await page.waitForSelector(menu+' [data-living-bed="'+id+'"]',{visible:true});console.log("Coupe refermée",id);
   assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
   const button=await page.waitForSelector(menu+' button[aria-label="Fermer"]',{visible:true,timeout:10000});await button.tap();
  }
  if(process.argv.includes("--fauna-visual")) {
   assert.deepEqual(errors,[]);
   console.log(`${width}×${height}: deux bacs, groupes d’habitants, fiche tactile et aucune écriture`);
   await page.close();
   continue;
  }
  if(width===390){
   await page.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith("kq-bed-receipts-v2-")));
   await page.evaluate(()=>sessionStorage.setItem("test-water-snapshot","yes"));
   await page.reload({waitUntil:"domcontentloaded"});
   await tap("[data-plan-access-list] > summary");
   await tap('[data-grow-pick="starter"]');
   await tap('dialog[data-warehouse-unified-zone="starter"][open] [data-zone-section=soil]');
   await tap('[data-living-bed="starter"] [data-bed-ecosystem-open]');
   const dlg="dialog[data-bed-ecosystem][open]";
   await page.$eval(dlg+" footer",e=>[...e.querySelectorAll("button")].find(b=>b.textContent==="Indices").click());
   await page.waitForSelector(dlg+" [data-bed-observed-galleries]",{visible:true});
   assert((await page.$eval(dlg+" aside",e=>e.textContent)).includes("Eau moyenne : 76"));
   assert((await page.$eval(dlg+" [data-bed-observed-galleries]",e=>e.textContent)).includes("8 · 17 · 10"));
   await page.$eval(dlg+" footer",e=>[...e.querySelectorAll("button")].find(b=>b.textContent==="Relevés").click());
   await page.waitForFunction(()=>document.querySelector('section[aria-label="Rejouer les relevés"]')?.textContent.includes("Relevé 1/2"));
   assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
   console.log("Après rechargement du témoin : eau 52 → 76, galeries 8/17/10 inchangées, deux relevés, aucune écriture.");
  }
  if([667,844].includes(width)){
   for(const [lifeCase,expected] of [["extinction","Colonies éteintes"],["introduced","Premier relevé en attente"]]){
    await page.goto(origin+"/?compact&faunaCase="+lifeCase,{waitUntil:"domcontentloaded"});
    await tap("[data-plan-access-list] > summary");
    await tap('[data-grow-pick="starter"]');
    const m='dialog[data-warehouse-unified-zone="starter"][open]';
    await tap(m+" [data-zone-section=soil]");
    const tile=m+' [data-bed-panel="life"]';
    await page.waitForSelector(tile,{visible:true});
    assert.match(await page.$eval(tile,e=>e.textContent),new RegExp(expected));
    assert.equal(await page.$(m+" [data-bed-relocate]"),null);
    await tap(m+' [data-bed-panel="mulch"]');
    const activity=await page.waitForSelector(m+" [data-mulch-activity]",{visible:true});
    assert.match(await activity.evaluate(e=>e.textContent),/continuer au repos/);
    await page.screenshot({path:resolve(out,width+"x"+height+"-"+lifeCase+".png")});
    await tap(m+' [data-bed-panel="mulch"]');
    await tap(m+" [data-bed-ecosystem-open]");
    const coupe="dialog[data-bed-ecosystem][open]";
    await page.waitForSelector(coupe+" select",{visible:true});
    const options=await page.$$eval(coupe+" select option:enabled",nodes=>nodes.map(n=>n.value));
    assert(!options.some(value=>/^(?:epigeic|endogeic|anecic|worms|springtails|woodlice)(?::|$)/.test(value)),"Ni individu ni silhouette fondée sur un indice sans relevé");
    await tap(coupe+" header button:last-child");
    assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
    console.log(`${width}×${height}: ${lifeCase}, pas de retrait affiché, paillage actif au repos`);
   }
  }
  if(refugeWitness&&[667,844].includes(width)){
   await page.goto(origin+"/?compact&faunaCase=refuges",{waitUntil:"domcontentloaded"});
   const paired=[];
   for(const [id,read] of [["starter",refugeWitness.bottomWet],["east",refugeWitness.topWet]]){
    const select="[data-plan-access-list] > summary";
    const list=await page.waitForSelector("[data-plan-access-list]",{visible:true,timeout:14000});
    if(!await list.evaluate(e=>e.open))await tap(select);
    await tap('[data-grow-pick="'+id+'"]');
    const m='dialog[data-warehouse-unified-zone="'+id+'"][open]';
    await tap(m+" [data-zone-section=soil]");
    await tap(m+" [data-bed-ecosystem-open]");
    const coupe="dialog[data-bed-ecosystem][open]";
    await page.waitForSelector(coupe+" footer",{visible:true});
    const indices=await page.evaluateHandle(query=>[...document.querySelectorAll(query+" footer button")].find(el=>el.textContent==="Indices"),coupe);
    await indices.asElement().tap();
    const profile=await page.$eval(coupe+" [data-bed-water-profile]",e=>e.textContent);
    ["Surface","Milieu","Fond"].forEach((label,i)=>assert.match(profile,new RegExp(label+" "+read.pockets.water[i])));
    paired.push(await page.$eval(coupe+' aside[aria-label="Indices du sol"] p:nth-of-type(2)',el=>el.textContent.split(" · ")[0]));
    await page.screenshot({path:resolve(out,`refuges-${width}x${height}-${id}.png`)});
    await tap(coupe+" header button:last-child");
    await tap(m+' button[aria-label="Fermer"]');
   }
   assert.equal(paired[0],paired[1],"Le contraste vertical ne doit pas nécessiter une moyenne différente");
   assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
   console.log(`${width}×${height}: deux profils moteur réellement distincts à moyenne identique`);
  }
  if(matterWitness&&[320,844].includes(width)){
   for(const stage of ["avant","disponible","absorbe"]){
    await page.goto(origin+"/?compact&faunaCase=matiere&etat="+stage,{waitUntil:"domcontentloaded"});
    await tap("[data-plan-access-list] > summary");
    await tap('[data-grow-pick="starter"]');
    const m='dialog[data-warehouse-unified-zone="starter"][open]';
    await tap(m+" [data-zone-section=soil]");
    await tap(m+' [data-bed-panel="mulch"]');
    await tap(m+' [data-mulch-nutrients] summary');
    const ledger=m+' [data-bed-nitrogen-ledger]';
    await page.waitForSelector(ledger,{visible:true});
    const {released,available,absorbed,lastSaved}=matterWitness[stage].nitrogen;
    for(const [label,value] of Object.entries({released,available,absorbed})){
     assert.equal(await page.$eval(ledger+' [data-nitrogen-'+label+']',e=>e.textContent),value+" pts");
    }
    assert.equal(!!await page.$(ledger+" [data-nitrogen-result]"),lastSaved);
    await page.$eval(ledger,e=>e.scrollIntoView({block:"start"}));
    await page.screenshot({path:resolve(out,`matiere-${width}x${height}-${stage}.png`)});
    assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
   }
   console.log(`${width}×${height}: matière du bac, libération, absorption et réserve`);
  }
  assert.deepEqual(errors,[]);
  console.log(`${width}×${height}: deux bacs, coupe tactile, animations, fiche, retour zone et aucune écriture`);
  await page.close();
 }
}finally{await browser.close();await server.close();await rm(temp,{force:true});}
