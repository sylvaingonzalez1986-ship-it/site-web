import type { FarmGuideDestination } from "./kanab-quest-guide-navigation";

export const LOIC_POINT_PATHS = [
  {
    id: "farm",
    title: "Entreprise",
    intro: "Fais grandir ta ferme, du premier semis à la vente.",
    detail: "À l’Entrepôt, équipe une zone, sème et prends soin de ton bac au fil des jours de jeu. Récolte, sèche et range ton lot avant de le vendre. La surface réellement cultivée, les ventes encaissées en jeu et ta réputation commerciale comptent dans le Général. Acheter du matériel ne donne pas de points à lui seul.",
    action: "Ouvrir l’Entrepôt",
    destination: { view: "workshop", section: "equipment" },
  },
  {
    id: "arena",
    title: "Duels",
    intro: "Joue tes six étapes en solo ; en classé, ton résultat affronte ceux des autres.",
    detail: "À la Table de dés, choisis ton Buddie et tes cartes, puis joue tes six étapes seul, à ton rythme. Entraînement : aucun effet sur le classement. Quand les inscriptions classées sont ouvertes, termine ta partie et inscris toi-même ton score avant la clôture affichée. Les adversaires n’ont pas besoin d’être connectés en même temps. Le tableau de l’Arène montre les verdicts et le classement des duels : il est distinct du Général.",
    action: "Visiter l’Arène",
    destination: { view: "competition" },
  },
  {
    id: "tasting",
    title: "Dégustations",
    intro: "Donne ton avis dans Mon Carnet sur une fleur admissible que tu as achetée cette saison.",
    detail: "Dans Mon Carnet, connecte-toi puis ouvre « Mes dégustations ». Choisis une fleur admissible achetée cette saison, rédige ton avis, relis-le et envoie-le. Un avis validé donne des points au Général une fois par fleur distincte, quelle que soit la note. L’avis validé est public sous ton pseudo. Ce Carnet est distinct du guide de Loïc.",
    action: "Ouvrir Mon Carnet",
    destination: { view: "notebook", href: "/arene/carnet/regular" },
  },
] as const satisfies readonly {
  id: string; title: string; intro: string; detail: string; action: string; destination: FarmGuideDestination;
}[];

export const SYLVAIN_INVITATION = {
  title: "Bienvenue chez toi !",
  body: "Développe ton entreprise, découvre les duels à l’Arène ou note tes fleurs dans Mon Carnet. Loïc te montre les premiers gestes de culture.",
  action: "Commencer ma culture",
  destinationLabel: "Aller à l’entrepôt",
};

const INITIAL_LESSONS = ["warehouse", "install", "prepare", "supplies", "launch", "next"] as const;
const CONTEXT_LESSONS = ["livingBed", "mulch", "coverage", "cleaning", "irrigation", "inputs", "care", "zones", "staff", "air", "camera",
  "alarm", "subscription", "harvest", "transfer", "drying", "storage", "trim", "processing", "encyclopedia", "arenaTable",
  "individualJury", "arenaBoard", "generalPoints", "commerce", "returnBed", "missions", "cards", "bank", "networks", "quarter"] as const;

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
    title: "Observer le sol vivant",
    instruction: "Ouvre la coupe et touche un habitant pour voir sa fiche.",
    body: "La coupe permet de voir ce qui se passe dans ton bac. Observer ou zoomer ne fait pas passer le temps de jeu.",
    action: "Repérer la coupe du bac", targets: ["living-bed"], destination: WAREHOUSE,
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
    title: "Vérifier l’irrigation",
    body: "Le panneau Irrigation indique quelles zones la centrale dessert. Si tu décides de préparer un mélange, vérifie la quantité, la couverture et les réserves, puis enregistre le mélange.",
    action: "Repérer la centrale et ses réserves", targets: ["irrigation"], destination: WAREHOUSE,
  },
  inputs: {
    title: "Comparer les réserves d’intrants",
    body: "Le registre montre le stock physique et ce qui est encore utilisable par une culture. Examine les réserves et le conditionnement avant d’acheter pour un prochain semis.",
    action: "Repérer le registre", targets: ["inputs"], destination: WAREHOUSE,
  },
  care: {
    title: "Examiner les signes",
    instruction: "Lis les signes de cette culture avant de décider si tu interviens.",
    body: "Lis les signes de cette culture. Dans un bac vivant, ouvre la coupe, puis Nutrition → Examiner la plante. Pour les autres supports, passe par Soins. Lire les signes ne coûte rien. Si un soin est en cours, attends son bilan.",
    action: "Repérer les signes", targets: ["care-signs", "cutaway-examine", "cutaway-care-menu", "care"], destination: CAMPAIGN,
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
    action: "Repérer les lots au Séchoir", targets: ["drying-register", "drying"], destination: { view:"workshop", section:"drying" },
  },
  transfer: {
    title: "Suivre le transfert au Stockage",
    instruction: "Vérifie le poids du lot et la place libre avant de le transférer.",
    body: "Le lot doit être sec et tenir entier au Stockage. Après confirmation, « Voir ce lot au Stockage » ouvre le lot reçu, pas toute la liste.",
    action: "Repérer ton lot et son état", targets: ["drying-receipt", "drying-register"], destination: { view:"workshop", section:"drying" },
  },
  storage: {
    title: "Vérifier la place et l’affinage",
    instruction: "Ouvre Détails du lot pour voir son contenant, la date et la suite.",
    body: "Dans Le Stockage, ouvre Détails du lot. Vérifie ce qui est protégé et ce qui reste à ranger. L’affinage continue pendant ton absence ; un lot affiné n’est pas forcément vendable si une autre étape reste à faire.",
    action: "Repérer les détails du lot", targets: ["storage-details", "storage-overview", "storage"], destination: { view:"workshop", section:"storage" },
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
    instruction: "Ouvre la Table de dés pour comparer les modes sans lancer de partie.",
    body: LOIC_POINT_PATHS[1].detail,
    action: "Repérer la Table de dés", targets: ["arena-table"], destination: { view: "competition" },
  },
  individualJury: {
    title: "Noter ce lot sans duel",
    body: "Au Stockage, sélectionne Jury individuel une fois le lot rangé, le trim terminé et l’affinage confirmé. Le reçu garde la note du même lot ; il n’utilise pas ta Fleur d’Arène.",
    action: "Repérer le jury du lot", targets: ["individual-jury", "storage"], destination: { view: "workshop", section: "storage" },
  },
  arenaBoard: {
    title: "Retrouver les résultats des duels",
    instruction: "Ouvre le Classement des duels depuis le tableau de l’Arène.",
    body: "Après les duels, le tableau montre les victoires et les confrontations. Deux manches gagnées sur trois donnent la victoire : la moyenne sur 10 ne décide pas à elle seule. Le classement regarde d’abord les victoires, puis le taux de victoire sur les sept derniers cycles. Tu peux consulter le tableau sans t’inscrire.",
    action: "Repérer le tableau de l’Arène", targets: ["arena-board"], destination: { view: "competition" },
  },
  generalPoints: {
    title: "Retrouver ses points au Général",
    instruction: "Ouvre « Mon rang et mes gains », puis « Mes points et le rang suivant » si le relevé est disponible.",
    body: "Le Général détaille les points du Carnet et de l’entreprise. Pour lire le classement des Duels, va au tableau de l’Arène. Le jury individuel note un lot de ton exploitation : ce n’est ni un duel classé ni un avis de dégustation.",
    action: "Repérer Mon rang et mes gains", targets: ["general-points", "general-rank"], destination: { view: "hub" },
  },
  commerce: {
    title: "Comparer les offres de vente",
    body: "Sélectionne un lot disponible dans Commerce. Compare les quantités, le montant net et le délai de chaque offre avant de confirmer une vente.",
    action: "Repérer les débouchés", targets: ["commerce-details", "commerce"], destination: { view: "market", section: "sales" },
  },
  returnBed: {
    title: "Revenir au bac après la première vente",
    body: "Le reçu indique la quantité vendue et le montant net. Une fois tout le lot vendu au grossiste, retourne au bac d’origine : le sol et ses habitants sont encore là. Regarde si le bac demande un amendement avant le nouveau semis.",
    action: "Repérer le retour au bac", targets: ["return-bed"], destination: { view:"market", section:"sales" },
  },
  missions: {
    title: "Choisir une mission",
    body: "Dans Mes missions, vérifie la durée, les conditions et la récompense d’une mission disponible. Consulte le temps restant avant de t’engager.",
    action: "Repérer les missions disponibles", targets: ["missions"], destination: { view: "missions" },
  },
  cards: {
    title: "Retrouver tes cartes",
    body: "La Maison des cartes réunit les packs disponibles et les albums. Regarde les Buddies que tu peux cultiver et les cartes Botte du Chanvrier que tu peux jouer pendant un cycle.",
    action: "Repérer les packs et les albums", targets: ["cards"], destination: { view: "shop" },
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
};

export type SylvainState = {
  mode: "invited" | "active" | "paused" | "off";
  completed: SylvainLessonId[];
  skipped: SylvainLessonId[];
  selected: SylvainLessonId | null;
};

type LessonStatus = "completed" | "skipped" | "available" | "later";
type SylvainAction =
  | { type: "start" | "pause" | "resume" | "off" | "follow" }
  | { type: "restore"; achieved: readonly string[] }
  | { type: "skip"; observations?: SylvainObservations }
  | { type: "select"; id: SylvainLessonId; observations: SylvainObservations }
  | { type: "observe"; observations: SylvainObservations };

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
    if (!saved || (saved.mode !== "active" && saved.mode !== "paused" && saved.mode !== "off")) return initialState();
    const completed = readLessonIds(saved.completed);
    return {
      mode: saved.mode,
      completed,
      skipped: readLessonIds(saved.skipped).filter(id => !completed.includes(id)),
      selected: isLessonId(saved.selected) ? saved.selected : null,
    };
  } catch {
    return initialState();
  }
}

export function writeSylvainState(storage: Pick<Storage, "setItem"> | null | undefined, accountId: string | null | undefined, state: SylvainState): boolean {
  if (!storage || !accountId) return false;
  try {
    storage.setItem(sylvainStorageKey(accountId), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function resolved(state: SylvainState, id: SylvainLessonId) {
  return state.completed.includes(id) || state.skipped.includes(id);
}

function nextInitialLesson(state: SylvainState, observations: SylvainObservations): SylvainLessonId | null {
  if (state.completed.includes("launch")) return resolved(state, "next") ? null : "next";
  return INITIAL_LESSONS.find(id => !resolved(state, id) && (id !== "next" || observations.relevant.includes(id))) ?? null;
}

export function getSylvainGuide(state: SylvainState, observations: SylvainObservations = EMPTY_OBSERVATIONS) {
  const initial = nextInitialLesson(state, observations);
  const launched = state.completed.includes("launch");
  const relevant = new Set(observations.relevant);
  const lessons = SYLVAIN_LESSONS.map(lesson => {
    let status: LessonStatus = "later";
    if (state.completed.includes(lesson.id)) status = "completed";
    else if (state.skipped.includes(lesson.id)) status = "skipped";
    else if (lesson.id === initial || lesson.id === state.selected || relevant.has(lesson.id)
      || (launched && lesson.kind === "initial")) status = "available";
    return { lesson, status };
  });
  const contextual = lessons.find(entry => entry.lesson.kind === "context" && entry.status === "available" && relevant.has(entry.lesson.id))?.lesson.id;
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
    case "observe": {
      if (state.mode !== "active" || (state.selected && resolved(state, state.selected))) return state;
      const achieved = readLessonIds(action.observations.achieved).filter(id => !state.completed.includes(id));
      if (!achieved.length) return state;
      return {
        ...state,
        completed: [...state.completed, ...achieved],
        skipped: state.skipped.filter(id => !achieved.includes(id)),
        selected: state.selected && achieved.includes(state.selected) ? null : state.selected,
      };
    }
  }
}
