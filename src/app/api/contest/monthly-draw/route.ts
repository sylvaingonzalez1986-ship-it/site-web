import { readRequestBody } from "@/lib/body-size-guard";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { getMonthlyReviewDraw, parseMonthlyDrawAction, presentMonthlyDraw } from "@/lib/supabase/monthly-review-draw-backend";

export const runtime = "nodejs";

const headers = { "Cache-Control": "private, no-store, max-age=0" };

// An older tab may still have the previous account in memory after a sign-in elsewhere.
function changedAccount(request: Request, customerId?: string) {
  const expected = request.headers.get("x-draw-account");
  return expected !== null && expected !== customerId;
}

export async function GET(request: Request) {
  try {
    const session = await getCurrentCustomerSessionByBackend("identity");
    if (changedAccount(request, session?.customerId)) return Response.json({ error: "Session modifiée." }, { status: 401, headers });
    const draw = await getMonthlyReviewDraw(session?.customerId ?? null);
    return Response.json({ draw }, { headers });
  } catch {
    return Response.json({ error: "Tirage mensuel momentanément indisponible." }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin || request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ error: "Origine invalide." }, { status: 403, headers });
  }
  try {
    const session = await getCurrentCustomerSessionByBackend("identity");
    if (!session || changedAccount(request, session.customerId)) return Response.json({ error: "Non autorisé." }, { status: 401, headers });

    const body = await readRequestBody(request, 1024);
    if (!body.ok) {
      body.response.headers.set("Cache-Control", headers["Cache-Control"]);
      return body.response;
    }
    const action = parseMonthlyDrawAction(await body.body.json().catch(() => null));
    if (!action) return Response.json({ error: "Requête invalide." }, { status: 400, headers });

    const result = await presentMonthlyDraw(session.customerId, action);
    if ("error" in result) {
      const status = { "bad-request": 400, "not-found": 404, busy: 409 }[result.error];
      return Response.json(result, { status, headers });
    }
    return Response.json(result, { headers });
  } catch {
    return Response.json({ error: "Tirage mensuel momentanément indisponible." }, { status: 503, headers });
  }
}
