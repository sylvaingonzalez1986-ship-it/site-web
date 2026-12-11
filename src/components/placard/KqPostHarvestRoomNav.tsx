import { Package, ShoppingBag } from "lucide-react";
import board from "./KqWarehousePilotage.module.css";

export function KqPostHarvestRoomNav({ kind, shop, busy, onChange, controlsId }: {
  kind: "drying" | "storage"; shop: boolean; busy?: boolean; onChange: (shop: boolean) => void; controlsId: string;
}) {
  const name = kind === "drying" ? "Séchoir" : "Stockage";
  if (kind === "drying") return <nav className={board.moduleActions} data-postharvest-navigation aria-label={`Navigation du ${name}`}>
    <button className={board.control} type="button" aria-controls={`${controlsId}-${shop ? "room" : "shop"}`} disabled={busy} onClick={() => onChange(!shop)}>
      {shop ? <Package size={17} aria-hidden="true" /> : <ShoppingBag size={17} aria-hidden="true" />}{shop ? "Retour au séchoir" : "Boutique du Séchoir"}
    </button>
  </nav>;
  return <nav className={board.moduleActions} data-postharvest-navigation aria-label={`Navigation du ${name}`}>
    <button className={board.control} type="button" aria-pressed={!shop} aria-controls={`${controlsId}-room`} disabled={busy} onClick={() => onChange(false)}>
      <Package size={17} aria-hidden="true" />Mes lots
    </button>
    <button className={board.control} type="button" aria-pressed={shop} aria-controls={`${controlsId}-shop`} disabled={busy} onClick={() => onChange(true)}>
      <ShoppingBag size={17} aria-hidden="true" />Boutique du {name}
    </button>
  </nav>;
}
