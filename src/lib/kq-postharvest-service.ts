export type KqPostHarvestService = {
  drying: Record<string, number>;
  failedDryerCodes?: string[];
  storage: { code: string; seconds: number } | null;
  assets?: Record<string, { assetId: string; paidCents: number; failed?: boolean; seconds?: number; usableSeconds?: number }>;
};

const safeSeconds = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

export function isKqPostHarvestService(value: unknown): value is KqPostHarvestService {
  if (!value || typeof value !== "object") return false;
  const report = value as Partial<KqPostHarvestService>;
  return !!report.drying && typeof report.drying === "object" && !Array.isArray(report.drying)
    && Object.values(report.drying).every(safeSeconds)
    && (report.failedDryerCodes === undefined || Array.isArray(report.failedDryerCodes)
      && report.failedDryerCodes.every(code => typeof code === "string" && code.startsWith("KQ-DRY-")))
    && (report.assets === undefined || !!report.assets && typeof report.assets === "object" && !Array.isArray(report.assets)
      && Object.values(report.assets).every(asset => !!asset && typeof asset.assetId === "string"
        && /^[a-f0-9-]{36}$/i.test(asset.assetId) && safeSeconds(asset.paidCents)
        && (asset.failed === undefined || typeof asset.failed === "boolean")
        && (asset.seconds === undefined || safeSeconds(asset.seconds))
        && (asset.usableSeconds === undefined || safeSeconds(asset.usableSeconds) && asset.usableSeconds > 0)
        && (asset.seconds === undefined || asset.usableSeconds === undefined || asset.seconds <= asset.usableSeconds)))
    && (report.storage === null || !!report.storage && /^SIM-STORAGE-CLIMATE-0[1-3]$/.test(report.storage.code)
      && safeSeconds(report.storage.seconds));
}

export function formatKqPostHarvestService(seconds: number) {
  const minutes = Math.floor(seconds / 10); // 4 normalized clock hours = 24 game hours.
  if (!minutes) return seconds ? "Moins d’une minute de jeu" : "Aucun temps de service relevé";
  const hours = Math.floor(minutes/60);
  const rest = minutes%60;
  if (!hours) return `${rest} min de jeu`;
  return `${hours.toLocaleString("fr-FR")} h${rest ? ` ${rest} min` : ""} de jeu`;
}
