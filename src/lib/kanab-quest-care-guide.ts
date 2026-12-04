type GuideSource = { label: string; url: string };
const nutrition = {
  label: "Cockson et coll. · étude sur le chanvre",
  url: "https://www.mdpi.com/2076-3417/9/20/4432",
};
const local = "Ne passe pas d’un plant à l’autre. Si plusieurs lots présentent les mêmes signes, cherche une condition qu’ils partagent.";
const nutritionCare = "Revoir le dernier apport avant d’en choisir un autre. Une nouvelle pousse saine est un meilleur indice d’amélioration qu’une ancienne tache.";
type GuideCard = {
  id: string;
  title: string;
  family: "Carences" | "Ravageurs et maladies" | "Autres causes";
  signs: string;
  distinguish: string;
  spread: string;
  play: string;
  source: GuideSource;
};
function deficiency(id: string, title: string, signs: string, distinguish: string): GuideCard {
  return { id, title, family: "Carences", signs, distinguish, spread: local, play: nutritionCare, source: nutrition };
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
    source: { label: "University of Minnesota Extension · plantes ornementales", url: "https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/yard-and-garden-problems/powdery-mildew-flower-garden" },
  },
  {
    id: "APHIDS", title: "Pucerons", family: "Ravageurs et maladies",
    signs: "De petits insectes se regroupent sur le feuillage ou les tiges. Une forte présence peut accompagner un jaunissement ou un flétrissement.",
    distinguish: "Cherche un groupe d’insectes sur le revers ou près d’une jeune pousse. Le jaunissement sans colonie visible peut venir d’autre chose.",
    spread: "Les colonies peuvent grossir rapidement. Des individus ailés peuvent gagner d’autres plantes.",
    play: "Regarder du côté de la protection biologique et surveiller les cultures proches. Un foyer maîtrisé ne redresse pas une feuille déjà déformée.",
    source: { label: "NC State Extension · puceron du chanvre", url: "https://content.ces.ncsu.edu/cannabis-aphid-in-industrial-hemp" },
  },
  {
    id: "MITES", title: "Tétranyques", family: "Ravageurs et maladies",
    signs: "Au début, la feuille se couvre de petits points clairs. Plus tard, de fins fils peuvent être visibles au revers ou entre les parties atteintes.",
    distinguish: "Inspecte le dessous des feuilles : le semis de petits points et les fils orientent vers les tétranyques. Des stries argentées ponctuées de noir orientent plutôt vers les thrips.",
    spread: "Un foyer peut gagner les plantes proches. Dans le jeu, la carte représente les zones exposées, pas la certitude qu’elles sont déjà touchées.",
    play: "Observer les zones voisines et comparer les catégories de protection biologique. Intervenir sur la pression ne répare pas les feuilles déjà abîmées.",
    source: { label: "UC IPM · horticulture et jardin", url: "https://ipm.ucanr.edu/home-and-landscape/spider-mites/" },
  },
  {
    id: "THRIPS", title: "Thrips", family: "Ravageurs et maladies",
    signs: "Des plages ou stries argentées se dessinent. De minuscules points foncés apparaissent parfois près des marques.",
    distinguish: "Regarde les jeunes pousses et le revers des feuilles. Des filaments et de multiples petites ponctuations claires sans stries évoquent plutôt les tétranyques.",
    spread: "Des adultes ailés peuvent passer à d’autres plantes. Les traces anciennes racontent où le ravageur s’est nourri, pas forcément où il est maintenant.",
    play: "Comparer les options de surveillance, de contention et de protection biologique. Les traces qui restent ne signifient pas à elles seules que le foyer est encore actif.",
    source: { label: "UC IPM · horticulture et jardin", url: "https://ipm.ucanr.edu/home-and-landscape/thrips/" },
  },
  {
    id: "ROOTS", title: "Stress des racines", family: "Autres causes",
    signs: "La croissance ralentit : la motte reste humide, mais la plante perd sa tenue ou jaunit.",
    distinguish: "Un feuillage qui tombe ne veut pas toujours dire « j’ai soif ». Compare l’état de la motte et le dernier arrosage avec une zone saine.",
    spread: local,
    play: "Inspecter l’état de l’eau et du support racinaire avant de dépenser un apport. Cette fiche concerne le manque d’air du support, pas une maladie des racines.",
    source: { label: "University of Minnesota Extension · asphyxie racinaire chez le blé", url: "https://extension.umn.edu/agriculture/crop-production/small-grains/wheat-flooding-and-waterlogging" },
  },
  {
    id: "SALTS", title: "Stress salin", family: "Autres causes",
    signs: "Les pointes et les bords brunissent. La plante peut flétrir malgré une motte humide.",
    distinguish: "Dans le jeu, cherche des dépôts clairs et compare l’historique des apports. Les bords bruns, seuls, n’excluent pas une carence en potassium.",
    spread: local,
    play: "Examiner les apports et l’eau avant d’en ajouter. Dans la simulation, un nouvel apport peut être inadapté, même si la plante paraît pâle.",
    source: { label: "University of Maryland Extension · plantes à fleurs", url: "https://www.extension.umd.edu/resource/excess-fertilizer-or-salt-damage-flowers" },
  },
  {
    id: "HEAT", title: "Stress thermique", family: "Autres causes",
    signs: "Les feuilles perdent temporairement leur tenue pendant un épisode chaud. Les parties les plus exposées peuvent rester abîmées.",
    distinguish: "Regarde si les signes suivent l’épisode chaud et où ils commencent. Vérifie aussi l’état de la motte avant de conclure à un manque d’eau.",
    spread: local,
    play: "Comparer les zones les plus exposées et les actions de gestion de l’ambiance proposées par le jeu. Surveiller la reprise après l’épisode.",
    source: { label: "University of Minnesota Extension · jardin et épisodes chauds", url: "https://extension.umn.edu/about/our-stories/news/yard-and-garden-news/keep-gardens-thriving-through-the-heat" },
  },
  {
    id: "VIRUS", title: "Infection virale suspectée", family: "Ravageurs et maladies",
    signs: "Croissance irrégulière ou motifs inhabituels sur les feuilles.",
    distinguish: "Les marques ne suffisent pas à confirmer une cause. Compare les indices d’un stress ou d’une carence et garde une hypothèse ouverte.",
    spread: "Le terme « virus » ne désigne pas un agent unique. La fiche de jeu ne permet pas de déduire une voie biologique précise.",
    play: "Suivre les nouvelles pousses avant de conclure. L’hygiène et la protection des autres lots ne sont pas un remède sur les tissus touchés.",
    source: { label: "Jarugula et coll. · observations distinctes sur le chanvre", url: "https://apsjournals.apsnet.org/doi/10.1094/PDIS-12-22-2981-PDN" },
  },
];

export function searchKqFieldGuide(query: string) {
  const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const words = normalize(query).match(/[a-z]+/g) ?? [];
  return fieldGuide.filter(entry => {
    const text = normalize([entry.title, entry.family, entry.signs, entry.distinguish].join(" "));
    return words.every(word => text.includes(word));
  });
}
