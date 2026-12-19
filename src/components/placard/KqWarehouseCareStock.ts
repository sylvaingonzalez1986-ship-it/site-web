import { isKqSoilPreparationProduct } from "@/lib/kq-care-delivery";
import { getKqTerralbaEffect } from "@/lib/kq-terralba-effects";
import { getKqCareProduct, KQ_CARE_PRODUCTS } from "@/lib/kanab-quest-care";
import { getKqWarehouseInputPack, type KqWarehouseInputCode, type KqWarehousePreparations } from "@/lib/kanab-quest-warehouse-preparations";
import type { KqWarehouseCareSnapshot, KqWarehouseNutritionCode } from "@/lib/kanab-quest-warehouse-care";
import type { KqCareShelfProduct } from "./KqCareShelf";

export type StockArticle = KqCareShelfProduct & { quantity: number; method: string; recipe?: KqWarehouseNutritionCode; problem?: string; liveUseBy?: string };
export const nutritionProducts = {
  "WAREHOUSE-NUTRITION-BASE": "NovaMax Grow",
  "WAREHOUSE-NUTRITION-SUPPLEMENT": "BioBizz CalMag",
} satisfies Record<KqWarehouseNutritionCode, string>;
const nutritionCodes = Object.keys(nutritionProducts) as KqWarehouseNutritionCode[];
const secondary = {
  "CARE-COMPOST-TEA": ["Substrats", "jug", "Application directe au substrat", "Racines fragilisées"],
  "CARE-TERRALBA-LC1": ["Substrats", "bag", "Incorporation au substrat", "Soutien nutritif lent"],
  "CARE-VERMICOMPOST": ["Substrats", "bag", "Incorporation au substrat", "Trouble nutritif identifié"],
  "CARE-ORGANIC-FEED": ["Nourrir", "jug", "Apport racinaire manuel", "Trouble nutritif identifié"],
  "CARE-SEAWEED": ["Corriger", "bottle", "Application foliaire", "Culture stressée"],
  "CARE-IRON": ["Corriger", "bottle", "Apport racinaire manuel", "Carence en fer"],
  "CARE-PERLITE": ["Substrats", "bag", "Incorporation au substrat", "Zone racinaire"],
  "CARE-SHADE": ["Protéger", "box", "Pose sur le secteur", "Stress thermique"],
  "CARE-BLUE-TRAPS": ["Protéger", "box", "Pose sur le secteur", "Foyer de thrips"],
} as const;

const releaseTargets: Record<string, string> = { sciarides: "Larves de sciarides", aphids: "Pucerons", mites: "Tétranyques", thrips: "Thrips" };

export function getWarehouseCareShelfProducts(state: KqWarehouseCareSnapshot, stock?: KqWarehousePreparations | null): StockArticle[] {
  const nutrition = nutritionCodes.map((code, index): StockArticle => {
    const quantity = state.network.nutritionStock[code];
    const prepared = !quantity && state.network.stations.some(station =>
      station.status === "ready" && station.productCode === code && station.remainingLitres > 0);
    return {
      id: code, recipe: code, name: nutritionProducts[code], family: "Nourrir",
      shape: index === 0 ? "jug" : "bottle", method: state.network.stations.length ? "En cuve ou au pied" : "Apport manuel au pied", quantity, available: quantity > 0 || prepared,
      stockLabel: prepared ? "Solution en cuve" : `${quantity} dose${quantity === 1 ? "" : "s"}`,
    };
  });
  const products = KQ_CARE_PRODUCTS.flatMap((product): StockArticle[] => {
    if (isKqSoilPreparationProduct(product.code)) return [];
    const item = stock?.items.find(entry => entry.code === product.code && entry.kind === "consumable");
    if (!item) return [];
    const quantity = item.availableQuantity;
    const legacy = "legacyPassQuantity" in item ? item.legacyPassQuantity ?? 0 : 0;
    const code = item.code as KqWarehouseInputCode;
    const suppliedZone = stock?.runs.some(run => (run.available?.[code] ?? run.reserved[code] ?? 0) > 0) ?? false;
    const terralba = getKqTerralbaEffect(product.code);
    const definition = terralba ? [terralba.method === "Incorporation au substrat" ? "Substrats" : "Corriger", "bag", terralba.method, terralba.hint] as const : secondary[product.code as keyof typeof secondary];
    const [family, shape, method, problem] = definition ?? ["Protéger", undefined, "Lâcher local d’auxiliaires",
      product.targets.map(target => releaseTargets[target]).filter(Boolean).join(" · ") || "Foyer compatible"] as const;
    const unit = product.kind === "pbi" ? "lâcher" : "unité";
    const liveUseBy = "liveUseBy" in item && typeof item.liveUseBy === "string" ? item.liveUseBy : undefined;
    const useBy = liveUseBy && new Date(liveUseBy).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
    const stockLabel = legacy > 0 && quantity === 0 ? `${legacy} traitement${legacy === 1 ? "" : "s"} en réserve` : suppliedZone && quantity === 0
      ? "Stock affecté aux cultures" : `${quantity} ${unit}${quantity === 1 ? "" : "s"}${useBy ? ` · avant le ${useBy}` : ""}`;
    return [{ id: product.code, name: product.name, family, shape, method, problem, quantity, available: quantity > 0 || legacy > 0 || suppliedZone, stockLabel, liveUseBy }];
  });
  return [...nutrition, ...products];
}

export function careProductExplanation(code: string) {
  return getKqCareProduct(code)?.description ?? getKqWarehouseInputPack(code)?.usage;
}
