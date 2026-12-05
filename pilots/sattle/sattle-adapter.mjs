import { Sattleme } from "@sattleme/checkout";

/** Adapter only; the local demo never imports or calls it. Set the egress
 * policy separately before running with a merchant key. */
export function createSattleAdapter({key, networkFetch, RelaySocket}) {
  if (!key || !networkFetch || !RelaySocket) throw new Error("merchant_key_and_egress_policy_required");
  const sdk=new Sattleme({key,fetch:networkFetch,WebSocket:RelaySocket,
    relayTimeoutMs:3500,httpTimeoutMs:3500,logger:{warn(){}}});
  return {
    merchant:()=>sdk.merchant({signal:AbortSignal.timeout(12000)}),
    create:(order)=>sdk.createInvoice(order,{signal:AbortSignal.timeout(12000)}),
    find:(ref)=>sdk.findInvoices(ref,{signal:AbortSignal.timeout(12000)}),
    status:(invoice)=>sdk.getStatus(invoice,{signal:AbortSignal.timeout(12000)}),
  };
}
