import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const owners = Array.from({ length: 4 }, (_, i) => `10000000-0000-4000-8000-00000000000${i + 1}`);
const version = "ecosysteme-2026-12-18";

try {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY);`);
  await db.exec(await readFile(new URL("../supabase/migrations/20261218115000_kq_beta_reset_notices.sql", import.meta.url), "utf8"));
  for (const owner of owners) await db.query("INSERT INTO auth.users (id) VALUES ($1)", [owner]);
  const lookup = (owner) => db.query("SELECT version FROM public.kq_beta_reset_notices WHERE user_id = $1", [owner]);

  for (const role of ["anon", "authenticated"]) {
    await db.exec(`SET ROLE ${role}`);
    await assert.rejects(lookup(owners[0]), /permission denied/);
    await db.exec("RESET ROLE");
  }

  await db.exec("SET ROLE service_role");
  assert.deepEqual((await lookup(owners[0])).rows, []);
  await assert.rejects(db.query("INSERT INTO public.kq_beta_reset_notices (user_id, version) VALUES ($1,$2)", [owners[0], version]), /permission denied/);
  await db.exec("RESET ROLE");

  await db.exec("BEGIN");
  for (const owner of owners.slice(0, 3)) {
    await db.query("INSERT INTO public.kq_beta_reset_notices (user_id, version) VALUES ($1,$2)", [owner, version]);
  }
  await db.exec("ROLLBACK");
  for (const owner of owners) assert.deepEqual((await lookup(owner)).rows, []);

  await db.exec("BEGIN");
  for (const owner of owners.slice(0, 3)) {
    await db.query("INSERT INTO public.kq_beta_reset_notices (user_id, version) VALUES ($1,$2)", [owner, version]);
  }
  await db.exec("COMMIT; SET ROLE service_role");
  for (const owner of owners.slice(0, 3)) assert.deepEqual((await lookup(owner)).rows, [{ version }]);
  assert.deepEqual((await lookup(owners[3])).rows, []);
  console.log("Avis : accès serveur seul, aucun avis après annulation, exactement trois comptes après validation.");
} finally {
  await db.close();
}
