import { normalizeKqShopLabel, type KqShopLabel } from "@/lib/kq-shop-label";

export type KqOnlineLabelDraft = { version: 1; working: KqShopLabel | null; printed: KqShopLabel | null; updatedAt: number };
const prefix = "kq-online-label-draft:v1:";
const lifeMs = 7 * 24 * 60 * 60 * 1000;

export function kqOnlineLabelDraftKey(owner: string | null | undefined, stockId: string, packagingCode: string) {
  return owner ? prefix + JSON.stringify([owner, stockId, packagingCode]) : null;
}

export function readKqOnlineLabelDraft(key: string | null): KqOnlineLabelDraft | null {
  if (!key || typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (value?.version !== 1 || typeof value.updatedAt !== "number" || Date.now() - value.updatedAt > lifeMs) return null;
    const working = normalizeKqShopLabel(value.working);
    const printed = normalizeKqShopLabel(value.printed);
    return working || printed ? { version: 1, working, printed, updatedAt: value.updatedAt } : null;
  } catch { return null; }
}

export function writeKqOnlineLabelDraft(key: string | null, draft: KqOnlineLabelDraft | null) {
  if (!key || typeof window === "undefined") return;
  try {
    if (draft) window.sessionStorage.setItem(key, JSON.stringify(draft));
    else window.sessionStorage.removeItem(key);
  } catch { /* The editor retains the current draft in memory. */ }
}
