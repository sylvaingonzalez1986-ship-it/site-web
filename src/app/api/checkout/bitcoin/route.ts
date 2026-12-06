import { isSwissBitcoinPayEnabled } from "@/lib/swiss-bitcoin-pay";
import { isSattleShopEnabled, wantsSattleShop } from "@/lib/sattle-lightning";

export async function GET() {
  return Response.json({ enabled: wantsSattleShop() ? isSattleShopEnabled() : isSwissBitcoinPayEnabled() }, { headers: { "Cache-Control": "no-store" } });
}
