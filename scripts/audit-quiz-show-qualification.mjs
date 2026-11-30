/** Run against the isolated school preview. A fresh SQL tournament is created for this browser. */
import assert from 'node:assert/strict';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Launcher } from 'chrome-launcher';
import puppeteer from 'puppeteer-core';
import { createTournamentFixture, tournamentFixtureOwner } from './school-tournament-fixture.mjs';

const before = process.argv.includes('--before');
const out = resolve('output/quiz-show-qualification', before ? 'avant' : 'apres');
const origin = 'http://127.0.0.1:' + (process.env.NAVIGATION_AUDIT_PORT || '3248');
const url = origin + '/arene/placard?view=school&section=tournament';
const api = '/api/arena/placard/school/tournament';
await mkdir(out, { recursive: true });
const owner = tournamentFixtureOwner(1);
const fixture = await createTournamentFixture({ now: '2026-11-27T14:00:00+01:00', legacy: before });
const browser = await puppeteer.launch({
  executablePath: Launcher.getInstallations()[0], headless: true,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
});
const report = { browser: await browser.version(), environment: 'Chrome headless, preview Vite et PostgreSQL PGlite locaux, profil fictif', checks: [], frames: [], captures: [], errors: [] };
const page = await browser.newPage();
await page.evaluateOnNewDocument(() => {
  window.audienceCues = 0;
  const startAudio = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    window.audienceCues++;
    return startAudio.apply(this, args);
  };
  const counts = new WeakMap();
  window.quizShowDraws = canvas => counts.get(canvas) || 0;
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const draw = WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name] = function (...args) {
      counts.set(this.canvas, (counts.get(this.canvas) || 0) + 1);
      return draw.apply(this, args);
    };
  }
});
let failNext;
let snapshot;
const images = new Set();
page.on('response', response => {
  const parsed = new URL(response.url());
  if (parsed.origin === origin && parsed.pathname.startsWith('/placard/') && response.ok() && /\.(webp|png|glb|mp3|ogg|wav)$/i.test(parsed.pathname)) images.add(parsed.pathname);
});
await page.setViewport({ width: 1440, height: 900 });
await page.setRequestInterception(true);
page.on('pageerror', error => report.errors.push(error.message));
page.on('request', async request => {
  if (new URL(request.url()).pathname !== api) return request.continue();
  try {
    const command = request.method() === 'POST' ? JSON.parse(request.postData()) : null;
    if (failNext && command?.action === failNext) {
      failNext = undefined;
      return request.respond({ status: 503, contentType: 'application/json', body: JSON.stringify({error:'Connexion interrompue pour la recette.'}) });
    }
    const result = await fixture.request(request.method(), command, owner);
    if (command) console.log(command.action, result.status, result.body.room?.qualification?.phase || result.body.room?.status || result.body.code);
    if (result.status === 200) snapshot = result.body;
    return request.respond({ status: result.status, contentType: 'application/json', body: JSON.stringify(result.body) });
  } catch (error) {
    report.errors.push(error.message);
    if (!request.isInterceptResolutionHandled()) await request.abort();
  }
});
async function sizes(name, selector, widths = [1440, 320]) {
  for (const width of widths) {
    await page.setViewport({ width, height: width === 1440 ? 900 : 740, hasTouch: width < 600, deviceScaleFactor: 1 });
    await page.waitForSelector(selector, {visible:true});
    await page.$eval(selector, el => {
      el.scrollIntoView({ block: 'start', behavior: 'instant' });
      const header = el.closest('[data-placard-view]')?.querySelector('#placard-content > header');
      const overlap = (header?.getBoundingClientRect().bottom ?? 0) + 8 - el.getBoundingClientRect().top;
      if (overlap <= 0) return;
      let scroller = el.parentElement;
      while (scroller && (scroller.scrollHeight <= scroller.clientHeight || !/auto|scroll/.test(getComputedStyle(scroller).overflowY))) {
        scroller = scroller.parentElement;
      }
      (scroller ?? document.scrollingElement)?.scrollBy({top: -overlap, behavior:'instant'});
    });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    assert(scrollWidth <= width + 1, name + ' overflows at ' + width + 'px: ' + scrollWidth);
    const file = name + '-' + width + '.png';
    await page.screenshot({ path: resolve(out, file) });
    report.captures.push(file);
  }
}
async function measure(label) {
  const sample = await page.evaluate(async () => {
    const frames = [];
    const canvas = document.querySelector('[data-quizzshow-scene=tournament] canvas');
    let draws = canvas ? window.quizShowDraws(canvas) : 0;
    let drawsDuringSample = 0, renderedFrames = 0;
    let last = await new Promise(requestAnimationFrame);
    for (let index = 0; index < 60; index++) {
      const now = await new Promise(requestAnimationFrame);
      frames.push(now - last); last = now;
      const current = canvas ? window.quizShowDraws(canvas) : 0;
      if (current > draws) renderedFrames++;
      drawsDuringSample += current - draws;
      draws = current;
    }
    frames.sort((a,b) => a-b);
    const art = performance.getEntriesByType('resource').filter(entry => /\.(webp|png|glb|mp3|ogg|wav)(?:\?|$)/i.test(entry.name));
    return { width: innerWidth, dpr: devicePixelRatio, frames: frames.length, medianMs: frames[30], p95Ms: frames[56], measuredMs: frames.reduce((n,t) => n + t,0), renderedFrames, drawsDuringSample, loadedAssetBytes: art.reduce((n,e) => n + e.encodedBodySize, 0), assets: art.length };
  });
  const files = [...images].sort();
  const sizes = await Promise.all(files.map(file => stat(resolve('public', '.' + file))));
  report.frames.push({ label, ...sample, distinctPublicAssetFiles: files, cumulativePublicAssetBytes: sizes.reduce((n, info) => n + info.size, 0) });
}
const phase = name => '[data-qualification-phase="' + name + '"]';
const wait = selector => page.waitForSelector(selector, {visible:true, timeout:60000});
async function keyboardAction(selector, key = 'Enter') {
  await wait(selector);
  await page.focus(selector);
  await page.keyboard.press(key);
}
async function fullShow() {
  await wait('[data-qualification-start]:enabled');
  assert(await page.evaluate(() => window.audienceCues > 0));
  await keyboardAction('[data-quiz-show-sound]');
  assert.equal(await page.evaluate(() => localStorage.getItem('kq-quiz-show-audio')), 'off');
  report.checks.push('Ambiance du public déclenchée à l’entrée. Son coupé avant les deux réponses et jusqu’au fauteuil.');
  await keyboardAction('[data-qualification-start]:enabled');
  await wait(phase('format'));
  const roomId = snapshot.room.id;
  const [{ qualification_plan: bank, plan: timed }] = (await fixture.db.query(
    'SELECT qualification_plan, plan FROM public.kq_school_tournament_rooms WHERE id=$1', [roomId],
  )).rows;
  const own = bank[snapshot.room.players.find(p => p.userId === owner).seat - 1];
  assert.equal(own.length, 2);
  const raw = snapshot.room.qualification;
  assert.deepEqual(raw.question.options, []);
  assert.deepEqual(raw.results, []);
  assert.equal(snapshot.room.question, null);
  assert(!JSON.stringify(snapshot).includes('correctOptionId'));
  assert(!JSON.stringify(snapshot).includes(own[0].answer.explanation));
  assert(!JSON.stringify(snapshot).includes(own[1].question.prompt));
  assert.equal(await page.$$eval('[data-qualification-answer]', els => els.length), 0);
  report.checks.push('Énoncé seul avant la confirmation. Deuxième énoncé et corrigés absents du snapshot.');
  const scene = await page.$('[data-quizzshow-scene=tournament]');
  await scene.evaluate(el => el.scrollIntoView({block:'center'}));
  await wait('[data-quizzshow-scene=tournament] canvas[data-live=true]');
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion', value:'no-preference'}]);
  await measure('quatre candidats, scène visible et animée');
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion', value:'reduce'}]);
  await measure('quatre candidats, même scène avec mouvements réduits');
  await scene.screenshot({path:resolve(out,'pupitres-320.png')});
  report.captures.push('pupitres-320.png');
  await sizes('formules', phase('format'));
  await measure('question');
  await keyboardAction('[data-qualification-format="duo"]', 'Space');
  await keyboardAction('[data-qualification-confirm]:enabled');
  await wait(phase('answer'));
  const options = snapshot.room.qualification.question.options;
  assert.equal(options.length, 2);
  await page.reload({waitUntil:'networkidle0'});
  await wait(phase('answer'));
  assert.deepEqual(snapshot.room.qualification.question.options, options);
  await sizes('duo', phase('answer'));
  await keyboardAction('[data-qualification-answer="' + own[0].answer.correctOptionId + '"]', 'Space');
  failNext = 'qualification_answer';
  await keyboardAction('[data-qualification-submit]');
  await wait('[data-school-tournament] [role=alert]');
  assert.equal(snapshot.room.qualification.score, 0);
  await keyboardAction('[data-tournament-retry]:enabled');
  await wait(phase('reveal'));
  assert.equal(snapshot.room.qualification.score, 1);
  report.checks.push('Duo stable au rechargement. Échec HTTP 503 affiché, nouvel envoi au clavier, un point inscrit.');
  await sizes('verdict', phase('reveal'));
  await keyboardAction('[data-qualification-next]');
  await wait(phase('format'));
  assert.equal(snapshot.room.qualification.question.id, own[1].question.id);
  await keyboardAction('[data-qualification-format="free"]', 'Space');
  await keyboardAction('[data-qualification-confirm]:enabled');
  await wait(phase('answer') + ' input[type=text]');
  assert.equal(snapshot.room.qualification.question.options.length, 0);
  await keyboardAction('[data-qualification-submit]');
  await wait(phase('answer') + ' [role=alert]');
  assert(await page.$eval('input[aria-invalid=true]', el => el === document.activeElement));
  await page.setViewport({width:390,height:435,hasTouch:true,deviceScaleFactor:1});
  const input = phase('answer') + ' input[type=text]';
  await page.focus(input);
  await page.keyboard.sendCharacter(own[1].answer.answer);
  assert.equal(await page.$eval(input, el => el.value), own[1].answer.answer);
  await page.keyboard.press('Tab');
  assert(await page.$eval('[data-qualification-submit]', el => el === document.activeElement));
  await page.screenshot({path:resolve(out,'saisie-390.png')});
  report.captures.push('saisie-390.png');
  await page.keyboard.press('Enter');
  await wait(phase('reveal'));
  assert.equal(snapshot.room.qualification.score, 6);
  await keyboardAction('[data-qualification-next]');
  await wait('[data-qualification-continue]');
  const result = snapshot.room.qualification;
  assert.equal(result.qualified, true);
  assert.equal(result.results.length, 2);
  assert.equal(snapshot.room.players.filter(p => p.isActive).length, 3);
  report.checks.push('Champ libre sans indice, saisie vide annoncée et refocalisée, validation par Tab et Entrée à 390 × 435. Bilan Duo + libre à 6/10 et trois qualifiés.');
  await sizes('bilan', phase('summary'));
  await page.setViewport({width:844,height:390,hasTouch:true,deviceScaleFactor:1});
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await keyboardAction('[data-qualification-continue]');
  for (const [index, item] of timed.slice(3).entries()) {
    const question = '[data-tournament-question="' + item.question.id + '"]';
    await wait(question);
    const button = question + ' [data-tournament-answer="' + item.answer.correctOptionId + '"]';
    if (index === 0) {
      await page.$eval(question, el => el.scrollIntoView({block:'start'}));
      await page.screenshot({path:resolve(out,'demi-finale-paysage.png')});
      report.captures.push('demi-finale-paysage.png');
    }
    await keyboardAction(button);
    await wait('[data-tournament-reveal]');
  }
  await wait('[data-tournament-result-edition]');
  assert.equal(snapshot.room.reason, 'weekly_recorded');
  assert.equal(snapshot.room.titleWon, false);
  await sizes('fauteuil', '[data-tournament-result]');
  report.checks.push('Neuf réponses chronométrées, défi expert enregistré pour la semaine et résultat final.');
  await keyboardAction('[data-quiz-show-exit]');
  await page.waitForFunction(() => location.pathname === '/arene' && document.querySelector('main[data-world=arena]'));
  report.checks.push('Sortie vers l’Arène depuis le résultat.');
}
async function playAnotherQualification() {
  await page.goto(url, {waitUntil:'networkidle0'});
  await keyboardAction('[data-tournament-join]:enabled');
  await keyboardAction('[data-qualification-start]:enabled');
  await keyboardAction('[data-qualification-format="carre"]', 'Space');
  await keyboardAction('[data-qualification-confirm]');
  await wait(phase('answer'));
  assert.equal(snapshot.room.qualification.question.options.length, 4);
  await sizes('carre', phase('answer'));
  await keyboardAction('[data-qualification-skip]');
  await wait(phase('reveal'));
  assert.equal(snapshot.room.qualification.results[0].skipped, true);
  assert.equal(snapshot.room.qualification.score, 0);
  await keyboardAction('[data-qualification-next]');
  await keyboardAction('[data-qualification-format="free"]', 'Space');
  await keyboardAction('[data-qualification-confirm]');
  const input = phase('answer') + ' input[type=text]';
  await wait(input);
  await page.type(input, 'aucune de ces notions');
  await keyboardAction('[data-qualification-submit]');
  await wait(phase('reveal'));
  assert.equal(snapshot.room.qualification.results[1].correct, false);
  assert.equal(snapshot.room.qualification.score, 0);
  await keyboardAction('[data-qualification-next]');
  await wait(phase('summary'));
  assert.equal(snapshot.room.qualification.results.length, 2);
  assert.equal(typeof snapshot.room.qualification.qualified, 'boolean');
  assert.equal(await page.$eval('[data-quiz-show-sound]', el => el.getAttribute('aria-pressed')), 'false');
  report.checks.push('Nouvelle tentative, Carré à quatre choix, passage volontaire et réponse libre incorrecte. Bilan à 0/10 et mode silencieux conservé.');
}
try {
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 90000 });
  await page.waitForSelector('[data-tournament-join]', { timeout: 60000 });
  await sizes('entree', '[data-school-tournament]');
  await measure('entrée');
  if (!before) {
    await page.$eval('[data-quizzshow-scene=tournament]', el => el.scrollIntoView({block:'center'}));
    await wait('[data-quizzshow-scene=tournament] canvas[data-live=true]');
    await measure('plateau 3D visible, animations actives');
    const studio = await page.$('[data-quizzshow-scene=tournament]');
    await studio.screenshot({path:resolve(out,'plateau-320.png')});
    report.captures.push('plateau-320.png');
    const sound = '[data-quiz-show-sound]';
    assert.equal(await page.$eval(sound, el => el.getAttribute('aria-pressed')), 'false');
    await keyboardAction(sound);
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
    report.checks.push('Mode silencieux par défaut. Activation volontaire du son puis préférence de mouvements réduits.');
  }
  await page.click('[data-tournament-join]');
  if (before) {
    await page.waitForSelector('[data-tournament-question]', {timeout: 60000});
    await sizes('question', '[data-tournament-question]');
    await measure('question');
  } else {
    await fullShow();
    await playAnotherQualification();
  }
  assert.deepEqual(report.errors, []);
  report.success = true;
} catch (error) {
  report.failure = String(error);
  report.screen = await page.$eval('[data-school-tournament]', el => el.innerText.slice(0,5000)).catch(() => '');
  await page.screenshot({path:resolve(out,'diagnostic.png')}).catch(() => {});
  throw error;
} finally {
  await writeFile(resolve(out, 'rapport.json'), JSON.stringify(report, null, 2));
  await browser.close();
  await fixture.close();
}
