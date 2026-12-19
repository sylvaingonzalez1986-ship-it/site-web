import { NextResponse } from "next/server";
import { readRequestBody } from "@/lib/body-size-guard";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { withKqInputLabel } from "@/lib/supabase/kq-input-labels";
import { KQ_TCO_ACCOUNT, parseKqTcoRequest, type KqTcoSnapshot } from "@/lib/kq-tco-workbench";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { settleKqCultureCycles } from "@/lib/supabase/kanab-quest-culture-cycle-backend";

import {settleKqIncidents} from "@/lib/supabase/kanab-quest-incidents-backend";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
const errors: Record<string, string> = {
  kq_tco_part_unknown: "Cette pièce ne correspond pas à cette cuve.",
  kq_tco_part_limit: "Tu as déjà huit pièces de rechange de ce type.",
  kq_tco_part_stock: "Achète une pièce de rechange avant de la monter.",
  kq_tco_part_not_due: "Cette pièce fonctionne encore. Garde la rechange en réserve.",
  kq_tco_part_worn: "Une pièce est à remplacer avant de lancer un cycle.",
  kq_tco_recipe: "Cette recette n’est pas disponible pour ce volume.",
  kq_tco_mineral_stock: "Il faut deux portions libres de sel d’Epsom dans le stock de soins.",
  kq_tco_mineral_volume: "Le lot magnésium s’utilise par apports de 1 L de jeu.",
  kq_tco_incident: "Ce lot magnésium est réservé aux cultures avec le suivi des carences. Essaie le lot classique.",
  kq_tco_invalid: "Cette action n’est pas valide.",
  kq_tco_replay: "Cette demande a déjà servi pour une autre opération.",
  kq_tco_profile: "Ouvre d’abord ton entrepôt.",
  kq_tco_quote: "Le coût a changé. Vérifie le devis actualisé.",
  kq_tco_cash: "La trésorerie est insuffisante.",
  kq_tco_owned: "Tu possèdes déjà ce kit.",
  kq_tco_floor_changed: "Le plan ou la position de la cuve a changé. Actualise avant de confirmer.",
  kq_tco_floor_blocked: "Cette case est occupée, inaccessible ou bloque un passage. Choisis-en une autre.",
  kq_tco_floor_required: "Place la cuve sur le plan avant de l’utiliser.",
  kq_tco_missing: "Installe d’abord ta cuve.",
  kq_tco_layout: "Enregistre d’abord le plan de ton entrepôt.",
  kq_tco_busy: "Récupère le lot en cours avant de relancer la cuve.",
  kq_tco_clean: "La cuve doit être propre pour lancer un cycle.",
  kq_tco_stock: "Les ingrédients ne suffisent pas pour ce volume.",
  kq_tco_lot: "Ce lot n’est plus disponible pour cette opération.",
  kq_tco_zone: "Cette zone n’est pas accessible ou n’a plus de culture en cours.",
  kq_tco_water: "La culture n’a pas besoin de cette quantité. Actualise ses besoins.",
  player_work_exhausted: "Ton personnage a utilisé ses heures pour cette journée de jeu.",
  kq_preparation_operator_busy: "Ton personnage est déjà pris par une autre intervention.",
};
async function handle(request?: Request) {
  const json = (body: object, status = 200, scope?: string) => NextResponse.json(body, { status, headers: scope ? { ...headers, [KQ_TCO_ACCOUNT]: scope } : headers });
  if (!await isKqGameRequestEnabled()) return json({ error: "Introuvable." }, 404);
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return json({ error: "Non autorisé." }, 401);
  const user = session.customerId;
  let next: ReturnType<typeof parseKqTcoRequest> = null;
  if (request) {
    if (request.headers.get(KQ_TCO_ACCOUNT) !== user) return json({ error: "Le compte a changé. Actualise l’atelier." }, 409, user);
    const ip = getRequestIp(request), key = `kq-tco:${user}:${ip}`;
    const rate = await hitRateLimit({ key, windowSeconds: 60, maxHits: 30 });
    if (!rate.allowed) {
      logRateLimitRejection({ endpoint: "POST /api/arena/placard/warehouse/tco", key, ip, windowSeconds: 60, maxHits: 30, retryAfterSeconds: rate.retryAfterSeconds });
      return NextResponse.json({ error: "Trop de demandes. Réessaie dans un instant." }, { status: 429, headers: { ...headers, [KQ_TCO_ACCOUNT]: user, "Retry-After": String(rate.retryAfterSeconds) } });
    }
    if (Number(request.headers.get("Content-Length") ?? 0) > 4096) return json({ error: "Demande trop volumineuse." }, 413, user);
    const bounded = await readRequestBody(request);
    if (!bounded.ok) return bounded.response;
    next = parseKqTcoRequest(await bounded.body.json().catch(() => null));
    if (!next) return json({ error: errors.kq_tco_invalid }, 400, user);
  }
  try {
    if (next?.command.action === "apply") await settleKqIncidents(user,await settleKqCultureCycles(user));
    const result = await createSupabaseServiceClient().rpc("rpc_kq_tco", { p_user_id: user, p_request_key: next?.requestKey ?? null, p_command: next?.command ?? null });
    if (result.error) {
      const known = result.error.message.split(/[^a-z_]/).find(token => Object.hasOwn(errors, token));
      return known ? json({ error: errors[known] }, 409, user) : json({ error: "Atelier TCO momentanément indisponible." }, 503, user);
    }
    const snapshot: KqTcoSnapshot = result.data;
    if (!snapshot) return json({ error: errors.kq_tco_profile }, 409, user);
    return json({ ...snapshot, serviceParts: snapshot.serviceParts?.map(withKqInputLabel) }, 200, user);
  } catch {
    return json({ error: "Atelier TCO momentanément indisponible." }, 503, user);
  }
}
export async function GET() { return handle(); }
export async function POST(request: Request) { return handle(request); }
