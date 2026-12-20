// Ne pas passer de chemin ou de consigne par un interpréteur de commandes Windows.
import { spawn, spawnSync } from 'node:child_process';
import { delimiter, isAbsolute, join } from 'node:path';
import { existsSync } from 'node:fs';

function resolveCommand() {
  if (process.platform !== 'win32') return ['codex'];
  for (const dir of (process.env.PATH || '').split(delimiter)) {
    if (!isAbsolute(dir)) continue;
    const exe = join(dir, 'codex.exe');
    if (existsSync(exe)) return [exe];
    if (existsSync(join(dir, 'codex.cmd'))) {
      const file = join(dir, 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
      if (existsSync(file)) return [process.execPath, file];
    }
  }
  throw new Error('Codex CLI absent du PATH (binaire natif ou installation npm).');
}

const [command, ...prefix] = resolveCommand();
export const codex = (args, opts) => spawn(command, [...prefix, ...args], opts);
export const codexSync = (args, opts) => spawnSync(command, [...prefix, ...args], opts);
