import "server-only";

import { isKqWarehouseState } from "@/lib/kanab-quest-warehouse";
import type { KqWarehouseCareCommand, KqWarehouseCareSnapshot } from "@/lib/kanab-quest-warehouse-care";
import { hasKqWarehouseIrrigationStation } from "@/lib/kanab-quest-warehouse-stations";
import { createSupabaseServiceClient } from "./admin";
import { settleKqCultureCycles } from "./kanab-quest-culture-cycle-backend";

const errors: Record<string, string> = {
  kq_manual_water_already_planned: "Ce bac a déjà une série d’arrosages. Annule les passages à venir pour en programmer une autre.",
  kq_manual_water_no_access: "Ce bac n’est pas accessible. Libère une allée avant de programmer l’arrosage.",
  kq_manual_water_no_operator: "Cet intervenant n’est plus disponible. Choisis quelqu’un d’autre.",
  kq_care_order_invalid: "Cette demande de soin est invalide.",
  kq_care_order_profile: "Ouvre ton entrepôt pour accéder aux soins.",
  kq_care_order_quote_changed: "Les besoins ou les ressources ont changé. Relis le devis avant de confirmer.",
  kq_care_order_no_targets: "Aucune des zones sélectionnées ne peut recevoir ce soin.",
  kq_care_order_queue_full: "La file d’interventions est pleine.",
  kq_care_order_mission_started: "Cette intervention ne fait plus partie des missions en attente.",
  kq_care_order_conflict: "Cette demande a déjà servi pour une autre intervention.",
  kq_care_order_zone: "Cette zone n’a plus de culture à soigner.",
  kq_care_order_station: "Cette centrale ne dessert plus la zone enregistrée.",
  kq_irrigation_price: "Le prix des lignes a changé. Vérifie le total avant de confirmer.",
  kq_irrigation_line_stock_changed: "Le nombre de lignes possédées a changé. Relis le stock avant de confirmer.",
  kq_irrigation_cash: "La trésorerie est insuffisante pour acheter ces lignes.",
  kq_irrigation_lines: "Pose toutes les lignes nécessaires sur la zone avant de valider.",
  kq_irrigation_route: "Une cloison bloque le tracé. Choisis une autre centrale ou adapte le plan.",
  kq_irrigation_connection: "Raccorde et vérifie chaque zone sélectionnée.",
  kq_irrigation_other_station: "Libère les lignes de cette zone avant de changer de centrale.",
  kq_irrigation_pump_failed: "Centrale en panne. Arrose à la main en attendant.",
  kq_irrigation_unpowered: "Centrale hors tension pour cette culture. Arrose à la main en attendant.",
  kq_irrigation_empty: "La cuve est vide. Prépare le prochain passage.",
  kq_irrigation_flush: "Vidange et rince la cuve avant de changer ou préparer la recette.",
  kq_irrigation_capacity: "Ce passage dépasse les 60 litres de la cuve. Sélectionne moins de zones.",
  kq_irrigation_input: "Ce produit ne passe pas dans les goutteurs. Utilise son parcours d’application.",
  kq_irrigation_stock: "Il manque des doses brutes pour préparer cette solution.",
  kq_irrigation_nutrition_need: "Une zone sélectionnée n’est pas prête pour un apport. Vérifie ses besoins avant de préparer.",
  kq_irrigation_legacy: "Ouvre Mon réseau pour poser les lignes, raccorder la zone et activer un programme.",
  kq_preparation_operator_busy: "Ton personnage est déjà occupé. Attends la fin de sa tâche avant de préparer.",
  player_work_exhausted: "Ton personnage a utilisé ses heures disponibles pour ce jour de jeu.",
};

export async function getKqWarehouseCare(userId: string, command?: KqWarehouseCareCommand): Promise<KqWarehouseCareSnapshot> {
  return (await getKqWarehouseCareWithClock(userId,command)).care;
}

export async function getKqWarehouseCareWithClock(userId:string,command?:KqWarehouseCareCommand){
  const client = createSupabaseServiceClient();
  // Unlike the other network commands, a line purchase carries no station ID.
  if (command?.action === "buy-lines") {
    const room = await client.rpc("rpc_kq_observe_warehouse_room", { p_user_id: userId });
    if (room.error) throw new Error("[supabase:kq-warehouse-care] Plan indisponible.");
    const state: unknown = room.data?.state;
    if (!isKqWarehouseState(state) || !hasKqWarehouseIrrigationStation(state)) {
      throw new Error("Les lignes sont réservées aux joueurs qui possèdent déjà une centrale d’irrigation.");
    }
  }
  const clock=await settleKqCultureCycles(userId);
  const { data, error } = await client.rpc("rpc_kq_warehouse_care_orders", {
    p_user_id: userId,
    p_command: command ?? null,
  });
  if (error || !data) {
    const feedback = error?.message.split(/[^a-z_]+/).find(code => Object.hasOwn(errors, code));
    throw new Error(feedback ? errors[feedback] : "[supabase:kq-warehouse-care] Service indisponible.");
  }
  return {care:data as KqWarehouseCareSnapshot,clock};
}
