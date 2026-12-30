import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameRequestEnabled } from "@/lib/kanab-quest-player-request-access";
import { getKqMarketSnapshot } from "@/lib/supabase/kanab-quest-market-backend";
import { getKqJuryOfferPreview } from "@/lib/kq-jury-offer-preview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control":"private, no-store, max-age=0" };

export async function GET(request: Request) {
  if (!await isKqGameRequestEnabled()) return NextResponse.json({error:"Introuvable."},{status:404,headers});
  const session = await getCurrentCustomerSessionByBackend("identity");
  if (!session) return NextResponse.json({error:"Non autorisé."},{status:401,headers});
  const flowerId = new URL(request.url).searchParams.get("flowerId");
  if (!flowerId || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(flowerId)) return NextResponse.json({error:"Lot invalide."},{status:400,headers});
  try {
    // Limit to the authenticated owner's selected lot. The existing preview
    // mode does not persist market quotes or settle a sale.
    const snapshot = await getKqMarketSnapshot(session.customerId,[flowerId],{previewOnly:true});
    const preview = getKqJuryOfferPreview(flowerId,snapshot.lots);
    return NextResponse.json({preview},{headers});
  } catch {
    return NextResponse.json({error:"Les offres sont momentanément indisponibles."},{status:503,headers});
  }
}
