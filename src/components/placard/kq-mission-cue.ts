import { KQ_MISSION_DEFINITIONS, KQ_MISSION_COPY, type KqMission, type KqMissionTrack } from "@/lib/kanab-quest-missions";
import type { KqGesture } from "./KqGestureArt";

export const missionArt = {
  culture: "culture", quality: "qualite", preparation: "affinage", online: "en-ligne",
  shops: "partenaires", trim: "taille", staff: "equipe", social: "reseaux",
  collection: "cartes", jury: "jury", finance: "finances", prospecting: "prospection",
} as const satisfies Record<KqMissionTrack, KqGesture>;

const metrics = new Map(KQ_MISSION_DEFINITIONS.map(({ code, metric }) => [code, metric]));

// The meter shows the server count. Keep the condition that makes an action count
// beside it. The complete rules remain in the existing step list.
export function missionCue({ code, target }: Pick<KqMission, "code" | "target">): string {
  const count = target.toLocaleString("fr-FR");
  const s = target === 1 ? "" : "s";
  switch (metrics.get(code)) {
    case "harvests": return "Mène ta culture jusqu’à la récolte.";
    case "varieties": return `Récolte ${count} Buddies différents.`;
    case "beautiful_flowers": return "Récolte une fleur avec au moins 8 points de qualité.";
    case "contest_flowers": return `Réussis ${count} récolte${s} à 14 points de qualité ou plus.`;
    case "contest_varieties": return `Récolte ${count} Buddies différents à 14 points de qualité ou plus.`;
    case "legendary_flowers": return "Vise au moins 26 points et 4 étapes réussies, dont 2 critiques.";
    case "legendary_varieties": return `Pour chacun des ${count} Buddies différents, vise au moins 26 points et 4 étapes réussies, dont 2 critiques.`;
    case "prepared_batches": return "Prépare ta récolte pour la vente.";
    case "cured_lots": return `Laisse ${count} lot${s} finir ${target === 1 ? "son" : "leur"} affinage.`;
    case "transformed_batches": return "Termine une transformation à l’atelier.";
    case "transformed_routes": return "Termine un tamisage, un lavage et un pressage.";
    case "quality_cured_lots": return `Termine l’affinage de ${count} lots notés au moins 8/10.`;
    case "online_sales": return "Vends un premier sachet en ligne.";
    case "clients": return `Garde ${count} clients fidèles en ligne jusqu’à la récompense.`;
    case "online_dual_aroma_sales": return "Vends en ligne un sachet aux 2 arômes demandés. Respecte la qualité et le quota.";
    case "online_satisfied_dual_aroma_periods": return `Sur ${count} périodes distinctes, satisfais un client en ligne avec les 2 arômes demandés.`;
    case "partners": return `Garde ${count} boutique${s} partenaire${s} jusqu’à la récompense.`;
    case "shop_varieties": return `Livre aux boutiques les fleurs de ${count} Buddies différents.`;
    case "shop_quality_grams": return `Livre ${count} g aux boutiques. Chaque vente exige au moins 8/10 de qualité.`;
    case "trimmed_lots": return `Termine le trim de ${count} lot${s} non vide${s}.`;
    case "employee_tasks": return `Fais terminer ${count} mission${s} à ton équipe.`;
    case "social_choices": return `Valide ${count} choix sur tes réseaux. Les relectures ne comptent pas.`;
    case "collection_buddies": return `Garde ${count} Buddies jouables différents jusqu’à la récompense.`;
    case "jury_flowers": return `Présente ${count} lot${s}${target > 1 ? " différents" : ""} au jury individuel.`;
    case "supplier_invoices_paid": return `Règle intégralement ${count} facture${s} fournisseur de montant positif.`;
    case "prospecting_tasks": return `Termine ${count} tournée${s} en solo ou en équipe, même sans contrat.`;
    default: return KQ_MISSION_COPY[code].description;
  }
}
