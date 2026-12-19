// Isolated sensitivity study with synthetic lots. No account, season or live data.
// Run from the repository root with node scripts/audit-kq-epargne-progression.mjs.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createJiti } from "jiti";
import { PGlite } from "@electric-sql/pglite";

const load = createJiti(import.meta.url, { alias: { "@": resolve("src") }, fsCache: false });
const { CHANVRIER_STRENGTHS } = load("@/lib/arena-chanvrier.ts");
const { createKqWarehouseStarter, getKqWarehouseSummary } = load("@/lib/kanab-quest-warehouse.ts");
const { getKqWarehousePlanCultureBudget } = load("@/lib/kanab-quest-warehouse-plan-review.ts");
const { quoteKqCommerce } = load("@/lib/kanab-quest-commerce.ts");
const { getKqSaleVatCents } = load("@/lib/kanab-quest-business.ts");
const { calculateKqBusinessDevelopment, KQ_BUSINESS_AREA_WINDOW_DAYS } = load("@/lib/kanab-quest-development.ts");
const { previewSavingsDeposit } = load("@/lib/chanvrier-savings.ts");
const initial = 1_000_000;
const plan = createKqWarehouseStarter(true);
const summary = getKqWarehouseSummary(plan);
const investment = summary.investmentCents;
const reserve = getKqWarehousePlanCultureBudget(plan).reserveCents;
const units = summary.estimatedHarvestGrams * 10;
const db = new PGlite();

function offer(strength) {
  const stock = { id: "lot", flowerId: "flower", name: "Essai", route: "raw", batchRoute: "raw",
    juryScore: 6.5, initialUnits: units, remainingUnits: units, equivalentUnits: units, originalUnits: units,
    baseUnitCents: 180, repExact: 0, repRounded: 0, professionalUnits: 0, counted: false };
  const market = { strength, revision: 0, cashCents: initial, reputation: 0, clients: 0,
    computerOwned: false, internetRenew: false, stocks: [stock], receipts: [], marketVolumes: {},
    ownVolumes: {}, routeSales: {}, online: { version: 1 },
    campaign: { id: "cycle", revision: 0, reputation: 0, clientsStart: 0, event: "normal",
      internetPaid: false, directUsed: 0, shopUsed: 0, goodUnits: 0, disappointmentUnits: 0 },
    wholesale: { remainingEquivalentUnits: units, capacityEquivalentUnits: units, resetsAt: null } };
  const quote = quoteKqCommerce(market, stock, "cbd-shop", "advised", units, Date.UTC(2026, 11, 18, 12));
  assert.equal(quote.units, units);
  return quote.payoutCents;
}

// Keep time inside one SQL transaction. Advance just the original deposit's clock.
async function account(deposit, serial) {
  const id = "00000000-0000-4000-8000-" + String(serial).padStart(12, "0");
  const rpc = async (action = "state", amount = 0, key = null) =>
    (await db.query("SELECT rpc_arena_chanvrier_savings($1,$2,$3,$4) AS x", [id, action, amount, key])).rows[0].x;
  await db.query("INSERT INTO arena_chanvrier_profiles VALUES($1,'treasurer')", [id]);
  await db.query("INSERT INTO kq_equipment_wallets VALUES($1,$2,now())", [id, initial]);
  await db.query("INSERT INTO kq_commerce_accounts VALUES($1,0)", [id]);
  const preview = previewSavingsDeposit(await rpc(), deposit);
  await rpc("deposit", deposit, id);
  const balances = {};
  let elapsed = 0;
  for (const day of [1, 7, 28]) {
    await db.query(`UPDATE arena_chanvrier_savings_deposits
      SET credited_at=credited_at-$1*interval '24 hours',created_at=created_at-$1*interval '24 hours'
      WHERE user_id=$2`, [day - elapsed, id]);
    balances[day] = (await rpc()).balanceCents;
    assert.equal((await rpc()).interestCreditedCents, 0);
    elapsed = day;
  }
  assert.equal(balances[7] - deposit, preview.interestWeek);
  return balances;
}

try {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE arena_chanvrier_profiles(user_id uuid PRIMARY KEY,strength text);
    CREATE TABLE kq_equipment_wallets(user_id uuid PRIMARY KEY,cash_cents bigint,updated_at timestamptz);
    CREATE TABLE kq_commerce_accounts(user_id uuid PRIMARY KEY,revision int);`);
  await db.exec(await readFile("supabase/migrations/20260919000200_chanvrier_savings.sql", "utf8"));
  await db.exec("BEGIN");
  const results = [];
  for (const { code } of CHANVRIER_STRENGTHS) {
    // All four profiles receive identical lots, customer conditions and initial cash.
    // Extra strategies only for the specialty which actually has a savings account.
    for (const deposit of code === "treasurer" ? [0, 500000, 800000, initial] : [0]) {
      const active = deposit !== initial;
      const balances = deposit ? await account(deposit, results.length + 1) : {};
      const ttc = active ? offer(code) : 0;
      const cashStart = initial - deposit - (active ? investment + reserve : 0);
      assert.ok(cashStart >= 0);
      const points = [1, 7, 28].map(day => {
        const sales = active ? Math.floor(day / 7) : 0;
        const revenue = sales * ttc - getKqSaleVatCents(sales * ttc, 0);
        const margin = revenue - sales * reserve;
        // J1 carries the first cycle reserve. At J7 and J28 the last lot is settled.
        const cash = cashStart + margin + (sales ? reserve : 0);
        const balance = balances[day] ?? 0;
        const score = calculateKqBusinessDevelopment({ salesHtCents: revenue, reputationPoints: 0,
          productionAreaM2: active ? summary.cultureAreaM2 * day / KQ_BUSINESS_AREA_WINDOW_DAYS : 0 });
        return { day, sales, cash, balance, interest: balance - deposit, revenue, margin, score: score.score };
      });
      results.push({ code, deposit, active, cashStart, ttc, points });
    }
  }
  assert.equal(results.length, 7);
  const controls = results.filter(r => r.active);
  for (const row of controls) {
    assert.equal(row.ttc, controls[0].ttc);
    assert.deepEqual(row.points.map(p => p.score), controls[0].points.map(p => p.score));
  }
  assert.equal(results.find(r => !r.active).points[2].score, 0);
  await db.exec("ROLLBACK");
  console.log(JSON.stringify({ currency: "centimes fictifs", initial, investment, reserve, grams: units / 10,
    assumptions: "Un lot identique vendu chaque semaine, état du marché constant, réputation nulle, même surface. Hors bonus initial, usure, incidents, autres coûts et intérêts de prêts. Aucun réinvestissement. Marge partielle. Aucun rang réel.",
    results }, null, 2));
} finally {
  await db.close();
}
