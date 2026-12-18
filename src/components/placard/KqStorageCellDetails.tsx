import { KqVesselRack } from "./KqVesselRack";
import { formatKqHarvestOrigin } from "@/lib/kq-harvest-origin";
import type { Ref } from "react";
import { ArrowRight } from "lucide-react";
import { kqStorageVarietyKey, type KqStorageLotIdentity } from "@/lib/kq-storage-lot-identity";
import type { KqStorageCell } from "@/lib/kq-storage-cell-view";
import { getKqStorageContainer } from "@/lib/kanab-quest-storage";

import { KqProgressMeter } from "./KqVisuals";
import { KqStorageStatusGlyph } from "./KqStorageStatusMark";
import styles from "./KqWarehousePostHarvest.module.css";

const format = (v: number) => v.toLocaleString("fr-FR", {maximumFractionDigits: 2});
const mass = (units: number) => units >= 10_000 ? `${format(units/10_000)} kg` : `${format(units/10)} g`;
export function KqStorageCellDetails({sectionRef, cell, known, incomplete, identities, onOpenLot}: {sectionRef?: Ref<HTMLElement>; identities: ReadonlyMap<string, KqStorageLotIdentity>; cell: KqStorageCell; known: boolean; incomplete: boolean; onOpenLot?: (id: string) => void}) {
  const product = getKqStorageContainer(cell.code);

  const names = new Map<string, number>();
  for (const {lot} of cell.lots) {
    const name = kqStorageVarietyKey(lot.varietyName);
    names.set(name, (names.get(name) ?? 0) + 1);
  }
  const empty = known && !incomplete ? "empty" : "unknown";
  const compact = known && cell.lots.length >= 5;
  return <section ref={sectionRef} tabIndex={-1} className={styles.storageCellSheet} data-storage-cell-sheet={cell.id} data-storage-cell-compact={compact || undefined} aria-label={`Case ${cell.x+1}, ${cell.y+1} du Stockage`}>
    <header className={styles.storageCellHeader}>

      <div><h4>{product?.name ?? "Contenant"}</h4><small>Case {cell.x+1} · {cell.y+1}</small></div>
      {known && cell.lots.length > 1 && <div className={styles.storageCellTotals}>
        <strong>{cell.lots.length} lots</strong>
        {compact && !incomplete && <small>{cell.occupied} / {cell.slots} {cell.code === "GLASS-1L" ? "bocaux" : "contenants"} occupés</small>}
      </div>}
    </header>
    {known && !incomplete && cell.slots > 0 && <KqVesselRack cell={cell}/>}
    {known && cell.lots.length ? <ul>
      {cell.lots.map(({lot, units}) => {
        const p = lot.projection;
        const identity = (names.get(kqStorageVarietyKey(lot.varietyName)) ?? 0) > 1 ? identities.get(lot.flowerId) : undefined;
        const stage = p.stage === "ready" || p.stage === "curing" ? p.stage : "unknown";
        const lotLabel = `Voir le lot ${lot.varietyName}${identity ? ` · ${identity.dateLabel}${identity.reference ? ` · Lot ${identity.reference}` : ""}` : ""}`;
        if (compact) {
          const content = <>
            <span className={styles.storageCompactName}><strong data-game-caption>{lot.varietyName}</strong>{identity && <small data-game-caption data-storage-cell-identity>{identity.harvestedAt ? <time dateTime={identity.harvestedAt}>{identity.dateLabel}</time> : identity.dateLabel}{identity.reference ? ` · Lot ${identity.reference}` : ""}</small>}</span>
            <b className={styles.storageCompactMass} data-game-caption>{mass(units)}</b>
            <span className={styles.storageCompactState} data-game-caption>
              <svg viewBox="-6 -6 12 12" aria-hidden="true"><KqStorageStatusGlyph status={stage} /></svg>
              {stage === "ready" ? "Affiné" : stage === "curing" ? "En affinage" : "État non vérifié"}
            </span>
            <span className={styles.storageCompactQuality} data-game-caption>{Number.isFinite(p.conditionScore) ? `${stage === "curing" ? "Qualité est." : "Qualité"} ${format(p.conditionScore)}/10` : "Qualité inconnue"}</span>
            {onOpenLot && <ArrowRight className={styles.storageCompactArrow} size={16} aria-hidden="true" />}
          </>;
          return <li key={lot.flowerId} data-storage-cell-lot={lot.flowerId}>
            {onOpenLot ? <button className={styles.storageCompactRow} type="button" aria-label={lotLabel}
              onClick={() => onOpenLot(lot.flowerId)}>{content}</button>
              : <div className={styles.storageCompactRow}>{content}</div>}
          </li>;
        }
        return <li key={lot.flowerId} data-storage-cell-lot={lot.flowerId}>
          <div className={styles.storageCellLotTitle}><strong>{lot.varietyName}</strong><b>{mass(units)}</b></div>
          {lot.origin && <p>Zone d’origine : {formatKqHarvestOrigin(lot.origin)}</p>}
          {lot.origin?.soil && <p>Apport du bac à la récolte : +{lot.origin.soil.terpenes} pt terpènes · +{lot.origin.soil.cannabinoids} pt cannabinoïdes.</p>}
          {identity && <small className={styles.storageCellIdentity} data-storage-cell-identity>{identity.harvestedAt ? <>Récolté le <time dateTime={identity.harvestedAt}>{identity.dateLabel}</time></> : identity.dateLabel}{identity.reference ? <> · Lot {identity.reference}</> : null}</small>}
          <div className={styles.storageCellStage}>
            <svg viewBox="-6 -6 12 12" aria-hidden="true"><KqStorageStatusGlyph status={stage} /></svg>
            {stage === "ready" ? "Affiné · en conservation" : stage === "curing" ? "En affinage" : "État non vérifié"}
          </div>
          <div className={styles.storageCellMeters}>
            {Number.isFinite(p.conditionScore) && <KqProgressMeter label={stage === "curing" ? "Qualité estimée" : "Qualité actuelle"} value={p.conditionScore} max={10} valueLabel={`${format(p.conditionScore)} / 10`} />}
            {stage === "curing" && Number.isFinite(p.progressPercent)
              ? <KqProgressMeter label="Affinage" value={p.progressPercent} max={100} valueLabel={`${format(p.progressPercent)} %`} tone="gold" />
              : Number.isFinite(p.terpeneRetentionPercent) && <KqProgressMeter label="Arômes conservés¹" value={p.terpeneRetentionPercent} max={100} valueLabel={`${format(p.terpeneRetentionPercent)} %`} />}
          </div>
          <div className={styles.storageCellLotLink}>
            {stage === "curing" && Number.isFinite(p.terpeneRetentionPercent) && <small>Arômes¹ : {format(p.terpeneRetentionPercent)} %</small>}
            {onOpenLot && <button className={styles.secondary} type="button" aria-label={lotLabel} onClick={() => onOpenLot(lot.flowerId)}>Voir le lot <ArrowRight size={14} aria-hidden="true" /></button>}
          </div>
        </li>;
      })}
    </ul> : <p className={styles.storageCellStage}>
      <svg viewBox="-6 -6 12 12" aria-hidden="true"><KqStorageStatusGlyph status={empty} /></svg>
      {!known ? "Contenu non vérifié" : !cell.slots ? "Aucun contenant utilisable" : incomplete ? "Aucun lot repéré" : "Aucun lot stocké"}
    </p>}
    {known && <small className={styles.storageCellHint}>
      {!compact && cell.lots.length > 0 && "¹ Indice aromatique du jeu. "}Repérage d’après les contenants attribués aux lots.{incomplete && " Certains lots ne peuvent pas être localisés."}
    </small>}
  </section>;
}
