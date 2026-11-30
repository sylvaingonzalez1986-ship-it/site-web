import type { CannabisReferenceArticle } from './kanab-quest-cannabis-reference-types';
import type { HistorySource } from './kanab-quest-school-history-types';

export const FORMATION_FIBRES = 'formation-fibres-cordage';
export const FORMATION_AROMA = 'formation-lire-une-odeur';
export const FORMATION_BOTANY = 'formation-observer-une-feuille';

export const formationSource = {
  stem: 'formation-amarasinghe-tiges', rope: 'formation-rmg-aaa2086', dock: 'formation-rmg-p63383ct', ropewalk: 'formation-nps-corderie',
  aroma: 'formation-isaacson-lexique', sulfur: 'formation-oswald-soufres', potency: 'formation-gilbert-perception',
  leaf: 'formation-hesami-feuilles', shape: 'formation-balant-formes', herbarium: 'formation-kew-k001039632',
  achene: 'formation-gargiulo-akene', roots: 'formation-amaducci-racines', mold: 'formation-punja-levures-moisissures',
} as const;

function source(id: string, title: string, author: string, organization: string, published: string, url: string,
  access: HistorySource['access'], passage: string, limitation: string): HistorySource {
  return { id, title, author, organization, published, url, access, passage, limitation,
    verifiedAt: '2026-11-26', documentKind: access === 'catalogue' ? 'Notice de collection' : access === 'official-page' ? 'Documentation patrimoniale' : 'Article de recherche' };
}

export const FORMATION_SOURCES: readonly HistorySource[] = [
  source(formationSource.stem, 'The morphological and anatomical variability of the stems of an industrial hemp collection and the properties of its fibres', 'Prabha Amarasinghe et al.', 'Heliyon', '2022', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9043397/', 'full-text', 'Méthodes, coupes des entre-nœuds, essais de traction et tableau 3 de colorimétrie.', 'Les profils et propriétés mesurés concernent une collection et des points de prélèvement définis.'),
  source(formationSource.rope, 'A short piece of three-strand hemp rope', 'National Maritime Museum', 'Royal Museums Greenwich', 'Objet catalogué vers 1845', 'https://www.rmg.co.uk/collections/objects/rmgc-object-2085', 'catalogue', 'AAA2086. Matériau, dimensions, don et incertitudes de provenance.', 'Le catalogue mentionne deux pistes pour la collecte. Le fragment ne documente pas l’origine agricole du chanvre.'),
  source(formationSource.ropewalk, 'Ropemaking at the Charlestown Navy Yard', 'National Park Service', 'Boston National Historical Park', '2021', 'https://home.nps.gov/articles/000/cny-ropemaking.htm', 'official-page', 'Étapes d’assemblage par torsions opposées dans la corderie de Charlestown.', 'Documentation de cet atelier. Elle ne permet pas d’attribuer le fragment AAA2086 à une corderie.'),
  source(formationSource.dock, 'Two men working on an hemp mooring rope outside the R. & H. Green & Silley Weir rope section building', 'National Maritime Museum', 'Royal Museums Greenwich', 'Octobre 1965', 'https://www.rmg.co.uk/collections/objects/rmgc-object-1176008', 'catalogue', 'P63383CT. Support photographique, sujet et date de prise de vue.', 'La notice décrit une scène à Londres. Le champ matériau décrit le support photographique.'),
  source(formationSource.aroma, 'Beyond potency: A proposed lexicon for sensory differentiation of Cannabis sativa L. aroma', 'Solomon E. Isaacson et al.', 'PLOS ONE', '2025', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12539713/', 'full-text', 'Tableau 1, méthodes sensorielles et discussion des profils aromatiques.', 'Les associations observées dépendent des échantillons et du panel étudiés.'),
  source(formationSource.sulfur, 'Identification of a New Family of Prenylated Volatile Sulfur Compounds in Cannabis Revealed by Comprehensive Two-Dimensional Gas Chromatography', 'Iain W. H. Oswald et al.', 'ACS Omega', '2021', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8638000/', 'full-text', 'Analyse de composés volatils soufrés dans les échantillons examinés.', 'L’étude établit une présence et des associations dans son propre ensemble d’échantillons.'),
  source(formationSource.potency, 'Consumer perceptions of strain differences in Cannabis aroma', 'Avery N. Gilbert et Joseph A. DiVerdi', 'PLOS ONE', '2018', 'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0192247', 'full-text', 'Résultats de la section « THC concentration », cas G13-1 et G13-2, et discussion de la puissance olfactive perçue.', 'Le résultat porte sur les participants et les échantillons de cette expérience.'),
  source(formationSource.leaf, 'Morphological Characterization of Cannabis sativa L. Throughout Its Complete Life Cycle', 'Mohsen Hesami, Marco Pepe et Andrew Maxwell Phineas Jones', 'Plants', '2023', 'https://www.mdpi.com/2223-7747/12/20/3646', 'full-text', 'Section 2.1 et figures 1–2. Organes, nombre de folioles et position sur la tige.', 'La série de feuilles illustrée est celle du cultivar White Widow dans les conditions de l’étude.'),
  source(formationSource.shape, 'Intra-leaf modeling of Cannabis leaflet shape produces leaf models that predict genetic and developmental identities', 'Manica Balant et al.', 'New Phytologist', '2024', 'https://doi.org/10.1111/nph.19817', 'full-text', 'Prélèvements le long de l’axe principal, sélection des feuilles et discussion des modèles.', 'La portée d’un modèle dépend des données d’apprentissage et de validation. Une feuille isolée ne suffit pas à transposer les résultats.'),
  source(formationSource.herbarium, 'Herbarium specimen K001039632', 'Royal Botanic Gardens, Kew', 'Kew Data Portal', '', 'https://records.data.kew.org/occurrences/96cb63ef-e4e5-4397-9288-ed6991fb2ce0?lang=en-US', 'catalogue', 'Image, numéro de catalogue, statut de spécimen préservé et identification à l’espèce.', 'Le nom d’espèce du catalogue ne renseigne pas la teneur en molécules du spécimen.'),
  source(formationSource.achene, 'Morphometric Characterization of Hemp Achene and Leaf Trichomes Based on X-Ray Micro-CT', 'Laura Gargiulo, Sabrina Maria Marsala et Giacomo Mele', 'Foods', '2026', 'https://www.mdpi.com/2304-8158/15/13/2287', 'full-text', 'Sections 3.1–3.2 et figures 1 à 5. Anatomie de l’akène et surfaces foliaires.', 'La figure 3 décrit un akène choisi comme exemple et exprime des volumes plutôt que des masses ou des teneurs.'),
  source(formationSource.roots, 'Characterisation of hemp (Cannabis sativa L.) roots under different growing conditions', 'Stefano Amaducci et al.', 'Plant and Soil', '2008', 'https://www.votehemp.com/wp-content/uploads/2018/09/Characterisation_of_hemp_Cannabis_sativa_roots_under_different_growing_conditions.pdf', 'full-text', 'Introduction, résultats et figure 3. Densité de longueur racinaire selon la profondeur du sol.', 'Essai de deux ans en Italie du Nord. Les profondeurs observées n’établissent pas la profondeur maximale de l’espèce.'),
  source(formationSource.mold, 'Total yeast and mold levels in high THC-containing cannabis inflorescences', 'Zamir K. Punja et al.', 'Frontiers in Microbiology', '2023', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10294073/', 'full-text', 'Introduction et résultats. Comptage total de colonies et identification de certains organismes.', 'Un comptage global dépend de la méthode et ne fournit pas à lui seul la liste des espèces.'),
];

const { stem, rope, dock, aroma, sulfur, potency, leaf, shape, herbarium, achene, roots, mold, ropewalk } = formationSource;

export const FORMATION_ARTICLES: readonly CannabisReferenceArticle[] = [
  {
    id: FORMATION_FIBRES, topicId: 'history', title: 'Du chanvre au cordage',
    lead: 'Regarde le relief d’une corde toronnée. On peut suivre du doigt la spirale d’un toron. Pour remonter jusqu’à la plante, il faut repérer les fibres dans la tige, puis comprendre comment les fils s’assemblent.',
    image: { src: '/placard/school/course-history-v1.webp', alt: '', caption: 'Illustration du rayon Histoire.' },
    sections: [
      { id: 'coupe-de-la-tige', title: 'Où se trouvent les fibres ?', sourceIds: [stem], paragraphs: [
        'Imagine une tige coupée en travers. Vers le bord, les faisceaux de fibres libériennes se situent dans un tissu appelé phloème. Le xylème forme la partie ligneuse plus intérieure. Les fragments du cœur ligneux sont appelés chènevotte quand on sépare ces deux fractions.',
        'Les coupes étudiées par Amarasinghe et ses collègues montrent que les fibres et la portion ligneuse varient entre la base et le haut de la tige. Sur la tige, chaque niveau où s’attachent les feuilles s’appelle un nœud. Pour comparer deux plants, note l’entre-nœud prélevé, le tronçon entre deux nœuds successifs.',
        'Imagine deux poignées de fibres de même masse. Pour savoir laquelle tient le mieux quand on tire dans des conditions identiques, il faut mesurer la traction, l’effort qui tire sur la fibre. La pesée renseigne sur la quantité de matière. Un essai de traction renseigne sur sa résistance.',
        'Si on cherche la fibre la plus claire, on prend un autre instrument, le colorimètre. Dans le tableau 3 de l’étude, la colonne L* indique la clarté. Plus L* est élevé, plus l’échantillon est clair. La nuance jaune ou bleue est décrite dans une autre colonne.',
      ] },
      { id: 'fragment-aaa2086', title: 'Un fragment à Greenwich', sourceIds: [rope, ropewalk], paragraphs: [
        'Des fils enroulés ensemble forment un toron. Pour obtenir une corde dans la corderie de Charlestown, on enroulait les torons entre eux dans le sens opposé à celui de leurs fils. Cette alternance aide à empêcher la corde de se défaire. La spirale d’un toron reste visible à la surface de la corde.',
        'À Greenwich, le musée conserve sous le numéro AAA2086 un fragment en chanvre à trois torons. Il le date de 1845 et le rattache à la dernière expédition de John Franklin. Il a gardé la trace du don par Sophia Cracroft en 1892.',
        'La collecte reste incertaine. Un catalogue de 1913 attribue la découverte à l’expédition de recherche menée par McClintock. La liste qu’il a dressée des objets rapportés n’inclut pas ce fragment. La notice actuelle évoque aussi une collecte possible par E. A. Inglefield. Tu peux écrire « chanvre, trois torons » sur la légende de l’objet et préciser séparément l’incertitude sur la collecte.',
      ] },
      { id: 'photographie-du-quai', title: 'Ce que le musée a conservé', sourceIds: [dock], paragraphs: [
        'Une autre notice, P63383CT, décrit deux ouvriers qui travaillent un cordage d’amarrage en chanvre sur un quai londonien, en octobre 1965. L’objet conservé dans ce dossier est une photographie. La mention « polyester » concerne son support. Le chanvre est le matériau du cordage représenté.',
      ] },
      { id: 'sous-la-tige', title: 'Sous la tige', sourceIds: [roots], paragraphs: [
        'Sur la tige, il fallait comparer des coupes à des positions équivalentes. Sous terre, le même geste consiste à comparer des prélèvements de sol à profondeur égale.',
      ], details: { title: 'Prolongement sur les racines', sourceIds: [roots], paragraphs: [
        'Pour décrire leur répartition, Amaducci et ses collègues ont mesuré une longueur de racines par volume de sol, en centimètres par centimètre cube. Dans cet essai, la densité de longueur était la plus forte dans les dix premiers centimètres. Des racines ont aussi été relevées bien plus bas.',
        'L’essai a retrouvé des racines jusqu’à 130 cm une année et jusqu’à 200 cm l’autre. Pour rapprocher deux relevés, aligne leurs tranches de profondeur, leurs unités et leurs méthodes.',
      ] } },
    ],
    diagram: { kind: 'comparison', title: 'Deux fractions sur une coupe de tige', nodes: [
      { label: 'Périphérie', detail: 'Faisceaux de fibres libériennes associés au phloème.' },
      { label: 'Vers le centre', detail: 'Partie ligneuse du xylème, à l’origine de la chènevotte.' },
    ], caption: 'Schéma de lecture. Les proportions varient selon la tige et le point de prélèvement.', sourceIds: [stem] },
    sourceIds: [stem, rope, dock, roots, ropewalk], relatedArticleIds: [FORMATION_BOTANY, 'ref-histoire-culture'], glossaryIds: [], legacyPassages: [],
  },
  {
    id: FORMATION_AROMA, topicId: 'terpenes', title: 'Lire une odeur',
    lead: 'Au marché, un carnet d’odeurs pourrait dire « ça me rappelle un zeste ». Si deux échantillons évoquent l’agrume, qu’est-ce qui permet de savoir s’ils contiennent le même composé ?',
    image: { src: '/placard/school/course-molecules-v1.webp', alt: '', caption: 'Illustration du rayon Arômes et terpènes.' },
    sections: [
      { id: 'du-mot-a-la-mesure', title: 'Séparer perception et mesure', sourceIds: [aroma, sulfur], paragraphs: [
        'Une personne qui écrit « agrume » consigne une impression. On appelle ce mot un descripteur. Un panel, ou groupe d’observateurs, peut comparer ses impressions avec des mots et des références olfactives partagés. Dans l’étude d’Isaacson et de ses collègues, les échantillons portaient des codes aléatoires et chaque personne pouvait cocher plusieurs termes.',
        'Une analyse chimique identifie des composés dans un échantillon donné. Parmi les composés volatils détectés sur des fleurs de cannabis figurent des terpènes et, dans certains échantillons, des composés soufrés. Un même descripteur peut résumer un mélange. Les méthodes sensorielles et chimiques consignent chacune un résultat différent.',
      ] },
      { id: 'melange-et-association', title: 'Comparer des mélanges', sourceIds: [aroma], paragraphs: [
        'Compare ce mot du carnet avec une ligne d’analyse. Dans l’étude de 2025, les notes d’agrumes étaient peu marquées dans un groupe d’échantillons pourtant riche en d-limonène. Les auteurs proposent une explication liée au mélange. L’impression donnée par un composé peut changer en présence d’autres molécules odorantes.',
        'Les profils riches en THC et les profils riches en CBD se recoupaient dans l’espace des perceptions olfactives. Une fréquence plus élevée d’un mot dans un groupe décrit la série étudiée. Elle ne fournit pas une règle pour identifier un nouvel échantillon.',
      ] },
      { id: 'lire-un-resultat', title: 'Quand la mesure est nécessaire', sourceIds: [potency, aroma], paragraphs: [
        'Dans l’étude de Gilbert et DiVerdi, les estimations de puissance faites à l’odeur ne suivaient pas les teneurs en THC mesurées. Pour connaître une teneur, il faut consulter un résultat d’analyse qui correspond au lot concerné.',
        'Deux codes peuvent toutefois renvoyer au même matériau. Dans cette étude, G13-1 et G13-2 étaient deux portions du même prélèvement. Les chercheurs ont mesuré le THC une seule fois pour G13. Les deux observations d’odeur restent distinctes dans le carnet, mais elles ne donnent pas deux analyses chimiques indépendantes.',
        'Un tableau de panel peut indiquer un nombre de personnes ayant coché « boisé ». Un résultat chimique peut indiquer une quantité de composé par masse d’échantillon. Les deux valeurs répondent à des questions différentes, même lorsqu’elles se rapportent au même objet.',
      ] },
      { id: 'odeur-et-controle', title: 'Ce que contrôle le laboratoire', sourceIds: [mold], paragraphs: [
        'Un contrôle microbiologique et une description d’odeur produisent deux résultats distincts. Punja et ses collègues mesurent notamment un nombre de colonies rapporté à la masse d’échantillon. Ce nombre global ne donne pas les espèces présentes. Leur identification demande une méthode ciblée.',
        'Si deux rapports ont la même unité mais des méthodes différentes, regarde ce que chacune détecte avant de comparer leurs chiffres. Une note « moisi » dans un carnet ne remplace ni le comptage ni l’identification.',
      ] },
    ],
    diagram: { kind: 'comparison', title: 'Deux manières de décrire le même échantillon', nodes: [
      { label: 'Carnet sensoriel', detail: 'Mots cochés ou impressions décrites, avec le contexte d’observation.' },
      { label: 'Résultat d’analyse', detail: 'Composés recherchés, mesures et identification de l’échantillon.' },
    ], caption: 'On peut rapprocher les deux résultats si l’échantillon est le même.', sourceIds: [aroma, potency] },
    sourceIds: [aroma, sulfur, potency, mold], relatedArticleIds: [FORMATION_BOTANY, 'ref-terpenes-terpenoides'], glossaryIds: [], legacyPassages: [],
  },
  {
    id: FORMATION_BOTANY, topicId: 'botany', title: 'Lire une observation botanique',
    lead: 'Une photo montre cinq pointes dentées. Le bord du cadre coupe leur base. En élargissant le cadre jusqu’à la tige, on peut vérifier si les cinq pointes appartiennent à la même feuille.',
    image: { src: '/placard/school/course-plant-v1.webp', alt: '', caption: 'Illustration du rayon Botanique.' },
    sections: [
      { id: 'reperer-la-feuille', title: 'Suivre le pétiole', sourceIds: [leaf, herbarium], paragraphs: [
        'Pour lire une feuille composée, suis le pétiole, le petit axe qui relie la feuille à la tige. Plusieurs petites lames, appelées folioles, peuvent se rejoindre au bout du même pétiole. Compte les folioles à ce point commun. Les petites dents sur leur bord sont des dentelures.',
        'Sur une fiche, indique le numéro du spécimen, la position du nœud, le nombre de folioles et les parties masquées ou manquantes. Le nœud est l’endroit de la tige où la feuille s’attache. Chez Kew, le code K001039632 désigne un spécimen préservé identifié comme Cannabis sativa L. Le catalogue relie ce nom à un document précis.',
      ] },
      { id: 'comparer-deux-feuilles', title: 'Comparer au même repère', sourceIds: [leaf, shape, achene], paragraphs: [
        'Dans la série de Hesami et de ses collègues, le nombre de folioles change d’un nœud à l’autre. Une feuille à huit folioles précède une feuille à sept dans cette série. Précise le stade et la position avant de prendre le nombre de folioles pour un indice de variété.',
        'Le modèle de Balant et de ses collègues s’appuie sur de nombreuses feuilles numérisées. L’équipe a notamment écarté des feuilles abîmées ou déformées. Quand tu compares des photos, précise les exclusions. Par exemple, si une foliole est cachée par le repli d’une feuille, signale le comptage incomplet. Pour des poils foliaires, indique aussi la face observée et la surface inspectée.',
      ] },
      { id: 'lire-un-akene', title: 'Changer d’organe', sourceIds: [achene], paragraphs: [
        'Une photo de feuille montre surtout des surfaces. Pour distinguer les parties cachées dans un fruit, il faut une coupe ou une image de l’intérieur. Le fruit sec du chanvre est un akène. Sur une coupe par rayons X, on peut distinguer le péricarpe, la paroi du fruit qui entoure la graine, et dans la graine, l’embryon, la future plantule, et l’endosperme, un tissu de réserve.',
        'Une reconstruction de Gargiulo et de ses collègues exprime des volumes en millimètres cubes. Elle porte sur un seul akène choisi comme exemple. Le volume d’une partie du fruit ne donne ni sa masse ni sa teneur en protéines ou en huile.',
      ] },
    ],
    diagram: { kind: 'sequence', title: 'Trois repères pour annoter la feuille', nodes: [
      { label: 'Nœud', detail: 'Position de l’attache sur la tige.' },
      { label: 'Pétiole', detail: 'Partie qui relie la feuille à la tige.' },
      { label: 'Folioles', detail: 'Parties du limbe qui rayonnent depuis l’extrémité du pétiole.' },
    ], caption: 'Vérifie que l’attache est visible avant de compter.', sourceIds: [leaf, shape] },
    sourceIds: [leaf, shape, herbarium, achene], relatedArticleIds: [FORMATION_FIBRES, FORMATION_AROMA, 'ref-fleurs-fruits-graines'], glossaryIds: [], legacyPassages: [],
  },
];
