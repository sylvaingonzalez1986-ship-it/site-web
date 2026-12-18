import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { auditStorageCapacity } from './test-placard-storage-capacity.mjs';

export async function auditCheckoutSql({ origin, output, browser }) {
 const target=resolve(output,'checkout-sql');
 await mkdir(target,{recursive:true});
 await auditStorageCapacity({checkout:async({flower,handle,inspect,calls,migration})=>{
  const context=await browser.createBrowserContext(), page=await context.newPage();
  const errors=[], blocked=[];
  const loic = process.env.KQ_LOIC_CYCLE === "1";
  const guideKey = "kq:sylvain-guide:v1:journey-local-fixture";
  if(loic) await page.evaluateOnNewDocument((key,id)=>{
   localStorage.setItem(key,JSON.stringify({mode:"active",completed:["warehouse","install","prepare","supplies","launch","next"],skipped:[],selected:null,cycle:{flowerId:id,transferred:true,steps:["harvest","drying","transfer","storage"]}}));
  },guideKey,flower);
  await page.setCacheEnabled(false);
  await page.setViewport({width:390,height:844,hasTouch:true,isMobile:true});
  await page.setRequestInterception(true);
  page.on('pageerror',error=>errors.push(String(error)));
  page.on('request',req=>{
   const url=new URL(req.url());
   if (url.protocol==='data:'||url.protocol==='blob:'||(url.origin===origin&&!url.pathname.startsWith('/api/'))) return void req.continue();
   blocked.push(req.url()); return void req.abort();
  });
  await page.exposeFunction('__checkoutSql',handle);
  const wait=selector=>page.waitForSelector(selector,{visible:true,timeout:loic?75000:14000});
  const press=async handle=>{
   await handle.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await handle.tap(); await handle.dispose();
  };
  const tap=async selector=>press(await wait(selector));
  const text=async (selector,label)=>press((await page.waitForFunction((s,l)=>[...document.querySelectorAll(s)].find(node=>!node.disabled&&node.getClientRects().length&&node.textContent.trim().startsWith(l)),{timeout:10000},selector,label)).asElement());
  const shot=async label=>page.screenshot({path:resolve(target,label+'.png')});
  const row=`[data-commerce-flower="${flower}"]`, dialog='dialog[open]', button=dialog+' button';
  let step='ouverture Commerce';
  try {
   const before=await inspect();
   await page.goto(`${origin}/arene/placard?scenario=checkout-sql&view=market&section=sales&flower=${flower}`,{waitUntil:'domcontentloaded'});
   await wait(row+' [data-commerce-preparation]');
   step='préparation';
   await tap(`[data-prepare-lot="${flower}"]:enabled`);
   await text(button,'Confirmer');
   await wait('[data-sales-channel="wholesale"] button');
   const prepared=await inspect();
   assert.equal(prepared.state.cashCents,before.state.cashCents);
   assert.equal(prepared.state.lots[0].state.capacity.totalUnits,1200);
   assert.equal(calls.find(c=>c.action==='prepare').payload.flowerId,flower);
   step='devis de 40 g';
   await tap('[data-sales-channel="wholesale"] button');
   const input=await wait('#kq-sale-quantity');await input.focus();await input.dispose();
   await page.keyboard.down('Control');await page.keyboard.press('a');await page.keyboard.up('Control');await page.keyboard.type('40');
   await tap('[data-sale-review]:enabled');
   await wait(dialog);
   await text(button,'Confirmer');
   step='refus du devis expiré';
   await page.waitForFunction(()=>document.querySelector('dialog[open]')?.textContent.includes('Recalculer l’offre'),{timeout:10000});
   const refused=await inspect();
   assert.equal(refused.state.cashCents,before.state.cashCents);
   assert.deepEqual(refused.receipts,[]);
   if(loic) assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).cycle.sold ?? false,guideKey),false);
   assert.equal(refused.state.lots[0].state.capacity.totalUnits,1200);
   await shot('01-devis-expire');
   await text(button,'Recalculer l’offre');await wait(dialog);
   const quoted=[...calls].reverse().find(c=>c.action==='quote').payload;
   const cash=cents=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(cents/100);
   const normalize=s=>s.replace(/\s/g,'');
   const offerText=await page.$eval(dialog,el=>el.textContent);
   assert(normalize(offerText).includes(normalize(cash(quoted.netPayoutCents))));
   await shot('02-devis-valide');
   await text(button,'Confirmer');
   step='reçu et rapprochement avec PGlite';
   await wait('[data-commerce-sale-receipt]');
   if(loic) await page.waitForFunction((key,id)=>{
    const cycle=JSON.parse(localStorage.getItem(key))?.cycle;
    return cycle?.flowerId===id&&cycle.sold===true&&cycle.steps?.includes("sale");
   },{timeout:10000},guideKey,flower);
   const sold=await inspect();
   const sale=calls.filter(c=>c.action==='sell'&&c.status===200);
   assert.equal(sale.length,1);
   const receipt=sale[0].payload;
   assert.deepEqual([receipt.flowerId,receipt.units,receipt.netPayoutCents],[flower,400,quoted.netPayoutCents]);
   assert.deepEqual(sold.receipts,[{flower_id:flower,grams:40,cash_after_cents:sold.state.cashCents,vat_cents:quoted.vatCents}]);
   assert.equal(sold.state.cashCents-before.state.cashCents,quoted.netPayoutCents);
   assert.equal(sold.state.lots[0].state.capacity.totalUnits,800);
   const receiptText=await page.$eval('[data-commerce-sale-receipt]',el=>el.textContent);
   assert.match(receiptText,/40\s*g vendus/);
   assert(normalize(receiptText).includes(normalize(cash(quoted.netPayoutCents))));
   await shot('03-recu');
   step='réouverture du même lot';
   await text('[data-commerce-sale-receipt] button','Vendre le reste');
   const same=await wait(row);
   assert.match(await same.evaluate(el=>el.textContent),/80\s*g/);await same.dispose();
   await shot('04-meme-lot');
   assert.deepEqual((await inspect()).receipts,sold.receipts);
   assert.deepEqual(calls.filter(c=>c.action==='sell').map(c=>c.status),[409,200]);
   assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
   const proof={viewport:[390,844],flower,migration,preparedUnits:1200,refusedBeforeSecondQuote:refused.receipts.length===0,
    grossCents:quoted.offer.payoutCents,vatCents:quoted.vatCents,quotedNetCents:quoted.netPayoutCents,receiptNetCents:receipt.netPayoutCents,cashBefore:before.state.cashCents,
    cashAfter:sold.state.cashCents,remainingUnits:800,persistedReceipts:sold.receipts};
   console.log(JSON.stringify(proof));await writeFile(resolve(target,'preuve.json'),JSON.stringify(proof,null,2));
  }catch(error){
   await shot('echec').catch(()=>{});
   await writeFile(resolve(target,'echec.json'),JSON.stringify({step,error:String(error),calls,errors,blocked},null,2));
   throw new Error('Checkout SQL : '+step,{cause:error});
  }finally{await context.close();}
 }});
}
