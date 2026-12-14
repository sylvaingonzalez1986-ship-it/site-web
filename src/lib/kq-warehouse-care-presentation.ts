import type { KqWarehouseCareNeed, KqWarehouseCareProgram, KqWarehouseIrrigationNetwork } from "./kanab-quest-warehouse-care";

type Tank = KqWarehouseIrrigationNetwork["stations"][number];

export function nutritionNeedReason(need: KqWarehouseCareNeed | undefined) {
  if (!need) return "Cette zone n’est pas en phase de soins.";
  if (need.nutritionStatus === "recent") return "La culture a reçu un apport récemment. Suis son évolution.";
  if (need.status === "excess") return "Le substrat est trop humide. Vérifie le drainage.";
  return need.nutritionStatus === "due" ? null : "L’apport est indisponible pour ce stade.";
}

export function tankNutritionBlock(tank: Pick<Tank, "status" | "recipe" | "remainingLitres">, connected: number, eligible: number) {
  if (tank.status === "broken") return "La centrale est en panne. Tu peux faire un apport manuel depuis la zone.";
  if (tank.status === "unpowered") return "Centrale hors tension. Tu peux faire un apport manuel depuis la zone.";
  if (!connected) return "Aucune zone raccordée. Choisis une zone pour voir le raccordement.";
  if (tank.status === "cleaning") return "La cuve doit être rincée avant de préparer un nouvel apport.";
  if (tank.remainingLitres > 0) return tank.recipe === "water"
    ? "La cuve contient de l’eau. Utilise-la ou vide et rince la cuve avant de préparer un apport."
    : "Une solution est déjà en cuve. Utilise-la ou vide et rince la cuve avant de changer de produit.";
  if (!eligible) return "Aucune zone raccordée n’a besoin d’un apport maintenant. Vérifie l’état des cultures.";
  return null;
}

export function hasActiveIrrigationCare(need: KqWarehouseCareNeed | undefined) {
  return !!need?.pending && need.pending !== "scheduled";
}

export function irrigationNeedSummary(need: KqWarehouseCareNeed | undefined) {
  if (!need) return "Pas de soin à ce stade";
  if (hasActiveIrrigationCare(need)) return "Soin déjà prévu";
  if (need.status === "care") return "À arroser";
  if (need.status === "excess") return "Trop humide · Vérifie le drainage";
  return need.status === "watch" ? "Humidité à surveiller" : "Pas besoin d’eau pour l’instant";
}


type WaterHistory = KqWarehouseIrrigationNetwork["history"][number];

/** A passage is only a receipt once the ledger actually records water delivered. */
export function lastKqWaterReceipt(history: readonly WaterHistory[], zoneId: string, startedAt: string, serverNow: string) {
  const start = Date.parse(startedAt), now = Date.parse(serverNow);
  if (!Number.isFinite(start) || !Number.isFinite(now) || now < start) return undefined;
  let latest: WaterHistory | undefined;
  for (const entry of history) {
    const at = Date.parse(entry.at);
    if (entry.zoneId !== zoneId || entry.kind !== "distributed" || entry.inputDoses !== 0
      || !Number.isFinite(entry.waterLitres) || entry.waterLitres <= 0 || !Number.isFinite(at)
      || at < start || at > now) continue;
    if (!latest || at > Date.parse(latest.at)) latest = entry;
  }
  return latest;
}

/** A depleted nutrition tank requires a rinse, even if the last failure predates depletion. */
export function hasKqTankRinseBlock(reason: string | null | undefined, tank: Pick<Tank, "status" | "remainingLitres">) {
  return tank.status === "cleaning" && tank.remainingLitres === 0
    && (reason === "Recette différente dans la cuve." || !!reason?.startsWith("Cuve vide."));
}

/** The current program, not a historical failure, drives the recovery shortcut. */
export function kqWaterProgramBlock(
  program: KqWarehouseCareProgram | undefined,
  link: KqWarehouseIrrigationNetwork["zones"][number] | undefined,
  tank: Tank | undefined,
) {
  if (program?.status !== "blocked" || link?.programKind !== "water"
    || program.zoneId !== link.zoneId || program.stationId !== link.stationId) return undefined;
  const hasTank = tank?.stationId === program.stationId;
  if (link.status === "invalid" && hasTank) {
    return { reason: "Raccordement à vérifier", action: "link" } as const;
  }
  if (hasTank && link.status === "connected" && hasKqTankRinseBlock(program.reason, tank)) {
    return { reason: "Cuve à rincer avant remplissage", action: "tank" } as const;
  }
  if (hasTank && link.status === "connected" && program.reason === "Recette différente dans la cuve."
    && tank.recipe === "nutrition" && tank.remainingLitres > 0) {
    return { reason: "Solution nutritive dans la cuve", action: "tank-conflict" } as const;
  }
  const reason = program.reason?.startsWith("Cuve vide.") ? "Cuve vide"
    : program.reason === "Volume insuffisant pour irriguer toute la zone." ? "Pas assez d’eau dans la cuve"
    : program.reason || "Vérifie le suivi";
  const canOpenTank = hasTank && link.status === "connected"
    && (reason === "Cuve vide" || reason === "Pas assez d’eau dans la cuve");
  return { reason, action: canOpenTank ? "tank" : "follow" } as const;
}
