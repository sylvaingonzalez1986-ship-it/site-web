/** Read-only, deterministic first-warehouse cash trajectory. Run from repository root. */
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { createServer } from "vite";

const vite = await createServer({ configFile: false, envDir: false,
  resolve: { alias: { "@": resolve("src") } }, server: { middlewareMode: true, watch: null } });
try {
  const load = (name) => vite.ssrLoadModule(`/src/lib/${name}.ts`);
  const [warehouse, first, plan, equipment, stations, economy, market, commerce, business, storage, care, online] = await Promise.all([
    "kanab-quest-warehouse", "kanab-quest-warehouse-first-plan", "kanab-quest-warehouse-plan-review",
    "kanab-quest-equipment", "kanab-quest-warehouse-stations", "kanab-quest-economy-balance",
    "kanab-quest-market", "kanab-quest-commerce", "kanab-quest-business",
    "kanab-quest-storage", "kanab-quest-care", "kanab-quest-online",
  ].map(load));
  const empty = warehouse.createKqWarehouseEmpty();
  const draft = first.proposeFirstWarehousePlan(empty);
  assert.ok(draft, "Le plan de départ doit exister.");
  const quote = warehouse.getKqWarehouseQuote(draft, empty);
  const summary = warehouse.getKqWarehouseSummary(quote.nextState);
  const budget = plan.getKqWarehousePlanCultureBudget(quote.nextState);
  const station = stations.KQ_WAREHOUSE_STATIONS["SIM-WATER-03"];
  const hygiene = stations.KQ_WAREHOUSE_STATIONS["SIM-HYGIENE-03"];
  const start = equipment.KQ_STARTING_CASH_CENTS;
  const firstGoal = station.priceCents + budget.reserveCents;
  const fixedGoal = firstGoal + hygiene.priceCents;
  const initialCash = start - quote.totalCostCents;
  const hour = 3600000;
  const origin = Date.parse("2026-01-01T00:00:00.000Z");
  const assumedHarvestHours = 168;
  const assumedGrade = 8.8;
  const harvestGrams = summary.estimatedHarvestGrams;
  assert.ok(budget.reserveCents > 0 && initialCash >= budget.reserveCents);
  assert.ok(harvestGrams > 0 && harvestGrams <= summary.dryingCapacityGrams && harvestGrams <= summary.storageCapacityGrams);
  const iso = (ms) => new Date(ms).toISOString();
  const profiles = [
    { profile: "occasionnel", loginEveryHours: 72, salePolicy: "immédiate" },
    { profile: "régulier", loginEveryHours: 24, salePolicy: "prochaine visite" },
    { profile: "optimisateur", loginEveryHours: 6, salePolicy: "maturité" },
  ];
  function simulate(profile, grams = harvestGrams, grade = assumedGrade) {
    const units = Math.round(grams * 10);
    const quotes = market.quoteKqMarketRoutes({ juryScore: grade, harvestGrams: grams, equipmentCodes: ["TENT-080-STARTER"] });
    const raw = quotes.find((item) => item.route === "raw" && item.available)
      ?? quotes.find((item) => item.route === "biomass" && item.available);
    assert.ok(raw?.available, "Le scénario doit rester un débouché admissible.");
    let cash = initialCash, minCash = cash, gross = 0, vat = 0, hours = 0;
    let firstAffordableHours = cash >= fixedGoal ? 0 : null;
    let stationAffordableHours = cash >= firstGoal ? 0 : null;
    const ledger = [];
    // Only one crop and one lot at a time: they cannot duplicate inventory on reload.
    const nextLogin = (t) => Math.ceil(t / profile.loginEveryHours) * profile.loginEveryHours;
    const onlineState = online.createKqOnlinePreview(origin);
    Object.assign(onlineState.site, { active: false, createdAt: null });
    let reputation = 0, shopPartners = 0, shopRecruitment = 0, shopChurn = 0;
    for (let cycle = 1; cycle <= 12; cycle++) {
      if (cash < budget.reserveCents) break;
      const startHour = hours;
      const cashBeforeCents = cash;
      cash -= budget.reserveCents;
      minCash = Math.min(minCash, cash);
      const harvestHour = nextLogin(hours + assumedHarvestHours);
      const rawLot = storage.createKqStorageLot({
        flowerId: `audit-${cycle}`, harvestedAt: iso(origin + harvestHour * hour),
        baseline: { varietyCode: "TEST", juryScore: grade, aroma: 90, care: care.createKqCareState() },
      });
      const shelfReadyHour = (Date.parse(rawLot.readyAt) - origin) / hour;
      hours = profile.salePolicy === "maturité" ? nextLogin(shelfReadyHour) : profile.salePolicy === "prochaine visite" ? nextLogin(harvestHour + 1) : harvestHour;
      const now = origin + hours * hour;
      const stock = { id: rawLot.flowerId, flowerId: rawLot.flowerId, name: "Lot fictif", route: raw.route, batchRoute: raw.route,
        juryScore: grade, initialUnits: units, remainingUnits: units, equivalentUnits: units, originalUnits: units,
        baseUnitCents: raw.productBaseUnitCents ?? Math.round(raw.payoutCents / units),
        repExact: 0, repRounded: 0, professionalUnits: 0, counted: false, storage: storage.projectKqStorageLot(rawLot, now) };
      const state = { revision: cycle, cashCents: cash, reputation, clients: 0, computerOwned: false, internetRenew: false,
        online: onlineState, shopPartners, shopRecruitment, shopChurn, stocks: [stock], receipts: [],
        campaign: { id: stock.id, revision: cycle, reputation, clientsStart: 0, event: "normal", internetPaid: false,
          shopPartnersStart: shopPartners, shopRecruitmentStart: shopRecruitment, shopChurnStart: shopChurn,
          directUsed: 0, shopUsed: 0, goodUnits: 0, disappointmentUnits: 0 },
        marketVolumes: {}, ownVolumes: {}, routeSales: {} };
      const deliveries = [];
      for (const channel of profile.salePolicy !== "immédiate" ? ["cbd-shop", "wholesale"] : ["wholesale"]) {
        if (!stock.remainingUnits) break;
        const offer = commerce.quoteKqCommerce(state, stock, channel, "advised", undefined, now);
        if (!offer.units || offer.reason) continue;
        const saleVat = business.getKqSaleVatCents(offer.payoutCents, gross);
        cash += offer.payoutCents - saleVat;
        vat += saleVat;
        gross += offer.payoutCents;
        stock.remainingUnits -= offer.units;
        Object.assign(stock, { payoutExact: offer.payoutExactAfter, payoutRounded: offer.payoutRoundedAfter,
          repExact: offer.repExactAfter, repRounded: offer.repRoundedAfter });
        reputation = Math.max(0, reputation + offer.reputationDelta);
        shopPartners = offer.shopPartnersAfter;
        shopRecruitment = offer.shopRecruitmentAfter;
        shopChurn = offer.shopChurnAfter;
        deliveries.push({ channel, units: offer.units, payoutCents: offer.payoutCents, vatCents: saleVat });
      }
      assert.equal(stock.remainingUnits, 0, "Scénario borné sans report : tout le lot doit pouvoir être vendu.");
      assert.equal(deliveries.reduce((sum, item) => sum + item.units, 0), units);
      const target = economy.getKqEquipmentInvestmentProgress({ investmentCents: fixedGoal, cashCents: cash });
      if (cash >= firstGoal) stationAffordableHours ??= hours;
      if (target.affordable) firstAffordableHours ??= hours;
      ledger.push({ cycle, startHour, cashBeforeCents, harvestHour, soldHour: hours, cashCents: cash, missingToGoalCents: target.remainingCents, deliveries });
    }
    const completed = ledger.length;
    const completedHorizon = completed === 12 ? ledger.at(-1).soldHour : Infinity;
    assert.equal(cash, initialCash - completed * budget.reserveCents + gross - vat, "Conservation exacte des centimes.");
    const horizonHour = 56 * 24;
    assert.ok(completedHorizon >= horizonHour, "Le plafond de cycles ne doit pas tronquer l’horizon commun.");
    const soldByHorizon = ledger.filter((entry) => entry.soldHour <= horizonHour);
    const underway = ledger.find((entry) => entry.startHour <= horizonHour && entry.soldHour > horizonHour);
    const cashAtHorizonCents = underway ? underway.cashBeforeCents - budget.reserveCents : soldByHorizon.at(-1)?.cashCents ?? initialCash;
    return { ...profile, grams, grade, route: raw.route, horizonHour, salesAtHorizon: soldByHorizon.length, cashAtHorizonCents, stationAffordableHours, firstAffordableHours, completed, minCashCents: minCash,
      finalCashCents: cash, grossCents: gross, vatCents: vat, shopPartners, reputation,
      canFundAnotherCycle: cash >= budget.reserveCents, ledger };
  }
  const scenarios = profiles.map((profile) => simulate(profile));
  const matchedCadence = simulate({ ...profiles[2], profile: "contrôle à 6 h", salePolicy: "immédiate" });
  const stressed = profiles.map((profile) => simulate(profile, Math.min(20, harvestGrams), assumedGrade));
  assert.ok(scenarios[2].cashAtHorizonCents > matchedCadence.cashAtHorizonCents, "À 6 h fixes, le curing doit compenser la vente de moins à l’horizon.");
  assert.ok(stressed.every((record) => !record.canFundAnotherCycle), "Le modèle doit détecter la trajectoire dégradée.");
  assert.deepEqual(scenarios, profiles.map((profile) => simulate(profile)), "Même état initial, même grand livre.");
  console.log(JSON.stringify({ kind: "Projection, pas une télémétrie", initial: {
    walletCents: start, starterPlanCents: quote.totalCostCents, afterSetupCents: initialCash, cycleReserve: budget,
    dryingCapacityGrams: summary.dryingCapacityGrams, storageCapacityGrams: summary.storageCapacityGrams,
    estimatedHarvestGrams: harvestGrams, stageAssumptionHours: assumedHarvestHours,
    stationCatalogPriceCents: station.priceCents, stationWithReserveCents: firstGoal, hygieneCatalogPriceCents: hygiene.priceCents, goalCashIncludingNextCycleCents: fixedGoal,
    curingHours: storage.KQ_CURING_DURATION_MS / hour,
  }, assumptions: [
    "Un seul lot indépendant par cycle, 12 cycles au maximum; pas de traitement réel ni base de données.",
    "168 h du lancement au lot séché, note fixe 8,8, visites 72/24/6 h, marché normal et quantité estimée du véritable plan. Les temps de phases, rendements, notes et probabilités ne sont pas simulés.",
    "Vente de fleurs brutes : grossiste par simplicité, boutique dès la prochaine visite si admissible, ou boutique volontairement après maturité et solde chez le grossiste. La capacité boutique est calculée par le devis, et les créneaux au grossiste sont supposés disponibles entre ces lots.",
    "Le coût énergie + intrants + analyse est réservé dès le lancement et payé dans ce modèle prudent; la TVA est calculée sur le cumul. Pas de prêt, frais optionnels, énergie du stockage, ni comportement après achat.",
    "Seuil de liquidité : prix catalogue centrale + sas + réserve d'un prochain cycle; ni devis d'installation ni mesure de rentabilité des équipements.",
    "Test défavorable : même scénario et note, lot ramené à 20 g au plus, avec débouché biomasse si nécessaire. Une réserve insuffisante arrête le modèle; elle ne prouve pas qu'aucune autre activité du jeu ne peut aider.",
  ], scenarios, matchedCadence, stressed }, null, 2));
} finally { await vite.close(); }
