/** Real dashboard and dialog; scoped read-only and writes simulated in the browser fixture. Run kq-living-beds.test.ts for the real SQL. */
import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {createServer} from "vite";
import puppeteer from "puppeteer-core";
import {Launcher} from "chrome-launcher";

const root=process.cwd(), output=resolve(root,"output/bed-active-worms"),port=Number(process.env.KQ_TEST_BED_PORT)||3681;
await mkdir(output,{recursive:true});
const mediumPort=Number(process.env.KQ_TEST_MEDIUM_LOOPBACK_PORT)||0;
assert.ok(!mediumPort||Number.isInteger(mediumPort)&&mediumPort>1024&&mediumPort<65536);
const mediumPath="/api/arena/placard/warehouse/medium";
const server=await createServer({root,cacheDir:resolve(output,"cache"),configFile:false,define:{"process.env.NODE_ENV":JSON.stringify("development")},optimizeDeps:{include:["lucide-react"],exclude:["next/image"]},resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},server:{watch:null,fs:{allow:[root,resolve(root,"node_modules")]},host:"127.0.0.1",port,strictPort:true,proxy:mediumPort?{[mediumPath]:`http://127.0.0.1:${mediumPort}`}:undefined},plugins:[{
 enforce:"pre",name:"bed-active-worms",configureServer(s){s.middlewares.use((req,res,next)=>{if(!req.url.match(/^\/(\?|$)/))return next();res.setHeader("Content-Type","text/html");res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;background:#143731;color:#fdf1d5;font:16px system-ui}</style><div id="root"></div><script type="module" src="/scripts/fixtures/kq-active-bed-worms.jsx"></script>');});},
 resolveId(id){if(id==="next/image")return "\0kq-test-next-image";},
 load(id){if(id==="\0kq-test-next-image")return 'import {createElement} from "react"; export default p=>createElement("img",p);';}
}]});
let browser;
try{
 await server.listen();
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
 // Safari toolbars and landscape use a smaller visible area than the nominal screen.
 const compact=process.env.KQ_TEST_COMPACT_PHONE==="1";
 const formats=mediumPort?[[390,664]]:compact?[[320,502],[390,664],[430,736],[844,320]]:[[320,640],[390,844],[844,390]];
 if(process.env.KQ_TEST_CUTAWAY==="1")formats.push([1440,900]);
 for(const [width,height] of formats){
  const page=await browser.newPage();
  const errors=[];page.on("pageerror",error=>errors.push(error.message));
  await page.setViewport({width,height,isMobile:width!==1440,hasTouch:true});
  const wait=selector=>page.waitForSelector(selector,{visible:true,timeout:14000});
  const act=async selector=>{const el=await wait(selector);await el.evaluate(async e=>{e.scrollIntoView({block:"center"});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const box=e.getBoundingClientRect();const hit=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);if(!e.contains(hit))throw new Error("Target covered: "+e.innerText+" by "+hit?.outerHTML.slice(0,200));});await el.tap();};
  const button=(label)=>"::-p-xpath(//dialog[@open]//button[normalize-space(.)='"+label+"'])";
  if(process.env.KQ_TEST_OLLAS==="1"){
   for(const installed of [false,true]){
    await page.goto(`http://127.0.0.1:${port}/?ollas&trefle${installed?"&installed":""}`);
    await act("[data-bed-ecosystem-open]");
    if(installed)await page.screenshot({path:resolve(output,`${width}-cut.png`)});
    await act("[data-zone-open]");
    await wait("[data-zone-shop]");
    assert.equal(await page.$$eval("[data-zone-shop] button",items=>items.length),6);
    await page.screenshot({path:resolve(output,`${width}-shop.png`)});
    await act("[data-zone-shop] button:first-child");
    if(installed){
     await wait("[data-zone-shop] meter");
     assert.match(await page.$eval("[data-zone-shop]",e=>e.innerText),/Compléter 18 L/);
     await page.screenshot({path:resolve(output,`${width}-refill.png`)});
    }else{
     await act('[data-zone-shop] button:has(img):nth-child(2)');
     await act("[data-cutaway-placement] summary");await act(button("Choisir ce point"));
     await wait("[data-bed-confirmation]");
     assert.match(await page.$eval("[data-bed-confirmation]",e=>e.innerText),/30 L au total/);
    }
   }
   assert.deepEqual(errors,[]);await page.close();console.log(width,"OK");continue;
  }
  if(process.env.KQ_TEST_PASSIVE_ONLY==="1"){
   // Intercept only long test timers: RAF and the React transport remain real.
   await page.evaluateOnNewDocument(()=>{
    const realSet=window.setTimeout.bind(window),realClear=window.clearTimeout.bind(window);
    const now=performance.now.bind(performance),long=new Map();
    let seq=-1,offset=0,hidden=false,sleep=0;
    const wall=Date.now;
    Date.now=()=>wall()+sleep;
    Object.defineProperty(performance,"now",{value:()=>now()+offset});
    Object.defineProperty(document,"hidden",{get:()=>hidden});
    window.setTimeout=(fn,ms,...a)=>{
     if(ms<60_000||ms>210_000||typeof fn!=="function")return realSet(fn,ms,...a);
     const id=seq--;long.set(id,{fn,ms});return id;
    };
    window.clearTimeout=id=>{if(id<0)long.delete(id);else realClear(id);};
    window.kqTestCadence={
     schedules:()=>[...long.values()].map(v=>v.ms),
     fire(){const [id,t]=[...long.entries()][0];offset+=t.ms+10;long.delete(id);t.fn();},
     change(v){hidden=v;document.dispatchEvent(new Event("visibilitychange"));},
     advance(ms){offset+=ms;},
     sleep(ms){sleep+=ms;},
    };
   });
   await page.goto(`http://127.0.0.1:${port}/?cadence`);
   await act("[data-bed-ecosystem-open]");
   await page.waitForFunction(()=>window.kqActiveBed.habitatReads===1&&window.kqTestCadence.schedules().length===1);
   const cadence=await page.evaluate(()=>window.kqTestCadence.schedules()[0]);
   assert.ok(cadence>=165_000&&cadence<=195_000);
   await page.evaluate(()=>{
    window.dispatchEvent(new Event("focus"));
    window.kqTestCadence.change(true);
    window.kqTestCadence.advance(20_000);
    window.kqTestCadence.change(false);
    window.dispatchEvent(new Event("focus"));
   });
   assert.equal(await page.evaluate(()=>window.kqActiveBed.habitatReads),1);
   await act("[data-bed-open-readings]");
   await wait("[data-bed-timeline-changes]");
   const changes=await page.$eval("[data-bed-timeline-changes]",el=>el.textContent);
   assert.match(changes,/Eau moyenne/);
   assert.doesNotMatch(changes,/Collemboles/);
   await page.evaluate(()=>window.kqTestCadence.fire());
   await page.waitForFunction(()=>window.kqActiveBed.habitatReads===2&&window.kqTestCadence.schedules().length===1);
   await act("[data-bed-nutrient-open]");
   await wait('[data-bed-nutrient-route="release"]');
   assert.match(await page.$eval("[data-bed-nutrient-summary]",e=>e.textContent),/\+1 N/);
   await page.screenshot({path:resolve(output,`${width}-cadence.png`)});
   await page.evaluate(()=>{
    window.kqTestCadence.change(true);
    window.kqTestCadence.sleep(5*60_000);
    window.dispatchEvent(new Event("focus"));
   });
   assert.deepEqual(await page.evaluate(()=>[window.kqActiveBed.habitatReads,window.kqTestCadence.schedules().length]),[2,0]);
   await page.evaluate(()=>{
    window.kqTestCadence.change(false);
    window.dispatchEvent(new Event("focus"));
   });
   await page.waitForFunction(()=>window.kqActiveBed.habitatReads===3&&window.kqTestCadence.schedules().length===1);
   await wait('[data-bed-auto-flow="release"]');
   assert.equal(await page.$("[data-bed-nutrient-route]"),null);
   await act(button("Fermer ×"));
   await page.waitForFunction(()=>window.kqTestCadence.schedules().length===0);
   assert.deepEqual(await page.evaluate(()=>[window.kqActiveBed.habitatReads,window.kqActiveBed.posts.length]),[3,0]);
   assert.deepEqual(errors,[]);
   console.log(`PASS ${width}×${height}: ouverture immédiate, minuterie ${cadence} ms, pas de requête masquée, un seul relevé au retour, reprise des nutriments et colonie en attente`);
   await page.close();
   continue;
  }
  if(process.env.KQ_TEST_PBI_WITHDRAW_ONLY==="1"){
   const url=`http://127.0.0.1:${port}/?retrait-pbi`;
   const groups='[data-bed-pbi-follow="CARE-ORIUS"]',c='[aria-label="Confirmation du bac"]';
   const open=async()=>{await act("[data-bed-ecosystem-open]");await act('[data-cutaway-dashboard] [data-bed-panel="life"]');await wait(groups);};
   await page.goto(url);await open();
   const keys=()=>page.$$eval(groups,els=>els.map(e=>e.getAttribute("data-bed-pbi-release")));
   const before=await keys();assert.equal(before.length,2);
   const pick=async()=>{await act(`[data-bed-pbi-release="${before[0]}"]`);await act('[data-bed-pbi-withdraw]');};
   await pick();
   assert.match(await page.$eval(c,e=>e.textContent),/Orius.*30 min.*0 €.*pas récupérée/s);
   await page.screenshot({path:resolve(output,`${width}-pbi-retrait-confirmation.png`)});
   await act(`${c} button:last-child`);
   assert.equal(await page.evaluate(()=>window.kqActiveBed.withdrawalAttempts.length),0);
   await pick();await act(`${c} [data-primary]`);await wait(`${c} [role="alert"]`);await act(`${c} [data-primary]`);
   await page.waitForSelector(c,{hidden:true});
   const attempts=await page.evaluate(()=>window.kqActiveBed.withdrawalAttempts);
   assert.equal(attempts.length,2);assert.deepEqual(attempts[0],attempts[1]);assert.equal(attempts[0].releaseKey,before[0].split(":").at(-1));
   await page.goto(url);await open();assert.deepEqual(await keys(),[before[1]]);
   await act('[data-bed-pbi-residents] details summary');
   await wait('[data-bed-pbi-ended="removed"]');
   assert.match(await page.$eval('[data-bed-pbi-ended="removed"]',e=>e.textContent),/Retiré du bac à J5/);
   await page.$eval('[data-bed-pbi-ended="removed"]',e=>e.scrollIntoView({block:"center"}));
   await page.screenshot({path:resolve(output,`${width}-pbi-retrait-journal.png`)});
   assert.deepEqual(errors,[]);
   console.log(`PASS ${width}×${height}: annulation sans écriture ; seul le groupe choisi quitte la coupe, même reçu au rejeu, historique conservé`);
   await page.close();
   continue;
  }
  if(process.env.KQ_TEST_RATIONS_ONLY==="1"){
   await page.goto(`http://127.0.0.1:${port}/?rations`);
   await act("[data-bed-ecosystem-open]");
   await act('[data-cutaway-dashboard] [data-bed-panel="life"]');
   const groups='[data-bed-pbi-follow="CARE-ORIUS"]';
   await wait(groups);
   const statuses=await page.$$eval(groups,els=>els.map(e=>e.textContent));
   assert.equal(statuses.length,2);
   assert.equal(statuses.filter(t=>t.includes("Nourriture limitée")).length,1);
   await act(`${groups}::-p-text(Nourriture limitée)`);
   await wait("[data-bed-pbi-food-limited]");
   await page.$eval("[data-bed-pbi-food-limited]",e=>e.scrollIntoView({block:"center"}));
   await page.screenshot({path:resolve(output,`${width}-pbi-rations.png`)});
   assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
   assert.deepEqual(errors,[]);
   console.log(`PASS ${width}×${height}: deux lâchers, un groupe affiche le manque de nourriture, aucune écriture`);
   await page.close();
   continue;
  }
  if(process.env.KQ_TEST_VACATE_ONLY==="1"){
   const url=`http://127.0.0.1:${port}/?dernier${mediumPort?"&http-medium":""}`;
   const picker="[data-bed-individual-picker] select", c='[aria-label="Confirmation du bac"]';
   const open=async()=>{await act("[data-bed-ecosystem-open]");await act('[data-cutaway-dashboard] [data-bed-panel="life"]');await wait(picker);};
   const last=mediumPort?7:2;
   await page.goto(url);await open();
   assert.deepEqual(await page.$$eval(picker+' option[value^="epigeic:"]',xs=>xs.map(e=>e.value)),["epigeic:"+last]);
   const pickLast=async()=>{await wait(picker);await page.select(picker,"epigeic:"+last);await act(`[data-bed-relocate-one="epigeic:${last}"]`);};
   await pickLast();
   assert.match(await page.$eval(c,e=>e.textContent),/dernier de cette famille.*30 min.*0 €|30 min.*0 €.*dernier de cette famille/s);
   await act(`${c} button:last-child`);await page.waitForSelector(c,{hidden:true});
   assert.equal(await page.evaluate(()=>window.kqActiveBed.relocationAttempts.length),0);
   assert.deepEqual(await page.$$eval(picker+' option[value^="epigeic:"]',xs=>xs.map(e=>e.value)),["epigeic:"+last]);
   await pickLast();
   await act(`${c} [data-primary]`);await wait(`${c} [role="alert"]`);await act(`${c} [data-primary]`);
   await page.waitForSelector(c,{hidden:true});
   const attempts=await page.evaluate(()=>window.kqActiveBed.relocationAttempts);
   assert.equal(attempts.length,2);assert.deepEqual(attempts[0],attempts[1]);
   assert.equal(attempts[0].individualId,last);
   const group='[data-cutaway-action-panel] [data-worm-guild="epigeic"]';
   await wait(group);
   assert.match(await page.$eval(group,e=>e.textContent),/Déplacés hors du bac/);
   assert.doesNotMatch(await page.$eval(group,e=>e.textContent),/Colonie éteinte/);
   assert.equal((await page.$$(picker+' option[value^="epigeic:"]')).length,0);
   const restart=`${group} [data-bed-reseed="epigeic"]`;
   await page.waitForFunction(selector=>{
    const button=document.querySelector(selector);
    if(!button||document.activeElement!==button)return false;
    const rect=button.getBoundingClientRect();
    const hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
    return button.contains(hit);
   },{timeout:5000},restart);
   await page.screenshot({path:resolve(output,`${width}-famille-deplacee.png`)});
   await act(`${group} [data-bed-reseed="epigeic"]`);
   await act("[data-cutaway-placement] summary");await act(button("Choisir ce point"));
   await act(`${c} [data-primary]`);await page.waitForSelector(c,{hidden:true});
   const placed=await page.evaluate(()=>JSON.parse(sessionStorage.getItem("test-vacated-reseed")));
   assert.equal(placed.kind,"epigeic");assert.equal(placed.action,"bed-fauna-reseed");
   assert.equal(placed.expectedCents,750);assert.ok(placed.placement);
   await page.goto(url);await open();
   assert.deepEqual(await page.$$eval(picker+' option[value^="epigeic:"]',xs=>xs.map(e=>e.value)),["epigeic:"+(last+1),"epigeic:"+(last+2)]);
   assert.deepEqual(errors,[]);
   console.log(`PASS ${width}×${height}: annulation sans écriture ; dernier déplacé après rejeu du même reçu, pas d’extinction ; réintroduction confirmée et persistée`);
   await page.close();
   continue;
  }
  if(process.env.KQ_TEST_INDIVIDUAL_ONLY==="1"){
   const url=`http://127.0.0.1:${port}/?individu`;
   const picker="[data-bed-individual-picker] select", c='[aria-label="Confirmation du bac"]';
   const open=async()=>{await act("[data-bed-ecosystem-open]");await act('[data-cutaway-dashboard] [data-bed-panel="life"]');await wait(picker);};
   await page.goto(url);await open();
   assert.deepEqual(await page.$$eval(picker+' option[value^="epigeic:"]',xs=>xs.map(e=>e.value)),["epigeic:1","epigeic:2"]);
   const pick=async()=>{await page.select(picker,"epigeic:2");await wait('[data-kq-individual="epigeic:2"]');await act('[data-bed-relocate-one="epigeic:2"]');};
   await pick();
   assert.match(await page.$eval(c,e=>e.textContent),/nº 2.*30 min.*0 €.*galeries/);
   await page.screenshot({path:resolve(output,`${width}-deplacer-individu.png`)});
   await act(`${c} button:last-child`);
   assert.equal(await page.evaluate(()=>window.kqActiveBed.relocationAttempts.length),0);
   await pick();await act(`${c} [data-primary]`);await wait(`${c} [role="alert"]`);await act(`${c} [data-primary]`);
   await page.waitForSelector(c,{hidden:true});
   const attempts=await page.evaluate(()=>window.kqActiveBed.relocationAttempts);
   assert.equal(attempts.length,2);assert.deepEqual(attempts[0],attempts[1]);assert.equal(attempts[0].individualId,2);
   await page.goto(url);await open();
   assert.deepEqual(await page.$$eval(picker+' option[value^="epigeic:"]',xs=>xs.map(e=>e.value)),["epigeic:1"]);
   await page.select(picker,"epigeic:1");
   assert.equal(await (await wait('[data-bed-relocate-one="epigeic:1"]')).evaluate(e=>e.disabled),true);
   assert.deepEqual(errors,[]);
   console.log(`PASS ${width}×${height}: seul l’individu 2 déplacé, même reçu au rejeu, nº 1 encore là après rechargement`);
   await page.close();
   continue;
  }
  if(process.env.KQ_TEST_EXCESS_ONLY==="1"){
   await page.goto(`http://127.0.0.1:${port}/?exces`);
   await act("[data-bed-ecosystem-open]");
   await act('[data-cutaway-dashboard] [data-bed-panel="life"]');
   const c='[aria-label="Confirmation du bac"]';
   const reduce='[data-cutaway-action-panel] [data-bed-relocate]';
   await act(reduce);
   assert.match(await page.$eval(c,e=>e.textContent),/30 min.*0 €.*individus suivis restent/);
   await page.screenshot({path:resolve(output,`${width}-excedent-confirmation.png`)});
   await act(`${c} button:last-child`);
   assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
   await act(reduce);
   await act(`${c} [data-primary]`);
   await page.waitForSelector(reduce,{hidden:true});
   const posts=await page.evaluate(()=>window.kqActiveBed.posts);
   assert.equal(posts.length,1);assert.equal(posts[0].action,"bed-relocate-fauna");
   assert.deepEqual(errors,[]);
   console.log(`PASS ${width}×${height}: excédent, confirmation 30 min/0 €, annulation sans requête puis une commande`);
   await page.close();
   continue;
  }
  if(process.env.KQ_TEST_FAUNA_RESEED==="1"){
   await page.goto(`http://127.0.0.1:${port}/?reseed`);
   await act("[data-bed-ecosystem-open]");
   await act('[data-cutaway-dashboard] [data-bed-panel=life]');
   const scope="[data-cutaway-action-panel]", open=()=>act(`${scope} [data-bed-reseed="anecic"]`);
   await act(`${scope} [data-fauna-family="worms"]`);
   await open();
   const pick=async()=>{await act("[data-cutaway-placement] summary");await act(button("Choisir ce point"));};
   await pick();
   const confirmation='[aria-label="Confirmation du bac"]';
   await act(`${confirmation} button:last-child`);
   assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
   await open();
   const canvas=await wait('dialog[open][data-bed-ecosystem] canvas[role="img"]');
   const point=await canvas.evaluate(e=>{
    const b=e.getBoundingClientRect();
    for(const f of [.5,.62,.7,.76,.38]){
     const x=b.x+b.width*f,y=b.y+b.height*.5;
     if(document.elementFromPoint(x,y)===e)return {x,y};
    }
    throw new Error("Aucun point visible au milieu de la coupe");
   });
   await page.touchscreen.tap(point.x,point.y);
   await act(`${confirmation} [data-primary]`);
   await wait(`${confirmation} [role="alert"]`);
   await act(`${confirmation} [data-primary]`);
   await page.waitForFunction(()=>window.kqActiveBed.reseedAttempts.length===2&&!document.querySelector('[aria-label="Confirmation du bac"]'));
   const {posts,reseedAttempts}=await page.evaluate(()=>window.kqActiveBed);
   assert.equal(posts.length,1);
   assert.deepEqual(reseedAttempts,[posts[0],posts[0]]);
   assert.match(posts[0].requestKey,/^[a-f0-9-]{36}$/);
   assert.equal(posts[0].action,"bed-fauna-reseed");
   assert.equal(posts[0].kind,"anecic");
   assert.equal(posts[0].expectedCents,750);
   assert.equal(posts[0].expectedMinutes,0);
   assert(posts[0].placement.x>=60&&posts[0].placement.x<=940);
   await act(button("Fermer ×"));
   await page.waitForSelector('dialog[open][data-bed-ecosystem]',{hidden:true});
   await act("[data-bed-ecosystem-open]");
   await act('[data-cutaway-dashboard] [data-bed-panel=life]');
   await page.select('[data-cutaway-panel=life] select',"anecic:9");
   await wait("[data-bed-individual-origin]");
   assert.match(await page.$eval("[data-bed-individual-origin]",e=>e.textContent),new RegExp(`Dépôt.*${Math.round(posts[0].placement.x/10)} %`,"s"));
   assert.deepEqual(errors,[]);
   if(width===390)await page.screenshot({path:resolve(output,"390-reintroduction-origine.png")});
   console.log(`PASS ${width}×${height}: annulation sans débit, même reçu après réponse perdue, origine retrouvée`);
   await page.close();
   continue;
  }
  if(process.env.KQ_TEST_ROOT_NITROGEN==="1"){
   for(const [fixture,expected] of [["deficient","Carence simulée"],["recovering","Besoin à nouveau couvert"]]){
    await page.goto(`http://127.0.0.1:${port}/?myco&canopy=full&root-n=${fixture}`);
    await act("[data-bed-ecosystem-open]");
    await act('[data-cutaway-dashboard] [data-bed-panel=reserve]');
    // A deficiency in P can take priority when N has recovered.
    await act('dialog[open] [data-nutrient-select="n"]');
    const root=`[data-root-nitrogen-status="${fixture}"]`;
    await wait(root);
    assert.ok((await page.$eval(root,e=>e.textContent)).includes(expected));
    assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
    if(width===390){
     await page.$eval(root,e=>e.scrollIntoView({block:"start"}));
     await page.screenshot({path:resolve(output,`390-azote-${fixture}.png`)});
    }
    await act('dialog[open] [data-nutrient-select="p"]');
    const p='[data-root-mineral="p"][data-root-mineral-status="deficient"]';
    await wait(p);
    assert.match(await page.$eval(p,e=>e.textContent),/Carence simulée.*0\/4/s);
    assert.equal(await page.$('[data-root-mineral="k"]'),null);
    if(width===390&&fixture==="deficient"){
     await page.$eval(p,e=>e.scrollIntoView({block:"start"}));
     await page.screenshot({path:resolve(output,"390-bilan-phosphore.png")});
    }
    await act('dialog[open] [data-nutrient-select="k"]');
    const k='[data-root-mineral="k"][data-root-mineral-status="recovering"]';
    await wait(k);
    assert.match(await page.$eval(k,e=>e.textContent),/Besoin à nouveau couvert.*6\/6/s);
    await act('dialog[open] [data-nutrient-select="mg"]');
    const mg=`[data-root-mineral="mg"][data-root-mineral-status="${fixture}"]`;
    await wait(mg);
    assert.match(await page.$eval(mg,e=>e.textContent),fixture==="deficient"?/Carence simulée.*0\/2/s:/Besoin à nouveau couvert.*2\/2/s);
    if(width===390){
     await page.$eval(mg,e=>e.scrollIntoView({block:"start"}));
     await page.screenshot({path:resolve(output,`390-magnesium-${fixture}.png`)});
    }
    assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
   }
   assert.deepEqual(errors,[]);
   console.log(`PASS ${width}×${height}: une carence et sa reprise, sans achat automatique`);
   await page.close();
   continue;
  }
  if(process.env.KQ_TEST_ROOT_DIAGNOSIS==="1"){
   for(const [fixture,expected] of [["dry","dry"],["balanced","observed"]]){
    await page.goto(`http://127.0.0.1:${port}/?myco&root-reading=${fixture}`);
    await act("[data-bed-ecosystem-open]");
    await act('[data-cutaway-dashboard] [data-bed-panel=reserve]');
    await act('[data-nutrition-open="report"]');
    await act('[data-nutrition-tab="roots"]');
    const root=`[data-bed-root-diagnosis="${expected}"]`;
    await wait(root);
    assert.match(await page.$eval(root,e=>e.textContent),fixture==="dry"?/Zone des racines sèche.*30\/100/s:/Pas d’alerte eau ou air.*62\/100/s);
    assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
    if(width===390){
     await page.$eval(root,e=>e.scrollIntoView({block:"start"}));
     await page.screenshot({path:resolve(output,`390-racines-${fixture}.png`)});
    }
   }
   assert.deepEqual(errors,[]);
   console.log(`PASS ${width}×${height}: lectures racinaires distinctes, sans écriture`);
   await page.close();
   continue;
  }
  if(process.env.KQ_TEST_PBI_DEPOT==="1"){
   await page.goto(`http://127.0.0.1:${port}/?canopy=full&depot`);
   await act("[data-bed-ecosystem-open]");
   await wait("[data-bed-incident-clue]");
   await act("dialog[open] [data-bed-open-readings]");
   await wait("[data-bed-incident-notices]");
   await act('button[aria-label="Fermer le journal"]');
   await act('[data-cutaway-dashboard] [data-bed-panel=life]');
   await act("[data-bed-pbi-place]");
   await act("[data-bed-pbi-product='CARE-STRATIOLAELAPS']");
   await wait("[data-bed-pbi-pick]");
   await act(button("Annuler le placement"));
   assert.equal(await page.evaluate(()=>window.kqActiveBed.carePosts.length),0);
   await act("[data-bed-pbi-product='CARE-STRATIOLAELAPS']");
   const canvas='dialog[open] canvas[role="img"]';
   await page.waitForFunction(c=>Number(document.querySelector(c)?.dataset.cutawayCenterY)===260,{},canvas);
   const p=await page.$eval(canvas,e=>{const r=e.getBoundingClientRect(),s=Math.min(r.width/1000,r.height/520);
     return {x:r.x+r.width/2+235*s,y:r.y+r.height/2-80*s};});
   await page.touchscreen.tap(p.x,p.y);
   await wait("[data-bed-pbi-confirm]");
   assert.equal(await page.evaluate(()=>window.kqActiveBed.carePosts.length),0);
   await act("[data-bed-pbi-confirm]");
   await wait(button("Vérifier le même lâcher"));
   await act(button("Vérifier le même lâcher"));
   await page.waitForFunction(()=>window.kqActiveBed.carePosts.length===2&&!document.querySelector("[data-bed-pbi-confirm]"));
   const result=await page.evaluate(()=>({p:window.kqActiveBed.carePosts,used:window.kqActiveBed.careUsed}));
   assert.equal(result.used,1);
   assert.deepEqual(result.p[0],result.p[1]);
   const soil=result.p[0].placement;
   assert.equal(soil.medium,"soil");assert(Math.abs(soil.x-735)<4&&Math.abs(soil.y-180)<4);
   assert.deepEqual(result.p[0].target,{zoneId:"bac",x:1,y:0});
   const closePlacement='::-p-xpath(//*[@data-bed-pbi-placement]//button[normalize-space(.)="Fermer"])';
   await act(closePlacement);
   await act(button("Fermer ×"));
   await page.waitForSelector('dialog[open][data-bed-ecosystem]',{hidden:true});
   await act("[data-bed-ecosystem-open]");
   await act('[data-cutaway-dashboard] [data-bed-panel=life]');
   const option='[data-cutaway-panel=life] select option[value^="pbi:"]';
   await page.waitForSelector(option);
   await page.select('[data-cutaway-panel=life] select',await page.$eval(option,o=>o.value));
   await wait(`[data-bed-pbi-origin="soil"][data-origin-x="${soil.x}"][data-origin-y="${soil.y}"]`);
   await act(button("Voir de près"));
   await page.screenshot({path:resolve(output,`${width}-pbi-depot-sol.png`)});
   if(width===390){
    await act(button("Arrêter le suivi"));
    await act('[data-cutaway-dashboard] [data-bed-panel=life]');
    await act("[data-bed-pbi-place]");
    await act("[data-bed-pbi-product='CARE-ORIUS']");
    await act(button("Choisir un point près du centre"));
    await act("[data-bed-pbi-confirm]");
    await wait(button("Fermer"));
    await page.waitForFunction(()=>window.kqActiveBed.carePosts.length===3&&!document.querySelector("[data-bed-pbi-confirm]"));
    const leaf=await page.evaluate(()=>window.kqActiveBed.carePosts.at(-1).placement);
    assert.equal(leaf.medium,"canopy");assert(leaf.y<116&&leaf.x>205&&leaf.x<795);
    await act(closePlacement);
    const opt='[data-cutaway-panel=life] select option[value^="pbi:"]';
    await page.waitForFunction(selector=>Array.from(document.querySelectorAll(selector)).some(o=>o.textContent.includes("Orius")),{},opt);
    const ori=await page.$$eval(opt,ops=>ops.find(o=>o.textContent.includes("Orius")).value);
    await page.select('[data-cutaway-panel=life] select',ori);
    await wait(`[data-bed-pbi-origin="canopy"][data-origin-x="${leaf.x}"][data-origin-y="${leaf.y}"]`);
    await act(button("Voir de près"));
    await page.screenshot({path:resolve(output,"390-pbi-depot-feuillage.png")});
   }
   assert.deepEqual(errors,[]);
   console.log(`PASS ${width}×${height}: annulation sans débit, même reçu après coupure et point exact retrouvé`);
   await page.close();
   continue;
  }
  if(process.env.KQ_TEST_CUTAWAY==="1"){
   await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
   const cut='dialog[open] canvas[role="img"]';
   const center=()=>page.$eval(cut,e=>Number(e.dataset.cutawayCenterY));
   const atlas=async(name)=>{
    await page.waitForFunction(key=>performance.getEntriesByType("resource").some(r=>r.name.endsWith(`/botanique/${key}.webp`)&&r.decodedBodySize>0),{},name);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   };
   const goto=async(stage,extra="")=>{
    await page.goto(`http://127.0.0.1:${port}/?canopy=${stage}${extra}`);
    await act("[data-bed-ecosystem-open]");
    await page.waitForFunction(c=>!!document.querySelector(c)?.dataset.cutawayCenterY,{},cut);
   };
   await goto("full","&macro");
   await atlas("floraison");
   assert.match(await page.$eval("dialog[open] header",e=>e.textContent),/Pleine floraison|Fin de floraison/);
   assert((await center())>100);
   await act(button("Racines"));
   await page.waitForFunction(c=>Number(document.querySelector(c)?.dataset.cutawayCenterY)>210,{},cut);
   await act(button("Surface"));
   await page.waitForFunction(c=>Math.abs(Number(document.querySelector(c)?.dataset.cutawayCenterY)-154)<2,{},cut);
   const before=await center();
   const b=await page.$eval(cut,e=>{const r=e.getBoundingClientRect();return {x:r.width*.5,y:r.height*.49};});
   await page.touchscreen.touchStart(b.x,b.y);
   for(let i=1;i<=6;i++)await page.touchscreen.touchMove(b.x,b.y+i*32);
   await page.touchscreen.touchEnd();
   await page.waitForFunction((c,previous)=>Number(document.querySelector(c)?.dataset.cutawayCenterY)<previous-30,{},cut,before);
   // Targeted native keyboard activation immediately after the drag also
   // checks the alternate input without Chrome CDP's tap-suppression window.
   const overview=await wait(button("Ensemble"));
   await overview.focus();
   await page.keyboard.press("Enter");
   await page.waitForFunction(c=>Math.abs(Number(document.querySelector(c)?.dataset.cutawayCenterY)-60)<2,{},cut);
   await page.screenshot({path:resolve(output,`${width}-coupe-entiere.png`)});
   await act(button("Cime"));
   await page.waitForFunction(c=>Number(document.querySelector(c)?.dataset.cutawayCenterY)<-20,{},cut);
   if(width===390)await page.waitForNetworkIdle({idleTime:250});
   await page.screenshot({path:resolve(output,`${width}-coupe-floraison.png`)});
   await act('[data-cutaway-dashboard] [data-bed-panel=life]');
   const sel='[data-cutaway-panel=life] select';
   const id=await page.$eval('dialog[open] select option[value$="CARE-ORIUS"]',x=>x.value);
   await page.select(sel,id);
   await wait("[data-bed-pbi-observed='CARE-ORIUS']");
   await act(button("Voir de près"));
   await act(button("Arrêter le suivi"));
   assert(await page.$("[data-bed-pbi-observed='CARE-ORIUS']"));
   if(width===390){
    // Changing orientation while the dossier is open keeps the same subject.
    await page.setViewport({width:844,height:390,isMobile:true,hasTouch:true});
    await wait("[data-bed-pbi-observed='CARE-ORIUS']");
    await page.setViewport({width,height,isMobile:true,hasTouch:true});
    await wait("[data-bed-pbi-observed='CARE-ORIUS']");
    for(const [stage,label,tag] of [["seed",/Plantule/,"plantule"],["veg",/Croissance/,"croissance"],["start",/Premières fleurs|Fleurs en formation/,"premieres-fleurs"]]){
      await goto(stage);
      assert.match(await page.$eval("dialog[open] header",e=>e.textContent),label);
      await act(button("Cime"));
      await atlas(({seed:"plantule",veg:"vegetation",start:"premieres-fleurs"})[stage]);
      await page.waitForNetworkIdle({idleTime:250});
      await page.screenshot({path:resolve(output,`390-coupe-${tag}.png`)});
    }
    await goto(90,"&cut");
    assert.equal(await page.$('dialog[open] [aria-label="Explorer la coupe"]'),null);
   }
   assert.deepEqual(errors,[]);
   assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
   console.log(`PASS ${width}×${height}: exploration tactile, cadrages, stade de la culture, suivi d’Orius, aucune écriture`);
   await page.close();
   continue;
  }
  if(process.env.KQ_TEST_PBI_MACRO==="1"){
   await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
   await page.goto(`http://127.0.0.1:${port}/?macro`);
   await act("[data-bed-ecosystem-open]");
   const selector='[data-cutaway-panel=life] select';
   const opt='dialog[open] select option[value^="pbi:macro:"]';
   await page.waitForSelector(opt);
   const options=await page.$$eval(opt,nodes=>nodes.map(o=>o.value));
   assert.equal(options.length,7);
   const selected=width===390?options:options.filter(v=>v.endsWith("ORIUS")||v.endsWith("STRATIOLAELAPS"));
   for(const id of selected){
    const code=id.split(":").at(-1);
    await page.select(selector,id);
    await wait(`[data-bed-pbi-observed="${code}"]`);
    await act(button("Voir de près"));
    await page.waitForFunction(()=>document.querySelector('[aria-label="Fiche de l’habitant"]')?.textContent.includes("Arrêter le suivi"));
    await page.screenshot({path:resolve(output,`${width}-macro-${code}.png`)});
   }
   assert.deepEqual(errors,[]);
   assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
   console.log(`PASS ${width}×${height}: ${selected.length} gros plans, sélection stable, pas d’écriture`);
   await page.close();
   continue;
  }
  if(process.env.KQ_TEST_PBI_ONLY==="1"){
   await page.goto(`http://127.0.0.1:${port}/?pbi&brood`);
   await act("[data-bed-ecosystem-open]");
   const follow=async()=>{
    await act('[data-cutaway-dashboard] [data-bed-panel="life"]');
    await act('[data-bed-pbi-follow="CARE-ORIUS"]');
   };
   await follow();
   const card='[data-bed-pbi-observed="CARE-ORIUS"]';
   await wait(card);
   assert.match(await page.$eval(card,e=>e.textContent),/bilan à venir.*Aujourd’hui/s);
   await wait('[data-bed-pbi-stage="adult"]');
   await page.screenshot({path:resolve(output,`${width}-pbi-lacher.png`)});
   await act(button("Fermer ×"));
   await page.waitForSelector('dialog[open][data-bed-ecosystem]',{hidden:true});
   await page.evaluate(()=>{window.kqActiveBed.pbiDay=12;});
   await act("[data-bed-ecosystem-open]");
   await follow();
   await wait(card);
   assert.match(await page.$eval(card,e=>e.textContent),/Effet enregistré.*2 j de jeu/s);
   assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
   await page.screenshot({path:resolve(output,`${width}-pbi-bilan.png`)});
   await act(button("Fermer ×"));
   await page.waitForSelector('dialog[open][data-bed-ecosystem]',{hidden:true});
   await page.evaluate(()=>{window.kqActiveBed.pbiDay=15;});
   await act("[data-bed-ecosystem-open]");
   await follow();
   await wait('[data-bed-pbi-stage="descendants"]');
   await page.screenshot({path:resolve(output,`${width}-pbi-descendance.png`)});
   assert.equal(await page.$('[data-bed-pbi-relay]'),null,"a developing brood has no relay");
   await page.goto(`http://127.0.0.1:${port}/?pbi&brood&pbiDay=26`);
   await act("[data-bed-ecosystem-open]");
   await follow();
   await wait('[data-bed-pbi-stage="established"]');
   await wait('[data-bed-pbi-relay]');
   assert.match(await page.$eval('[data-bed-pbi-relay]',e=>e.textContent),/Descendance en renfort.*J26/);
   await page.$eval("[data-bed-pbi-relay]",e=>e.scrollIntoView({block:"center"}));
   await page.screenshot({path:resolve(output,`${width}-pbi-renfort.png`)});
   assert.deepEqual(errors,[]);
   assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
   console.log(`PASS ${width}×${height}: même lâcher, jeune sans protection, renfort à J26 après rechargement sans achat`);
   await page.close();
   continue;
  }
  await page.goto(`http://127.0.0.1:${port}/`);
  await act("[data-bed-ecosystem-open]");
  await act('[data-cutaway-dashboard] [data-bed-panel=life]');
  const scope="[data-cutaway-action-panel]";
  await act(`${scope} [data-fauna-family="worms"]`);
  await wait(`${scope} [data-worm-guild="endogeic"] [data-bed-worms]`);
  assert.equal(await page.$(`${scope} [data-worm-guild="epigeic"] button`),null);
  assert.match(await page.$eval(`${scope} [data-worm-guild="anecic"]`,el=>el.textContent),/éteinte.*Réintroduction possible entre deux cultures/s);
  await page.screenshot({path:resolve(output,`${width}-habitants.png`)});
  const add=()=>act(`${scope} [data-worm-guild="endogeic"] [data-bed-worms]`);
  await add();
  const pick=async()=>{await act("[data-cutaway-placement] summary");await act(button("Choisir ce point"));};
  await pick();
  await act('[aria-label="Confirmation du bac"] button:last-child');
  assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
  await add();
  const canvas=await wait('dialog[open][data-bed-ecosystem] canvas[role="img"]');
  const point=await canvas.evaluate(e=>{
   const b=e.getBoundingClientRect();
   const x=b.x+b.width/2,y=b.y+b.height/2;
   if(document.elementFromPoint(x,y)!==e)throw new Error("Centre de la coupe recouvert");
   return {x,y};
  });
  await page.touchscreen.tap(point.x,point.y);
  await act('[aria-label="Confirmation du bac"] [data-primary]');
  await page.waitForFunction(()=>window.kqActiveBed.introduced && document.querySelector('[data-cutaway-action-panel]')?.innerText.includes('ajout confirmé'));
  const [cmd]=await page.evaluate(()=>window.kqActiveBed.posts);
  assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),1);
  assert.equal(cmd.action,"bed-worms");assert.equal(cmd.guild,"endogeic");
  assert.equal(cmd.expectedCents,750);assert.equal(cmd.expectedRevision,1);assert.equal(cmd.zoneId,"bac");assert.equal(cmd.placement.layer,1);assert(Math.abs(cmd.placement.x-500)<5);assert(cmd.placement.y>333);
  for(const [selector,action,price] of [["[data-bed-springtails]","bed-fauna",450],["[data-bed-woodlice]","bed-woodlice",undefined]]){
   const count=await page.evaluate(()=>window.kqActiveBed.posts.length);
   await act(`${scope} [data-fauna-family="${action==="bed-fauna"?"springtails":"woodlice"}"]`);
   await act(`${scope} ${selector}`);await page.touchscreen.tap(point.x,point.y);
   await act('[aria-label="Confirmation du bac"] [data-primary]');
   await page.waitForFunction(count=>window.kqActiveBed.posts.length===count+1&&!document.querySelector('[aria-label="Confirmation du bac"]'),{},count);
   const request=await page.evaluate(()=>window.kqActiveBed.posts.at(-1));
   assert.equal(request.action,action);
   assert.equal(request.expectedCents,price);
   assert.equal(request.expectedRevision,count+1);
   assert.equal(request.placement.layer,1);
  }
  await act('[aria-label="Fermer ce panneau"]');
  await act('[data-cutaway-dashboard] [data-bed-panel=life]');
  await page.select('[data-cutaway-panel=life] select',"epigeic:2");
  await wait("[data-kq-individual-age]");
  assert.match(await page.$eval("[data-kq-individual-age]",e=>e.textContent),/0 j de jeu · Juvénile/);
  await act('[data-cutaway-dashboard] [data-bed-panel=life]');
  await page.select('[data-cutaway-panel=life] select',"endogeic:1");
  await wait("[data-bed-individual-origin]");
  assert.match(await page.$eval("[data-bed-individual-origin]",e=>e.textContent),/Dépôt.*50 %/s);
  if(width===390){
   await page.goto(`http://127.0.0.1:${port}/?legacy`);
   await act("[data-bed-ecosystem-open]");
   await act('[data-cutaway-dashboard] [data-bed-panel=life]');
   assert.equal(await page.$(`${scope} [data-bed-springtails]`),null);
   assert.equal(await page.$(`${scope} [data-bed-woodlice]`),null);
  }
  await page.goto(`http://127.0.0.1:${port}/?renfort`);
  await act("[data-bed-ecosystem-open]");
  await act('[data-cutaway-dashboard] [data-bed-panel=life]');
  await act(`${scope} [data-fauna-family="worms"]`);
  const reinforce=`${scope} [data-bed-reinforce="epigeic"]`;
  assert.match(await page.$eval(reinforce,e=>e.textContent),/15/);
  assert.match(await page.$eval(`${scope} [data-worm-guild="epigeic"]`,e=>e.textContent),/7,50.*m².*2 m²/s);
  await act(reinforce);await pick();
  assert.match(await page.$eval('[aria-label="Confirmation du bac"]',e=>e.textContent),/15.*7,50.*2 m²/s);
  await act('[aria-label="Confirmation du bac"] button:last-child');
  assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
  await act(reinforce);
  const targetCanvas=await wait('dialog[open][data-bed-ecosystem] canvas[role="img"]');
  const right=await targetCanvas.evaluate(e=>{
   const r=e.getBoundingClientRect(),width=Math.min(r.width,r.height*1000/520);
   const p={x:r.x+r.width/2+width*.29,y:r.y+r.height/2};
   if(document.elementFromPoint(p.x,p.y)!==e)throw new Error("Point de dépôt recouvert");
   return p;
  });
  await page.touchscreen.tap(right.x,right.y);
  await act('[aria-label="Confirmation du bac"] [data-primary]');
  await page.waitForFunction(()=>document.querySelector('[data-cutaway-action-panel]')?.innerText.includes('Renfort confirmé'));
  const reinforcement=await page.evaluate(()=>window.kqActiveBed.posts);
  assert.equal(reinforcement.length,1);
  assert.equal(reinforcement[0].action,"bed-fauna-reinforce");
  assert.equal(reinforcement[0].expectedCents,1500);
  assert.ok(reinforcement[0].placement.x>750);
  assert.equal(await page.$(reinforce),null);
  assert.match(await page.$eval(`${scope} [data-worm-guild="epigeic"]`,e=>e.textContent),/Colonie au complet : 3\/3/);
  await act(`${scope} [data-fauna-family="fungi"]`);
  await act(`${scope} [data-bed-mycelium] summary`);
  assert.match(await page.$eval(`${scope} [data-bed-mycelium] dl`,e=>e.textContent),/Surface.*4\/24.*Milieu.*0\/24.*Fond.*2\/24/s);
  await act('[aria-label="Fermer ce panneau"]');
  await act('[data-cutaway-dashboard] [data-bed-panel=reserve]');
  assert.equal(await page.$(`${scope} details, ${scope} [data-warehouse-supply]`),null);
  assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),1);
  await act(`${scope} [data-nutrition-open="compost"]`);
  const compost=`${scope} [data-warehouse-buy-pack="CARE-TERRALBA-LC1"]`;
  assert.match(await page.$eval(compost,e=>e.textContent),/6,90/);
  await act(compost);
  await wait(`${scope} [data-supply-stock="10"]`);
  assert.deepEqual(await page.evaluate(()=>window.kqActiveBed.shopOrder),
   {action:"purchasePack",code:"CARE-TERRALBA-LC1",quantity:1,expectedCents:690});
  assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),1);
  await page.goto(`http://127.0.0.1:${port}/?myco`);
  await act("[data-bed-ecosystem-open]");
  await act('[data-cutaway-dashboard] [data-bed-panel=reserve]');
  await wait(`${scope} [data-bed-nutrition-ledger]`);
  assert.equal(await page.$(`${scope} [data-warehouse-supply]`),null);
  await act(`${scope} [data-nutrition-open="report"]`);
  assert.match(await page.$eval(`${scope} [data-bed-nutrition-ledger]`,e=>e.textContent),/ne diagnostiquent pas une carence/);
  assert.match(await page.$eval(`${scope} [data-bed-ledger-n]`,e=>e.textContent),/Disponible5.*prélevé.*3/i);
  const control=key=>`${scope} [data-nutrient-select="${key}"]`;
  assert.equal(await page.$eval(control("n"),e=>e.getAttribute("aria-pressed")),"true");
  assert.equal(await page.$eval(control("n"),e=>Math.min(e.offsetWidth,e.offsetHeight)>=44),true);
  assert.equal(await page.$eval(control("mg"),e=>e.dataset.mineralState),"unknown");
  assert.equal(await page.$(`${scope} details`),null);
  await page.focus(control("p"));
  await page.keyboard.press("Enter");
  await wait(`${scope} [data-bed-ledger-p]`);
  assert.equal(await page.$eval(control("p"),e=>e.getAttribute("aria-pressed")),"true");
  assert.match(await page.$eval(`${scope} [data-bed-ledger-p]`,e=>e.textContent),/3 restitué par le paillage/);
  await act(control("k"));
  await wait(`${scope} [data-bed-ledger-k]`);
  assert.match(await page.$eval(`${scope} [data-bed-ledger-k]`,e=>e.textContent),/2 restitué par le paillage/);
  await act(control("mg"));
  await wait(`${scope} [data-bed-ledger-mg]`);
  assert.match(await page.$eval(`${scope} [data-bed-ledger-mg]`,e=>e.textContent),/ne mesure pas de restitution de magnésium/);
  assert.equal(await page.$eval(control("mg"),e=>e.getAttribute("data-known")),"false");
  assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
  await act(control("n"));
  if(width===390){
   await page.$eval(`${scope} [data-bed-nutrition-ledger]`,e=>e.scrollIntoView({block:"start"}));
   await page.screenshot({path:resolve(output,`${width}-anneau-repris.png`)});
  }
  await act(`${scope} [data-nutrition-back]`);
  assert.equal(await page.evaluate(()=>document.querySelector("dialog[open] [data-nutrition-open=report]")===document.activeElement),true);
  await act(`${scope} [data-nutrition-open="myco"]`);
  await act(`${scope} [data-bed-inoculate]`);
  await act('[aria-label="Confirmation du bac"] button:last-child');
  assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
  await act(`${scope} [data-bed-inoculate]`);
  await act('[aria-label="Confirmation du bac"] [data-primary]');
  await wait(`${scope} [data-bed-mycorrhiza-status="inoculated"]`);
  await wait(`${scope} [data-warehouse-supply="CARE-TERRALBA-RI1"] [data-supply-stock="0"]`);
  assert.equal(await page.$eval(`${scope} [data-warehouse-supply="CARE-TERRALBA-RI1"] label`,e=>getComputedStyle(e).color),"rgb(25, 61, 50)");
  assert.equal(await page.$(`${scope} [data-bed-inoculate]`),null);
  const mycoCommands=await page.evaluate(()=>window.kqActiveBed.posts);
  assert.equal(mycoCommands.length,1);
  const {requestKey,...mycoCommand}=mycoCommands[0];
  assert.match(requestKey,/^[a-f0-9-]{36}$/);
  assert.deepEqual(mycoCommand,{action:"bed-mycorrhiza-inoculate",zoneId:"bac",expectedRevision:1});
  await act(`${scope} [data-nutrition-back]`);
  await page.$eval(`${scope} [data-bed-nutrition-ledger]`,e=>e.scrollIntoView({block:"start"}));
  await page.screenshot({path:resolve(output,`${width}-nutrition.png`)});
  if(width===390){
   await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
   const rootsCanvas='dialog[open][data-bed-ecosystem] canvas[role="img"]';
   const signatures=[];
   for(const stage of ["baseline","established"]){
    await page.goto(`http://127.0.0.1:${port}/?myco&roots=${stage}`);
    await act("[data-bed-ecosystem-open]");
    const canvas=await wait(rootsCanvas);
    const signature=await canvas.evaluate(async e=>{
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     const data=e.getContext("2d").getImageData(0,0,e.width,e.height).data;
     let brightGreen=0;
     for(let i=0;i<data.length;i+=4){if(data[i+1]>data[i]+14&&data[i+2]>data[i]+7&&data[i+1]>135)brightGreen++;}
     return {width:e.width,height:e.height,brightGreen};
    });
    signatures.push(signature);
    await page.screenshot({path:resolve(output,`390-racines-${stage}.png`)});
    if(stage==="established"){
     await act('[data-cutaway-dashboard] [data-bed-panel=life]');
  await page.select('[data-cutaway-panel=life] select',"roots");
     await wait("[data-bed-root-network]");
     assert.match(await page.$eval("[data-bed-root-network]",e=>e.textContent),/pas ce que la plante a absorbé/);
    }
   }
   assert.equal(signatures[0].width,signatures[1].width);
   assert.equal(signatures[0].height,signatures[1].height);
   assert.ok(signatures[1].brightGreen>signatures[0].brightGreen,`Les filaments ne se distinguent pas : ${JSON.stringify(signatures)}`);
  }
  await page.goto(`http://127.0.0.1:${port}/?organique`);
  await act("[data-bed-ecosystem-open]");
  await act('[data-cutaway-dashboard] [data-bed-panel=reserve]');
  assert.equal(await page.$(`${scope} details, ${scope} [data-bed-soil-products]`),null);
  await act(`${scope} [data-bed-organic-mulch]`);
  const result=`${scope} [data-mulch-potential]`;
  await wait(result);
  const dose=()=>page.$$eval(`${result} [data-element] dd`,nodes=>nodes.map(node=>Number(node.textContent)));
  await act(`::-p-xpath(//dialog[@open]//*[@data-bed-mulch]//label[input[@value='residues']])`);
  assert.deepEqual(await dose(),[8,5,5]);
  await page.focus(`${scope} [data-bed-mulch] input[value="residues"]`);
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(()=>document.querySelector('[data-bed-mulch] input[value="leaves"]')?.checked===true);
  assert.deepEqual(await dose(),[6,3,7]);
  for(const [key,expected] of [["jute",/aucun apport nutritif/i],["chips",/potentiel nutritif non relevé/i],["straw",[2,2,9]],["leaves",[6,3,7]]]){
   const label=`::-p-xpath(//dialog[@open]//*[@data-bed-mulch]//label[input[@value='${key}']])`;
   await act(label);
   if(Array.isArray(expected))assert.deepEqual(await dose(),expected);
   else{assert.match(await page.$eval(result,e=>e.textContent),expected);assert.deepEqual(await dose(),[]);}
  }
  assert.match(await page.$eval(result,e=>e.textContent),/1 couche · 2 m².*Mg non mesuré/s);
  assert.equal(await page.$eval(`${scope} [data-bed-mulch] fieldset`,e=>e.scrollWidth<=e.clientWidth),true);
  assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
  await page.$eval(scope,async e=>{
   e.scrollTop=0;
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  await page.screenshot({path:resolve(output,`${width}-apports-organiques.png`)});
  await act(`${scope} [data-mulch-origin="buy"]`);
  assert.match(await page.$eval('[aria-label="Confirmation du bac"]',e=>e.textContent),/2 m².*10.*N 6, P 3, K 7.*Magnésium non mesuré/s);
  await act('[aria-label="Confirmation du bac"] button:last-child');
  assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
  await act(`${scope} [data-mulch-origin="buy"]`);
  await act('[aria-label="Confirmation du bac"] [data-primary]');
  await wait(`${scope} [data-mulch-current]`);
  const applied=await page.evaluate(()=>window.kqActiveBed.posts);
  assert.equal(applied.length,1);
  assert.equal(applied[0].action,"bed-mulch");
  assert.equal(applied[0].expectedCents,1000);
  await act(`${scope} [data-mulch-nutrients] summary`);
  assert.equal(await page.$eval(`${scope} [data-mulch-progress] [data-element="n"] dd`,e=>e.textContent),"0");
  assert.match(await page.$eval(`${scope} [data-mulch-nutrients]`,e=>e.textContent),/Reste à libérer.*Azote 6/s);
  await page.goto(`http://127.0.0.1:${port}/?trefle`);
  await act("[data-bed-ecosystem-open]");
  await act('[data-cutaway-dashboard] [data-bed-panel=life]');await act(button("Plantes compagnes"));
  await wait(`${scope} [data-bed-companions] select`);
  await page.select(`${scope} [data-bed-companions] select`,"white-clover");
  await wait(`${scope} [data-bed-clover-info]`);
  assert.match(await page.$eval(`${scope} [data-bed-clover-info]`,e=>e.textContent),/partage l’eau.*paille fraîche/s);
  assert.match(await page.$eval(`${scope} [data-bed-companion-plant]`,e=>e.textContent),/Semer.*2,50/);
  await act(`${scope} [data-bed-pick-plant-site]`);await pick();
  await act(`${scope} [data-bed-companion-plant]`);
  await act('[aria-label="Confirmation du bac"] button:last-child');
  assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),0);
  await act(`${scope} [data-bed-companion-plant]`);
  await act('[aria-label="Confirmation du bac"] [data-primary]');
  await wait(`${scope} [data-bed-clover-shade]`);
  assert.equal(await page.$(`${scope} [data-bed-chosen-site]`),null);
  const clover=await page.evaluate(()=>window.kqActiveBed.posts);
  assert.equal(clover.length,1);
  assert.equal(clover[0].species,"white-clover");
  assert.equal(clover[0].container,"bed");
  assert.equal(clover[0].placement.layer,0);
  assert.equal(clover[0].expectedPriceCents,250);
  if(width===390){
   await page.screenshot({path:resolve(output,"390-trefle.png")});
   await page.goto(`http://127.0.0.1:${port}/?trefle&grown`);
   await act("[data-bed-ecosystem-open]");
   await act('[data-cutaway-dashboard] [data-bed-panel=life]');
  await page.select('[data-cutaway-panel=life] select',"companion:8ff37e40-0c44-4d61-9430-f0ea52cb85de");
   await page.screenshot({path:resolve(output,"390-trefle-en-fleurs.png")});
   await act('[data-cutaway-dashboard] [data-bed-panel=life]');await act(button("Plantes compagnes"));await act(button("Couper et laisser"));
   assert.match(await page.$eval('[aria-label="Confirmation du bac"]',e=>e.textContent),/22 points de matière végétale resteront sur le bac/);
   await act('[aria-label="Confirmation du bac"] [data-primary]');
   await page.waitForFunction(()=>document.querySelector('[data-bed-companion-litter]')?.textContent.includes("22 fraîche"));
   assert.equal(await page.evaluate(()=>window.kqActiveBed.posts.length),1);
  }
  assert.deepEqual(errors,[]);
  console.log(`PASS ${width}×${height}: 3 familles en culture active, coût, placement, annulation, confirmation et fiche juvénile ; renfort de 2 m² à 15 €, annulation et place pleine ; nutrition, inoculation unique, et semis de trèfle depuis la coupe`);
  await page.close();
 }
}finally{await browser?.close();await server.close();}
