import {execFileSync} from "node:child_process";
import {readFile,mkdir,writeFile,rm} from "node:fs/promises";
import assert from "node:assert/strict";
import {resolve} from "node:path";
const out=resolve("output/kq-warehouse-immersion");
const mineralWitness=process.env.KQ_MINERAL_ACTIVATION_WITNESS
 ? JSON.parse(await readFile(process.env.KQ_MINERAL_ACTIVATION_WITNESS,"utf8")).active : null;

const companionPlacementOnly=process.argv.includes("--companion-placement");
const soilNoteOnly=process.argv.includes("--soil-note");
if(companionPlacementOnly&&!process.argv.includes("--placements"))process.argv.push("--placements");
await mkdir(out,{recursive:true});
let source=(await readFile("scripts/audit-placard-warehouse-v4.mjs","utf8")).split("if(process.argv.includes('--preview'))")[0];
source=source.replace("'output/warehouse-v4'","'output/kq-warehouse-immersion'").replace("?? 3248","?? "+(process.env.KQ_BASELINE==="1"?3397:process.argv.includes("--photo-all")?3405:(process.argv.includes("--companions")||process.argv.includes("--water-passage")||process.argv.includes("--placements"))?3398:3396)).replace("export default function Link","export const useLinkStatus=()=>({pending:false}); export default function Link");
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
    window.__mediumReads=0;window.__habitatReads=0;window.__mediumWrites=0;window.__bedOrders=[];
    const c={points:3,capacity:4,status:"steady"};
    const individual=(id,layer,health)=>({id,layer,health,age:9,stage:"adult"});
    const bed=(id)=>({area:1,volumeMl:250000,revision:7,cycles:1,covered:true,worms:true,springtails:true,residueUnits:2,careDue:false,feedReadyAt:null,reserve:3,
      mulch:{code:"leaves",active:true,since:"2026-01-01",until:"2026-01-20"},
      colonies:{worms:c,springtails:c,woodlice:c,decomposers:{fungi:"active"},habitat:{active:true,water:id===1?(watered?76:52):71,airIndex:73,pressure:"none",samples:3,
       pockets:{water:id===1?(watered?[74,77,77]:[46,53,57]):[61,73,79],worms:[1,1,1],springtails:[2,1,0],woodlice:[3,0,0]},galleries:{top:8,mid:17,deep:10},mycelium:[24,12,4],
       wormLife:{epigeic:{animals:[individual(id,0,81)]},endogeic:{animals:[individual(id+1,1,69)]},anecic:{animals:[individual(id+2,2,91)]}},
       arthropodLife:{springtails:{animals:[{...individual(id+3,0,70),activity:"refuge"}]},woodlice:{animals:[{...individual(id+4,0,61),activity:"fragment"}]}}}}});
    const lifeCase=query.get("faunaCase");
    const wormRoute=query.has("wormRoute");
    const mineralFixture=query.has("mineralStock");

    const displayBed=(id)=>{
      const state=bed(id);

      if(wormRoute&&id===1){
        const h=state.colonies.habitat;
        h.wormLife={epigeic:{animals:[individual(1,0,81)]}};
        h.pockets.water=[62,62,62];
        h.gallerySegments=[
          {id:"0-0",x1:.25,y1:.10,x2:.32,y2:.10,open:1,progress:1,guild:"epigeic",actorId:1,inherited:false},
          {id:"0-1",x1:.32,y1:.10,x2:.38,y2:.16,open:1,progress:1,guild:"epigeic",actorId:1,inherited:false}
        ];
      }

      if(mineralFixture&&id===1){
        const z={n:0,p:0,k:0,mg:0};
        state.resources=${JSON.stringify(mineralWitness)}||{version:1,legacy:false,projected:true,opening:{n:6,p:2,k:3,mg:2},
          available:{n:4,p:0,k:3,mg:2},companionUptake:{n:2,p:2,k:0,mg:0},
          slow:z,inputs:z,plant:z,exports:z,observed:{p:0,k:0},nextStep:0,mycoTakenP:0,savedN:0,surfaceTakenN:0,compostSteps:0};
      }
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
    if(query.has("companions")){
      const h=medium.livingSoil.beds[z1.id].colonies.habitat;
      h.gallerySegments=[{id:"0-0",x1:.25,y1:.1,x2:.32,y2:.15,open:.68,progress:1,guild:"epigeic",actorId:1,inherited:false}];
      medium.livingSoil.companionOptions={potCents:300,prices:{basil:500,alyssum:600,thyme:700,marigold:800}};
      const b=medium.livingSoil.beds[z1.id];
      b.companions=[{id:"00000000-0000-4000-8000-000000000022",species:"alyssum",position:2,container:"pot",stage:"flowering",water:38,roots:38,cover:52,biomass:60,flowers:60}];
      b.companions.push({id:"00000000-0000-4000-8000-000000000033",species:"basil",position:1,container:"bed",stage:"growing",water:37,roots:46,cover:52,biomass:54,flowers:0,rootLayer:1});
      if(query.has("companionFlow")){
        const basil=b.companions[1],thyme={...basil,id:"00000000-0000-4000-8000-000000000044",species:"thyme",position:3};
        b.companions.push(thyme);
        b.companionMineralReading={at:"2026-12-13T16:55:00.000Z",plants:[
          {id:basil.id,taken:{n:2,p:0,k:0,mg:0}},{id:thyme.id,taken:{n:0,p:0,k:1,mg:0}},
          {id:b.companions[0].id,taken:{n:0,p:1,k:0,mg:0}},
        ].map(x=>query.has("emptyCompanionFlow")?{...x,taken:{n:0,p:0,k:0,mg:0}}:x)};
      }
      b.companionLitter={fresh:12,fragments:4,processed:18,nitrogenCredited:1};
      if(query.has("photoAll")){
        Object.assign(b.companions[1],{stage:"flowering",flowers:55,biomass:72});
        b.companions.push({id:"00000000-0000-4000-8000-000000000044",species:"thyme",position:0,container:"bed",stage:"flowering",water:57,roots:48,cover:58,biomass:71,flowers:51,rootLayer:0});
        b.companions.push({id:"00000000-0000-4000-8000-000000000055",species:"marigold",position:3,container:"bed",stage:"flowering",water:56,roots:50,cover:60,biomass:72,flowers:61,rootLayer:1});
      }
      if(query.has("placements")){
        medium.livingSoil.wormPriceCents=750;
        medium.livingSoil.springtailPriceCents=450;
        b.colonies.wormGuilds={epigeic:true,endogeic:false,anecic:true};
        b.colonies.observation={epigeic:"tracked",endogeic:"absent",anecic:"tracked",springtails:"tracked",woodlice:"tracked"};
        h.wormLife.endogeic.animals=[];
      }
      if(query.has("waterPassage")||query.has("waterLegacy"))b.timeline={events:[{kind:"water",detail:"crop",at:new Date().toISOString(),water:50,count:2,
       ...(query.has("waterLegacy")?{}:{waterLayers:{before:[30,50,70],after:[40,50,60]}})}]};
      if(query.has("basilReceipt"))b.timeline={events:[{kind:"basil-arrival-blocked",at:"2026-12-15T12:00:00Z"}]};

      if(query.get("observation")==="earlier"){
       h.gallerySegments[0].progress=.33;h.gallerySegments[0].open=.33;
       Object.assign(b.companions[0],{stage:"growing",water:57,roots:20,cover:27,biomass:32,flowers:0});
       b.companionLitter={fresh:0,processed:0};
      }

    }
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
source=source.replace("if(!String(url).startsWith('/api/'))",`if(String(url).includes('/warehouse/medium')){if(init.method==='POST'){window.__mediumWrites++;if(query.has('placements')){
 const cmd=JSON.parse(init.body);window.__bedOrders.push(cmd);const b=medium.livingSoil.beds[cmd.zoneId];
 if(cmd.action==='bed-companion-plant'){b.companions.push({id:cmd.requestKey,species:cmd.species,stage:'seedling',biomass:12,roots:9,cover:10,water:50,flowers:0,container:cmd.container,position:cmd.position,placement:cmd.placement});medium.cashCents-=cmd.expectedPriceCents;}
 if(cmd.action==='bed-worms'){b.faunaPlacements={...b.faunaPlacements,[cmd.guild]:{...cmd.placement,introducedAt:new Date().toISOString()}};
 b.colonies.wormGuilds[cmd.guild]=true;b.colonies.observation[cmd.guild]='introduced';medium.cashCents-=cmd.expectedCents;}
 b.revision++;}}else {window.__mediumReads++;if(String(url).includes('habitat=1'))window.__habitatReads++;}return Response.json(medium,{headers:{'X-Kq-Medium-Account':'warehouse-observation-test'}});}if(!String(url).startsWith('/api/'))`);
source=source.replace("embedded={!query.has('modal')}",'workspaceNavigation renderZoneCulture={()=>null} embedded={!query.has("modal")}');
const temp=resolve(process.env.KQ_BASELINE==="1"?"scripts/.kq-bed-warehouse-baseline.mjs":process.argv.includes("--photo-all")?"scripts/.kq-bed-photo-all-fixture.mjs":process.argv.includes("--companions")?"scripts/.kq-bed-companions-fixture.mjs":"scripts/.kq-bed-warehouse-fixture.mjs");
await writeFile(temp,source+"\nexport {server,origin,puppeteer,Launcher};\n");
const {server,origin,puppeteer}=await import(temp);
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-gpu"]});
try{
 if(soilNoteOnly){
  for(const [width,height,touch] of [[320,568,true],[390,844,true],[844,390,true],[1280,800,false]]){
   const page=await browser.newPage(),errors=[];
   page.on("pageerror",error=>errors.push(error.message));
   await page.setViewport({width,height,hasTouch:touch,isMobile:touch});
   await page.evaluateOnNewDocument(()=>{
    // Capture the renderer's world-to-canvas matrix, then tap real soil.
    const fill=CanvasRenderingContext2D.prototype.fillRect,transform=CanvasRenderingContext2D.prototype.setTransform;
    const painted=new WeakSet();
    CanvasRenderingContext2D.prototype.fillRect=function(...args){
     if(this.canvas.matches('dialog[data-bed-ecosystem] canvas[role="img"]')&&this.fillStyle==="#101b15")painted.add(this);
     return fill.apply(this,args);
    };
    CanvasRenderingContext2D.prototype.setTransform=function(...args){
     if(painted.delete(this))window.__soilMatrix=args;
     return transform.apply(this,args);
    };
   });
   const dialog='dialog[data-bed-ecosystem][open]',canvas=dialog+' canvas[role="img"]';
   const note=dialog+' [aria-label="Indices du sol"]',close=note+' button[aria-label="Fermer le relevé du sol"]';
   const press=async sel=>{
    const button=await page.waitForSelector(sel,{visible:true});
    await (touch?button.tap():button.click());
   };
   await page.goto(origin+"/?compact",{waitUntil:"domcontentloaded"});
   await press("[data-plan-access-list] > summary");
   await press('[data-grow-pick="starter"]');
   await press('dialog[data-warehouse-unified-zone="starter"][open] [data-zone-section=soil]');
   await press('[data-living-bed="starter"] [data-bed-ecosystem-open]');
   await page.waitForFunction(()=>window.__soilMatrix?.length===6);
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForFunction(sel=>{
    const c=document.querySelector(sel),r=c?.getBoundingClientRect();
    if(!r||!window.__soilMatrix)return false;
    const frame=JSON.stringify([window.__soilMatrix,r.x,r.y,r.width,r.height,c.width,c.height]);
    window.__soilStable=window.__soilFrame===frame?(window.__soilStable??0)+1:0;
    window.__soilFrame=frame;
    return window.__soilStable>=4;
   },{},canvas);
   await page.evaluate(()=>{window.__soilEvents=[];for(const type of ["pointerdown","pointerup","click"])document.addEventListener(type,e=>window.__soilEvents.push([type,e.target.tagName,e.target.closest?.("[data-bed-layer]")?.dataset.bedLayer,e.clientY,e.detail]),true);});
   await page.$eval(canvas,c=>c.addEventListener("pointerup",e=>{
    const r=c.getBoundingClientRect(),[a,,,d,x,y]=window.__soilMatrix;
    window.__lastSoilPointer={matrix:window.__soilMatrix,rect:[r.x,r.y,r.width,r.height],input:[e.clientX,e.clientY],world:[((e.clientX-r.left)*c.width/r.width-x)/a,((e.clientY-r.top)*c.height/r.height-y)/d]};
   },{capture:true}));
   const soilPoint=await page.$eval(canvas,c=>{
    const r=c.getBoundingClientRect(),[a,, ,d,e,f]=window.__soilMatrix;
    return [700,650,550,450,350].map(x=>[r.left+(a*x+e)*r.width/c.width,r.top+(d*145+f)*r.height/c.height])
     .find(([x,y])=>document.elementFromPoint(x,y)===c);
   });
   assert.ok(soilPoint,"Surface de terre accessible");
   const openSoil=async()=>{
    await (touch?page.touchscreen.tap(...soilPoint):page.mouse.click(...soilPoint));
    await page.waitForSelector(note,{visible:true});
    assert.match(await page.$eval(note,el=>el.textContent),/Couche : Surface/,JSON.stringify({soilPoint,pointer:await page.evaluate(()=>window.__lastSoilPointer),events:await page.evaluate(()=>window.__soilEvents.slice(-8))}));
   };
   await openSoil();
   assert.equal(await page.$eval(note+' [data-bed-layer="0"]',el=>el.getAttribute("aria-pressed")),"true");
   const geometry=await page.$eval(close,el=>{
    const r=el.getBoundingClientRect();
    return {hit:r.width>=44&&r.height>=44&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el,
      inside:r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth};
   });
   assert.deepEqual(geometry,{hit:true,inside:true});
   const layout=await page.$$eval(dialog+" [data-cutaway-dashboard] button",els=>els.map(e=>{
    const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.top>=0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }));
   assert.ok(layout.length===4&&layout.every(Boolean),"Les quatre cadrans restent visibles et tactiles");
   assert.equal(await page.$eval(note,e=>e.scrollWidth<=e.clientWidth+1),true,"Relevé sans débordement horizontal");
   await page.screenshot({path:resolve(out,`releve-surface-${width}x${height}.png`)});
   const bottom=note+' [data-bed-layer="2"]';
   const layerButtons=await page.$$eval(note+' [data-bed-layer]',els=>els.map(e=>({height:e.getBoundingClientRect().height,measured:e.dataset.measured})));
   assert.equal(layerButtons.length,3);assert.ok(layerButtons.every(e=>e.height>=44));
   await page.$eval(bottom,e=>e.scrollIntoView({block:"nearest"}));
   await press(bottom);
   await page.waitForFunction(sel=>document.querySelector(sel)?.textContent==="Couche : Fond",{},note+" header strong");
   assert.equal(await page.$eval(bottom,e=>e.getAttribute("aria-pressed")),"true");
   assert.equal(await page.$$eval(note+' [data-bed-layer][aria-pressed=true]',els=>els.length),1);
   await page.focus(note+' [data-bed-layer="1"]');await page.keyboard.press("Enter");
   await page.waitForFunction(sel=>document.querySelector(sel)?.textContent==="Couche : Milieu",{},note+" header strong");
   assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
   await page.screenshot({path:resolve(out,`releve-milieu-${width}x${height}.png`)});
   const camera=await page.evaluate(()=>window.__soilMatrix);
   if(width===320){
    const scrolled=await page.$eval(note,el=>{
     const body=el.querySelector("header + div");
     body.scrollTop=body.scrollHeight;
     return body.scrollTop>0;
    });
    assert.ok(scrolled,"Le relevé compact doit pouvoir défiler avant d’être fermé");
   }
   await press(close);
   await page.waitForSelector(note,{hidden:true});
   assert.equal(await page.$eval(canvas,c=>c===document.activeElement),true,"Retour du focus à la coupe");
   assert.deepEqual(await page.evaluate(()=>window.__soilMatrix),camera,"Pas de mouvement de caméra");
   if(await page.$(dialog+" [data-bed-command-carousel]")){
    for(let i=0;i<3&&!await page.$(dialog+' [data-bed-command="indices"]');i++)
     await press(dialog+" [data-bed-command-next]");
    const indices=dialog+' [data-bed-command="indices"] [data-bed-command-action]';
    await press(indices);
    assert.equal(await page.$eval(note+" header strong",el=>el.textContent),"Indices du bac","Aucune ancienne couche conservée");
    await press(close);
    assert.equal(await page.$eval(indices,el=>el===document.activeElement),true,"Retour du focus à Indices");
   }
   await openSoil();
   await page.keyboard.press("Escape");
   await page.waitForSelector(note,{hidden:true});
   assert.ok(await page.$(dialog),"Échap ne ferme pas la coupe");
   assert.equal(await page.$eval(canvas,c=>c===document.activeElement),true);
   assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
   assert.deepEqual(errors,[]);
   console.log(`${width}×${height} : toucher la couche Surface, fermer, rouvrir, Échap ; coupe conservée et zéro écriture.`);
   await page.close();
  }
 }else if(process.argv.includes("--companions")||process.argv.includes("--basil-receipt")||process.argv.includes("--water-passage")||process.argv.includes("--placements")||process.argv.includes("--photo-all")){
  for(const [width,height,legacy] of [[320,640,false],[390,844,false],[844,390,false],...(process.argv.includes("--water-passage")?[[320,640,true]]:[])]){
   const page=await browser.newPage(),errors=[];
   page.on("pageerror",error=>errors.push(error.message));
   await page.setViewport({width,height,hasTouch:true,isMobile:true});
   await page.evaluateOnNewDocument(()=>{
    const paint=CanvasRenderingContext2D.prototype.fillRect,transform=CanvasRenderingContext2D.prototype.setTransform;
    const painted=new WeakSet();
    window.bedFrameTimes=[];window.wetPaint=[];window.plantPaint=new Set();
    CanvasRenderingContext2D.prototype.setTransform=function(...args){
     if(painted.delete(this))window.__placementMatrix=args;
     return transform.apply(this,args);
    };
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(asset,...args){
     if(asset instanceof HTMLImageElement&&asset.src.includes("/bed-companions/"))window.plantPaint.add(new URL(asset.src).pathname.split("/").at(-1));
     return draw.call(this,asset,...args);
    };
    CanvasRenderingContext2D.prototype.fillRect=function(...args){
     if(this.canvas.matches('dialog[data-bed-ecosystem] canvas')&&this.fillStyle==="#101b15"){
      painted.add(this);if(window.bedFrameTimes.length<240)window.bedFrameTimes.push(performance.now());
     }
     if(this.canvas.matches('dialog[data-bed-ecosystem] canvas')&&this.fillStyle==="#8ac4c3")
      window.wetPaint.push(args[1]);
     return paint.apply(this,args);
    };
   });
   const tap=async(sel)=>{await (await page.waitForSelector(sel,{visible:true,timeout:14000})).tap();};
   const selector='dialog[data-bed-ecosystem][open]';
   const basilReceipt=process.argv.includes("--basil-receipt");
   const waterPassage=process.argv.includes("--water-passage");
   const placements=process.argv.includes("--placements");
   const photoAll=process.argv.includes("--photo-all");
   await page.goto(origin+"/?compact&companions"+(basilReceipt?"&basilReceipt":waterPassage?(legacy?"&waterLegacy":"&waterPassage"):placements?"&placements":photoAll?"&photoAll":""),{waitUntil:"domcontentloaded",timeout:placements?120000:30000});
   await tap("[data-plan-access-list] > summary");
   await tap('[data-grow-pick="starter"]');
   await tap('dialog[data-warehouse-unified-zone="starter"][open] [data-zone-section=soil]');
   const before=await page.evaluate(()=>window.__habitatReads);
   await page.evaluate(()=>{window.bedOpenStarted=performance.now();});
   await tap('[data-living-bed="starter"] [data-bed-ecosystem-open]');
   await page.waitForFunction(count=>window.__habitatReads>count,{},before);
   // Placement tests use the opened cutaway. A foreground read may be coalesced with the opening read.
   if(!placements){
    const foreground=await page.evaluate(()=>{const n=window.__habitatReads;document.dispatchEvent(new Event("visibilitychange"));return n;});
    await page.waitForFunction(count=>window.__habitatReads>count,{},foreground);
   }
   await page.waitForSelector(placements?selector:selector+" select",{visible:true});
   if(photoAll){
    const assets=["alyssum","basil","marigold","thyme"].map(name=>name+"-flowering.webp");
    await page.waitForFunction(files=>files.every(f=>window.plantPaint.has(f)),{},assets);
    await page.screenshot({path:resolve(out,`compagnes-photo-${width}x${height}.png`)});
    assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
    assert.deepEqual(errors,[]);
    console.log(`${width}×${height} : quatre plantes photo réellement dessinées, sans chargement bloquant ni écriture.`);
    await page.close();
    continue;
   }
   if(placements){
    const footer=async(text)=>{
     if(text==="Indices"&&await page.$(selector+" [data-bed-command-carousel]")){
      for(let i=0;i<3&&!await page.$(selector+' [data-bed-command="indices"]');i++)await tap(selector+" [data-bed-command-next]");
     }
     const buttons=await page.$$(selector+" footer button");
     const idx=await page.$$eval(selector+" footer button",(els,text)=>els.findIndex(e=>e.textContent===text),text);
     assert(idx>=0);await buttons[idx].tap();
    };
    const field=selector+" [data-cutaway-action-panel]";
    const pickWorld=async(x,y)=>{
     // The Soil jump may refit/zoom the view. Read the actual world transform
     // rather than assuming the initial camera, which targeted a different cell.
     await page.waitForFunction(sel=>{
      const c=document.querySelector(sel),r=c?.getBoundingClientRect();
      if(!r||!window.__placementMatrix)return false;
      const frame=JSON.stringify([window.__placementMatrix,r.x,r.y,r.width,r.height,c.width,c.height]);
      window.__placementStable=window.__placementFrame===frame?(window.__placementStable??0)+1:0;
      window.__placementFrame=frame;return window.__placementStable>=4;
     },{},selector+" canvas");
     const xy=await page.$eval(selector+" canvas",(c,p)=>{
      const r=c.getBoundingClientRect(),[a,,,d,e,f]=window.__placementMatrix;
      const xy=[r.left+(a*p.x+e)*r.width/c.width,r.top+(d*p.y+f)*r.height/c.height];
      const hit=document.elementFromPoint(...xy);
      if(hit!==c)throw new Error("Point de placement masqué par "+hit?.outerHTML.slice(0,200));
      return xy;
     },{x,y});
     await page.touchscreen.tap(...xy);
    };
    await tap(selector+' [data-cutaway-dashboard] [data-bed-panel=life]');
    const companions=await page.waitForFunction(sel=>Array.from(document.querySelectorAll(sel+' button')).find(e=>e.textContent.trim()==='Plantes compagnes'),{},field);
    await companions.asElement().tap();
    await page.waitForSelector(field+" [data-companion-sowing]");
    if(await page.$(field+" [data-companion-sowing]:not([open])"))await tap(field+" [data-companion-sowing]>summary");
    await tap(field+" [data-bed-pick-plant-site]");
    await page.waitForSelector(selector+" [data-cutaway-placement]",{visible:true});
    await pickWorld(452,126);
    await page.waitForSelector(field+" [data-bed-chosen-site]",{visible:true});
    assert.ok(await page.$(field+" [data-companion-sowing][open]"),"Le toucher de placement doit laisser le semis ouvert");
    await tap(field+" [data-bed-companion-plant]");
    assert.equal(await page.evaluate(()=>window.__bedOrders.length),0);
    const confirmation=field+' [aria-label="Confirmation du bac"]';
    await tap(confirmation+" button:last-child");
    assert.equal(await page.evaluate(()=>window.__bedOrders.length),0);
    await tap(field+" [data-bed-companion-plant]");
    await tap(confirmation+" button:first-child");
    await page.waitForFunction(()=>window.__bedOrders.length===1);
    const plant=await page.evaluate(()=>window.__bedOrders[0]);
    assert.equal(plant.action,"bed-companion-plant");assert(Math.abs(plant.placement.x-452)<=4);
    assert.equal(plant.placement.layer,0);
    await page.waitForFunction(sel=>[...document.querySelectorAll(sel+" [data-bed-companion]")].some(e=>e.textContent.includes("45 % depuis la gauche")),{},field);
    await page.screenshot({path:resolve(out,`plantation-directe-${width}x${height}.png`)});
    await tap(field+' [data-menu-back]');
    if(companionPlacementOnly){
     assert.equal(await page.$eval(selector,d=>d.open),true);
     assert.equal(await page.evaluate(()=>window.__bedOrders.length),1);
     assert.deepEqual(errors,[]);
     console.log(`${width}×${height} : emplacement tactile conservé, annulation sans envoi et un seul semis confirmé.`);
     await page.close();
     continue;
    }
    await tap(selector+' [data-cutaway-dashboard] [data-bed-panel=life]');
    await tap(field+' [data-fauna-family="worms"][aria-expanded="false"]');
    await tap(field+' [data-worm-guild="endogeic"] [data-bed-worms]');
    await page.waitForSelector(selector+" [data-cutaway-placement]",{visible:true});
    await pickWorld(606,289);
    await page.waitForSelector(confirmation,{visible:true});
    assert.equal(await page.evaluate(()=>window.__bedOrders.length),1);
    await tap(confirmation+" button:first-child");
    await page.waitForFunction(()=>window.__bedOrders.length===2);
    const worm=await page.evaluate(()=>window.__bedOrders[1]);
    assert.equal(worm.action,"bed-worms");assert.equal(worm.guild,"endogeic");
    assert(Math.abs(worm.placement.x-606)<=4);assert.equal(worm.placement.layer,1);assert(Math.abs(worm.placement.y-415)<=8);
    // Current UI confirms the exact family and distinguishes introduction
    // from its first measured population. Check the persisted family state too.
    await page.waitForFunction(sel=>document.querySelector(sel)?.textContent.includes("Endogés : ajout confirmé"),{},field);
    await page.waitForFunction(sel=>document.querySelector(sel+' [data-worm-guild="endogeic"]')?.textContent.includes("Colonie installée · premier relevé en attente"),{},field);
    assert.equal(await page.$(field+' [data-worm-guild="endogeic"] [data-bed-worms]'),null);
    await tap(field+' [data-menu-back]');
    await page.waitForSelector(field,{hidden:true});
    await footer("Indices");
    await tap(selector+" [data-bed-soil-details] summary");
    assert.match(await page.$eval(selector+" [data-bed-release-sites]",e=>e.textContent),/Endogés.*Milieu.*61 %/i);
    assert.equal(await page.$eval(selector,d=>d.open),true);
    await page.screenshot({path:resolve(out,`depot-direct-${width}x${height}.png`)});
    const exit=await page.waitForFunction(sel=>Array.from(document.querySelectorAll(sel+' header [data-bed-playback-actions] button')).find(e=>e.textContent.trim()==="Fermer ×"),{},selector);
    await exit.asElement().tap();
    await page.waitForSelector(selector,{hidden:true});
    const reopen='[data-living-bed="starter"] [data-bed-ecosystem-open]';
    await page.waitForFunction(sel=>{
      const e=document.querySelector(sel),r=e?.getBoundingClientRect();
      return !!e&&!e.disabled&&r.width>0&&r.height>0&&document.activeElement===e;
    },{},reopen);
    await tap(reopen);
    const overlayAlreadyOpen=await page.$$eval(selector+" footer button",buttons=>buttons.find(b=>b.textContent==="Indices")?.getAttribute("aria-pressed")==="true");
    if(!overlayAlreadyOpen)await footer("Indices");
    await tap(selector+" [data-bed-soil-details] summary");
    await page.waitForSelector(selector+" [data-bed-release-sites]",{visible:true});
    assert.match(await page.$eval(selector+" [data-bed-release-sites]",e=>e.textContent),/Endogés.*Milieu.*61 %/i);
    assert.equal(await page.evaluate(()=>window.__bedOrders.length),2);
    assert.deepEqual(errors,[]);
    console.log(`${width}×${height} : plantation et dépôt tactile dans la coupe, confirmation requise, deux commandes et aucun envoi à l’annulation.`);
    await page.close();
    continue;
   }
   if(waterPassage){
    if(!legacy){
     await page.waitForFunction(()=>window.wetPaint.length>0);
     assert.deepEqual(await page.evaluate(()=>[...new Set(window.wetPaint)]),[125]);
    }
    const journal=(await page.$$(selector+" footer button"))[await page.$$eval(selector+" footer button",buttons=>buttons.findIndex(b=>b.textContent==="Journal"))];
    assert(journal);await journal.tap();
    if(legacy){
     const legacy=await page.waitForSelector(selector+" [data-bed-water-no-pair]",{visible:true});
     assert.match(await legacy.evaluate(e=>e.textContent),/Pas de relevé avant\/après/);
     assert.equal(await page.$(selector+" [data-bed-water-passage]"),null);
     assert.deepEqual(await page.evaluate(()=>window.wetPaint),[]);
    }else{
     const passage=selector+" [data-bed-water-passage]";
     await page.waitForSelector(passage,{visible:true});
     const data=await page.$$eval(passage+" tbody tr",rows=>rows.map(r=>[...r.cells].map(c=>c.textContent)));
     assert.deepEqual(data,[["Surface","30","40 (+10)"],["Milieu","50","50"],["Fond","70","60 (-10)"]]);
     assert.equal(await page.$eval(passage+" table",t=>t.getBoundingClientRect().right<=t.closest("section").getBoundingClientRect().right),true);
    }
    await page.screenshot({path:resolve(out,`arrosage-couches-${width}x${height}${legacy?"-sans-releve":""}.png`)});
    await tap(selector+' [aria-label="Fermer le journal"]');
    assert.equal(await page.$(selector+" [data-bed-timeline]"),null);
    if(!legacy){
     await tap(selector+" header button:last-child");
     await page.evaluate(()=>{window.wetPaint=[];window.bedFrameTimes=[];});
     await tap('[data-living-bed="starter"] [data-bed-ecosystem-open]');
     await page.waitForFunction(()=>window.bedFrameTimes.length>=8);
     assert.deepEqual(await page.evaluate(()=>window.wetPaint),[]);
    }
    assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
    assert.deepEqual(errors,[]);
    console.log(`${width}×${height} : journal eau, lecture par couche ou absence explicite du relevé.`);
    await page.close();
    continue;
   }
   if(basilReceipt){
    await page.$eval(selector+' footer',e=>[...e.querySelectorAll("button")].find(b=>b.textContent==="Journal").click());
    const row=await page.waitForSelector(selector+" [data-bed-timeline-events] li",{visible:true});
    assert.match(await row.evaluate(e=>e.textContent),/Basilic.*installation de pucerons a été évitée/);
    assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
    assert.deepEqual(errors,[]);
    await page.screenshot({path:resolve(out,`basilic-journal-${width}x${height}.png`)});
    console.log(`${width}×${height} : reçu de prévention lisible dans le journal ; aucune écriture du navigateur.`);
    await page.close();
    continue;
   }

   await page.select(selector+" select","companion:00000000-0000-4000-8000-000000000022");
   await page.waitForSelector(selector+" [data-kq-companion-observed]",{visible:true});
   assert.match(await page.$eval(selector+" [data-kq-companion-observed]",e=>e.textContent),/Alysson maritime.*En fleurs.*Pot séparé/);
   await page.screenshot({path:resolve(out,`compagne-${width}x${height}.png`)});
   await page.select(selector+" select","companion:00000000-0000-4000-8000-000000000033");
   await page.waitForFunction(sel=>document.querySelector(sel+" [data-kq-companion-observed]")?.textContent.includes("Eau au milieu : 37/100"),{},selector);
   assert.match(await page.$eval(selector+" [data-bed-companion-need]",e=>e.textContent),/Racines au sec.*compare les couches/);
   await page.screenshot({path:resolve(out,`racines-locales-${width}x${height}.png`)});
   const indices=(await page.$$(selector+" footer button"))[await page.$$eval(selector+" footer button",buttons=>buttons.findIndex(b=>b.textContent==="Indices"))];
   assert(indices);await indices.tap();
   await page.waitForFunction(sel=>document.querySelector(sel+" [data-bed-food-chain]")?.textContent.includes("4 fragmentée"),{},selector);
   await page.select(selector+" select","gallery:0-0");
   await page.waitForFunction(sel=>document.querySelector(sel+" aside")?.innerText.includes("comblée"),{},selector);
   await page.screenshot({path:resolve(out,`galerie-${width}x${height}.png`)});
   await page.waitForFunction(()=>window.bedFrameTimes.length>=34,{timeout:10000});
   const timing=await page.evaluate(()=>{
    const samples=window.bedFrameTimes.slice(8,34),delays=samples.slice(1).map((t,i)=>t-samples[i]).sort((a,b)=>a-b);
    return {firstMs:Math.round(window.bedFrameTimes[0]-window.bedOpenStarted),
      p50FrameMs:Math.round(delays[Math.floor(delays.length*.5)]),p90FrameMs:Math.round(delays[Math.floor(delays.length*.9)])};
   });
   await writeFile(resolve(out,`temps-compagnes-${width}x${height}.json`),JSON.stringify({width,height,environment:"Chromium headless, tactile émulé, GPU désactivé",...timing},null,2)+"\n");

   await tap(selector+" header button:last-child");
   await tap('[data-living-bed="starter"] [data-bed-panel="companions"]');
   const panel='[data-living-bed="starter"] [data-bed-companions]';
   assert.match(await page.$eval(panel+" [data-bed-companion-litter]",e=>e.textContent),/1 point d’azote déjà restitué/);
   await tap(panel+" summary");
   assert.match(await page.$eval(panel+" details p",e=>e.textContent),/puise dans l’eau du bac.*Au milieu après 12 jours de jeu/);
   await page.select(panel+" label:nth-child(2) select","pot");
   await page.waitForFunction(sel=>document.querySelector(sel+" details p")?.textContent.includes("Réserve d’eau séparée"),{},panel);
   await tap(panel+" [data-bed-companion-plant]");
   const confirmation=panel+' [aria-label="Confirmation du bac"]';
   await page.waitForSelector(confirmation,{visible:true});
   assert.match(await page.$eval(confirmation,e=>e.textContent),/Basilic.*pot séparé.*8(?:,00)?\s*€/);
   await tap(confirmation+" button:last-child");
   assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
   assert.deepEqual(errors,[]);
   console.log(`${width}×${height} : actualisation en coupe, compagne et galerie sélectionnées, devis de pot annulé sans écriture.`);
   await page.close();
  }
 }else

 if(process.argv.includes("--worm-routes")){
  for(const [width,height] of [[320,640],[390,844]]){
   const page=await browser.newPage(),errors=[];
   page.on("pageerror",error=>errors.push(error.message));
   await page.setViewport({width,height,hasTouch:true,isMobile:true});
   const tap=async(sel)=>{await (await page.waitForSelector(sel,{visible:true,timeout:18000})).tap();};
   await page.evaluateOnNewDocument(()=>{
    window.__wormRoutes=[];
    const proto=CanvasRenderingContext2D.prototype,begin=proto.beginPath,move=proto.moveTo,line=proto.lineTo,stroke=proto.stroke;
    const paths=new WeakMap();
    proto.beginPath=function(){paths.set(this,[]);return begin.call(this);};
    proto.moveTo=function(x,y){paths.get(this)?.push({x,y});return move.call(this,x,y);};
    proto.lineTo=function(x,y){paths.get(this)?.push({x,y});return line.call(this,x,y);};
    proto.stroke=function(){
      if(this.strokeStyle==="#170805"&&this.canvas.closest("dialog[data-bed-ecosystem][open]")&&window.__wormRoutes.length<180){
        window.__wormRoutes.push(paths.get(this)??[]);
      }
      return stroke.call(this);
    };
   });
   await page.goto(origin+"/?compact&wormRoute",{waitUntil:"domcontentloaded",timeout:110000});
   await tap("[data-plan-access-list] > summary");
   await tap('[data-grow-pick="starter"]');
   await tap('dialog[data-warehouse-unified-zone="starter"][open] [data-zone-section=soil]');
   await tap('[data-living-bed="starter"] [data-bed-ecosystem-open]');
   await page.waitForFunction(()=>window.__wormRoutes.length>=20);
   const bodies=await page.evaluate(()=>window.__wormRoutes);
   for(const body of bodies)for(const {x,y} of body){
     assert(x>=250-1e-6&&x<=380+1e-6);
     assert(Math.abs(y-(164.5+Math.max(0,x-320)*.395))<1e-5);
   }
   assert(new Set(bodies.map(b=>b[0]?.x)).size>1,"animation actually advances");
   const playback='dialog[data-bed-ecosystem][open] [data-bed-playback]';
   await tap(playback);await page.waitForSelector(playback+'[data-bed-playback="paused"]');
   await tap(playback);await page.waitForSelector(playback+'[data-bed-playback="playing"]');
   assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
   assert.deepEqual(errors,[]);
   console.log(width+"×"+height+": déplacement confiné à la galerie reliée, pause/reprise et aucune écriture");
   await page.close();
  }
 }else
 if(process.argv.includes("--companion-flow")){
  for(const [width,height,empty] of [[320,640,false],[390,844,false],[390,844,true]]){
   const page=await browser.newPage(),errors=[];
   page.on("pageerror",error=>errors.push(error.message));
   await page.setViewport({width,height,hasTouch:true,isMobile:true});
   const tap=async(sel)=>{await (await page.waitForSelector(sel,{visible:true,timeout:18000})).tap();};
   await page.evaluateOnNewDocument(()=>{
    window.__companionDots={};
    for(const shape of ["arc","ellipse"]){
      const draw=CanvasRenderingContext2D.prototype[shape];
      CanvasRenderingContext2D.prototype[shape]=function(x,y,...args){
        const color=this.fillStyle;
        if(this.canvas.closest("dialog[data-bed-ecosystem][open]")&&["#b5f579","#ffc363","#e0afff","#51caff"].includes(color)){
          const d=window.__companionDots[color]??={minX:x,maxX:x,minY:y,maxY:y};
          d.minX=Math.min(d.minX,x);d.maxX=Math.max(d.maxX,x);
          d.minY=Math.min(d.minY,y);d.maxY=Math.max(d.maxY,y);
        }
        return draw.call(this,x,y,...args);
      };
    }
   });
   await page.goto(origin+"/?compact&companions&companionFlow"+(empty?"&emptyCompanionFlow":""),{waitUntil:"domcontentloaded",timeout:110000});
   await tap("[data-plan-access-list] > summary");
   await tap('[data-grow-pick="starter"]');
   await tap('dialog[data-warehouse-unified-zone="starter"][open] [data-zone-section=soil]');
   await tap('[data-living-bed="starter"] [data-bed-ecosystem-open]');
   await page.waitForFunction(()=>window.__companionDots["#51caff"]?.maxY-window.__companionDots["#51caff"]?.minY>5);
   if(!empty)await page.waitForFunction(()=>["#b5f579","#e0afff"].every(c=>window.__companionDots[c]?.maxY-window.__companionDots[c]?.minY>15));
   const dots=await page.evaluate(()=>window.__companionDots);
   assert.ok(!dots["#ffc363"],"no shared nutrients for a potted companion");
   if(empty)assert.ok(!dots["#b5f579"]&&!dots["#e0afff"],"no mineral animation without a debit");
   else {
    assert.ok(Math.abs(dots["#b5f579"].minX-dots["#e0afff"].minX)>100,"two distinct rooted paths");
    const playback='dialog[data-bed-ecosystem][open] [data-bed-playback]';
    await tap(playback);await page.waitForSelector(playback+'[data-bed-playback="paused"]');
    await tap(playback);await page.waitForSelector(playback+'[data-bed-playback="playing"]');
   }
   assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
   assert.deepEqual(errors,[]);
   if(!empty)await page.screenshot({path:resolve(out,"companion-minerals-"+width+".png")});
   console.log(width+"×"+height+": "+(empty?"zéro débit, eau seule":"deux chemins minéraux distincts, eau conservée, pause/reprise"));
   await page.close();
  }
 }else
 if(process.argv.includes("--mineral-stock")){
  for(const [width,height] of [[320,640],[390,844],[844,390]]){
   const page=await browser.newPage(),errors=[];
   page.on("pageerror",error=>errors.push(error.message));
   await page.setViewport({width,height,hasTouch:true,isMobile:true});
   const tap=async(sel)=>{await (await page.waitForSelector(sel,{visible:true,timeout:18000})).tap();};
   await page.goto(origin+"/?compact&companions&mineralStock",{waitUntil:"domcontentloaded",timeout:110000});
   await tap("[data-plan-access-list] > summary");
   await tap('[data-grow-pick="starter"]');
   await tap('dialog[data-warehouse-unified-zone="starter"][open] [data-zone-section=soil]');
   await tap('[data-living-bed="starter"] [data-bed-ecosystem-open]');
   const dialog='dialog[data-bed-ecosystem][open]';
   const dial=dialog+' [data-cutaway-dashboard] [data-bed-panel="reserve"]';
   await page.waitForSelector(dial+' [data-stock-mode="soil"]',{visible:true});
   const expected=mineralWitness?.available??{n:4,p:0,k:3,mg:2};
   assert.equal(await page.$eval(dial+' [data-mini-nutrient="p"]',e=>e.dataset.state),expected.p===0?"soil-empty":"soil-present");
   await tap(dial);
   assert((await page.$eval('[data-bed-current-mineral-stock]',e=>e.innerText)).includes(
    `N ${expected.n} · P ${expected.p} · K ${expected.k} · Mg ${expected.mg}`));
   await tap('[data-nutrition-tab="stocks"]');
   const stock=await page.waitForSelector('[data-bed-resources]',{visible:true});
   assert.match(await stock.evaluate(e=>e.innerText),/Prélevé par les compagnes/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert.equal(await page.evaluate(()=>window.__mediumWrites),0);
   assert.deepEqual(errors,[]);
   await page.screenshot({path:resolve(out,`nutrition-stock-${width}x${height}.png`)});
   console.log(`${width}×${height}: Entrepôt → bac au repos → Nutrition → Sol, aucun changement de partie`);
   await page.close();
  }
 }else for(const [width,height] of [[390,844],[844,390],[667,375],[320,640]]){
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
   const playback=dlg+' [data-bed-playback]';
   const btn=()=>page.$eval(playback,x=>x.dataset.bedPlayback);
   if(width===320){assert.equal(await btn(),"paused");const a=await sample();await motion();assert.equal(await sample(),a);await tap(playback);}
   const a=await sample();await motion();assert.notEqual(await sample(),a);
   await tap(playback);await motion();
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
    paired.push(await page.$eval(coupe+' aside[aria-label="Indices du sol"] [aria-label="Humidité par profondeur"] p:first-of-type',el=>el.textContent.split(" · ")[0]));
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
