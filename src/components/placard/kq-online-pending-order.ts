/** Keep the same request key after a lost response. No operation is sent by restoring this state. */
const version = 1;
const prefix = "kq-online-pending-order:v1:";

export type KqOnlinePendingOrder = {
  title: string; description: string; body: Record<string, unknown> & {
    action: "online"; command: "create-listing" | "buy-packaging"; requestKey: string;
  };
};
export function isKqRecoverableOnlineOrder(body: Record<string, unknown>): body is KqOnlinePendingOrder["body"] {
  return body.action === "online" && (body.command === "create-listing" || body.command === "buy-packaging") &&
    typeof body.requestKey === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(body.requestKey) &&
    Boolean(body.payload && typeof body.payload === "object" && !Array.isArray(body.payload));
}
export function readKqOnlinePendingOrder(owner: string): KqOnlinePendingOrder | null {
  try {
    const raw = sessionStorage.getItem(prefix + owner);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (value?.version !== version || typeof value.title !== "string" || typeof value.description !== "string" ||
        !value.body || typeof value.body !== "object" || !isKqRecoverableOnlineOrder(value.body)) return null;
    return { title: value.title, description: value.description, body: value.body };
  } catch { return null; }
}
export function persistKqOnlinePendingOrder(owner: string, value: KqOnlinePendingOrder | null) {
  try {
    if (value) sessionStorage.setItem(prefix + owner, JSON.stringify({ ...value, version }));
    else sessionStorage.removeItem(prefix + owner);
  } catch { /* The same-session confirmation still retains the idempotency key. */ }
}
