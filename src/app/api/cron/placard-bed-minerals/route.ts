import { timingSafeEqual } from "node:crypto";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const maxDuration = 60;
const headers = { "Cache-Control": "no-store" };
const limit = 10;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  }
  try {
    const { data, error } = await createSupabaseServiceClient().rpc("rpc_kq_rest_companion_minerals_due", { p_limit: limit });
    if (error || !data || typeof data !== "object" || Array.isArray(data)) throw new Error("settlement");
    const { processedBeds, blockedBeds, failedBeds, ticks } = data as Record<string, unknown>;
    const counters = [processedBeds, blockedBeds, failedBeds, ticks];
    if (!counters.every(n => typeof n === "number" && Number.isSafeInteger(n) && n >= 0)) throw new Error("counters");
    const attempted = (processedBeds as number)+(blockedBeds as number)+(failedBeds as number);
    if (attempted > limit || (ticks as number) > (processedBeds as number)*4) throw new Error("counters");
    const limited = (blockedBeds as number) + (failedBeds as number) > 0;
    return Response.json({ status:limited ? "partial-failure" : "settled", processedBeds, blockedBeds, failedBeds, ticks },
      { status:limited ? 503 : 200, headers });
  } catch {
    return Response.json({ status:"failed" }, { status:503, headers });
  }
}
