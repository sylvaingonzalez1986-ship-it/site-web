import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { Launcher } from "chrome-launcher";
import puppeteer from "puppeteer-core";

const base = process.env.MONTHLY_DRAW_URL || "http://localhost:3000";
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname)) throw new Error("Utiliser un serveur local.");
const out = "output/monthly-draw";
await mkdir(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: Launcher.getInstallations()[0], headless: true, args: ["--no-sandbox"] });
const checks = [];
const dialog = "[data-monthly-draw-reveal][open]";
const panel = "[data-monthly-review-draw]";
const response = body => ({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
const user = {
  id: "00000000-0000-4000-8000-000000000075", email: "joueur@example.test", firstName: "Camille", lastName: "Test",
  phone: "", address: "", city: "", postalCode: "", country: "FR", loyaltyPoints: 0, loyaltyPointsSpent: 0,
  contestBetaEnabled: false, promoCodes: [], createdAt: "2026-07-01T10:00:00Z",
};
const drawDate = "2027-02-01";
const previousDrawDate = "2027-01-01";
const frontOfPage = 30000;

async function clickText(page, text, ancestor = "body") {
  const handle = await page.waitForFunction((wanted, root) => Array.from(document.querySelectorAll(`${root} button, ${root} a`))
    .find(element => element.getClientRects().length > 0 && element.textContent.trim() === wanted), {}, text, ancestor);
  await handle.evaluate(element => element.scrollIntoView({ block: "center", behavior: "instant" }));
  await handle.asElement().click();
  await handle.dispose();
}

async function open(page, path) {
  const context = page.browserContext();
  await context.setCookie({ name: "lcb_cookie_consent", value: encodeURIComponent(btoa(JSON.stringify({ version: 1,
    categories: { necessary: true, analytics: false, marketing: false }, updatedAt: new Date().toISOString(),
  }))), url: base });
  await page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 90000 });
  if (new URL(page.url()).pathname === "/age-gate") {
    const accepted = await page.evaluate(async () => (await fetch("/api/age-gate/verify", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmed: true }),
    })).ok);
    assert.ok(accepted, "Vérification d’âge du profil fictif");
    await page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 90000 });
  }
}

async function checkFit(page, selector) {
  const fit = await page.$eval(selector, element => {
    const rect = element.getBoundingClientRect();
    return { width: Math.round(rect.width), height: Math.round(rect.height), fitsX: rect.left >= 0 && rect.right <= innerWidth,
      fitsY: rect.top >= 0 && rect.bottom <= innerHeight, viewportOverflow: document.documentElement.scrollWidth > innerWidth };
  });
  assert.ok(fit.fitsX && (selector !== dialog || fit.fitsY) && !fit.viewportOverflow, JSON.stringify(fit));
  return fit;
}

function makeFixture(initialState = "unrevealed") {
  let state = initialState;
  let attemptId;
  const requested = [];
  let launches = 0;
  let failNextLaunch = false;
  let oldConsulted = false;
  const reservationExpiresAt = new Date(Date.now() + 120000).toISOString();
  const reveal = () => ({ drawDate, state,
    outcome: ["launched", "presented", "revealed"].includes(state) ? "won" : null,
    reservationExpiresAt: state === "reserved" ? reservationExpiresAt : null });
  return {
    get state() { return state; }, get launches() { return launches; }, get requested() { return requested; },
    failLaunch: () => { failNextLaunch = true; },
    attach: async page => {
      await page.browserContext().setCookie({ name: "sb-fixture-auth-token", value: "fixture", url: base, httpOnly: true });
      await page.setRequestInterception(true);
      page.on("request", request => {
        const url = new URL(request.url());
        if (url.origin !== new URL(base).origin) return void request.abort();
        if (url.pathname === "/api/account/me") return void request.respond(response({ user }));
        if (url.pathname.startsWith("/api/account/")) return void request.respond(response({}));
        if (url.pathname !== "/api/contest/monthly-draw") return void request.continue();
        if (request.method() === "GET") return void request.respond(response({ draw: {
          prizeGrams: 10, nextDrawDate: "2027-03-01", periodStartsOn: "2026-09-01", rulesVersion: "clients-v2",
          eligible: true, approvedReviewCount: null, current: reveal(), latestDraw: { drawDate, participantCount: 34, viewerWon: reveal().outcome === "won" },
          rewards: [...(reveal().outcome ? [{ claimId: "fixture", drawDate, status: "available", consulted: state === "revealed" }] : []),
            { claimId: "previous", drawDate: previousDrawDate, status: "available", consulted: oldConsulted }],
          history: [{ drawDate: previousDrawDate, outcome: "won", rulesVersion: "clients-v2" }],
        } }));
        const action = JSON.parse(request.postData());
        requested.push(action.action);
        if (action.drawDate !== drawDate && action.action === "consult") {
          oldConsulted = true;
          return void request.respond(response({ reveal: { ...reveal(), state: "revealed", outcome: "won", firstLaunch: false } }));
        }
        if (action.action === "reserve" && state === "unrevealed") {
          state = "reserved";
          attemptId = action.attemptId;
        }
        if (["reserve", "launch"].includes(action.action) && state === "reserved" && action.attemptId !== attemptId) {
          return void request.respond({ ...response({ error: "busy" }), status: 409 });
        }
        const firstLaunch = action.action === "launch" && state === "reserved";
        if (firstLaunch) {
          state = "launched";
          launches += 1;
          if (failNextLaunch) { failNextLaunch = false; return void request.abort(); }
        }
        if (action.action === "present" && state === "launched") state = "presented";
        if (action.action === "consult") state = "revealed";
        return void request.respond(response({ reveal: { ...reveal(), firstLaunch } }));
      });
    },
  };
}

try {
  const demo = await browser.newPage();
  await demo.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
  await open(demo, "/dev/tirage-mensuel");
  await demo.waitForSelector("[data-monthly-draw-demo]");
  for (const [width, height] of [[320, 640], [568, 320], [1440, 900]]) {
    await demo.setViewport({ width, height, isMobile: width < 600, hasTouch: width < 600 });
    await demo.waitForNetworkIdle({ idleTime: 350, timeout: 8000 }).catch(() => undefined);
    for (const [label, outcome] of [["Gagnant", "won"], ["Perdant", "lost"], ["Non-participant", "none"]]) {
      await clickText(demo, label);
      if (outcome !== "none") {
        await demo.waitForSelector(`${dialog} [data-phase="ready"]`);
        if (width === 1440 && outcome === "won") {
          await demo.screenshot({ path: `${out}/piece-neutre-${width}.png` });
        }
        await clickText(demo, "Lancer la pièce", dialog);
        await demo.waitForSelector(`${dialog} [data-phase="spinning"]`);
        if (width === 1440 && outcome === "won") await demo.screenshot({ path: `${out}/animation-${width}.png` });
        if (width !== 1440) await clickText(demo, "Voir le résultat", dialog);
        await demo.waitForSelector(`${dialog} [data-phase="result"][data-outcome="${outcome}"]`);
        const fit = await checkFit(demo, dialog);
        const message = await demo.$eval(`${dialog} [role="status"]`, element => element.textContent);
        assert.match(message, outcome === "won" ? /10 g/ : /Pas de gain/);
        if (width !== 1440) assert.equal(await demo.$eval(`${dialog} [role="status"]`, element => element === document.activeElement), true);
        checks.push({ outcome, width, height, fit });
        await demo.screenshot({ path: `${out}/${outcome}-${width}x${height}.png` });
        await demo.keyboard.press("Escape");
        await demo.waitForSelector(dialog, { hidden: true });
        assert.equal(await demo.evaluate(() => document.activeElement?.textContent?.trim()), label);
      } else {
        await demo.waitForFunction(selector => document.querySelector(selector)?.textContent.includes("à la clôture de ce tirage"), {}, panel);
        assert.equal(await demo.$(dialog), null);
        checks.push({ outcome, width, height, fit: await checkFit(demo, panel) });
        await demo.$eval(panel, element => element.scrollIntoView({ block: "center", behavior: "instant" }));
        await demo.screenshot({ path: `${out}/${outcome}-${width}x${height}.png` });
      }
    }
  }
  await demo.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await clickText(demo, "Gagnant");
  await clickText(demo, "Lancer la pièce", dialog);
  await demo.waitForSelector(`${dialog} [data-phase="result"]`, { timeout: 2500 });
  await clickText(demo, "Voir mon bon", dialog);
  await demo.waitForSelector(dialog, { hidden: true });
  await clickText(demo, "Tirage en attente");
  await demo.waitForFunction(selector => document.querySelector(selector)?.textContent.includes("est en attente"), {}, panel);
  await clickText(demo, "Erreur réseau");
  await demo.waitForSelector(`${panel} [role="alert"]`);
  await demo.close();

  // Next month's eligibility must never override the closed draw.
  const excluded = makeFixture("not-participant");
  const ineligible = await (await browser.createBrowserContext()).newPage();
  await excluded.attach(ineligible);
  await open(ineligible, "/profil#tirage-mensuel");
  await ineligible.waitForFunction(selector => document.querySelector(selector)?.textContent.includes("à la clôture de ce tirage"), {}, panel);
  await new Promise(resolve => setTimeout(resolve, 1800));
  assert.equal(await ineligible.$(dialog), null);
  assert.deepEqual(excluded.requested, []);
  checks.push({ integrated: "non-participant malgré l’éligibilité au prochain tirage" });
  await ineligible.close();

  const fixture = makeFixture();
  const first = await (await browser.createBrowserContext()).newPage();
  await first.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
  await fixture.attach(first);
  await first.evaluateOnNewDocument(() => {
    let active = false;
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => active ? "visible" : "hidden" });
    window.simulateMonthlyDrawTabReturn = () => { active = true; document.dispatchEvent(new Event("visibilitychange")); };
  });
  await open(first, "/profil#tirage-mensuel");
  await first.waitForSelector(panel);
  assert.equal(await first.$(dialog), null);
  await first.evaluate(() => {
    const field = document.createElement("input");
    field.id = "draw-writing-fixture";
    document.querySelector("main").append(field);
    field.focus({ preventScroll: true });
    window.simulateMonthlyDrawTabReturn();
  });
  await new Promise(resolve => setTimeout(resolve, 1300));
  assert.deepEqual(fixture.requested, []);
  assert.equal(await first.$(dialog), null);
  await first.evaluate(() => document.getElementById("draw-writing-fixture").remove());
  await first.waitForSelector(`${dialog} [data-phase="ready"]`, { timeout: frontOfPage });
  await first.keyboard.press("Escape");
  await first.waitForSelector(dialog, { hidden: true });
  assert.deepEqual(fixture.requested, ["reserve", "launch"]);
  assert.equal(fixture.state, "launched");
  await first.close();

  const other = await (await browser.createBrowserContext()).newPage();
  await fixture.attach(other);
  await open(other, "/profil#tirage-mensuel");
  await other.waitForFunction(selector => document.querySelector(selector)?.textContent.includes("Découvrir mon résultat"), {}, panel);
  await new Promise(resolve => setTimeout(resolve, 1800));
  assert.equal(await other.$(dialog), null);
  assert.equal(await other.$eval(panel, element => element.textContent.includes("Gagné · 10 g de fleurs CBD")), false);
  await clickText(other, "Découvrir mon résultat", panel);
  await clickText(other, "Voir sans animation", dialog);
  await clickText(other, "Voir mon bon", dialog);
  await other.waitForSelector(dialog, { hidden: true });
  await other.waitForFunction(selector => document.querySelector(selector)?.textContent.includes("Gagné · 10 g de fleurs CBD")
    && !document.querySelector(selector)?.textContent.includes("Marquer le résultat comme lu"), {}, panel);
  await clickText(other, "Marquer ce gain comme lu", panel);
  await other.waitForFunction(selector => !document.querySelector(selector)?.textContent.includes("Marquer ce gain comme lu"), {}, panel);
  await other.reload({ waitUntil: "domcontentloaded", timeout: 90000 });
  await other.waitForFunction(selector => document.querySelector(selector)?.textContent.includes("Gagné · 10 g"), {}, panel);
  assert.equal(await other.$(dialog), null);
  assert.equal(fixture.launches, 1);
  assert.deepEqual(fixture.requested, ["reserve", "launch", "present", "consult", "consult"]);
  checks.push({ integrated: "retour d’onglet, saisie prioritaire, fermeture avant le lancer, reprise sur autre session Chrome, lecture du gain historique et rechargement" });
  await other.close();

  const sameProfile = makeFixture();
  const home = await (await browser.createBrowserContext()).newPage();
  await sameProfile.attach(home);
  await open(home, "/profil");
  await clickText(home, "Voir sans animation", dialog);
  await clickText(home, "Voir mon bon", dialog);
  await home.waitForSelector(dialog, { hidden: true });
  await home.waitForFunction(selector => window.location.hash === "#tirage-mensuel"
    && document.querySelector(selector)?.textContent.includes("Gagné · 10 g de fleurs CBD"), {}, panel);
  assert.equal(sameProfile.launches, 1);
  checks.push({ integrated: "depuis l’accueil du profil, le lien du bon ouvre la rubrique du tirage" });
  await home.close();

  const recovery = makeFixture();
  const retry = await browser.newPage();
  await recovery.attach(retry);
  recovery.failLaunch();
  await open(retry, "/profil#tirage-mensuel");
  await retry.waitForFunction(selector => document.querySelector(selector)?.textContent.includes("Découvrir mon résultat"), {}, panel);
  assert.equal(await retry.$(dialog), null);
  await clickText(retry, "Découvrir mon résultat", panel);
  await clickText(retry, "Voir sans animation", dialog);
  await retry.waitForSelector(`${dialog} [data-phase="result"]`);
  await clickText(retry, "Voir mon bon", dialog);
  await retry.waitForSelector(dialog, { hidden: true });
  assert.equal(recovery.launches, 1);
  assert.equal(recovery.state, "revealed");
  assert.deepEqual(recovery.requested, ["reserve", "launch", "present", "consult"]);
  checks.push({ integrated: "perte de réponse du lancement, reprise manuelle et accès au gain sans second lancement" });
  await writeFile(`${out}/verification.json`, JSON.stringify(checks, null, 2));
  console.log(`${checks.length} vérifications Chrome. Captures et rapport dans ${out}.`);
} catch (error) {
  const pages = await browser.pages();
  await pages.at(-1)?.screenshot({ path: `${out}/diagnostic.png` }).catch(() => undefined);
  throw error;
} finally {
  await browser.close();
}
