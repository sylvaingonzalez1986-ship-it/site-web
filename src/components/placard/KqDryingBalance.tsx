import { formatKqHarvestOrigin } from "@/lib/kq-harvest-origin";
import { ArrowRight, CircleAlert, PackageCheck } from "lucide-react";
import styles from "./KqDryingBalance.module.css";
import { KqPostHarvestRibbon } from "./KqPostHarvestRibbon";
import amounts from "./KqDryingInventorySummary.module.css";
import { formatKqDryingGrams } from "@/lib/kq-drying-inventory";
import { getKqStorageContainer } from "@/lib/kanab-quest-storage";
import { previewKqDryingPlacement } from "@/lib/kanab-quest-storage-placement";
import type { KqDryingTransfer, KqStorageSnapshot } from "@/lib/kanab-quest-api";
import { getKqDryingBalance } from "@/lib/kq-postharvest-balance";

export function KqDryingBalance({ lot, lotNumber, now, freshGrams, reservedDryGrams, freeUnits, storage, locked, selected, controlClass, onTransfer, onOpenStorage }: {
  lot: KqDryingTransfer; lotNumber?: number; now: number; freshGrams?: number; reservedDryGrams?: number; freeUnits?: number; storage?: KqStorageSnapshot; locked?: boolean; selected?: boolean; controlClass: string;
  onTransfer: () => void; onOpenStorage?: () => void;
}) {
  const plan = Date.parse(lot.readyAt) <= now ? previewKqDryingPlacement(storage, lot.units) : null;
  const balance = getKqDryingBalance(lot, now, plan?.overflowUnits ? plan.protectedUnits : freeUnits);
  const capacity = balance.kind === "ready" || balance.kind === "blocked" ? balance.capacity : undefined;
  const Icon = balance.kind === "blocked" ? CircleAlert : balance.kind === "ready" ? PackageCheck : undefined;
  const reference = lotNumber ? `${lot.flowerId.slice(0, 8)} · ligne ${lotNumber}` : lot.flowerId.slice(-8);
  const identity = `${lot.varietyName} · lot ${reference}`;
  const readyAt = balance.kind === "drying" ? new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long", timeStyle: "short", timeZone: "Europe/Paris",
  }).format(new Date(lot.readyAt)) : null;
  return <li className={styles.row} data-drying-transfer-row={lot.flowerId} data-loic-lot-run={lot.runId} data-loic-lot-zone={lot.origin?.zoneId ?? lot.harvestMassReceipt?.zoneId} data-drying-balance={balance.kind}
      data-drying-selected={selected || undefined} tabIndex={selected ? -1 : undefined}>
    <div><strong>{lot.varietyName}</strong> <small>Lot {reference}</small>
      <small>{selected && "Lot sélectionné · "}{lot.source === "campaign" && "Campagne · "}{balance.label}</small>
      {readyAt && <small>Fin prévue le <time dateTime={lot.readyAt}>{readyAt}</time> (Paris)</small>}
      {lot.origin && <small>Zone d’origine : {formatKqHarvestOrigin(lot.origin)}</small>}
    </div>
    {!capacity && <p>Sec net · {balance.quantity}</p>}
    {capacity && <div className={styles.capacity} aria-label="Lot et place au Stockage">
      <dl>
        <div><dt>Lot à ranger</dt><dd>{balance.quantity}</dd></div>
        <div><dt>Place libre pour ce lot</dt><dd>{capacity.available}</dd></div>
      </dl>
      <span className={styles.track} aria-hidden="true">
        <span style={{ width: `${Math.min(100, 100 * capacity.availableUnits / capacity.neededUnits)}%` }} />
      </span>
    </div>}
    {capacity && plan && <div data-transfer-preview>
      <small>Rangement estimé : {plan.allocations.map(item => item.containerCode === "GLASS-1L" && item.quantity === 2
        ? "2 bocaux de 1 L" : `${item.quantity} × ${getKqStorageContainer(item.containerCode)!.name}`).join(" + ") || "aucun contenant libre"}</small>
      <small>Surplus : {(plan.overflowUnits / 10).toLocaleString("fr-FR")} g{plan.overflowUnits ? " · le lot entier reste au Séchoir" :
        ` · ${((plan.reservedCapacityUnits - plan.protectedUnits) / 10).toLocaleString("fr-FR")} g de place non partageable`}</small>
    </div>}
    <p className={styles.detail}>{Icon && <Icon aria-hidden="true" size={17} />}{balance.detail}</p>
    {balance.kind === "ready" && <button type="button" className={controlClass} data-drying-transfer data-sylvain-target="transfer-lot" disabled={locked}
      aria-label={`Transférer au Stockage · ${identity}`} onClick={onTransfer}>Transférer au Stockage <ArrowRight size={16} aria-hidden="true" /></button>}
    {balance.kind === "blocked" && onOpenStorage && <button type="button" className={controlClass} data-drying-open-storage data-sylvain-target="transfer-space" disabled={locked}
      aria-label={`Trouver ${(balance.capacity.missingUnits / 10).toLocaleString("fr-FR")} g de place · ${identity}`} onClick={onOpenStorage}>Trouver {(balance.capacity.missingUnits / 10).toLocaleString("fr-FR")} g de place <ArrowRight size={16} aria-hidden="true" /></button>}
    <KqPostHarvestRibbon stage="drying" label={balance.label} flowerId={lot.flowerId} />
    <details>
      <summary data-sylvain-target="drying-lot-details" aria-label={`Détail du séchage · ${identity}`}>Détail du séchage</summary>
      <dl className={amounts.lotWeights} aria-label="Quantités du lot confirmé">
        <div><dt>Frais récolté</dt><dd>{formatKqDryingGrams(freshGrams, "Non enregistré")}</dd></div>
        <div><dt>Sec net confirmé</dt><dd>{balance.quantity}</dd></div>
        <div><dt>Réservé au séchoir</dt><dd>{formatKqDryingGrams(reservedDryGrams)}{reservedDryGrams !== undefined && <small> équiv. sec</small>}</dd></div>
      </dl>
      {lot.confirmedMassBalance && <dl className={amounts.lotWeights}>
        <div><dt>Eau évaporée</dt><dd>{formatKqDryingGrams(lot.confirmedMassBalance.evaporatedWaterGrams)}</dd></div>
        <div><dt>Sec écarté</dt><dd>{formatKqDryingGrams(lot.confirmedMassBalance.spoiledDryGrams)}</dd></div>
      </dl>}
    </details>
  </li>;
}
