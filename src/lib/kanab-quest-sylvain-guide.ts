import { isLoicCycleStep, mergeKqLoicCycles, readKqLoicCycle, reconcileKqLoicCycle, type KqLoicCycle, type KqLoicEvidence } from "./kq-loic-cycle";
import type { FarmGuideDestination } from "./kanab-quest-guide-navigation";

export const LOIC_POINT_PATHS = [
  {
    id: "farm",
    title: "Développer ma ferme",
    intro: "Fais grandir ta ferme, du premier semis à la vente.",
    detail: "À l’Entrepôt, équipe une zone, sème et prends soin de ton bac au fil des jours de jeu. Récolte, sèche et range ton lot avant de le vendre. La surface réellement cultivée, les ventes encaissées en jeu et ta réputation commerciale comptent dans le Général. Acheter du matériel ne donne pas de points à lui seul.",
    action: "Ouvrir l’Entrepôt",
    destination: { view: "workshop", section: "equipment" },
  },
  {
    id: "arena",
    title: "Jouer à l’Arène",
    intro: "Joue tes six étapes en solo. Ton résultat affronte ensuite ceux des autres joueurs.",
    detail: "À la Table de dés, choisis Partie du jour, ton Buddie et tes Bottes. Valide les six étapes avant 21 h, heure de Paris. Les résultats peuvent être provisoires avant 21 h, puis les rencontres classées closes comptent pour la qualification au Pot. Le classement de l’Arène est distinct du Général. L’entraînement reste hors classement.",
    action: "Essayer la Table de dés",
    destination: { view: "competition", href: "/arene/placard?view=competition&guide=loic-dice" },
  },
  {
    id: "tasting",
    title: "Utiliser mon Carnet",
    intro: "Essaie la dégustation de démonstration. Aucun achat ni avis public.",
    detail: "Dans Mon Carnet, connecte-toi puis ouvre « Mes dégustations ». Choisis une fleur admissible achetée cette saison, rédige ton avis, relis-le et envoie-le. Un avis validé donne des points au Général une fois par fleur distincte, quelle que soit la note. L’avis validé est public sous ton pseudo. Ce Carnet est distinct du guide de Loïc.",
    action: "Ouvrir l’essai du Carnet",
    destination: { view: "notebook", href: "/arene/carnet/regular?learn=notebook" },
  },
] as const satisfies readonly {
  id: string; title: string; intro: string; detail: string; action: string; destination: FarmGuideDestination;
}[];

export const SYLVAIN_INVITATION = {
  title: "Bienvenue chez toi !",
  body: "Loïc t’accompagne à la ferme, aux dés ou dans le Carnet.",
  action: "Commencer ma culture",
  destinationLabel: "Aller à l’entrepôt",
};

const INITIAL_LESSONS = ["warehouse", "install", "prepare", "supplies", "launch", "next"] as const;
const CONTEXT_LESSONS = ["livingBed", "mulch", "coverage", "cleaning", "irrigation", "inputs", "nutrition", "care", "plant", "zones", "staff", "accounts", "air", "camera",
  "alarm", "subscription", "harvest", "drying", "transfer", "storage", "trim", "processing", "encyclopedia", "arenaTable",
  "individualJury", "arenaBoard", "generalPoints", "commerce", "sale", "returnBed", "missions", "cards", "bank", "networks", "quarter"] as const;

export type SylvainLessonId = (typeof INITIAL_LESSONS)[number] | (typeof CONTEXT_LESSONS)[number];

type SylvainDestination = {
  view: "hub" | "workshop" | "game" | "harvests" | "staff" | "school" | "market" | "missions" | "shop" | "treasury" | "social" | "arena" | "competition";
  section?: string;
  href?: string;
};

export type SylvainLesson = {
  id: SylvainLessonId;
  kind: "initial" | "context";
  title: string;
  body: string;
  instruction?: string;
  action: string;
  target: string;
  fallback: string | null;
  targets: readonly string[];
  destination: SylvainDestination;
};

const WAREHOUSE = { view: "workshop", section: "equipment" } as const;
const CAMPAIGN = { view: "game", href: "/arene/placard?view=game&campaign=1" } as const;
const HARVESTS = { view: "harvests", section: "storage" } as const;
const WORKSHOP = { view: "workshop", section: "processing" } as const;

const LESSONS: Record<SylvainLessonId, Omit<SylvainLesson, "id" | "kind" | "target" | "fallback">> = {
  warehouse: {
    title: "Ouvrir l’entrepôt",
    instruction: "Ouvre l’Entrepôt pour voir le plan.",
    body: "Depuis le Quartier, ouvre l’Entrepôt. Le Pilotage rassemble le plan, les priorités et les étapes en cours.",
    action: "Repérer le Pilotage", targets: ["warehouse"], destination: WAREHOUSE,
  },
  install: {
    title: "Équiper une zone pour semer",
    instruction: "Équipe ta première zone sur le plan. Vérifie le devis avant de payer.",
    body: "Pour semer, équipe une zone de culture. Le filet et les bocaux seront utiles à la récolte, pas au semis. Sur le plan, commence par aménager une zone et choisir son équipement. Vérifie le devis et ton solde avant de confirmer.",
    action: "Repérer l’aménagement", targets: ["install-confirm", "install-review", "install-placement", "install-lighting", "install-support", "install-first", "install-material", "install-plan", "install-shop", "install-empty"], destination: WAREHOUSE,
  },
  prepare: {
    title: "Choisir une variété",
    instruction: "Prépare le bac, puis ouvre Semis pour choisir une variété.",
    body: "Dans la fiche du bac, vérifie qu’il est prêt puis ouvre Semis. Choisis une variété disponible. Si ton album est vide, ouvre d’abord le pack de bienvenue offert.",
    action: "Ouvrir le choix du Buddie", targets: ["prepare-choice", "prepare-buddie", "prepare-pack-open", "prepare-pack-welcome", "prepare-packs", "prepare-bed-confirm", "prepare-bed-fill", "prepare-bed-quote", "prepare-bed-options", "prepare-bed-sow", "prepare-semis", "prepare-zone", "prepare-open", "install-empty"], destination: WAREHOUSE,
  },
  supplies: {
    title: "Vérifier les stocks avant le semis",
    instruction: "Vérifie le devis du semis. Ajouter des doses est facultatif.",
    body: "Ouvre le devis du semis et regarde le coût indiqué. Détails de préparation donne les quantités si tu en as besoin. Tu peux semer sans intrants.",
    action: "Repérer le devis du semis", targets: ["supplies-open", "launch", "prepare-buddie", "prepare-open"], destination: CAMPAIGN,
  },
  launch: {
    title: "Lancer ta première culture",
    instruction: "Vérifie le coût du cycle, puis confirme si tout te convient.",
    body: "Vérifie la zone, la variété et le montant affichés, puis confirme le semis si tout te convient. Si le jeu bloque la confirmation, corrige le motif indiqué dans le récapitulatif.",
    action: "Repérer la confirmation", targets: ["launch-refresh", "launch", "supplies-open", "prepare-buddie", "prepare-open"], destination: CAMPAIGN,
  },
  next: {
    title: "Repérer la prochaine échéance",
    instruction: "Ouvre le suivi de ta culture pour voir sa prochaine échéance.",
    body: "Suis ta culture et regarde l’étape, son échéance et les tâches proposées. Si une action doit attendre, retrouve sa date dans le cycle ou dans le Pilotage.",
    action: "Repérer la prochaine étape", targets: ["next", "next-open", "warehouse"], destination: WAREHOUSE,
  },
  livingBed: {
    title: "Explorer « Mon bac »",
    instruction: "Dans « Mon bac », choisis « Voir de près ». Touche un habitant pour lire sa fiche.",
    body: "La coupe permet de voir ce qui se passe dans ton bac. Observer ou zoomer ne fait pas passer le temps de jeu.",
    action: "Repérer « Mon bac »", targets: ["living-inhabitant", "living-picker", "living-bed"], destination: WAREHOUSE,
  },
  mulch: {
    title: "Lire l’état du paillage",
    instruction: "Ouvre le détail du paillage pour voir ses effets avant de le remplacer.",
    body: "Les matériaux ne vieillissent pas au même rythme. Compare le coût, le temps et l’état du paillage ; le remplacer n’est pas obligatoire.",
    action: "Repérer le détail du paillage", targets: ["mulch"], destination: WAREHOUSE,
  },
  coverage: {
    title: "Lire la couverture sur le plan",
    body: "Sélectionne une zone ou un appareil et compare les mètres carrés desservis à la surface de la zone. Regarde la portée dans le plan avant de déplacer ou d’ajouter du matériel.",
    action: "Repérer le détail de la couverture", targets: ["coverage", "zones"], destination: WAREHOUSE,
  },
  cleaning: {
    title: "Suivre le nettoyage",
    body: "Dans Nettoyage, choisis qui fera le passage et vérifie ses heures disponibles. Commence par l’aspiration. Le registre indique quand tu pourras laver le sol et quand il faudra renouveler le nettoyage.",
    action: "Repérer les passages", targets: ["cleaning"], destination: WAREHOUSE,
  },
  irrigation: {
    title: "Vérifier l’eau du bac",
    body: "Ouvre Eau pour surveiller l’humidité et remplir les ollas. Elles ralentissent le dessèchement. Si le sol est sec, choisis « Arroser le sol ». Les réglages indiquent la cible et les prochains arrosages.",
    action: "Vérifier les réglages du bac", targets: ["irrigation"], destination: WAREHOUSE,
  },
  inputs: {
    title: "Comparer les réserves d’intrants",
    body: "Le registre montre le stock physique et ce qui est encore utilisable par une culture. Examine les réserves et le conditionnement avant d’acheter pour un prochain semis.",
    action: "Repérer le registre", targets: ["inputs"], destination: WAREHOUSE,
  },
  nutrition: {
    title: "Lire un nutriment du bac",
    instruction: "Ouvre Nutrition et sélectionne un nutriment dont le relevé est disponible.",
    body: "La réserve indique ce qui est disponible ; le prélèvement indique ce que la plante a assimilé sur ce relevé. Une mesure absente n’est pas une carence confirmée. Aucun apport n’est nécessaire pour lire ces données.",
    action: "Repérer les nutriments", targets: ["nutrition-read", "nutrition-open", "living-bed"], destination: WAREHOUSE,
  },
  care: {
    title: "Examiner les signes",
    instruction: "Lis les signes de cette culture avant de décider si tu interviens.",
    body: "Lis les signes de cette culture. Dans « Mon bac », ouvre Nutrition → Examiner la plante. Pour les autres supports, passe par Soins. Lire les signes ne coûte rien. Si un soin est en cours, attends son bilan.",
    action: "Repérer les signes", targets: ["care-signs", "cutaway-examine", "cutaway-care-menu", "care"], destination: CAMPAIGN,
  },
  plant: {
    title: "Comparer la lumière de la plante",
    instruction: "Ouvre Conduire, puis affiche Lumière ou sélectionne un organe pour voir un aperçu.",
    body: "L’aperçu compare la plante avant et après le choix. Tu peux quitter sans confirmer : aucun changement de ta culture n’est nécessaire pour apprendre.",
    action: "Repérer l’aperçu de conduite", targets: ["plant-select", "plant-light", "plant-open"], destination: WAREHOUSE,
  },
  zones: {
    title: "Gérer tes zones",
    body: "La fiche d’une zone indique son matériel, son état et les actions possibles. Si tu agrandis l’activité, vérifie le devis de la deuxième zone éclairée et retrouve-la sur le plan après l’enregistrement.",
    action: "Repérer les actions de la zone", targets: ["zones", "warehouse"], destination: WAREHOUSE,
  },
  staff: {
    title: "Organiser le travail",
    body: "Dans Personnel, consulte les heures disponibles et les échéances de paie. Si tu confies une tâche, vérifie la durée, la personne et les coûts, puis retrouve la tâche confirmée au planning.",
    action: "Repérer l’équipe et le planning", targets: ["staff"], destination: { view: "staff" },
  },
  air: {
    title: "Vérifier l’extraction d’air",
    body: "Dans l’entrepôt, l’extraction d’air dessert des zones de culture. Le plan indique le flux, la portée et les mètres carrés couverts par chaque appareil.",
    action: "Repérer la ventilation", targets: ["air", "coverage"], destination: WAREHOUSE,
  },
  camera: {
    title: "Lire la couverture des caméras",
    body: "Dans Sécurité, prévisualise l’orientation et les zones surveillées. Si tu veux poser ou déplacer une caméra, vérifie le montant affiché puis retrouve la couverture enregistrée sur le plan.",
    action: "Repérer les caméras", targets: ["camera", "security"], destination: WAREHOUSE,
  },
  alarm: {
    title: "Repérer l’alarme",
    body: "La fiche Sécurité indique l’emplacement de l’alarme à la porte sud. Si tu décides de l’installer, vérifie le montant puis retrouve son état dans la fiche après confirmation.",
    action: "Repérer l’alarme de la porte sud", targets: ["alarm", "security"], destination: WAREHOUSE,
  },
  subscription: {
    title: "Suivre la télésurveillance",
    body: "La télésurveillance demande une alarme installée. Si tu choisis ce service, vérifie le tarif et le renouvellement. Une fois la période activée, retrouve son échéance dans la fiche.",
    action: "Repérer le service et son échéance", targets: ["subscription", "security"], destination: WAREHOUSE,
  },
  harvest: {
    title: "Retrouver ta récolte",
    body: "Quand la culture atteint la récolte, ouvre son bilan pour voir les quantités obtenues et la suite proposée. Les lots disponibles se retrouvent dans Mes récoltes.",
    action: "Repérer le bilan ou les lots", targets: ["harvest", "next"], destination: HARVESTS,
  },
  drying: {
    title: "Suivre un lot au Séchoir",
    instruction: "Regarde où en est le lot et la place disponible au Stockage.",
    body: "Dans Le Séchoir, suis la fin du séchage puis compare le poids du lot et la place disponible. Si le lot ne tient pas, il reste au Séchoir. Seul un transfert confirmé le fait entrer au Stockage.",
    action: "Repérer les lots au Séchoir", targets: ["drying-lot-details", "drying-lot-open"], destination: { view:"workshop", section:"drying" },
  },
  transfer: {
    title: "Suivre le transfert au Stockage",
    instruction: "Vérifie le poids du lot et la place libre avant de le transférer.",
    body: "Le lot doit être sec et tenir entier au Stockage. Après confirmation, « Voir ce lot au Stockage » ouvre le lot reçu, pas toute la liste.",
    action: "Repérer ton lot et son état", targets: ["drying-receipt", "transfer-lot", "transfer-space"], destination: { view:"workshop", section:"drying" },
  },
  storage: {
    title: "Vérifier la place et l’affinage",
    instruction: "Ouvre Détails du lot pour voir son contenant, la date et la suite.",
    body: "Dans Le Stockage, ouvre Détails du lot. Vérifie ce qui est protégé et ce qui reste à ranger. L’affinage continue pendant ton absence ; un lot affiné n’est pas forcément vendable si une autre étape reste à faire.",
    action: "Repérer les détails du lot", targets: ["storage-details"], destination: { view:"workshop", section:"storage" },
  },
  trim: {
    title: "Planifier le trim",
    body: "À l’Atelier, choisis un lot et compare les durées et les effets sur sa présentation. Si tu réserves des heures pour le trim, retrouve le travail confirmé et son avancement sur le lot.",
    action: "Repérer le poste de trim", targets: ["trim", "workshop"], destination: WORKSHOP,
  },
  processing: {
    title: "Découvrir les transformations de l’Atelier",
    body: "L’Atelier propose le trim et les extractions de produits à partir des lots. Pour une transformation, vérifie les quantités, les machines nécessaires et le résultat proposé.",
    action: "Repérer les extractions et les machines", targets: ["processing", "workshop"], destination: WORKSHOP,
  },
  encyclopedia: {
    title: "Chercher dans l’encyclopédie",
    body: "À la Bibliothèque, l’encyclopédie permet d’ouvrir une fiche et d’en consulter les sources. Cherche un sujet rencontré dans ta partie pour retrouver l’explication.",
    action: "Repérer les fiches", targets: ["encyclopedia"], destination: { view: "school", section: "learn", href: "/arene/placard?view=school&section=learn&from=hub" },
  },
  arenaTable: {
    title: "Choisir un mode à la Table de dés",
    instruction: "Les modes de la Table de dés sont affichés dès l’arrivée. Repère-les sans lancer de partie.",
    body: LOIC_POINT_PATHS[1].detail,
    action: "Repérer la Table de dés", targets: ["arena-table"], destination: { view: "competition" },
  },
  individualJury: {
    title: "Noter ce lot sans duel",
    body: "Dans Mes récoltes, ouvre le Stockage puis Présenter au jury une fois le lot rangé, le trim terminé et l’affinage confirmé. La note concerne ce lot, sans adversaire ni consommation de stock. Compare ensuite ses offres.",
    action: "Repérer le jury du lot", targets: ["individual-jury", "storage"], destination: HARVESTS,
  },
  arenaBoard: {
    title: "Retrouver les résultats des duels",
    instruction: "Ouvre « Classement » directement dans le menu de l’Arène.",
    body: "Après les six étapes, Aujourd’hui affiche ton rang provisoire. Dans Cette semaine, tes cinq meilleurs scores sur les sept dernières journées closes comptent sur 500. Ouvre Mes duels pour revoir le critère décisif, ou Ma division pour suivre ta qualification. Tu peux consulter la semaine et ta division avant de jouer.",
    action: "Repérer le tableau de l’Arène", targets: ["arena-board"], destination: { view: "competition" },
  },
  generalPoints: {
    title: "Retrouver ses points au Général",
    instruction: "Ouvre « Mon rang et mes gains », puis « Mes points et le rang suivant » si le relevé est disponible.",
    body: "Le Général additionne les points du Carnet, les points déjà acquis en anciens duels de fleurs et ceux de l’entreprise. Le jury individuel avance les missions de lots évalués. Les rencontres classées de cartes comptent après 21 h pour la qualification au Pot, sans changer le barème du Général. Un avis validé constitue une voie indépendante ; aucun duel n’est obligatoire.",
    action: "Repérer Mon rang et mes gains", targets: ["general-points", "general-rank"], destination: { view: "hub" },
  },
  commerce: {
    title: "Comparer les offres de vente",
    body: "Sélectionne un lot disponible dans Commerce. Compare les quantités, le montant net et le délai de chaque offre avant de confirmer une vente.",
    action: "Repérer les débouchés", targets: ["commerce-details", "sale-offer"], destination: { view: "market", section: "sales" },
  },
  sale: {
    title: "Retrouver la vente de mon lot",
    instruction: "Vérifie le montant et la quantité. Attends le reçu du lot pour confirmer la vente.",
    body: "Tu peux t’arrêter au devis pour comparer. Seul un reçu officiel lié à ce lot montre que la vente est confirmée.",
    action: "Repérer l’offre ou le reçu", targets: ["sale-offer", "sale-receipt"], destination: { view: "market", section: "sales" },
  },
  returnBed: {
    title: "Revenir au bac après la première vente",
    body: "Le reçu indique la quantité vendue et le montant net. Après une vente confirmée, retrouve le bac d’origine sans en ouvrir un nouveau. Regarde si le bac demande un amendement avant le nouveau semis.",
    action: "Repérer le retour au bac", targets: ["return-bed"], destination: { view:"market", section:"sales" },
  },
  missions: {
    title: "Choisir une mission",
    body: "Dans Mes missions, vérifie la durée, les conditions et la récompense d’une mission disponible. Consulte le temps restant avant de t’engager.",
    action: "Repérer les missions disponibles", targets: ["missions"], destination: { view: "missions" },
  },
  cards: {
    title: "Retrouver tes cartes",
    body: "La Capitainerie réunit les packs disponibles et les albums. Regarde les Buddies que tu peux cultiver et les cartes Botte du Chanvrier que tu peux jouer pendant un cycle.",
    action: "Repérer les packs et les albums", targets: ["cards"], destination: { view: "shop" },
  },
  accounts: {
    title: "Lire tes comptes sans payer",
    instruction: "Ouvre Comptabilité détaillée puis choisis le journal des opérations.",
    body: "Distingue trésorerie, factures et résultat de la période. Une sortie d’argent et une charge n’arrivent pas toujours le même jour. Aucun paiement ni emprunt n’est demandé.",
    action: "Repérer le dossier comptable", targets: ["accounts-read", "accounts-open"], destination: {view:"staff",section:"accounting"},
  },
  bank: {
    title: "Lire une proposition de financement",
    body: "À la Banque, compare le coût du financement et ses échéances au solde prévisionnel de ta ferme avant de choisir une offre.",
    action: "Repérer les offres et échéances", targets: ["bank"], destination: { view: "treasury", section: "loans" },
  },
  networks: {
    title: "Consulter tes activités de réseau",
    body: "Dans Mes réseaux, parcours les activités et les partenariats disponibles. Regarde les conditions, les ressources engagées et les échéances avant de choisir.",
    action: "Repérer les activités de réseau", targets: ["networks"], destination: { view: "social" },
  },
  quarter: {
    title: "Reprendre la main dans le Quartier",
    body: "Retrouve les bâtiments et le planning dans le Quartier. Avant de choisir ta prochaine activité, regarde le temps disponible et les échéances de ton équipe.",
    action: "Repérer le planning du Quartier", targets: ["quarter"], destination: { view: "hub" },
  },
};

export const SYLVAIN_LESSONS: readonly SylvainLesson[] = [...INITIAL_LESSONS, ...CONTEXT_LESSONS].map(id => ({
  ...LESSONS[id],
  id,
  kind: (INITIAL_LESSONS as readonly SylvainLessonId[]).includes(id) ? "initial" : "context",
  target: LESSONS[id].targets[0],
  fallback: LESSONS[id].targets[1] ?? null,
}));

export type SylvainObservations = {
  achieved: readonly string[];
  relevant: readonly string[];
  hints: Readonly<Record<string, string>>;
  recovery?: "install" | "prepare";
  firstStep?: string;
  activeCycle?: boolean;
  cycleEvidence?: KqLoicEvidence;
  focalLot?: KqLoicEvidence;
};

export type SylvainState = {
  mode: "invited" | "active" | "paused" | "off";
  completed: SylvainLessonId[];
  skipped: SylvainLessonId[];
  selected: SylvainLessonId | null;
  cycle?: KqLoicCycle;
  cycleHistory?: KqLoicCycle[];
};

type LessonStatus = "completed" | "skipped" | "available" | "later";
type SylvainAction =
  | { type: "start" | "pause" | "resume" | "off" | "follow" }
  | { type: "restore"; achieved: readonly string[] }
  | { type: "skip"; observations?: SylvainObservations }
  | { type: "select"; id: SylvainLessonId; observations: SylvainObservations }
  | { type: "observe"; observations: SylvainObservations }
  | { type: "follow-lot"; evidence: KqLoicEvidence };

const EMPTY_OBSERVATIONS: SylvainObservations = { achieved: [], relevant: [], hints: {} };
const RECOVERY_HINTS = {
  install: "Il te faut de nouveau une zone éclairée. Ouvre Aménager, équipe la zone et enregistre le plan.",
  prepare: "Affecte de nouveau un Buddie disponible à ta zone, puis enregistre avant d’ouvrir le récapitulatif.",
};
const STORAGE_VERSION = "v1";

export const sylvainStorageKey = (accountId: string) => `kq:sylvain-guide:${STORAGE_VERSION}:${encodeURIComponent(accountId)}`;

function initialState(): SylvainState {
  return { mode: "invited", completed: [], skipped: [], selected: null };
}

function isLessonId(value: unknown): value is SylvainLessonId {
  return typeof value === "string" && Object.hasOwn(LESSONS, value);
}

function readLessonIds(value: unknown): SylvainLessonId[] {
  return Array.isArray(value) ? [...new Set(value.filter(isLessonId))] : [];
}

export function readSylvainState(storage: Pick<Storage, "getItem"> | null | undefined, accountId: string | null | undefined): SylvainState {
  if (!storage || !accountId) return initialState();
  try {
    const saved = JSON.parse(storage.getItem(sylvainStorageKey(accountId)) ?? "null") as Partial<SylvainState> | null;
    if (!saved || (Object.hasOwn(saved,"version") && (saved as {version?: number}).version !== 1) || (saved.mode !== "active" && saved.mode !== "paused" && saved.mode !== "off")) return initialState();
    const completed = readLessonIds(saved.completed);
    const cycle = readKqLoicCycle(saved.cycle);
    const cycleHistory = Array.isArray(saved.cycleHistory) ? mergeKqLoicCycles(saved.cycleHistory.flatMap(item => {const proof=readKqLoicCycle(item); return proof ? [proof] : [];})) : [];
    return {
      mode: saved.mode,
      completed,
      skipped: readLessonIds(saved.skipped).filter(id => !completed.includes(id)),
      selected: isLessonId(saved.selected) ? saved.selected : null,
      ...(cycle ? {cycle} : {}),
      ...(cycleHistory.length ? {cycleHistory} : {}),
    };
  } catch {
    return initialState();
  }
}

export function writeSylvainState(storage: (Pick<Storage, "setItem"> & Partial<Pick<Storage,"getItem">>) | null | undefined, accountId: string | null | undefined, state: SylvainState): boolean {
  if (!storage || !accountId) return false;
  try {
    const key = sylvainStorageKey(accountId);
    const raw = storage.getItem?.(key);
    if (raw) {
      let current: unknown;
      try { current = JSON.parse(raw); } catch { current = null; }
      if (current && typeof current === "object" && "version" in current && current.version !== 1) return false;
    }
    storage.setItem(key, JSON.stringify({ ...state, version: 1 }));
    return true;
  } catch {
    return false;
  }
}

function done(state: SylvainState, id: SylvainLessonId) {
  return isLoicCycleStep(id) && state.cycle?.flowerId ? state.cycle.steps?.includes(id) ?? false : state.completed.includes(id);
}
function resolved(state: SylvainState, id: SylvainLessonId) {
  return done(state,id) || state.skipped.includes(id);
}

function nextInitialLesson(state: SylvainState, observations: SylvainObservations): SylvainLessonId | null {
  if (state.completed.includes("launch")) {
    if (resolved(state, "next") || observations.activeCycle === false || state.completed.includes("harvest") && !observations.activeCycle) return null;
    return "next";
  }
  return INITIAL_LESSONS.find(id => !resolved(state, id) && (id !== "next" || observations.relevant.includes(id))) ?? null;
}

export function getSylvainGuide(state: SylvainState, observations: SylvainObservations = EMPTY_OBSERVATIONS) {
  const initial = nextInitialLesson(state, observations);
  const launched = state.completed.includes("launch");
  const relevant = new Set(observations.relevant);
  const lessons = SYLVAIN_LESSONS.map(lesson => {
    let status: LessonStatus = "later";
    if (done(state,lesson.id)) status = "completed";
    else if (state.skipped.includes(lesson.id)) status = "skipped";
    else if (lesson.id === initial || lesson.id === state.selected || relevant.has(lesson.id)
      || (launched && lesson.kind === "initial")) status = "available";
    return { lesson, status };
  });
  const contextualPriority: SylvainLessonId[] = ["care","harvest","drying","transfer","storage","trim","individualJury","commerce","sale","returnBed"];
  const contextual = [...contextualPriority, ...CONTEXT_LESSONS].find(id => relevant.has(id)
    && lessons.some(entry => entry.lesson.id === id && entry.status === "available"));
  const selection = state.selected && lessons.find(entry => entry.lesson.id === state.selected);
  const selectedForReading = selection && (selection.status === "completed" || selection.status === "skipped");
  const setupNeeded = initial === "prepare" || initial === "supplies" || initial === "launch";
  const recovery = state.mode === "active" && setupNeeded && observations.recovery
    && state.completed.includes(observations.recovery) && (!selection || selection.lesson.kind === "initial" && !selectedForReading)
    ? observations.recovery : null;
  const currentId = state.mode === "active" ? recovery ?? state.selected ?? initial ?? contextual : null;
  const current = lessons.find(entry => entry.lesson.id === currentId)?.lesson ?? null;
  // An old run proves the sowing, not that its quote was read. Never ask
  // for another sowing just to show a quote that is no longer accessible.
  const replay = !recovery && currentId != null && (resolved(state, currentId)
    || (launched && currentId === "supplies" && !observations.achieved.includes("supplies")));
  const completed = INITIAL_LESSONS.filter(id => state.completed.includes(id)).length;
  const skipped = INITIAL_LESSONS.filter(id => state.skipped.includes(id)).length;
  return {
    current,
    replay,
    recovery: Boolean(recovery),
    hint: current ? observations.hints[current.id] ?? (recovery ? RECOVERY_HINTS[recovery] : null) : null,
    lessons,
    completed, skipped, pending: INITIAL_LESSONS.length - completed - skipped,
    pastFirstCulture: launched && initial === null && completed < INITIAL_LESSONS.length,
    initialComplete: completed === INITIAL_LESSONS.length,
  };
}

export function updateSylvainGuide(state: SylvainState, action: SylvainAction): SylvainState {
  switch (action.type) {
    case "start":
      return state.mode === "invited" ? { ...state, mode: "active" } : state;
    case "resume":
      return state.mode === "paused" || state.mode === "off" ? { ...state, mode: "active" } : state;
    case "pause":
      return state.mode === "active" ? { ...state, mode: "paused" } : state;
    case "off":
      return state.mode === "off" ? state : { ...state, mode: "off" };
    case "follow":
      return state.mode === "active" && state.selected ? { ...state, selected: null } : state;
    case "restore": {
      if (!action.achieved.includes("launch")) return state;
      const added = readLessonIds(action.achieved).filter(id => !state.completed.includes(id));
      if (!added.length) return state;
      return {
        ...state,
        mode: state.mode === "invited" ? "off" : state.mode,
        completed: [...state.completed, ...added],
        skipped: state.skipped.filter(id => !added.includes(id)),
      };
    }
    case "select": {
      if (state.mode === "active" && state.selected === action.id) return state;
      if (state.mode !== "active" && !resolved(state, action.id)) return state;
      const entry = getSylvainGuide(state, action.observations).lessons.find(({ lesson }) => lesson.id === action.id);
      return !entry || entry.status === "later" ? state : { ...state, mode: "active", selected: action.id };
    }
    case "skip": {
      if (state.mode !== "active") return state;
      const guide = getSylvainGuide(state, action.observations);
      return guide.current && !guide.replay && !guide.recovery ? { ...state, skipped: [...state.skipped, guide.current.id], selected: null } : state;
    }
    case "follow-lot": {
      if (state.mode !== "active") return state;
      const cycle = reconcileKqLoicCycle(state.cycle, action.evidence, true);
      if (!cycle) return state;
      const history = mergeKqLoicCycles([...(state.cycleHistory ?? []), ...(state.cycle ? [state.cycle] : []), cycle]);
      const prior = history.find(row => cycle.flowerId ? row.flowerId === cycle.flowerId : cycle.runId && row.runId === cycle.runId);
      return { ...state, cycle: prior ?? cycle, cycleHistory: history, selected: null,
        skipped:state.skipped.filter(id=>!isLoicCycleStep(id)) };
    }
    case "observe": {
      if (state.mode !== "active" || (state.selected && resolved(state, state.selected))) return state;
      const observedCycle = reconcileKqLoicCycle(state.cycle, action.observations.cycleEvidence);
      const observed = readLessonIds(action.observations.achieved);
      const steps = observed.filter(isLoicCycleStep).filter(id=>!observedCycle?.steps?.includes(id));
      const cycle = observedCycle && steps.length ? { ...observedCycle, steps:[...(observedCycle.steps ?? []), ...steps] } : observedCycle;
      const achieved = observed.filter(id => !state.completed.includes(id));
      if (!achieved.length && cycle === state.cycle) return state;
      if (!achieved.length && !steps.length) return { ...state, cycle };
      return {
        ...state,
        completed: [...state.completed, ...achieved],
        skipped: state.skipped.filter(id => !achieved.includes(id)),
        selected: state.selected && observed.includes(state.selected) ? null : state.selected,
        ...(cycle ? {cycle} : {}),
      };
    }
  }
}


/** Old completion flags still reflect the original evidence, never upgrades. */
export function loicLessonProofLabel(id: SylvainLessonId): "Vu" | "Fait dans ma partie" {
  return ["install","launch","harvest","transfer","sale"].includes(id) ? "Fait dans ma partie" : "Vu";
}


/** Converge proven steps between tabs without letting an old cursor mute a newer one. */
export function mergeLoicProofs(primary: SylvainState, other: SylvainState): SylvainState {
  const completed = [...new Set([...primary.completed,...other.completed])];
  const skipped = primary.skipped.filter(id=>!completed.includes(id));
  const history = mergeKqLoicCycles([...(primary.cycleHistory ?? []), ...(other.cycleHistory ?? []), ...(other.cycle ? [other.cycle] : [])]);
  const cycle = primary.cycle && other.cycle ? mergeKqLoicCycles([primary.cycle,other.cycle]).find(
    row=>!!(primary.cycle?.flowerId ? row.flowerId === primary.cycle.flowerId : primary.cycle?.runId && row.runId === primary.cycle.runId),
  ) ?? primary.cycle : primary.cycle;
  return { ...primary, completed, skipped, ...(cycle ? {cycle} : {}), ...(history.length ? {cycleHistory:history} : {}) };
}
