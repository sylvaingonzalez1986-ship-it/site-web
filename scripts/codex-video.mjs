// Extrait des images locales pour relire un geste. Les temps proviennent des images décodées.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';

function extract([source, seconds, ...extra]) {
  if (!source || !seconds || extra.length) {
    throw new Error('Usage : node scripts/codex-video.mjs <fichier.mp4|mov|webm> <secondes, exemple 5.25>');
  }
  if (!/^\d+(?:[.,]\d{1,3})?$/.test(seconds)) throw new Error('Instant invalide. Indiquer les secondes, au millième près.');
  const target = Math.round(Number(seconds.replace(',', '.')) * 1000);
  if (!Number.isSafeInteger(target) || target > 86_400_000) throw new Error('Instant hors plage (0 à 86 400 secondes).');
  if (/^[/\\]{2}/.test(source) || (/^[a-z][a-z0-9+.-]*:/i.test(source) && !(process.platform === 'win32' && /^[a-z]:[/\\]/i.test(source)))) {
    throw new Error('Fichier local requis. Les URL et chemins réseau sont refusés.');
  }
  const format = new Map([['.mp4', 'mov'], ['.mov', 'mov'], ['.webm', 'matroska']]).get(extname(source).toLowerCase());
  if (!format) throw new Error('Format attendu : MP4, MOV ou WebM.');
  const input = realpathSync(resolve(source));
  if (!statSync(input).isFile()) throw new Error('Le chemin ne désigne pas un fichier.');
  const start = Math.max(0, target - 1000) / 1000;
  const end = (target + 1001) / 1000;
  const dir = mkdtempSync(join(tmpdir(), 'codex-video-'));
  try {
    // Une image réelle par tranche de 100 ms. Ne pas dupliquer les images d’une capture à cadence variable.
    const bucket = t => `floor((${t}-${start})*10+0.00001)`;
    const filter = [
      `trim=start=${start}:end=${end}`,
      `select='isnan(prev_selected_t)+gt(${bucket('t')},${bucket('prev_selected_t')})'`,
      "scale=w='min(iw,1920)':h='min(ih,1920)':force_original_aspect_ratio=decrease",
    ].join(',');
    const ff = spawnSync('ffmpeg', [
      '-nostdin', '-n', '-v', 'error', '-copyts', '-start_at_zero', '-ss', String(start),
      '-protocol_whitelist', 'file', '-f', format, '-i', input, '-map', '0:v:0', '-an',
      '-vf', filter, '-frames:v', '21', '-fps_mode', 'passthrough', '-enc_time_base', '1:1000',
      '-pix_fmt', 'yuvj420p', '-threads', '1', '-q:v', '2', '-frame_pts', '1', 'image-%09d.jpg',
    ], { cwd: dir, timeout: 60_000, windowsHide: true });
    if (ff.error?.code === 'ENOENT') throw new Error('FFmpeg 5.1 ou ultérieur est requis dans le PATH.');
    if (ff.error) throw ff.error;
    if (ff.status !== 0) throw new Error('FFmpeg a échoué. Vérifier la vidéo et la version de FFmpeg (5.1 ou ultérieure).');
    const frames = readdirSync(dir).filter(name => /^image-\d+\.jpg$/.test(name)).sort()
      .map(file => ({ file, timeMs: Number(file.slice(6, -4)) }));
    if (frames.filter(f => f.timeMs < target).length < 2 || frames.filter(f => f.timeMs > target).length < 2) {
      throw new Error('Extrait insuffisant. Il faut au moins deux images avant et deux après le geste.');
    }
    const manifest = join(dir, 'manifest.json');
    writeFileSync(manifest, JSON.stringify({ targetMs: target, frames }, null, 2) + '\n', { flag: 'wx' });
    console.log(manifest);
  } catch (error) {
    rmSync(dir, { recursive: true, force: true });
    throw error;
  }
}

try {
  extract(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
