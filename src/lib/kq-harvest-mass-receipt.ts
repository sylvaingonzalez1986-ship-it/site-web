/** Game accounting units: grams of flowers in the lot, excluding stems and leaves. */
export type KqHarvestMassReceipt = {
  version: 1;
  ruleVersion: 1;
  basis: "flowers-only";
  lotId: string;
  zoneId: string;
  varietyCode: string;
  harvestedAt: string;
  dryReferenceGrams: number;
  initialWaterGrams: number;
  initialFreshGrams: number;
};

type KqHarvestMassIdentity = Pick<KqHarvestMassReceipt, "lotId" | "zoneId" | "varietyCode" | "harvestedAt">;

// V1 is an invented game convention (70% of initial mass is water, before
// rounding). It is not agronomic guidance and never drives gameplay losses,
// room load, or the real quantity credited at completion.
export function createKqHarvestMassReceipt(identity: KqHarvestMassIdentity, dryReferenceGrams: number): KqHarvestMassReceipt {
  const dryUnits = Math.round(dryReferenceGrams * 10);
  if (!Number.isSafeInteger(dryUnits) || dryUnits < 0) throw new RangeError("Invalid dry reference");
  const waterUnits = Math.round(dryUnits * 7 / 3);
  return { version: 1, ruleVersion: 1, basis: "flowers-only", ...identity,
    dryReferenceGrams: dryUnits / 10, initialWaterGrams: waterUnits / 10, initialFreshGrams: (dryUnits + waterUnits) / 10 };
}

export function isKqHarvestMassReceipt(value: unknown): value is KqHarvestMassReceipt {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<KqHarvestMassReceipt>;
  if (r.version !== 1 || r.ruleVersion !== 1 || r.basis !== "flowers-only" || !r.lotId || !r.zoneId || !r.varietyCode
    || typeof r.lotId !== "string" || typeof r.zoneId !== "string" || typeof r.varietyCode !== "string"
    || typeof r.harvestedAt !== "string" || !Number.isFinite(Date.parse(r.harvestedAt))
    || typeof r.dryReferenceGrams !== "number" || !Number.isSafeInteger(Math.round(r.dryReferenceGrams*10)) || r.dryReferenceGrams < 0) return false;
  const basis = createKqHarvestMassReceipt(r as KqHarvestMassIdentity, r.dryReferenceGrams);
  return r.dryReferenceGrams === basis.dryReferenceGrams && r.initialWaterGrams === basis.initialWaterGrams
    && r.initialFreshGrams === basis.initialFreshGrams;
}

/** Actual closed balance; null means that complete, matching data is absent.
 * Never reinterpret a shortage as an unrecorded physical output. */
export function reconcileKqHarvestMass(
  receipt: KqHarvestMassReceipt, spoiledDryGrams: number, usableDryGrams: number,
) {
  if (!Number.isFinite(spoiledDryGrams) || !Number.isFinite(usableDryGrams) || spoiledDryGrams < 0 || usableDryGrams < 0) return null;
  if (Math.round(receipt.dryReferenceGrams*10) !== Math.round(spoiledDryGrams*10)+Math.round(usableDryGrams*10)) return null;
  return { freshGrams:receipt.initialFreshGrams, evaporatedWaterGrams:receipt.initialWaterGrams,
    spoiledDryGrams, transferableDryGrams:usableDryGrams };
}
