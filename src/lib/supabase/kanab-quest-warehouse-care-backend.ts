import "server-only";

import type { KqWarehouseCareCommand, KqWarehouseCareSnapshot } from "@/lib/kanab-quest-warehouse-care";
import { createSupabaseServiceClient } from "./admin";

const errors: Record<string, string> = {
  kq_care_order_invalid: "Cette demande de soin est invalide.",
  kq_care_order_profile: "Ouvre ton entrepôt pour accéder aux soins.",
  kq_care_order_quote_changed: "Les besoins ou les ressources ont changé. Relis le devis avant de confirmer.",
  kq_care_order_no_targets: "Aucune des zones sélectionnées ne peut recevoir ce soin.",
  kq_care_order_queue_full: "La file d’interventions est pleine.",
  kq_care_order_mission_started: "Cette intervention ne fait plus partie des missions en attente.",
  kq_care_order_conflict: "Cette demande a déjà servi pour une autre intervention.",
  kq_care_order_zone: "Cette zone n’a plus de culture à soigner.",
  kq_care_order_station: "Cette centrale ne dessert plus la zone enregistrée.",
};

export async function getKqWarehouseCare(userId: string, command?: KqWarehouseCareCommand): Promise<KqWarehouseCareSnapshot> {
  const { data, error } = await createSupabaseServiceClient().rpc("rpc_kq_warehouse_care_orders", {
    p_user_id: userId,
    p_command: command ?? null,
  });
  if (error || !data) {
    const feedback = error?.message.split(/[^a-z_]+/).find(code => Object.hasOwn(errors, code));
    throw new Error(feedback ? errors[feedback] : "[supabase:kq-warehouse-care] Service indisponible.");
  }
  return data as KqWarehouseCareSnapshot;
}
