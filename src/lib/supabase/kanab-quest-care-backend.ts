import "server-only";
import {randomUUID} from "node:crypto";
import {isKqBedPbiCode} from "@/lib/kq-pbi-cohort";
import {isKqPbiPlacement,kqPbiMedium,kqPbiPlacementSector,type KqPbiPlacement} from "@/lib/kq-pbi-placement";
import { publicKqIncidentRun } from "@/lib/kanab-quest-incident-run";
import { settleKqIncidents, kqQueueRunCare } from "./kanab-quest-incidents-backend";
import { settleKqCultureCycles } from "./kanab-quest-culture-cycle-backend";
import { getKqCareFocusSectors } from "@/lib/kanab-quest-care-reserve";

import { applyKqCareProduct, canApplyKqCareProduct, canPerformKqBasicCare, getKqCarePricing, getKqCareProduct, KQ_CARE_PRODUCTS, performKqBasicCare } from "@/lib/kanab-quest-care";
import { isKqCarePurchaseId, isKqCarePurchasesPage, type KqCarePurchasesPage } from "@/lib/kanab-quest-care-purchases";
import { getKqCareSectors, isKqCareSector, sameKqCareSector, type KqCareSector } from "@/lib/kanab-quest-care-spatial";
import type { KqGameState } from "@/lib/kanab-quest-game";
import { encodeKqSave, parseKqGameSave } from "@/lib/kanab-quest-persistence";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { settleKqStaffIfAvailable } from "./kanab-quest-staff-backend";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function assertId(value: string) {
  if (!UUID.test(value)) throw new Error("Demande de suivi invalide.");
}

export type KqCareInventoryItem = { productCode: string; quantity: number; deliveryAt?: string; legacyQuantity?: number; areaQuantity?: number; zoneQuantities?: Record<string, number> };
export type KqCareShopSnapshot = { cashCents: number; basicCarePriceCents?: number; areaM2?: number | null; pricingUnits?: number; runId?: string | null; inventory: KqCareInventoryItem[]; catalog: typeof KQ_CARE_PRODUCTS };
export type KqCareInterventionResult = { pbiCoverage?: number | null; inputCoverage?: number | null; state: KqGameState; updatedAt: string; inventory: KqCareInventoryItem[]; cashCents: number; chargedCents: number; replayed: boolean };

function careError(operation: string, error: { message: string }): never {
  const messages: Record<string, string> = {
    kq_care_insufficient_cash: "Trésorerie insuffisante pour cet achat.",
    kq_care_basic_insufficient_cash: "Trésorerie insuffisante pour cet entretien.",
    kq_care_price_changed: "Le prix ou la surface a changé. Actualise le suivi avant de confirmer.",
    kq_care_stock_unavailable: "Ce produit n’est plus disponible dans ton stock.",
    kq_pbi_zone_stock: "Pas assez de doses disponibles pour toute la zone. Aucun lâcher effectué.",
    kq_preparation_stock: "Le stock de ce produit a changé. Actualise le suivi pour vérifier les charges restantes.",
    kq_preparation_reserved: "Cette zone a épuisé le stock disponible au semis. Les achats suivants serviront aux prochaines cultures.",
    warehouse_care_locked: "Achète les produits à l’entrepôt avant le semis. Cette culture utilise son stock de départ encore disponible.",
    kq_preparation_cash: "Trésorerie insuffisante pour cet achat.",
    kq_preparation_request_mismatch: "Cette demande a déjà été utilisée pour une autre opération.",
    kq_stale_run: "La culture a évolué. Recharge son suivi avant d’intervenir.",
    kq_run_unavailable: "Culture active introuvable.",
    kq_care_request_mismatch: "Cette demande a déjà été utilisée pour une autre intervention.",
    kq_care_invalid_target: "Choisis une case cultivée de 1 m² pour ce produit.",
    kq_care_invalid_request: "Demande de suivi invalide.",
    kq_care_legacy_run: "Cette culture conserve ses anciennes règles jusqu’à sa fin.",
  };
  const known = Object.entries(messages).find(([code]) => error.message.includes(code));
  if (known) throw new Error(known[1]);
  throw new Error(`[supabase:${operation}] ${error.message}`);
}

export async function getKqCareShopSnapshot(userId: string, runId?: string): Promise<KqCareShopSnapshot> {
  assertId(userId);
  if (runId) assertId(runId);
  const result = await createSupabaseServiceClient().rpc("rpc_kq_care_shop_v2", { p_user_id: userId, p_run_id: runId ?? null });
  if (result.error) careError("rpc_kq_care_shop_v2", result.error);
  const snapshot = result.data as Omit<KqCareShopSnapshot, "catalog"> & { prices: Record<string, number> };
  if (!snapshot?.prices || KQ_CARE_PRODUCTS.some(product => !Number.isSafeInteger(snapshot.prices[product.code]) || snapshot.prices[product.code] <= 0)) throw new Error("Tarifs des intrants indisponibles.");
  return { ...snapshot, catalog: KQ_CARE_PRODUCTS.map(product => ({ ...product, priceCents: snapshot.prices[product.code] })) };
}

export async function purchaseKqCareProduct(input: { userId: string; productCode: string; quantity: number; requestKey: string; runId?: string; expectedPriceCents?: number }) {
  assertId(input.userId);
  assertId(input.requestKey);
  if (input.runId) assertId(input.runId);
  if (!getKqCareProduct(input.productCode) || !Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 20) {
    throw new Error("Produit ou quantité invalide.");
  }
  const result = await createSupabaseServiceClient().rpc("rpc_kq_purchase_care_v2", {
    p_user_id: input.userId, p_product_code: input.productCode, p_quantity: input.quantity, p_request_key: input.requestKey,
    p_run_id: input.runId ?? null, p_expected_price_cents: input.expectedPriceCents ?? null,
  });
  if (result.error) careError("rpc_kq_purchase_care_v2", result.error);
  return result.data as { cashCents: number; inventory: KqCareInventoryItem[]; totalPriceCents: number; replayed: boolean };
}

const targetPbi=(code:string|null,placement:KqPbiPlacement)=>!!code&&isKqBedPbiCode(code)&&kqPbiMedium(code)===placement.medium;
export async function applyKqPlayerCare(input: {
  confirmedFocus?: true; placement?:KqPbiPlacement; expectedPbiCoverage?:number; expectedInputCoverage?:number;
  userId: string; runId: string; productCode?: string; action?: "basic"; basicPriceCents?: number; target?: KqCareSector; requestKey: string; expectedUpdatedAt?: string;
}): Promise<KqCareInterventionResult> {
  assertId(input.userId);
  assertId(input.runId);
  assertId(input.requestKey);
  const productCode = input.action === "basic" ? null : input.productCode;
  if (productCode === undefined || (productCode !== null && !getKqCareProduct(productCode))) throw new Error("Intervention invalide.");
  if (input.target !== undefined && (!isKqCareSector(input.target) || productCode === null)) {
    careError("rpc_kq_apply_care", { message: "kq_care_invalid_target" });
  }
  if(input.placement!==undefined&&(!isKqPbiPlacement(input.placement)||!targetPbi(productCode,input.placement)||!input.target))
    throw new Error("Choisis un point adapté à cet auxiliaire dans la coupe.");
  const coverage=input.expectedPbiCoverage;
  if(coverage!==undefined&&(!input.placement||!Number.isSafeInteger(coverage)||coverage<2||coverage>1600))
    throw new Error("Surface de lâcher invalide.");
  const inputCoverage=input.expectedInputCoverage;
  if (inputCoverage!==undefined&&(!input.target||input.placement||coverage!==undefined||input.confirmedFocus||
    !Number.isSafeInteger(inputCoverage)||inputCoverage<2||inputCoverage>100||
    !productCode||getKqCareProduct(productCode)?.kind!=="input"))
    throw new Error("Surface de soin invalide.");
  const verifyCoverage=(receipt:KqCareInterventionResult)=>{
    if((receipt.pbiCoverage??1)!==(coverage??1)||(receipt.inputCoverage??1)!==(inputCoverage??1))
      careError("rpc_kq_care_intervention_receipt",{message:"kq_care_request_mismatch"});
  };
  const target = input.target && { zoneId: input.target.zoneId, x: input.target.x, y: input.target.y };
  const supabase = createSupabaseServiceClient();
  // Replay lookup precedes state eligibility: a retry can arrive after the stage
  // advanced or the run completed, and must never consume a second charge.
  const readReceipt = async (): Promise<KqCareInterventionResult | null> => {
    const receipt = await supabase.rpc("rpc_kq_care_intervention_receipt", {
      p_user_id: input.userId, p_run_id: input.runId, p_request_key: input.requestKey, p_product_code: productCode,
      ...(target ? { p_target: target } : {}),
    });
    if (receipt.error) careError("rpc_kq_care_intervention_receipt", receipt.error);
    const stored = receipt.data as KqCareInterventionResult | null;
    if(stored)verifyCoverage(stored);
    return stored ? { ...stored, state: publicKqIncidentRun(stored.state) } : null;
  };
  const replay = await readReceipt();
  if (replay) return replay;
  // A simultaneous request may have committed between the preflight and run read.
  const replayOrReject = async (message: string) => {
    const committed = await readReceipt();
    if (committed) return committed;
    throw new Error(message);
  };
  // A former "free" button or a stale quote cannot authorize a new debit.
  // Receipt replays above keep their recorded amount, including historical 0.
  if (productCode === null && (!Number.isSafeInteger(input.basicPriceCents) || (input.basicPriceCents ?? 0) <= 0)) careError("rpc_kq_apply_care", { message: "kq_care_price_changed" });

  await settleKqStaffIfAvailable(input.userId);
  const loadRun = () => supabase.from("kq_runs").select("state,status,updated_at")
    .eq("id", input.runId).eq("user_id", input.userId).maybeSingle();
  let run = await loadRun();
  if (run.data?.state?.incidentVersion === 1) {
    const clock = await settleKqCultureCycles(input.userId);
    await settleKqIncidents(input.userId, clock);
    run = await loadRun();
  }
  if (run.error) careError("kq_runs:care", run.error);
  if (!run.data || run.data.status !== "active") return replayOrReject("Culture active introuvable.");
  if (input.expectedUpdatedAt && input.expectedUpdatedAt !== run.data.updated_at) return replayOrReject("La culture a évolué. Recharge son suivi avant d’intervenir.");
  const state = parseKqGameSave(encodeKqSave(run.data.state));
  if (!state) throw new Error("État du suivi invalide. Actualise la culture.");
  if (productCode === null && input.basicPriceCents !== getKqCarePricing(state).basicCarePriceCents) careError("rpc_kq_apply_care", { message: "kq_care_price_changed" });
  if (state.campaign && state.campaign.leaderRunId !== input.runId) throw new Error("Ouvre la campagne commune pour intervenir sur ces cultures.");
  if (state.rulesVersion !== 3) throw new Error("Cette culture conserve ses anciennes règles jusqu’à sa fin.");
  if(input.placement&&target&&(!state.incidentSimulation||state.campaign||!sameKqCareSector(target,kqPbiPlacementSector(getKqCareSectors(state),target.zoneId,input.placement))))
    return replayOrReject("Le secteur du lâcher n’est plus disponible. Aucune dose utilisée.");
  if(coverage!==undefined){
    const cells=getKqCareSectors(state).filter(cell=>cell.zoneId===target?.zoneId);
    if(!target||!productCode||!state.warehousePreparations?.[target.zoneId]||state.incidentVersion!==1||cells.length!==coverage)
      return replayOrReject("La surface de la zone a changé. Vérifie le nombre de doses.");
    for(const cell of cells){
      const check=canApplyKqCareProduct(state,productCode,cell);
      if(!check.allowed)return replayOrReject(check.reason);
    }
  }
  if (inputCoverage!==undefined) {
    const cells=getKqCareSectors(state).filter(cell=>cell.zoneId===target?.zoneId);
    if (!target||!productCode||state.incidentVersion!==1||!state.incidentSimulation||state.campaign||
       cells.length!==inputCoverage||!sameKqCareSector(target,cells[0]))
      return replayOrReject("La surface de la zone a changé. Vérifie le nombre de charges.");
    // Compute the exact sequence of ordinary single-cell interventions on the
    // authoritative save. The database commits the whole sequence or none of it.
    let next=state;
    const steps=[];
    for (const [index,cell] of cells.entries()) {
      const check=canApplyKqCareProduct(next,productCode,cell);
      if(!check.allowed)return replayOrReject(check.reason);
      const key=index===0?input.requestKey:randomUUID();
      const simulation=kqQueueRunCare(next,productCode,key,cell);
      if(!simulation||simulation===next.incidentSimulation)return replayOrReject("Suivi de la zone indisponible. Aucun soin enregistré.");
      const applied=applyKqCareProduct(next,productCode,cell);
      steps.push({key, target:cell, care:applied.care, simulation});
      next={...applied,incidentSimulation:simulation};
    }
    const result=await supabase.rpc("rpc_kq_apply_input_zone",{
      p_user_id:input.userId,p_run_id:input.runId,p_product_code:productCode,
      p_request_key:input.requestKey,p_expected_updated_at:run.data.updated_at,
      p_target:target,p_expected_coverage:inputCoverage,p_steps:steps,
    });
    if(result.error)careError("rpc_kq_apply_input_zone",result.error);
    const stored=result.data as KqCareInterventionResult;
    verifyCoverage(stored);
    return {...stored,state:publicKqIncidentRun(stored.state)};
  }
  if (!target && productCode && getKqCareSectors(state).length) {
    careError("rpc_kq_apply_care", { message: "kq_care_invalid_target" });
  }
  const permission = productCode === null ? canPerformKqBasicCare(state) : canApplyKqCareProduct(state, productCode, target);
  if (!permission.allowed) return replayOrReject(permission.reason);
  if (state.incidentVersion !== 1 && input.confirmedFocus && productCode && target) {
    const product = getKqCareProduct(productCode);
    if (!product || !getKqCareFocusSectors(state, product, true).some(cell =>
      cell.zoneId === target.zoneId && cell.x === target.x && cell.y === target.y)) {
      return replayOrReject("Le diagnostic de cette case a changé. Vérifie le foyer avant le soin.");
    }
  }
  // Only the server computes this transition. The browser quote confirms a
  // known price; it never sets the charge. SQL rechecks price/version under lock.
  const nextState = productCode === null ? performKqBasicCare(state) : applyKqCareProduct(state, productCode, target);
  const args = {
    p_user_id: input.userId, p_run_id: input.runId, p_product_code: productCode,
    p_request_key: input.requestKey, p_expected_updated_at: run.data.updated_at, p_next_state: nextState,
    ...(productCode === null ? { p_basic_price_cents: input.basicPriceCents } : {}),
  };
  const simulation = kqQueueRunCare(state, productCode ?? "maintain", input.requestKey, target, undefined, input.placement?{
    medium:input.placement.medium,x:input.placement.x,y:input.placement.y,at:new Date().toISOString()
  }:undefined,coverage);
  if(coverage!==undefined&&!simulation)throw new Error("Lâcher de zone indisponible.");
  const result = coverage!==undefined
    ? await supabase.rpc("rpc_kq_apply_pbi_zone",{...args,p_simulation:simulation,p_expected_coverage:coverage})
    : simulation
    ? await supabase.rpc("rpc_kq_apply_incident_care", { ...args, p_simulation: simulation })
    : await supabase.rpc("rpc_kq_apply_care", args);
  if (result.error) careError("rpc_kq_apply_care", result.error);
  const stored = result.data as KqCareInterventionResult;
  verifyCoverage(stored);
  return { ...stored, state: publicKqIncidentRun(stored.state) };
}

export async function getKqCarePurchaseRegister(userId: string, before?: string): Promise<KqCarePurchasesPage> {
  assertId(userId);
  const split = before?.split("|");
  if (split && (split.length !== 2 || !Number.isFinite(Date.parse(split[0])) || !isKqCarePurchaseId(split[1]))) throw new Error("Page du registre invalide.");
  const result = await createSupabaseServiceClient().rpc("rpc_kq_care_purchase_register", {
    p_user_id: userId, p_before_at: split?.[0] ?? null, p_before_id: split?.[1] ?? null,
  });
  if (result.error) careError("rpc_kq_care_purchase_register", result.error);
  if (!isKqCarePurchasesPage(result.data)) throw new Error("Registre des achats incomplet. Actualise pour réessayer.");
  return result.data;
}
