import { useMemo } from "react";
import { Droplets, LocateFixed } from "lucide-react";
import { getKqWarehouseDimensions, type KqWarehouseState } from "@/lib/kanab-quest-warehouse";
import { getKqWarehouseStationCoverage, getKqWarehouseStationReach } from "@/lib/kanab-quest-warehouse-stations";
import { getKqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import styles from "./KqWarehouseCareOrders.module.css";

export function KqWarehouseStationLinks({ plan, stationId, editable, disabled, onChange, onSelectZone }: {
  plan: KqWarehouseState; stationId: string; editable: boolean; disabled: boolean;
  onChange: (zoneIds: string[]) => void; onSelectZone: (id: string) => void;
}) {
  const coverage = useMemo(() => getKqWarehouseStationCoverage(plan), [plan]);
  const station = coverage?.placements.find(item => item.id === stationId);
  if (station?.code !== "SIM-WATER-03" || !coverage) return null;
  const cells = coverage.cells.filter(cell => cell.placementId === stationId);
  const linked = station.zoneIds ?? [...new Set(cells.map(cell => cell.zoneId))];
  const reach = getKqWarehouseStationReach(station, getKqWarehouseDimensions(plan), plan.partitions);
  return <section className={styles.sheet} aria-label="Raccordements de la centrale" data-station-links={stationId}>
    <h3><Droplets aria-hidden="true" size={21}/> Zones desservies</h3>
    <p><strong>{station.coveredAreaM2} / {station.capacityM2} m² utilisés</strong> · {station.capacityM2 - station.coveredAreaM2} m² disponibles</p>
    <p>Emprise de 1 m². La conduite atteint six pas de grille sans traverser de cloison.</p>
    {station.zoneIds === undefined && <p>Le plan d’origine attribue automatiquement les surfaces proches. Choisir les raccordements fixe cette liste.</p>}
    {plan.zones.length === 0 && <p>Crée une zone pour pouvoir la raccorder.</p>}
    <ul>{plan.zones.map(zone => {
      const active = linked.includes(zone.id);
      const served = cells.filter(cell => cell.zoneId === zone.id).length;
      const area = zone.width * zone.height;
      const local = zone.optionCodes?.some(code => code.startsWith("SIM-WATER-"));
      const possible = reach.filter(cell => cell.x >= zone.x && cell.x < zone.x + zone.width
        && cell.y >= zone.y && cell.y < zone.y + zone.height).length;
      const limitation = local ? "Irrigation locale prioritaire" : possible === 0 ? "Hors portée ou derrière une cloison"
        : !active ? "Non raccordée" : served < possible ? "Capacité partagée avec les autres zones ou centrales"
        : possible < area ? "Portée partielle" : "Desservie";
      const label = zone.name || getKqZoneIdentity(plan, zone.id)?.label || "Zone de culture";
      return <li key={zone.id}>
        <label><input type="checkbox" checked={active} disabled={!editable || disabled || (!active && (!!local || possible === 0))}
          onChange={() => onChange(active ? linked.filter(id => id !== zone.id) : [...linked, zone.id])} />
          <span><strong>{label}</strong><small>{limitation} · {served} / {area} m²</small></span></label>
        <button type="button" onClick={() => onSelectZone(zone.id)} aria-label={`Localiser ${label}`}><LocateFixed size={18}/></button>
      </li>;
    })}</ul>
    <small>{editable ? "Les choix seront appliqués à l’enregistrement du plan." : "Ouvre Aménager pour modifier les raccordements."}</small>
  </section>;
}
