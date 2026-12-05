import assert from "node:assert/strict";
import { test } from "node:test";
import { makePilot, minorToEuro } from "./pilot.mjs";
import { createSattleAdapter } from "./sattle-adapter.mjs";
import { syntheticSattle } from "./synthetic.mjs";

const a="11111111-2222-4333-8444-555555555555", b="22222222-2222-4333-8444-555555555555";
async function fixture(t,opts){
  const fake=syntheticSattle(opts), pilot=await makePilot(fake);
  t.after(()=>pilot.close());
  await pilot.seed({id:a,minor:1299}); return {pilot,fake};
}
test("montants exacts et client réel désarmé sans clé et filtre réseau",()=>{
  assert.equal(minorToEuro(1),"0.01");
  assert.equal(minorToEuro(1299),"12.99");
  assert.throws(()=>minorToEuro(12.99));
  assert.throws(()=>createSattleAdapter({}),/egress/);
});
test("deux ouvertures concurrentes ne créent qu'une facture et aucune preuve privée n'est exposée",async(t)=>{
  const {pilot,fake}=await fixture(t);
  await Promise.all([pilot.start(a),pilot.start(a)]);
  const result=await pilot.start(a);
  assert.deepEqual(Object.keys(result).sort(),["amount","expiresAt","invoice","state"]);
  assert.equal(result.state,"open");
  assert.equal(fake.counts.create,1);
});
test("une preuve Lightning liée valide la commande exactement une fois",async(t)=>{
  const {pilot,fake}=await fixture(t);
  await pilot.start(a);
  assert.equal((await pilot.poll(a)).state,"open");
  fake.pay(a);
  const receipts=await Promise.all(Array.from({length:8},()=>pilot.poll(a)));
  assert.ok(receipts.every(x=>x.state==="paid"));
  assert.deepEqual(await pilot.counts(a),{receipts:1,effects:1});
});
test("après perte de la réponse, retrouve la facture sans en créer une autre",async(t)=>{
  const {pilot,fake}=await fixture(t);
  fake.simulateLostCreateResponse();
  assert.equal((await pilot.start(a)).state,"creating");
  assert.equal((await pilot.start(a)).state,"creating");
  assert.equal((await pilot.recover(a)).state,"open");
  fake.pay(a);
  assert.equal((await pilot.poll(a)).state,"paid");
  assert.equal(fake.counts.create,1);
});
test("refuse d'associer une facture de montant ou référence différents",async(t)=>{
  const {pilot,fake}=await fixture(t);
  fake.changeNextInvoice(i=>({...i,fiat:{...i.fiat,minor:"1300"}}));
  await assert.rejects(pilot.start(a),/invoice_does_not_match/);
  assert.equal((await pilot.poll(a)).state,"creating");
  await pilot.seed({id:b,minor:1299});
  fake.changeNextInvoice(i=>({...i,ref:"mauvaise-reference"}));
  await assert.rejects(pilot.start(b),/invoice_does_not_match/);
  assert.deepEqual(await pilot.counts(b),{receipts:0,effects:0});
});
test("aucun encaissement confirmé sur preuve incohérente, timeout ou statut partiel",async(t)=>{
  const {pilot,fake}=await fixture(t);
  await pilot.start(a);
  fake.simulateLostStatusResponse();
  assert.equal((await pilot.poll(a)).state,"open");
  fake.set(a,{state:"paid",method:"lightning",preimage:"f".repeat(64)});
  assert.equal((await pilot.poll(a)).needsReview,true);
  fake.set(a,{state:"open",received:"1200"});
  assert.equal((await pilot.poll(a)).needsReview,true);
  fake.set(a,{state:"paid",method:"onchain",received:"2500"});
  assert.equal((await pilot.poll(a)).needsReview,true);
  assert.deepEqual(await pilot.counts(a),{receipts:0,effects:0});
});
test("la carte et les anciennes commandes n'empruntent jamais le nouvel adaptateur",async(t)=>{
  const {pilot,fake}=await fixture(t);
  for(const [id,provider] of [[b,"viva"],["33333333-2222-4333-8444-555555555555","swiss_bitcoin_pay"]]){
    await pilot.seed({id,minor:1299,provider});
    assert.equal((await pilot.start(id)).state,"unavailable");
    assert.equal((await pilot.poll(id)).state,"unavailable");
    assert.equal((await pilot.recover(id)).state,"unavailable");
  }
  assert.deepEqual(fake.counts,{create:0,status:0});
});
test("seule une expiration vérifiée après le délai de sécurité expire la facture",async(t)=>{
  const {pilot,fake}=await fixture(t,{clock:()=>Date.now()-3_600_000});
  await pilot.start(a);
  assert.equal((await pilot.poll(a)).state,"open");
  fake.set(a,{state:"expired",received:"0"});
  assert.equal((await pilot.poll(a)).state,"expired");
  assert.equal((await pilot.start(a)).state,"expired");
  assert.equal(fake.counts.create,1);
  assert.deepEqual(await pilot.counts(a),{receipts:0,effects:0});
});
