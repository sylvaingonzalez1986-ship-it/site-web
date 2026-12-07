import { track } from "@vercel/analytics/react";
import { getConsentFromCookie } from "@/components/cookies/cookie-consent-utils";

type GameMilestone = "jeu_premier_plan_confirme" | "jeu_semis_confirme";
const receipts = new Set<string>();

/** Called only after a valid server receipt. The receipt key stays in memory. */
export function measureKqGameMilestone(event: GameMilestone, receiptKey: string): void {
  if (typeof window === "undefined" || !receiptKey || !/^\/arene\/placard\/?$/.test(window.location.pathname)) return;
  const key = event + ":" + receiptKey;
  if (receipts.has(key)) return;
  try {
    if (getConsentFromCookie()?.categories.analytics !== true) return;
    track(event);
    if (receipts.size >= 128) {
      const oldest = receipts.values().next().value;
      if (oldest !== undefined) receipts.delete(oldest);
    }
    receipts.add(key);
  } catch {
    // An analytics failure must not change the successful game action.
  }
}
