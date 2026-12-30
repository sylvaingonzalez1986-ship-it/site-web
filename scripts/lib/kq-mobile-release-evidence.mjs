import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';

export const SCHEMA = 'kq-mobile-release-evidence-v1';
export const FORMATS = ['375x558', '390x844', '844x390'];
export const REQUIRED_CHECKS = ['entry', 'touch-navigation', 'game-shell', 'viewport', 'menu', 'menu-contrast', 'no-unexpected-requests', 'no-mutations'];
// Current unified-warehouse menu. The jury lives on the exact harvest, not a
// separate navigation destination. The Capitainerie includes the cards/packs detail.
export const REQUIRED_CONTRAST = [
  'hub:current', ...['harvests','workshop','atelier','market','treasury','staff','social','missions','school','shop','competition'].map(key=>key+':rest'),
  ...['school','competition','shop'].map(key=>key+':rest-detail'),
  ...['hub','market'].flatMap(key=>['focus-visible','hover','pressed'].map(state=>key+':'+state)),
  'market:disabled-presentation',
];
export function menuContrastPassed(rows) {
  if(!Array.isArray(rows) || rows.length < REQUIRED_CONTRAST.length) return false;
  const keys=rows.map(row=>`${row?.key}:${row?.state}`);
  return !rows.some(row=>row?.key==='arena') && new Set(keys).size===keys.length && REQUIRED_CONTRAST.every(key=>keys.includes(key)) && rows.every(row=>
    row && typeof row.ratio==='number' && Number.isFinite(row.ratio) && row.ratio>=4.5 && row.ratio<=21 &&
    (row.key==='hub'&&row.state==='current' ? row.method==='painted-pixels'&&Number.isInteger(row.changedPixels)&&row.changedPixels>=12 : row.method==='computed-face'&&[row.foregroundRgb,row.backgroundRgb].every(rgb=>Array.isArray(rgb)&&rgb.length===3&&rgb.every(v=>Number.isInteger(v)&&v>=0&&v<=255))) &&
    (row.state!=='focus-visible'||row.outline===true) && (row.state!=='hover'||row.hoverMedia===true||Number.isInteger(row.hoverBranchRules)&&row.hoverBranchRules>=2) &&
    (row.state!=='current'||row.ariaCurrent==='page') && (row.state!=='disabled-presentation'||row.disabled===true));
}
export const MANUAL_CHECKS = ['entry', 'touch-navigation', 'game-shell', 'menu', 'safe-areas', 'orientation', 'safari-bars-visible-hidden', 'readability'];
const SHA = /^[a-f0-9]{40}$/;
const SHA256 = /^[a-f0-9]{64}$/;
export function checkoutRevision(root) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const status = git('status', '--porcelain', '--untracked-files=all');
  if (status) throw Error('Copie de recette non propre : commit local préalable requis, aucun travail non validé ne doit être inclus.');
  return { commit: git('rev-parse', 'HEAD'), tree: git('rev-parse', 'HEAD^{tree}') };
}
export function captureDigest(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}
export function readCapture(root, capture, dimensions) {
  if (!capture || typeof capture.path !== 'string' || isAbsolute(capture.path) || !SHA256.test(capture.sha256 ?? '')) return false;
  try {
    const directory = realpathSync(root);
    const file = realpathSync(resolve(directory, capture.path));
    const rel = relative(directory, file);
    if (!rel || rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel) || !statSync(file).isFile()) return false;
    const bytes = readFileSync(file);
    const imageHeader = bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    return imageHeader && bytes.length > 24 && bytes.toString('ascii', 12, 16) === 'IHDR' && (!dimensions || (bytes.readUInt32BE(16) === dimensions.width && bytes.readUInt32BE(20) === dimensions.height)) && createHash('sha256').update(bytes).digest('hex') === capture.sha256;
  } catch { return false; }
}
const validRevision = rev => SHA.test(rev?.commit ?? '') && SHA.test(rev?.tree ?? '');
const sameRevision = (a, b) => validRevision(a) && validRevision(b) && a.commit === b.commit && a.tree === b.tree;
const dateOk = (value, now) => typeof value === 'string' && Number.isFinite(Date.parse(value)) && Date.parse(value) <= now + 300_000 && Date.parse(value) >= now - 14 * 86400_000;
const nonEmpty = value => typeof value === 'string' && value.trim().length > 0;
const noFailures = arr => Array.isArray(arr) && arr.length === 0;
const checkAll = (checks, expected) => expected.every(key => checks?.[key] === true);
const explicit = (approval, candidate, now, scope) => approval?.kind === 'explicit-user-authorization' && approval?.scope === scope && sameRevision(candidate, approval.revision) && nonEmpty(approval.reference) && nonEmpty(approval.reason) && dateOk(approval.at, now);

/** CI, a deployment status or an emulation never attest human device use. This
 * checks structured evidence and artifact digests, not the authenticity of
 * human attestations: the integrator must read their supporting references. */
export function assessMobileRelease({ candidate, fixture, manual, exception, deployment, production, artifactRoot, now = Date.now(), captureValidator = readCapture }) {
  const issues = [];
  if (!validRevision(candidate)) issues.push('Identité du candidat invalide.');
  let fixturePassed = fixture?.schema === SCHEMA && fixture?.kind === 'private-fixture' && sameRevision(candidate, fixture.revision) &&
    fixture?.runner === 'chromium-puppeteer' && fixture?.physicalDevice === false && fixture?.scope === 'local-real-components-fixture' &&
    fixture?.passed === true && fixture?.localNetworkOnly === true && fixture?.realApiCalls === 0 && dateOk(fixture?.generatedAt, now) &&
    nonEmpty(fixture?.browserVersion) && noFailures(fixture?.errors) && noFailures(fixture?.blockedRequests) &&
    Array.isArray(fixture?.results) && fixture.results.length === FORMATS.length && fixture.results.every(item => item && typeof item.format === 'string');
  if (fixturePassed) {
    const formats = new Set(fixture.results.map(item => item.format));
    const allCaptures = fixture.results.flatMap(item => Array.isArray(item.captures) ? item.captures : []);
    fixturePassed = new Set(allCaptures.map(item => item?.path)).size === 6 && new Set(allCaptures.map(item => item?.sha256)).size === 6 && formats.size === FORMATS.length && FORMATS.every(format => formats.has(format)) && fixture.results.every(item => {
      const [width, height] = item.format.split('x').map(Number);
      return item.width === width && item.height === height && item.startPath === '/arene' && item.endPath === '/arene/placard' &&
        checkAll(item.checks, REQUIRED_CHECKS) && menuContrastPassed(item.contrast) && item.mutations === 0 && Array.isArray(item.captures) && item.captures.length === 2 &&
        new Set(item.captures.map(c => c?.path)).size === 2 && item.captures.every(c => captureValidator(artifactRoot, c, { width, height }));
    });
  }
  if (!fixturePassed) issues.push('Recette locale des trois formats, identité exacte ou captures manquantes/non valides.');
  const manualFailed = manual && (Object.values(manual.checks ?? {}).some(value => value === false) || manual.passed === false);
  const automatedCaptures = Array.isArray(fixture?.results) ? fixture.results.flatMap(item => Array.isArray(item?.captures) ? item.captures : []) : [];
  const manualPassed = !manualFailed && manual?.schema === SCHEMA && manual.kind === 'physical-review' && sameRevision(candidate, manual.revision) &&
    manual.device?.physical === true && manual.device?.family === 'iPhone' && manual.device?.browser === 'Safari' &&
    ['model', 'iosVersion', 'browserVersion'].every(key => nonEmpty(manual.device?.[key])) && dateOk(manual.reviewedAt, now) &&
    manual.scope === 'private-test-account-or-fixture' && manual.realSaveChanged === false && nonEmpty(manual.reference) &&
    checkAll(manual.checks, MANUAL_CHECKS) && Array.isArray(manual.captures) && manual.captures.length >= 1 &&
    manual.captures.every(c => captureValidator(artifactRoot, c) && !automatedCaptures.some(auto => auto?.path === c?.path || auto?.sha256 === c?.sha256));
  const waived = !manualPassed && !manualFailed && explicit(exception, candidate, now, 'missing-physical-iphone-safari-review');
  if (!manualPassed) issues.push(manualFailed ? 'Échec physique constaté : corriger et rejouer.' : waived ? 'iPhone physique/Safari non testé : écart explicitement accepté pour ce candidat.' : 'iPhone physique Safari non vérifié : revue manuelle ou accord explicite sur cet écart requis.');
  const privateTested = fixturePassed;
  const mobileFoundationReady = privateTested && (manualPassed || waived);
  const deploymentKnown = deployment?.schema === SCHEMA && deployment.kind === 'deployment' && sameRevision(candidate, deployment.revision) &&
    deployment.target === 'production' && deployment.state === 'ready' && nonEmpty(deployment.id) && nonEmpty(deployment.reference) &&
    dateOk(deployment.observedAt, now) && explicit(deployment.authorization, candidate, now, 'production-site-web');
  // A deployment may already exist even if the mobile release gate fails. Do not equate its status with a passed gate.
  const productionKnown = deploymentKnown && production?.schema === SCHEMA && production.kind === 'production-observation' &&
    sameRevision(candidate, production.revision) && production.deploymentId === deployment.id && production.method === 'read-only' &&
    production.realSaveChanged === false && production.startPath === '/arene' && production.endPath === '/arene/placard' &&
    production.publicRoutes?.['/arene'] === 200 && production.publicRoutes?.['/arene/placard'] === 200 &&
    production.identityObserved === true && nonEmpty(production.identitySource) && nonEmpty(production.reference) &&
    dateOk(production.observedAt, now) && Date.parse(production.observedAt) >= Date.parse(deployment.observedAt);
  return { schema: SCHEMA, candidate, scope: 'mobile-foundation', statusScope: 'socle mobile entrée /arene → menu Quartier ; production GET en lecture seule, sans parcours connecté de lot', status: {
    testeEnPrive: privateTested, deploye: Boolean(deploymentKnown), verifieEnProduction: Boolean(productionKnown && mobileFoundationReady),
  }, mobileFoundationReady, releaseAuthorized: false, lotSpecificProofRequired: true, physicalIPhoneSafari: manualPassed ? 'tested' : manualFailed ? 'failed' : waived ? 'explicitly-waived-not-tested' : 'not-tested', productionReadOnlyObserved: Boolean(productionKnown), issues,
  limits: ['La recette Chromium utilise les composants réels mais une session et une API fictives en mémoire, pas Next/auth/Safari réel.', 'Socle mobile entrée/menu uniquement. Pour chaque lot, vérifier en plus ses parcours modifiés sur la même révision exacte (hors de ce contrôle).', 'Validation de la preuve documentaire uniquement ; aucune autorisation de publier n’est créée par ce contrôle.'] };
}
