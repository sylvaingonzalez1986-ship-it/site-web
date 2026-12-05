import { createHash } from "node:crypto";

export function syntheticSattle({clock=Date.now}={}) {
  const invoices=new Map(), statuses=new Map(), counts={create:0,status:0};
  let loseAnswer=false, loseStatus=false, alter=null;
  return {
    counts,
    simulateLostCreateResponse(){loseAnswer=true;},
    simulateLostStatusResponse(){loseStatus=true;},
    changeNextInvoice(fn){alter=fn;},
    async create(args) {
      counts.create++;
      const pre= createHash("sha256").update("SIMULATION:"+args.ref).digest("hex");
      const hash= createHash("sha256").update(Buffer.from(pre,"hex")).digest("hex");
      const createdAt=Math.floor(clock()/1000);
      let invoice={
        ref:args.ref,bolt11:"lnbc1simulation",
        verifyUrl:"https://simulation.invalid/verify",
        paymentHash:hash,onchainAddress:"bc1simulatedontdisplay",
        sats:"2500",createdAt,expiresAt:createdAt+args.durationSeconds,
        fiat:{currency:"EUR",minor:String(BigInt(args.fiat.amount.replace(".",""))),amount:args.fiat.amount,digits:2},
      };
      if (alter) {invoice=alter(invoice); alter=null;}
      invoices.set(args.ref,{invoice,pre});
      if (loseAnswer) {loseAnswer=false; throw new Error("simulate_timeout_after_create");}
      return invoice;
    },
    async find(ref){return invoices.has(ref)?[invoices.get(ref).invoice]:[];},
    async status(invoice){
      counts.status++;
      if (loseStatus) {loseStatus=false; throw new Error("simulate_status_timeout");}
      if (invoice.onchainAddress !== null || !invoices.has(invoice.ref)) throw new Error("unexpected_invoice_for_check");
      return statuses.get(invoice.ref) ?? {state:"open",received:"0"};
    },
    set(id,state){statuses.set("lcb-pilot-"+id,state);},
    pay(id){const ref="lcb-pilot-"+id; statuses.set(ref,{state:"paid",method:"lightning",preimage:invoices.get(ref).pre});},
  };
}
