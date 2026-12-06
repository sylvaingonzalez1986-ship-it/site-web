import assert from "node:assert/strict";
import test from "node:test";
import {pilotAccess,relayAllowed,lightningMetadataAllowed} from "./preview-guard.mjs";

test("le contrôle marchand est indisponible en production, sur une autre branche et sans jeton",()=>{
  const token="test_"+ "A".repeat(34);
  const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"leon/sattle-pilote",SATTLE_PILOT_ACCESS_TOKEN:token};
  const req={method:"POST",headers:{authorization:"Bearer "+token}};
  assert.equal(pilotAccess(req,env),200);
  assert.equal(pilotAccess(req,{...env,VERCEL_ENV:"production"}),404);
  assert.equal(pilotAccess(req,{...env,VERCEL_GIT_COMMIT_REF:"master"}),404);
  assert.equal(pilotAccess(req,{...env,SATTLE_PILOT_ACCESS_TOKEN:""}),503);
  assert.equal(pilotAccess({...req,headers:{}},env),401);
  assert.equal(pilotAccess({...req,method:"GET"},env),405);
});
test("le transport ne prend que des relais sécurisés explicitement prévus",()=>{
  const hosts=["relay.example.com"];
  assert.equal(relayAllowed("wss://relay.example.com/nostr",hosts),true);
  assert.equal(relayAllowed("ws://relay.example.com/",hosts),false);
  assert.equal(relayAllowed("wss://relay.example.com:9000/",hosts),false);
  assert.equal(relayAllowed("wss://relay.example.com@evil.example.com/",hosts),false);
  assert.equal(relayAllowed("wss://127.0.0.1/",["127.0.0.1"]),false);
  assert.equal(relayAllowed("wss://nosecret.local/",["nosecret.local"]),false);
});

test("la lecture Lightning ne peut pas appeler une création de facture",()=>{
  assert.equal(lightningMetadataAllowed("https://breez.tips/.well-known/lnurlp/simulation"),true);
  assert.equal(lightningMetadataAllowed("https://breez.tips/.well-known/lnurlp/simulation",{method:"POST"}),false);
  assert.equal(lightningMetadataAllowed("https://breez.tips/lnurlp/create?amount=1000"),false);
  assert.equal(lightningMetadataAllowed("https://breez.tips/.well-known/lnurlp/a?amount=1000"),false);
  assert.equal(lightningMetadataAllowed("https://example.com/.well-known/lnurlp/a"),false);
});
test("la vraie fonction déployable ne lit aucune clé ni ne lance le réseau hors Preview",async()=>{
  const {default:probe}=await import("./api/merchant.mjs");
  const out={status(value){this.code=value;return this;},setHeader(k,v){this.cache=v;return this;},json(v){this.body=v;return this;}};
  const old=process.env.VERCEL_ENV;
  process.env.VERCEL_ENV="production";
  try{
    await probe({method:"POST",headers:{}},out);
    assert.deepEqual({code:out.code,body:out.body,cache:out.cache},{code:404,body:{ok:false},cache:"private, no-store"});
  }finally{if(old===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=old;}
});

test("le bouton privé exige le bon code, le projet pilote et une échéance valide",async()=>{
  const {createHash}=await import("node:crypto");
  const token="43".repeat(32);
  const config={digest:createHash("sha256").update(token).digest("hex"),until:new Date(Date.now()+60000).toISOString()};
  const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"leon/sattle-pilote",VERCEL_URL:"lcb-sattle-pilote-test.vercel.app"};
  const req={method:"POST",headers:{authorization:"Bearer "+token}};
  assert.equal(pilotAccess(req,env,config),200);
  assert.equal(pilotAccess({...req,headers:{authorization:"Bearer "+"11".repeat(32)}},env,config),401);
  assert.equal(pilotAccess(req,{...env,VERCEL_URL:"site-web-test.vercel.app"},config),503);
  assert.equal(pilotAccess(req,env,{...config,until:"2000-01-01T00:00:00Z"}),503);
  assert.equal(pilotAccess(req,{...env,VERCEL_ENV:"production"},config),404);
});
