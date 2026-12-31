import { getKqDryingBalance } from "./kq-postharvest-balance";
import type { KqDryingTransfer } from "./kanab-quest-api";
import type { KqVillageCultureActivity } from "./kanab-quest-village-activity";
import type { KqHubAttentionNotice, KqHubAttentionResult } from "./kanab-quest-hub-attention";
import type { KqPlayerWorkAvailability } from "./kanab-quest-player-work";

export type KqPlacardHubDestination = "game" | "storage" | "arena" | "market" | "shop" | "workshop";
export const KQ_WORKSHOP_TRIM_HREF = "/arene/placard?view=workshop&section=processing&workshop=trim";

export type KqPlacardNextAction = {
  destination: KqPlacardHubDestination;
  activeRun?: boolean;
  eyebrow: string;
  title: string;
  description: string;
  buttonLabel: string;
  href?: string;
};

type KqResumeOptions = Omit<KqHubAttentionNotice["options"], "marketSection"> & {
  runId?: string;
  flowerId?: string;
  focusCare?: boolean;
  warehouseSection?: "drying" | "storage";
  capacityForDryingLot?: string;
  marketSection?: "sales" | "dashboard" | "management";
};

type KqPlacardResumeAction = Omit<KqPlacardNextAction, "destination"> & {
  destination: KqPlacardHubDestination | "staff";
  options?: KqResumeOptions;
};

export type KqPlacardHubSnapshot = {
  activeRun: boolean;
  readyLotCount: number;
  availableFlowerCount: number;
  curingFlowerCount?: number;
  trimFlowerCount?: number;
};

export function getKqPlacardNextAction(input: KqPlacardHubSnapshot & { equipmentGoalAffordable?: boolean }): KqPlacardNextAction {
  if (input.activeRun) {
    return {
      destination: "game",
      activeRun: true,
      eyebrow: "Suivi",
      title: "Ta culture est en cours",
      description: "Vérifie la prochaine étape et son échéance.",
      buttonLabel: "Voir ma culture",
    };
  }
  if (input.readyLotCount > 0) {
    return {
      destination: "market",
      eyebrow: "Vente",
      title: `${input.readyLotCount} lot${input.readyLotCount > 1 ? "s prêts" : " prêt"} à vendre`,
      description: "Choisis un lot pour comparer les offres. Tu confirmes la vente après le devis.",
      buttonLabel: "Voir mes lots",
    };
  }
  if ((input.trimFlowerCount ?? 0) > 0) {
    return { destination: "workshop", href: KQ_WORKSHOP_TRIM_HREF, eyebrow: "Avant le jury",
      title: `${input.trimFlowerCount} lot${input.trimFlowerCount! > 1 ? "s" : ""} à trimmer`,
      description: "Le trim retire les petites feuilles de la récolte. Cette préparation est obligatoire avant le jury : fais-la toi-même ou confie-la à un salarié.",
      buttonLabel: "Faire le trim" };
  }
  if (input.availableFlowerCount > 0) {
    return {
      destination: "storage",
      eyebrow: "Lot prêt pour le jury",
      title: "Présente ta récolte au jury",
      description: `${input.availableFlowerCount} lot${input.availableFlowerCount > 1 ? "s sont prêts" : " est prêt"} à recevoir une note individuelle, sans duel ni perte de stock.`,
      buttonLabel: "Présenter au jury",
    };
  }
  if ((input.curingFlowerCount ?? 0) > 0) {
    return {
      destination: "storage",
      eyebrow: "Affinage en cours",
      title: "Ta récolte s’affine avant le jury",
      description: `${input.curingFlowerCount} lot${input.curingFlowerCount! > 1 ? "s sont" : " est"} en affinage. Consulte le rangement et l’heure de disponibilité de chaque lot.`,
      buttonLabel: "Ouvrir le stockage",
    };
  }
  return {
    destination: "game",
    eyebrow: "Prochaine récolte",
    title: "Prépare ton bac",
    description: "Vérifie le terreau de ton bac, puis choisis la variété à semer.",
    buttonLabel: "Ouvrir mon bac",
  };
}

/** Server evidence used by the resume card; dates are never inferred from a visit. */
export type KqPlacardResumeStorage = {
  serverNow: string;
  dryingTransfers?: readonly KqDryingTransfer[];
  capacity?: { freeUnits: number };
  lots: readonly {
    flowerStatus: string;
    flowerId?: string;
    individualJury?: unknown;
    projection: {
      stage: "curing" | "ready";
      readyAt: string;
      capacity?: { overflowUnits: number; overflowDeadlineAt: string | null; automaticOverflowSale?: boolean };
    };
  }[];
};
export type KqPlacardResume = {
  primary: KqPlacardResumeAction | null;
  kind: "drying" | "storage" | "culture" | "market" | "trim" | "jury" | "curing" | "new-culture" | "finance" | "sales" | "workday" | "inspection" | "culture-waiting" | "unknown";
  tone: "attention" | "ready" | "waiting" | "unknown";
  facts: string[];
  additionalFacts: string[];
  factActions: {
    id: string;
    summary: string;
    destination: "game" | "arena" | "market" | "workshop" | "harvests" | "staff" | "missions" | "school";
    href?: string;
    options?: KqResumeOptions & { harvestSection?: "storage" };
  }[];
  attentionStatus: string | null;
  canRefreshAttention: boolean;
  workNotice: string | null;
};

export type KqPlacardResumeAttention = {
  finance: KqHubAttentionResult | null;
  sales: KqHubAttentionResult | null;
  loading: boolean;
};

const realDate = (date: string) => new Intl.DateTimeFormat("fr-FR", {
  day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris",
}).format(new Date(date));

export function getKqPlacardResume(snapshot: KqPlacardHubSnapshot | null, storage: KqPlacardResumeStorage | null, attention?: KqPlacardResumeAttention, work?: KqPlayerWorkAvailability, culture?: KqVillageCultureActivity | null): KqPlacardResume {
  const exposed = storage?.lots.filter(lot => typeof lot.projection.capacity?.overflowUnits === "number" && lot.projection.capacity.overflowUnits > 0) ?? [];
  const overflowUnits = exposed.reduce((total, lot) => total + lot.projection.capacity!.overflowUnits, 0);
  const serverNow = storage ? Date.parse(storage.serverNow) : NaN;
  const drying = Array.isArray(storage?.dryingTransfers)
    ? storage.dryingTransfers.filter(lot => lot && typeof lot.flowerId === "string" && lot.flowerId && typeof lot.varietyName === "string"
      && Number.isSafeInteger(lot.units) && lot.units > 0 && typeof lot.readyAt === "string" && Number.isFinite(Date.parse(lot.readyAt))
      && !storage.lots.some(stored => stored.flowerId === lot.flowerId))
      .sort((a,b) => Date.parse(a.readyAt) - Date.parse(b.readyAt))[0]
    : undefined;
  const curingLots = storage?.lots.filter(lot => lot.flowerStatus === "available" && lot.projection.stage === "curing") ?? [];
  const curingCount = Math.max(snapshot?.curingFlowerCount ?? 0, curingLots.length);
  // A missing allocation or an incomplete/stale pair of responses cannot mean "all stored".
  const timingKnown = curingCount > 0 && curingLots.length === curingCount
    && (snapshot?.curingFlowerCount === undefined || snapshot.curingFlowerCount === curingCount)
    && curingLots.every(lot => Number.isFinite(Date.parse(lot.projection.readyAt)) && Date.parse(lot.projection.readyAt) > serverNow);
  const protectedCuring = timingKnown && curingLots.every(lot => lot.projection.capacity?.overflowUnits === 0);
  const readyAt = timingKnown ? curingLots.map(lot => lot.projection.readyAt).sort((a, b) => Date.parse(a) - Date.parse(b))[0] : null;
  const waitingDescription = readyAt
    ? `${protectedCuring ? `${curingCount === 1 ? "Ce lot est rangé" : "Ces lots sont rangés"}. L’affinage avance automatiquement.` : "Le rangement reste à vérifier."} ${curingCount === 1 ? "Fin prévue" : "Premier lot prêt"} le ${realDate(readyAt)} (heure de Paris).`
    : "Le rangement et l’heure de fin ne sont pas confirmés. Consulte le stockage pour vérifier tes lots ; l’accès au jury reste validé par le serveur.";

  // Target a specific lot only on unambiguous server evidence, never by
  // guessing which of several similar harvests needs a verdict.
  const juryCandidates=storage?.lots.filter(lot=>lot.flowerStatus==="available" && !lot.individualJury && lot.projection.stage==="ready" && lot.projection.capacity?.overflowUnits===0)??[];
  const juryFlowerId=snapshot?.availableFlowerCount===1 && juryCandidates.length===1 ? juryCandidates[0].flowerId : undefined;
  let primary: KqPlacardResumeAction | null = null;
  let kind: KqPlacardResume["kind"] = "unknown";
  let tone: KqPlacardResume["tone"] = "unknown";
  if (overflowUnits > 0) {
    kind = "storage"; tone = "attention";
    const deadlines = exposed.flatMap(lot => {
      const capacity = lot.projection.capacity!;
      return capacity.automaticOverflowSale !== false && capacity.overflowDeadlineAt && Number.isFinite(Date.parse(capacity.overflowDeadlineAt)) ? [capacity.overflowDeadlineAt] : [];
    }).sort((a, b) => Date.parse(a) - Date.parse(b));
    primary = {
      destination: "storage", eyebrow: "À protéger",
      options: exposed.length === 1 && exposed[0].flowerId ? { flowerId: exposed[0].flowerId } : undefined,
      title: `${(overflowUnits / 10).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g sans contenant`,
      description: `Volume en équivalent fleurs. ${deadlines[0] ? `Prochaine vente automatique au grossiste prévue le ${realDate(deadlines[0])} (heure de Paris).` : "Consulte les lots exposés et leurs conditions de stockage."}`,
      buttonLabel: "Ranger mes récoltes",
    };
  } else if (snapshot) {
    const waiting = snapshot.activeRun && (culture?.kind === "waiting" || culture?.kind === "checking");
    const activeRun = snapshot.activeRun && !waiting;
    primary = getKqPlacardNextAction({ ...snapshot, activeRun, curingFlowerCount: curingCount });
    kind = activeRun ? "culture" : snapshot.readyLotCount > 0 ? "market" : (snapshot.trimFlowerCount ?? 0) > 0 ? "trim" : snapshot.availableFlowerCount > 0 ? "jury" : curingCount > 0 ? "curing" : "new-culture";
    tone = "ready";
    if(kind==="jury" && juryFlowerId) primary={...primary,options:{flowerId:juryFlowerId}};
    if (snapshot.activeRun && culture?.kind === "inspect") {
      kind = "inspection"; tone = "attention";
      primary = { destination: "game", options: { runId: culture.runId, focusCare: true },
        eyebrow: "Suivi de culture", title: "Des signes à examiner",
        description: "Ouvre la culture concernée pour observer les signes avant de décider si tu interviens.",
        buttonLabel: "Examiner la culture" };
    } else if (snapshot.activeRun && culture?.kind === "ready") {
      primary = { ...primary, options: { runId: culture.runId }, title: "Une étape de culture à jouer",
        description: "Ouvre la culture pour poursuivre l’étape en cours." };
    } else if (waiting && (kind === "new-culture" || kind === "curing")) {
      kind = "culture-waiting"; tone = "waiting";
      primary = { destination: "game", options: { runId: culture.runId },
        eyebrow: culture.kind === "checking" ? "Échéance à confirmer" : "Attente automatique",
        title: culture.kind === "checking" ? "La disponibilité des dés reste à confirmer" : culture.waitingFor === "dice" ? "Le prochain dé n’est pas encore prêt" : "Ta récolte sèche",
        description: `${culture.waitingFor === "dice" ? "Prochain lancer" : "Fin du séchage"} prévu${culture.waitingFor === "dice" ? "" : "e"} le ${realDate(culture.until)} (heure de Paris).`,
        buttonLabel: "Voir la culture" };
    } else if (kind === "curing") {
      tone = protectedCuring ? "waiting" : "unknown";
      primary = { ...primary, eyebrow: protectedCuring ? "Attente automatique" : "Affinage à vérifier",
        title: protectedCuring ? curingCount === 1 ? "Ta récolte s’affine" : "Tes récoltes s’affinent" : "Vérifie le suivi de tes récoltes",
        description: waitingDescription, buttonLabel: protectedCuring ? "Voir l’affinage" : "Vérifier le stockage" };
    }
  }

  // Once a bed has been released, a batch can be in the dryer without any
  // active crop. Never prompt for another sowing while it awaits transfer.
  if (drying && Number.isFinite(serverNow) && (kind === "new-culture" || kind === "curing" || kind === "culture-waiting")) {
    const balance = getKqDryingBalance(drying, serverNow, storage?.capacity?.freeUnits);
    if (balance.kind !== "drying" || kind === "new-culture") {
      kind = "drying";
      const blocked = balance.kind === "blocked";
      tone = blocked ? "attention" : balance.kind === "ready" ? "ready" : balance.kind === "drying" ? "waiting" : "unknown";
      primary = {
        eyebrow: drying.varietyName || "Séchoir",
        title: blocked ? `Il manque ${(balance.capacity.missingUnits / 10).toLocaleString("fr-FR")} g de place`
          : balance.kind === "ready" ? `${balance.quantity} à transférer` : balance.kind === "drying" ? "Ta récolte sèche" : "Vérifie la place disponible",
        description: balance.kind === "drying" ? `Fin prévue le ${realDate(drying.readyAt)} (Paris).`
          : blocked ? `Ton lot de ${balance.quantity} reste au séchoir. Tu as ${balance.capacity.available} de libres.`
          : balance.detail,
        destination: "workshop",
        buttonLabel: blocked ? "Trouver de la place" : balance.kind === "ready" ? "Vérifier le transfert" : "Voir le séchoir",
        options: blocked ? { warehouseSection: "storage", capacityForDryingLot: drying.flowerId }
          : { warehouseSection: "drying", flowerId: drying.flowerId },
      };
    }
  }

  // Exposure is always first. Confirmed debt and blocked sales then precede
  // ordinary activity; a future invoice does not interrupt a playable loop.
  const finance = attention?.finance?.notice;
  const sales = attention?.sales?.notice;
  let selectedNotice: KqHubAttentionNotice | null = null;
  if (kind !== "storage") {
    if (finance?.severity === "urgent") selectedNotice = finance;
    else if (sales && kind !== "inspection") selectedNotice = sales;
    else if (finance && (kind === "new-culture" || tone === "waiting" || primary === null)) selectedNotice = finance;
  }
  if (selectedNotice) {
    kind = selectedNotice === finance ? "finance" : "sales";
    tone = selectedNotice.severity === "upcoming" ? "ready" : "attention";
    primary = { destination: selectedNotice.destination, options: selectedNotice.options,
      eyebrow: selectedNotice.severity === "upcoming" ? "Échéance à préparer" : kind === "finance" ? "Comptes" : "Ventes à vérifier",
      title: selectedNotice.title, description: selectedNotice.description, buttonLabel: selectedNotice.buttonLabel };
  }

  // Hours contextualize ordinary activity only, after storage and financial priorities.
  // Preparing, inspecting, delegating and entering the jury remain available for free.
  const workday = work?.status === "ready" && Number.isFinite(work.workday.remainingHours)
    && work.workday.remainingHours >= 0 && work.workday.remainingHours <= 12
    && Number.isFinite(Date.parse(work.serverNow)) && Date.parse(work.workday.nextDayAt) > Date.parse(work.serverNow)
    ? work.workday : null;
  const minimumHours = kind === "new-culture" ? 1 : ["culture", "market", "trim"].includes(kind) ? 0.5 : null;
  let workNotice: string | null = null;
  if (workday && workday.remainingHours < 1) {
    workNotice = `${workday.remainingHours.toLocaleString("fr-FR")} h disponible${workday.remainingHours > 1 ? "s" : ""} aujourd’hui ; les heures réservées sont déjà comptées. Renouvellement le ${realDate(workday.nextDayAt)} (heure de Paris).`;
    if (primary && minimumHours !== null && workday.remainingHours < minimumHours) {
      if (workday.remainingHours === 0) {
        kind = "workday"; tone = "waiting";
        primary = { destination: "staff", eyebrow: "Journée réservée", title: "Tes heures du jour sont engagées",
          description: "Retrouve tes missions et prépare la suite. Consulter la ferme et déléguer au personnel restent possibles sans utiliser tes heures.", buttonLabel: "Voir mon planning" };
      } else {
        tone = "waiting";
        primary = { ...primary, title: "Prépare ta prochaine culture", description: "Choisis tes Buddies et tes cartes gratuitement. Le lancement demande 1 h : tu pourras le confirmer à la prochaine journée." };
      }
    }
  } else if (work && !workday) {
    workNotice = work.status === "loading" ? "Vérification de tes heures disponibles. Consulter les activités reste possible."
      : "Tes heures restent à vérifier. Actualise la jauge avant de prévoir un travail ; aucune réserve n’est supposée disponible.";
    if (primary && minimumHours !== null) {
      tone = "unknown";
      primary = { ...primary, title: kind === "new-culture" ? "Prépare ta prochaine culture" : primary.title,
        description: `${primary.description} Vérifie tes heures avant de confirmer un travail.` };
    }
  }

  const trim: KqHubAttentionNotice | null = snapshot && (snapshot.trimFlowerCount ?? 0) > 0 && kind !== "trim"
    ? { id: "trim-required", severity: "attention", destination: "workshop", href: KQ_WORKSHOP_TRIM_HREF, options: {},
      title: "Préparer la récolte", description: "Le trim est obligatoire avant le jury, avec ou sans salarié.", buttonLabel: "Faire le trim",
      summary: `${snapshot.trimFlowerCount} lot${snapshot.trimFlowerCount! > 1 ? "s" : ""} à trimmer avant le jury.` } : null;
  const factActions: KqPlacardResume["factActions"] = [trim, finance, sales].filter((notice): notice is KqHubAttentionNotice => Boolean(notice && notice !== selectedNotice))
    .sort((left, right) => Number(left.severity === "upcoming") - Number(right.severity === "upcoming"));
  const facts: string[] = factActions.map(notice => notice.summary);
  const addActivity = (action: KqPlacardResume["factActions"][number]) => { facts.push(action.summary); factActions.push(action); };
  if (!snapshot) facts.push("Le suivi des activités est indisponible ; aucune activité n’est supposée terminée.");
  if (!storage && kind !== "curing") facts.push("Le rangement des récoltes n’a pas pu être vérifié.");
  if (drying && kind !== "drying" && Date.parse(drying.readyAt) <= serverNow) addActivity({
    id: "drying", destination: "workshop", options: { warehouseSection: "drying", flowerId: drying.flowerId },
    summary: `${drying.varietyName || "Récolte"} · Vérifier le transfert du séchoir au stockage.`,
  });
  if (snapshot?.activeRun && !["culture", "inspection", "culture-waiting"].includes(kind)) {
    if (culture?.kind === "inspect") addActivity({ id: "culture", destination: "game", options: { runId: culture.runId, focusCare: true }, summary: "Des signes à examiner dans une culture." });
    else if (culture?.kind === "checking") addActivity({ id: "culture", destination: "game", options: { runId: culture.runId }, summary: "L’ouverture des dés reste à confirmer." });
    else if (culture?.kind === "waiting") addActivity({ id: "culture", destination: "game", options: { runId: culture.runId },
      summary: `${culture.waitingFor === "dice" ? "Prochain lancer" : "Fin du séchage"} : ${realDate(culture.until)} (Paris).` });
    else addActivity({ id: "culture", destination: "game", options: culture?.kind === "ready" ? { runId: culture.runId } : undefined,
      summary: "Voir ma culture sauvegardée" });
  }
  if (snapshot && snapshot.readyLotCount > 0 && kind !== "market") addActivity({ id: "ready-lots", destination: "market", options: { marketSection: "sales" }, summary: `${snapshot.readyLotCount} lot${snapshot.readyLotCount > 1 ? "s prêts" : " prêt"} à vendre dans Commerce.` });
  if (snapshot && snapshot.availableFlowerCount > 0 && kind !== "jury") addActivity({ id: "jury", destination: "harvests", options: {harvestSection:"storage",flowerId:juryFlowerId}, summary: `${snapshot.availableFlowerCount} lot${snapshot.availableFlowerCount > 1 ? "s prêts" : " prêt"} pour le jury individuel.` });
  if (curingCount > 0 && kind !== "curing") addActivity({ id: "curing", destination: "workshop", options: { warehouseSection: "storage" }, summary: protectedCuring && readyAt ? `Affinage automatique : ${curingCount} lot${curingCount > 1 ? "s rangés" : " rangé"}, ${curingCount > 1 ? "première fin" : "fin"} le ${realDate(readyAt)} (Paris).` : readyAt ? `Affinage : fin prévue le ${realDate(readyAt)} (Paris), rangement à vérifier.` : `${curingCount} lot${curingCount > 1 ? "s" : ""} en affinage ; rangement et échéance à vérifier.` });
  if (kind === "culture-waiting") {
    addActivity({ id: "waiting-missions", destination: "missions", summary: "Voir mes missions pendant l’attente." });
    addActivity({ id: "waiting-school", destination: "school", summary: "Ouvrir QuizzShow pendant l’attente." });
  }
  const missingFinance = attention && attention.finance?.complete !== true;
  const missingSales = attention && attention.sales?.complete !== true;
  const attentionStatus = !attention ? null : attention.loading ? "Factures et ventes en cours de vérification."
    : missingFinance && missingSales ? "Le suivi des factures et des ventes reste à vérifier."
    : missingFinance ? "Le suivi des factures reste partiel."
    : missingSales ? "Le suivi des ventes reste à vérifier." : null;
  const canRefreshAttention = Boolean(attention && !attention.loading && (missingFinance || missingSales));
  if (attentionStatus && !canRefreshAttention) facts.push(attentionStatus);
  // Failed or partial reads must retain their recovery command even on busy accounts.
  const visibleFacts = canRefreshAttention && attentionStatus ? [...facts.slice(0, 1), attentionStatus] : facts.slice(0, 2);
  return { primary, kind, tone, facts: visibleFacts, additionalFacts: facts.filter(fact => !visibleFacts.includes(fact)),
    factActions, attentionStatus,
    canRefreshAttention, workNotice };
}
