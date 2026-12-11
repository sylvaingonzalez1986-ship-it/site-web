import Link from "next/link";
import { formatKqCultureRealDelay } from "./KqCultureTimeline";
import type { KqCultureCycle } from "@/lib/kanab-quest-culture-cycle";
import { KQ_DRYING_METHODS } from "@/lib/kq-drying-method";
import { getKqDryingRunProgress } from "@/lib/kq-drying-run-progress";
import styles from "./KqWarehousePilotage.module.css";

export function KqActiveDryingLot({ name, zone, cycle, now, href, onOpen, locked }: {
  name: string; zone?: string; cycle: KqCultureCycle; now: number; href: string; onOpen?: (href: string) => void; locked?: boolean;
}) {
  const view = getKqDryingRunProgress(cycle, now);
  const state = view?.phase === "ready" ? "Séchage terminé" : view?.phase === "preparing" ? "Trim à frais en cours"
    : view?.phase === "drying" ? "En séchage" : "Échéance à confirmer";
  const action = view?.phase === "ready" ? "Terminer le lot" : "Voir le lot";
  const support = cycle.dryingMethod ? KQ_DRYING_METHODS[cycle.dryingMethod.code].title : undefined;
  return <li className={styles.activeDryingLot} data-active-drying-lot={view?.phase ?? "unknown"}>
    <div><strong>{name}{zone && ` · ${zone}`}</strong>
      <small>{state}{view?.phase === "drying" && ` · ${view.percent} %`}{!!view?.remaining && ` · Encore ${formatKqCultureRealDelay(view.remaining)}`}</small>
      {view?.phase === "drying" && <>
        <progress value={view.percent} max={100} aria-label={`Séchage de ${name} : ${view.percent} %`} />
        {view.humidity !== undefined && <small data-active-drying-humidity>Humidité estimée : {view.humidity} %</small>}
      </>}
      {support && <small>{support}</small>}
    </div>
    {onOpen ? <button className={styles.control} type="button" disabled={locked} onClick={() => onOpen(href)}>{action}</button>
      : locked ? <button className={styles.control} type="button" disabled>{action}</button>
      : <Link className={styles.control} href={href}>{action}</Link>}
  </li>;
}
