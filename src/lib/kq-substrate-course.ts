import type { CannabisReferenceArticle } from "./kanab-quest-cannabis-reference-types";
import type { HistorySource } from "./kanab-quest-school-history-types";

export const KQ_SUBSTRATE_COURSE_ID = "formation-preparer-substrat";
const physical = "substrat-heiskanen-1997";
const living = "substrat-inrae-solsvivants";
const phosphorus = "substrat-westmoreland-bugbee-2022";

export const KQ_SUBSTRATE_SOURCES: readonly HistorySource[] = [
  { id: physical, title: "L’eau et l’air dans huit substrats horticoles", author: "Juha Heiskanen", organization: "Acta Horticulturae", published: "1997",
    url: "https://doi.org/10.17660/ActaHortic.1997.450.33", verifiedAt: "2026-12-09", access: "abstract", documentKind: "Essai horticole",
    passage: "Le résumé distingue l’évolution de l’eau et de la porosité remplie d’air pendant le séchage de huit milieux.", limitation: "Mélanges précis de tourbe, perlite et sable ; ni recette de chanvre ni mesure du bac de Kanab Quest." },
  { id: living, title: "Sols vivants : comprendre les interactions dans les sols pour agir", author: "INRAE", organization: "Programme SolsVivants, INRAE et CNRS", published: "2026",
    url: "https://www.inrae.fr/actualites/sols-vivants-comprendre-interactions-sols-agir", verifiedAt: "2026-12-09", access: "official-page", documentKind: "Présentation d’un programme de recherche",
    passage: "Présentation du réseau d’interactions entre racines, microbes et faune du sol.", limitation: "Explique les rôles et les interactions ; ne valide ni une dose d’auxiliaires ni un gain chiffré." },
  { id: phosphorus, title: "Phosphore et rendement : ce que montre l’essai sur une variété riche en CBD", author: "F. Mitchell Westmoreland et Bruce Bugbee", organization: "Frontiers in Plant Science", published: "2022",
    url: "https://doi.org/10.3389/fpls.2022.1015652", verifiedAt: "2026-12-09", access: "abstract", documentKind: "Essai contrôlé",
    passage: "L’augmentation du phosphore n’a pas amélioré le rendement floral ni la concentration en cannabinoïdes dans cet essai.", limitation: "Une variété, en fertilisation liquide ; pas une recette de sol vivant ni une preuve contre tout apport de phosphore." },
];
export const KQ_SUBSTRATE_COURSE: CannabisReferenceArticle = {
  id: KQ_SUBSTRATE_COURSE_ID,
  topicId: "cultivation",
  title: "Préparer mon premier substrat",
  lead: "Le substrat, c’est le mélange qui accueille les racines. Pour ton premier bac, regarde trois choses : l’eau qu’il retient, l’air qu’il laisse passer et la réserve de nutriments.",
  image: { src: "/placard/school/soil/cutaway-v1.webp", alt: "", caption: "Illustration du sol et des racines." },
  diagram: { kind: "comparison", title: "Trois choses à lire séparément", afterSectionId: "choisir",
    nodes: [{ label: "Eau", detail: "Rétention et fréquence d’arrosage." }, { label: "Air", detail: "Place disponible pour l’air aux racines." },
      { label: "Réserve", detail: "Nutriments disponibles au fil des cultures dans le jeu." }],
    caption: "Deux mélanges peuvent retenir autant d’eau sans offrir la même aération ou la même réserve.", sourceIds: [physical, living] },
  sections: [
    { id: "capacite", title: "1. Respecte la capacité du bac", basis: "game", sourceIds: [], paragraphs: [
      "Dans le jeu, les ajouts prennent la place d’une partie du terreau. Un bac fictif de 250 L avec 30 L d’ajouts contient donc 220 L de terreau : 250 L au total, pas 280 L. C’est un exemple de calcul, pas une dose conseillée.",
      "Le mélangeur affiche les doses par m² et le volume du bac entier. Le biochar composté est compté en grammes dans ta réserve, mais le jeu déduit aussi la place qu’il occupe. L’eau d’arrosage est comptée à part.",
    ] },
    { id: "choisir", title: "2. Choisis l’ajout selon le besoin", sourceIds: [physical], paragraphs: [
      "Ta zone sèche vite ? Dans le jeu, la vermiculite peut aider à retenir l’eau. Mais pousser la rétention trop loin réduit la place pour l’air. Une zone qui reste déjà humide appelle plutôt une structure plus aérée, par exemple le mélange perlite–vermiculite du kit. Elle pourra alors demander plus d’arrosages.",
      "Tu cherches une meilleure réserve ? Le lombricompost agit sur la nutrition dans le jeu, pas comme un arrosage. Plus n’est pas toujours mieux. Pour commencer sans te compliquer la vie, le terreau seul est aussi disponible.",
    ] },
    { id: "comparer", title: "3. Compare avant de remplir", sourceIds: [living], paragraphs: [
      "Appuie sur « Comparer et chiffrer », garde ce mélange comme référence A, puis modifie un seul ajout. Compare la rétention, l’air aux racines, la réserve et le coût. À rétention similaire, le meilleur choix peut changer selon l’aération ou la réserve.",
      "La terre reste dans le bac entre deux cultures. Une réserve basse ou un couvert à renouveler se lisent dans la fiche du sol ; ils ne signifient pas qu’il faut remplacer tout le mélange.",
    ], details: { title: "Pourquoi plus d’engrais n’est pas toujours mieux", sourceIds: [phosphorus], paragraphs: [
      "Dans un essai sur une variété riche en CBD nourrie par solution liquide, davantage de phosphore n’a pas amélioré le rendement floral ni la concentration en cannabinoïdes. Ce résultat ne fixe pas la bonne dose dans un bac de sol vivant.",
    ] } },
  ],
  sourceIds: [physical, living, phosphorus],
  relatedArticleIds: [],
  glossaryIds: [],
  legacyPassages: [],
};
