import type { CannabisReferenceArticle } from "./kanab-quest-cannabis-reference-types";
import type { HistorySource } from "./kanab-quest-school-history-types";
import { KQ_SUBSTRATE_COURSE_ID } from "./kq-substrate-course";

export const KQ_IRRIGATION_COURSE_ID = "formation-arroser-nourrir-attendre";
const wetting = "irrigation-kandelous-2011";
const aeration = "irrigation-heiskanen-1997";
const nutrients = "irrigation-westmoreland-bugbee-2022";

export const KQ_IRRIGATION_SOURCES: readonly HistorySource[] = [
  { id: wetting, title: "Répartition de l’eau entre deux goutteurs enterrés", author: "M. M. Kandelous et coll.", organization: "Soil Science Society of America Journal", published: "2011",
    url: "https://doi.org/10.2136/sssaj2010.0181", verifiedAt: "2026-12-09", access: "abstract", documentKind: "Essais de terrain et simulations",
    passage: "Répartition de la teneur en eau lorsque les zones mouillées par deux goutteurs voisins commencent à se rejoindre.",
    limitation: "Goutte-à-goutte enterré et conditions d’essai précises ; ne valide ni une cible en % ni un volume pour un bac du jeu." },
  { id: aeration, title: "Eau et air dans huit substrats horticoles", author: "Juha Heiskanen", organization: "Acta Horticulturae", published: "1997",
    url: "https://doi.org/10.17660/ActaHortic.1997.450.33", verifiedAt: "2026-12-09", access: "abstract", documentKind: "Essai horticole",
    passage: "Teneur en eau et porosité remplie d’air mesurées pendant le séchage de plusieurs substrats.",
    limitation: "Mélanges de tourbe, perlite et sable, avec et sans jeunes pins ; le résultat n’établit pas de seuil pour le chanvre." },
  { id: nutrients, title: "Phosphore, rendement et concentration en cannabinoïdes", author: "F. Mitchell Westmoreland et Bruce Bugbee", organization: "Frontiers in Plant Science", published: "2022",
    url: "https://doi.org/10.3389/fpls.2022.1015652", verifiedAt: "2026-12-09", access: "full-text", documentKind: "Essai contrôlé",
    passage: "Les auteurs n’observent pas de gain de rendement ni de concentration en cannabinoïdes quand ils augmentent le phosphore dans leur essai.",
    limitation: "Une variété riche en CBD en fertilisation liquide ; aucune validation d’un intrant vendu dans le jeu ni d’une dose universelle." },
];

export const KQ_IRRIGATION_COURSE: CannabisReferenceArticle = {
  id: KQ_IRRIGATION_COURSE_ID, topicId: "cultivation", title: "Arroser, nourrir ou attendre ?",
  lead: "Lis l’eau et la nutrition séparément. Un bac peut avoir besoin d’eau sans avoir besoin d’intrant. Avant d’agir, regarde si quelque chose est déjà prévu pour ce bac.",
  image: { src: "/placard/school/cultivation/greenhouse-v1.webp", alt: "", caption: "Illustration du rayon Culture, sol et nutrition." },
  diagram: { kind: "sequence", title: "Trois vérifications avant de lancer un soin", afterSectionId: "agir",
    nodes: [{ label: "Lis l’eau", detail: "Niveau actuel ≠ cible." }, { label: "Vérifie le prochain passage", detail: "Déjà prévu ? Pas de doublon." },
      { label: "Lis la nutrition à part", detail: "Un apport à prévoir n’est pas une carence." }],
    caption: "Grille de lecture du jeu. L’eau et la nutrition ne se remplacent pas.", sourceIds: [] },
  sections: [
    { id: "lire-eau", title: "Lire l’eau et sa cible", basis: "game", sourceIds: [], paragraphs: [
      "Dans le jeu, « Eau du bac » est le niveau simulé maintenant. « Eau visée après arrosage » est le réglage pour les prochains passages. Modifier la cible ne verse rien ; les litres affichés au devis sont le volume d’eau à apporter. Ce ne sont ni l’humidité de l’air, ni des litres par point de pourcentage.",
    ] },
    { id: "agir", title: "Arroser ou attendre ?", sourceIds: [wetting, aeration], paragraphs: [
      "Si le bac a besoin d’eau, vérifie les passages prévus. Tu peux arroser à la main ou planifier un passage si personne ne s’en occupe déjà.",
      "Dans le jeu, les ollas ralentissent le dessèchement du bac tant qu’elles contiennent de l’eau. La pose laisse la réserve vide. Dans Aménager, ouvre Ollas pour la remplir. Compte 30 minutes de travail par remplissage de la zone. L’humidité du sol reste la même au moment du remplissage.",
      "Si le jeu indique assez d’eau, attends. S’il indique « Trop humide », regarde le drainage plutôt que d’ajouter de l’eau : un milieu humide peut manquer d’air.",
    ] },
    { id: "lire-nutrition", title: "Nourrir de façon ciblée", sourceIds: [nutrients], paragraphs: [
      "« Apport à prévoir » signifie qu’un apport est possible à ce stade ; ce n’est ni le nom d’une carence, ni une preuve que plus de produit aidera. « Apport récent » indique un geste déjà fait : regarde son suivi avant de recommencer.",
      "Dans le jeu, vérifie le bac, le stock, la dose et le délai avant de confirmer. Si tu vois des marques ou un ralentissement inexpliqué, ouvre Santé pour examiner les indices : l’arrosage ou l’engrais ne remplacent pas cette enquête.",
    ] },
  ],
  sourceIds: [wetting, aeration, nutrients], relatedArticleIds: [KQ_SUBSTRATE_COURSE_ID], glossaryIds: [], legacyPassages: [],
};
