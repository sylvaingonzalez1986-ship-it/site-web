import type { SylvainLessonId, SylvainObservations } from "./kanab-quest-sylvain-guide";
import { readKqLoicCycle, sameKqLoicObject, type KqLoicCycle, type KqLoicEvidence } from "./kq-loic-cycle";

function isObservable(node: Element): boolean {
  for (let element: Element | null = node; element; element = element.parentElement) {
    if (element.matches('[hidden],[inert],[aria-hidden="true"],dialog:not([open])')) return false;
    if (element.matches("details:not([open])") && element !== node) {
      const summary = element.querySelector(":scope > summary");
      if (!summary?.contains(node)) return false;
    }
    const styles = element.ownerDocument.defaultView?.getComputedStyle(element);
    if (styles?.display === "none" || styles?.visibility === "hidden" || styles?.visibility === "collapse") return false;
  }
  return true;
}

// A loaded panel makes a tip relevant; it does not prove that the player used it.
// Prefer a disclosure, a read-only detail, or an official receipt over a purchase.
const discoveries: { id: SylvainLessonId; context: string; evidence?: string }[] = [
  { id: "livingBed", context: "button[data-bed-ecosystem-open]:enabled", evidence: "[data-loic-inhabitant]" },
  { id: "mulch", context: "[data-mulch-nutrients] > summary", evidence: "[data-mulch-nutrients][open]" },
  { id: "coverage", context: "[data-coverage-details]:not([data-coverage-details=zone])", evidence: "[data-coverage-details] details[open]" },
  { id: "cleaning", context: "[data-warehouse-clean-step]:enabled, [data-sylvain-cleaning-pending]", evidence: "[data-sylvain-seen~=cleaning]" },
  { id: "irrigation", context: "[data-irrigation-zone-settings] > summary, [data-bed-water-settings]:enabled, [data-water-manual]:enabled, [data-water-follow]:enabled",
    evidence: "[data-irrigation-zone-settings][open]" },
  { id: "inputs", context: "[data-care-hub-tool=stock]:enabled, [data-zone-intrants] > summary, [data-zone-restock] > summary",
    evidence: "[data-irrigation-tools] [data-care-shelf], [data-zone-intrants][open] [data-care-zone-product], [data-zone-restock][open] [data-supply-stock]" },
  { id: "nutrition", context: "[data-sylvain-target~=nutrition-open], [data-nutrient-select][data-known=true]", evidence: "[data-loic-nutrient-read]" },
  { id: "accounts", context: "[data-staff-accounting] [data-sylvain-target~=accounts-read]", evidence: "[data-loic-accounting-read=journal]" },
  { id: "care", context: "[data-bed-incident-clue], [data-plan-inspect-crop]:enabled[data-alert=true], [data-sylvain-run] [data-culture-care][data-critical=true], [data-sylvain-run] [data-care-alert][data-alert=true], [data-incident-signs] summary[data-sylvain-target~=care-signs], [data-incident-pending]",
    evidence: "[data-incident-signs][open] li, [data-incident-observation][data-incident-inspected=true], details[data-care-field-guide][open], [data-sylvain-run][data-sylvain-care-confirmed=true]" },
  { id: "plant", context: "[data-plant-open]:enabled, [data-plant-revision]", evidence: "[data-loic-plant-preview=true]" },
  { id: "zones", context: "[data-coverage-details=zone], [data-warehouse-zone-menu]", evidence: "[data-warehouse-zone-menu] [data-zone-section=equipment][aria-pressed=true]" },
  { id: "staff", context: "[data-staff-desk][data-guide-staff-ready=true]", evidence: "[data-sylvain-seen~=staff], [data-staff-weekly-planner]" },
  { id: "air", context: "[data-warehouse-air-panel]", evidence: "[data-air-coverage-toggle][aria-pressed=true], [data-air-machine-detail], [data-coverage-details=air]" },
  { id: "camera", context: "[data-sylvain-installed-cameras]:not([data-sylvain-installed-cameras='0'])", evidence: "[data-sylvain-seen~=camera] button[aria-pressed=true]" },
  { id: "alarm", context: "[data-sylvain-alarm=owned]", evidence: "[data-sylvain-seen~=alarm]" },
  { id: "subscription", context: "[data-sylvain-monitoring=suspended][data-sylvain-period-paid=true]", evidence: "[data-sylvain-seen~=subscription]" },
  { id: "harvest", context: "[data-guide-harvest-confirmed=true]" },
  { id: "transfer", context: "[data-drying-transfer-row][data-drying-balance=ready] [data-drying-transfer]:enabled, [data-drying-transfer-row][data-drying-balance=blocked] [data-drying-open-storage]:enabled, [data-drying-transfer-check], [data-drying-transfer-confirmed]" },
  { id: "drying", context: "[data-active-drying-lot], [data-drying-transfer-row]" },
  { id: "storage", context: "[data-conservation-lot] [data-lot-details]" },
  { id: "trim", context: "[data-guide-trim-ready=true] [data-guide-trim-state=required], [data-open-trim]:enabled", evidence: undefined },
  { id: "processing", context: "[data-warehouse-extracts][data-commerce-lot], [data-workshop-scene] [data-workshop-machine-state]", evidence: "dialog[data-workshop-machine-dialog][open]" },
  { id: "encyclopedia", context: "[data-cannabis-reference] [data-reference-entry], [data-school-destination=learn]:enabled", evidence: "[data-cannabis-article]" },
  { id: "arenaTable", context: "[data-arena-station=competition-table]:enabled", evidence: "[data-loic-arena-modes]" },
  { id: "quarter", context: "[data-village-season][data-village-phase]", evidence: "[data-village-prototype][data-village-building-open=true]" },
  { id: "arenaBoard", context: "[data-arena-station=competition-board]:enabled", evidence: "[data-loic-arena-board]" },
  { id: "generalPoints", context: "[data-kq-rank-trigger]:enabled, [data-loic-rank-details] > summary", evidence: "[data-loic-rank-details][open][data-loic-contributions=ready]" },
  { id: "commerce", context: "[data-commerce-lot]:not([data-warehouse-extracts])" },
  { id: "sale", context: "[data-commerce-lot]:not([data-warehouse-extracts]) [data-sales-channel], [data-guide-sale-confirmed=true]" },
  { id: "returnBed", context: "[data-commerce-sale-receipt] [data-commerce-return-bed]" },
  { id: "missions", context: "[data-sylvain-seen~=missions] [data-mission-track]", evidence: "[data-mission-overview][open], [data-mission-receipt][data-receipt-fresh=true]" },
  { id: "cards", context: "[data-sylvain-seen~=cards] button[data-card-code]:enabled", evidence: "dialog[data-tutorial-card-detail][open]" },
  { id: "bank", context: "[data-sylvain-seen~=bank] [data-bank-schedule-details]", evidence: "[data-sylvain-seen~=bank] [data-bank-schedule-details][open]" },
  { id: "networks", context: "[data-sylvain-seen~=networks] [data-social-view=sponsors]:enabled",
    evidence: "[data-sylvain-seen~=networks] [data-social-view=sponsors][aria-pressed=true], [data-sylvain-seen~=networks] [data-social-journal][open]" },
];

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function hasRunId(value: Record<string, unknown> | undefined): boolean {
  return typeof value?.runId === "string" && value.runId.trim().length > 0;
}

/** Recover account facts from successful official reads, without recording visits. */
export function getLoicHistoricalAchievements(payload: unknown): string[] {
  const data = asRecord(payload);
  if (!data || data.error) return [];
  const runs = Array.isArray(data.activeRuns) ? data.activeRuns : [];
  const hasRun = [data.activeRun, ...runs].some(value => {
    const run = asRecord(value);
    return hasRunId(run) && typeof asRecord(run?.state)?.phase === "string";
  });
  const flowers = Array.isArray(data.flowers) ? data.flowers : [];
  const hasHarvest = flowers.some(value => {
    const flower = asRecord(value);
    return hasRunId(flower) && typeof flower?.id === "string" && flower.id.trim().length > 0;
  });
  if (hasHarvest) return ["install", "prepare", "launch", "harvest"];
  return hasRun ? ["install", "prepare", "launch"] : [];
}

export function readSylvainObservations(root: ParentNode, currentCycle?: KqLoicCycle): SylvainObservations {
  const identity = (e?: Element, override?: string): KqLoicEvidence | undefined => readKqLoicCycle(e && {
    zoneId: e.getAttribute("data-loic-lot-zone") ?? e.getAttribute("data-culture-zone") ?? e.getAttribute("data-warehouse-unified-zone"),
    runId: e.getAttribute("data-loic-lot-run") ?? e.getAttribute("data-loic-active-run") ?? e.getAttribute("data-sylvain-run"),
    flowerId: override ?? e.getAttribute("data-guide-flower-id") ?? e.getAttribute("data-drying-transfer-row") ?? e.getAttribute("data-commerce-flower"),
    transferred: e.getAttribute("data-drying-transfer-confirmed") !== null || !!e.querySelector("[data-kq-storage-transfer-history]") || undefined,
    sold: e.getAttribute("data-guide-sale-confirmed") === "true" || undefined,
  });
  const lotSelector = "[data-active-drying-lot], [data-drying-transfer-row], [data-conservation-lot], [data-commerce-lot]:not([data-warehouse-extracts])";
  const cycleCandidates = (selector: string) => Array.from(root.querySelectorAll(selector)).filter(isObservable);
  const candidates = cycleCandidates(lotSelector);
  const matching = currentCycle ? candidates.find(e => { const candidate = identity(e); return candidate && sameKqLoicObject(currentCycle, candidate); }) : undefined;
  function find(selector: string): Element | undefined {
    const element = "nodeType" in root && root.nodeType === 1 ? root as Element : undefined;
    if (element?.matches(selector) && isObservable(element)) return element;
    return Array.from(root.querySelectorAll(selector)).find(isObservable);
  }
  const achieved: string[] = [];
  const relevant: string[] = [];
  const hints: Record<string, string> = {};
  const warehouse = find("[data-sylvain-warehouse-room=culture]");
  const culturePreparation = find("[data-sylvain-culture-setup] [data-culture-buddies]");
  const supplies = find("[data-launch-supplies]");
  const officialRun = find("[data-sylvain-run], [data-sylvain-active-run]");
  const controls = (name: string) => find(`[data-sylvain-target~="${name}"]:not(:disabled):not([aria-disabled=true])`);
  const installedZones = Math.max(...[warehouse, culturePreparation]
    .map(node => Number(node?.getAttribute("data-guide-saved-zone-count") ?? 0)));

  if (warehouse?.getAttribute("data-sylvain-warehouse-mode") === "pilotage") achieved.push("warehouse");
  if (officialRun || installedZones > 0) achieved.push("install");
  if (officialRun || find("[data-sylvain-preparation=ready]")) achieved.push("prepare");
  // The preparation register and the energy quote arrive independently. A closed
  // disclosure still exposes the true quote; an earlier register alone never does.
  const sowing = find("dialog[data-sowing-confirmation][open]");
  const registerReady = supplies && find("[data-launch-supplies] details[data-sylvain-supplies-ready=true]");
  const quoteReady = registerReady && (!sowing || (sowing.contains(registerReady)
    && Array.from(sowing.querySelectorAll("[data-sowing-budget]")).some(isObservable)));
  if (quoteReady) achieved.push("supplies");
  if (officialRun) achieved.push("launch");
  if (find('[data-warehouse-production][data-sylvain-run], [data-sylvain-run] [data-culture-work-status][data-work-source], [data-sylvain-run] [data-first-sown-next][data-sylvain-target="next"]')) achieved.push("next");
  if (installedZones > 1) achieved.push("zones");

  if (find("[data-warehouse-sylvain-loading]")) hints.warehouse = "L’entrepôt s’ouvre. Attends l’affichage du plan enregistré et du pilotage.";
  const payable = find("[data-warehouse-plan-payable-cents]");
  const shortfall = find("[data-warehouse-plan-shortfall-cents]");
  if (shortfall?.textContent) hints.install = shortfall.textContent.trim();
  else if (payable?.textContent && (controls("install-confirm") || find("[data-warehouse-cell-save]:enabled"))) {
    hints.install = `Ton devis indique ${payable.textContent.trim()} à payer maintenant. Vérifie les éléments du plan avant d’enregistrer.`;
  } else if (controls("install-placement")) {
    hints.install = "Choisis une case libre pour tracer une zone, ou une zone existante pour y ajouter le matériel.";
  } else if (controls("install-material")) {
    hints.install = "Ouvre « Ajouter du matériel » pour choisir ton équipement. Tu vérifieras le devis avant de payer.";
  } else if (controls("install-plan")) {
    hints.install = controls("install-first")
      ? "Consulte le devis de départ ou choisis « Aménager moi-même ». Rien n’est payé avant confirmation."
      : "Touche « Aménager » pour équiper ta zone. Rien n’est payé avant confirmation.";
  } else if (controls("install-first")) {
    hints.install = "Touche « Voir le devis de départ » pour voir la liste et les prix : matériel de culture, filet de séchage et bocaux. Rien n’est acheté avant ta confirmation.";
  } else if (warehouse?.getAttribute("data-sylvain-warehouse-draft") === "true") {
    hints.install = "Tu as un brouillon. Vérifie les zones, leur éclairage et le montant dans le devis avant d’enregistrer.";
  } else if (Number(warehouse?.getAttribute("data-sylvain-draft-zone-count")) > 0 && !achieved.includes("install")) {
    hints.install = "Une zone est dessinée. Ajoute une lampe, vérifie le devis, puis enregistre pour la mettre en service.";
  }

  if (controls("prepare-pack-open")) hints.prepare = "Tu as un pack prêt à ouvrir. Après avoir découvert tes cartes, choisis Terminer, puis reviens à ta préparation pour choisir un Buddie.";
  else if (controls("prepare-pack-welcome")) hints.prepare = "Récupère ton pack de bienvenue offert, puis ouvre-le pour ajouter tes premiers Buddies à ton album.";
  else if (find("[data-empty-buddie-collection]")) hints.prepare = "Il te faut un Buddie. Passe par les Packs Buddies pour ouvrir ton pack offert s’il est disponible, puis reviens à ta préparation.";
  else if (find("[data-culture-buddies][aria-busy=true]")) hints.prepare = "L’affectation est en cours d’enregistrement.";
  else if (controls("prepare-choice")) hints.prepare = "Choisis un Buddie disponible dans le carrousel de ta zone.";
  else if (controls("prepare-buddie")) hints.prepare = "Ouvre « Choisir » sur la zone à laquelle tu veux affecter une variété.";
  else if (culturePreparation && !achieved.includes("prepare")) {
    const reason = find("[data-culture-preparation] p[role=status]")?.textContent?.trim();
    if (reason) hints.prepare = reason;
  }
  if (supplies && !officialRun && !quoteReady) {
    const notice = supplies.querySelector('[role="alert"], [role="status"]')?.textContent?.trim()
      || sowing?.querySelector('[data-sowing-charges] + [role="status"]')?.textContent?.trim();
    hints.supplies = notice || "Vérification du devis en cours. Rien n’est débité.";
  }
  const launchReason = find("[data-sylvain-launch-reason]")?.textContent?.trim();
  if (launchReason) hints.launch = launchReason;
  const cleaningPending = find("[data-sylvain-cleaning-pending]")?.getAttribute("data-sylvain-cleaning-pending");
  if (cleaningPending === "vacuum" || cleaningPending === "mop") {
    hints.cleaning = `${cleaningPending === "vacuum" ? "L’aspiration" : "Le lavage"} est en cours. Tu peux quitter l’entrepôt et revenir à l’échéance affichée.`;
  } else if (find("[data-sylvain-cleaning-renew=true]")) hints.cleaning = "L’aspiration a expiré. Tu peux relancer un passage avec l’aspirateur que tu possèdes déjà. L’écran indique les heures et l’échéance du passage.";
  if (find("[data-irrigation-zone-settings]:not([open]) > summary")) hints.irrigation = "Ouvre les réglages du bac pour vérifier la cible d’humidité.";
  else if (find("[data-water-manual]:enabled")) hints.irrigation = "Ouvre « Arroser le sol » pour vérifier les réglages sans confirmer d’arrosage.";
  else if (find("[data-water-follow]:enabled")) hints.irrigation = "Ouvre le suivi de l’arrosage pour vérifier la cible et les passages programmés.";
  else if (find("[data-bed-water-settings]:enabled")) hints.irrigation = "Ouvre « Réglages et suivi » pour vérifier les arrosages prévus.";
  if (find("[data-zone-intrants]:not([open]) > summary")) hints.inputs = "Ouvre « Choisir un intrant » pour consulter les réserves sans les utiliser.";
  else if (find("[data-care-hub-tool=stock][aria-expanded=false]")) hints.inputs = "Ouvre « Intrants » pour vérifier les quantités disponibles.";
  if (find("[data-plan-inspect-crop]:enabled[data-alert=true]")) hints.care = "Examine les signes de cette culture avant de décider si tu interviens.";
  if (find("[data-incident-signs] summary[data-sylvain-target~=care-signs]")) hints.care = "Ouvre « Voir les signes observés ». Lire les signes n’engage aucun soin.";
  if (find("[data-care-waiting], [data-incident-pending]")) hints.care = "Un soin est en attente de bilan. Consulte le suivi avant d’en prévoir un autre.";
  const explicitlyFocused = find("[data-drying-selected][data-drying-balance], [data-conservation-lot][data-selected=true], [data-commerce-lot]:not([data-warehouse-extracts]), [data-loic-active-run][data-loic-run-selected=true], [data-sylvain-run][data-culture-zone], [data-warehouse-unified-zone][open]");
  const focalLot = identity(explicitlyFocused);
  const activeCrops = cycleCandidates("[data-loic-active-run]");
  const activeCount = find("[data-loic-active-count]")?.getAttribute("data-loic-active-count");
  const direct = cycleCandidates("[data-drying-transfer-confirmed], [data-guide-sale-confirmed=true], [data-guide-harvest-confirmed=true]")
    .find(node => !currentCycle || !!identity(node) && sameKqLoicObject(currentCycle, identity(node)!));
  const cycleEvidence = (currentCycle ? identity(direct) ?? identity(matching) : focalLot ?? identity(direct)) ?? focalLot ??
    (candidates.length === 1 ? identity(candidates[0]) : activeCrops.length === 1 ? identity(activeCrops[0]) : undefined);
  const sameLot = (node: Element | undefined) => {
    const evidence = identity(node);
    return !!evidence && (!currentCycle ? !!cycleEvidence && sameKqLoicObject(cycleEvidence, evidence) : sameKqLoicObject(currentCycle, evidence));
  };
  const findOwn = (selector: string) => cycleCandidates(selector).find(sameLot);
  // A displayed verdict for an unrelated lot is never proof for this cycle.
  const juryIdentity = (node:Element) => identity(node,node.getAttribute("data-individual-jury-receipt") ?? node.getAttribute("data-loic-jury-history") ?? node.getAttribute("data-open-individual-jury") ?? node.getAttribute("data-confirm-individual-jury") ?? undefined);
  const followedJury=(node:Element)=>{const evidence=juryIdentity(node);const tracked=currentCycle??cycleEvidence;return !!evidence && !!tracked && sameKqLoicObject(tracked,evidence);};
  const ownJuryReceipt=cycleCandidates("[data-individual-jury-receipt], [data-loic-jury-history]").find(followedJury);
  if(ownJuryReceipt) { relevant.push("individualJury"); achieved.push("individualJury"); }
  else if(cycleCandidates("[data-open-individual-jury]:enabled, [data-confirm-individual-jury]:enabled").some(followedJury)) relevant.push("individualJury");
  if (findOwn("[data-guide-harvest-confirmed=true]")) achieved.push("harvest");
  if (findOwn("[data-guide-sale-confirmed=true]")) achieved.push("sale");
  if (findOwn("[data-drying-transfer-confirmed]")) achieved.push("transfer");
  if (currentCycle?.sold && currentCycle.zoneId &&
    find("[data-warehouse-unified-zone][open]")?.getAttribute("data-warehouse-unified-zone") === currentCycle.zoneId) achieved.push("returnBed");
  const commerce = findOwn("[data-commerce-lot]:not([data-warehouse-extracts])");
  if (sameLot(commerce) && commerce?.querySelector("[data-commerce-preparation] [data-preparation-details][open], [data-sale-conditions][open]")) achieved.push("commerce");
  if (currentCycle?.flowerId && cycleCandidates("[data-guide-trim-flower-id][data-guide-trim-state=complete]")
    .some(node => node.getAttribute("data-guide-trim-flower-id") === currentCycle.flowerId)) achieved.push("trim");

  const dryingRow = findOwn("[data-drying-transfer-row]") ?? findOwn("[data-drying-selected][data-drying-balance]");
  const drying = dryingRow?.getAttribute("data-drying-balance");
  const activeDryerLot = findOwn("[data-active-drying-lot]");
  const activeDrying = activeDryerLot?.getAttribute("data-active-drying-lot");
  const transferError = findOwn("[data-drying-register] [role=alert]")?.textContent?.trim();
  if (findOwn("[data-drying-transfer-check]")) hints.drying = "Le transfert n’est pas encore confirmé. Vérifie le suivi avant de recommencer.";
  else if (findOwn("[data-drying-transfer-confirmed]")) hints.drying = "Le transfert est confirmé. Ouvre « Voir ce lot au Stockage » pour le retrouver.";
  else if (transferError) hints.drying = transferError;
  else if (drying === "blocked") hints.drying = "Il manque de la place : le lot reste entier au Séchoir. Vérifie la capacité avant de réessayer.";
  else if (drying === "check") hints.drying = "Une quantité ou la place au Stockage reste à vérifier. Attends avant de transférer.";
  else if (drying === "drying" || activeDrying === "drying" || activeDrying === "preparing") hints.drying = "Le lot n’est pas encore sec. Consulte son échéance et reviens au moment indiqué.";
  else if (drying === "ready") hints.drying = "Le lot est prêt. Compare son poids avec la place libre avant de décider de le transférer.";
  else if (find("[data-drying-register]") && candidates.some(node => node.matches("[data-active-drying-lot], [data-drying-transfer-row]")))
    hints.drying = "Retrouve le lot suivi dans le Séchoir et ouvre ses détails. Les autres lots peuvent avoir des échéances différentes.";
  if (hints.drying) hints.transfer = hints.drying;
  const ownDryerLot = dryingRow ?? activeDryerLot;
  if (sameLot(ownDryerLot) && ownDryerLot?.querySelector("details[open] [data-sylvain-target=drying-lot-details]")) achieved.push("drying");
  const dryerStatus = find("[data-loic-dryer-status]")?.getAttribute("data-loic-dryer-status");
  if (dryerStatus === "empty") hints.room = "Aucun lot au Séchoir. Vérifie la capacité installée ou retourne au suivi de ta culture.";
  if (dryerStatus === "loading" || dryerStatus === "unavailable") hints.room = "Lecture du Séchoir à confirmer. Aucune quantité n’est déduite d’un relevé manquant.";
  if (find("dialog[data-bed-ecosystem][open]") && !find("[data-loic-inhabitant], [data-sylvain-target~=living-inhabitant], [data-sylvain-target~=living-picker]"))
    hints.livingBed = "Aucune fiche d’habitant disponible dans ce relevé. Tu peux examiner les indices du sol sans rien acheter.";
  if (find("[data-loic-rank-details][open][data-loic-contributions=unavailable]")) hints.generalPoints = "Le rang est consultable ; le détail des contributions n’est pas disponible.";
  const storageLot = findOwn("[data-conservation-lot]") ?? findOwn("[data-conservation-lot][data-selected=true]");
  const spaceForDryer = find("[data-storage-for-dryer]");
  const chosenLotDetail = storageLot?.querySelector("[data-lot-details][open]");
  if (!spaceForDryer && sameLot(storageLot) && chosenLotDetail && isObservable(chosenLotDetail)) achieved.push("storage");
  if (sameLot(storageLot) && storageLot?.querySelector("[data-kq-storage-transfer-history]") && (storageLot.getAttribute("data-selected") === "true" || currentCycle?.flowerId)) achieved.push("transfer");
  if (!spaceForDryer && !find("[data-conservation-lot]") && find("[data-loic-storage-status=ready]")) hints.room = "Aucun lot au Stockage. Regarde la place libre ; tes lots restent au Séchoir jusqu’au transfert.";
  if (find("[data-loic-storage-status=loading], [data-loic-storage-status=unavailable]")) hints.room = "Stockage non lu. Vérifie le chargement avant de conclure qu’il est vide.";
  if (storageLot?.getAttribute("data-guide-storage-surplus") === "true") hints.storage = "Une partie du lot n’est pas protégée. Ouvre ses détails pour comparer le poids et la place réservée.";
  else if (storageLot?.getAttribute("data-guide-storage-step") === "curing") hints.storage = "L’affinage continue pendant ton absence. La date de fin est dans les détails du lot.";
  else if (!storageLot && find("[data-conservation-lot]")) hints.storage = "Choisis le lot qui t’intéresse, puis ouvre ses détails.";

  if (spaceForDryer || (!find("[data-conservation-lot]") && find("[data-storage-console]"))) hints.storage = "Vérifie la capacité libre ici. Un lot qui n’a pas été transféré est toujours au Séchoir.";
  if (commerce?.querySelector("[data-commerce-preparation]")) {
    hints.commerce = "Ce lot est déjà choisi. Vérifie le poids, les frais et le temps de préparation avant de décider.";
  }
  if (find("[data-sylvain-installed-cameras='0']")) hints.camera = "Aucune caméra n’est posée. Tu peux consulter son prix et sa portée dans Sécurité.";
  if (find("[data-sylvain-alarm=owned]")) hints.alarm = "L’alarme est en réserve. L’installation à la porte sud est gratuite.";
  if (find("[data-sylvain-monitoring=suspended][data-sylvain-period-paid=true]")) hints.subscription = "La période payée est encore valable. Tu peux reprendre la télésurveillance sans nouveau débit.";

  for (const lesson of discoveries) {
    // Never steer a player who has symptoms towards a product or a fitting
    // before they have examined the signs. An explicit replay stays possible.
    const competingTip = hints.care && (lesson.id === "inputs" || lesson.id === "irrigation");
    if (!competingTip && find(lesson.context)) relevant.push(lesson.id);
    const proof = lesson.evidence && find(lesson.evidence);
    if (!proof) continue;
    if (currentCycle?.zoneId && (lesson.id === "livingBed" || lesson.id === "nutrition" || lesson.id === "plant")) {
      const room = find("dialog[data-bed-ecosystem][open], dialog[data-loic-plant-zone][open]");
      const zone = room?.getAttribute("data-loic-lot-zone") ?? room?.getAttribute("data-loic-plant-zone");
      if (zone !== currentCycle.zoneId || !room?.contains(proof)) continue;
    }
    achieved.push(lesson.id);
  }
  const personalZoneCount = warehouse?.getAttribute("data-sylvain-eligible-zone-count");
  const explicitInstallRecovery = find("[data-sylvain-culture-recovery=install]");
  const explicitPrepareRecovery = find("[data-sylvain-culture-recovery=prepare]");
  let recovery: SylvainObservations["recovery"];
  if (!officialRun) {
    if (explicitInstallRecovery || personalZoneCount === "0") recovery = "install";
    else if (explicitPrepareRecovery || Number(personalZoneCount) > 0 && warehouse?.getAttribute("data-guide-assigned-zone-count") === "0") recovery = "prepare";
  }
  if (currentCycle?.sold && currentCycle.zoneId) relevant.push("returnBed");
  const activeCycle = officialRun || activeCrops.length ? true : activeCount === "0" ? false : undefined;
  return { achieved, relevant, hints, recovery, activeCycle, cycleEvidence, focalLot,
    firstStep: warehouse?.getAttribute("data-warehouse-first-step") ?? undefined };
}
