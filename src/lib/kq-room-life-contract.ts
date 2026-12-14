export type RoomLifeReport = {
  replacement?: {priceCents:number; creditCents:number; costCents:number; deviceCents:number; installationCents:number};
  replacedAssetId?: string;
  requestKey?: string;
  assetId: string; revision: number; usedSeconds: number; remainingSeconds: number;
  usableSeconds: number; operational: boolean; repairCents: number | null; cashCents: number; paidCents?: number;
};
export type RoomLifeCommand = { assetId: string; revision: number; expectedCostCents: number; requestKey: string };
export type RoomLifeReplacement = RoomLifeCommand & { operation:"replace"; expectedCreditCents:number };
export type RoomLifeAdapter = {
  replace?: (command:RoomLifeReplacement) => Promise<RoomLifeReport>;
  read: (assetId: string) => Promise<RoomLifeReport>;
  repair: (request: RoomLifeCommand) => Promise<RoomLifeReport>;
};
const MAX_REPAIR_CENTS = Math.round(2147483647 / 3);
export const KQ_ROOM_LIFE_PATH = "/api/arena/placard/warehouse/room-life";
export const isRoomLifeAssetId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-z0-9][a-z0-9:_-]{0,127}$/i.test(id);

export function isRoomLifeCommand(input: unknown): input is RoomLifeCommand {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const item = input as Record<string, unknown>;
  return Object.keys(item).length === 4 && isRoomLifeAssetId(item.assetId) &&
    Number.isInteger(item.revision) && Number(item.revision) >= 0 && Number(item.revision) <= 2147483647 &&
    typeof item.expectedCostCents === "number" && Number.isInteger(item.expectedCostCents) && item.expectedCostCents >= 0 && item.expectedCostCents <= MAX_REPAIR_CENTS &&
    typeof item.requestKey === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(item.requestKey);
}

const postHarvestId = /^postharvest:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
export function isRoomLifeReplacement(input:unknown):input is RoomLifeReplacement {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const { operation, expectedCreditCents, ...base } = input as Record<string,unknown>;
  return operation === "replace" && isRoomLifeCommand(base) && postHarvestId.test(base.assetId)
    && typeof expectedCreditCents === "number" && Number.isInteger(expectedCreditCents)
    && expectedCreditCents >= 0 && expectedCreditCents <= MAX_REPAIR_CENTS;
}

export function isRoomLifeReplacementReceipt(input:unknown, command:RoomLifeReplacement):input is RoomLifeReport {
  if (!input || typeof input !== "object" || !("assetId" in input) || typeof input.assetId !== "string") return false;
  return postHarvestId.test(input.assetId) && input.assetId !== command.assetId && isRoomLifeReport(input,input.assetId)
    && input.operational && input.usedSeconds === 0 && input.remainingSeconds === 10_512_000
    && input.replacedAssetId === command.assetId && input.requestKey === command.requestKey.toLowerCase()
    && input.paidCents === command.expectedCostCents && "creditCents" in input && input.creditCents === command.expectedCreditCents;
}

export function isRoomLifeReport(input: unknown, assetId: string): input is RoomLifeReport {
  if (!input || typeof input !== "object") return false;
  const x = input as Partial<RoomLifeReport>;
  const safe = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  if (x.replacement !== undefined) {
    const offer = x.replacement;
    if (!postHarvestId.test(assetId) || x.operational || !offer || !safe(offer.priceCents) || !safe(offer.costCents)
      || !safe(offer.creditCents) || offer.priceCents <= 0 || offer.priceCents > MAX_REPAIR_CENTS
      || !safe(offer.deviceCents) || !safe(offer.installationCents) || offer.deviceCents + offer.installationCents !== offer.priceCents
      || offer.costCents + offer.creditCents !== offer.priceCents) return false;
  }
  return x.assetId === assetId && safe(x.revision) && safe(x.usedSeconds) && safe(x.remainingSeconds) &&
    safe(x.usableSeconds) && x.usableSeconds > 0 && x.usedSeconds + x.remainingSeconds === x.usableSeconds &&
    x.operational === (x.remainingSeconds > 0) && (x.repairCents === null || (safe(x.repairCents) && x.repairCents <= MAX_REPAIR_CENTS)) && safe(x.cashCents);
}

export class RoomLifeDefinitiveError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}
