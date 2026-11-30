import "server-only";

import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { retrieveVivaTransaction, type VivaConfig } from "@/lib/viva-payment";
import type { CmsOrder } from "@/types/store";

/** The notification is a lookup hint. Only authenticated provider data is recorded. */
export async function recordVerifiedVivaRefund(config: VivaConfig, order: CmsOrder, transactionId: string) {
  const refund = await retrieveVivaTransaction({ config, transactionId, includeReversals: true });
  if (order.paymentProvider !== "viva" || refund.orderCode !== order.vivaOrderCode
    || refund.transactionId.toLowerCase() !== transactionId.toLowerCase()
    || refund.currencyCode !== "978" || refund.statusId !== "F" || refund.amountInMinorUnits >= 0
    || !refund.transactionDate || !/(Z|[+-]\d\d:\d\d)$/i.test(refund.transactionDate)
    || !Number.isFinite(Date.parse(refund.transactionDate))) {
    throw new Error("Remboursement Viva non confirmé.");
  }
  if (order.paymentState !== "paid" || !order.vivaTransactionId) {
    throw new Error("Paiement d’origine en attente de rapprochement.");
  }
  if (refund.parentTransactionId && refund.parentTransactionId.toLowerCase() !== order.vivaTransactionId.toLowerCase()) {
    throw new Error("Transaction d’origine incohérente.");
  }
  // A reversal may use Viva's Default source. Verify the capture against the shop.
  const original = await retrieveVivaTransaction({ config, transactionId: order.vivaTransactionId });
  if (original.orderCode !== refund.orderCode || original.sourceCode !== config.sourceCode
    || original.transactionId.toLowerCase() !== order.vivaTransactionId.toLowerCase()
    || original.currencyCode !== refund.currencyCode || original.amountInMinorUnits !== Math.round(order.totalAmount * 100)
    || !["F", "C", "R"].includes(original.statusId)) throw new Error("Paiement d’origine incohérent.");
  const { error } = await createSupabaseServiceClient().rpc("rpc_record_order_refund", {
    p_order_id: order.id,
    p_reference: "viva:" + refund.transactionId.toLowerCase(),
    p_amount_cents: -refund.amountInMinorUnits,
    p_refunded_at: refund.transactionDate,
  });
  if (error) throw new Error("Échec du rapprochement du remboursement.");
}
