import data from "./kq-dryer-appliances.json";

export type KqDryingControl = "heat" | "dehumidify" | "airflow" | "exhaust";
export type KqDryerAppliance = {
  code: string; control: KqDryingControl; name: string; priceCents: number; watts: number;
  effectMinutes: number; qualityCenti: number; art: string; description: string; url: string; nominalAirflowM3h?: number;
};
export const KQ_DRYER_APPLIANCES = data as readonly KqDryerAppliance[];
export const getKqDryerAppliance = (code: unknown) => KQ_DRYER_APPLIANCES.find(item => item.code === code);
export const KQ_DRYER_CONTROLS = ["heat", "dehumidify", "airflow", "exhaust"] as const;

export function getKqDryerAppliances(layout: { dryingApplianceLayout?: 1; serviceZones?: ReadonlyArray<{kind: string; deviceCode: string}> }): string[] | undefined {
  if (layout.dryingApplianceLayout !== 1) return undefined;
  return (layout.serviceZones ?? []).filter(zone => zone.kind === "drying" && getKqDryerAppliance(zone.deviceCode))
    .map(zone => zone.deviceCode).sort();
}
export function normalizeKqDryerSwitches(settings: Record<Exclude<KqDryingControl, "exhaust">, boolean> & { exhaust?: boolean; temperatureC?: number }, codes: readonly string[] | undefined) {
  const target = settings.temperatureC === undefined ? {} : { temperatureC: settings.temperatureC };
  if (codes === undefined) return { ...target, heat: settings.heat, dehumidify: settings.dehumidify, airflow: settings.airflow };
  const installed = new Set(codes.map(code => getKqDryerAppliance(code)?.control));
  return { ...target, heat: settings.heat && installed.has("heat"), dehumidify: settings.dehumidify && installed.has("dehumidify"),
    airflow: settings.airflow && installed.has("airflow"),
    ...(installed.has("exhaust") ? { exhaust: settings.exhaust === true } : {}) };
}
