import { KQ_TERRALBA_EFFECTS } from "./kq-terralba-effects";
import { getKqWarehouseInputPack, type KqWarehouseInputCode } from "./kanab-quest-warehouse-preparations";

// This is the in-game assortment, not the supplier's source inventory.
export const KQ_TERRALBA_CARE_SELECTION = [
  { entryId: "2", variantId: "LC1", code: "CARE-TERRALBA-LC1", name: "Lombricompost", category: "Préparer le substrat", use: "Améliore le substrat. À incorporer, pas à verser dans la cuve." },
  { ...KQ_TERRALBA_EFFECTS["CARE-TERRALBA-FRASS-N"], code: "CARE-TERRALBA-FRASS-N", name: "Déjections de vers de farine", category: "Corriger un manque", use: "Azote : réserve-le à un manque identifié." },
  { ...KQ_TERRALBA_EFFECTS["CARE-TERRALBA-EPSOM"], code: "CARE-TERRALBA-EPSOM", name: "Sel d’Epsom", category: "Corriger un manque", use: "Magnésium : utile si le besoin est confirmé. À éviter si le substrat est déjà trop salé." },
  { ...KQ_TERRALBA_EFFECTS["CARE-TERRALBA-K51"], code: "CARE-TERRALBA-K51", name: "Sulfate de potassium K51", category: "Corriger un manque", use: "Potassium : vérifie la carence avant de l’utiliser." },
  { ...KQ_TERRALBA_EFFECTS["CARE-TERRALBA-GUANO-P"], code: "CARE-TERRALBA-GUANO-P", name: "Guano phosphoré", category: "Corriger un manque", use: "Phosphore : amendement à effet différé dans le jeu." },
] as const satisfies readonly {entryId:string;variantId:string;code:KqWarehouseInputCode;name:string;category:string;use:string; target?:string; description?:string; hint?:string; method?:string; delay?:number;strength?:number;saltedPenalty?:number;chargeGrams?:number}[];

type Offer = {code:string;kind:string;packPriceCents?:number|null;chargesPerPack?:number|null};
export function getKqCuratedTerralbaCareOffers(items: readonly Offer[]) {
  return KQ_TERRALBA_CARE_SELECTION.flatMap(selection => {
    const pack = getKqWarehouseInputPack(selection.code);
    const offer = items.find(row => row.code === selection.code);
    return pack && offer?.kind === "consumable" && offer.packPriceCents === pack.packPriceCents
      && offer.chargesPerPack === pack.chargesPerPack ? [{ ...selection, priceCents: pack.packPriceCents }] : [];
  });
}
