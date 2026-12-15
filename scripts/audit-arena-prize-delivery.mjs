import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';

export async function auditArenaPrizeDelivery({ origin, output, browser }) {
  const reports = [];
  for (const [width, height, touch] of [[320, 710, false], [390, 844, true], [844, 390, true]]) {
    const context = await browser.createBrowserContext();
    try {
      const page = await context.newPage();
      await page.setViewport({ width, height, hasTouch: touch, isMobile: touch, isLandscape: width > height });
      await page.goto(origin + '/arene?vue=classement', { waitUntil: 'domcontentloaded' });
      const act = async selector => {
        const node = await page.waitForSelector(selector, { visible: true });
        if (touch) { await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' })); await node.tap(); }
        else { await node.focus(); await page.keyboard.press('Enter'); }
      };
      await act('a[href="/arene/lots"]');
      await act('main summary');
      for (const [field, value] of Object.entries({ name: 'Camille Martin', address: '2 rue des Fleurs', postalCode: '29200', city: 'Brest' })) {
        await page.type(`input[name="${field}"]`, value);
      }
      assert.equal(await page.evaluate(() => window.prizeDeliveryCalls.length), 0);
      await act('button[type="submit"]');
      await page.waitForSelector('p[role="alert"]');
      assert.equal(await page.$eval('[name=address]', input => input.value), '2 rue des Fleurs');
      await act('button[type="submit"]');
      const receipt = '[data-arena-prize-receipt]';
      await page.waitForSelector(receipt, { visible: true });
      await page.waitForFunction(selector => document.activeElement?.closest(selector), {}, receipt);
      assert.match(await page.$eval(receipt, node => node.textContent), /LOT-AR-TEST-1/);
      assert.deepEqual(await page.evaluate(() => window.prizeDeliveryCalls), Array.from({ length: 2 }, () => ({ path: '/api/arena/rewards/delivery', method: 'POST' })));
      const payloads = await page.evaluate(() => window.prizeDeliveryPayloads);
      assert.deepEqual(payloads[0], payloads[1], 'A lost response retries the same grant and address');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector(receipt, { visible: true });
      assert.match(await page.$eval(receipt, node => node.textContent), /LOT-AR-TEST-1.*0 €, livraison comprise/);
      assert.equal(await page.$('button[type="submit"]'), null);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: resolve(output, 'commande-retrouvee-'+width+'.png') });
      reports.push({ viewport: width+' × '+height, navigation: touch ? 'tactile émulé' : 'clavier',
        receipt: 'LOT-AR-TEST-1', totalCents: 0, shippingCents: 0, returnedAfterLostResponse: true, retrySameCommand:true });
    } finally {
      await context.close();
    }
  }
  await writeFile(resolve(output, 'rapport.json'), JSON.stringify({ reports }, null, 2));
}
