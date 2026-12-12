import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

export async function auditLeagueReport({ origin, output, browser }) {
  const folder = resolve(output, "bilan-des-duels");
  await mkdir(folder, { recursive: true });
  const result = [];
  for (const [width, height] of [[667, 375], [844, 390], [320, 740], [390, 844], [1440, 900]]) {
    const context = await browser.createBrowserContext();
    try {
      const page = await context.newPage();
      const errors = [];
      const leagueRequests = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.setViewport({ width, height, isMobile: width < 500, hasTouch: width < 500 });
      await page.evaluateOnNewDocument(() => localStorage.setItem("kq:sylvain-guide:v1:journey-local-fixture", JSON.stringify({ mode: "off" })));
      const league = '[data-game-lot-league]';
      await page.goto(`${origin}/arene/placard?scenario=league-board&view=arena`, { waitUntil: "domcontentloaded" });
      try {
        await page.waitForSelector(`${league} [data-league-season="S2"]`, { visible: true, timeout: 60000 });
      } catch (error) {
        console.log(await page.evaluate(async () => ({
          path: location.href,
          game: !!document.querySelector('[data-view-mode="arena"]'),
          league: document.querySelector('[data-game-lot-league]')?.textContent,
          body: document.body.innerText.slice(0, 1300),
          fixture: await (await fetch("/api/arena/placard/lot-league")).json(),
        })), errors);
        throw error;
      }
      const mine = `${league} [data-league-own-lot]`;
      assert.equal(await page.$$eval(mine, lots => lots.length), 2);
      assert.match(await page.$eval(`${mine}[data-league-own-lot="0000ab10"]`, el => el.textContent), /Joués2Victoires1En attente2.*Dernier résultat enregistré : victoire/);
      assert.match(await page.$eval(`${mine}[data-league-own-lot="0000ab11"]`, el => el.textContent), /Dernier résultat enregistré : défaite/);
      assert.match(await page.$eval(league, el => el.textContent), /Meilleure place provisoire de tes lots : #2/);
      assert(!(await page.$eval(league, el => el.textContent)).includes("Lot sans duel"));
      assert(await page.$eval(league, el => el.scrollWidth <= el.clientWidth));
      if (width === 390) {
        const panel = await page.$(league);
        await panel.screenshot({ path: resolve(folder, "Bilan-des-duels-mobile.png") });
      }
      await page.select(`${league} select`, "S1");
      await page.waitForSelector(`${league} [data-league-season="S1"]`, { visible: true, timeout: 45000 });
      assert.match(await page.$eval(league, el => el.textContent), /Saison clôturée.*Ancien lot/);
      assert.doesNotMatch(await page.$eval(league, el => el.textContent), /Brume du large|Classement provisoire/);
      await page.select(`${league} select`, "");
      await page.waitForSelector(`${league} [data-league-season="S2"]`, { visible: true, timeout: 45000 });
      const readLeagueRequests = () => page.evaluate(() => (window.__calls || [])
        .filter(call => call.path === "/api/arena/placard/lot-league").map(call => call.method));
      leagueRequests.push(...await readLeagueRequests());
      await page.goto(`${origin}/arene/placard?scenario=league-lone&view=arena`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector(`${mine}[data-league-own-lot="0000ab10"]`, { visible: true, timeout: 45000 });
      const copy = await page.$eval(league, el => el.textContent);
      assert.match(copy, /clos sans adversaire.*Ce lot ne sera pas rejoué/);
      assert.doesNotMatch(copy, /#1|Dernier duel/);
      leagueRequests.push(...await readLeagueRequests());
      assert(leagueRequests.length >= 4 && leagueRequests.every(method => method === "GET"));
      assert.deepEqual(errors, []);
      result.push({ width, cases: ["two-own-lots", "last-confirmed", "archived-season", "one-lot-no-rank"], writes: 0 });
      console.log(width, "bilan par lot, archive, clôture et aucune écriture : ok");
    } finally { await context.close(); }
  }
  await writeFile(resolve(folder, "rapport.json"), JSON.stringify(result, null, 2));
}
