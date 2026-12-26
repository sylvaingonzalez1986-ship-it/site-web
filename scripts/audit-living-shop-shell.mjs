/** Real PlacardPlayerShell, direct commerce entry, simulated read-only API. */
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
const base=readFileSync(new URL("./audit-kq-tour-shell-direct.mjs",import.meta.url),"utf8");
const code=base.replace("'output/commercial-prospecting-visual'","'output/living-shop'")
 .replace("createKqOperationsLesson,applyKqOperationsRequest}","createKqOperationsLesson,applyKqOperationsRequest,getKqOperationsCommerce}")
 .replace("let lesson=createKqOperationsLesson('market');window.requests=[];",`let lesson=createKqOperationsLesson('market');
 const execute=body=>{const r=applyKqOperationsRequest(lesson,{path:'/api/arena/placard/commerce',method:'POST',body});lesson=r.state;return r.payload};
 const command=(command,payload)=>execute({action:'online',command,payload});
 const raw=getKqOperationsCommerce(lesson).rawLots[0];
 execute({action:'prepare',flowerId:raw.flowerId,route:'raw',expectedCostCents:raw.options.find(row=>row.route==='raw').market.processingCostCents});
 const stock=lesson.trial.commerce.stocks[0];
 command('buy-packaging',{code:'kraft-5',quantity:24});
 command('create-listing',{stockId:stock.id,formatGrams:5,packagingCode:'kraft-5',packets:24,packetPriceCents:913});
 command('advance-online-time',{hours:6});
 window.snapshot=()=>structuredClone(getKqOperationsCommerce(lesson));window.requests=[];`)
 .replace("localStorage.setItem('kq:beta-notice:dismissed:v1','1');","localStorage.setItem('kq:beta-notice:dismissed:v1','1');localStorage.setItem('kanab-quest.language.v1','fr');")
 .replace("?owner=fixture-direct-final&view=market&section=prospecting&tour=tour-rennes","?owner=fixture-living-shop&view=market&section=overview")
 .replace("await page.waitForSelector('[data-selected-tour=\"tour-rennes\"] [data-tour-visual-receipt]',{visible:true});", "await page.waitForSelector('[data-living-shop]',{visible:true});")
 .replace("const receipt=await page.$eval('[data-tour-visual-receipt]',el=>({label:el.innerText,link:el.querySelector('a').getAttribute('href'),w:el.getBoundingClientRect().width}));","const receipt=await page.$eval('[data-living-shop]',el=>({label:el.innerText,listing:el.querySelector('[data-living-listing]')?.dataset.livingListing,w:el.getBoundingClientRect().width}));")
 .replace("assert.equal(receipt.link,'/arene/placard?view=market&section=sales&contact=rennes%3A1');","assert.equal(receipt.listing,await page.evaluate(()=>window.snapshot().online.listings[0].id));")
 .replace("await page.screenshot({path:resolve(output,'shell-receipt-390.png')});","await page.$eval('[data-living-shop]',e=>e.scrollIntoView({block:'center',behavior:'instant'}));await page.screenshot({path:resolve(output,'shell-shop-390.png')});")
 .replace("'shell-direct.json'","'shell-shop-direct.json'");
const run=spawnSync(process.execPath,['--input-type=module'],{input:code,stdio:['pipe','inherit','inherit'],env:{...process.env,KQ_TOUR_RETURN_PORT:'3585'}});
if(run.error)throw run.error;process.exitCode=run.status??1;
