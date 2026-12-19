import { getKqRoomEquipmentOffer } from "./kq-warehouse-room-equipment";
import { getKqWarehouseDevice } from "./kanab-quest-warehouse-catalog";
import { isKqWarehouseHandlingCode } from "./kanab-quest-warehouse-handling";
import { isKqWarehouseLegacyZoneOption, isKqWarehouseRetiredDripCode } from "./kanab-quest-warehouse-options";

/** Placement policy for the whole shop. Do not send an unknown offer to zone drawing. */
export function kqWarehouseShopPlacement(code: string) {
  if (code === "PARTITION") return "partition";
  if (code === "SIM-SUBSTRATE-01") return "bed";
  if (isKqWarehouseRetiredDripCode(code)) return "unavailable";
  if (code.startsWith("SIM-WATER-") || code.startsWith("SIM-NUTRI-") || code.startsWith("CARE-")) return "reserve-or-network";
  if (code === "SIM-HYGIENE-03") return "entrance";
  if (code.startsWith("SIM-SECURITY-")) return "security";
  if (isKqWarehouseHandlingCode(code)) return "handling";
  if (getKqRoomEquipmentOffer(code)) return "room-equipment";
  if (isKqWarehouseLegacyZoneOption(code)) return "legacy-reserve";
  const device = getKqWarehouseDevice(code);
  if (!device || device.purchasable === false) return "unavailable";
  if (device.kind === "lighting") return "existing-culture";
  if (device.kind === "air") return "ventilation";
  if (device.room === "storage" && device.kind === "climate") return "storage-climate";
  if (device.kind === "storage" || device.kind === "drying") return device.kind;
  return "unavailable";
}
