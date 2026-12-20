// Une session interactive par mission. Aucun fichier de réglages personnel n’est modifié.
import { fileURLToPath } from 'node:url';
import { codexSync } from './codex-cli.mjs';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const modes = new Map([
  ['simple', ['gpt-6.2-sol', 'medium']],
  ['projet', ['gpt-6.3-astra', 'medium']],
  ['audit', ['gpt-6.3-astra', 'high']],
  ['long', ['gpt-6.3-astra', 'persistent']],
]);
const usage = 'node scripts/codex-session.mjs simple|projet|audit|long [--check]';

function inspect(args) {
  const result = codexSync(args, { cwd, encoding: 'utf8', timeout: 30000, maxBuffer: 8 * 1024 * 1024, windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Contrôle Codex impossible. Vérifier la CLI et la connexion ChatGPT.');
  return result;
}

function main([mode, flag, ...rest]) {
  if (mode === '--help') return console.log(usage);
  if (!modes.has(mode) || (flag !== undefined && flag !== '--check') || rest.length) throw new Error(usage);
  const [model, effort] = modes.get(mode);
  const login = inspect(['login', 'status']);
  if (!/Logged in using ChatGPT/i.test(login.stdout + login.stderr) || process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY) {
    throw new Error('Utiliser une session ChatGPT sans clé API active. Aucun lancement.');
  }
  const { models } = JSON.parse(inspect(['debug', 'models']).stdout);
  const entry = models.find(m => m.slug === model && m.visibility === 'list');
  if (!entry?.supported_reasoning_levels?.some(level => level.effort === effort)) {
    throw new Error('Profil indisponible sur ce client ou ce compte : ' + model + ' / ' + effort);
  }
  const args = ['--model', model, '-c', 'model_provider="openai"', '-c', 'service_tier="default"',
    '-c', 'model_reasoning_effort="' + effort + '"'];
  console.log('Profil demandé · ' + model + ' · ' + effort + ' · Standard');
  if (flag === '--check') return console.log('Disponible au catalogue. Aucune génération lancée.');
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('Terminal interactif requis. Utiliser --check pour vérifier le profil.');
  if (mode === 'long') console.log('Mode persistant. Préciser le résultat, les limites et la condition de fin.');
  const result = codexSync(args, { cwd, stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
