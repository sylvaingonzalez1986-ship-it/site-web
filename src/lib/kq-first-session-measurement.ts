import { track } from "@vercel/analytics/react";
import { getConsentFromCookie } from "@/components/cookies/cookie-consent-utils";

type GameMilestone = "jeu_premier_plan_confirme" | "jeu_semis_confirme"
  | "jeu_recolte_confirmee" | "jeu_transfert_confirme" | "jeu_vente_confirmee";
const receipts = new Set<string>();
const pending = new Set<string>();
const ledgerKey = "kq:confirmed-measurements:v1";

/** Hashes remain in this tab only; neither an account nor a receipt is sent. */
async function digestReceipt(key: string): Promise<string | null> {
  try {
    const bytes = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
    return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
  } catch { return null; }
}

function readLedger(): string[] {
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(ledgerKey) ?? "[]");
    return Array.isArray(value) ? value.filter((key): key is string => typeof key === "string" && /^[a-f0-9]{64}$/.test(key)).slice(-256) : [];
  } catch { return []; }
}

/** Confirmed actions only. This is an observed funnel, not a comprehension or retention score. */
export async function measureKqGameMilestone(event: GameMilestone, receiptKey: string): Promise<void> {
  if (typeof window === "undefined" || !receiptKey || !/^\/arene\/placard\/?$/.test(window.location.pathname)) return;
  const key = event + ":" + receiptKey;
  if (receipts.has(key) || pending.has(key)) return;
  try {
    if (getConsentFromCookie()?.categories.analytics !== true) return;
    pending.add(key);
    const digest = await digestReceipt(key);
    if (digest && readLedger().includes(digest)) return;
    // Consent may have changed while the digest was being calculated.
    if (getConsentFromCookie()?.categories.analytics !== true) return;
    track(event);
    if (receipts.size >= 128) {
      const oldest = receipts.values().next().value;
      if (oldest !== undefined) receipts.delete(oldest);
    }
    receipts.add(key);
    if (digest) {
      try { window.sessionStorage.setItem(ledgerKey, JSON.stringify([...readLedger(), digest].slice(-256))); }
      catch { /* Restricted browser storage does not prevent the confirmed action. */ }
    }
  } catch {
    // An analytics failure must not change the successful game action.
  } finally { pending.delete(key); }
}
