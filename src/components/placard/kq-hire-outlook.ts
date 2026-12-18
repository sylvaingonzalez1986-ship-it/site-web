import { formatKqCash as money } from "@/lib/kanab-quest-equipment";
import { previewKqHirePayroll } from "@/lib/kanab-quest-staff";

export function hireReturnRows(projection: ReturnType<typeof previewKqHirePayroll>): [string, string][] {
  return projection.returns.map(({ hours, hireCents, dueCents, balanceCents }) => [
    `Retour dans ${hours} h réelles`,
    `${money(hireCents)} pour ce contrat · ${money(dueCents)} pour toute l’équipe · ${balanceCents < 0 ? "manque " + money(-balanceCents) : "reste " + money(balanceCents)}`,
  ]);
}
export const hireAssumptions = "Paies cumulées, même sans missions, avec impayés et indemnités de fin prévus. Hors nouvelles heures, congés, ventes, autres dépenses et règlements entre-temps.";
