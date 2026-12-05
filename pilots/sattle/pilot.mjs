import { createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";

export const minorToEuro = (minor) => {
  if (!Number.isSafeInteger(minor) || minor <= 0 || minor > 2_147_483_647) throw new Error("invalid_order_amount");
  return `${Math.floor(minor/100)}.${String(minor%100).padStart(2,"0")}`;
};
const hashHex = /^[0-9a-f]{64}$/;
export function validateInvoice(order, invoice) {
  if (!invoice || invoice.ref !== order.ref || invoice.fiat?.currency !== "EUR" ||
      invoice.fiat.minor !== String(order.minor) || invoice.fiat.amount !== minorToEuro(order.minor) ||
      invoice.fiat.digits !== 2 || !/^[1-9]\d{0,15}$/.test(invoice.sats) ||
      !/^lnbc[0-9a-z]+$/.test(invoice.bolt11 ?? "") || !hashHex.test(invoice.paymentHash ?? "") ||
      !Number.isSafeInteger(invoice.createdAt) || !Number.isSafeInteger(invoice.expiresAt) ||
      invoice.expiresAt <= invoice.createdAt || invoice.expiresAt-invoice.createdAt > 3600 ||
      typeof invoice.verifyUrl !== "string" || !invoice.verifyUrl.startsWith("https://")) {
    throw new Error("invoice_does_not_match_order");
  }
  return invoice;
}

export async function makePilot(gateway) {
  const db = new PGlite();
  await db.exec(await readFile(new URL("./schema.sql",import.meta.url),"utf8"));
  const one = async (q,args) => (await db.query(q,args)).rows[0];
  const orderOf = (id) => one("select * from pilot_orders where id=$1",[id]);
  const registered = (o) => ({
    state:o.state, amount:minorToEuro(o.minor),
    ...(o.provider === "sattle" && o.state === "open" ? {
      // Only display Lightning; never expose the leased address or other private invoice fields.
      invoice:o.invoice.bolt11, expiresAt:o.invoice.expiresAt,
    } : {}),
  });
  async function attach(order, invoice) {
    validateInvoice(order,invoice);
    const saved=await one(`update pilot_orders set invoice=$2,payment_hash=$3,state='open'
     where id=$1 and provider='sattle' and state='creating' and invoice is null returning *`,
     [order.id,JSON.stringify(invoice),invoice.paymentHash]);
    if (saved) return saved;
    const current=await orderOf(order.id);
    if (current?.payment_hash !== invoice.paymentHash) throw new Error("invoice_already_bound");
    return current;
  }
  return {
    close:()=>db.close(),
    async seed({id,minor,provider="sattle"}) {
      minorToEuro(minor);
      const ref=`lcb-pilot-${id}`;
      await db.query("insert into pilot_orders(id,ref,provider,minor) values($1,$2,$3,$4)",[id,ref,provider,minor]);
    },
    async start(id) {
      const current=await one(`update pilot_orders set state='creating'
       where id=$1 and provider='sattle' and state='waiting' returning *`,[id]);
      if (!current) {
        const existing=await orderOf(id);
        if (!existing || existing.provider!=="sattle") return {state:"unavailable"};
        return registered(existing);
      }
      let invoice;
      try {
        invoice=await gateway.create({ref:current.ref,fiat:{amount:minorToEuro(current.minor),currency:"EUR"},durationSeconds:900});
      } catch {
        // A timeout can mean the invoice already exists. Never do a second create here.
        return registered(current);
      }
      return registered(await attach(current,invoice));
    },
    async recover(id) {
      const current=await orderOf(id);
      if (!current || current.provider!=="sattle") return {state:"unavailable"};
      if (current.state!=="creating" || current.invoice) return registered(current);
      const found=await gateway.find(current.ref);
      if (found.length!==1) return registered(current);
      return registered(await attach(current,found[0]));
    },
    async poll(id) {
      const current=await orderOf(id);
      if (!current || current.provider!=="sattle") return {state:"unavailable"};
      if (current.state!=="open") return registered(current);
      validateInvoice(current,current.invoice);
      let result;
      try {
        // Checks only the invoice attached by the server, not one supplied by the browser.
        // Query Lightning alone: the pilot does not offer deposits or accept partial funds.
        result=await gateway.status({...current.invoice,onchainAddress:null});
      } catch {
        return registered(await orderOf(id));
      }
      if (result.state==="paid" && result.method==="lightning" &&
          hashHex.test(result.preimage ?? "") &&
          createHash("sha256").update(Buffer.from(result.preimage,"hex")).digest("hex") === current.payment_hash) {
        await db.query("select confirm_pilot_order($1,$2,$3)",[id,current.payment_hash,result.preimage]);
      } else if (result.state==="expired" && result.received==="0" &&
          Date.now() >= (current.invoice.expiresAt+120)*1000) {
        await db.query("update pilot_orders set state='expired' where id=$1 and state='open' and payment_hash=$2",[id,current.payment_hash]);
      } else if (result.state==="paid" || result.state==="unconfirmed" || (result.received && result.received!=="0")) {
        // Do not advance to paid or release the purchase on ambiguous evidence.
        return {...registered(await orderOf(id)),needsReview:true};
      }
      return registered(await orderOf(id));
    },
    async counts(id) {
      return one(`select (select count(*)::int from pilot_receipts where order_id=$1) as receipts,
       (select count(*)::int from pilot_effects where order_id=$1) as effects`,[id]);
    },
  };
}
