/** Same first journey on the packaged preview, not on a production account. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Launcher } from "chrome-launcher";
import puppeteer from "puppeteer-core";

const origin=process.env.KQ_TARGET??'http://127.0.0.1:3797';
const size=process.env.KQ_SCREEN?.split('x').map(Number)??[844,390];
const touch=size[0]<1024;
const out=resolve('output/estran-review/assembled');
await mkdir(out,{recursive:true});
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage();
const blocked=[],outside=[],errors=[],missing=[],checks=[];
page.on('pageerror',err=>errors.push(err.message));
page.on('response',r=>{if(r.status()>=400) missing.push([r.status(),new URL(r.url()).pathname]);});
await page.setRequestInterception(true);
page.on('request',req=>{
 const url=new URL(req.url());
 if(['data:','blob:'].includes(url.protocol))return void req.continue();
 if(url.origin!==origin){outside.push(url.origin);return void req.abort();}
 if(process.env.KQ_BLOCK==='1'&&/\/placard\/ui\/(?:control-|panel-)/.test(url.pathname)){blocked.push(url.pathname);return void req.abort();}
 void req.continue();
});
await page.setViewport({width:size[0],height:size[1],hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
page.setDefaultTimeout(40_000);
const screenshot=async id=>page.screenshot({path:resolve(out,`${process.env.KQ_EDITION??'apres'}-${size[0]}-${id}.png`)});
const press=async(sel)=>{
 const h=await page.waitForSelector(sel,{visible:true});
 await h.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
 if(touch)await h.tap({offset:{x:4,y:4}});
 else {await h.focus();await page.keyboard.press('Enter');}
};
try{
 await page.goto(origin+'/arene/placard/?compact&cultures&twoStocks',{waitUntil:'domcontentloaded',timeout:85000});
 await page.waitForSelector('canvas[data-village-ready="true"]');
 await page.waitForSelector('[data-village-activity-state="ready"]');
 const free=await page.$('[data-sylvain-control="off"]');
 if(free&&await free.isVisible())await press('[data-sylvain-control="off"]');
 await screenshot('quartier');
 await press('[data-village-building="warehouse"]');
 await page.waitForSelector('#village-building-activities[data-building="warehouse"]');
 await press('#village-building-activities a[href="/arene/placard?view=workshop"]');
 await page.waitForSelector('[data-warehouse-v4]',{visible:true});
 const guide=await page.$('[data-kq-guide-close]');
 if(guide&&await guide.isVisible())await press('[data-kq-guide-close]');
 await screenshot('entrepot');
 checks.push('Quartier → Ferme → Entrepôt');
 const crop='[data-plan-crop-hit="starter"]';
 await press(crop);
 await press('[data-zone-soil="starter"]');
 await page.waitForSelector('[data-bed-aquarium-entry] [data-bed-aquarium]',{visible:true});
 await page.waitForSelector('[data-bed-aquarium],[data-live-roots]');
 await page.waitForSelector('[data-live-worms]');
 await screenshot('bac');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
 await page.waitForFunction(()=>document.querySelector('[data-bed-aquarium] svg')?.animationsPaused());
 checks.push('Bac vivant ouvert, vers visibles, sans débordement, pause en mouvement réduit');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({size,checks,blocked,missing,outside,errors}));
} catch(e) {
 console.error(JSON.stringify({size,checks,blocked,missing,outside,errors,detail:await page.evaluate(()=>({p:location.pathname+location.search,visible:[...document.querySelectorAll('button,a,summary')].filter(k=>k.checkVisibility()).map(k=>[k.textContent.trim(),[...k.attributes].filter(x=>x.name.startsWith('data-')).map(x=>x.name+'='+x.value)]).slice(0,55)}))}));
 throw e;
} finally {
 await writeFile(resolve(out,`checks-${size[0]}.json`),JSON.stringify({size,checks,blocked,missing,outside,errors},null,2));
 await browser.close();
}
