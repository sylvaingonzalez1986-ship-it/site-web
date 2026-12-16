import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import puppeteer from "puppeteer-core";
import { Launcher } from "chrome-launcher";

const origin = new URL(process.env.SHOP_AUDIT_ORIGIN ?? "http://127.0.0.1:3470");
assert(["127.0.0.1","localhost"].includes(origin.hostname), "Local shop fixture only");
const captureDir = process.env.SHOP_AUDIT_OUTPUT ?? "output/shop-tasting-invite";
await mkdir(captureDir,{recursive:true});
const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH || Launcher.getInstallations()[0],headless:true,args:["--no-sandbox","--disable-gpu"]});
const results=[];
try {
  const page=await browser.newPage();
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(45000);
  await page.goto(origin.origin+"/age-gate?next=%2Fboutique");
  const eligible = await page.evaluate(async ()=>(await fetch("/api/age-gate/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({confirmed:true})})).ok);
  assert(eligible,"Local fixture opt-in succeeds");
  await page.browserContext().setCookie({
    name:"lcb_cookie_consent", path:"/", domain:origin.hostname,
    value:encodeURIComponent(Buffer.from(JSON.stringify({version:1,categories:{necessary:true,analytics:false,marketing:false},updatedAt:new Date().toISOString()})).toString("base64")),
  });
  const card="[data-market-tasting-invite]";
  for (const [width,height] of [[320,640],[390,844],[1440,900]]) {
    await page.setViewport({width,height,isMobile:width<600,hasTouch:width<600});
    const response=await page.goto(origin.origin+"/boutique",{waitUntil:"domcontentloaded",timeout:120000});
    assert.equal(response.status(),200);
    await page.waitForSelector(card,{visible:true});
    await page.waitForSelector("h1",{visible:true});
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForFunction(selector=>{
      const image=document.querySelector(selector+" img");
      return image?.complete && image.naturalWidth>0 && (image.getAttribute("src")||"").includes("tasting-start.png");
    },{},card);
    const geometry=await page.$eval(card,el=>{
      const c=el.getBoundingClientRect(), l=el.querySelector("a"), box=l.getBoundingClientRect();
      return {unique:document.querySelectorAll("[data-market-tasting-invite]").length,
        noClipping:c.left>=0 && c.right<=innerWidth+1 && el.scrollWidth<=el.clientWidth+1,
        touchHeight: box.height,
        title:el.querySelector("h2").textContent.replace(/\s+/g," "),
        href:l.getAttribute("href")};
    });
    assert.equal(geometry.unique,1);
    assert.equal(geometry.noClipping,true);
    assert(geometry.touchHeight>=44);
    assert.equal(geometry.href,"/arene/carnet/regular");
    assert.match(await page.$eval(card+" a",a=>a.textContent),/Noter une fleur/);
    assert.match(await page.$eval(card,element=>element.textContent),/fleur achetée dans « Mes dégustations »/);
    assert.equal(geometry.title,"Vous avez goûté nos fleurs ?");
    if(width===390) {
      const captureHeight=await page.$eval(card,el=>Math.ceil(el.getBoundingClientRect().bottom+scrollY+14));
      await page.screenshot({path:captureDir+"/marche-carnet-390.png",clip:{x:0,y:0,width:390,height:captureHeight}});
      // Record the real link activation without accessing a customer account or writing an opinion.
      await page.setRequestInterception(true);
      const notebookHref = origin.origin+"/arene/carnet/regular";
      page.on("request",async request=>{
        if (request.url()===notebookHref && request.isNavigationRequest()) return request.respond({status:200,contentType:"text/html",body:"<title>Destination fixture</title>"});
        if(new URL(request.url()).pathname==="/arene/carnet/regular") return request.respond({status:200,contentType:"text/html",body:"<title>Destination fixture</title>"});
        return request.continue();
      });
      const opensNotebook=page.waitForRequest(request=>new URL(request.url()).pathname==="/arene/carnet/regular");
      await page.tap(card+" a");
      await opensNotebook;
      await page.waitForFunction(()=>location.pathname==="/arene/carnet/regular",{timeout:45000});
      await page.goBack();
      await page.waitForSelector(card,{visible:true});
    }
    results.push({width,height,...geometry});
  }
  assert.deepEqual(errors,[]);
  await writeFile(captureDir+"/report.json",JSON.stringify({results,notebook:true,errors},null,2));
  console.log(JSON.stringify({results,notebook:true,errors}));
} finally { await browser.close(); }
