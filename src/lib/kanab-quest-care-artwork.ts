import { getKqWarehouseInputPack } from "./kanab-quest-warehouse-preparations";

/** In-game illustrations, with commercial references kept as separate metadata. */
const productArtwork: Record<string, { src: string; alt: string; packshot?: true; materialSample?: true }> = {
  "CARE-COMPOST-TEA": { src: "/placard/inputs-v1/comptoir-the-lombricompost-2l-v2.webp", alt: "Bidon illustré de thé de lombricompost du Comptoir des Jardins, 2 L", packshot: true },
  "CARE-TERRALBA-RI1": { src: "/placard/inputs-v1/mycorhizes-v1.webp", alt: "Échantillon illustré de poudre de mycorhizes dans une coupelle", materialSample: true },
  "CARE-TERRALBA-LC1": { src: "/placard/inputs-v1/lc1-matiere-v1.webp", alt: "Échantillon illustré de lombricompost sombre", materialSample: true },
  "CARE-TERRALBA-FRASS-N": { src: "/placard/inputs-v1/frass-matiere-v1.webp", alt: "Échantillon illustré de déjections de vers de farine, des granulés beiges", materialSample: true },
  "CARE-TERRALBA-EPSOM": { src: "/placard/inputs-v1/epsom-matiere-v1.webp", alt: "Échantillon illustré de sel d’Epsom en cristaux clairs", materialSample: true },
  "CARE-TERRALBA-K51": { src: "/placard/inputs-v1/k51-matiere-v1.webp", alt: "Échantillon illustré de sulfate de potassium K51, en poudre ivoire", materialSample: true },
  "CARE-TERRALBA-GUANO-P": { src: "/placard/inputs-v1/guano-matiere-v1.webp", alt: "Échantillon illustré de guano phosphoré, une poudre gris-brun", materialSample: true },
  "CARE-VERMICOMPOST": { src: "/app/kanab-quest/care/vermicompost-v1.webp", alt: "Sac illustré de BioBizz Worm·Humus, 40 L", packshot: true },
  "CARE-ORGANIC-FEED": { src: "/placard/inputs-v1/biobizz-bio-grow-500-v1.webp", alt: "Flacon illustré de Biobizz Bio·Grow, 500 mL", packshot: true },
  "CARE-SEAWEED": { src: "/placard/inputs-v1/biobizz-alg-a-mic-500-v1.webp", alt: "Flacon illustré de Biobizz Alg·A·Mic, 500 mL", packshot: true },
  "CARE-APHIDIUS": { src: "/placard/inputs-v1/aphidius-momie-naturaliste-v2.webp", alt: "Gros plan illustré d’une momie de puceron contenant le futur auxiliaire Aphidius" },
  "CARE-PHYTOSEIULUS": { src: "/placard/inputs-v1/phytoseiulus-naturaliste-v2.webp", alt: "Gros plan illustré d’un acarien Phytoseiulus persimilis sur une feuille" },
  "CARE-STRATIOLAELAPS": { src: "/placard/inputs-v1/stratiolaelaps-v1.webp", alt: "Illustration agrandie d’un acarien du sol Stratiolaelaps scimitus" },
  "CARE-SWIRSKII": { src: "/placard/inputs-v1/bioplanet-swirskii-50000-v2.webp", alt: "Conditionnement illustré de Bioplanet SwirskiPAK, 50 000 acariens", packshot: true },
  "CARE-ORIUS": { src: "/placard/inputs-v1/bioplanet-levipak-500-v2.webp", alt: "Flacon illustré de Bioplanet LeviPAK, 500 Orius adultes", packshot: true },
  "CARE-CHRYSOPERLA": { src: "/placard/inputs-v1/bioplanet-crisopak-1000-v2.webp", alt: "Flacon illustré de Bioplanet Crisopak, 1 000 larves de chrysope", packshot: true },
  "CARE-COCCINELLA": { src: "/placard/inputs-v1/coccinelle-larve-naturaliste-v2.webp", alt: "Gros plan illustré d’une larve de coccinelle à sept points" },
  "WAREHOUSE-NUTRITION-BASE": { src: "/placard/inputs-v1/terra-aquatica-novamax-grow-500-v1.webp", alt: "Flacon illustré de Terra Aquatica NovaMax Grow, 500 mL", packshot: true },
  "WAREHOUSE-NUTRITION-SUPPLEMENT": { src: "/placard/inputs-v1/biobizz-calmag-250-v1.webp", alt: "Flacon illustré de BioBizz CalMag, 250 mL", packshot: true },
  "WAREHOUSE-PBI": { src: "/placard/inputs-v1/triangle-plaques-jaunes-v2.svg", alt: "Plaques jaunes engluées avec protection kraft et liens, format 10 × 22 cm", packshot: true },
  "WAREHOUSE-MAINTENANCE": { src: "/placard/inputs-v1/starwax-savon-noir-1l-v2.webp", alt: "Bidon illustré de savon noir Starwax, 1 L", packshot: true },
  "CARE-IRON": { src: "/placard/inputs-v1/canna-mono-fer-1l-v2.webp", alt: "Flacon illustré de CANNA Mono Fer, 1 L", packshot: true },
  "CARE-PERLITE": { src: "/placard/inputs-v1/plagron-perlite-10l-v2.webp", alt: "Sac illustré de perlite Plagron, 10 L", packshot: true },
  "CARE-SHADE": { src: "/placard/inputs-v1/shade.webp", alt: "Illustration d’un filet horticole d’ombrage plié" },
  "CARE-BLUE-TRAPS": { src: "/placard/inputs-v1/triangle-plaques-bleues-v2.svg", alt: "Plaques bleues engluées avec protection kraft et liens, format 10 × 22 cm", packshot: true },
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
