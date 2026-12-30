import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

/** One browser scenario with real Shell, warehouse and Commerce UI; the API is an isolated fixture. */
export async function auditPostharvestChain({ origin, output, browser, targetId, decoyId }) {
  const target=resolve(output, process.env.KQ_POSTHARVEST_MOTION === '1' ? 'postharvest-motion-chain' : 'postharvest-chain');
  await mkdir(target,{recursive:true});
  const result=[];
  const loic = process.env.KQ_LOIC_CYCLE === "1";
  const guideKey = "kq:sylvain-guide:v1:journey-local-fixture";
  for(const [width,height] of (process.env.KQ_POSTHARVEST_MOTION === '1' ? [[390,844]] : [[320,710],[390,844],[844,390],[1280,900]])){
    const context=await browser.createBrowserContext();
    const page=await context.newPage();
    await page.setCacheEnabled(false);
    const mobile=width<500||width===844;
    await page.setViewport({width,height,hasTouch:mobile,isMobile:mobile,isLandscape:width===844});
    if (loic) await page.evaluateOnNewDocument((key,id)=>{
      if (!sessionStorage.getItem("loic-cycle-fixture")) {
        localStorage.setItem(key,JSON.stringify({mode:"active",completed:["warehouse","install","prepare","supplies","launch","next"],skipped:[],selected:null,cycle:{flowerId:id,steps:["harvest","drying"]}}));
        sessionStorage.setItem("loic-cycle-fixture","ready");
      }
    },guideKey,targetId);
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:process.env.KQ_POSTHARVEST_MOTION === '1' ? 'no-preference' : 'reduce'}]);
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
      if (width === 320) {
        const observations = await page.evaluate(async ({ targetId, decoyId }) => {
          const { readSylvainObservations } = await import('/src/lib/kanab-quest-sylvain-observations.ts');
          const host = document.createElement('section');
          document.body.append(host);
          const a = `<article data-drying-transfer-row="${targetId}" data-drying-balance="ready" data-drying-selected="true"><details open><summary data-sylvain-target="drying-lot-details">Lot A</summary></details></article>`;
          const b = `<article data-active-drying-lot="drying" data-guide-flower-id="${decoyId}">Lot B</article>`;
          const c = '<p data-drying-transfer-confirmed data-guide-flower-id="receipt-other-lot">Lot C transféré</p>';
          const observe = (markup, flowerId = targetId) => {
            host.innerHTML = `<section data-drying-register>${markup}</section>`;
            return readSylvainObservations(host, { flowerId });
          };
          try {
            return {
              alone: observe(a), neighbours: observe(a+b+c), reversed: observe(c+b+a),
              otherError: observe(a+`<p role="alert" data-guide-flower-id="${decoyId}">Erreur du lot B</p>`),
              ownError: observe(a+`<p role="alert" data-guide-flower-id="${targetId}">Place à actualiser pour A</p>`),
              otherPending: observe(a+`<p data-drying-transfer-check data-guide-flower-id="${decoyId}"></p>`),
              ownPending: observe(a+`<p data-drying-transfer-check data-guide-flower-id="${targetId}"></p>`),
              ownReceipt: observe(c+`<p data-drying-transfer-confirmed data-guide-flower-id="${targetId}">A transféré</p>`),
              unknown: observe(a+b+c, 'unidentified-lot'),
              hiddenReceipt: observe(a+`<div hidden><p data-drying-transfer-confirmed data-guide-flower-id="${targetId}"></p></div>`),
              trimBehind: observe(`<p data-guide-trim-flower-id="${decoyId}" data-guide-trim-state="complete"></p><p data-guide-trim-flower-id="${targetId}" data-guide-trim-state="complete"></p>`),
              otherTrim: observe(`<p data-guide-trim-flower-id="${decoyId}" data-guide-trim-state="complete"></p>`),
            };
          } finally { host.remove(); }
        }, { targetId, decoyId });
        for (const name of ['alone','neighbours','reversed','otherError','otherPending','hiddenReceipt']) {
          assert.match(observations[name].hints.drying, /Le lot est prêt/, name);
          assert(!observations[name].achieved.includes('transfer'), name+' does not infer a transfer');
          assert(observations[name].achieved.includes('drying'), name+' keeps the observed lot');
        }
        assert.equal(observations.ownError.hints.drying, 'Place à actualiser pour A');
        assert.match(observations.ownPending.hints.drying, /pas encore confirmé/);
        assert.match(observations.ownReceipt.hints.drying, /transfert est confirmé/);
        assert(observations.ownReceipt.achieved.includes('transfer'));
        assert.match(observations.unknown.hints.drying, /Retrouve le lot suivi/);
        assert(!observations.unknown.achieved.includes('drying') && !observations.unknown.achieved.includes('transfer'));
        assert(observations.trimBehind.achieved.includes('trim'));
        assert(!observations.otherTrim.achieved.includes('trim'));
        checks.push({ label: 'Loïc : 12 états multilot sur le DOM réel', observations });
      }
      const before=await inspect();
      assert.match(await page.$eval(row,node=>node.textContent),/440\s*g/);
      assert.match(await page.$eval(row,node=>node.textContent),/120\s*g/);
      assert.match(await page.$eval(row,node=>node.textContent),/140\s*g/);
      await screen('01-sechoir',row);
      step='refus du serveur puis détour Stockage';
      await tap(row+' [data-drying-transfer]:enabled');
      await page.waitForFunction(()=>[...document.querySelectorAll('[role=alert]')].some(node=>node.textContent.includes('Le lot reste au Séchoir.')),{timeout:30000});
      await wait(row+'[data-drying-balance="blocked"]');
      const refused=await inspect();
      assert.equal(refused.postTransferred,null);
      assert.equal(refused.cashCents,before.cashCents);
      assert.equal(await page.$('[data-drying-transfer-confirmed]'),null);
      if (loic) assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).cycle.transferred ?? false,guideKey),false);
      await screen('02-refus',row);
      assert(await page.$eval(row+" [data-transfer-preview]",preview=>{
        const [plan,surplus]=preview.children;
        return plan.getBoundingClientRect().bottom<=surplus.getBoundingClientRect().top
          && /Surplus : 20\s*g · le lot entier/.test(surplus.textContent);
      }));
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
      const receiptStyle=await page.$eval('[data-postharvest-transfer-receipt]',node=>{
        const css=getComputedStyle(node), status=getComputedStyle(node.querySelector('[data-drying-transfer-confirmed]'));
        return { display:css.display, background:css.backgroundColor, gap:css.gap, statusDisplay:status.display,
          buttonHeight:node.querySelector('button').getBoundingClientRect().height };
      });
      assert.equal(receiptStyle.display,'grid');
      assert.equal(receiptStyle.background,'rgb(220, 231, 206)');
      assert.equal(receiptStyle.gap,'6px');
      assert.equal(receiptStyle.statusDisplay,'flex');
      assert(receiptStyle.buttonHeight>=44);
      checks.push({label:'Styles du reçu local, CSS Module pur',receiptStyle});
      const actionScene = '[data-postharvest-action="transfer"][data-action-phase="confirmed"]';
      if (process.env.KQ_POSTHARVEST_MOTION === '1') {
        const node=await wait(actionScene);
        await node.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
        await page.waitForSelector(actionScene+'[data-motion-state=running]');
        const motion=await page.$eval(actionScene+' [data-action-parcel]',node=>({duration:getComputedStyle(node).animationDuration,play:getComputedStyle(node).animationPlayState}));
        assert.deepEqual(motion,{duration:'0.84s',play:'running'});
        await page.screenshot({path:resolve(target,`${width}-transfer-receipt.png`)});
      }
      if (loic) await page.waitForFunction((key,id)=>{
        const cycle=JSON.parse(localStorage.getItem(key))?.cycle;
        return cycle?.flowerId===id&&cycle.transferred===true&&cycle.steps?.includes("transfer");
      },{timeout:10000},guideKey,targetId);
      if (loic) {
        const status="[data-sylvain-guide] [role=status]";
        await page.waitForFunction(selector=>document.querySelector(selector)?.textContent.includes("Transfert confirmé."),{},status);
        for (const scale of ["150%",""]) {
          await page.evaluate(size=>document.documentElement.style.fontSize=size,scale);
          const fits=await page.$eval(status,node=>{
            const box=node.getBoundingClientRect(),dialogue=node.parentElement.parentElement;
            const story=dialogue.getBoundingClientRect();
            const buttons=[...dialogue.nextElementSibling.querySelectorAll("button")];
            return {visible:box.top>=story.top-1&&box.bottom<=story.bottom+1&&dialogue.scrollTop===0,
              buttons:buttons.every(button=>{const r=button.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;})};
          });
          assert(fits.visible&&fits.buttons,JSON.stringify({width,scale,fits}));
        }
      }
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
      assert.equal(await page.$eval("[data-storage-plan] > h3",title=>title.textContent),"Plan du stockage");
      assert(await page.$$eval("[data-storage-cell-sheet]",sheets=>sheets.every(sheet=>sheet.querySelector("h4"))));
      step='même lot de la conservation au Commerce puis retour';
      await page.evaluate(()=>window.__postharvest.completeCuringAndJury());
      await tap('[aria-label="Actualiser le stockage"]:enabled');
      await tap(stock+' [data-open-commerce]:enabled');
      const commerce=`[data-commerce-flower="${targetId}"][data-commerce-lot="raw:${targetId}"]`;
      await wait(commerce);
      assert.match(await page.$eval(commerce+' [data-commerce-preparation]',node=>node.textContent),/120\s*g/);
      assert.match(await page.$eval(commerce+' [data-commerce-preparation] header',node=>node.textContent),/Qualité actuelle : 9(?:,0)?\s*\/\s*10/);
      await screen('05-commerce',commerce+' [data-commerce-preparation] header');
      await page.focus("#commerce-step-title");
      await page.keyboard.down("Shift");
      await page.keyboard.press("Tab");
      await page.keyboard.up("Shift");
      const back=await page.$eval("[data-commerce-flow-back]",button=>{
        const bar=document.querySelector("[data-kq-section-header]").getBoundingClientRect();
        const rect=button.getBoundingClientRect();
        return {focused:button.matches(":focus-visible"),clearance:rect.top-bar.bottom,
          height:rect.height,hit:button.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2))};
      });
      assert(back.focused&&back.clearance>=0&&back.height>=44&&back.hit,JSON.stringify({width,back}));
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
