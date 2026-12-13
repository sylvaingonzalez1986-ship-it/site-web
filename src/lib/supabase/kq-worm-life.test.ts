import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";

type Life = {
  animals: { id: number; age: number; health: number; stage: string; layer: number }[];
  births: number;
  deaths: number;
  serial: number;
};
const db = new PGlite();
beforeAll(async () => {
  await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;");
  await db.exec(readFileSync("supabase/migrations/20261213200000_kq_worm_life_transition.sql", "utf8"));
}, 20_000);
afterAll(async () => { await db.close(); });

async function step(previous: Life | null, guild = "epigeic", water = 62, food = true, ticks = 1, dry = false) {
  const { rows } = await db.query<{ state: Life }>(
    "SELECT public.kq_worm_life_step($1::jsonb,$2,$3,$4,$5,$6) AS state",
    [previous === null ? null : JSON.stringify(previous), guild, water, food, ticks, dry],
  );
  return rows[0].state;
}

it("gives a stable identity to a juvenile who matures in favorable conditions", async () => {
  let state = await step(null);
  for (let i = 1; i < 24; i++) state = await step(state);
  expect(state.births).toBe(1);
  expect(state.animals.find(a => a.id === 3)).toMatchObject({ stage: "juvenile", age: 0 });
  for (let i = 0; i < 16; i++) state = await step(state);
  expect(state.animals.find(a => a.id === 3)).toMatchObject({ stage: "adult", age: 16 });
  expect(state.animals.find(a => a.id === 1)?.age).toBe(56);
});

it("wet soil alone does not reproduce a colony without food", async () => {
  let state = await step(null, "anecic", 62, false);
  for (let i = 1; i < 32; i++) state = await step(state, "anecic", 62, false);
  expect(state).toMatchObject({ births: 0, deaths: 0 });
  expect(state.animals.map(a => [a.layer, a.health])).toEqual([[2,48],[2,43]]);
});

it("folds a dry absence exactly and does not recreate dead founders on return", async () => {
  const initial = await step(null, "endogeic");
  let regular = initial;
  for (let i = 0; i < 60; i++) regular = await step(regular, "endogeic", 21, false, 1, true);
  expect(await step(initial, "endogeic", 21, false, 60, true)).toEqual(regular);
  expect(regular).toMatchObject({ animals: [], births: 0, deaths: 2, serial: 2 });
  expect(await step(regular, "endogeic")).toMatchObject({ animals: [], deaths: 2, serial: 2 });
});

it("cannot skip a favorable period without replaying reproduction decisions", async () => {
  await expect(step(null, "epigeic", 62, true, 2)).rejects.toThrow("Wet transitions require individual ticks");
});
