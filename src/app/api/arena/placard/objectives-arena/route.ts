import { kqObjectiveOwnerMatches, kqObjectiveOwnerHeaders } from "@/lib/kq-objective-owner";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqPlayerIdentityEnabled } from "@/lib/kanab-quest-player-request-access";
import { arenaPublicPlayerKey } from "@/lib/arena-public-player-key";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { createArenaObjectiveSource } from "@/lib/kq-v8/objectives-depot.mjs";
import { readArenaObjectives } from "@/lib/kq-v8/objectives.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control":"private, no-store, max-age=0", "Vary":"Cookie" };

function fail(status:number,error:string,extraHeaders?:Record<string,string>) {
  return Response.json({error},{status,headers:{...headers,...extraHeaders}});
}

export async function GET(request:Request) {
  if(new URL(request.url).search) return fail(400,"Demande incorrecte.");
  try {
    const session=await getCurrentCustomerSessionByBackend("identity");
    if(!session)return fail(401,"Connecte-toi à Kanab Quest.");
    if(!await isKqPlayerIdentityEnabled(session))return fail(403,"L’accès à la bêta est fermé pour ce compte.");
    const owner=session.customerId;
    if(!kqObjectiveOwnerMatches(request,owner))return fail(409,"Le compte a changé. Recharge le jeu.");
    const ip=getRequestIp(request);
    const policy={key:`kq:objectives-arena:${owner}:${ip}`,windowSeconds:60,maxHits:15};
    const limit=await hitRateLimit(policy);
    if(!limit.allowed) {
      logRateLimitRejection({...policy,endpoint:"GET /api/arena/placard/objectives-arena",ip,retryAfterSeconds:limit.retryAfterSeconds});
      return fail(429,"Attends avant d’actualiser.",{"Retry-After":String(limit.retryAfterSeconds)});
    }
    const key=arenaPublicPlayerKey(owner);
    const playerId=Number.parseInt(key.slice(0,13),16)+1;
    const source=createArenaObjectiveSource(createSupabaseServiceClient());
    return Response.json(await readArenaObjectives(source,owner,playerId),{headers:{...headers,...kqObjectiveOwnerHeaders(request,owner)}});
  } catch {
    return fail(503,"La progression du championnat est momentanément indisponible.");
  }
}
