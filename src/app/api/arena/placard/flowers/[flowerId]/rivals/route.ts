import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, _context: { params: Promise<{ flowerId: string }> }) {
  if (!await isKqGameRequestEnabled()) {
    return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  }
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  return NextResponse.json({error:"Les duels de fleurs sont clos. Retrouve le jury individuel dans Mes récoltes."},
    {status:410,headers:{"Cache-Control":"private, no-store, max-age=0"}});
}
