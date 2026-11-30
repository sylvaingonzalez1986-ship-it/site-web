import type { LotteryRewardClaimStatus } from "@/types/lottery";

export type MonthlyDrawRules = "avis-v1" | "clients-v2";
export type MonthlyDrawOutcome = "won" | "lost";
export type MonthlyDrawPresentationState = "reserved" | "launched" | "presented" | "revealed";

export type MonthlyDrawCurrent = {
  drawDate: string;
  state: MonthlyDrawPresentationState | "pending" | "not-participant" | "unrevealed";
  outcome: MonthlyDrawOutcome | null;
  reservationExpiresAt: string | null;
};

export type MonthlyDrawPresentation = MonthlyDrawCurrent & {
  state: MonthlyDrawPresentationState;
  firstLaunch: boolean;
};

export type MonthlyDrawAction =
  | { drawDate: string; action: "reserve" | "launch"; attemptId: string }
  | { drawDate: string; action: "present" | "consult" };

export type MonthlyReviewDraw = {
  prizeGrams: 10;
  nextDrawDate: string;
  periodStartsOn: string;
  rulesVersion: MonthlyDrawRules;
  eligible: boolean | null;
  /** Legacy campaigns only. */
  approvedReviewCount: number | null;
  latestDraw: {
    drawDate: string;
    participantCount: number;
    viewerWon: boolean;
  } | null;
  current: MonthlyDrawCurrent | null;
  rewards: Array<{
    claimId: string;
    drawDate: string;
    status: LotteryRewardClaimStatus;
    consulted: boolean;
  }>;
  history: Array<{
    drawDate: string;
    rulesVersion: MonthlyDrawRules;
    outcome: MonthlyDrawOutcome;
  }>;
};
