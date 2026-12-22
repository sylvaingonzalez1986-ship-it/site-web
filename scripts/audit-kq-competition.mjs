/** Real competition React component with synthetic HTTP receipts. No production calls. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { Launcher } from "chrome-launcher";
import puppeteer from "puppeteer-core";
import { createServer, transformWithOxc } from "vite";

const root = process.cwd();
const loic = process.argv.includes("--loic") || process.argv.includes("--loic-short");
const out = resolve(root, "output/kq-competition-ui");
await mkdir(out, { recursive: true });
const html = '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;padding:12px;background:#fff2d6;font-family:system-ui}</style><div id="root"></div><script>window.process={env:{NODE_ENV:"test"}};</script><script type="module" src="/@id/__x00__competition-entry.tsx"></script>';
const jsx = `import {createRoot} from "react-dom/client"; import {KqCompetition} from "/src/components/placard/KqCompetition"; createRoot(document.querySelector("#root")).render(<KqCompetition initialTutorial={${loic}} tutorialOwnerId="fixture-owner" onTutorialPracticeComplete={(id, source) => {document.body.dataset.tried=id;document.body.dataset.lessonSource=source;}} onReturn={() => document.body.dataset.returned = "true"} />);`;
const server = await createServer({ root, configFile: false, envDir: false, cacheDir: resolve(out, "vite-cache-estran-release"), resolve: { alias: { "@": resolve(root, "src") }, dedupe: ["react","react-dom"] },
  optimizeDeps:{include:["react","react-dom","react-dom/client","react/jsx-dev-runtime","react/jsx-runtime"]},
  oxc: { jsx: { runtime: "automatic" } }, plugins: [{ name: "competition-harness", enforce: "pre",
    configureServer(vite) { vite.middlewares.use((req, res, next) => { if (req.url !== "/") return next(); res.setHeader("Content-Type","text/html"); res.end(html); }); },
    resolveId(id) { return id === "competition-entry.tsx" || id === "next/image" ? "\0"+id : null; },
    async load(id) {
      const fixtureImage = 'import React from "react"; export default function Image({src, unoptimized, priority, fill, preload, ...props}) { return <img {...props} src={typeof src==="string"?src:src.src} />; }';
      const source = id === "\0competition-entry.tsx" ? jsx : id === "\0next/image" ? fixtureImage : null;
      return source ? (await transformWithOxc(source, id, {lang:"tsx",jsx:{runtime:"automatic"}})).code : null;
    },
  }], server: { host: "127.0.0.1", port: 0, hmr: false, watch: null } });
let browser;
try {
  await server.listen();
  const origin = "http://127.0.0.1:" + server.httpServer.address().port;
  browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || Launcher.getInstallations()[0], headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
  for (const [width, height] of (process.argv.includes("--landscape") ? [[844,390]] : process.argv.includes("--context-cycle") ? [[390,844]] : process.argv.includes("--loic-short") ? [[320,568],[568,320]] : [[320, 640], [390, 844], [844, 390], [1440, 900]])) {
    // A new local save profile per viewport, retained across its own reloads.
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport({ width, height, isMobile: width < 1000, hasTouch: width < 1000 });
    if(width===1440) await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}]);
    const faults = [];
    const noLegacy = process.argv.includes("--no-legacy");
    const tableDa = noLegacy || process.argv.includes("--table-da");
    let legacyCalls = 0;
    let boardReads = 0;
    let boardWrites = 0;
    let requiresLogin = false;
    page.on("pageerror", error => faults.push(error.stack ?? error.message));
    const stages = ["Germination", "Enracinement", "Croissance", "Floraison", "Récolte", "Séchage & affinage"];
    const card = {code:"BOTTE-018",stages:["Germination","Floraison","Récolte"],name:"Thermomètre infrarouge",rarity:"Peu commune",timing:"Après les dés",description:"Relance le dé le plus faible. Récupère 1 XP si sa valeur augmente.",xp:2};
    const card2 = {code:"BOTTE-006",stages,name:"Deuxième chance",rarity:"Rare",timing:"Après les dés",description:"Relance les dés les plus faibles.",xp:2};
    const board = {day:"2026-12-16",closesAt:"2026-12-16T20:00:00Z",rankedOpen:true,
      buddies:[{code:"fixture-buddy",name:"Buddie témoin",rarity:"Argent",imageUrl:"",advantage:1,available:true},{code:"fixture-buddy-2",name:"Second Buddie",rarity:"Épique",imageUrl:"",advantage:3,available:false,rotationRemaining:1}],
      cards:[card,card2],ranked:null,practice:null,duels:[],ranking:[]};
    const receipts = new Map(), retries = [];
    let emittedLoss = false;
    await page.setRequestInterception(true);
    page.on("request", async request => {
      if (!request.url().startsWith(origin + "/")) return request.abort();
      if(tableDa && new URL(request.url()).pathname === "/compte/connexion") return request.respond({status:200,body:"Connexion témoin"});
      if (tableDa && new URL(request.url()).pathname === "/api/arena/placard/competition-v8") {
        if (request.method() !== "GET") { boardWrites++; return request.abort(); }
        boardReads++;
        if(requiresLogin) return request.respond({status:401,contentType:"application/json",body:JSON.stringify({error:"Non connecté"})});
        return request.respond({status:200,contentType:"application/json",body:JSON.stringify({
          me:{id:"fixture",name:"Buddie témoin"},owned:[1],rest:[],game:{id:"partie-du-jour-en-cours"},entries:[],now:Date.now(),
          endsAt:Date.now()+3600000,day:"2026-12-20",liveDay:"2026-12-20",edition:9,total:0,
        })});
      }
      if (!request.url().endsWith("/api/arena/placard/competition")) return request.continue();
      legacyCalls++;
      const ok = data => request.respond({status:200,contentType:"application/json",body:JSON.stringify(data)});
      if (request.method() === "GET") return ok(board);
      const cmd = JSON.parse(request.postData());
      retries.push(cmd);
      if (receipts.has(cmd.key)) return ok(receipts.get(cmd.key));
      if (cmd.action === "start") board[cmd.mode] = {id:"fixture",revision:0,mode:cmd.mode,day:board.day,closesAt:board.closesAt,stage:stages[0],phase:"prepare",stageIndex:0,buddieCode:"fixture-buddy",buddieName:"Buddie témoin",buddieAdvantage:1,xp:2,quality:0,pressure:0,dice:null,situation:{code:"SIT-007",name:"Nuit un peu fraîche",story:"La jeune pousse attend que les conditions deviennent plus accueillantes.",target:2,artwork:{src:"/app/kanab-quest/situations/situation-SIT-007-nuit-fraiche-v3.webp",alt:"Illustration de la jeune pousse."}},history:[],cards:cmd.deck.map(code => ({...board.cards.find(item=>item.code===code),allowed:false,used:false,reason:"Après les dés"})),notices:[],result:null,submitted:false,expired:false};
      else {
        const run = board[loic ? "practice" : "ranked"];
        assert.equal(run.revision, cmd.revision);
        run.revision++;
        if (cmd.action === "roll") { run.phase = "rolled"; run.dice = [1, 5, 6]; run.situation.preview = {total:2,target:2,dangers:1,outcome:"fragile"}; run.cards.forEach(c => c.allowed = !c.used); }
        if (cmd.action === "card") { const played=run.cards.find(card=>card.code===cmd.code); assert.ok(played && !played.used); played.allowed=false; played.used=true; run.dice=[4,5,6];run.situation.preview={total:3,target:2,dangers:0,outcome:"critical"}; run.xp--; }
        if (cmd.action === "resolve") {
          run.phase="resolved"; delete run.situation.preview; run.quality++;
          if (run.stageIndex === 0) run.situation.verdict = {label:"Germination · Réussite",trait:"Réveil énergique",artwork:{src:"/app/kanab-quest/reactions/stages-v3/germination-success.webp",alt:"Loïc satisfait devant la pousse."}};
          run.history.push({stage:run.stage,situation:"Témoin",dice:run.dice,total:3,target:2,outcome:"success",trait:"Réussite témoin",qualityDelta:1});
        }
        if (cmd.action === "next") { if (run.stageIndex < 5) { run.stageIndex++;run.stage=stages[run.stageIndex];run.phase="prepare";run.dice=null;delete run.situation.verdict; } else { run.phase="complete";run.result={score:8.4,stats:{appearance:82,aroma:84}}; } }
        if (cmd.action === "submit") {
          run.submitted=true;
          board.entries=[{day:run.day,status:"registered",duels:0}];
        }
      }
      receipts.set(cmd.key, structuredClone(board));
      if (cmd.action === "roll" && !emittedLoss) { emittedLoss = true; return request.abort(); }
      return ok(board);
    });
    const choose = async text => {
      const match = await page.waitForFunction(label => [...document.querySelectorAll("button")].find(el => !el.disabled && el.textContent.trim() === label), {}, text)
        .catch(async () => { throw new Error(JSON.stringify({wantedButton:text,body:await page.evaluate(()=>document.body.innerText),retries,faults})); });
      const button = match.asElement();
      if(width<1000 && process.env.KQ_COMPETITION_TOUCH==="1") await button.tap();
      else { await button.focus(); await page.keyboard.press("Enter"); }
      await match.dispose();
    };
    const wait = needle => page.waitForFunction(text => document.body.innerText.includes(text), { timeout: loic ? 25_000 : 5_000 }, needle).catch(async () => { throw new Error(JSON.stringify({ needle, body: await page.evaluate(() => document.body.innerText), retries, faults })); });
    const assertFit = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    await page.goto(origin);
    if (noLegacy) {
      const openHall = async () => {
        await page.goto(origin);
        await page.waitForSelector('[data-arena-station="competition-table"]',{visible:true});
        assert.ok(!await page.evaluate(()=>/Historique de l.ancienne table|Ancienne table de dés/i.test(document.body.innerText)));
      };
      await openHall();
      const guide = await page.waitForFunction(()=>[...document.querySelectorAll("button")].find(el=>el.textContent.trim()==="Entraînement guidé avec Loïc"));
      await page.waitForFunction(()=>["fallback","live"].includes(document.querySelector("[data-hall-scene]")?.dataset.hallScene));
      await guide.asElement().evaluate(el=>el.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"}));
      await page.waitForFunction(()=>{const el=[...document.querySelectorAll("button")].find(e=>e.textContent.trim()==="Entraînement guidé avec Loïc"); const r=el?.getBoundingClientRect();return r&&r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
      await choose("Entraînement guidé avec Loïc");
      await page.waitForSelector("[data-loic-v9-launch]",{visible:true}).catch(async error => {
        await page.screenshot({path:resolve(out,`arene-guide-refus-${width}x${height}.png`)});
        throw new Error(JSON.stringify({message:error.message,width,height,body:await page.evaluate(()=>document.body.innerText),faults}));
      });
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll("h1,h2,h3")].some(el=>el.textContent.trim()==="La Table de dés avec Loïc")));
      await choose("Retour à l’Arène");
      await page.waitForSelector('[data-arena-station="competition-table"]',{visible:true});
      const station = await page.$('[data-arena-station="competition-table"]');
      if(width<1000) await station.tap(); else { await station.focus(); await page.keyboard.press("Enter"); }
      await page.waitForSelector("[data-arena-table-art]",{visible:true});
      assert.deepEqual(await page.$$eval("[data-loic-arena-modes] button", nodes=>nodes.map(n=>n.textContent.trim())),["Partie du jour","Classement des duels","Mes cartes","Duel à deux","Entraînement"]);
      assert.ok(!await page.evaluate(()=>/Historique de l.ancienne table|Ancienne table de dés/i.test(document.body.innerText)));
      assert.ok(await assertFit());
      await page.screenshot({path:resolve(out,`arene-sans-historique-${width}x${height}.png`)});
      await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),choose("Classement des duels")]);
      assert.equal(new URL(page.url()).pathname,"/kanab-quest/arene-v9/index.html");
      assert.equal(new URL(page.url()).searchParams.get("vue"),"classement");
      assert.equal(legacyCalls,0); assert.equal(boardWrites,0);
      assert.deepEqual(faults,[]);
      await context.close();
      console.log(`${width}×${height} · Arène actuelle, Loïc, classement V9 et zéro appel legacy`);
      continue;
    }
    if (tableDa) {
      const station = await page.waitForSelector('[data-arena-station="competition-table"]',{visible:true});
      if (width < 1000) await station.tap();
      else { await station.focus(); await page.keyboard.press("Enter"); }
      await page.waitForSelector("[data-arena-table-art]",{visible:true});
      await page.waitForFunction(()=>document.activeElement?.id==="competition-modes-heading");
      assert.ok(await assertFit());
      assert.ok(await page.$eval("[data-arena-table-art]",el=>getComputedStyle(el).backgroundImage.includes("table-joueur-estran-v1.webp")));
      await page.evaluate(async () => {
        const response = await fetch("/kanab-quest/arene-v9/table-joueur-estran-v1.webp");
        if (!response.ok || !(await createImageBitmap(await response.blob())).width) throw new Error("Illustration manquante");
      });
      const day = await page.evaluate(()=>[...document.querySelectorAll("button")].find(el=>el.textContent.trim()==="Partie du jour")?.getBoundingClientRect().toJSON());
      assert.ok(day && day.height>=44);
      if(height>=640) assert.ok(day.bottom<=height,JSON.stringify(day));
      assert.ok(await page.$("[data-loic-arena-modes] details:not([open])"));
      assert.deepEqual(await page.$$eval("[data-loic-arena-modes] button", nodes=>nodes.map(n=>n.textContent.trim())),["Partie du jour","Classement des duels","Mes cartes","Duel à deux","Entraînement"]);
      assert.equal(retries.length,0);
      await page.screenshot({path:resolve(out,`table-da-${width}x${height}.png`),fullPage:true});
      await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),choose("Entraînement")]);
      assert.equal(new URL(page.url()).searchParams.get("vue"),"entrainement");
      await page.waitForSelector('[data-act="solo"]',{visible:true});
      await choose("Contre l’ordinateur");
      await page.waitForSelector(".table.play7 > header.stage",{visible:true});
      assert.ok(await assertFit());
      assert.equal(await page.$$(".table.play7 [data-act^=slot-]").then(nodes=>nodes.length),4);
      assert.ok(await page.$eval(".table.play7 > header.stage",el=>getComputedStyle(el).backgroundImage.includes("table-joueur-estran-v1.webp")));
      await page.screenshot({path:resolve(out,`joueur-da-${width}x${height}.png`),fullPage:true});
      const press = async selector => {
        // The real table ignores repeat advance/confirm gestures for 310 ms.
        if (selector.includes('data-act="lock"') || selector.includes('data-act="next"')) {
          await new Promise(resolve => setTimeout(resolve, 330));
        }
        const button = await page.waitForSelector(selector,{visible:true});
        if(width<1000 && process.env.KQ_COMPETITION_TOUCH==="1") await button.tap();
        else { await button.focus(); await page.keyboard.press("Enter"); }
      };
      await press('.table.play7 [data-act="slot-0"]');
      await page.waitForSelector('.table.play7 [data-act="slot-0"][aria-pressed="true"]');
      await press('.table.play7 [data-act="slot-1"]');
      await page.waitForFunction(()=>![...document.querySelectorAll(".table.play7 .lane")].some(el=>el.getAttribute("aria-pressed")==="true"));
      for(let stage=0; stage<6; stage++) {
        await press('.table.play7 [data-act="lock"]:not(:disabled)');
        await page.waitForSelector(".table.revealed > header.stage",{visible:true});
        assert.ok(await assertFit(),`Verdict ${stage+1} : débordement à ${width}px`);
        assert.ok(await page.$eval(".table.revealed > header.stage",el=>getComputedStyle(el).backgroundImage.includes("table-joueur-estran-v1.webp")));
        if(stage===0 || stage===5) await page.screenshot({path:resolve(out,`verdict-${stage+1}-da-${width}x${height}.png`),fullPage:true});
        if(stage<5) {
          await press('.table.revealed [data-act="next"]');
          await page.waitForSelector(".table.play7 > header.stage",{visible:true});
        }
      }
      assert.ok(await page.$('.table.revealed [data-act="fresh"]'));
      assert.equal(boardReads,1);
      if (width===390) {
        const openTable = async () => {
          await page.goto(origin);
          await press('[data-arena-station="competition-table"]');
          await page.waitForSelector("[data-arena-table-art]",{visible:true});
        };
        await openTable();
        await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),choose("Mes cartes")]);
        assert.equal(new URL(page.url()).pathname,"/kanab-quest/bottes-v10/index.html");
        await openTable();
        await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),choose("Duel à deux")]);
        const duoUrl=page.url();
        assert.equal(new URL(duoUrl).searchParams.get("vue"),"duel-local");
        await choose("Préparer le deuxième deck");
        await choose("Valider et passer");
        for(let stage=0; stage<6; stage++) {
          await new Promise(resolve=>setTimeout(resolve,330));
          await choose("Je suis le joueur 1");
          await new Promise(resolve=>setTimeout(resolve,330));
          await choose("Valider et passer");
          await new Promise(resolve=>setTimeout(resolve,330));
          await choose("Je suis le joueur 2");
          await press('.table.play7 [data-act="lock"]:not(:disabled)');
          await page.waitForSelector(".table.revealed > header.stage",{visible:true});
          assert.ok(await assertFit());
          if(stage<5) await press('.table.revealed [data-act="next"]');
        }
        assert.ok(await page.$('.table.revealed [data-act="fresh"]'));
        assert.equal(boardWrites,0,"Le duel local ne doit jamais écrire au championnat");
        requiresLogin=true;
        await page.goto(duoUrl);
        await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),choose("Me connecter")]);
        const login=new URL(page.url());
        assert.equal(login.pathname,"/compte/connexion");
        assert.ok(login.searchParams.get("next")?.endsWith("?vue=duel-local"));
        await openTable();
        await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),choose("Classement des duels")]);
        assert.equal(new URL(page.url()).searchParams.get("vue"),"classement");
        await openTable();
        await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),choose("Partie du jour")]);
        assert.equal(new URL(page.url()).pathname,"/kanab-quest/arene-v9/index.html");
        assert.equal(new URL(page.url()).searchParams.get("vue"),null);
        await wait("Connexion au jeu");
        assert.equal(boardWrites,0);
      }
      assert.equal(boardWrites,0);
      assert.equal(retries.length,0);
      assert.deepEqual(faults,[]);
      console.log(JSON.stringify({width,height,tableIllustree:true,partieVisible:day.bottom<=height,entrainementEtapes:6,serverWrites:0}));
      await context.close();
      continue;
    }
    if (loic) {
      await page.waitForSelector('[data-competition-ready="true"] [data-loic-dice-guide]', {timeout:45_000});
      await wait("Choisir l’entraînement");
      await choose("Me montrer");
      assert.equal(await page.evaluate(()=>document.activeElement?.dataset.loicDiceControl), "practice");
      assert.equal(retries.length,0);
      assert.equal(await page.evaluate(()=>document.body.dataset.tried),undefined);
      await choose("Entraînement");
      await wait("Sélectionner un Buddie");
      await choose("Choisir ce Buddie");
      await wait("Préparer la main");
      await choose("Commencer l’entraînement");
      await wait("Lire et lancer");
      await choose("Lancer les dés");
      await wait("Vérifier l’action");
      await choose("Vérifier cette action");
      await wait("Lire le lancer");
      assert.equal(retries.at(-1).key,retries.at(-2).key);
      assert.equal(board.practice.history.length,0,"Les dés non validés ne prouvent aucun verdict");
      assert.equal(await page.evaluate(()=>document.body.dataset.tried),undefined);
      await choose("Mettre l’aide en pause");
      assert.equal(await page.$("[data-loic-dice-guide]"),null);
      await choose("Aide de Loïc pour la Table");
      await wait("Lire le lancer");
      board.ranked={...board.practice,id:"other-ranked-attempt",mode:"ranked"};
      const writesBeforeReload=retries.length;
      await page.reload();
      await wait("Reprends ta tentative en cours");
      await choose("Entraînement");
      await wait("Lire le lancer");
      assert.equal(await page.$eval("[data-loic-dice-attempt]", e=>e.dataset.loicDiceAttempt),board.practice.id);
      assert.equal(retries.length,writesBeforeReload);
      for (let i=0;i<6;i++) {
        if(i>0) await choose("Lancer les dés");
        await choose("Valider les dés");
        await wait(`${i+1}/6 étapes confirmées`);
        assert.equal(await page.evaluate(()=>document.body.dataset.tried),undefined);
        await choose(i===5 ? "Voir mon score" : "Étape suivante");
      }
      await wait("Essayé · 6/6 étapes confirmées");
      assert.equal(await page.evaluate(()=>document.body.dataset.tried),board.practice.id);
      assert.ok(await assertFit());
      assert.equal(await page.$('[data-loic-dice-current="ranking"] button:not(:disabled)[data-loic-dice-control="ranking"]')!==null,true);
      assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll("button")).some(n=>n.textContent.includes("Inscrire ce score"))),false);
      await choose("Voir le classement de la Table");
      await wait("La partie d’entraînement n’est pas inscrite ici.");
      assert.equal(retries.filter(cmd=>cmd.action==="start").length,1);
      assert.equal(retries.filter(cmd=>cmd.action==="start")[0].mode,"practice");
      assert.equal(retries.filter(cmd=>cmd.action==="submit" || cmd.action==="card").length,0);
      assert.equal(board.ranked.id,"other-ranked-attempt");
      assert.equal(await page.evaluate(()=>document.body.dataset.lessonSource),"practice");
      // A player with a Buddie but no cards may compare both loan hands.
      // Keep genuine practice and ranked attempts on the server throughout.
      board.cards = [];
      const beforeTrial = structuredClone(board);
      const writesBeforeTrial = retries.length;
      await page.reload();
      for (const size of [2, 6]) {
        const label = `Essayer ${size} cartes`;
        await choose(label);
        await wait(`${size} cartes prêtées`);
        await choose("Lancer les dés");
        await choose("Valider les dés");
        await choose("Étape suivante");
        await choose("Lancer les dés");
        await choose("Voir ma main · 1 carte jouable");
        assert.equal(await page.evaluate(()=>document.activeElement?.dataset.botteCarousel),"hand");
        await choose("Jouer Deuxième chance");
        await wait("Déjà jouée");
        await page.waitForFunction(()=>document.activeElement?.dataset.loicDiceControl === "resolve");
        assert.ok(await assertFit());
        const id = await page.$eval("[data-loic-dice-attempt]", e=>e.dataset.loicDiceAttempt);
        await page.waitForFunction(count=>{
          const raw = localStorage.getItem("kq:loic-dice-example:v2:"+count+":fixture-owner");
          return raw && JSON.parse(raw).moves.at(-1)==="BOTTE-006";
        }, {}, size);
        await page.reload();
        await choose(label);
        await wait("Déjà jouée");
        assert.equal(await page.$eval("[data-loic-dice-attempt]", e=>e.dataset.loicDiceAttempt),id);
        assert.equal(await page.evaluate(()=>Array.from(document.querySelectorAll("button")).some(n=>n.textContent.includes("Inscrire ce score"))),false);
        if (size === 6) {
          await page.$eval("[data-competition-card-art]", async image => {
            image.scrollIntoView({block:"center"});
            await image.decode();
          });
          await page.screenshot({path:resolve(out,`pret-${width}x${height}.png`),fullPage:width<1000});
          for (let stage=1; stage<6; stage++) {
            if (stage>1) await choose("Lancer les dés");
            await choose("Valider les dés");
            await choose(stage===5 ? "Voir mon score" : "Étape suivante");
          }
          await wait("Essayé · 6/6 étapes essayées");
          assert.equal(await page.evaluate(()=>document.body.dataset.lessonSource),"example");
        }
        await choose("Quitter l’essai");
        await wait("Score : 8,4/10");
        await choose("Changer de mode");
      }
      assert.equal(retries.length,writesBeforeTrial,"Aucun envoi pendant le prêt, la reprise ou le retour");
      assert.deepEqual(board,beforeTrial);
      console.log(JSON.stringify({width,height,loan:[2,6],stateRestored:true,requestsDuringTrial:retries.length-writesBeforeTrial}));
      if (width === 320) {
        const writesBeforeExample=retries.length;
        board.buddies=[];
        board.practice=null;
        await page.reload();
        await choose("Entraînement");
        await wait("Essayer sans Buddie");
        await choose("Essayer ou reprendre avec un Buddie prêté");
        await wait("Exemple local");
        await choose("Lancer les dés");
        await wait("Lire le lancer");
        const sampleId=await page.$eval("[data-loic-dice-attempt]", e=>e.dataset.loicDiceAttempt);
        await page.waitForFunction(()=>localStorage.getItem("kq:loic-dice-example:v1:fixture-owner"));
        await page.reload();
        await choose("Entraînement");
        await choose("Essayer ou reprendre avec un Buddie prêté");
        await wait("Lire le lancer");
        assert.equal(await page.$eval("[data-loic-dice-attempt]", e=>e.dataset.loicDiceAttempt),sampleId);
        for (let i=0;i<6;i++) {
          if(i>0) await choose("Lancer les dés");
          await choose("Valider les dés");
          await wait(`${i+1}/6 étapes essayées`);
          await choose(i===5 ? "Voir mon score" : "Étape suivante");
        }
        await wait("Essayé · 6/6 étapes essayées");
        assert.match(await page.evaluate(()=>document.body.dataset.tried),/^loic-example:/);
        assert.equal(await page.evaluate(()=>document.body.dataset.lessonSource),"example");
        assert.equal(retries.length,writesBeforeExample,"Aucun geste de l’exemple n’atteint l’API");
      }
      assert.deepEqual(faults,[]);
      console.log(`${width}×${height}: Loïc, main facultative, reprise, même tentative, six preuves et zéro inscription : OK`);
      await context.close();
      continue;
    }
    const station = id => page.waitForSelector(`[data-arena-station="${id}"]`, {visible:true});
    const pickScene = async id => {
      const canv = await page.$('[data-hall-scene="live"] canvas');
      await canv.evaluate(el=>el.scrollIntoView({block:"center"}));
      const b = await canv.boundingBox();
      for (let y=27;y<=64;y+=4) for(let x=28;x<=80;x+=4) {
        const px=b.x+b.width*x/100,py=b.y+b.height*y/100;
        await page.mouse.move(px,py);
        if (await canv.evaluate((el,wanted)=>el.closest('[data-hall-scene]').dataset.hallHover===wanted,id)) {
          if(width<1000) await page.touchscreen.tap(px,py); else await page.mouse.click(px,py);
          return;
        }
      }
      throw new Error(`La géométrie ${id} n’est pas sélectionnable à ${width}×${height}`);
    };
    const openFromHall = async id => {
      const el = await station(id);
      if (width<1000 && process.env.KQ_COMPETITION_TOUCH==="1") await el.tap();
      else { await el.focus(); await page.keyboard.press("Enter"); }
    };
    await page.waitForSelector('[data-hall-scene="live"] canvas',{timeout:8500}).catch(async error=>{console.log(await page.evaluate(()=>[document.body.innerText,document.querySelector("[data-hall-scene]")?.dataset.hallScene]),faults);throw error;});
    await page.waitForSelector('canvas[data-granite="illustrated"]');
    assert.ok(await assertFit());
    if (process.argv.includes("--context-cycle")) {
      const selector = '[data-hall-scene="live"] canvas';
      await page.$eval(selector, canvas => {
        const extension = canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context");
        if (!extension) throw new Error("WEBGL_lose_context indisponible");
        canvas.auditRestoreContext = () => extension.restoreContext();
        extension.loseContext();
      });
      const fallback = '[data-hall-scene="fallback"]';
      await page.waitForSelector(fallback);
      assert.ok(await page.$(`${fallback} button[data-hall-hotspot="competition-board"]`));
      await page.$eval(`${fallback} canvas`, canvas => canvas.auditRestoreContext());
      await page.waitForSelector(selector);
      for (let cycle = 0; cycle < 3; cycle++) {
        await openFromHall("competition-board");
        await wait("Classement des sept dernières journées closes");
        assert.equal(await page.$('canvas[data-granite="illustrated"]'), null);
        await choose("Retour à l’intérieur");
        await page.waitForSelector(selector);
        assert.equal(await page.$$(selector).then(nodes => nodes.length), 1);
      }
      assert.deepEqual(faults, []);
      assert.equal(retries.length, 0);
      console.log(JSON.stringify({width,height,webglLostAndRestored:true,sceneCycles:3,gameWrites:0}));
      await context.close();
      continue;
    }
    await page.screenshot({path:resolve(out,`arene-${width}x${height}.png`),fullPage:true});
    if (width===390) await pickScene("competition-board"); else await openFromHall("competition-board");
    await wait("Classement des sept dernières journées closes");
    assert.equal(retries.length,0);
    await choose("Retour à l’intérieur");
    await page.waitForFunction(()=>document.activeElement?.dataset.arenaStation==="competition-board");
    await page.waitForSelector('[data-hall-scene="live"] canvas');
    if (width===390) await pickScene("competition-table"); else await openFromHall("competition-table");
    await wait("Pas encore disponible.");
    await choose("Duel classé");
    await wait("Une tentative classée par cycle");
    assert.equal(retries.length,0);
    await choose("Suivant ›");
    await wait("Second Buddie");
    await wait("Joue encore une autre variété");
    await choose("‹ Précédent");
    await choose("Choisir ce Buddie");
    await choose("Ajouter à ma sélection");
    await page.focus('[data-botte-carousel="deck"]');
    await page.keyboard.press("ArrowRight");
    await wait("Deuxième chance");
    await wait("Toutes les étapes");
    assert.equal(await page.$eval('[data-botte-carousel="deck"] article', el=>el.dataset.botteRarity),"rare");
    await choose("Ajouter à ma sélection");
    await wait("Une tentative classée par cycle");
    await wait("2 cartes en main");
    assert.ok(await assertFit());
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
    await wait("1 danger actif");
    await wait("Fragile si tu valides");
    await choose("Jouer Thermomètre infrarouge");
    await wait("Réussite critique si tu valides");
    await wait("Déjà jouée");
    await page.reload();
    await openFromHall("competition-table");
    await choose("Duel classé");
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
    await wait("Inscription reçue");
    await choose("Voir mes duels");
    await wait("Aucun duel résolu pour le moment.");
    assert.equal(await page.$("[data-competition-duel]"), null);
    board.day = "2026-12-17";
    board.closesAt = "2026-12-17T20:00:00Z";
    board.entries = [{day:board.ranked.day,status:"calculating",duels:0},{day:"2026-12-15",status:"alone",duels:0}];
    board.rankingCalculating = true;
    await choose("Actualiser le classement");
    await wait("En calcul");
    await wait("Sans adversaire");
    await wait("Classement provisoire");
    board.entries[0] = {day:board.ranked.day,status:"complete",duels:1};
    board.rankingCalculating = false;
    board.duels=[{day:board.ranked.day,opponent:"Profil témoin",won:true,roundsWon:2,rounds:[{label:"Aspect",won:true,tieBreak:false,ownScore:82.5,opponentScore:75,explanation:"Aspect et vigueur."},{label:"Arôme",won:false,tieBreak:false},{label:"Maîtrise",won:true,tieBreak:true}]}];
    board.ranking=[{rank:1,player:"Buddie",wins:1,duels:1,own:true}];
    await choose("Retour à l’intérieur");
    await openFromHall("competition-board");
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
    await page.focus("[data-competition-duel] summary");
    await page.keyboard.press("Enter");
    await wait("Aspect et vigueur.");
    await wait("Toi · 82,5");
    await wait("Profil témoin · 75");
    assert.ok(await assertFit());
    assert.equal(await page.$eval('[data-competition-duel]', el=>el.dataset.finished),"true");
    assert.equal(retries.length,writesBefore,"Animer un duel ne doit envoyer aucune commande");
    await choose("Retour aux duels");
    assert.equal(await page.$("[data-competition-duel]"), null);
    assert.ok(await assertFit(),JSON.stringify(await page.evaluate(()=>[innerWidth,document.documentElement.clientWidth,document.documentElement.scrollWidth,[...document.querySelectorAll("*")].filter(el=>el.getBoundingClientRect().right>document.documentElement.clientWidth+1).slice(0,15).map(e=>[e.tagName,e.className,e.getBoundingClientRect().right,getComputedStyle(e).width])])));
    await page.screenshot({path:resolve(out,`classement-${width}x${height}.png`),fullPage:true});
    await page.reload();
    await openFromHall("competition-table");
    await choose("Duel classé");
    await wait("Résultat disponible");
    await choose("Préparer la nouvelle tentative");
    await wait("Une tentative classée par cycle");
    assert.equal(board.ranked.day, "2026-12-16", "L'ouverture de la préparation ne doit pas créer une tentative");
    await choose("Retour au quartier");
    await page.waitForFunction(() => document.body.dataset.returned === "true");
    if (width===320) {
      await page.evaluateOnNewDocument(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(kind,...args) {
          return String(kind).startsWith("webgl") ? null : original.call(this,kind,...args);
        };
      });
      await page.reload();
      await page.waitForSelector('[data-hall-scene="fallback"]');
      assert.ok(await page.evaluate(async () => (await fetch("/placard/ui/competition/arene-estran-plein-air-v2.webp")).ok));
      const illustratedBoard = await page.waitForSelector('button[data-hall-hotspot="competition-board"]', {visible:true});
      await illustratedBoard.tap();
      await wait("Classement des sept dernières journées closes");
      await choose("Retour à l’intérieur");
      const illustratedTable = await page.waitForSelector('button[data-hall-hotspot="competition-table"]', {visible:true});
      await illustratedTable.tap();
      await wait("Pas encore disponible.");
    }
    assert.deepEqual(faults, []);
    console.log(`${width}×${height}: six étapes, carrousel, réponse perdue, rechargement, inscription, attente, duel animé et classement, cycle suivant, retour : OK`);
    await context.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
