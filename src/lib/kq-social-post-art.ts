import { getKqSocialArtwork, type KqSocialArtwork } from "./kanab-quest-social-art";
import { kqFilTopic } from "./kq-social-unified";

const newArt = (name: string, alt: string): KqSocialArtwork => ({
  src: `/app/kanab-quest/social/fil/fil-${name}-v1.webp`, alt, playerPlacement: "none",
});
const newScenes = {
  dry: newArt("dry-field", "Plants de chanvre courts dans une parcelle bretonne, sur un sol sec et ocre."),
  tracks: newArt("field-tracks", "Empreintes au bord de rangs de chanvre, près d’une haie bretonne."),
  prices: newArt("fair-price", "Un sachet kraft, une étiquette vierge et quelques pièces près de la caisse."),
  analysis: newArt("composition", "Un échantillon de chanvre, une loupe et une feuille d’analyse sans résultat lisible."),
  rain: newArt("rain-harvest", "La pluie tombe sur la parcelle, des caisses sont à l’abri dans un hangar."),
  fields: newArt("two-fields", "Deux parcelles en plein champ, séparées par une haie et un muret de granit."),
  delivery: newArt("local-delivery", "Une camionnette et un carton devant une petite boutique de village."),
  coop: newArt("farm-coop", "Une table de réunion à la ferme, avec des carnets et des chaises."),
} satisfies Record<string, KqSocialArtwork>;

const topicArt = {
  "terrain-0":"dry", "terrain-1":"prices", "terrain-2":"analysis", "terrain-3":"ig-filter-proof",
  "terrain-4":"prices", "terrain-5":"analysis", "terrain-6":"delivery", "terrain-7":"delivery",
  "terrain-8":"coop", "terrain-9":"ig-filter-proof", "terrain-10":"ig-filter-doubt", "terrain-11":"x-invitation",
  "ferme-voisins":"fields", "ferme-deux-parcelles":"fields", "ferme-heure-perdue":"ig-identity",
  "ferme-chevreuils":"tracks", "ferme-bi-activite":"ig-demand", "ferme-ce-qu-on-garde":"ig-filter-proof",
  "ferme-portrait-collegue":"fields", "ferme-apres-saison":"producer-journal",
  "metier-port":"delivery", "metier-achat-gros":"delivery", "metier-argent-stock":"prices",
  "metier-vendre-partenaire":"delivery", "metier-tour":"delivery", "metier-petit-stock":"ig-demand",
  "metier-renvoi-client":"delivery", "metier-contrat-saison":"coop",
  "debat-autoproduction":"ig-open-house", "debat-chemie":"analysis", "debat-indoor-terroir":"fields",
  "debat-termes":"ig-filter-doubt", "debat-controle":"analysis", "debat-revendeurs":"delivery",
  "debat-direct-distance":"delivery", "debat-peur-voisin":"coop",
} as const satisfies Record<string, string>;

function forKey(key: string): KqSocialArtwork | undefined {
  if (Object.prototype.hasOwnProperty.call(newScenes, key)) return newScenes[key as keyof typeof newScenes];
  if (key === "producer-journal") return { src:"/app/kanab-quest/social/scenes/producer-journal-v3.webp",
    alt:"Un carnet d’observation et un téléphone sur le bureau du producteur.", playerPlacement:"none" };
  const existing = getKqSocialArtwork(key);
  return existing ? { ...existing, playerPlacement: "none" } : undefined;
}

export function getKqFilTopicArtwork(id: string): KqSocialArtwork | undefined {
  return Object.prototype.hasOwnProperty.call(topicArt, id) ? forKey(topicArt[id as keyof typeof topicArt]) : undefined;
}

const alternativeDraftArt: Readonly<Record<string, string>> = {
  "terrain-0:1":"ig-identity", "terrain-2:1":"delivery", "terrain-4:1":"delivery",
  "debat-termes:1":"prices", "debat-peur-voisin:1":"fields",
};

const normalize = (text: string) => text.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g," ").trim();
const hints: readonly [RegExp, string][] = [
  [/\b(?:secheress\w*|canicul\w*|sol sec|terre craque|ete sec|manque d'eau)\b/, "dry"],
  [/\b(?:chevreuil\w*|empreinte\w*|trace\w* de sabot)\b/, "tracks"],
  [/\b(?:pluie\w*|averse\w*|orage\w*|intemperie\w*)\b/, "rain"],
  [/\b(?:prix justes?|tarifs? justes?|black friday|prix barre\w*|grosse\w* promo\w*|soldes?|remise\w*)\b/, "prices"],
  [/\b(?:neo[- ]?cannabinoide\w*|synth[et]\w*|analyses?|composition|molecule\w*|laboratoire\w*)\b/, "analysis"],
  [/\b(?:parcelle\w*|plein champ|terroir)\b/, "fields"],
  [/\b(?:expedition\w*|frais de port|livraison\w*|colis|tournee|vente directe|point de vente)\b/, "delivery"],
  [/\b(?:coop|cooperative\w*)\b/, "coop"],
  [/\b(?:sechage|claie\w*)\b/, "ig-demand"],
  [/\b(?:floraison|placard|culture indoor)\b/, "ig-open-house"],
  [/\b(?:nouvelle recolte|recolt\w*|tri des fleurs)\b/, "ig-identity"],
  [/\b(?:curing|affinage|parfum\w*|nez boise|photo\w*|cadrage|filtre\w*|lumiere du jour)\b/, "ig-filter-proof"],
];

/** A selected subject is enough for its exact draft, not for a rewritten caption. */
export function resolveKqFilPostArtwork(id: string, text?: string): KqSocialArtwork | undefined {
  if (text === undefined) return getKqFilTopicArtwork(id);
  const caption = normalize(text);
  if (!caption) return;
  const draftIndex = kqFilTopic(id)?.options.findIndex(option => normalize(option) === caption) ?? -1;
  if (draftIndex !== -1) {
    const alternate = alternativeDraftArt[`${id}:${draftIndex}`];
    return alternate ? forKey(alternate) : getKqFilTopicArtwork(id);
  }
  // A concrete condition (drought/rain/tracks) is more informative than a
  // general word such as « parcelle », « récolte » or « photo ».
  const key = hints.find(([pattern]) => pattern.test(caption))?.[1];
  return key ? forKey(key) : undefined;
}
