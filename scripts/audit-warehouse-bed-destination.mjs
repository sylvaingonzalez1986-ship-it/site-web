import {readFile, writeFile, mkdir} from "node:fs/promises";
import {resolve} from "node:path";
const original = await readFile("scripts/audit-warehouse-pilotage.mjs","utf8");
const pos=original.indexOf("if (preview) {\n  console.log('Soins manuels");
if(pos<0) throw new Error("Missing fixture boundary");
const adapter=original.slice(0,pos)
 .replace("'draftOwnerId={\"warehouse-pilotage-\"+query.get(\"scenario\")}'","'workspaceNavigation draftOwnerId={\"warehouse-pilotage-\"+query.get(\"scenario\")}'")
 .replace("buddieCode:'HH2026-002'},","buddieCode:'HH2026-002',optionCodes:['SIM-SUBSTRATE-02']},")
 .replace('workspaceNavigation draftOwnerId={"warehouse-pilotage-"+query.get("scenario")}', 'workspaceNavigation initialZoneId={query.get("zone")} draftOwnerId={"warehouse-pilotage-"+query.get("scenario")}')
 .replace("optionCodes:['SIM-SUBSTRATE-02']},", "optionCodes:[query.has('wood')?'SIM-SUBSTRATE-01':'SIM-SUBSTRATE-02']},")
 .replace("return Response.json(result.body,{status:result.status,headers:", "const body=result.body; if(result.status===200)body.network={stations:[],zones:[],cycles:[],history:[],nutritionStock:{'WAREHOUSE-NUTRITION-BASE':40},...(body.network??{})}; return Response.json(body,{status:result.status,headers:")
 .replace("window.fetch=async(url,init={})=>{","window.fetch=async(url,init={})=>{\n      if(String(url).includes('/warehouse/medium')) return Response.json({zones: [], inventory:{}, rules:{ingredients:{}}, livingSoil:{beds:{}}});");
const path=resolve("scripts/.kq-legacy-transition-adapter.mjs");
await writeFile(path,adapter+"\nexport {server,carePreview,origin};\n");
const {server,carePreview,origin}=await import(path);
const {default: puppeteer}=await import('puppeteer-core');
const {default: assert}=await import('node:assert/strict');
const out=resolve("output/kq-bac-transition");
await mkdir(out,{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const visible=async(page,sel)=>page.$eval(sel,el=>!!el.getClientRects().length).catch(()=>false);
const activate=async(page,sel,touch=true)=>{
  const e=await page.waitForSelector(sel,{visible:true,timeout:14000});
  if(touch)await e.tap();else{await e.focus();await page.keyboard.press("Enter");}
};
const openBed=async(page,touch=true)=>{
  try{
    await activate(page,'button[data-plan-crop-hit="starter"]',touch);
  }catch(error){
    const details='[data-plan-access-list]';
    console.log("Fallback liste",await page.evaluate(()=>[...document.querySelectorAll('[data-grow-pick]')].map(e=>[e.dataset.growPick,e.textContent])));
    await activate(page,details+' > summary',touch);
    await activate(page,details+' button[data-grow-pick="starter"]',touch);
  }
};

try{
 const c=await browser.createBrowserContext(), p=await c.newPage(), errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 await p.goto(origin+'/?compact&scenario=manuel',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('[data-warehouse-plan-first]');
 await openBed(p);
 await p.waitForSelector('[data-plan-care="starter"][open]');
 assert(!(await visible(p,'[data-warehouse-bed-upgrade]')));
 assert.equal(await p.evaluate(()=>window.__requests.length),0);
 await p.goto(origin+'/?compact&scenario=installation',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('[data-warehouse-plan-first]');
 await openBed(p);
 await p.waitForSelector('[data-warehouse-zone-menu][open] [data-warehouse-bed-upgrade]');
 assert.equal(await p.$eval("[data-warehouse-zone-menu][open] details",e=>e.open),false);
 await p.screenshot({path:resolve(out,'transition-action-390.png')});
 await activate(p,'[data-warehouse-bed-upgrade]:enabled');
 const review='[data-warehouse-plan-review]';
 await p.waitForSelector(review,{visible:true});
 assert.equal(await p.evaluate(()=>window.__requests.length),0);
 assert.equal(await p.evaluate(()=>window.__snapshot.state.zones.find(z=>z.id==='starter').optionCodes[0]),'SIM-SUBSTRATE-02');
 await p.screenshot({path:resolve(out,'transition-devis-390.png')});
 await activate(p,review+' button[data-warehouse-action="save"]:enabled');
 await p.waitForFunction(()=>window.__snapshot.state.zones.find(z=>z.id==='starter').optionCodes.includes('SIM-SUBSTRATE-01'));
 await p.waitForSelector('[data-living-bed="starter"]',{visible:true});
 assert.equal(await p.evaluate(()=>window.__requests.length),1);
 for(const [suffix, expected] of [
   ['scenario=manuel', '[data-plan-care="starter"][open]'],
   ['scenario=installation', '[data-warehouse-zone-menu][open] [data-warehouse-bed-upgrade]'],
   ['scenario=installation&wood', '[data-app-dialog][open] [data-living-bed="starter"]'],
 ]) {
   await p.goto(origin+'/?compact&zone=starter&'+suffix,{waitUntil:'domcontentloaded'});
   await p.waitForSelector(expected,{visible:true,timeout:14000});
   assert.equal(await p.evaluate(()=>window.__requests.length),0);
   console.log('Lien direct au bac : '+suffix+' → '+expected);
 }
 assert.deepEqual(errors,[]);
 console.log('390 : culture active sans demande de changement ; bac libéré avec option de transition ; devis sans débit ; après validation, bac bois installé et préparation ouverte.');
 await c.close();
}finally{await browser.close();await server.close();await carePreview?.close();}
