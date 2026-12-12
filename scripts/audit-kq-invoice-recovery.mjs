// Reuse the isolated real-component fixture; no real API, account or payment.
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
let source = await readFile("scripts/audit-finance-hierarchy.mjs","utf8");
source = source.slice(0,source.indexOf("  for (const width of [320"));
function patch(a,b) { assert.ok(source.includes(a),a); source=source.replace(a,b); }
patch("output/clarity-lot3/finance","output/kq-invoice-recovery");
patch("Launcher.getInstallations()[0]","process.env.CHROME_PATH || Launcher.getInstallations()[0]");
patch("import {KqTreasuryManagement}", "import {KqStaffRecoveryProvider} from '/src/components/placard/KqStaffRecoveryContext';import {KqTreasuryManagement}");
patch("root.render(<KqTutorialApiProvider", "api.isTutorial=false;root.render(<KqStaffRecoveryProvider ownerId='11111111-1111-4111-8111-111111111111'><KqTutorialApiProvider");
patch("</KqTutorialApiProvider>);","</KqTutorialApiProvider></KqStaffRecoveryProvider>);");
patch("const receipts=new Map();",`
      business.lab={outstandingCents:3000,overdueCents:0,invoices:[invoice('lab',3000,3000)]};
      business.suppliers={outstandingCents:1500,overdueCents:0,invoices:[invoice('supplier',1500,1500)]};
      energy.outstandingCents=commerce.electricityOutstandingCents=4000;
      energy.invoices[0].remainingCents=3000;
      commerce.cashCents=energy.cashCents=Number(new URLSearchParams(location.search).get('cash')??10000);
      const receipts=new Map(JSON.parse(localStorage.getItem('fixture-receipts')||'[]'));
`);
patch("if(mode==='none')clearInvoices();","if(receipts.size)clearInvoices();");
patch("if(method==='GET'){audit.reads.push(path);",`if(path.endsWith('/care/purchases'))return Response.json({items:[],totalCount:0,totalPaidCents:0,nextCursor:null});
        if(method==='GET'){audit.reads.push(path);
          if(mode==='conflict' && audit.posts.length)return Response.json({error:'Lecture indisponible.'},{status:503});`);
patch("if(!['/api/arena/placard/commerce','/api/arena/placard/energy']", "if(!['/api/arena/placard/commerce','/api/arena/placard/energy','/api/arena/placard/care/purchases']");
patch("if(audit.hold)",`if(mode==='invalid')return Response.json({});
        if(mode==='reject')return Response.json({error:'Actualise le montant.'},{status:400});
        if(mode==='timeout')return new Promise(()=>{});
        if(audit.hold)`);
patch("receipts.set(body.requestKey,receipt);", "receipts.set(body.requestKey,receipt);localStorage.setItem('fixture-receipts',JSON.stringify([...receipts]));");
patch("window.__showInvoices('normal')","window.__showInvoices(new URLSearchParams(location.search).get('mode')||'normal')");
source+=`
  await page.setViewport({width:667,height:375,hasTouch:true,isMobile:true});
  async function open(mode,cash=10000){
    console.log('fixture',mode,cash); if (page.url()==='about:blank') await page.goto(origin);await page.evaluate(()=>localStorage.clear());
    await page.goto(origin+'/?mode='+mode+'&cash='+cash,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('[data-pay-all-invoices]').catch(async e=>{console.log(errors,await page.evaluate(()=>document.body.innerText.slice(0,200)));throw e;});
  }
  async function confirm(){
    await page.tap('[data-pay-all-invoices]');await page.waitForSelector('dialog[open] [data-management-confirm]');
    await page.$eval('[data-management-confirm]',button=>{button.click();button.click()});
    await page.waitForFunction(()=>window.__invoiceAudit.posts.length>0);
    assert.equal(await page.evaluate(()=>window.__invoiceAudit.posts.length),1);
  }
  for(const cash of [0,1000,1500,8500]){
    await open('normal',cash);
    const help=await page.$eval('#pay-all-invoices-help',e=>e.innerText);
    assert.equal(await page.$eval('[data-pay-all-invoices]',e=>e.disabled),cash<8500);
    if(cash<1500)assert.ok(help.includes(cash?'5 € pour la plus petite':'15 € pour la plus petite'),help);
    else assert.equal(help.includes('séparément'),cash===1500);
    results.push({cash,help});
  }
  await open('invalid');await confirm();
  await page.waitForSelector('[data-finance-recovery] button');
  assert.equal(await page.evaluate(()=>document.body.innerText.includes('Règlement enregistré')),false);
  assert.equal(await page.$eval('[data-pay-all-invoices]',e=>e.disabled),true);
  results.push('invalid: no success, locked');
  await open('reject');await confirm();
  await page.waitForFunction(()=>document.querySelector('[data-management-confirm]')?.innerText.includes('Actualiser'));
  await page.tap('[data-management-confirm]');
  await page.waitForFunction(()=>window.__invoiceAudit.reads.length>=4&&!document.querySelector('dialog[open]'));
  assert.equal(await page.evaluate(()=>window.__invoiceAudit.posts.length),1);
  results.push('400: new read instead of second POST');
  await open('conflict');await confirm();
  await page.waitForFunction(()=>document.body.innerText.includes('Solde à actualiser'));
  assert.match(await page.evaluate(()=>document.body.innerText),/Règlement enregistré/);
  assert.equal(await page.$('[data-pay-all-invoices]'),null);
  results.push('receipt, GET 503: no stale payment');
  await open('lost-response');await confirm();await page.waitForSelector('[data-finance-recovery] button');
  const first=await page.evaluate(()=>window.__invoiceAudit.posts[0].body);
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector('[data-finance-recovery] button');
  assert.equal(await page.evaluate(()=>window.__invoiceAudit.posts.length),0);
  await page.tap('[data-finance-recovery] button');
  await page.waitForFunction(()=>document.body.innerText.includes('Règlement enregistré'));
  assert.deepEqual(await page.evaluate(()=>window.__invoiceAudit.posts[0].body),first);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('fixture-receipts')).length),1);
  assert.equal(await page.evaluate(()=>window.__invoiceAudit.paidCents),0);
  results.push('lost receipt: reload, explicit identical replay, 1 debit');
  await open('timeout');await confirm();
  await page.waitForFunction(()=>!document.querySelector('dialog[open]')&&document.body.innerText.includes('Délai dépassé'),{timeout:26000});
  results.push('20s timeout: dialog released, dossier retained');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log(JSON.stringify(results));
} finally { await browser?.close(); await server.close(); }
`;
const out=resolve("output/kq-invoice-recovery");await mkdir(out,{recursive:true});
await writeFile(resolve(out,"check.mjs"),source);
await import(pathToFileURL(resolve(out,"check.mjs")).href);
