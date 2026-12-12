type Payment = Record<string, unknown>;
const cents = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const key = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Rebuild an allowlisted command; never dispatch arbitrary commerce actions from storage. */
export function parseInvoiceCommand(command: Payment) {
  const { action, requestKey, expectedCents, invoiceId } = command;
  if (typeof requestKey !== "string" || !key.test(requestKey) || !cents(expectedCents) || !expectedCents || expectedCents > 2147483647) return null;
  if (action === "pay-energy" || action === "pay-all-invoices") return { action, requestKey, expectedCents };
  if ((action === "pay-lab" || action === "pay-supplier") && typeof invoiceId === "string" && invoiceId.trim() && invoiceId.length <= 128)
    return { action, requestKey, expectedCents, invoiceId };
  return null;
}

export function matchesInvoiceReceipt(command: Payment, payload: unknown) {
  const payment = parseInvoiceCommand(command);
  if (!payment || !payload || typeof payload !== "object" || Array.isArray(payload)) return false;
  const receipt = payload as Payment;
  if (receipt.paidCents !== payment.expectedCents) return false;
  if (payment.action === "pay-energy") return receipt.action === undefined && cents(receipt.cashAfterCents) && typeof receipt.replayed === "boolean";
  if (receipt.action !== payment.action) return false;
  if (payment.action === "pay-all-invoices") return cents(receipt.cashAfterCents) && typeof receipt.replayed === "boolean";
  return true;
}

/** Energy is a single payable balance, even if several rows are displayed. */
export function invoiceAvailability(cash: number, amounts: number[]) {
  const payable = amounts.filter(amount => cents(amount) && amount > 0);
  if (!payable.length) return null;
  const minimum = Math.min(...payable);
  return { minimum, shortfall: Math.max(0, minimum - cash) };
}
