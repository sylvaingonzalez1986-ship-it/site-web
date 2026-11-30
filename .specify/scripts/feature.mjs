import { lstat, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const config = join(root, '.specify');
const pointer = join(config, 'feature.json');
const featurePattern = /^specs\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const windowsReserved = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/;
const phases = ['specify', 'plan', 'tasks', 'check', 'select'];
const usage = 'node .specify/scripts/feature.mjs <specify|plan|tasks|check|select> [specs/<id>]';

async function entry(path, type) {
  let stats;
  try {
    stats = await lstat(path);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  const expected = type === 'directory' ? stats.isDirectory() : stats.isFile();
  if (!expected) throw new Error(`Expected a regular ${type} at ${path}.`);
  return stats;
}

function requireDocument(path, stats) {
  if (!stats?.size) throw new Error(`Create or complete ${path} first.`);
}

async function selectFeature(feature) {
  const value = `${JSON.stringify({ feature_directory: feature }, null, 2)}\n`;
  if (await entry(pointer, 'file') && await readFile(pointer, 'utf8') === value) return;
  const temporary = join(config, `.feature-${randomUUID()}.tmp`);
  await writeFile(temporary, value, { flag: 'wx' });
  try {
    await rename(temporary, pointer);
  } catch (error) {
    await unlink(temporary);
    throw error;
  }
}

async function resolveFeature(phase, directory) {
  if (directory !== undefined) return directory;
  if (phase === 'specify' || phase === 'select') {
    throw new Error(`Pass the exact feature directory to ${phase}.\n${usage}`);
  }
  if (process.env.SPECIFY_FEATURE_DIRECTORY) return process.env.SPECIFY_FEATURE_DIRECTORY;
  if (await entry(pointer, 'file')) {
    const selected = JSON.parse(await readFile(pointer, 'utf8'))?.feature_directory;
    if (typeof selected !== 'string') throw new Error('feature.json must contain feature_directory.');
    return selected;
  }
  throw new Error(`Pass the feature directory or select it first.\n${usage}`);
}

async function main([phase, directory, ...extra]) {
  if (phase === '--help' && directory === undefined) {
    console.log(usage);
    return;
  }
  if (!phases.includes(phase) || extra.length > 0) throw new Error(usage);
  const feature = await resolveFeature(phase, directory);
  if (feature.length > 180 || feature.trim() !== feature || !featurePattern.test(feature)
      || windowsReserved.test(feature.slice('specs/'.length))) {
    throw new Error('Use a relative feature path such as specs/export-commandes.');
  }

  const features = join(root, 'specs');
  const featureDirectory = join(root, feature);
  await entry(features, 'directory');
  await entry(featureDirectory, 'directory');

  const spec = join(featureDirectory, 'spec.md');
  const plan = join(featureDirectory, 'plan.md');
  const tasks = join(featureDirectory, 'tasks.md');
  const [specFile, planFile, tasksFile] = await Promise.all(
    [spec, plan, tasks].map((path) => entry(path, 'file')),
  );

  if (phase === 'specify') {
    await mkdir(featureDirectory, { recursive: true });
  } else {
    requireDocument(spec, specFile);
  }
  if (phase === 'select') {
    if (['1', 'true'].includes(process.env.SPECIFY_FEATURE_NO_PERSIST)) {
      throw new Error('Pointer persistence is disabled by SPECIFY_FEATURE_NO_PERSIST.');
    }
    await selectFeature(feature);
  }
  if (phase === 'tasks' || phase === 'check') requireDocument(plan, planFile);
  if (phase === 'check') requireDocument(tasks, tasksFile);

  console.log(JSON.stringify({
    FEATURE_DIR: feature,
    FEATURE_SPEC: `${feature}/spec.md`,
    IMPL_PLAN: `${feature}/plan.md`,
    TASKS: `${feature}/tasks.md`,
  }, null, 2));
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
