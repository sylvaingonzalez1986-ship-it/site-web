import type { KqWarehouseCareNeed, KqWarehouseIrrigationNetwork } from "./kanab-quest-warehouse-care";

type Tank = KqWarehouseIrrigationNetwork["stations"][number];

export function nutritionNeedReason(need: KqWarehouseCareNeed | undefined) {
  if (!need) return "Cette zone n’est pas en phase de soins.";
  if (need.nutritionStatus === "recent") return "La culture a reçu un apport récemment. Suis son évolution.";
  if (need.status === "excess") return "Le substrat est trop humide. Vérifie le drainage.";
  return need.nutritionStatus === "due" ? null : "L’apport est indisponible pour ce stade.";
}

export function tankNutritionBlock(tank: Pick<Tank, "status" | "recipe" | "remainingLitres">, connected: number, eligible: number) {
  if (tank.status === "unpowered") return "Centrale hors tension. Tu peux faire un apport manuel depuis la zone.";
  if (!connected) return "Aucune zone raccordée. Choisis une zone pour voir le raccordement.";
  if (tank.status === "cleaning") return "La cuve doit être rincée avant de préparer un nouvel apport.";
  if (tank.remainingLitres > 0) return tank.recipe === "water"
    ? "La cuve contient de l’eau. Utilise-la ou vide et rince la cuve avant de préparer un apport."
    : "Une solution est déjà en cuve. Utilise-la ou vide et rince la cuve avant de changer de produit.";
  if (!eligible) return "Aucune zone raccordée n’a besoin d’un apport maintenant. Vérifie l’état des cultures.";
  return null;
}
