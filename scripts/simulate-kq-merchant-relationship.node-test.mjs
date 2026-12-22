import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONTACTS, available, newLedger, openEpoch, receive, sell, verify, report,
  INITIAL_CASH, VISIT_COST,
} from "./simulate-kq-merchant-relationship.mjs";

const contact = CONTACTS[0];
function fixture(policy = "candidate", budget) {
  const s = newLedger(policy, 7, budget);
  openEpoch(s, 1);
  receive(s, "lot", 100, 8, 1);
  return s;
}
const sale = (s, key, grams, day, extra = {}) => sell(s, {
  key, lot: "lot", contactId: contact.id, grams, day, epoch: s.epoch, ...extra,
});

test("fractionnement sans création de demande, ni avant prochaine date", () => {
  const s = fixture();
  assert.equal(sale(s, "a", 10, 1).status, "sold");
  assert.equal(available(s, contact, 7), 0);
  assert.equal(available(s, contact, 8), 15);
  assert.equal(sale(s, "b", 15, 8).status, "sold");
  assert.equal(available(s, contact, 180), 0);
  assert.equal(sale(s, "c", 1, 180).status, "refused");
  verify(s);
});

test("témoin historique: une livraison même si quota partiellement consommé", () => {
  const s = fixture("legacy");
  assert.equal(sale(s, "a", 10, 1).status, "sold");
  assert.equal(sale(s, "b", 15, 8).status, "refused");
  verify(s);
});

test("double validation et clé distincte concurrente ne débitent pas deux fois", () => {
  const s = fixture();
  assert.equal(sale(s, "a", 10, 1).status, "sold");
  const frozen = JSON.stringify(s);
  assert.equal(sale(s, "a", 10, 1).status, "replayed");
  assert.equal(sale(s, "a", 11, 1).status, "mismatch");
  assert.equal(sale(s, "autre", 10, 1).status, "refused");
  assert.equal(JSON.stringify(s), frozen);
  assert.equal(s.cash, INITIAL_CASH - VISIT_COST + 2500);
  verify(s);
});

test("nouveau lot, rechargement et époque en retard ne rouvrent ni quota ni fenêtre", () => {
  const s = fixture();
  sale(s, "a", 10, 1);
  receive(s, "new", 200, 8, 2);
  assert.equal(openEpoch(s, 1), false);
  assert.equal(openEpoch(s, 0), false);
  assert.equal(available(s, contact, 8), 15);
  assert.equal(openEpoch(s, 2), true);
  assert.equal(available(s, contact, 7), 0);
  assert.equal(available(s, contact, 8), 25);
  assert.equal(openEpoch(s, 1), false);
  assert.equal(sale(s, "stale", 1, 8, { epoch: 1 }).status, "refused");
  verify(s);
});

test("quota agrégé restant priorité sur capacité individuelle", () => {
  const s = fixture("candidate", 15);
  assert.equal(sale(s, "a", 10, 1).status, "sold");
  assert.equal(available(s, CONTACTS[1], 1), 5);
  assert.equal(sale(s, "b", 6, 1, { contactId: CONTACTS[1].id }).status, "refused");
  assert.equal(sale(s, "c", 5, 1, { contactId: CONTACTS[1].id }).status, "sold");
  assert.equal(available(s, CONTACTS[2], 90), 0);
  verify(s);
});

test("qualité insuffisante, contact inconnu, survente sans effet", () => {
  const s = fixture();
  s.stock.lot.quality = 7.1;
  const before = JSON.stringify(s);
  assert.equal(sale(s, "a", 10, 1, { contactId: CONTACTS[1].id }).status, "refused");
  assert.equal(sale(s, "b", 10, 1, { contactId: "unknown:1" }).status, "refused");
  assert.equal(sale(s, "c", 101, 1).status, "refused");
  assert.equal(JSON.stringify(s), before);
  verify(s);
});

test("mêmes trajectoires rejouées, conservation et plafonds à 3 horizons et cadences", () => {
  const rows = report();
  assert.deepEqual(rows, report());
  assert.equal(rows.length, 18);
  for (let i=0;i<rows.length;i+=2) {
    const [legacy,candidate]=rows.slice(i,i+2);
    assert.equal(legacy.received,candidate.received);
    for (const row of [legacy,candidate]) {
      assert.equal(row.received,row.namedGrams+row.wholesaleGrams+row.stock);
      assert(row.namedGrams <= 205 * Math.ceil(row.horizon/60));
    }
  }
  for (const delay of [3,14]) assert.equal(report(delay).length,18);
});
