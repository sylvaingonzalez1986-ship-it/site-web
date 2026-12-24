import { Package, Rotate3D, ShoppingBag, Thermometer } from "lucide-react";
import board from "./KqWarehousePilotage.module.css";

export function KqPostHarvestRoomNav({ kind, shop, busy, onChange, controlsId, hasPlan = true }: {
  kind: "drying" | "storage"; shop: boolean; busy?: boolean; onChange: (shop: boolean) => void; controlsId: string; hasPlan?: boolean;
}) {
  const name = kind === "drying" ? "Séchoir" : "Stockage";
  const roomId = controlsId + "-room";
  const shopId = controlsId + "-shop";

  function visit(to: "shop" | "room" | "lots" | "climate") {
    const nextShop = to === "shop";
    if (shop !== nextShop) onChange(nextShop);
    // Keep focus in the active panel when its shortcut row changes places.
    requestAnimationFrame(() => {
      const room = document.getElementById(roomId);
      const store = document.getElementById(shopId);
      if (!room || !store || (nextShop ? store : room).hidden) return;
      let target: HTMLElement | null;
      if (to === "shop") {
        target = store.closest("[data-warehouse-v4]")?.querySelector("[data-postharvest-navigation] button") ?? null;
      } else if (to === "climate") {
        const fold = room.querySelector<HTMLDetailsElement>("[data-dryer-climate-details], [data-storage-climate-details]");
        if (fold) fold.open = true;
        target = fold?.querySelector("summary") ?? null;
      } else if (to === "lots") {
        target = room.querySelector("[data-dryer-lots], [data-drying-register] h3, [data-staff-post-harvest='storage'], [data-harvest-storage]");
      } else {
        target = room.querySelector("[data-postharvest-room]");
      }
      if (!target) return;
      if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) target.tabIndex = -1;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }

  return <nav className={board.moduleActions} data-kq-palette="choices" data-postharvest-navigation data-room-shortcuts={!shop || undefined} data-storage-shop-nav={shop && kind === "storage" || undefined} aria-label={`Navigation du ${name}`}>
    {shop ? <>
      <button className={board.control} type="button" aria-controls={roomId} aria-label={kind === "storage" ? "Retour au plan du stockage" : undefined} disabled={busy} onClick={() => visit("room")}>
        <Rotate3D size={17} aria-hidden="true" />{kind === "drying" ? "Retour au séchoir" : "Plan"}
      </button>
      {kind === "storage" && <>
        <button className={board.control} type="button" aria-pressed={false} aria-controls={roomId} disabled={busy} onClick={() => visit("lots")}><Package size={16} aria-hidden="true" />Mes lots</button>
        <button className={board.control} type="button" aria-pressed aria-controls={shopId} aria-label={`Boutique du ${name}`} disabled={busy} onClick={() => visit("shop")}>
          <ShoppingBag size={16} aria-hidden="true" /><span>Boutique<span className={board.roomQualifier}> du {name}</span></span>
        </button>
      </>}
    </> : <>
      <button className={board.control} type="button" aria-controls={roomId} disabled={busy} onClick={() => visit("lots")}>
        <Package size={16} aria-hidden="true" />Mes lots
      </button>
      {hasPlan && <button className={board.control} type="button" aria-controls={roomId} disabled={busy} onClick={() => visit("climate")}>
        <Thermometer size={16} aria-hidden="true" />Climat
      </button>}
      <button className={board.control} type="button" aria-controls={shopId} disabled={busy} onClick={() => visit("shop")}>
        <ShoppingBag size={16} aria-hidden="true" /><span>Boutique<span className={board.roomQualifier}> du {name}</span></span>
      </button>
    </>}
  </nav>;
}
