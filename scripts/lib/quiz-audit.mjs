import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

const directory = 'docs/quiz-audit-2026-11-19';
const editable = ['topicId', 'level', 'prompt', 'options', 'answer', 'explanation', 'articleId', 'sourceIds'];
const fields = ['id', ...editable, 'subjectKey', 'domain'];
const topics = new Set(['plant', 'genetics', 'molecules', 'evidence', 'uses', 'biodiversity', 'profiles', 'prevention', 'seeds', 'history']);
const levels = [1, 2, 3, 4];
const normalize = value => value.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const validText = (value, min, max) => typeof value === 'string' && value.trim().length >= min && value.length <= max;

export function quizAuditBaselineHash(entries) {
  const stableEntries = [...entries].sort((a, b) => a.id.localeCompare(b.id))
    .map(entry => fields.map(field => entry[field]));
  return createHash('sha256').update(JSON.stringify(stableEntries)).digest('hex');
}

/** Apply the documented audit to the independently approved editorial baseline. */
export async function applyQuizAudit(entries, sources, articleIds) {
  const manifestPath = directory + '/manifest.json';
  if (!existsSync(manifestPath)) return entries;
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  assert.equal(manifest.baselineHash, quizAuditBaselineHash(entries), 'The quiz audit applies to a different editorial baseline');
  const reviews = new Map();
  for (const { file, count, reviewer } of manifest.lots) {
    assert(reviewer, file + ': missing audit attribution');
    const content = await readFile(directory + '/' + file, 'utf8');
    const records = content.trim().split(/\r?\n/).map(line => JSON.parse(line));
    assert.equal(records.length, count, file + ': incomplete audit lot');
    for (const row of records) {
      assert(row.id && !reviews.has(row.id), row.id + ': duplicate audit record');
      assert(Array.isArray(row.issues) && row.patch && Object.keys(row.patch).every(key => editable.includes(key)),
        row.id + ': invalid audit record');
      reviews.set(row.id, row);
    }
  }
  assert.equal(reviews.size, entries.length, 'The audit must cover the active bank');
  const prompts = new Set();
  const audited = entries.map(entry => {
    const row = reviews.get(entry.id);
    assert(row && row.before === entry.level, entry.id + ': missing or stale audit record');
    const changed = Object.keys(row.patch ?? {}).length > 0;
    assert.equal(row.status, changed ? 'corrigée' : 'conservée', entry.id + ': status differs from audit patch');
    if (changed) assert(row.issues.length, entry.id + ': change without an audit reason');
    else assert(row.issues.every(issue => issue === 'titre-source') || row.pending, entry.id + ': issue without a disposition');
    for (const [key, value] of Object.entries(row.patch)) {
      assert.notEqual(JSON.stringify(entry[key]), JSON.stringify(value), entry.id + ': unchanged ' + key + ' in audit patch');
    }
    const updated = { ...entry, ...row.patch };
    assert(topics.has(updated.topicId) && levels.includes(updated.level) && updated.level === row.after, entry.id + ': theme or difficulty');
    assert(validText(updated.prompt, 11, 150) && !prompts.has(normalize(updated.prompt)), entry.id + ': short, long or duplicate prompt');
    prompts.add(normalize(updated.prompt));
    assert(updated.options.length === 4 && updated.options.every(option => validText(option, 1, 75))
      && new Set(updated.options.map(normalize)).size === 4, entry.id + ': invalid or duplicate options');
    assert(Number.isInteger(updated.answer) && updated.answer >= 0 && updated.answer < 4, entry.id + ': invalid answer index');
    assert(validText(updated.explanation, 21, 240), entry.id + ': explanation length');
    assert(articleIds.has(updated.articleId), entry.id + ': unknown encyclopedia article');
    assert(updated.sourceIds.length && new Set(updated.sourceIds).size === updated.sourceIds.length
      && updated.sourceIds.every(id => sources.has(id)) && updated.sourceIds.some(id => sources.get(id).access && sources.get(id).access !== 'unavailable'),
    entry.id + ': invalid source references');
    return updated;
  });
  return applyNarrativeEdits(audited, sources);
}

async function applyNarrativeEdits(entries, sources) {
  const root = 'docs/bete-de-concours/narration';
  const receipt = JSON.parse(await readFile(root + '/tournoi-revision.json', 'utf8'));
  const edits = JSON.parse(await readFile(root + '/tournoi-textes.json', 'utf8'));
  assert.equal(quizAuditBaselineHash(entries), receipt.before, 'Narrative edits require their original bank');
  assert(receipt.author && receipt.reviewer && receipt.author !== receipt.reviewer, 'Independent narrative review required');
  const changes = new Map(edits.map(edit => [edit.id, edit]));
  assert.equal(changes.size, edits.length, 'Duplicate narrative edit');
  const prompts = new Set();
  const result = entries.map(entry => {
    const edit = changes.get(entry.id);
    if (edit) {
      assert(Object.keys(edit).every(key => ['id', 'prompt', 'explanation', 'sourceIds'].includes(key)), entry.id + ': scoring fields are frozen');
      assert(validText(edit.prompt, 11, 150) && validText(edit.explanation, 21, 240), entry.id + ': invalid text length');
      if (edit.sourceIds) assert(edit.sourceIds.length && edit.sourceIds.every(id => sources.has(id)), entry.id + ': unresolved reference');
      changes.delete(entry.id);
    }
    const updated = edit ? { ...entry, ...edit } : entry;
    const normalized = normalize(updated.prompt);
    assert(!prompts.has(normalized), entry.id + ': duplicate question');
    prompts.add(normalized);
    return updated;
  });
  assert.equal(changes.size, 0, 'Narrative patch refers to an inactive question');
  assert.equal(quizAuditBaselineHash(result), receipt.after, 'Independent review does not cover these exact tournament texts');
  return result;
}

export async function applyTeachingReview(entries, sources) {
  const root = 'docs/quiz-audit-2026-11-27';
  const receipt = JSON.parse(await readFile(root + '/release.json', 'utf8'));
  assert.equal(quizAuditBaselineHash(entries), receipt.before, 'Teaching review baseline changed');
  const updates = new Map();
  for (const lot of receipt.lots) {
    const content = await readFile(root + '/' + lot.file, 'utf8');
    assert(lot.author && lot.reviewer && lot.author !== lot.reviewer, 'Independent teaching review required');
    assert.equal(createHash('sha256').update(content.replace(/\r\n/g, '\n')).digest('hex'), lot.sha256, 'Teaching review file changed');
    for (const row of JSON.parse(content)) {
      assert(!updates.has(row.id) && row.reason && (row.decision === 'désactiver' || Object.keys(row.patch ?? {}).length), row.id + ': duplicate or incomplete teaching edit');
      assert(Object.keys(row.patch ?? {}).every(key => ['topicId', 'level', 'prompt', 'options', 'explanation', 'answer', 'sourceIds'].includes(key)), row.id + ': unsupported edit');
      updates.set(row.id, row);
    }
  }
  const prompts = new Set();
  const result = entries.flatMap(entry => {
    const row = updates.get(entry.id);
    const patch = row?.patch;
    updates.delete(entry.id);
    if (row?.decision === 'désactiver') return [];
    const next = patch ? { ...entry, ...patch } : entry;
    assert(validText(next.prompt, 11, 150) && !prompts.has(normalize(next.prompt)), next.id + ': invalid or duplicate prompt');
    prompts.add(normalize(next.prompt));
    assert(next.options.length === 4 && new Set(next.options.map(normalize)).size === 4 && next.options.every(o => validText(o, 1, 75)), next.id + ': choices');
    assert(Number.isInteger(next.answer) && next.answer >= 0 && next.answer < 4 && validText(next.explanation, 21, 240), next.id + ': correction');
    assert(levels.includes(next.level) && topics.has(next.topicId) && next.sourceIds.length && next.sourceIds.every(id => sources.has(id)), next.id + ': classification or sources');
    return [next];
  });
  assert.equal(updates.size, 0, 'Teaching review contains an inactive ID');
  return result;
}
