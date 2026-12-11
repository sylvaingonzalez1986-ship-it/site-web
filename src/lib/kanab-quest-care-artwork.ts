import { getKqWarehouseInputPack } from "./kanab-quest-warehouse-preparations";

/** In-game illustrations, with commercial references kept as separate metadata. */
const productArtwork: Record<string, { src: string; alt: string; packshot?: true; materialSample?: true }> = {
  "CARE-COMPOST-TEA": { src: "/placard/equipment-sylvain-v1/care-compost-tea.webp", alt: "Fournitures pour thé de compost illustrées dans le style de Kanab Quest" },
  "CARE-TERRALBA-LC1": { src: "/placard/inputs-v1/terralba-lc1-matiere-v1.webp", alt: "Échantillon illustré de lombricompost sombre", materialSample: true },
  "CARE-TERRALBA-FRASS-N": { src: "/placard/inputs-v1/terralba-frass-matiere-v1.webp", alt: "Échantillon illustré de déjections de vers de farine, des granulés beiges", materialSample: true },
  "CARE-TERRALBA-EPSOM": { src: "/placard/inputs-v1/terralba-epsom-matiere-v1.webp", alt: "Échantillon illustré de sel d’Epsom en cristaux clairs", materialSample: true },
  "CARE-TERRALBA-K51": { src: "/placard/inputs-v1/terralba-k51-matiere-v1.webp", alt: "Échantillon illustré de sulfate de potassium K51, en poudre ivoire", materialSample: true },
  "CARE-TERRALBA-GUANO-P": { src: "/placard/inputs-v1/terralba-guano-matiere-v1.webp", alt: "Échantillon illustré de guano phosphoré, une poudre gris-brun", materialSample: true },
  "CARE-VERMICOMPOST": { src: "/placard/equipment-sylvain-v1/care-vermicompost.webp", alt: "Lombricompost illustré dans le style de Kanab Quest" },
  "CARE-ORGANIC-FEED": { src: "/placard/equipment-sylvain-v1/nutrition-2.webp", alt: "Fournitures de nutrition illustrées dans le style de Kanab Quest" },
  "CARE-SEAWEED": { src: "/placard/equipment-sylvain-v1/care-seaweed.webp", alt: "Soutien aux algues illustré dans le style de Kanab Quest" },
  "CARE-APHIDIUS": { src: "/placard/equipment-sylvain-v1/care-aphidius.webp", alt: "Auxiliaires Aphidius illustrés dans le style de Kanab Quest" },
  "CARE-PHYTOSEIULUS": { src: "/placard/equipment-sylvain-v1/care-phytoseiulus.webp", alt: "Auxiliaires Phytoseiulus illustrés dans le style de Kanab Quest" },
  "CARE-STRATIOLAELAPS": { src: "/placard/inputs-v1/stratiolaelaps-v1.webp", alt: "Illustration agrandie d’un acarien du sol Stratiolaelaps scimitus" },
  "CARE-SWIRSKII": { src: "/placard/equipment-sylvain-v1/care-swirskii.webp", alt: "Auxiliaires Swirskii illustrés dans le style de Kanab Quest" },
  "CARE-ORIUS": { src: "/placard/equipment-sylvain-v1/care-orius.webp", alt: "Auxiliaires Orius illustrés dans le style de Kanab Quest" },
  "CARE-CHRYSOPERLA": { src: "/placard/equipment-sylvain-v1/care-chrysoperla.webp", alt: "Chrysopes illustrées dans le style de Kanab Quest" },
  "CARE-COCCINELLA": { src: "/placard/equipment-sylvain-v1/care-coccinella.webp", alt: "Coccinelles illustrées dans le style de Kanab Quest" },
  "WAREHOUSE-NUTRITION-BASE": { src: "/placard/inputs-v1/terra-aquatica-novamax-grow-500-v1.webp", alt: "Flacon illustré de Terra Aquatica NovaMax Grow, 500 mL", packshot: true },
  "WAREHOUSE-NUTRITION-SUPPLEMENT": { src: "/placard/inputs-v1/biobizz-calmag-250-v1.webp", alt: "Flacon illustré de BioBizz CalMag, 250 mL", packshot: true },
  "WAREHOUSE-PBI": { src: "/app/kanab-quest/cards/botte-025-plaque-engluee-suivi-v2.webp", alt: "Illustration d’une plaque de suivi des insectes" },
  "WAREHOUSE-MAINTENANCE": { src: "/placard/inputs-v1/black-soap.webp", alt: "Illustration d’un bidon de savon noir pour les sols" },
  "CARE-IRON": { src: "/placard/inputs-v1/iron.webp", alt: "Illustration d’un flacon de complément au fer" },
  "CARE-PERLITE": { src: "/placard/inputs-v1/perlite.webp", alt: "Illustration d’un sac de perlite et de ses grains blancs" },
  "CARE-SHADE": { src: "/placard/inputs-v1/shade.webp", alt: "Illustration d’un filet horticole d’ombrage plié" },
  "CARE-BLUE-TRAPS": { src: "/placard/inputs-v1/blue-traps.webp", alt: "Illustration de plaques bleues de suivi des thrips" },
};

export const KQ_CARE_HEALTH_ARTWORK = {
  src: "/app/kanab-quest/care/plant-health-v1.webp",
  alt: "Illustration botanique d’un plant de chanvre dans un pot en terre cuite",
};

export function getKqCareProductArtwork(code: string) {
  const art = Object.hasOwn(productArtwork, code) ? productArtwork[code] : undefined;
  const pack = getKqWarehouseInputPack(code);
  if (!art || !pack) return undefined;
  return { ...art, referenceLabel: pack.name, referenceUrl: pack.url };
}
