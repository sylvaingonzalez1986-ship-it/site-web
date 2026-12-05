import test from "node:test";
import assert from "node:assert/strict";
import { launchDemo } from "./demo.mjs";
test("parcours HTTP: retour du navigateur seul ne paie rien, contrôles répétés n’ajoutent aucun reçu",async t=>{
  const demo=await launchDemo(); t.after(()=>demo.close());
  const get=path=>fetch(demo.url+path);
  const post=path=>fetch(demo.url+path,{method:"POST"});
  assert.match(await (await get("/")).text(),/Aucun bitcoin ne circule/);
  assert.equal((await post("/api/simulate")).status,409);
  assert.equal((await (await post("/api/invoice")).json()).state,"open");
  assert.equal((await get("/api/status?paid=true")).status,404);
  assert.equal((await (await get("/api/status")).json()).state,"open");
  assert.equal((await (await post("/api/simulate")).json()).state,"paid");
  for(let i=0;i<3;i++) {
    assert.deepEqual(await (await get("/api/status")).json(),{amount:"12.99",state:"paid",receipts:1,effects:1});
  }
});
