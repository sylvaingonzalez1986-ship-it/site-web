import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./codex-video.mjs', import.meta.url));
const ffmpeg = args => spawnSync('ffmpeg', ['-nostdin', '-v', 'error', ...args], { encoding: 'utf8' });
const skip = ffmpeg(['-version']).status === 0 ? false : 'FFmpeg indisponible';
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'test-codex-video-'));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const run = (...args) => spawnSync(process.execPath, [script, ...args], {
    encoding: 'utf8', env: { ...process.env, TMPDIR: root, TMP: root, TEMP: root },
  });
  return { root, run };
}

test('Refuse les URL, chemins réseau et instants invalides avant lecture', t => {
  const { root, run } = fixture(t);
  for (const file of ['https://example.invalid/a.mp4', 'file:///a.mov', '//machine/dossier/a.webm', 'pipe:video.mp4']) {
    assert.match(run(file, '2').stderr, /Fichier local requis/);
  }
  for (const at of ['-2', 'NaN', '1e5', '12:30', '2.1234']) assert.match(run('a.mp4', at).stderr, /Instant invalide/);
  assert.match(run('video.m3u8', '1').stderr, /Format attendu/);
  assert.deepEqual(readdirSync(root), []);
});

test('Capture muette, recherche, temps réels, répétition et limites de la vidéo', { skip }, t => {
  const { root, run } = fixture(t);
  const clip = join(root, 'capture test.mp4');
  const generated = ffmpeg(['-f', 'lavfi', '-i', 'testsrc2=s=120x180:r=25:d=5', '-an', '-c:v', 'mpeg4', clip]);
  assert.equal(generated.status, 0, generated.stderr);
  const before = readFileSync(clip);
  const output = run(clip, '3,24');
  assert.equal(output.status, 0, output.stderr);
  const manifest = output.stdout.trim();
  const { targetMs, frames } = JSON.parse(readFileSync(manifest));
  assert.equal(targetMs, 3240);
  assert.equal(frames.length, 21);
  for (const [i, frame] of frames.entries()) {
    assert.equal(frame.timeMs, 2240 + Math.ceil(i * 2.5) * 40);
    assert.deepEqual([...readFileSync(join(dirname(manifest), frame.file)).subarray(0, 2)], [255, 216]);
  }
  const again = run(clip, '3.24');
  assert.equal(again.status, 0, again.stderr);
  assert.notEqual(dirname(again.stdout.trim()), dirname(manifest));
  assert.deepEqual(readFileSync(manifest), readFileSync(again.stdout.trim()));
  const files = readdirSync(root);
  for (const at of ['0', '8']) assert.match(run(clip, at).stderr, /Extrait insuffisant/);
  assert.deepEqual(readdirSync(root), files);
  assert.deepEqual(readFileSync(clip), before);
});

test('Échec explicite sur une vidéo illisible sans laisser de dossier', { skip }, t => {
  const { root, run } = fixture(t);
  const file = join(root, 'illisible.mov');
  writeFileSync(file, 'Aucune vidéo');
  const response = run(file, '1');
  assert.equal(response.status, 1);
  assert.match(response.stderr, /FFmpeg a échoué/);
  assert.deepEqual(readdirSync(root), ['illisible.mov']);
});
