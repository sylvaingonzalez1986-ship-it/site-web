import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { isSattleRelay, isSattleHttp, validateSattleInvoice, verifySattleProof, toEuroPrice } from "./sattle-lightning-policy.mjs";

const preimage = "a".repeat(64);
const hash = createHash("sha256").update(Buffer.from(preimage, "hex")).digest("hex");
const invoice = {ref:"xyz", fiat:{currency:"EUR", minor:"1299", amount:"12.99", digits:2}, onchainAddress:null,
  bolt11:"lnbc12fake", paymentHash:hash, verifyUrl:"https://breez.tips/verify/a", sats:"123",
  createdAt: 1_800_000_000, expiresAt:1_800_000_600};
const expected = {ref:"xyz",minor:1299};
describe("périmètre Lightning Sattle",()=>{
  it("n'autorise que des sorties réseau prévues par phase",()=>{
    expect(isSattleRelay("wss://relay.nostr.net")).toBe(true);
    for(const url of ["wss://relay.nostr.net.example.org","ws://relay.nostr.net","wss://relay.nostr.net:8080","wss://relay.nostr.net@127.0.0.1"]) expect(isSattleRelay(url)).toBe(false);
    expect(isSattleHttp("https://mempool.space/api/v1/prices",null,"create")).toBe(true);
    expect(isSattleHttp("https://mempool.space/api/v1/prices",null,"verify")).toBe(false);
    expect(isSattleHttp("https://breez.tips/.well-known/lnurlp/test",null,"merchant")).toBe(true);
    expect(isSattleHttp("https://breez.tips/path?amount=10",null,"verify")).toBe(false);
    expect(isSattleHttp("https://breez.tips/path",{method:"POST"},"create")).toBe(false);
    expect(isSattleHttp("https://169.254.169.254/path",null,"create")).toBe(false);
  });
  it("lie prix au centime, référence, méthode et durée à la facture",()=>{
    expect(toEuroPrice(101)).toBe("1.01");
    expect(validateSattleInvoice(invoice,expected)).toBe(invoice);
    for(const change of [{ref:"autre"},{fiat:{...invoice.fiat,minor:"1300"}},{onchainAddress:"bc1p..."},{expiresAt:invoice.expiresAt+1},{verifyUrl:"https://unrelated.test/"}])
      expect(()=>validateSattleInvoice({...invoice,...change},expected)).toThrow();
  });
  it("n’accepte que le préimage de la facture Lightning",()=>{
    expect(verifySattleProof(invoice,{state:"paid",method:"lightning",preimage})).toBe(true);
    expect(verifySattleProof(invoice,{state:"paid",method:"lightning",preimage:"b".repeat(64)})).toBe(false);
    expect(verifySattleProof(invoice,{state:"paid",method:"mixed",preimage})).toBe(false);
    const address="bc1p"+"a".repeat(58);
    expect(isSattleHttp(`https://mempool.space/api/address/${address}/txs`,null,"create")).toBe(true);
    expect(isSattleHttp(`https://mempool.space/api/address/${address}/txs`,null,"verify")).toBe(false);
    expect(validateSattleInvoice({...invoice,onchainAddress:address},expected)).toBeDefined();
    expect(()=>validateSattleInvoice({...invoice,onchainAddress:address,bolt11:null},expected)).toThrow();
  });
});
