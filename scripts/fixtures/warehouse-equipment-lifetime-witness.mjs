// Design witness only. No game save, DB access, economic rules or production constants.
import assert from "node:assert/strict";
const life = 100; // deliberately fictional service minutes
function serviceTime(intervals, through, after = 0) {
  const ranges = intervals.map(([a, b]) => [Math.max(a, after), Math.min(b, through)])
    .filter(([a, b]) => b > a).sort(([a], [b]) => a - b);
  let total = 0, end = after;
  for (const [a, b] of ranges) {
    total += Math.max(0, b - Math.max(a, end));
    end = Math.max(end, b);
  }
  return total;
}
function state(asset, through) {
  const used = Math.min(life, serviceTime(asset.uses, through, asset.repairedAt));
  return { used, remaining: life - used, operational: used < life };
}
function repair(asset, input, serverProfile) {
  const prior = asset.receipts.get(input.key);
  if (prior) {
    assert.deepEqual(prior.request, input, "the same key cannot replace this request");
    return prior.result;
  }
  if (serverProfile.strength !== "handyperson") throw Error("La force Bricoleur est nécessaire pour réparer soi-même.");
  if (asset.id !== input.assetId || input.version !== asset.version) throw Error("Machine ou état modifié.");
  if (state(asset, input.at).operational) throw Error("Cette machine fonctionne encore.");
  asset.repairedAt = input.at;
  asset.version += 1;
  const result = { id: asset.id, at: input.at, version: asset.version };
  asset.receipts.set(input.key, { request: { ...input }, result });
  return result;
}
const item = (id, uses) => ({ id, version: 1, repairedAt: 0, uses, receipts: new Map() });
const a = item("climat-A", [[0, 40], [20, 50], [85, 145], [160, 190]]);
const b = item("climat-B", [[0, 45]]);
assert.equal(state(a, 50).used, 50); // simultaneous use of the same machine
assert.equal(state(a, 84).used, 50); // stopped interval
assert.equal(state(a, 135).operational, false);
assert.equal(state(b, 135).remaining, 55);
let prev = 0, series = 0;
for (let time = 0; time <= 135; time += 5) { series += serviceTime(a.uses, time, prev); prev = time; }
assert.equal(series, serviceTime(a.uses, 135)); // lapse vs regular observations
const old = { key: "operation-unique", assetId: a.id, at: 145, version: 1 };
assert.throws(() => repair(a, old, { strength: "merchant" }), /Bricoleur/);
assert.throws(() => repair(b, old, { strength: "handyperson" }), /modifié/);
const receipt = repair(a, old, { strength: "handyperson" });
assert.deepEqual(repair(a, old, { strength: "handyperson" }), receipt);
assert.throws(() => repair(a, { ...old, at: 146 }, { strength: "handyperson" }), /same key/);
assert.equal(state(a, 190).remaining, 70);
assert.equal(state(b, 190).remaining, 55);
console.log("Témoin conceptuel OK : chevauchement, arrêt, absence, panne, Bricoleur, demande unique, exemplaires distincts.");
