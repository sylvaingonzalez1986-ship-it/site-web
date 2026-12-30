/** Pedagogical cursor only. These values never authorize a game command. */
export type KqLoicIdentity = { zoneId?: string; runId?: string; flowerId?: string };
export type KqLoicEvidence = KqLoicIdentity & { transferred?: true; sold?: true };
export const KQ_LOIC_CYCLE_STEPS = ["harvest","drying","transfer","storage","trim","individualJury","commerce","sale","returnBed"] as const;
export type KqLoicCycleStep = typeof KQ_LOIC_CYCLE_STEPS[number];
export type KqLoicCycle = KqLoicEvidence & { steps?: KqLoicCycleStep[] };
export function isLoicCycleStep(value: string): value is KqLoicCycleStep {
  return (KQ_LOIC_CYCLE_STEPS as readonly string[]).includes(value);
}

function id(value: unknown) {
  return typeof value === "string" && value.trim() && value.length <= 160 ? value : undefined;
}

export function readKqLoicCycle(input: unknown): KqLoicCycle | undefined {
  if (!input || typeof input !== "object") return undefined;
  const raw = input as Record<string, unknown>;
  const zoneId = id(raw.zoneId), runId = id(raw.runId), flowerId = id(raw.flowerId);
  if (!zoneId && !runId && !flowerId) return undefined;
  const steps = Array.isArray(raw.steps) ? [...new Set(raw.steps.filter((step): step is KqLoicCycleStep => typeof step === "string" && isLoicCycleStep(step)))] : [];
  return { ...(steps.length ? {steps} : {}), ...(zoneId ? {zoneId} : {}), ...(runId ? {runId} : {}), ...(flowerId ? {flowerId} : {}),
    ...(flowerId && raw.transferred === true ? {transferred:true} : {}),
    ...(flowerId && raw.sold === true ? {sold:true} : {}) };
}

export function sameKqLoicObject(current: KqLoicIdentity, next: KqLoicIdentity): boolean {
  if (current.zoneId && next.zoneId && current.zoneId !== next.zoneId ||
      current.runId && next.runId && current.runId !== next.runId ||
      current.flowerId && next.flowerId && current.flowerId !== next.flowerId) return false;
  // A zone hosts many crops over time. Once the crop is known, the zone
  // alone cannot connect it to a new crop or a flower.
  if (current.flowerId && next.flowerId) return current.flowerId === next.flowerId;
  if (current.runId && next.runId) return current.runId === next.runId;
  if (current.runId || current.flowerId) return false;
  return !!current.zoneId && current.zoneId === next.zoneId;
}

/** Binds only observable game objects, not a URL, a variety name or a quote. */
export function reconcileKqLoicCycle(current: KqLoicCycle | undefined, evidence: KqLoicEvidence | undefined, choose = false) {
  const clean = readKqLoicCycle(evidence);
  if (!clean) return current;
  if (choose || !current) {
    // An official stored/sold receipt can bootstrap the guide when intentionally
    // selected. Visiting a receipt is never represented as a new transaction.
    return clean;
  }
  if (!sameKqLoicObject(current, clean)) return current;
  const next = { ...current, ...clean };
  return JSON.stringify(next) === JSON.stringify(current) ? current : next;
}

export function getKqLoicCycleHref(cycle: KqLoicCycle, view: "game" | "drying" | "storage" | "trim" | "jury" | "sales" | "bed"): string | undefined {
  const q = new URLSearchParams();
  if (view === "game" || view === "bed") {
    if (view === "bed") {
      if (!cycle.zoneId) return undefined;
      q.set("view", "game");
      q.set("zone", cycle.zoneId);
    } else {
      if (!cycle.runId && !cycle.zoneId) return undefined;
      q.set("view", "game");
      if (cycle.runId) q.set("run", cycle.runId);
      if (cycle.zoneId) q.set("zone", cycle.zoneId);
    }
  } else {
    q.set("view", view === "sales" ? "market" : view === "jury" ? "harvests" : "workshop");
    q.set("section", view === "trim" ? "processing" : view === "jury" ? "storage" : view);
    if (cycle.flowerId) q.set("flower", cycle.flowerId);
  }
  return `/arene/placard?${q}`;
}


export function mergeKqLoicCycles(rows: readonly KqLoicCycle[]): KqLoicCycle[] {
  const merged: KqLoicCycle[] = [];
  for (const row of rows) {
    if (!row.flowerId && !row.runId) continue;
    const i = merged.findIndex(prior => sameKqLoicObject(prior,row));
    if (i < 0) { merged.push(row); continue; }
    const prior = merged[i];
    merged[i] = { ...prior, ...row, steps:[...new Set([...(prior.steps ?? []), ...(row.steps ?? [])])] };
  }
  return merged.slice(-16);
}
