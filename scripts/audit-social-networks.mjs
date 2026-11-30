import assert from 'node:assert/strict';

const mobile = {width:320, height:760, isMobile:true, hasTouch:true, deviceScaleFactor:1};
const desktop = {width:1440, height:900, deviceScaleFactor:1};

async function assertNoDiscussionControls(page) {
  const leftovers = await page.evaluate(() => {
    const selectors = [
      'nav[aria-label="Activités des réseaux"]', '[data-social-discussions]',
      '[data-social-discussion]', '[data-social-discussion-locked]',
      '[data-school-return-discussion]', 'a[href*="discussion="]',
    ];
    const labels = /discussions du quartier|revenir à la discussion/i;
    return [
      ...selectors.filter(selector => document.querySelector(selector)),
      ...Array.from(document.querySelectorAll('a, button, [role="tab"]'), element =>
        element.getAttribute('aria-label') || element.textContent.trim()).filter(label => labels.test(label)),
    ];
  });
  assert.deepEqual(leftovers, [], `Discussion controls found on ${page.url()}`);
}

export async function auditSocialNetworks({page, visit, click, screenshot, assertNoOverflow, results, requests}) {
  const instagram = '[data-platform="instagram"]';
  const x = '[data-platform="x"]';
  const sponsors = '[data-social-view="sponsors"]';
  const story = '[data-social-view="story"]';
  const publication = '[data-social-choice][aria-label^="Publier :"]:enabled';
  const market = '[data-village-building="market"]';
  const social = '#village-building-activities a[href="/arene/placard?view=social"]';

  async function waitForNetwork(platform) {
    await page.waitForSelector(`[data-platform="${platform}"][aria-pressed="true"]`, {visible:true});
    await page.waitForSelector(`[data-social-scene][data-network="${platform}"] [data-social-draft]`, {visible:true});
    await page.waitForSelector(`[data-social-scene][data-network="${platform}"] ${publication}`, {visible:true});
    await assertNoDiscussionControls(page);
  }

  const checks = [];
  for (const viewport of [mobile, desktop]) {
    const {width} = viewport;
    await page.setViewport(viewport);
    await visit('starter');
    await page.waitForSelector(market, {visible:true});
    await page.focus(market);
    await page.keyboard.press('Enter');
    await page.waitForSelector(social, {visible:true});
    await page.focus(social);
    await page.keyboard.press('Enter');
    await waitForNetwork('instagram');
    assert.equal(new URL(page.url()).searchParams.get('view'), 'social');
    await assertNoOverflow(`Instagram à ${width} px`);
    await screenshot(`reseaux-instagram-${width}`);

    if (viewport.hasTouch) await page.tap(x);
    else await click(x);
    await waitForNetwork('x');
    await assertNoOverflow(`X à ${width} px`);

    if (viewport.hasTouch) await page.tap(sponsors);
    else await click(sponsors);
    await page.waitForSelector(`${sponsors}[aria-pressed="true"]`, {visible:true});
    await page.waitForSelector('[data-social-locked-offers] summary', {visible:true});
    await click('[data-social-locked-offers] summary');
    await page.waitForSelector('[data-social-offer]', {visible:true});
    await assertNoDiscussionControls(page);
    await assertNoOverflow(`Partenariats à ${width} px`);
    await screenshot(`reseaux-partenariats-${width}`);
    await click(story);
    await waitForNetwork('x');
    await click(instagram);
    await waitForNetwork('instagram');

    for (const query of ['view=social', 'view=social&discussion=fil', 'view=social&discussion=corde-fibres']) {
      await visit('starter', query);
      await waitForNetwork('instagram');
      assert.equal(new URL(page.url()).searchParams.has('discussion'), false);
      await assertNoOverflow(`${query} à ${width} px`);
    }

    await page.reload({waitUntil:'networkidle0'});
    await waitForNetwork('instagram');

    const practiceAnchor = '#cannabis-formation-fibres-cordage-practice';
    await visit('starter', `view=school&section=learn&module=history&passage=formation-fibres-cordage&discussion=corde-fibres${practiceAnchor}`);
    await page.waitForSelector('[data-formation-practice]', {visible:true});
    const oldLessonUrl = new URL(page.url());
    assert.equal(oldLessonUrl.searchParams.has('discussion'), false);
    assert.equal(oldLessonUrl.hash, practiceAnchor);
    await assertNoDiscussionControls(page);
    await assertNoOverflow(`Ancien lien de cours à ${width} px`);
    checks.push({width, height:viewport.height, input:viewport.hasTouch ? 'clavier et tactile' : 'clavier et souris'});
  }

  await auditFreePractice({page, visit, assertNoOverflow, results});
  const socialApi = '/api/arena/placard/social';
  const socialRequests = requests.filter(request => request.path.startsWith(socialApi));
  const socialReads = socialRequests.filter(request => request.path === socialApi && request.method === 'GET').length;
  assert(socialReads > 0, 'The real networks screen reads its API');
  assert(socialRequests.every(request => [socialApi, `${socialApi}/player`].includes(request.path) && request.method === 'GET'),
    `Unexpected social requests: ${JSON.stringify(socialRequests)}`);
  results.push({
    scenario:'social-networks', viewports:checks, socialReads,
    checks:['entrée depuis le commerce', 'brouillons publiables sur Instagram et X',
      'offres de partenariat et retour au fil social', 'URL directe', 'anciens liens de fil et de scène',
      'rechargement et ancien lien de cours avec ancre', 'suppression du paramètre discussion',
      'aucun contrôle ni appel des discussions', 'aucun débordement'],
  });
}

async function auditFreePractice({page, visit, assertNoOverflow, results}) {
  const lessons = [
    ['history', 'formation-fibres-cordage'],
    ['molecules', 'formation-lire-une-odeur'],
    ['plant', 'formation-observer-une-feuille'],
  ];
  const seen = new Set();
  await page.setViewport(mobile);
  for (const [moduleId, lesson] of lessons) {
    await visit('starter', `view=school&section=learn&module=${moduleId}&passage=${lesson}#cannabis-${lesson}-practice`);
    for (let index = 0; index < 10; index++) {
      const form = '[data-formation-question]';
      await page.waitForSelector(form);
      const id = await page.$eval(form, element => element.dataset.formationQuestion);
      assert(!seen.has(id), 'Repeated exercise ' + id);
      seen.add(id);
      assert.equal(await page.$('[data-school-return-discussion]'), null);
      await page.focus(`${form} input[value="${index % 4}"]`);
      await page.keyboard.press('Space');
      await page.focus('[data-formation-verify]');
      await page.keyboard.press('Enter');
      await page.waitForSelector('[data-formation-feedback]');
      assert(await page.$eval('[data-formation-feedback] a[href^="#"]', link =>
        Boolean(document.getElementById(link.hash.slice(1)))), id + ': missing lesson section');
      assert(await page.$('[data-formation-feedback] a[href^="https://"]'), id + ': missing reference');
      await assertNoOverflow(id);
      await page.focus('[data-formation-next]');
      await page.keyboard.press('Enter');
      await page.waitForFunction(previous => document.querySelector('[data-formation-question]')?.getAttribute('data-formation-question') !== previous, {}, id);
    }
    await page.waitForFunction(() => document.querySelector('[data-formation-practice]')?.textContent.includes('10 corrections'));
  }
  assert.equal(seen.size, 30);
  results.push({scenario:'formation-libre', width:320, lessons:lessons.length, questions:[...seen], checks:['accès sans discussion','30 corrections au clavier','sections et références','aucun débordement']});
}
