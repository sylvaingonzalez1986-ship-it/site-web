import { CBD_NATUREL_CANONICAL_ANSWER } from "@/lib/cbd-natural-answer";

export const bretonCities = [
  {
    name: "Rennes",
    slug: "cbd-rennes",
    keywords: "CBD Rennes, acheter CBD à Rennes, fleur de CBD Rennes",
    description: "CBD livré à Rennes : comparez les produits disponibles, leur origine, leur producteur et les analyses publiées avant de commander.",
    department: "Ille-et-Vilaine",
  },
  {
    name: "Quimper",
    slug: "cbd-quimper",
    keywords: "CBD Quimper, acheter CBD Finistère, fleur de CBD Quimper",
    description: "CBD livré à Quimper : produits disponibles, producteurs identifiés, composition et analyses consultables selon les références.",
    department: "Finistère",
  },
  {
    name: "Brest",
    slug: "cbd-brest",
    keywords: "CBD Brest, acheter CBD Brest, shop CBD Finistère",
    description: "CBD livré à Brest : vérifiez les stocks, le producteur, la région d'origine et l'analyse disponible pour chaque référence.",
    department: "Finistère",
  },
  {
    name: "Vannes",
    slug: "cbd-vannes",
    keywords: "CBD Vannes, acheter CBD Morbihan, fleur CBD Vannes",
    description: "CBD livré à Vannes : produits disponibles avec origine, composition et producteur indiqués sur les fiches.",
    department: "Morbihan",
  },
  {
    name: "Lorient",
    slug: "cbd-lorient",
    keywords: "CBD Lorient, shop CBD Lorient, acheter CBD Morbihan",
    description: "CBD livré à Lorient : comparez les formats en stock, leur composition, leur origine et les analyses publiées.",
    department: "Morbihan",
  },
  {
    name: "Saint-Brieuc",
    slug: "cbd-saint-brieuc",
    keywords: "CBD Saint-Brieuc, CBD Côtes-d'Armor, acheter CBD Bretagne",
    description: "CBD livré à Saint-Brieuc : produits disponibles et producteurs identifiés, avec analyses consultables selon les références.",
    department: "Côtes-d'Armor",
  },
  {
    name: "Saint-Malo",
    slug: "cbd-saint-malo",
    keywords: "CBD Saint-Malo, acheter CBD côte bretonne, shop CBD Côtes-d'Armor",
    description: "CBD livré à Saint-Malo : vérifiez l'origine, la composition, le producteur et l'analyse disponible avant de commander.",
    department: "Ille-et-Vilaine",
  },
  {
    name: "Fougères",
    slug: "cbd-fougeres",
    keywords: "CBD Fougères, CBD Ille-et-Vilaine, acheter CBD Fougères",
    description: "CBD livré à Fougères : catégories en stock, origine des produits et analyses publiées selon les références.",
    department: "Ille-et-Vilaine",
  },
  {
    name: "Vitré",
    slug: "cbd-vitre",
    keywords: "CBD Vitré, CBD Bretagne, acheter CBD Ille-et-Vilaine",
    description: "CBD livré à Vitré : comparez les formats disponibles, leur producteur, leur région et leur composition.",
    department: "Ille-et-Vilaine",
  },
  {
    name: "Redon",
    slug: "cbd-redon",
    keywords: "CBD Redon, CBD Ille-et-Vilaine, acheter CBD breton",
    description: "CBD livré à Redon : produits en stock, producteurs identifiés et analyses consultables selon les références.",
    department: "Ille-et-Vilaine",
  },
];

export const LOCAL_SEO_LAST_REVIEWED = "2026-08-23";

const cityFocus: Record<string, {
  title: string; intro: string; description: string; href: string; label: string; check: string;
}> = {
  "cbd-rennes": {
    title: "CBD à Rennes : livraison et origine des fleurs",
    intro: "Les commandes vers Rennes sont préparées en Bretagne. Repérez quelles fleurs viennent de notre ferme et lesquelles proviennent d’un producteur partenaire.",
    description: "CBD livré à Rennes : distinguez notre production bretonne des fleurs de producteurs partenaires et vérifiez l’origine sur la fiche.",
    href: "/cbd-breton",
    label: "Comprendre l’origine du CBD breton",
    check: "Cherchez le lieu de culture ou la région du producteur : le lieu d’expédition ne renseigne pas sur l’origine de la fleur.",
  },
  "cbd-quimper": {
    title: "CBD à Quimper : livraison et analyse du lot",
    intro: "Pour choisir une référence livrée à Quimper, vérifiez que le certificat publié correspond bien au lot et pas seulement au nom de la variété.",
    description: "CBD livré à Quimper : vérifiez la correspondance entre le produit, son lot et le rapport publié avant de choisir.",
    href: "/analyse-laboratoire-cbd",
    label: "Apprendre à lire le rapport d’un lot",
    check: "Comparez l’identifiant de l’échantillon du rapport à celui du lot. Si le rapprochement n’est pas possible, l’analyse reste non vérifiée pour le produit choisi.",
  },
  "cbd-brest": {
    title: "CBD à Brest : comparer les formats et le prix livré",
    intro: "Comparez le prix au gramme et le format des fleurs en stock avant une commande vers Brest. Vérifiez le total avec livraison au panier.",
    description: "CBD livré à Brest : comparez les formats en stock, le prix au gramme et le total avec livraison avant votre commande.",
    href: "/cbd-pas-cher",
    label: "Comparer les formats et prix en stock",
    check: "Comparez format et prix au gramme, puis vérifiez l’origine et le lot : un prix au gramme équivalent ne renseigne pas sur la composition.",
  },
};

export function getCityFocus(slug: string) {
  return cityFocus[slug] ?? null;
}

export function getCityReviewDate(slug: string) {
  return getCityFocus(slug) ? "2026-12-21" : LOCAL_SEO_LAST_REVIEWED;
}

export function getCityData(slug: string) {
  return bretonCities.find((city) => city.slug === slug);
}

const cityEditorialMap: Record<
  string,
  {
    title: string;
    paragraphs: string[];
  }
> = {
  "cbd-rennes": {
    title: "Distinguer le chanvre cultivé en Bretagne du chanvre expédié de Bretagne",
    paragraphs: [
      "Pour un achat à Rennes ou dans le reste de l’Ille-et-Vilaine, regardez la ligne Producteur. La livraison part de Bretagne, mais la fleur peut venir de notre ferme ou d’un partenaire d’une autre région : ce sont deux informations différentes.",
      "Cette page présente la livraison à Rennes, pas une adresse de magasin ni une possibilité de retrait. Pour connaître les modes de réception proposés à votre adresse, consultez les options affichées lors de la commande.",
    ],
  },
  "cbd-quimper": {
    title: "Vérifier le lot, pas seulement la variété",
    paragraphs: [
      "Pour une commande livrée à Quimper, ouvrez le rapport depuis la fiche lorsqu’il est disponible. Un nom de variété peut être repris d’une récolte à l’autre : seul l’identifiant du lot permet de rapprocher le produit et le rapport.",
      "Si cet identifiant n’est pas visible ou si le document concerne une autre référence, ne prenez pas le résultat pour une mesure du produit affiché. L’absence de lien signifie que l’analyse n’est pas consultable ici, pas qu’aucune analyse n’a été faite.",
    ],
  },
  "cbd-brest": {
    title: "Comparer prix au gramme, poids du sachet et livraison",
    paragraphs: [
      "Pour une commande à Brest, comparez deux formats à catégorie égale : le prix au gramme aide à lire le prix de la fleur, tandis que le total avec livraison indique ce que vous payez vraiment.",
      "Vous hésitez entre un petit format et un sachet plus lourd ? Comparez d’abord le coût total et la quantité voulue, puis vérifiez le producteur et l’analyse associée s’il y en a une. Les options de livraison dépendent de l’adresse renseignée au panier.",
    ],
  },
  "cbd-vannes": {
    title: "CBD à Vannes : origine et livraison vérifiables",
    paragraphs: [
      "Les commandes à destination de Vannes et du Morbihan sont préparées en Bretagne. Les options de livraison disponibles sont calculées au moment de la commande.",
      "Pour comparer les références, consultez l'origine, le producteur, la composition et l'analyse disponible. Le terme « naturel » ne remplace pas ces informations vérifiables.",
    ],
  },
  "cbd-lorient": {
    title: "Commander du CBD à Lorient en toute transparence",
    paragraphs: [
      "Depuis Lorient, la boutique permet de vérifier les stocks, les formats et les producteurs avant de commander. La livraison peut être proposée à domicile ou en point relais selon l'adresse.",
      "Les références de notre production et celles des producteurs partenaires sont identifiées séparément. Cette provenance doit être vérifiée sur la fiche plutôt que déduite du nom de la boutique.",
    ],
  },
  "cbd-saint-brieuc": {
    title: "CBD livré à Saint-Brieuc et dans les Côtes-d'Armor",
    paragraphs: [
      "Les produits en stock peuvent être commandés depuis Saint-Brieuc avec les modes de livraison proposés pendant le parcours d'achat. Les catégories actives sont présentées séparément pour faciliter la comparaison.",
      "Consultez la provenance affichée sur chaque fiche : certaines références viennent de notre production bretonne, d'autres de producteurs partenaires français clairement nommés.",
    ],
  },
  "cbd-saint-malo": {
    title: "CBD à Saint-Malo : commande et livraison",
    paragraphs: [
      "Depuis Saint-Malo, vous pouvez parcourir les catégories disponibles puis sélectionner une livraison à domicile ou en point relais lorsque cette option est proposée pour votre adresse.",
      "La confiance repose sur des informations concrètes : producteur, région, composition, lot et analyse disponible. Ces éléments figurent sur les fiches et distinguent notre production des sélections partenaires.",
    ],
  },
  "cbd-fougeres": {
    title: "CBD livré à Fougères et en Ille-et-Vilaine",
    paragraphs: [
      "Les produits affichés comme disponibles peuvent être commandés depuis Fougères. Les options de transport et leur tarif sont indiqués avant la validation définitive de la commande.",
      "Avant l'achat, comparez la provenance et le producteur plutôt que de vous fier à une promesse générale. Une analyse de laboratoire, lorsqu'elle est publiée, doit correspondre au produit concerné.",
    ],
  },
  "cbd-vitre": {
    title: "Commander du CBD à Vitré",
    paragraphs: [
      "Pour une livraison à Vitré, consultez les catégories et les stocks avant de choisir votre format. Les conditions et options de transport sont affichées pendant le passage de la commande.",
      "Les fiches identifient le producteur et sa région. Elles permettent ainsi de distinguer notre production bretonne des produits sélectionnés auprès de partenaires situés dans d'autres régions françaises.",
    ],
  },
  "cbd-redon": {
    title: "CBD à Redon : produits disponibles et livraison",
    paragraphs: [
      "Les habitants de Redon peuvent commander les références indiquées en stock et consulter les modes de livraison proposés pour leur adresse avant paiement.",
      "Chaque produit doit être évalué à partir de son origine, de sa composition et de son analyse disponible. Le producteur partenaire est affiché lorsque la référence ne provient pas de notre production propre.",
    ],
  },
};

const nearbyCityMap: Record<string, string[]> = {
  "cbd-rennes": ["cbd-vitre", "cbd-fougeres", "cbd-saint-malo", "cbd-redon"],
  "cbd-quimper": ["cbd-brest", "cbd-lorient", "cbd-vannes", "cbd-saint-brieuc"],
  "cbd-brest": ["cbd-quimper", "cbd-saint-brieuc", "cbd-lorient", "cbd-vannes"],
  "cbd-vannes": ["cbd-lorient", "cbd-redon", "cbd-quimper", "cbd-rennes"],
  "cbd-lorient": ["cbd-vannes", "cbd-quimper", "cbd-brest", "cbd-redon"],
  "cbd-saint-brieuc": ["cbd-saint-malo", "cbd-brest", "cbd-rennes", "cbd-quimper"],
  "cbd-saint-malo": ["cbd-rennes", "cbd-saint-brieuc", "cbd-fougeres", "cbd-vitre"],
  "cbd-fougeres": ["cbd-rennes", "cbd-vitre", "cbd-saint-malo", "cbd-redon"],
  "cbd-vitre": ["cbd-rennes", "cbd-fougeres", "cbd-redon", "cbd-saint-malo"],
  "cbd-redon": ["cbd-rennes", "cbd-vannes", "cbd-vitre", "cbd-fougeres"],
};

export function getNearbyCities(slug: string) {
  const nearbySlugs = nearbyCityMap[slug] ?? [];
  return nearbySlugs
    .map((nearbySlug) => getCityData(nearbySlug))
    .filter((city): city is NonNullable<ReturnType<typeof getCityData>> => Boolean(city));
}

export function getCityEditorialContent(slug: string) {
  return cityEditorialMap[slug] ?? null;
}

export type CityFaqItem = { question: string; answer: string };

export function getCityFaq(slug: string): CityFaqItem[] {
  const city = getCityData(slug);
  if (!city) {
    return [];
  }

  return [
    {
      question: `Tous les produits livrés à ${city.name} viennent-ils de Bretagne ?`,
      answer:
        "Non. Le catalogue distingue la production des Chanvriers Bretons des références proposées par des producteurs partenaires français. Le producteur et sa région sont indiqués sur chaque fiche.",
    },
    {
      question: `Comment vérifier qu'un produit CBD livré à ${city.name} est naturel ?`,
      answer: getCityFocus(slug)?.check ?? CBD_NATUREL_CANONICAL_ANSWER,
    },
    {
      question: `Les Chanvriers Bretons ont-ils une boutique physique à ${city.name} ?`,
      answer:
        "Non. Les Chanvriers Bretons vendent en ligne. Les modes de livraison réellement disponibles pour votre adresse sont présentés pendant la commande.",
    },
  ];
}
