import { NextResponse } from "next/server";
import { readRequestBody } from "@/lib/body-size-guard";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { settleKqCultureCycles } from "@/lib/supabase/kanab-quest-culture-cycle-backend";
import { encodeKqSave, parseKqGameSave } from "@/lib/kanab-quest-persistence";
import {
  isKqPlantCheckpoint, isKqPlantGeneration, isKqPlantRequest,
  KQ_INITIAL_BETA_GENERATION, prepareKqPlantCommand, supportsKqPlantCare,
} from "@/lib/kq-plant-care";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ runId: string }> };
const headers = {"Cache-Control":"private, no-store, max-age=0"};
const fail = (status: number, error: string) => NextResponse.json({error},{status,headers});
const conflict = () => fail(409,"Ce geste ou cette culture n’est plus disponible. Actualise le bac.");
const staleGeneration = () => fail(409,"Cette partie a changé de génération. Recharge le jeu avant de continuer.");

async function handle(request: Request, context: Context, write: boolean) {
  if (!await isKqGameRequestEnabled()) return fail(404,"Introuvable.");
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return fail(401,"Non autorisé.");
  const owner = session.customerId;
  const {runId} = await context.params;
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(runId)) return fail(400,"Culture invalide.");
  const ip = getRequestIp(request);
  const policy = {key:`kq_plant:${owner}:${ip}`,windowSeconds:60,maxHits:60};
  const limit = await hitRateLimit(policy);
  if (!limit.allowed) {
    logRateLimitRejection({...policy,endpoint:`${write ? "POST" : "GET"} /api/arena/placard/runs/[runId]/plant`,ip,
      retryAfterSeconds:limit.retryAfterSeconds});
    return NextResponse.json({error:"Trop d’actions rapprochées."},
      {status:429,headers:{...headers,"Retry-After":String(limit.retryAfterSeconds)}});
  }
  let command;
  if (write) {
    const body = await readRequestBody(request,1024);
    if (!body.ok) return body.response;
    const value: unknown = await body.body.json().catch(()=>null);
    if (value && typeof value==="object" && !("expectedGeneration" in value)) return staleGeneration();
    if (!isKqPlantRequest(value)) return fail(400,"Geste invalide.");
    command = value;
  }
  try {
    const db = createSupabaseServiceClient();
    const epoch = await db.from("kq_beta_reset_notices").select("version").eq("user_id",owner).maybeSingle();
    if (epoch.error) throw epoch.error;
    const generation = epoch.data?.version ?? KQ_INITIAL_BETA_GENERATION;
    if (!isKqPlantGeneration(generation)) throw new Error("invalid_kq_beta_generation");
    if (command && generation!==command.expectedGeneration) return staleGeneration();
    const {serverNow} = await settleKqCultureCycles(owner);
    const {data:run,error} = await db.from("kq_runs").select("state,status,updated_at,warehouse_zone_id,campaign_id")
      .eq("user_id",owner).eq("id",runId).maybeSingle();
    if (error) throw error;
    if (!run) return fail(404,"Culture introuvable.");
    const state = parseKqGameSave(encodeKqSave(run.state));
    if (run.status !== "active" || run.campaign_id || !state || !supportsKqPlantCare(state)
      || state.cultureDead || state.phase === "complete" || state.stageIndex >= 5
      || state.warehouse?.zoneId !== run.warehouse_zone_id) return conflict();
    if (!command) return NextResponse.json({serverNow,cycle:state.cultureCycle,stageIndex:state.stageIndex,
      zoneId:run.warehouse_zone_id,generation,powerOutage:state.powerOutage===true,plantCare:state.plantCare ?? null},{headers});
    const result = prepareKqPlantCommand(state,Date.parse(serverNow),command);
    const revision = state.plantCare?.revision ?? 0;
    if (!result && command.expectedRevision>=revision) return conflict();
    // Even when the local checkpoint matches, only the SQL receipt proves
    // acceptance; an older retry can retrieve the current checkpoint safely.
    const saved = await db.rpc("rpc_kq_plant_command",{
      p_user_id:owner,p_run_id:runId,p_expected_updated_at:run.updated_at,
      p_generation:generation,p_zone_id:command.expectedZoneId,p_expected_revision:command.expectedRevision,
      p_stage:command.expectedStageIndex,p_tick:command.expectedTick,p_command:command.command,
      p_care:result&&!result.replayed?result.plantCare:null,
    });
    if (saved.error) throw saved.error;
    if (!saved.data || typeof saved.data.replayed !== "boolean" || !isKqPlantCheckpoint(saved.data.plantCare,state.cultureCycle)) return conflict();
    return NextResponse.json({plantCare:saved.data.plantCare,serverNow,generation,powerOutage:state.powerOutage===true,replayed:saved.data.replayed},{headers});
  } catch {
    return fail(503,"La conduite de la plante est momentanément indisponible. Réessaie.");
  }
}

export function GET(request: Request, context: Context) { return handle(request,context,false); }
export function POST(request: Request, context: Context) { return handle(request,context,true); }
