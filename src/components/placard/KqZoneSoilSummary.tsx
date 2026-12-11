"use client";

import { useEffect, useState } from "react";
import { ChevronRight, Layers3, Leaf, Sprout } from "lucide-react";
import { KQ_MEDIUM_ROUTE, getKqSowingSoilStatus, type KqLivingBed, type KqMediumSnapshot } from "@/lib/kq-medium-recipes";
import styles from "./KqWarehouseCareOrders.module.css";

const format = new Intl.NumberFormat("fr-FR");
const litres = (ml: number) => `${format.format(ml / 1000)} L`;

function mixContents(bed: KqLivingBed) {
  if (!bed.mix) return [{ name: "Terreau", quantity: litres(bed.volumeMl) }];
  const { base, dosage } = bed.mix;
  const entry = (name: string, value: number, unit: string) => ({ name, quantity: `${format.format(value * bed.area)} ${unit}` });
  return [
    entry("Terreau", base, "L"),
    ...([
      ["Vermiculite", dosage.verm, "L"], ["Perlite / vermiculite", dosage.structure, "L"],
      ["Lombricompost", dosage.compost, "L"], ["Biochar composté", dosage.biochar, "g"],
    ] as const).flatMap(([name, value, unit]) => value > 0 ? [entry(name, value, unit)] : []),
  ];
}

export function KqZoneSoilSummary({ zoneId, trackable, onOpen, disabled }: {
  zoneId: string; trackable: boolean; onOpen?: () => void; disabled?: boolean;
}) {
  const [result, setResult] = useState<KqMediumSnapshot | "unavailable" | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!trackable) return;
    const controller = new AbortController();
    fetch(KQ_MEDIUM_ROUTE, { cache: "no-store", signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error("Lecture du sol indisponible.");
      const data: KqMediumSnapshot = await response.json();
      if (!Array.isArray(data.zones) || !data.livingSoil || !data.livingSoil.beds) throw new Error("Données de sol indisponibles.");
      if (!controller.signal.aborted) setResult(data);
    }).catch(() => { if (!controller.signal.aborted) setResult("unavailable"); });
    return () => controller.abort();
  }, [retry, trackable, zoneId]);
  const living = result && result !== "unavailable" ? result.livingSoil : undefined;
  const bed = living?.beds[zoneId];
  const fauna = bed ? [bed.worms && "Vers de compost", bed.springtails && "Collemboles"].filter(Boolean) : [];
  const status = !trackable ? "Vie du sol non suivie" : result === "unavailable" ? "Données indisponibles" : !result ? "Lecture du bac…"
    : !bed ? getKqSowingSoilStatus(living, zoneId) === "unfilled" ? "Bac à remplir" : "Vie du sol non suivie"
      : bed.careDue ? "À remettre en état" : bed.feedReadyAt ? "Apport en décomposition" : bed.reserve <= 2 ? "Réserve basse" : "Réserve disponible";

  return <details className={`${styles.help} ${styles.soilSummary}`} data-zone-soil={zoneId}>
    <summary>
      <span className={styles.soilHeading}><Layers3 size={21} aria-hidden="true" />
        <span><strong>{bed ? "Sol vivant" : "Sol du bac"}</strong><small>{status}</small></span>
        {bed && <span className={styles.soilReserve}><strong>{bed.reserve}/4</strong><span className={styles.soilReserveDots} aria-hidden="true">{[1,2,3,4].map(level => <i key={level} data-on={level <= bed.reserve || undefined} />)}</span><small>Réserve du sol</small></span>}
      </span>
    </summary>
    {bed ? <>
      <div className={styles.soilFacts}><span><Leaf size={15} aria-hidden="true" />{bed.covered ? "Sol couvert" : "Sol nu"}</span>
        <span><Sprout size={15} aria-hidden="true" />{fauna.join(" · ") || "Aucun auxiliaire enregistré"}</span></div>
      <dl className={styles.soilMix} aria-label={`Composition · ${litres(bed.volumeMl)} en place`}>
        <div><dt>Volume en place</dt><dd>{litres(bed.volumeMl)}</dd></div>
        {mixContents(bed).map(item => <div key={item.name}><dt>{item.name}</dt><dd>{item.quantity}</dd></div>)}
      </dl>
      {bed.feedReadyAt && <p className={styles.zoneReason}>{bed.feedSource === "residues" ? "Résidus" : "Lombricompost"} · +{bed.feedCredit ?? 2} en réserve après décomposition.</p>}
    </> : <p className={styles.zoneReason}>{!trackable ? "Ce support ne renseigne ni la réserve ni les auxiliaires."
      : result === "unavailable" ? "Impossible de vérifier le sol pour le moment." : status}</p>}
    {result === "unavailable" && <button type="button" onClick={() => { setResult(null); setRetry(current => current + 1); }}>Relire le sol</button>}
    {trackable && result && result !== "unavailable" && onOpen &&
      <button type="button" disabled={disabled} onClick={onOpen}>Ouvrir la fiche du sol <ChevronRight size={16} aria-hidden="true" /></button>}
  </details>;
}
