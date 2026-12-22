/**
 * Isolated fictional commerce experiment. No engine/database/network access.
 * Whole grams and integer game-euro cents. All clock values are game days.
 */
import { pathToFileURL } from "node:url";
import { strict as assert } from "node:assert";

export const CONTACTS = [
  { id: "caen:1", cap: 25, quality: 6.5 },
  { id: "caen:2", cap: 80, quality: 7.5 },
  { id: "caen:3", cap: 40, quality: 8 },
  { id: "caen:4", cap: 60, quality: 7 },
];
export const PRICES = { merchant: 250, wholesale: 175 }; // HT centimes/g
export const COOLDOWN = 7; // illustrative parameter, not market evidence
export const PROFILES = { debutant: 7, regulier: 3, experimente: 1 }; // visit interval
export const VISIT_COST = 16520; // Caen one-time prospecting cost, no simulated real spend
export const INITIAL_CASH = 50000;
export const NORMAL_BUDGET = 500; // (4000+4*250)/10 g; multiplier 1, no event
// Every policy sees the same lots (all already mature and eligible for reference wholesale).
export const BATCHES = [
  { offset: 0, grams: 15, quality: 6.8 },
  { offset: 7, grams: 40, quality: 7.6 },
  { offset: 17, grams: 70, quality: 8.2 },
  { offset: 21, grams: 100, quality: 7.3 },
  { offset: 29, grams: 55, quality: 8.5 },
];

export function newLedger(policy, cooldown = COOLDOWN, budget = NORMAL_BUDGET) {
  assert(["legacy", "candidate"].includes(policy));
  assert(Number.isSafeInteger(cooldown) && cooldown > 0);
  assert(Number.isSafeInteger(budget) && budget >= 0);
  return {
    policy, cooldown, budget, cash: INITIAL_CASH - VISIT_COST, minimumCash: INITIAL_CASH - VISIT_COST,
    stock: {}, received: 0, epoch: null, used: 0, soldByContact: {}, nextDay: {},
    receipts: {}, sales: [], seenEpochs: [], acquired: CONTACTS.map(c => c.id),
  };
}
export function openEpoch(s, id) {
  assert(Number.isSafeInteger(id) && id >= 0);
  if (s.epoch === id) return false;
  if (s.epoch !== null && id < s.epoch) return false;
  s.epoch = id;
  s.used = 0;
  s.soldByContact = {};
  s.seenEpochs.push(id);
  // A new campaign is the ONLY budget-refill event in this model.
  // Never clear nextDay: a crop cannot expedite a merchant recontact.
  return true;
}
export function receive(s, id, grams, quality, day) {
  assert(!s.stock[id] && Number.isSafeInteger(grams) && grams > 0);
  s.stock[id] = { grams, quality, day };
  s.received += grams;
}
export function available(s, contact, day) {
  if (s.epoch === null || !s.acquired.includes(contact.id)) return 0;
  const used = s.soldByContact[contact.id] ?? 0;
  if (s.policy === "legacy" && used > 0) return 0;
  if (s.policy === "candidate" && day < (s.nextDay[contact.id] ?? 0)) return 0;
  return Math.max(0, Math.min(contact.cap - used, s.budget - s.used));
}
export function sell(s, { key, lot, contactId = null, grams, day, epoch }) {
  const request = JSON.stringify([lot, contactId, grams, day, epoch]);
  if (s.receipts[key]) {
    if (s.receipts[key].request !== request) return { status: "mismatch" };
    return { status: "replayed", cents: s.receipts[key].cents };
  }
  const item = s.stock[lot];
  const contact = CONTACTS.find(c => c.id === contactId);
  if (!item || !Number.isSafeInteger(grams) || grams <= 0 || !Number.isSafeInteger(day)
    || day < item.day || grams > item.grams || (contactId !== null && (
      !contact || item.quality < contact.quality || epoch !== s.epoch || grams > available(s, contact, day)
    )) || (contactId === null && item.quality < 6.5)) return { status: "refused" };
  const cents = grams * (contactId === null ? PRICES.wholesale : PRICES.merchant);
  // A single atomic ledger transition in this pure model; SQL locking is not tested here.
  item.grams -= grams;
  s.cash += cents;
  if (contactId !== null) {
    s.used += grams;
    s.soldByContact[contactId] = (s.soldByContact[contactId] ?? 0) + grams;
    s.nextDay[contactId] = day + s.cooldown;
  }
  s.receipts[key] = { request, cents };
  s.sales.push({ key, lot, contactId, grams, cents, day, epoch, quality: item.quality });
  return { status: "sold", cents };
}
export function verify(s) {
  const stock = Object.values(s.stock).reduce((sum, lot) => sum + lot.grams, 0);
  const sold = s.sales.reduce((sum, sale) => sum + sale.grams, 0);
  const paid = s.sales.reduce((sum, sale) => sum + sale.cents, 0);
  assert.equal(s.received, stock + sold);
  assert.equal(s.cash, INITIAL_CASH - VISIT_COST + paid);
  assert.equal(new Set(s.sales.map(sale => sale.key)).size, s.sales.length);
  for (const epoch of s.seenEpochs) {
    const named = s.sales.filter(sale => sale.contactId && sale.epoch === epoch);
    assert(named.reduce((sum, sale) => sum + sale.grams, 0) <= s.budget);
    for (const contact of CONTACTS) {
      const deliveries = named.filter(sale => sale.contactId === contact.id);
      if (s.policy === "legacy") assert(deliveries.length <= 1);
      assert(deliveries.reduce((sum, sale) => sum + sale.grams, 0) <= contact.cap);
      for (const sale of deliveries) assert(sale.quality >= contact.quality);
    }
  }
  if (s.policy === "candidate") for (const contact of CONTACTS) {
    const sales = s.sales.filter(sale => sale.contactId === contact.id);
    for (let i = 1; i < sales.length; i++) assert(sales[i].day - sales[i - 1].day >= s.cooldown);
  }
  return { stock, sold, paid };
}
export function run({ policy, horizon, visitEvery, cooldown = COOLDOWN }) {
  const s = newLedger(policy, cooldown);
  let minCash = s.cash;
  let firstRecoveryDay = null;
  let premium = 0;
  for (let day = 1; day <= horizon; day++) {
    const epoch = Math.floor((day - 1) / 60);
    openEpoch(s, epoch);
    for (const [index, batch] of BATCHES.entries()) {
      if ((day - 1) % 60 === batch.offset) receive(s, `${epoch}:${index}`, batch.grams, batch.quality, day);
    }
    if ((day - 1) % visitEvery !== 0) continue;
    // Strictest buyers first, closest quality match first. Same policy on both arms.
    for (const contact of [...CONTACTS].sort((a,b) => b.quality-a.quality)) {
      const lots = Object.entries(s.stock)
        .filter(([, lot]) => lot.grams > 0 && lot.quality >= contact.quality)
        .sort(([,a],[,b]) => a.quality-b.quality || a.day-b.day);
      const [id, lot] = lots[0] ?? [];
      if (id === undefined) continue;
      const grams = Math.min(available(s, contact, day), lot.grams);
      if (!grams) continue;
      assert.equal(sell(s, { key: `b2b:${day}:${contact.id}`, lot: id, contactId: contact.id, grams, day, epoch }).status, "sold");
      premium += grams * (PRICES.merchant - PRICES.wholesale);
    }
    // Same fallback in both arms: stock held for 14 days is sent to reference wholesaler.
    for (const [id, lot] of Object.entries(s.stock)) {
      if (lot.grams > 0 && day - lot.day >= 14) {
        assert.equal(sell(s, { key: `gross:${day}:${id}`, lot: id, grams: lot.grams, day, epoch }).status, "sold");
      }
    }
    minCash = Math.min(minCash,s.cash);
    if (firstRecoveryDay === null && premium >= VISIT_COST) firstRecoveryDay = day;
    verify(s);
  }
  const totals = verify(s);
  const named = s.sales.filter(sale => sale.contactId !== null);
  const namedGrams = named.reduce((sum, sale) => sum + sale.grams, 0);
  return { policy, horizon, visitEvery, cooldown, received: s.received, namedGrams, wholesaleGrams: totals.sold - namedGrams,
    stock: totals.stock, namedDeliveries: named.length, cashCents: s.cash, minCashCents: minCash,
    premiumCents: premium, prospectingNetCents: premium - VISIT_COST, firstRecoveryDay };
}
export function report(cooldown = COOLDOWN) {
  return Object.entries(PROFILES).flatMap(([profile, visitEvery]) =>
    [30,90,180].flatMap(horizon => ["legacy","candidate"].map(policy =>
      ({ profile, ...run({policy, horizon, visitEvery, cooldown}) }))));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cooldown = Number(process.argv[2] ?? COOLDOWN);
  console.table(report(cooldown));
}
