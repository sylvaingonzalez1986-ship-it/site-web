/** Real competition React component with synthetic HTTP receipts. No production calls. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { Launcher } from "chrome-launcher";
import puppeteer from "puppeteer-core";
import { createServer, transformWithOxc } from "vite";

const root = process.cwd();
const out = resolve(root, "output/kq-competition-ui");
await mkdir(out, { recursive: true });
const html = '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;padding:12px;background:#fff2d6;font-family:system-ui}</style><div id="root"></div><script type="module" src="/@id/__x00__competition-entry.tsx"></script>';
const jsx = 'import {createRoot} from "react-dom/client"; import {KqCompetition} from "/src/components/placard/KqCompetition"; createRoot(document.querySelector("#root")).render(<KqCompetition onReturn={() => document.body.dataset.returned = "true"} />);';
const server = await createServer({ root, configFile: false, envDir: false, cacheDir: resolve(out, "vite-cache-estran"), resolve: { alias: { "@": resolve(root, "src") } },
  oxc: { jsx: { runtime: "automatic" } }, plugins: [{ name: "competition-harness",
    configureServer(vite) { vite.middlewares.use((req, res, next) => { if (req.url !== "/") return next(); res.setHeader("Content-Type","text/html"); res.end(html); }); },
    resolveId(id) { return id === "competition-entry.tsx" ? "\0competition-entry.tsx" : null; },
    async load(id) { return id === "\0competition-entry.tsx" ? (await transformWithOxc(jsx, id, {lang:"tsx",jsx:{runtime:"automatic"}})).code : null; },
  }], server: { host: "127.0.0.1", port: 0, hmr: false, watch: null } });
let browser;
try {
  await server.listen();
  const origin = "http://127.0.0.1:" + server.httpServer.address().port;
  browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || Launcher.getInstallations()[0], headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  for (const [width, height] of [[320, 640], [390, 844], [844, 390], [1440, 900]]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height, isMobile: width < 1000, hasTouch: width < 1000 });
    if(width===1440) await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
    const faults = [];
    page.on("pageerror", error => faults.push(error.message));
    const stages = ["Germination", "Enracinement", "Croissance", "Floraison", "Récolte", "Séchage & affinage"];
    const card = {code:"BOTTE-018",name:"Thermomètre infrarouge",rarity:"Peu commune",timing:"Après les dés",description:"Relance le dé le plus faible. Récupère 1 XP si sa valeur augmente.",xp:2};
    const card2 = {code:"BOTTE-006",name:"Deuxième chance",rarity:"Rare",timing:"Après les dés",description:"Relance les dés les plus faibles.",xp:2};
    const board = {day:"2026-12-16",closesAt:"2026-12-16T20:00:00Z",rankedOpen:true,
      buddies:[{code:"fixture-buddy",name:"Buddie témoin",rarity:"Argent",imageUrl:"",advantage:1,available:true},{code:"fixture-buddy-2",name:"Second Buddie",rarity:"Épique",imageUrl:"",advantage:3,available:true}],
      cards:[card,card2],ranked:null,practice:null,duels:[],ranking:[]};
    const receipts = new Map(), retries = [];
    let emittedLoss = false;
    await page.setRequestInterception(true);
    page.on("request", async request => {
      if (!request.url().startsWith(origin + "/")) return request.abort();
      if (!request.url().endsWith("/api/arena/placard/competition")) return request.continue();
      const ok = data => request.respond({status:200,contentType:"application/json",body:JSON.stringify(data)});
      if (request.method() === "GET") return ok(board);
      const cmd = JSON.parse(request.postData());
      retries.push(cmd);
      if (receipts.has(cmd.key)) return ok(receipts.get(cmd.key));
      if (cmd.action === "start") board[cmd.mode] = {id:"fixture",revision:0,mode:cmd.mode,day:board.day,closesAt:board.closesAt,stage:stages[0],phase:"prepare",stageIndex:0,buddieCode:"fixture-buddy",buddieName:"Buddie témoin",buddieAdvantage:1,xp:2,quality:0,pressure:0,dice:null,situation:{code:"SIT-007",name:"Nuit un peu fraîche",story:"La jeune pousse attend que les conditions deviennent plus accueillantes.",target:2,artwork:{src:"/app/kanab-quest/situations/situation-SIT-007-nuit-fraiche-v3.webp",alt:"Illustration de la jeune pousse."}},history:[],cards:cmd.deck.map(code => ({...board.cards.find(item=>item.code===code),allowed:false,used:false,reason:"Après les dés"})),notices:[],result:null,submitted:false,expired:false};
      else {
        const run = board.ranked;
        assert.equal(run.revision, cmd.revision);
        run.revision++;
        if (cmd.action === "roll") { run.phase = "rolled"; run.dice = [3, 5, 6]; run.cards.forEach(c => c.allowed = !c.used); }
        if (cmd.action === "card") { const played=run.cards.find(card=>card.code===cmd.code); assert.ok(played && !played.used); played.allowed=false; played.used=true; run.dice=[4,5,6]; run.xp--; }
        if (cmd.action === "resolve") {
          run.phase="resolved"; run.quality++;
          if (run.stageIndex === 0) run.situation.verdict = {label:"Germination · Réussite",trait:"Réveil énergique",artwork:{src:"/app/kanab-quest/reactions/stages-v3/germination-success.webp",alt:"Loïc satisfait devant la pousse."}};
          run.history.push({stage:run.stage,situation:"Témoin",dice:run.dice,total:3,target:2,outcome:"success",trait:"Réussite témoin",qualityDelta:1});
        }
        if (cmd.action === "next") { if (run.stageIndex < 5) { run.stageIndex++;run.stage=stages[run.stageIndex];run.phase="prepare";run.dice=null;delete run.situation.verdict; } else { run.phase="complete";run.result={score:8.4,stats:{appearance:82,aroma:84}}; } }
        if (cmd.action === "submit") run.submitted=true;
      }
      receipts.set(cmd.key, structuredClone(board));
      if (cmd.action === "roll" && !emittedLoss) { emittedLoss = true; return request.abort(); }
      return ok(board);
    });
    const choose = async text => {
      const match = await page.waitForFunction(label => [...document.querySelectorAll("button")].find(el => !el.disabled && el.textContent.trim() === label), {}, text);
      const button = match.asElement();
      if(width<1000 && process.env.KQ_COMPETITION_TOUCH==="1") await button.tap();
      else { await button.focus(); await page.keyboard.press("Enter"); }
      await match.dispose();
    };
    const wait = needle => page.waitForFunction(text => document.body.innerText.includes(text), { timeout: 5000 }, needle).catch(async () => { throw new Error(JSON.stringify({ needle, body: await page.evaluate(() => document.body.innerText), retries, faults })); });
    const assertFit = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    await page.goto(origin);
    await choose("Partie classée");
    await wait("Une tentative classée par cycle");
    assert.ok(await page.$("[data-competition-interior=entrance]"));
    await page.waitForFunction(() => {
      const room = document.querySelector("[data-competition-interior=entrance]");
      return room && getComputedStyle(room.firstElementChild).backgroundImage.includes("arene-estran-v1.webp");
    });
    assert.ok(await page.evaluate(async () => (await fetch("/placard/ui/competition/arene-estran-v1.webp")).ok));
    await choose("Suivant ›");
    await wait("Second Buddie");
    await choose("‹ Précédent");
    await choose("Choisir ce Buddie");
    await choose("Ajouter à ma sélection");
    await page.focus('[data-botte-carousel="deck"]');
    await page.keyboard.press("ArrowRight");
    await wait("Deuxième chance");
    assert.equal(await page.$eval('[data-botte-carousel="deck"] article', el=>el.dataset.botteRarity),"rare");
    await choose("Ajouter à ma sélection");
    await wait("Une tentative classée par cycle");
    await choose("Commencer ma tentative classée");
    await wait("Étape 1/6");
    await page.waitForFunction(() => { const img = document.querySelector("[data-competition-situation-art]"); return img?.complete && img.naturalWidth > 0; });
    assert.ok(await page.$("[data-competition-interior=play]"));
    assert.equal(await page.$$eval('ol[aria-label="Progression des six étapes"] li', e => e.length),6);
    assert.equal(await page.$eval('[aria-current=step]', e => e.innerText.trim()),"1\nGermer");
    assert.equal(await page.$('[data-competition-interior=play] [role=img]'),null);
    assert.ok(await assertFit(),JSON.stringify(await page.evaluate(()=>[innerWidth,document.documentElement.clientWidth,document.documentElement.scrollWidth,[...document.querySelectorAll("*")].filter(el=>el.getBoundingClientRect().right>document.documentElement.clientWidth+1).slice(0,15).map(e=>[e.tagName,e.className,e.getBoundingClientRect().right,getComputedStyle(e).width])])));
    await choose("Lancer les dés");
    await choose("Vérifier cette action");
    await wait("Jouer Thermomètre infrarouge");
    assert.equal(retries.at(-1).key, retries.at(-2).key);
    await choose("Jouer Thermomètre infrarouge");
    await wait("Déjà jouée");
    await page.reload();
    await wait("Déjà jouée");
    assert.equal(await page.$eval('[data-competition-interior=play] [role=img]',  element => element.getAttribute("aria-label")), "Dés : 4, 5, 6");
    assert.equal(await page.$$eval('[data-dice-source=kq-game-die] [data-die-index]', dice => dice.length),3);
    await page.waitForFunction(() => { const img = document.querySelector("[data-competition-card-art]"); return img?.complete && img.naturalWidth > 0; });
    assert.deepEqual(await page.$$eval('[data-dice-source=kq-game-die] [data-side=front]', faces => faces.map(face => face.querySelectorAll("i").length)),[4,5,6]);
    assert.match(await page.$eval('[data-kq-skin=estran] nav button', node => getComputedStyle(node).borderImageSource), /data:image\/svg/);
    await page.screenshot({path:resolve(out,`jeu-${width}x${height}.png`),fullPage:true});
    for (let i=0;i<6;i++) {
      if (i>0) await choose("Lancer les dés");
      await choose("Valider les dés");
      if (i===0) await page.waitForFunction(() => {
        const image = document.querySelector("[data-competition-situation-art]");
        return image?.currentSrc.includes("germination-success.webp") && image.complete && image.naturalWidth > 0;
      });
      await choose(i===5 ? "Voir mon score" : "Étape suivante");
    }
    await wait("Score : 8,4/10");
    await choose("Inscrire ce score au duel");
    await wait("Participation engagée");
    await choose("Voir mes duels");
    await wait("Aucun duel résolu pour le moment.");
    assert.equal(await page.$("[data-competition-duel]"), null);
    board.duels=[{day:board.day,opponent:"Profil témoin",won:true,roundsWon:2,rounds:[{label:"Aspect",won:true,tieBreak:false},{label:"Arôme",won:false,tieBreak:false},{label:"Maîtrise",won:true,tieBreak:true}]}];
    board.ranking=[{rank:1,player:"Buddie",wins:1,duels:1,own:true}];
    await choose("Duels et classement");
    await wait("Victoire contre Profil témoin");
    const writesBefore=retries.length;
    await choose("Voir le duel");
    await page.waitForSelector("[data-competition-duel]");
    assert.equal(await page.$$eval('[data-competition-duel] li', els=>els.length),3);
    if (width===320) {
      await page.waitForFunction(()=>document.querySelectorAll("[data-round-revealed=true]").length===1,{timeout:3500});
      await page.waitForSelector('[data-competition-duel][data-finished="true"]');
    } else if (width!==1440) await choose("Passer l’animation");
    else assert.equal(await page.$eval('[data-competition-duel]', el=>el.dataset.finished),"true");
    await wait("Gagnée au départage");
    assert.equal(await page.$eval('[data-competition-duel]', el=>el.dataset.finished),"true");
    assert.equal(retries.length,writesBefore,"Animer un duel ne doit envoyer aucune commande");
    await choose("Retour aux duels");
    assert.equal(await page.$("[data-competition-duel]"), null);
    assert.ok(await assertFit(),JSON.stringify(await page.evaluate(()=>[innerWidth,document.documentElement.clientWidth,document.documentElement.scrollWidth,[...document.querySelectorAll("*")].filter(el=>el.getBoundingClientRect().right>document.documentElement.clientWidth+1).slice(0,15).map(e=>[e.tagName,e.className,e.getBoundingClientRect().right,getComputedStyle(e).width])])));
    await page.screenshot({path:resolve(out,`classement-${width}x${height}.png`),fullPage:true});
    board.day = "2026-12-17";
    board.closesAt = "2026-12-17T20:00:00Z";
    await page.reload();
    await wait("Participation engagée");
    await choose("Préparer la nouvelle tentative");
    await wait("Une tentative classée par cycle");
    assert.equal(board.ranked.day, "2026-12-16", "L'ouverture de la préparation ne doit pas créer une tentative");
    await choose("Retour au quartier");
    await page.waitForFunction(() => document.body.dataset.returned === "true");
    assert.deepEqual(faults, []);
    console.log(`${width}×${height}: six étapes, carrousel, réponse perdue, rechargement, inscription, attente, duel animé et classement, cycle suivant, retour : OK`);
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
