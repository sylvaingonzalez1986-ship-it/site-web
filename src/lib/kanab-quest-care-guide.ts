type GuideSource = { label: string; url: string };
const nutrition = {
  label: "University of Missouri Extension · repères nutritionnels des plantes",
  url: "https://ipm.missouri.edu/meg/2011/6/Diagnosing-Nutrient-Deficiencies/",
};
const local = "Ne passe pas d’un plant à l’autre. Si plusieurs lots présentent les mêmes signes, cherche une condition qu’ils partagent.";
const nutritionCare = "Compare les apports et l’état de l’eau avant de choisir une correction nutritionnelle. Juge la reprise sur les nouvelles pousses, pas sur la disparition d’une ancienne tache.";
type GuideCard = {
  id: string;
  title: string;
  family: "Carences" | "Ravageurs et maladies" | "Autres causes";
  signs: string;
  distinguish: string;
  spread: string;
  play: string;
  source: GuideSource;
  watch: string;
};
function deficiency(id: string, title: string, signs: string, distinguish: string): GuideCard {
  return { id, title, family: "Carences", signs, distinguish, spread: local, play: nutritionCare, source: nutrition,
    watch: "Surveille où apparaissent les prochaines marques et note ce qui a changé dans l’environnement commun à plusieurs lots.",
  };
}
const fieldGuide: readonly GuideCard[] = [
  deficiency("NITROGEN", "Carence en azote", "Les feuilles anciennes pâlissent assez uniformément. La croissance peut ralentir.", "Compare une feuille ancienne et une jeune. Si les nervures restent nettement plus vertes que le reste de la feuille ancienne, regarde aussi la fiche du magnésium."),
  deficiency("CALCIUM", "Carence en calcium", "Dans le jeu, les jeunes feuilles se déforment d’abord. Des parties peuvent brunir au fil de l’épisode.", "Compare les nouvelles pousses. Une déformation accompagnée de stries argentées et de points sombres évoque plutôt un ravageur."),
  deficiency("IRON", "Carence en fer", "Les plus jeunes feuilles pâlissent entre les nervures, qui restent plus vertes.", "Le jeu retient l’âge du feuillage : le départ sur les jeunes feuilles permet de distinguer ce cas du magnésium, qui commence plus bas."),
  deficiency("MAGNESIUM", "Carence en magnésium", "Sur les feuilles anciennes, le tissu entre les nervures pâlit alors que celles-ci restent vertes.", "Vérifie si les premières feuilles touchées sont anciennes. Le fer peut donner une carte de nervures semblable, mais sur les jeunes feuilles dans le jeu."),
  deficiency("PHOSPHORUS", "Carence en phosphore", "La pousse ralentit et des zones abîmées apparaissent sur des feuilles anciennes.", "Le ralentissement seul ne suffit pas. Compare les feuilles les plus touchées et l’état de la motte : une motte qui reste détrempée est un indice en faveur d’un stress des racines."),
  deficiency("POTASSIUM", "Carence en potassium", "Les marques commencent au bord des feuilles anciennes et s’étendent vers l’intérieur.", "Des bords brunis peuvent aussi suivre un excès d’apports. Regarde si le jeu signale des dépôts clairs ou un flétrissement malgré l’humidité."),
  {
    id: "MILDEW", title: "Oïdium", family: "Ravageurs et maladies",
    signs: "De petites taches blanches et poudreuses apparaissent à la surface. Elles peuvent se rejoindre en plaques.",
    distinguish: "La poudre est en surface, contrairement à un pâlissement dans la feuille. Les filaments de tétranyques tendent plutôt de fins fils entre les parties atteintes.",
    spread: "Les spores peuvent être emportées par l’air jusqu’aux plantes voisines. Un dépôt blanc n’est pas à lui seul un diagnostic.",
    play: "Inspecter les voisines et regarder les actions de gestion du climat. Contrôler le foyer n’efface pas les marques déjà observées.",
    watch: "Compare une feuille déjà marquée et une voisine saine. Des plaques qui gagnent du terrain sont plus parlantes qu’une tache isolée.",
    source: { label: "University of Minnesota Extension · plantes ornementales", url: "https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/yard-and-garden-problems/powdery-mildew-flower-garden" },
  },
  {
    id: "APHIDS", title: "Pucerons", family: "Ravageurs et maladies",
    signs: "De petits insectes se regroupent sur le feuillage ou les tiges. Une forte présence peut accompagner un jaunissement ou un flétrissement.",
    distinguish: "Cherche un groupe d’insectes sur le revers ou près d’une jeune pousse. Le jaunissement sans colonie visible peut venir d’autre chose.",
    spread: "Les colonies peuvent grossir rapidement. Des individus ailés peuvent gagner d’autres plantes.",
    play: "Regarder du côté de la protection biologique et surveiller les cultures proches. Un foyer maîtrisé ne redresse pas une feuille déjà déformée.",
    watch: "Vérifie si des groupes se reforment sur les jeunes pousses. Dans le jeu, isoler la zone protège ses voisines sans retirer les dégâts déjà présents.",
    source: { label: "UC IPM · horticulture et jardin", url: "https://ipm.ucanr.edu/home-and-landscape/aphids/" },
  },
  {
    id: "MITES", title: "Tétranyques", family: "Ravageurs et maladies",
    signs: "Au début, la feuille se couvre de petits points clairs. Plus tard, de fins fils peuvent être visibles au revers ou entre les parties atteintes.",
    distinguish: "Inspecte le dessous des feuilles : le semis de petits points et les fils orientent vers les tétranyques. Des stries argentées ponctuées de noir orientent plutôt vers les thrips.",
    spread: "Un foyer peut gagner les plantes proches. Dans le jeu, la carte représente les zones exposées, pas la certitude qu’elles sont déjà touchées.",
    play: "Observer les zones voisines et comparer les catégories de protection biologique. Intervenir sur la pression ne répare pas les feuilles déjà abîmées.",
    watch: "Compare l’apparition des points sur les nouvelles feuilles et la présence de points mobiles. Un foyer affaibli peut encore repartir.",
    source: { label: "UC IPM · horticulture et jardin", url: "https://ipm.ucanr.edu/home-and-landscape/spider-mites/" },
  },
  {
    id: "THRIPS", title: "Thrips", family: "Ravageurs et maladies",
    signs: "Des plages ou stries argentées se dessinent. De minuscules points foncés apparaissent parfois près des marques.",
    distinguish: "Regarde les jeunes pousses et le revers des feuilles. Des filaments et de multiples petites ponctuations claires sans stries évoquent plutôt les tétranyques.",
    spread: "Des adultes ailés peuvent passer à d’autres plantes. Les traces anciennes racontent où le ravageur s’est nourri, pas forcément où il est maintenant.",
    play: "Comparer les options de surveillance, de contention et de protection biologique. Les traces qui restent ne signifient pas à elles seules que le foyer est encore actif.",
    watch: "Regarde si les nouvelles feuilles portent des stries. Une mesure de contention peut protéger les voisines sans réduire beaucoup le foyer installé.",
    source: { label: "UC IPM · horticulture et jardin", url: "https://ipm.ucanr.edu/home-and-landscape/thrips/" },
  },
  {
    id: "SCIARIDS", title: "Sciarides", family: "Ravageurs et maladies",
    signs: "De petits moucherons sombres restent près du bac. Ce sont les larves dans le substrat qui peuvent abîmer les jeunes racines.",
    distinguish: "Un moucheron seul ne confirme pas le foyer. Compare la surface du substrat et les traces sur les racines. Des stries argentées sur les feuilles évoquent plutôt les thrips.",
    spread: "Dans le jeu, un foyer installé peut gagner un bac voisin. Une case signalée à proximité n’est pas forcément déjà touchée.",
    play: "Inspecte le bac avant de choisir un produit. Dans le jeu, isoler limite le passage au bac voisin, mais ne traite pas les larves. Si les indices concordent, cherche un auxiliaire qui cible les larves du sol.",
    watch: "Compare les nouvelles observations dans les deux bacs. Pas de nouveau foyer à côté ne veut pas dire que le premier est guéri.",
    source: { label: "Cloyd et Dickinson · étude en cage de serre", url: "https://pubmed.ncbi.nlm.nih.gov/15154474/" },
  },
  {
    id: "ROOTS", title: "Stress des racines", family: "Autres causes",
    signs: "La croissance ralentit : la motte reste humide, mais la plante perd sa tenue ou jaunit.",
    distinguish: "Un feuillage qui tombe ne veut pas toujours dire « j’ai soif ». Compare l’état de la motte et le dernier arrosage avec une zone saine.",
    spread: local,
    play: "Inspecter l’état de l’eau et du support racinaire avant de dépenser un apport. Cette fiche concerne le manque d’air du support, pas une maladie des racines.",
    watch: "Observe si la tenue des feuilles s’améliore sans changer de nouveau les apports. Plusieurs mottes humides peuvent signaler un problème partagé, pas une contagion.",
    source: { label: "Virginia Cooperative Extension · diagnostic des plantes", url: "https://www.pubs.ext.vt.edu/426/426-714/426-714.html" },
  },
  {
    id: "SALTS", title: "Stress salin", family: "Autres causes",
    signs: "Les pointes et les bords brunissent. La plante peut flétrir malgré une motte humide.",
    distinguish: "Dans le jeu, cherche des dépôts clairs et compare l’historique des apports. Les bords bruns, seuls, n’excluent pas une carence en potassium.",
    spread: local,
    play: "Examiner les apports et l’eau avant d’en ajouter. Dans la simulation, un nouvel apport peut être inadapté, même si la plante paraît pâle.",
    watch: "Note si les nouvelles pointes restent saines et si de nouveaux dépôts apparaissent. Une bordure desséchée ne reverdit pas.",
    source: { label: "UC IPM · troubles des plantes d’intérieur", url: "https://ipm.ucanr.edu/home-and-landscape/houseplant-problems/" },
  },
  {
    id: "HEAT", title: "Stress thermique", family: "Autres causes",
    signs: "Les feuilles perdent temporairement leur tenue pendant un épisode chaud. Les parties les plus exposées peuvent rester abîmées.",
    distinguish: "Regarde si les signes suivent l’épisode chaud et où ils commencent. Vérifie aussi l’état de la motte avant de conclure à un manque d’eau.",
    spread: local,
    play: "Comparer les zones les plus exposées et les actions de gestion de l’ambiance proposées par le jeu. Surveiller la reprise après l’épisode.",
    watch: "Observe la tenue des feuilles après le retour à une ambiance plus calme. Les parties déjà abîmées peuvent rester marquées.",
    source: { label: "Virginia Cooperative Extension · diagnostic des plantes", url: "https://www.pubs.ext.vt.edu/426/426-714/426-714.html" },
  },
  {
    id: "VIRUS", title: "Infection virale suspectée", family: "Ravageurs et maladies",
    signs: "Croissance irrégulière ou motifs inhabituels sur les feuilles.",
    distinguish: "Les marques ne suffisent pas à confirmer une cause. Compare les indices d’un stress ou d’une carence et garde une hypothèse ouverte.",
    spread: "Certains agents passent lors des manipulations ; ce n’est pas vrai de tous. Le jeu simplifie ce cas en une exposition liée aux outils.",
    play: "Suivre les nouvelles pousses avant de conclure. L’hygiène et la protection des autres lots ne sont pas un remède sur les tissus touchés.",
    watch: "Dans le jeu, la contention protège les cultures exposées. Si les nouvelles pousses restent irrégulières, ne confonds pas cette protection avec une guérison.",
    source: { label: "UC IPM · viroses des plantes ornementales", url: "https://ipm.ucanr.edu/agriculture/floriculture-and-ornamental-nurseries/viruses-and-viroid-diseases/" },
  },
];

// Vocabulaire du joueur : ni codes de produits ni table des remèdes.
const observedWords: Record<string, string> = {
  NITROGEN: "jaune uniforme feuilles du bas vieilles âgées",
  CALCIUM: "jeune pousse tordue déformation feuilles récentes",
  IRON: "jeunes feuilles nervures vertes entre les nervures chlorose",
  MAGNESIUM: "vieilles feuilles du bas âgées nervures vertes entre les nervures chlorose",
  PHOSPHORUS: "croissance lente retard feuilles du bas âgées vieilles",
  POTASSIUM: "vieilles feuilles du bas âgées bords brunis bords secs",
  MILDEW: "tache blanche taches blanches poudre duvet dépôt blanc toile fil",
  APHIDS: "petites bêtes collantes miellat colonie dessous dessous de feuille",
  MITES: "araignée points pâles ponctuations fil toile toiles dessous de feuille",
  THRIPS: "insecte mince rayure argent point noir dessous de feuille",
  SCIARIDS: "moucheron noir sombre larves larve sol humide terreau racines jeunes substrat",
  ROOTS: "substrat détrempé rameau mou manque air eau humide flétrit tombe feuilles qui tombent",
  SALTS: "bord feuille sec pointes brûlées cristaux dépôts excès flétrit",
  HEAT: "canicule coup de chaud feuilles molles flétrit feuilles tombantes tombent",
  VIRUS: "feuille tordue pousse déformée motif mosaïque croissance irrégulière",
};

const searchStopWords = new Set("a ai au aux c ce ces comme d dans de des du en et il ils j je la le les l mes mon ne on ont ou par pas que qui s se sur un une".split(" "));
const wordsIn = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "")
  .toLowerCase().replace(/œ/g, "oe").match(/[a-z]+/g) ?? [];
const singular = (word: string) => word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;

const fieldIndex = fieldGuide.map(entry => ({
  entry,
  words: new Set(wordsIn([entry.title, entry.family, entry.signs, entry.distinguish, observedWords[entry.id]].join(" ")).map(singular)),
}));

// Preserve the same symptom matches when a player switches language mid-search.
const clueAliases = new Map([
  ["green veins", "nervures vertes"], ["silver streaks", "stries argentées"],
  ["white spots", "taches blanches"], ["drooping leaves", "feuilles qui tombent"],
]);

export function searchKqFieldGuide(query: string, { requireClue = false, translate }: { requireClue?: boolean; translate?: (text: string) => string } = {}) {
  const source = clueAliases.get(query.trim().toLowerCase()) ?? query;
  const words = [...new Set(wordsIn(source).filter(word => !searchStopWords.has(word)).map(singular))];
  if (!words.length && requireClue) return [];
  const pool = translate ? fieldIndex.map(({ entry, words }) => ({
    entry,
    words: new Set([...words, ...wordsIn([entry.title, entry.family, entry.signs, entry.distinguish, observedWords[entry.id]].map(translate).join(" ")).map(singular)]),
  })) : fieldIndex;
  const exact = pool.filter(({ words: index }) => words.every(word => index.has(word)));
  if (exact.length || !words.length) return exact.map(({ entry }) => entry);
  return pool.filter(({ words: index }) => words.every(word =>
    index.has(word) || (word.length >= 4 && [...index].some(candidate => candidate.startsWith(word))),
  )).map(({ entry }) => entry);
}
