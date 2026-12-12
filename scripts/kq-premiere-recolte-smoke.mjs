/** Opens only the static private fixture, never the deployed game. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import puppeteer from "puppeteer-core";
const origin = new URL(process.argv[2] ?? "http://127.0.0.1:3833");
assert.equal(origin.hostname,"127.0.0.1");
const evidence = "output/premiere-recolte-smoke";
await mkdir(evidence,{recursive:true});
const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox"]});
const result=[];
try{
 for(const [width,height] of [[320,740],[390,844],[667,375],[844,390],[1440,900]]){
  const page=await browser.newPage(),errors=[],missing=[],outside=[];
  await page.setViewport({width,height,hasTouch:width<1000,isMobile:width<1000});
  await page.setRequestInterception(true);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",response=>{if(response.status()>=400)missing.push(response.url())});
  page.on("request",r=>{if(r.url().startsWith(origin.origin+"/")||r.url().startsWith("data:")||r.url().startsWith("blob:"))void r.continue();else{outside.push(r.url());void r.abort()}});
  const load=async path=>page.goto(new URL(path,origin).href,{waitUntil:"domcontentloaded",timeout:60000});
  await load("/");
  assert.equal(await page.$$eval(".scenarios .cta",links=>links.length),3);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.screenshot({path:`${evidence}/accueil-${width}.png`,fullPage:true});
  await load("/vente/");
  await page.waitForSelector("[data-commerce-sale-receipt]",{visible:true,timeout:6000});
  await page.tap("[data-commerce-outlook] summary");
  assert.equal(await page.$$eval("[data-commerce-outlook][open] a",links=>links.length),3);
  await page.$eval("[data-commerce-sale-receipt]",e=>e.scrollIntoView({block:"start"}));
  await page.screenshot({path:`${evidence}/vente-${width}.png`,fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await load("/bac-vivant/");
  await page.waitForSelector("[data-bed-aquarium]");
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await load("/premier-bac/");
  assert.notEqual(await page.title(),"Error response");
  assert.deepEqual(errors,[]);
  assert.deepEqual(outside,[]);
  assert.deepEqual(missing,[]);
  result.push([width,height]);await page.close();
 }
 const sale=await browser.newPage();
 sale.setDefaultTimeout(7500);
 await sale.setViewport({width:667,height:375,hasTouch:true,isMobile:true});
 const missingSale=[], outsideSale=[];
 await sale.setRequestInterception(true);
 sale.on("request",r=>{if(r.url().startsWith(origin.origin+"/")||r.url().startsWith("data:"))void r.continue();else{outsideSale.push(r.url());void r.abort()}});
 sale.on("response",response=>{if(response.status()>=400)missingSale.push(response.url())});
 const saleControl=async selector=>(await sale.waitForSelector(selector,{visible:true})).click();
 const saleButton=async label=>{const el=await sale.evaluateHandle(t=>[...document.querySelectorAll("button")].find(b=>b.textContent.trim()===t&&b.offsetHeight&&!b.disabled),label);assert(el.asElement(),label);await el.asElement().click();};
 await sale.goto(new URL("/vente/?vendre",origin).href,{waitUntil:"domcontentloaded",timeout:60000});
 await saleControl('[aria-label="Tes lots"] button');
 await saleControl('[aria-label="Voir l’offre Grossistes"]');
 await saleButton("Voir le montant net");
 await sale.waitForSelector("dialog[open]");
 assert.equal(await sale.evaluate(()=>window.posts.filter(b=>b.action==="sell").length),0);
 await saleButton("Confirmer");
 await sale.waitForSelector("[data-commerce-sale-receipt]",{visible:true});
 assert.equal(await sale.evaluate(()=>window.posts.filter(b=>b.action==="sell").length),1);
 assert.deepEqual(outsideSale,[]);
 assert.deepEqual(missingSale,[]);
 console.log(JSON.stringify({formats:result,errorCount:0,externalRequests:0,missing:0,saleConfirmedOnce:true}));
} catch(error){console.error(result);throw error}
finally{await browser.close()}
