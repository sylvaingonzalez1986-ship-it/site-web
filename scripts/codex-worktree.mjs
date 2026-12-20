import { spawnSync } from 'node:child_process';
import { mkdirSync, realpathSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const usage = 'node scripts/codex-worktree.mjs <chantier> [référence]';

function git(args, rejectWarnings = false) {
  const { status, error, stdout, stderr } = spawnSync('git', args, {
    encoding: 'utf8', windowsHide: true, maxBuffer: 8 * 1024 * 1024,
  });
  if (error) throw error;
  if (status !== 0 || (rejectWarnings && stderr.trim())) {
    throw new Error(stderr.trim() || 'Commande Git refusée : ' + args[0]);
  }
  return stdout.replace(/\r?\n$/, '');
}

function create(args) {
  const [name, ref = 'HEAD'] = args;
  if (args.length === 1 && name === '--help') return console.log(usage);
  if (!name || args.length > 2 || !/^[a-z0-9][a-z0-9-]{0,47}$/.test(name)
      || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/.test(name)) {
    throw new Error(usage + '\nNom attendu : 1 à 48 caractères minuscules, chiffres et tirets.');
  }
  if (!ref || ref.startsWith('-')) throw new Error('Référence invalide.');
  if (['GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE'].some(key => process.env[key])) {
    throw new Error('Relance depuis le dépôt sans redirection Git du dossier de travail ou de l’index.');
  }

  const root = realpathSync(git(['rev-parse', '--show-toplevel']));
  if (root === dirname(root)) throw new Error('Impossible de créer un dossier frère.');
  const target = join(dirname(root), basename(root) + '-codex-' + name);
  const branch = 'codex/' + name;
  git(['check-ref-format', '--allow-onelevel', ref]);
  const sha = git(['-c', 'core.warnAmbiguousRefs=true', 'rev-parse', '--verify',
    '--end-of-options', ref + '^{commit}'], true);
  const branches = git(['for-each-ref', '--format=%(refname)', 'refs/heads']);
  const desired = 'refs/heads/' + branch;
  for (const existing of branches.toLowerCase().split(/\r?\n/)) {
    if (existing === desired || existing.startsWith(desired + '/') || desired.startsWith(existing + '/')) {
      throw new Error('Branche déjà présente : ' + existing.slice('refs/heads/'.length));
    }
  }

  const dirty = git(['--no-optional-locks', 'status', '--porcelain=v1', '--untracked-files=normal']);
  console.log('Base : ' + ref + ' (' + sha + ')');
  if (dirty) console.warn('Des modifications locales existent. Elles restent dans le dossier d’origine.');
  console.log('Seul le commit indiqué est repris. Les changements non validés et fichiers ignorés restent locaux.');

  // Git accepte un dossier vide préexistant. Le réserver exclusivement avant de lui passer la main.
  mkdirSync(target);
  git(['worktree', 'add', '--no-track', '-b', branch, '--', target, sha]);
  console.log('Branche : ' + branch + '\nDossier : ' + target);
}

try {
  create(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
