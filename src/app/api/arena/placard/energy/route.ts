import { financeOwnerProblem } from "@/lib/kanab-quest-finance-recovery";
import { readRequestBody } from "@/lib/body-size-guard";
import { getKqPlayerWorkErrorMessage } from "@/lib/kanab-quest-player-work-errors";
import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { getRequestIp, hitRateLimit, logRateLimitRejection } from "@/lib/security-rate-limit";
import { getKqEnergySnapshot, getKqEnergySummary, payKqEnergy } from "@/lib/supabase/kanab-quest-energy-backend";
import { readKqRunSelection } from "@/lib/supabase/kanab-quest-backend";
export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store, max-age=0" };
function failure(error: unknown) {
  const message = getKqPlayerWorkErrorMessage(error) ?? (error instanceof Error ? error.message : "Électricité indisponible.");
  return NextResponse.json({ error: message.startsWith("[supabase:") ? "Service électrique momentanément indisponible." : message }, { status: message.startsWith("[supabase:") ? 503 : 400, headers });
}
export async function GET(request: Request) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  try {
    const selection = readKqRunSelection(request);
    // Billing is account-wide. Quoting a new crop additionally requires a valid
    // warehouse layout and equipment, neither of which is needed for receipts.
    if (new URL(request.url).searchParams.get("invoices") === "1") {
      return NextResponse.json(await getKqEnergySummary(session.customerId), { headers });
    }
    const campaign = new URL(request.url).searchParams.get("campaign") === "true";
    return NextResponse.json(await (campaign ? getKqEnergySnapshot(session.customerId, { ...selection, campaign: true })
      : Object.keys(selection).length ? getKqEnergySnapshot(session.customerId, selection) : getKqEnergySnapshot(session.customerId)), { headers });
  } catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const ip = getRequestIp(request);
  const key = `kq_energy:${session.customerId}:${ip}`;
  const rate = await hitRateLimit({ key, windowSeconds: 60, maxHits: 12 });
  if (!rate.allowed) {
    logRateLimitRejection({ endpoint: "POST /api/arena/placard/energy", key, ip, actorEmail: session.customer.email, retryAfterSeconds: rate.retryAfterSeconds, maxHits: 12, windowSeconds: 60 });
    return NextResponse.json({ error: "Trop de tentatives." }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } });
  }
  try {
    const boundedBody = await readRequestBody(request);
    if (!boundedBody.ok) return boundedBody.response;
    const payload = await boundedBody.body.json() as { requestKey?: string; expectedCents?: number };
    const ownerProblem = financeOwnerProblem(payload, session.customerId);
    if (ownerProblem) return NextResponse.json({ code: "finance_owner_changed", error: "Reconnecte-toi au compte de cette confirmation." }, { status: ownerProblem === "invalid" ? 400 : 409 });
    return NextResponse.json(await payKqEnergy({ userId: session.customerId, requestKey: String(payload.requestKey ?? ""), expectedCents: payload.expectedCents ?? 0 }), { headers });
  } catch (error) { return failure(error); }
}
