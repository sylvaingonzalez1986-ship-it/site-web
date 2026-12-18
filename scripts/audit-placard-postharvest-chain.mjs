import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

/** One browser scenario with real Shell, warehouse and Commerce UI; the API is an isolated fixture. */
export async function auditPostharvestChain({ origin, output, browser, targetId, decoyId }) {
  const target=resolve(output,'postharvest-chain');
  await mkdir(target,{recursive:true});
  const result=[];
  const loic = process.env.KQ_LOIC_CYCLE === "1";
  const guideKey = "kq:sylvain-guide:v1:journey-local-fixture";
  for(const [width,height] of [[320,710],[390,844],[1280,900]]){
    const context=await browser.createBrowserContext();
    const page=await context.newPage();
    await page.setCacheEnabled(false);
    const mobile=width<500;
    await page.setViewport({width,height,hasTouch:mobile,isMobile:mobile});
    if (loic) await page.evaluateOnNewDocument((key,id)=>{
      if (!sessionStorage.getItem("loic-cycle-fixture")) {
        localStorage.setItem(key,JSON.stringify({mode:"active",completed:["warehouse","install","prepare","supplies","launch","next"],skipped:[],selected:null,cycle:{flowerId:id,steps:["harvest","drying"]}}));
        sessionStorage.setItem("loic-cycle-fixture","ready");
      }
    },guideKey,targetId);
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
    const forbidden=[],errors=[],checks=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.setRequestInterception(true);
    page.on('request',request=>{
      if(request.url().startsWith('data:')||request.url().startsWith('blob:'))return void request.continue();
      const url=new URL(request.url());
      if(url.origin!==origin||url.pathname.startsWith('/api/')){forbidden.push(request.url());return void request.abort();}
      return void request.continue();
    });
    let step='ouvrir le Séchoir';
    const wait=selector=>page.waitForSelector(selector,{visible:true,timeout:75000});
    const tap=async selector=>{
      const button=await wait(selector);
      await button.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
      if(mobile) await button.tap();
      else { await button.focus(); await page.keyboard.press("Enter"); }
      await button.dispose();
    };
    const screen=async(label,selector)=>{
      const element=await wait(selector);
      await element.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' fits the viewport');
      await page.screenshot({path:resolve(target,`${width}-${label}.png`)});
      checks.push({label,selector,url:page.url()});
      await element.dispose();
    };
    const inspect=()=>page.evaluate(()=>window.__postharvest.inspect());
    const row=`[data-drying-transfer-row="${targetId}"][data-drying-selected="true"]`;
    const stock=`[data-conservation-lot="${targetId}"][data-selected="true"]`;
    try {
      await page.goto(`${origin}/arene/placard?scenario=postharvest-chain&view=workshop&section=drying&flower=${targetId}`,{waitUntil:'domcontentloaded'});
      await wait(row+' [data-drying-transfer]:enabled');
      const before=await inspect();
      assert.match(await page.$eval(row,node=>node.textContent),/440\s*g/);
      assert.match(await page.$eval(row,node=>node.textContent),/120\s*g/);
      assert.match(await page.$eval(row,node=>node.textContent),/140\s*g/);
      await screen('01-sechoir',row);
      step='refus du serveur puis détour Stockage';
      await tap(row+' [data-drying-transfer]:enabled');
      await page.waitForFunction(()=>[...document.querySelectorAll('[role=alert]')].some(node=>node.textContent.includes('Le lot reste au Séchoir.')),{timeout:8000});
      await wait(row+'[data-drying-balance="blocked"]');
      const refused=await inspect();
      assert.equal(refused.postTransferred,null);
      assert.equal(refused.cashCents,before.cashCents);
      assert.equal(await page.$('[data-drying-transfer-confirmed]'),null);
      if (loic) assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).cycle.transferred ?? false,guideKey),false);
      await screen('02-refus',row);
      await tap(row+' [data-drying-open-storage]:enabled');
      await wait('[data-return-drying-lot]');
      assert.equal(new URL(page.url()).searchParams.get('capacityFor'),targetId);
      assert.equal(await page.$(`[data-conservation-lot="${targetId}"]`),null);
      await screen('03-place-stockage','[data-return-drying-lot]');
      step='revenir au même lot et confirmer le transfert';
      // Make room as if another activity freed it. No fabricated purchase or debit.
      await page.evaluate(()=>window.__postharvest.increaseCapacity());
      await tap('[data-return-drying-lot]');
      await wait(row+' [data-drying-transfer]:enabled');
      assert.equal(new URL(page.url()).searchParams.get('flower'),targetId);
      const transferButton = await wait(row+' [data-drying-transfer]:enabled');
      await transferButton.evaluate(button=>{button.click();button.click();});
      await transferButton.dispose();
      await wait('[data-drying-transfer-confirmed]');
      if (loic) await page.waitForFunction((key,id)=>{
        const cycle=JSON.parse(localStorage.getItem(key))?.cycle;
        return cycle?.flowerId===id&&cycle.transferred===true&&cycle.steps?.includes("transfer");
      },{timeout:10000},guideKey,targetId);
      const receipt=(await inspect()).postTransferred;
      assert.deepEqual({flowerId:receipt.flowerId,units:receipt.units},{flowerId:targetId,units:1200});
      assert.equal(await page.$(row),null);
      await tap(`[data-drying-see-received="${targetId}"]`);
      await wait(stock);
      assert.equal(await page.$$eval('[data-conservation-lot][data-selected]',nodes=>nodes.length),1);
      assert.equal(await page.$(`[data-conservation-lot="${decoyId}"][data-selected]`),null);
      assert.match(await page.$eval(stock+' [data-kq-storage-transfer-history]',node=>node.textContent),/120\s*g/);
      assert.equal(await page.$(stock+' [data-open-commerce]'),null);
      await screen('04-affinage',stock+' [data-kq-storage-transfer-history]');
      step='même lot de la conservation au Commerce puis retour';
      await page.evaluate(()=>window.__postharvest.completeCuringAndJury());
      await tap('[aria-label="Actualiser le stockage"]:enabled');
      await tap(stock+' [data-open-commerce]:enabled');
      const commerce=`[data-commerce-flower="${targetId}"][data-commerce-lot="raw:${targetId}"]`;
      await wait(commerce);
      assert.match(await page.$eval(commerce+' [data-commerce-preparation]',node=>node.textContent),/120\s*g/);
      assert.match(await page.$eval(commerce+' [data-commerce-preparation] header',node=>node.textContent),/Qualité actuelle : 9(?:,0)?\s*\/\s*10/);
      await screen('05-commerce',commerce+' [data-commerce-preparation] header');
      await tap('[data-placard-back="workshop"]');
      await wait(stock);
      assert.equal(new URL(page.url()).searchParams.get('flower'),targetId);
      await screen('06-retour',stock);
      if (loic) {
        const cycle=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).cycle,guideKey);
        assert.equal(cycle.flowerId,targetId);
        assert.equal(cycle.transferred,true);
        assert.equal(cycle.sold,undefined); // A view/offer is not a sale.
      }
      const writes=await page.evaluate(()=>window.__calls.filter(call=>call.method!=='GET'));
      assert.deepEqual(writes.map(call=>call.body),Array.from({length:2},()=>({action:'transfer-dried',flowerId:targetId})));
      assert.equal((await inspect()).cashCents,before.cashCents);
      assert.deepEqual(await page.evaluate(()=>window.__unexpected),[]);
      assert.deepEqual(errors,[]);
      assert.deepEqual(forbidden,[]);
      result.push({width,height,flowerId:targetId,units:1200,cashBefore:before.cashCents,cashAfter:(await inspect()).cashCents,writes,checks});
      console.log(width+' px : refus → place → même lot → transfert → Commerce → retour confirmé');
    }catch(error){
      await page.screenshot({path:resolve(target,`${width}-echec.png`)}).catch(()=>{});
      await writeFile(resolve(target,`${width}-echec.json`),JSON.stringify({step,error:String(error),errors,forbidden,checks,witness:await inspect().catch(()=>null)},null,2));
      throw new Error(`${width} px : ${step}`,{cause:error});
    }finally{await context.close();}
  }
  await writeFile(resolve(target,'rapport.json'),JSON.stringify(result,null,2));
}
