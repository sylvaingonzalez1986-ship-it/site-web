// Isolated PostgreSQL integration. No credentials or deployed database access.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createServer } from "vite";
import { PGlite } from "@electric-sql/pglite";


async function smallLots({db, sql, scalar, equal, vite, physical, newPhysicalLot, count}) {
  // Synthetic ledger: retain the real mixed service layout, start with empty containers.
  const previousLots = await scalar("SELECT jsonb_agg(to_jsonb(s) ORDER BY flower_id) FROM kq_storage_lots s");
  await db.exec(await sql("20261212002100_kq_small_lot_jars.sql"));
  equal(await scalar("SELECT jsonb_agg(to_jsonb(s) ORDER BY flower_id) FROM kq_storage_lots s"),previousLots,"migration preserves all lots and reservations");
  equal(Number(await scalar("SELECT kq_warehouse_pending_shortage_units($1,NULL,1000)", [physical])), 0, "forecast admits two remaining jars next to a 101 g pending lot");
  await db.query("UPDATE kq_storage_lots SET state=jsonb_set(state,'{capacity,allocations}','[]'::JSONB) WHERE user_id=$1", [physical]);
  const { previewKqDryingPlacement } = await vite.ssrLoadModule("/src/lib/kanab-quest-storage-placement.ts");
  for (const order of [[100,3000,3000,3000,3000], [3000,3000,3000,3000,100], Array(25).fill(50)]) {
    await db.exec("SAVEPOINT jar_order");
    const snapshot = {serverNow:new Date().toISOString(),installedContainers:{"GLASS-1L":24,"CURTEC-60L":4},defaultMethodCode:"STORAGE-GLASS",capacity:{freeUnits:132000},lots:[]};
    const ids = [];
    // The starter crop cannot yield 3 kg. Inject synthetic masses into the
    // isolated storage ledger only, not the agronomic run or its guards.
    for (const mass of order) {
      const id = await newPhysicalLot(50);
      ids.push(id);
      await db.query("UPDATE kq_storage_lots SET original_units=$2,state=state-'capacity' WHERE flower_id=$1",[id,mass*10]);
    }
    for (const mass of order) {
      const proposed = previewKqDryingPlacement(snapshot, mass*10);
      equal(proposed?.overflowUnits,0,"preview never promises a partial transfer");
      const id = ids.shift();
      await scalar("SELECT kq_storage_allocate($1)",[id]);
      const state = await scalar("SELECT state FROM kq_storage_lots WHERE flower_id=$1",[id]);
      equal(state.capacity.allocations,proposed.allocations,"the SQL reservation matches the actual preflight");
      if (mass === 100) equal(state.capacity.allocations,[{containerCode:"GLASS-1L",quantity:2,storedUnits:1000}],"two jars avoid monopolising one drum");
      snapshot.capacity.freeUnits -= proposed.reservedCapacityUnits;
      snapshot.lots.push({flowerId:id,projection:{capacity:state.capacity}});
      await scalar("SELECT kq_storage_create_lot($1)",[id]);
      equal(await scalar("SELECT state FROM kq_storage_lots WHERE flower_id=$1",[id]),state,"retry does not restart curing or reserve twice");
    }
    equal(await scalar("SELECT count(*)::int FROM kq_storage_lots WHERE flower_id=ANY($1::uuid[])",[snapshot.lots.map(lot=>lot.flowerId)]),order.length,"every distinct lot is retained");
    equal(previewKqDryingPlacement(snapshot,132000).overflowUnits,132000-snapshot.capacity.freeUnits,"predict exact remainder before any transfer");
    await db.exec("ROLLBACK TO SAVEPOINT jar_order");
  }
  await db.exec("ROLLBACK");
  console.log("Small lot previews and SQL: both orders + 25 distinct lots passed, " + count() + " fixture checks total.");
}

// Reuse the chronological game fixture through its mixed service layout,
// without changing the historical catalogue checked by other scripts.
const sourceUrl = new URL("./test-placard-warehouse.mjs", import.meta.url);
const fixture = (await readFile(sourceUrl, "utf8")).replaceAll("\r\n", "\n");
const end = fixture.indexOf('  await db.exec("ROLLBACK TO SAVEPOINT conservative_mixed_fixture");');
const cleanup = fixture.lastIndexOf('} catch (error) {');
assert(end > 0 && cleanup > end, "Warehouse fixture boundaries changed");
const source = fixture.slice(0, end).replace(/^import .*;\n/gm, "").replaceAll("import.meta.url", JSON.stringify(sourceUrl.href))
  + "await smallLots({db, sql, scalar, equal, vite, physical, newPhysicalLot, count: () => checks});" + fixture.slice(cleanup);
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
await new AsyncFunction("assert", "randomUUID", "readFile", "path", "createServer", "PGlite", "smallLots", source)(
  assert, randomUUID, readFile, path, createServer, PGlite, smallLots);
