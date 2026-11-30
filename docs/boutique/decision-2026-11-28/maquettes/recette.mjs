import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Launcher } from "chrome-launcher";
import puppeteer from "puppeteer-core";

const root = new URL("./", import.meta.url);
const prototype = new URL("index.html", root);
const widths = [[320, 700], [360, 800], [390, 844], [430, 932], [768, 1024], [1440, 900]];
const browser = await puppeteer.launch({
  executablePath: Launcher.getInstallations()[0],
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
  pipe: true,
});
const observations = [];
const errors = [];
const tidy = input => input.replace(/\s+/g, " ").trim();

async function capture(page, name) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter(img => img.loading !== "lazy").map(img => img.decode().catch(() => {})));
  });
  await page.screenshot({ type: "webp", quality: 87, path: fileURLToPath(new URL("captures/" + name + ".webp", root)) });
}

async function geometry(page) {
  return page.evaluate(() => {
    const box = document.querySelector(".card-photo, .detail-photo img, .notice, .cart-total")?.getBoundingClientRect();
    return {
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      firstVisualTop: box ? Math.round(box.top + window.scrollY) : null,
      firstVisualHeight: box ? Math.round(box.height) : null,
      primaryVisible: [...document.querySelectorAll('section[aria-labelledby="results"] .card:nth-child(-n+2) .price, .unit-pricing, #add-product')].map(element => ({
        text: element.textContent.trim(),
        bottom: Math.round(element.getBoundingClientRect().bottom),
      })),
      imagesInView: [...document.images].filter(image => {
        const rect = image.getBoundingClientRect();
        return rect.bottom > 0 && rect.top < window.innerHeight && rect.width > 0;
      }).map(image => ({ loaded: image.complete && image.naturalWidth > 0, url: image.getAttribute("src") })),
      fonts: ["Space Grotesk", "Barlow Condensed"].every(font => document.fonts.check('800 24px "' + font + '"')),
    };
  });
}

async function assertLayout(page, width) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter(image => image.getBoundingClientRect().top < innerHeight).map(image => image.decode().catch(() => {})));
  });
  const result = await geometry(page);
  assert.equal(result.viewport, width);
  assert.equal(result.document, width);
  assert.ok(result.imagesInView.every(image => image.loaded));
  assert.ok(result.fonts);
  return result;
}

async function focusId(page) {
  return page.evaluate(() => document.activeElement.id);
}

async function position(page, selector) {
  return page.$eval(selector, node => Math.round(node.getBoundingClientRect().top));
}

async function checkReturn(page, selector, initial, expected, byBrowser = false) {
  if (byBrowser) {
    await page.goBack({ waitUntil: "domcontentloaded" });
  } else {
    await page.click("#catalog-back");
  }
  await page.waitForFunction(state => location.search === state, {}, expected);
  await page.waitForSelector(selector);
  assert.equal(await focusId(page), selector.slice(1));
  const difference = (await position(page, selector)) - initial;
  assert.equal(difference, 0);
  return difference;
}

try {
  for (const [width, height] of widths) {
    const page = await browser.newPage();
    page.on("pageerror", error => errors.push(error.message));
    page.on("requestfailed", request => errors.push(request.url() + " · " + request.failure().errorText));
    await page.setViewport({ width, height, deviceScaleFactor: 1, hasTouch: width < 500, isMobile: width < 500 });
    await page.goto(prototype.href);
    const market = await assertLayout(page, width);
    if (width === 390 || width === 1440) await capture(page, "catalogue-" + width);
    if (width === 390) {
      const visiblePrices = await page.$$eval(".cards .card:nth-child(-n+2) .price", prices => prices.every(price => price.getBoundingClientRect().bottom < innerHeight));
      assert.ok(visiblePrices);
    }
    const detailUrl = new URL("?fiche=cake-brulee", prototype);
    await page.goto(detailUrl.href);
    const detail = await assertLayout(page, width);
    if (width === 390 || width === 1440) await capture(page, "fiche-" + width);
    if (width === 390) assert.ok(detail.primaryVisible.every(visible => visible.bottom <= height));
    assert.equal(tidy(await page.$eval("#catalog-back", el => el.textContent)), "← Voir les fleurs CBD");

    await page.focus("#detail-plus");
    await page.keyboard.press("Enter");
    assert.equal(tidy(await page.$eval("#detail-total", el => el.textContent)), "8,00 €");
    await page.focus("#add-product");
    await page.keyboard.press("Enter");
    await page.waitForSelector("#cart-view");
    await page.focus("#cart-view");
    await page.keyboard.press("Enter");
    await page.waitForSelector("#cart[open]");
    assert.equal(await focusId(page), "cart-close");
    const focusColor = await page.$eval("#cart-close", node => getComputedStyle(node).outlineStyle);
    assert.equal(focusColor, "solid");
    const checkout = await assertLayout(page, width);
    assert.equal(tidy(await page.$eval("#cart-estimate", el => el.textContent)), "12,90 €");
    if (width === 390 || width === 1440) await capture(page, "panier-" + width);

    await page.focus("#cake-brulee-plus");
    await page.keyboard.press("Enter");
    assert.equal(tidy(await page.$eval("#cart-estimate", el => el.textContent)), "16,90 €");
    await page.focus("#delivery-relay");
    await page.keyboard.press("ArrowDown");
    assert.equal(tidy(await page.$eval("#cart-estimate", el => el.textContent)), "18,90 €");
    await page.focus("#cart-next");
    await page.keyboard.press("Enter");
    assert.match(await page.$eval("#cart-next-note", el => el.textContent), /ouvre la connexion/);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.activeElement.id === "cart-view");
    await page.reload();
    await page.click("#cart-open");
    assert.equal(tidy(await page.$eval("#cake-brulee-quantity", el => el.textContent)), "3 g");
    await page.focus("#cake-brulee-remove");
    await page.keyboard.press("Enter");
    assert.equal(await focusId(page), "cart-discover");
    assert.match(await page.$eval("#cart-announcement", node => node.textContent), /Cake Brulée.*retirée/);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.activeElement.id === "cart-open");

    const list = new URL("?selection=neighbors&culture=greenhouse&tri=price&filtres=ouverts", prototype);
    await page.goto(list.href);
    const selector = "#card-cake-brulee";
    await page.$eval(selector, node => node.scrollIntoView({ block: "center" }));
    const initial = await position(page, selector);
    if (width < 500) await page.tap(selector);
    else await page.click(selector);
    const explicitDelta = await checkReturn(page, selector, initial, list.search);
    if (width === 390) await capture(page, "retour-filtre-390");
    assert.equal(await page.$eval("#filters", node => node.open), true);
    assert.equal(await page.$eval("#culture", node => node.value), "greenhouse");
    assert.equal(await page.$eval("#sort", node => node.value), "price");
    const initialBrowser = await position(page, selector);
    await page.focus(selector);
    await page.keyboard.press("Enter");
    const browserDelta = await checkReturn(page, selector, initialBrowser, list.search, true);
    await page.goForward({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("#detail-heading");
    assert.equal(tidy(await page.$eval("#detail-heading", el => el.textContent)), "Cake Brulée");

    await page.goto(prototype.href);
    await page.click("#load-more");
    await page.waitForSelector("#card-pink-pineapple");
    const paginationSelector = "#card-pink-pineapple";
    await page.$eval(paginationSelector, node => node.scrollIntoView({ block: "center" }));
    const fullList = new URL(page.url());
    const moreInitial = await position(page, paginationSelector);
    await page.click(paginationSelector);
    const paginationDelta = await checkReturn(page, paginationSelector, moreInitial, fullList.search);
    assert.equal((await page.$$(".cards .card")).length, 8);

    const result = { width, height, mobileEmulation: width < 500, market, detail, checkout, explicitDelta, browserDelta, paginationDelta };
    if (width === 390) {
      await page.goto(prototype.href);
      await page.tap("#scope-neighbors");
      await page.tap("#filters summary");
      await page.select("#producer", "Ty Kanna");
      await page.select("#culture", "greenhouse");
      await page.select("#sort", "price");
      assert.equal((await page.$$(".cards .card")).length, 1);
      await page.tap("#card-cake-brulee");
      await page.click("#related-sour-space-candy");
      await page.click("#catalog-back");
      await page.waitForFunction(() => document.activeElement.id === "card-cake-brulee");
      assert.equal(await page.$eval("#producer", node => node.value), "Ty Kanna");
      await page.goto(new URL("?categorie=resines&filtres=ouverts", prototype).href);
      await page.waitForSelector("#clear-filters");
      await page.click("#clear-filters");
      assert.equal(await focusId(page), "results");
      await page.goto(new URL("?fiche=heaven", prototype).href);
      assert.equal(await page.$("#add-product"), null);
      await page.goto(new URL("?essai=erreur", prototype).href);
      await page.click("a.back");
      await page.waitForSelector("#card-cake-brulee");
      await page.goto(new URL("?essai=chargement", prototype).href);
      assert.match(await page.$eval(".initial", node => node.textContent), /Chargement/);
      await page.waitForSelector("#card-cake-brulee");
      const href = await page.$eval("#card-cake-brulee", link => link.href);
      const newTab = await browser.newPage();
      await newTab.goto(href);
      await newTab.click("#catalog-back");
      assert.equal(await focusId(newTab), "card-cake-brulee");
      await newTab.close();
      await page.goto(detailUrl.href);
      await page.focus("#zoom");
      await page.keyboard.press("Enter");
      await page.waitForSelector("#gallery[open]");
      assert.equal(await focusId(page), "gallery-close");
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => document.activeElement.id === "zoom");
      result.extraStates = ["filtres et producteur choisis dans le panneau, puis fiche apparentée avec retour", "vide réinitialisé", "en rupture", "erreur avec reprise", "chargement puis catalogue", "nouvel onglet avec ancre", "zoom clavier et retour du focus"];
    }
    observations.push(result);
    await page.close();
  }
  assert.deepEqual(errors, []);
  await writeFile(new URL("recette.json", root), JSON.stringify({ browser: await browser.version(), date: "2026-11-28", observations, errors }, null, 2) + "\n");
  console.log("Recette complète sur " + observations.length + " tailles.");
} finally {
  await browser.close();
}
