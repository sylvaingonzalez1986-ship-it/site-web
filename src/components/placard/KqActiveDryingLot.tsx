import Link from "next/link";
import { KqPostHarvestRibbon } from "./KqPostHarvestRibbon";
import { KqDryingSupport } from "./KqDryingSupport";
import type { KqDryingLiveLoss } from "@/lib/kq-drying-live-loss";
import { formatKqCultureRealDelay } from "./KqCultureTimeline";
import type { KqCultureCycle } from "@/lib/kanab-quest-culture-cycle";
import { KQ_DRYING_METHODS } from "@/lib/kq-drying-method";
import { getKqDryingRunProgress } from "@/lib/kq-drying-run-progress";
import styles from "./KqWarehousePilotage.module.css";
import amounts from "./KqDryingInventorySummary.module.css";
import { formatKqDryingGrams } from "@/lib/kq-drying-inventory";

export function KqActiveDryingLot({ name, zone, runId, flowerId, zoneId, cycle, now, href, onOpen, locked, loss, freshGrams, expectedDryGrams, provisional, campaign, grossDryGrams, showLotHumidity = true }: {
  loss?: KqDryingLiveLoss; freshGrams?: number; expectedDryGrams?: number; grossDryGrams?: number; provisional?: boolean; campaign?: boolean; runId?: string; flowerId?: string; zoneId?: string; showLotHumidity?: boolean; name: string; zone?: string; cycle: KqCultureCycle; now: number; href: string; onOpen?: (href: string) => void; locked?: boolean;
}) {
  const view = getKqDryingRunProgress(cycle, now);
  const mass = (n: number) => n.toLocaleString("fr-FR", {maximumFractionDigits:1});
  const state = view?.phase === "ready" ? "Séchage terminé · bilan à confirmer" : view?.phase === "preparing" ? "Trim à frais en cours"
    : view?.phase === "drying" ? "En séchage" : "Échéance à confirmer";
  const action = view?.phase === "ready" ? "Terminer le lot" : "Voir le lot";
  const support = cycle.dryingMethod ? KQ_DRYING_METHODS[cycle.dryingMethod.code].title : undefined;
  return <li className={styles.activeDryingLot} data-active-drying-lot={view?.phase ?? "unknown"} data-loic-lot-run={runId} data-loic-lot-zone={zoneId}>
    <div>{cycle.dryingMethod && view && view.phase !== "preparing" && <svg viewBox="-12 -27 24 33" width="46" height="62" aria-hidden="true" style={{float:"left", marginRight:8}}>
      <KqDryingSupport method={cycle.dryingMethod.code} loaded/>
    </svg>}<strong>{name}{zone && ` · ${zone}`}</strong>
      <small>{state}{view?.phase === "drying" && ` · ${view.percent} %`}{!!view?.remaining && <> · Encore {formatKqCultureRealDelay(view.remaining)}{cycle.dryingReadyAt &&
        <> · <time dateTime={cycle.dryingReadyAt}>{new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(cycle.dryingReadyAt))}</time></>}</>}</small>
      <KqPostHarvestRibbon stage="drying" label={state} flowerId={flowerId} runId={runId} />
      <dl className={amounts.lotWeights} aria-label="Quantités du lot">
        <div><dt>Frais récolté</dt><dd>{formatKqDryingGrams(freshGrams, "Non enregistré")}</dd></div>
        <div><dt>Sec net attendu</dt><dd>{formatKqDryingGrams(expectedDryGrams)}{expectedDryGrams !== undefined && provisional && <small> · provisoire</small>}</dd></div>
        <div><dt>Réservé au séchoir</dt><dd>{formatKqDryingGrams(cycle.dryingMethod?.reservedGrams)}{cycle.dryingMethod && <small> équiv. sec</small>}</dd></div>
      </dl>
      {campaign && <small>Campagne</small>}
      {view?.phase === "drying" && <>
        <progress value={view.percent} max={100} aria-label={`Séchage de ${name} : ${view.percent} %`} />
        {showLotHumidity && !loss?.changes && view.humidity !== undefined && <small data-active-drying-humidity>Humidité de l’air estimée : {view.humidity} %</small>}
        {showLotHumidity && !!loss?.changes && loss.endHumidity !== undefined && <small>Humidité de l’air estimée en fin de séchage : {loss.endHumidity} %</small>}
      </>}
      {loss && view?.phase !== "preparing" && <details className={amounts.detail} data-active-drying-loss>
        <summary data-sylvain-target="drying-lot-details">Détail du séchage</summary>
        <small>Sec avant avaries : <strong>{formatKqDryingGrams(grossDryGrams)}</strong></small>
        <small>Pertes totales prévues : <strong>{mass(loss.projectedGrams)} g</strong></small>
        <small>Dont pertes déjà subies : <strong>{mass(loss.incurredGrams)} g</strong></small>
      </details>}
      {support && <small>{support}</small>}
    </div>
    {onOpen ? <button className={styles.control} type="button" data-sylvain-target="drying-lot-open" disabled={locked} onClick={() => onOpen(href)}>{action}</button>
      : locked ? <button className={styles.control} type="button" disabled>{action}</button>
      : <Link className={styles.control} data-sylvain-target="drying-lot-open" href={href}>{action}</Link>}
  </li>;
}
