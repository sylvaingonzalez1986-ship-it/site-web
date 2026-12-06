import { isSwissBitcoinPayEnabled } from "@/lib/swiss-bitcoin-pay";
import { isSattleShopEnabled, wantsSattleShop } from "@/lib/sattle-lightning";

export async function GET() {
  const wantsSattle = wantsSattleShop();
  const enabled = wantsSattle ? isSattleShopEnabled() : isSwissBitcoinPayEnabled();
  return Response.json({
    enabled,
    provider: enabled ? (wantsSattle ? "sattle_me" : "swiss_bitcoin_pay") : null,
  }, { headers: { "Cache-Control": "no-store" } });
}
