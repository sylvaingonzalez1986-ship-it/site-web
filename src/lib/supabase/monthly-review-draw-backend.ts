import "server-only";

import type { MonthlyDrawAction, MonthlyDrawCurrent, MonthlyDrawOutcome, MonthlyDrawPresentation, MonthlyDrawRules, MonthlyReviewDraw } from "@/lib/monthly-review-draw";
import type { LotteryRewardClaimStatus } from "@/types/lottery";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";

const unavailable = () => new Error("Tirage mensuel momentanément indisponible.");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const isMonthStart = (value: unknown): value is string =>
  typeof value === "string" && /^(?!0000)\d{4}-(0[1-9]|1[0-2])-01$/.test(value);
const claimStatuses: readonly string[] = ["available", "reserved", "used", "fulfilled", "cancelled"];
const isRulesVersion = (value: unknown): value is MonthlyDrawRules => value === "avis-v1" || value === "clients-v2";
const isOutcome = (value: unknown): value is MonthlyDrawOutcome => value === "won" || value === "lost";

export function parseMonthlyDrawAction(value: unknown): MonthlyDrawAction | null {
  if (!isRecord(value) || !isMonthStart(value.drawDate)) return null;
  if (value.action === "reserve" || value.action === "launch") {
    if (typeof value.attemptId !== "string" || !UUID.test(value.attemptId)) return null;
    return { drawDate: value.drawDate, action: value.action, attemptId: value.attemptId };
  }
  return value.action === "present" || value.action === "consult"
    ? { drawDate: value.drawDate, action: value.action } : null;
}

function parseCurrent(value: unknown): MonthlyDrawCurrent {
  if (!isRecord(value) || !isMonthStart(value.drawDate)) throw unavailable();
  const { drawDate, state, outcome, reservationExpiresAt } = value;
  if (state === "launched" || state === "presented" || state === "revealed") {
    if (!isOutcome(outcome) || reservationExpiresAt !== null) throw unavailable();
    return { drawDate, state, outcome, reservationExpiresAt };
  }
  if (outcome !== null) throw unavailable();
  if (state === "reserved") {
    if (typeof reservationExpiresAt !== "string" || !Number.isFinite(Date.parse(reservationExpiresAt))) throw unavailable();
    return { drawDate, state, outcome, reservationExpiresAt };
  }
  if ((state !== "pending" && state !== "not-participant" && state !== "unrevealed")
    || reservationExpiresAt !== null) throw unavailable();
  return { drawDate, state, outcome, reservationExpiresAt };
}

function parseDraw(value: unknown, customerId: string | null): MonthlyReviewDraw {
  if (!isRecord(value) || value.prizeGrams !== 10
    || !isMonthStart(value.nextDrawDate) || !isMonthStart(value.periodStartsOn)
    || value.periodStartsOn >= value.nextDrawDate || !Array.isArray(value.rewards)
    || !Array.isArray(value.history) || !isRulesVersion(value.rulesVersion)) throw unavailable();

  if (!customerId) {
    if (value.approvedReviewCount !== null || value.eligible !== null || value.rewards.length > 0
      || value.current !== null || value.history.length > 0) throw unavailable();
  } else if (value.rulesVersion === "avis-v1") {
    if (!isCount(value.approvedReviewCount) || value.eligible !== (value.approvedReviewCount > 0)) throw unavailable();
  } else if (value.approvedReviewCount !== null || typeof value.eligible !== "boolean") {
    throw unavailable();
  }

  let latestDraw: MonthlyReviewDraw["latestDraw"] = null;
  if (value.latestDraw !== null) {
    const latest = value.latestDraw;
    if (!isRecord(latest) || !isMonthStart(latest.drawDate) || !isCount(latest.participantCount)
      || typeof latest.viewerWon !== "boolean" || (!customerId && latest.viewerWon)
      || (latest.participantCount === 0 && latest.viewerWon)) throw unavailable();
    latestDraw = { drawDate: latest.drawDate, participantCount: latest.participantCount, viewerWon: latest.viewerWon };
  }

  const seen = new Set<string>();
  const rewards: MonthlyReviewDraw["rewards"] = value.rewards.map((reward: unknown) => {
    if (!isRecord(reward) || typeof reward.claimId !== "string" || !UUID.test(reward.claimId)
      || seen.has(reward.claimId) || !isMonthStart(reward.drawDate)
      || typeof reward.status !== "string" || !claimStatuses.includes(reward.status)
      || typeof reward.consulted !== "boolean") throw unavailable();
    seen.add(reward.claimId);
    return {
      claimId: reward.claimId, drawDate: reward.drawDate,
      status: reward.status as LotteryRewardClaimStatus, consulted: reward.consulted,
    };
  });
  const history: MonthlyReviewDraw["history"] = value.history.map((entry: unknown) => {
    if (!isRecord(entry) || !isMonthStart(entry.drawDate) || !isRulesVersion(entry.rulesVersion)
      || !isOutcome(entry.outcome)) throw unavailable();
    return { drawDate: entry.drawDate, rulesVersion: entry.rulesVersion, outcome: entry.outcome };
  });

  // Copy the public fields explicitly: never expose the private candidate receipt.
  return {
    prizeGrams: value.prizeGrams,
    nextDrawDate: value.nextDrawDate,
    periodStartsOn: value.periodStartsOn,
    rulesVersion: value.rulesVersion,
    eligible: value.eligible as boolean | null,
    approvedReviewCount: value.approvedReviewCount as number | null,
    latestDraw,
    current: value.current === null ? null : parseCurrent(value.current),
    rewards,
    history,
  };
}

export async function getMonthlyReviewDraw(customerId: string | null = null): Promise<MonthlyReviewDraw> {
  if (customerId !== null && !UUID.test(customerId)) throw unavailable();
  const { data, error } = await createSupabaseServiceClient().rpc("rpc_get_monthly_review_draw", {
    p_customer_id: customerId,
  });
  if (error) throw unavailable();
  return parseDraw(data, customerId);
}

export async function presentMonthlyDraw(customerId: string, action: MonthlyDrawAction): Promise<
  { reveal: MonthlyDrawPresentation } | { error: "bad-request" | "not-found" | "busy" }
> {
  if (!UUID.test(customerId)) throw unavailable();
  const { data, error } = await createSupabaseServiceClient().rpc("rpc_present_monthly_customer_draw", {
    p_customer_id: customerId,
    p_draw_date: action.drawDate,
    p_action: action.action,
    p_attempt_id: "attemptId" in action ? action.attemptId : null,
  });
  if (error || !isRecord(data)) throw unavailable();
  if (data.error === "bad-request" || data.error === "not-found" || data.error === "busy") {
    return { error: data.error };
  }
  const current = parseCurrent(data);
  if (current.drawDate !== action.drawDate || current.state === "pending"
    || current.state === "not-participant" || current.state === "unrevealed"
    || typeof data.firstLaunch !== "boolean"
    || (data.firstLaunch && (action.action !== "launch" || current.state !== "launched"))) throw unavailable();
  return { reveal: { ...current, state: current.state, firstLaunch: data.firstLaunch } };
}
