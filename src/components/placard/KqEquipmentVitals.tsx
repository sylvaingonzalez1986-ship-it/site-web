"use client";

import { KqProgressMeter } from "./KqVisuals";
import styles from "./KqEquipmentVitals.module.css";

const formatPercent = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

export function KqEquipmentWearGauge({ remaining }: { remaining?: number }) {
  const value = typeof remaining === "number" && Number.isFinite(remaining)
    ? Math.max(0, Math.min(100, remaining)) : undefined;
  const tone = value === undefined ? "unknown" : value === 0 ? "empty" : value <= 15 ? "low" : "normal";
  const label = value === undefined ? "Non renseignée"
    : value > 0 && value < 0.1 ? "< 0,1 %"
    : value < 100 && value > 99.9 ? "> 99,9 %"
    : `${formatPercent.format(value)} %`;

  return <div className={styles.wearGauge} data-equipment-wear>
    {value === undefined ? <>
      <div className={styles.wearHeading}><span>Durée de vie restante</span><strong>{label}</strong></div>
      <div className={styles.unknownTrack} aria-hidden="true" />
    </> : <KqProgressMeter label="Durée de vie restante" value={value} max={100} valueLabel={label}
      tone={tone === "low" || tone === "empty" ? "red" : "teal"} />}
  </div>;
}

export function KqEquipmentConsumption({ cost }: { cost: string | null }) {
  return <div className={styles.consumption} data-equipment-consumption>
    <div className={styles.costRow}>
      <svg className={styles.coin} aria-hidden="true" viewBox="0 0 36 36" focusable="false">
        <circle cx="18" cy="18" r="15" fill="#edb955" stroke="#674620" strokeWidth="2" />
        <circle cx="18" cy="18" r="11.5" fill="#fbe1a0" stroke="#b37b31" strokeWidth="1.5" />
        <path d="M22.5 12.5c-1.1-.9-2.2-1.2-3.5-1.2-3.5 0-5.3 2.8-5.3 6.7s1.8 6.7 5.3 6.7c1.3 0 2.4-.3 3.5-1.2M12 16.4h8.6M12 19.6h8" stroke="#674620" strokeWidth="1.65" strokeLinecap="round" fill="none" />
      </svg>
      <div>
        <span className={styles.metricLabel}>Consommables</span>
        {cost ? <><strong className={styles.cost}>{cost}</strong><span className={styles.metricLabel}>par m² desservi et par cycle</span></>
          : <strong>Aucun coût de consommables</strong>}
      </div>
    </div>
    <p className={styles.electricity}>
      <svg width="16" height="16" aria-hidden="true" viewBox="0 0 20 20" fill="none" focusable="false">
        <path d="M11 2 4.5 11H9l-1 7 7.5-9H11l1-7Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      <span>Électricité non mesurée séparément</span>
    </p>
  </div>;
}
