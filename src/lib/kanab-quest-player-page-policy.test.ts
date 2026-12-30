import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isKqLocalPlayerPreviewEnabled,
  isKqPlayerApiEnabled,
  isKqPublicPlayerApiEnabled,
} from "./kanab-quest-player-access";
import { KQ_LAUNCH_APPROVAL_ENV_KEYS } from "./kanab-quest-launch-approvals";

const VALID_DOSSIER_JSON = JSON.stringify({
  seasonCode: "KQ-2026-S1",
  startsAt: "2026-10-01T10:00:00+02:00",
  endsAt: "2026-11-01T18:00:00+01:00",
  timezone: "Europe/Paris",
  territory: "France métropolitaine",
  minimumAge: 18,
  eligibility: "Résidence principale en France métropolitaine.",
  prizes: [
    { tierCode: "champion", label: "Champion", quantity: 1, stock: 1, unitValueCents: 10_000, fulfillment: "Envoi suivi" },
    { tierCode: "podium", label: "Podium", quantity: 3, stock: 3, unitValueCents: 5_000, fulfillment: "Envoi suivi" },
    { tierCode: "finalist", label: "Finaliste", quantity: 10, stock: 10, unitValueCents: 1_000, fulfillment: "Envoi suivi" },
    { tierCode: "participant", label: "Participant", quantity: 100, stock: 100, unitValueCents: 0, fulfillment: "Attribution numérique" },
  ],
  oddsVersion: "botte-70-24-6__heritage-equal-v1",
  publicRulesUrl: "https://leschanvriersbretons.com/reglement-jeu-promo",
  contactEmail: "jeu@leschanvriersbretons.com",
});

const playerShell = readFileSync(
  join(process.cwd(), "src/components/placard/PlacardPlayerShell.tsx"),
  "utf8",
);
const playerShellAst = ts.createSourceFile("PlacardPlayerShell.tsx", playerShell, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
function playerShellJsxProp(component: string, prop: string): string | undefined {
  // JSX callbacks may contain >; parse the element rather than treating it as HTML.
  function find(node: ts.Node): ts.Expression | undefined {
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && node.tagName.getText(playerShellAst) === component) {
      const attribute = node.attributes.properties.find((item): item is ts.JsxAttribute => ts.isJsxAttribute(item) && item.name.getText(playerShellAst) === prop);
      if (attribute?.initializer && ts.isStringLiteral(attribute.initializer)) return attribute.initializer;
      if (attribute?.initializer && ts.isJsxExpression(attribute.initializer)) return attribute.initializer.expression;
    }
    return ts.forEachChild(node, find);
  }
  const expression = find(playerShellAst);
  if (expression && ts.isStringLiteral(expression)) return JSON.stringify(expression.text);
  return expression ? ts.createPrinter().printNode(ts.EmitHint.Expression, expression, playerShellAst) : undefined;
}
function findAstNode<T extends ts.Node>(root: ts.Node, predicate: (node: ts.Node) => node is T): T {
  function visit(node: ts.Node): T | undefined {
    return predicate(node) ? node : ts.forEachChild(node, visit);
  }
  const found = visit(root);
  if (!found) throw new Error("Expected player-policy syntax node was not found");
  return found;
}
const placardLobby = readFileSync(
  join(process.cwd(), "src/components/placard/KqPlacardLobby.tsx"),
  "utf8",
);
const placardHud = readFileSync(
  join(process.cwd(), "src/components/placard/KqPlacardHud.tsx"),
  "utf8",
);
const hubActions = readFileSync(join(process.cwd(), "src/lib/kanab-quest-hub.ts"), "utf8");
const boosterShop = readFileSync(
  join(process.cwd(), "src/components/placard/KqSupportBoosterShop.tsx"),
  "utf8",
);
const equipmentCatalog = readFileSync(
  join(process.cwd(), "src/components/placard/KqEquipmentCatalogModal.tsx"),
  "utf8",
);
const marketDesk = readFileSync(
  join(process.cwd(), "src/components/placard/KqMarketDesk.tsx"),
  "utf8",
);
const gameClient = readFileSync(
  join(process.cwd(), "src/components/placard/KanabQuestDicePrototype.tsx"),
  "utf8",
).replace(/\r\n/g, "\n");
const gameClientAst = ts.createSourceFile("KanabQuestDicePrototype.tsx", gameClient, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const verdictDialog = readFileSync(join(process.cwd(), "src/components/placard/KqBattleVerdictDialog.tsx"), "utf8");
const gameBackend = readFileSync(
  join(process.cwd(), "src/lib/supabase/kanab-quest-backend.ts"),
  "utf8",
);
const arenaClient = readFileSync(
  join(process.cwd(), "src/components/contest/ContestHubClient.tsx"),
  "utf8",
);

describe("Kanab Quest player page access", () => {
  const originalFlag = process.env.KQ_PLAYER_API_LIVE;
  const originalPreviewFlag = process.env.KQ_LOCAL_PLAYER_PREVIEW;
  const originalDossier = process.env.KQ_LAUNCH_DOSSIER_JSON;
  const originalApprovalFlags = Object.fromEntries(
    KQ_LAUNCH_APPROVAL_ENV_KEYS.map((key) => [key, process.env[key]]),
  );

  afterEach(() => {
    if (originalFlag === undefined) delete process.env.KQ_PLAYER_API_LIVE;
    else process.env.KQ_PLAYER_API_LIVE = originalFlag;
    if (originalPreviewFlag === undefined) delete process.env.KQ_LOCAL_PLAYER_PREVIEW;
    else process.env.KQ_LOCAL_PLAYER_PREVIEW = originalPreviewFlag;
    vi.unstubAllEnvs();
    if (originalDossier === undefined) delete process.env.KQ_LAUNCH_DOSSIER_JSON;
    else process.env.KQ_LAUNCH_DOSSIER_JSON = originalDossier;
    KQ_LAUNCH_APPROVAL_ENV_KEYS.forEach((key) => {
      const original = originalApprovalFlags[key];
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    });
  });

  it("stays closed until player access and every launch decision are explicitly enabled", () => {
    delete process.env.KQ_LOCAL_PLAYER_PREVIEW;
    delete process.env.KQ_PLAYER_API_LIVE;
    expect(isKqPlayerApiEnabled()).toBe(false);
    process.env.KQ_PLAYER_API_LIVE = "false";
    expect(isKqPlayerApiEnabled()).toBe(false);
    process.env.KQ_PLAYER_API_LIVE = " TRUE ";
    KQ_LAUNCH_APPROVAL_ENV_KEYS.forEach((key) => { process.env[key] = "true"; });
    delete process.env.KQ_LAUNCH_DOSSIER_JSON;
    expect(isKqPlayerApiEnabled()).toBe(false);
    process.env.KQ_LAUNCH_DOSSIER_JSON = VALID_DOSSIER_JSON;
    process.env.KQ_PUBLIC_RULES_APPROVED = "false";
    expect(isKqPlayerApiEnabled()).toBe(false);
    process.env.KQ_PUBLIC_RULES_APPROVED = " TRUE ";
    expect(isKqPlayerApiEnabled()).toBe(true);
    process.env.KQ_COLLECTION_ODDS_APPROVED = "false";
    expect(isKqPlayerApiEnabled()).toBe(false);
  });

  it("opens an explicit local preview only in development without faking public readiness", () => {
    process.env.KQ_LOCAL_PLAYER_PREVIEW = "true";
    process.env.KQ_PLAYER_API_LIVE = "false";
    vi.stubEnv("NODE_ENV", "development");
    expect(isKqLocalPlayerPreviewEnabled()).toBe(true);
    expect(isKqPublicPlayerApiEnabled()).toBe(false);
    expect(isKqPlayerApiEnabled()).toBe(true);

    vi.stubEnv("NODE_ENV", "production");
    expect(isKqLocalPlayerPreviewEnabled()).toBe(false);
    expect(isKqPlayerApiEnabled()).toBe(false);
  });

  it("mounts the customer-scoped game without duplicate overview requests", () => {
    expect(playerShell).not.toContain("fetch(");
    expect(playerShell).not.toContain("/api/admin/placard");
    expect(playerShellJsxProp("KanabQuestDicePrototype", "apiScope")).toBe('"player"');
    expect(gameClient).toContain('"/api/arena/placard/bootstrap"');
    expect(gameClient).toContain('"/api/arena/placard/session"');
    expect(playerShell).toContain("<KqPlacardLobby");
    expect(playerShell).toContain("<VillageWorld");
    expect(placardLobby).not.toContain("<KqPlacardMap");
  });

  it("opens the recommended investment directly without forcing it into the cart", () => {
    expect(placardHud).toContain("onOpenShop(nextGoal.equipment.code)");
    expect(playerShell).toContain("initialEquipmentCode={requestedEquipmentCode}");
    expect(playerShellJsxProp("KqWarehouseEntry", "initialEquipmentCode")).toBe("requestedEquipmentCode");
    expect(playerShellJsxProp("KqWarehouseEntry", "initialShopOpen")).toBe("autoOpenEquipmentCatalog");
    expect(playerShellJsxProp("KqSupportBoosterShop", "initialSection")).toBe("shopSection");
    expect(playerShellJsxProp("KqSupportBoosterShop", "key")).toBeUndefined();
    expect(boosterShop).not.toContain("KqEquipmentCatalogModal");
    expect(equipmentCatalog).toContain("useState<string | null>(recommendedEquipmentCode)");
    expect(equipmentCatalog).toContain("data-recommended={equipment.code === recommendedEquipmentCode || undefined}");
    expect(equipmentCatalog).toContain("Objectif conseillé");
    // The catalogue browser audit verifies that recommended items do not prefill a cart.
    expect(equipmentCatalog).toContain("Acheté ne veut pas dire installé");
    expect(equipmentCatalog).toContain("getKqEquipmentImpactLabels(equipment)");
    expect(equipmentCatalog).toContain("KQ_EQUIPMENT_UNLOCK_LABELS[strongestUnlock]");
    expect(equipmentCatalog).toContain('aria-label="Impact du panier après installation"');
    expect(equipmentCatalog).toContain('aria-label="Bénéfices projetés après installation"');
    expect(equipmentCatalog).toContain("newlyUnlockedLabels");
    expect(equipmentCatalog).toContain("Ce que cet investissement change");
    expect(equipmentCatalog).toContain("getKqNewlyUnlockedMarketRoutes");
    expect(equipmentCatalog).toContain("Filières réellement ouvertes");
    expect(equipmentCatalog).toContain("route.minimumJuryScore.toFixed(1)");
    expect(equipmentCatalog).toContain('aria-label="Projection personnalisée dans ton atelier"');
    expect(equipmentCatalog).toContain("selectedInstalledEquipment.name");
    expect(equipmentCatalog).toContain("Filières complétées");
    expect(equipmentCatalog).toContain("getLoadoutProjectionMetrics(currentLoadout, selectedProjection, productionUnits)");
    expect(equipmentCatalog).toContain('aria-label="Amortissement indicatif de la machine"');
    expect(equipmentCatalog).toContain("getKqEquipmentPaybackScenarios");
    expect(equipmentCatalog).toContain("Surplus par lot");
    expect(equipmentCatalog).toContain("Capital restant");
    expect(equipmentCatalog).toContain("Encore à ajouter");
    expect(equipmentCatalog).toContain("Chaîne à compléter");
    expect(equipmentCatalog).toContain("personalizedPaybackHarvests");
    expect(equipmentCatalog).toContain("getKqEquipmentInvestmentProgress");
    expect(equipmentCatalog).toContain("Objectif d’épargne");
    expect(equipmentCatalog).toContain("Préparer la chaîne");
    expect(equipmentCatalog).toContain("addEquipmentChainToCart");
    expect(equipmentCatalog).toContain('aria-label="Objectif de filière du panier"');
    expect(equipmentCatalog).toContain("plannedRouteScenario.minimumJuryScore");
    expect(equipmentCatalog).toContain("plannedRouteScenario.comparisonDeltaCents");
    expect(equipmentCatalog).toContain("Compléter le panier");
    expect(equipmentCatalog).toContain("Chaîne complète dans le panier et l’atelier");
    expect(equipmentCatalog).toContain("À installer pour activer ces avantages");
    expect(equipmentCatalog).toContain("Bonus actifs dans l’atelier");
    expect(equipmentCatalog).toContain("snapshot?.equippedCodes.includes(code)");
    expect(equipmentCatalog).toContain("onOpenWorkshop ? onOpenWorkshop(code) : void equip(code)");
    expect(equipmentCatalog).toContain("Prérequis manquant");
    expect(equipmentCatalog).toContain("Modèle alternatif");
    expect(equipmentCatalog).toContain('role="dialog" aria-modal="true" aria-labelledby="equipment-purchase-title"');
    expect(marketDesk).toContain("onOpenShop(saleReceipt.nextEquipmentGoal?.code)");
    expect(marketDesk).toContain("getKqMarketEquipmentGoal");
    expect(marketDesk).toContain("Objectif prochaine récolte");
    expect(marketDesk).toContain("onOpenShop(equipmentGoal.code)");
    expect(marketDesk).toContain("buildKqEquipmentGoalReceipt");
    expect(marketDesk).toContain('aria-label="Progression après cette vente"');
    expect(marketDesk).toContain("Objectif débloqué par cette vente");
    expect(marketDesk).toContain("pendingSalePreview.reputationProgress.tier.name");
    expect(marketDesk).toContain("getKqEquipmentSaleFundingProjection");
    expect(marketDesk).toContain("Filière débloquée par cette vente");
    expect(marketDesk).toContain("vente${pendingSalePreview.routeFunding.projection.comparableSalesRemaining");
    expect(marketDesk).toContain("Progression de la filière épinglée");
    expect(marketDesk).toContain("receiptRouteFunding.equipmentCode");
    expect(marketDesk).toContain("Nouvelle filière maîtrisée");
    expect(marketDesk).toContain("Première vente homologuée sur cette voie");
    expect(marketDesk).toContain("Prochain palier");
    expect(marketDesk).toContain("adoptNextRouteGoal");
    expect(marketDesk).toContain("payload.routeMastery?.matchedPlan");
    expect(marketDesk).toContain("getKqPinnedRouteLotStatus");
    expect(marketDesk).toContain("prioritizeKqPinnedMarketRoute");
    expect(marketDesk).toContain("displayedOptions.map");
    expect(marketDesk).toContain("getPinnedRouteStatusLabel");
    expect(marketDesk).toContain("Filière épinglée");
    expect(marketDesk).toContain("Ce lot est prêt");
    expect(marketDesk).toContain("Chaîne à compléter");
    expect(marketDesk).toContain("data-pinned={pinnedRoute || undefined}");
    expect(marketDesk).toContain("data-mastered={routeMastery ? true : undefined}");
    expect(marketDesk).toContain("Record personnel");
    expect(marketDesk).toContain("Nouveau rang de filière");
    expect(marketDesk).toContain("receiptRouteExpertise.salesToNext");
    expect(marketDesk).toContain("getKqRouteExpertiseBonusReputation");
    expect(marketDesk).toContain("Prime de palier sur cette vente");
    expect(marketDesk).toContain("pendingSalePreview?.reputationGain");
    expect(marketDesk).toContain("data-mission={missionRoute || undefined}");
    expect(marketDesk).toContain("Mission d’atelier");
    expect(marketDesk).toContain("onOpenShop(pinnedEquipmentCode)");
    expect(marketDesk).toContain("createClientRequestKey()");
    expect(marketDesk).toContain("saleRequestKeyRef.current");
    expect(marketDesk).toContain('className={styles.modalError} role="alert"');
    expect(marketDesk).not.toContain("crypto.randomUUID()");
    expect(equipmentCatalog).toContain("createClientRequestKey()");
    expect(boosterShop).toContain("createClientRequestKey()");
    expect(playerShellJsxProp("KqMarketDesk", "onOpenShop")).toBe("openEquipmentCatalog");
    expect(playerShellJsxProp("KqSupportBoosterShop", "onExit")).toBe("returnToParent");
    const returnToParent = findAstNode(playerShellAst, (node): node is ts.VariableDeclaration =>
      ts.isVariableDeclaration(node) && node.name.getText(playerShellAst) === "returnToParent");
    expect(returnToParent.getText(playerShellAst)).toContain("openView(returnView,");
    expect(returnToParent.getText(playerShellAst)).toContain('returnView === "market" ? { marketSection: shopReturnMarketSection');
    const returnView = findAstNode(playerShellAst, (node): node is ts.VariableDeclaration =>
      ts.isVariableDeclaration(node) && node.name.getText(playerShellAst) === "returnView");
    expect(returnView.getText(playerShellAst)).toContain('view === "shop" ? shopReturnView');
    expect(placardHud).toContain("Progression principale terminée");
    expect(placardHud).toContain("Filière épinglée · objectif sauvegardé");
    expect(placardHud).toContain("getKqEquipmentPaybackScenarios");
    expect(placardHud).toContain("routeGoalScenario.minimumJuryScore");
    expect(placardHud).toContain("Poursuivre la filière");
    expect(placardHud).toContain('aria-label="Filières maîtrisées"');
    expect(placardHud).toContain("Palmarès permanent");
    expect(placardHud).toContain("mastery.expertise.tier.name");
    expect(placardHud).toContain('aria-label="Mission d’atelier"');
    expect(placardHud).toContain("expertiseMission.bonusReputation");
    expect(placardHud).toContain("getKqRoutePlanEquipmentGoal");
    expect(placardHud).toContain("Épingler et équiper");
    expect(placardHud).toContain("pinExpertiseMission");
    expect(equipmentCatalog).toContain("Projet d’atelier sauvegardé");
    expect(equipmentCatalog).toContain('action: "route-plan"');
  });

  it("exposes the complete production loop from the Placard HUD", () => {
    expect(placardHud).toContain('aria-label="Cycle de production"');
    expect(placardHud).toContain("Étape 1 · Culture");
    expect(placardHud).toContain("Étape 2 · Stockage");
    expect(placardHud).toContain("Étape 3 · Jury");
    expect(placardHud).toContain("Étape 4 · Vente");
    expect(placardHud).toContain("snapshot.curingFlowerCount");
    expect(placardHud).toContain("snapshot?.availableFlowerCount");
    expect(placardHud).toContain("snapshot?.readyLotCount");
    expect(placardHud).toContain("onClick={onOpenStorage}");
    expect(placardHud).toContain("onClick={onOpenArena}");
    expect(placardHud).toContain("onClick={onOpenMarket}");
  });

  it("starts every culture on living soil without a substrate choice", () => {
    expect(gameClient).toContain("Sol vivant inclus");
    expect(gameClient).not.toContain("selectedSubstrate");
    expect(gameBackend).not.toContain("ownsAnyCultureSystem");
    expect(marketDesk).toContain("Origine du lot");
    expect(marketDesk).toContain("sans bonus caché");
    expect(gameClient).toContain("flower.traits.map");
    expect(gameClient).toContain("getKqCultureSystemSituationStatus(state)");
    expect(gameClient).toContain("cultureSystemStatus.label");
    expect(gameClient).toContain('aria-label="Projection de la récolte"');
    expect(gameClient).toContain("Projection non garantie");
    expect(gameClient).toContain("getKqRunProjection(state)");
    expect(gameClient).toContain("getKqPinnedRouteFlowerPreview");
    expect(gameClient).toContain("Cap commercial épinglé");
    expect(gameClient).toContain("estimation pré-jury");
    expect(gameClient).toContain("seul le verdict officiel donnera la note commerciale");
    expect(gameClient).toContain('const unsubscribe = api.subscribe(["kq:equipment-updated"], refreshRoutePlan)');
    expect(gameClient).toContain('return () => { active = false; controller?.abort(); unsubscribe(); }');
    expect(gameClient).toContain("getKqPinnedRouteVerdictStatus");
    expect(gameClient).toContain('aria-label="Résultat commercial du jury"');
    const verdict = findAstNode(gameClientAst, (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === "VerdictMarketTarget");
    // The commercial score comes from the verdict rounds, not a crop projection.
    expect(verdict.getText(gameClientAst)).toContain('getKqJuryScoreFromRounds(rounds, "player")');
    expect(verdict.getText(gameClientAst)).toContain("juryScore.toLocaleString");
    expect(verdict.getText(gameClientAst)).toContain("}/10");
    const officialVerdict = findAstNode(gameClientAst, (node): node is ts.JsxOpeningElement =>
      ts.isJsxOpeningElement(node) && node.tagName.getText(gameClientAst) === "KqBattleVerdictDialog"
      && node.attributes.properties.some(attribute => ts.isJsxAttribute(attribute)
        && attribute.name.getText(gameClientAst) === "kind"
        && !!attribute.initializer && ts.isStringLiteral(attribute.initializer) && attribute.initializer.text === "official"));
    const target = findAstNode(officialVerdict, (node): node is ts.JsxSelfClosingElement =>
      ts.isJsxSelfClosingElement(node) && node.tagName.getText(gameClientAst) === "VerdictMarketTarget");
    const rounds = findAstNode(target, (node): node is ts.JsxAttribute =>
      ts.isJsxAttribute(node) && node.name.getText(gameClientAst) === "rounds");
    expect(rounds.initializer?.getText(gameClientAst)).toBe("{officialBattleResult.rounds}");
    expect(gameClient).toContain("onOpenMarket(officialVerdictFlowerId)");
    expect(verdictDialog).toContain("data-verdict-open-lot onClick={onOpenLot}");
    expect(playerShell).toContain('onOpenMarket={() => openView("market")}');
    expect(gameClient).toContain('aria-label="Gains de l’étape"');
    expect(gameClient).toContain("Lot projeté");
    expect(gameClient).toContain('aria-label="Bulletin de la récolte"');
    expect(gameClient).toContain("Détail de la qualité de culture");
    expect(gameClient).toContain("Des points de culture, distincts de la future note du jury sur 10.");
    expect(gameClient).not.toContain("Math.max(0, state.quality)");
  });

  it("forces real server mode and hides prototype controls from players", () => {
    expect(gameClient).toContain('const isPlayerMode = !tutorial && apiScope === "player"');
    expect(playerShell).not.toContain("tutorial=");
    expect(gameClient).toContain("const showAdminOperations = !tutorial && requestedAdminOperations");
    expect(gameClient).toContain("useState(isPlayerMode)");
    const setRemoteMode = findAstNode(gameClientAst, (node): node is ts.VariableDeclaration =>
      ts.isVariableDeclaration(node) && node.name.getText(gameClientAst) === "setRemoteMode");
    expect(setRemoteMode.getText(gameClientAst)).toMatch(/if \(isPlayerMode \|\| tutorial(?: \|\|[^)]*)?\) return;/);
    expect(gameClient).toContain("!isPlayerMode ? <button");
    expect(gameClient).toContain("!isPlayerMode && (showAdminOperations || showPackLab) ? <details");
  });

  it("routes an official harvest to storage before the jury without consuming its stock", () => {
    const completed = findAstNode(gameClientAst, (node): node is ts.IfStatement =>
      ts.isIfStatement(node) && node.expression.getText(gameClientAst) === 'state.phase === "complete"'
        && ts.isBlock(node.thenStatement) && node.thenStatement.statements.some(statement => ts.isIfStatement(statement)
          && statement.expression.getText(gameClientAst) === "isPlayerMode"));
    const playerHarvest = findAstNode(completed.thenStatement, (node): node is ts.IfStatement =>
      ts.isIfStatement(node) && node.expression.getText(gameClientAst) === "isPlayerMode");
    expect(playerHarvest.getText(gameClientAst)).toContain("Le jury individuel note ton lot pour la vente. Seuls l’entraînement et le classé consomment ta Fleur d’Arène et comptent pour les missions de duels.");
    expect(playerHarvest.getText(gameClientAst)).toContain("{harvestMoment}");
    expect(completed.getText(gameClientAst)).toContain("onContinue={isPlayerMode ? state.campaign ? showCampaignLots : () => transferPending ? onOpenDrying?.(savedHarvest?.id ?? harvestFlowerId) : openStorage(harvestFlowerId) : undefined}");
    const openStorage = findAstNode(gameClientAst, (node): node is ts.VariableDeclaration =>
      ts.isVariableDeclaration(node) && node.name.getText(gameClientAst) === "openStorage");
    expect(openStorage.getText(gameClientAst)).toContain("onOpenStorage(flowerId)");
    expect(openStorage.getText(gameClientAst)).toContain("/arene/placard?view=workshop&section=storage");
    const harvestMoment = readFileSync(join(process.cwd(), "src/components/placard/KqHarvestMoment.tsx"), "utf8");
    expect(harvestMoment).toContain('alive && onContinue &&');
    expect(harvestMoment).toContain('onClick={onContinue}');
    expect(harvestMoment).toContain("postHarvest.action");
    expect(playerShellJsxProp("KanabQuestDicePrototype", "onOpenStorage")).toBe('flowerId => openView("workshop", { warehouseSection: "storage", flowerId, zoneId, runId, from: "game", fromFlowerId: flowerId })');
  });

  it("never asks the player to choose a human or training opponent", () => {
    expect(hubActions).toContain("sans duel ni perte de stock");
    expect(hubActions).not.toContain("adversaire tiré au hasard");
    expect(gameClient).toContain("Entraînement immédiat");
    expect(gameClient).toContain("Verdict immédiat contre un adversaire automatique tiré au hasard.");
    expect(gameClient).not.toContain("choisir un rival");
    expect(gameClient).not.toContain("Affronter ce bot");
    expect(gameClient).not.toContain("selectedRemoteRivalId");
  });

  it("presents Heritage producer cards after the inline inventory", () => {
    const inventory = gameClient.indexOf('<KqInventoryCarousel inventory=');
    const heritageCarousel = gameClient.indexOf('<KqHeritageCarousel cards=');
    expect(inventory).toBeGreaterThan(-1);
    expect(heritageCarousel).toBeGreaterThan(inventory);
  });

  it("cannot locally reset an active official culture", () => {
    expect(gameClient).toContain('if (isPlayerMode && remoteRunId && state.phase !== "complete")');
    expect(gameClient).toContain("Ta culture officielle est toujours active");
    const reset = findAstNode(gameClientAst, (node): node is ts.VariableDeclaration =>
      ts.isVariableDeclaration(node) && node.name.getText(gameClientAst) === "reset");
    const guard = findAstNode(reset, (node): node is ts.IfStatement =>
      ts.isIfStatement(node) && node.expression.getText(gameClientAst) === 'isPlayerMode && remoteRunId && state.phase !== "complete"');
    expect(guard.thenStatement.getText(gameClientAst)).toContain("return;");
    expect(reset.getText(gameClientAst).indexOf(guard.getText(gameClientAst)))
      .toBeLessThan(reset.getText(gameClientAst).indexOf("setSetupOpen(true)"));
  });

  it("never restores or persists official game state through localStorage", () => {
    expect(gameClient).toContain("if (!isPlayerMode && snapshot.game)");
    expect(gameClient).toContain("if (hydrated && !isPlayerMode)");
    expect(gameClient).toContain("if (!hydrated || isPlayerMode) return");
    const applySession = findAstNode(gameClientAst, (node): node is ts.VariableDeclaration =>
      ts.isVariableDeclaration(node) && node.name.getText(gameClientAst) === "applyOfficialSessionPayload");
    const withoutRun = findAstNode(applySession, (node): node is ts.IfStatement =>
      ts.isIfStatement(node) && node.expression.getText(gameClientAst) === "!activeRun");
    const playerReset = findAstNode(withoutRun.thenStatement, (node): node is ts.IfStatement =>
      ts.isIfStatement(node) && node.expression.getText(gameClientAst) === "isPlayerMode");
    const setState = findAstNode(playerReset.thenStatement, (node): node is ts.CallExpression =>
      ts.isCallExpression(node) && node.expression.getText(gameClientAst) === "setState");
    const freshGame = setState.arguments[0];
    if (!freshGame || !ts.isCallExpression(freshGame)) throw new Error("The empty official session must create a fresh game");
    expect(freshGame.expression.getText(gameClientAst)).toBe("startKqGame");
    expect(freshGame.arguments[0]?.getText(gameClientAst)).toBe("Date.now()");
    // Additional initialization options must not make this assertion depend on syntax.
    expect(withoutRun.elseStatement?.getText(gameClientAst)).toContain("setState(activeRun.state)");
  });

  it("shows player links only from the server-provided access state", () => {
    expect(arenaClient.match(/href="\/arene\/placard"/g)).toHaveLength(2);
    expect(arenaClient).toContain(
      'isPlacardPlayerEnabled={isPlacardPlayerEnabled}',
    );
    expect(arenaClient).toContain("isPlacardPlayerEnabled && isAuthenticated");
    expect(arenaClient).toContain("isPlacardPlayerEnabled ? (");
  });
});
