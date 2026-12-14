import type { KqPostHarvestService } from "./kq-postharvest-service";
import type { KqWarehouseState } from "./kanab-quest-warehouse";
import { getKqDryerAppliance } from "./kq-dryer-appliances";

type ServiceAsset = { assetId: string; paidCents: number; failed?: boolean; seconds?: number };

// Never infer a physical purchase from a model, a placement or a price in the shop.
export function postHarvestAsset(report: KqPostHarvestService | undefined, key: string): ServiceAsset | undefined {
  const asset: ServiceAsset | undefined = report?.assets?.[key];
  if (!asset || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(asset.assetId)
    || !Number.isSafeInteger(asset.paidCents) || asset.paidCents < 0
    || (asset.failed !== undefined && typeof asset.failed !== "boolean")
    || (asset.seconds !== undefined && (!Number.isSafeInteger(asset.seconds) || asset.seconds < 0))
    || Object.values(report?.assets ?? {}).filter(other => other?.assetId === asset.assetId).length !== 1) return;
  return asset;
}

export function failedDryers(layout: KqWarehouseState, report?: KqPostHarvestService) {
  const failed = new Set<string>();
  const dryers = layout.serviceZones?.filter(zone => zone.kind === "drying" && getKqDryerAppliance(zone.deviceCode)) ?? [];
  for (const zone of dryers) {
    const asset = postHarvestAsset(report, "dry:" + zone.id);
    // Transitional snapshots can name the model, not the unit. Do not guess for duplicates.
    if (asset && (asset.failed ?? (report?.failedDryerCodes?.includes(zone.deviceCode)
      && dryers.filter(item => item.deviceCode === zone.deviceCode).length === 1))) failed.add(zone.id);
  }
  return failed;
}

// Only the air/heat preview consumes this projection; the editable plan keeps every device.
export function operationalDryerView(state: KqWarehouseState, failed?: ReadonlySet<string>) {
  if (!failed?.size) return state;
  return { ...state, serviceZones: state.serviceZones?.filter(zone => zone.kind !== "drying" || !failed.has(zone.id)) };
}
