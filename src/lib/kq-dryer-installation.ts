import { KQ_DEFAULT_DRYING_CLIMATE } from "./kanab-quest-drying-climate";
import { getKqDryerAppliance, getKqDryerAppliances, normalizeKqDryerSwitches } from "./kq-dryer-appliances";
import { proposeKqPostHarvestPost } from "./kanab-quest-post-harvest-room";
import { validateKqWarehouseState, type KqWarehouseState } from "./kanab-quest-warehouse";

export function draftKqDryerAppliance(draft: KqWarehouseState, code: string, id: string): KqWarehouseState | null {
  const appliance = getKqDryerAppliance(code);
  if (!appliance || !draft.serviceZones?.some(zone => zone.kind === "drying" && !getKqDryerAppliance(zone.deviceCode))) return null;
  const previous = draft.serviceZones.find(zone => getKqDryerAppliance(zone.deviceCode)?.control === appliance.control);
  const optedIn = { ...draft, postHarvestLayout: 1 as const, dryingApplianceLayout: 1 as const };
  const proposal = previous
    ? { ...optedIn, serviceZones: draft.serviceZones.map(zone => zone.id === previous.id ? { ...zone, deviceCode: code, name: appliance.name } : zone) }
    : proposeKqPostHarvestPost(optedIn, { id, kind: "drying", deviceCode: code, name: appliance.name, width: 1, height: 1 });
  if (!proposal) return null;
  const dryingClimate = normalizeKqDryerSwitches({
    ...(draft.dryingClimate ?? KQ_DEFAULT_DRYING_CLIMATE), [appliance.control]: draft.dryingClimate?.[appliance.control] ?? appliance.control === "airflow",
  }, getKqDryerAppliances(proposal));
  const result = { ...proposal, dryingClimate };
  return validateKqWarehouseState(result).length ? null : result;
}
