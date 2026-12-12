import { CHANVRIER_CAREER_LEVEL_XP, getChanvrierCareerProgress, getChanvrierEquipmentAccess, type ChanvrierCareerSnapshot } from "./chanvrier-career";
import type { ChanvrierProgress } from "./chanvrier-progress";
import type { KqMissionCode } from "./kanab-quest-missions";

const grades = [
  ["Héritier de la grange", "Héritière de la grange"],
  ["Apprenti", "Apprentie"],
  ["Compagnon", "Compagnonne"],
  ["Chanvrier", "Chanvrière"],
  ["Artisan", "Artisane"],
  ["Chef d’atelier", "Cheffe d’atelier"],
  ["Chef de culture", "Cheffe de culture"],
  ["Maître chanvrier", "Maîtresse chanvrière"],
  ["Pilier du Quartier", "Pilier du Quartier"],
  ["Légende de la grange", "Légende de la grange"],
] as const;

export function kqGradeName(level: number, gender?: string) {
  return grades[level - 1]?.[gender === "female" ? 1 : 0] ?? "Grade inconnu";
}

export function validCareer(career?: ChanvrierCareerSnapshot | null): career is ChanvrierCareerSnapshot {
  return !!career && Number.isSafeInteger(career.xp) && career.xp >= 0
    && getChanvrierCareerProgress(career.xp).level === career.level
    && !!career.processingPractice;
}

// Storage records presentation only. Never grant, persist or compute account XP here.
export function promotionCheck(previous: string | null, level: number) {
  const prior = Number(previous);
  const known = Number.isSafeInteger(prior) && prior >= 1 && prior <= CHANVRIER_CAREER_LEVEL_XP.length;
  return { announce: known && level > prior, record: String(known ? Math.max(level, prior) : level) };
}

const workshopGrades: Record<number, [string, string]> = {
  3: ["SIFT-TRAY", "Tamisage à sec"],
  4: ["PRESS-0600", "Presse à rosin"],
  5: ["WASHER-25L", "Machine à eau-glace"],
  6: ["AUTO-SIEVE", "Collecteur AutoSieve"],
  8: ["FREEZE-DRYER", "Sécheur de hash"],
  10: ["STATIC-PLASMA", "Séparateur statique"],
};
export function careerStep(career: ChanvrierCareerSnapshot) {
  const piece = workshopGrades[career.level];
  if (piece) {
    const [code, label] = piece;
    const gate = getChanvrierEquipmentAccess(career, code);
    const expansion = career.level === 10 ? "Second entrepôt dès la 5ᵉ tente. " : career.level === 5 ? "3ᵉ tente possible. " : career.level === 3 ? "2ᵉ tente possible. " : "";
    return { code, detail: expansion + label + " · " + (gate.reason || "niveau et pratique acquis. Achat sous conditions."), action: "Voir la machine" };
  }
  if (career.level === 9) return { code: undefined, detail: "Donne une enseigne à ta grange sur cet appareil.", action: "Choisir mon enseigne" };
  if (career.level === 7) return { code: undefined, detail: "Niveau requis pour la 4ᵉ tente atteint. Agrandissement payant.", action: "Voir l’entrepôt" };
  return { code: undefined, detail: career.level === 2 ? "Prérequis de niveau atteint pour la pièce séchoir. Vérifie ton matériel et ton budget." : "Ton matériel de départ.", action: "Voir l’équipement" };
}

// Deliberately separate from achievements: no extra family, grant, currency or mission.
// The progress RPC has neither bed IDs, comparative drying traces nor treatment outcomes.
// Name the narrower facts it can attest instead of inferring those historic details.
export function careerMemories(data: Pick<ChanvrierProgress, "missions" | "metrics" | "career">) {
  function count(n?: number) { return Number.isSafeInteger(n) && n! >= 0 ? n! : null; }
  function mission(code: KqMissionCode) {
    return count(data.missions.find(item => item.code === code)?.progress);
  }
  return [
    { id: "sale", title: "Premier sachet vendu", condition: "Vendre un sachet en ligne. Une annonce seule ne compte pas.", value: mission("first-online-sale"), target: 1, unit: "vente" },
    { id: "cycles", title: "La relève", condition: "Terminer deux cultures officielles, quel que soit le bac.", value: count(data.career?.completedCultures), target: 2, unit: "cultures" },
    { id: "aroma", title: "Du nez", condition: "Vendre en ligne une fleur avec les deux arômes demandés, au quota et à la qualité requis.", value: mission("online-aroma-duo"), target: 1, unit: "duo" },
    { id: "lots", title: "La patience en double", condition: "Terminer l’affinage de deux lots distincts. La méthode de séchage ne compte pas ici.", value: mission("five-curings"), target: 2, unit: "lots" },
    { id: "care", title: "Le geste ciblé", condition: "Déclencher le combo « PBI ciblée » dans une culture terminée. Cela ne garantit pas la guérison.", value: count(data.metrics["natural-defense"]), target: 1, unit: "combo" },
  ].map(item => ({ ...item, earned: item.value !== null && item.value >= item.target }));
}
