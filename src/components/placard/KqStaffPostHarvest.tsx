import { formatKqHarvestOrigin } from "@/lib/kq-harvest-origin";
import { Boxes, Filter, Scissors, Wind } from "lucide-react";
import type { KqStaffPostHarvestLot } from "@/lib/kanab-quest-api";
import { getKqStaffPostHarvestStatus } from "@/lib/kq-postharvest-balance";
import { formatKqCultureRealDelay } from "./KqCultureTimeline";
import board from "./KqWarehousePilotage.module.css";

const icons = { drying: Wind, trim: Scissors, processing: Filter, ready: Boxes };
const quantity = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1, style: "unit", unit: "gram" });

export function KqStaffPostHarvest({ lots, now, storage = false }: {
  lots: readonly KqStaffPostHarvestLot[]; now: number; storage?: boolean;
}) {
  const title = storage ? "Stock de l’équipe" : "Récoltes de l’équipe";
  return <section className={board.contextSection} aria-label={title} data-staff-post-harvest={storage ? "storage" : "follow-up"}>
    <h3>{title}</h3>
    <ul className={board.staffHarvestList}>
      {lots.map(lot => {
        const { label, detail, product, remaining } = getKqStaffPostHarvestStatus(lot, now);
        const Icon = icons[lot.stage];
        const ref = /^production-lot-(\d+)$/.exec(lot.id)?.[1];
        return <li key={lot.id} data-staff-lot={lot.id} data-staff-stage={lot.stage}>
          <span className={board.staffHarvestIcon}><Icon size={20} aria-hidden="true" /></span>
          <div>
            <strong>{label}</strong>
            <p>{ref ? `Lot ${ref} · ` : ""}{product} · {quantity.format(lot.grams)}</p>
            {lot.origin && <p>Zone d’origine : {formatKqHarvestOrigin(lot.origin)}</p>}
            {detail && <p>{remaining === null ? detail : `Encore ${formatKqCultureRealDelay(remaining)} · ${detail}`}</p>}
          </div>
        </li>;
      })}
    </ul>
  </section>;
}
