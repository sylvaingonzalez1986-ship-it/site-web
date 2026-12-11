import { KQ_DRYER_RH_TARGET, KQ_DRYER_RH_STAGES, type KqDryerHumidity } from "@/lib/kq-dryer-humidity";
import styles from "./KqWarehousePostHarvest.module.css";

export function KqDryerHumidityPlot({ humidity: { start, peak, mid, end }, stagnant, title = "Humidité de l’air" }: { humidity: KqDryerHumidity; stagnant?: KqDryerHumidity; title?: string }) {
  const min = KQ_DRYER_RH_TARGET.min;
  const max = KQ_DRYER_RH_TARGET.max;
  const y = (rh: number) => 105 - (rh - 35) * 1.55;
  const tooDry = end < min;
  const x = (stage: keyof typeof KQ_DRYER_RH_STAGES) => 14 + KQ_DRYER_RH_STAGES[stage] * 252;
  const range = `${KQ_DRYER_RH_TARGET.min}–${KQ_DRYER_RH_TARGET.max} %`;
  return <figure className={styles.humidityPlot} data-dryer-humidity>
    <figcaption><strong>{title}</strong><small>Prévision · cible {range}</small></figcaption>
    <svg viewBox="0 0 280 112" role="img"
      aria-label={`Départ ${start} %, pic en début de séchage ${peak} %, milieu ${mid} %, fin ${end} %. Cible ${range}.${stagnant ? ` Dans les cases mal brassées, fin ${stagnant.end} %.` : ""}`}>
      <rect x="14" width="252" y={y(max)} height={y(min) - y(max)} rx="3" fill="#b9d1aa" />
      <path d={`M14 ${y(max)}H266 M14 ${y(min)}H266`} stroke="#527c4a" strokeWidth="1" strokeDasharray="4 3" />
      {tooDry && <rect x="14" width="252" y={y(min)} height={106-y(min)} fill="#f3d9b6" opacity=".8" />}
      <path d={`M14 ${y(start)} L${x("peak")} ${y(peak)} L${x("mid")} ${y(mid)} L266 ${y(end)}`} fill="none" stroke="#246279" strokeWidth="3" strokeLinejoin="round" />
      {stagnant && <path d={`M${x("peak")} ${y(stagnant.peak)} L${x("mid")} ${y(stagnant.mid)} L266 ${y(stagnant.end)}`}
        fill="none" stroke="#674277" strokeWidth="2.5" strokeDasharray="5 4" />}
      <circle cx={x("peak")} cy={y(peak)} r="4" fill="#a44c28" />
      {tooDry ? <path d={`M266 ${y(end)-5}l5 8h-10z`} fill="#943f24" /> : <circle cx="266" cy={y(end)} r="4" fill="#246279" />}
    </svg>
    <dl><div><dt>Pic au début</dt><dd data-dryer-rh-peak>{peak} %</dd></div><div><dt>En fin de séchage</dt><dd data-dryer-rh-end={end} data-dryer-rh-low={tooDry || undefined}>{end} % {tooDry && <small>· Trop sec</small>}</dd></div></dl>
  </figure>;
}
