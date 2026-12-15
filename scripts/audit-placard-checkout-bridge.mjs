import { randomUUID } from 'node:crypto';

// Serve the browser transport from the same isolated database and lot as the SQL journey.
export async function checkoutBridge({db, scalar, sql, storage, commerce, previewRaw, engine, quoteKqCommerce, user, flower, run}) {
  await db.exec('BEGIN');
  try {
    // The historical capacity fixture uses minimalist accounting stubs.
    // Install the exact sale-command rewrite, transaction-local and only for this check.
    const migration = '20260921000100_kq_business_calendar.sql';
    const source = await sql(migration);
    const start = source.indexOf(" SELECT pg_get_functiondef('public.rpc_kq_commerce_command(uuid,text,jsonb,uuid)'::regprocedure) INTO definition;");
    const end = source.indexOf('END $$;', start);
    if (start < 0 || end < 0) throw new Error('Commerce migration slice no longer found');
    await db.exec('ALTER TABLE kq_commerce_accounts ADD COLUMN shop_created_at timestamptz, ADD COLUMN shop_suspended boolean NOT NULL DEFAULT true, ADD COLUMN shop_paid_until timestamptz');
    await db.exec('DO $$ DECLARE definition TEXT; fragment TEXT; replacement TEXT; BEGIN '+source.slice(start,end)+'END $$;');
    const readState=()=>scalar('SELECT rpc_kq_commerce_state($1)',[user]);
    const inspect=async()=>({
      state:await storage(user),
      receipts:(await db.query('SELECT flower_id,harvest_grams::integer AS grams,cash_after_cents,vat_cents FROM kq_market_sale_receipts WHERE flower_id=$1',[flower])).rows,
    });
    let wire=Promise.resolve(), expired=false;
    const calls=[];
    function handle(method,body) {
      const queued=wire.then(async()=>{
        const action=method==='GET'?'state':body.action;
        if(!expired && action==='sell'){
          expired=true;
          await db.query("UPDATE kq_commerce_quotes SET expires_at=now()-interval '1 second' WHERE user_id=$1 AND id=$2",[user,body.quoteId]);
        }
        let status=200,payload;
        await db.exec('SAVEPOINT checkout_request');
        try {
          if(action==='state'){
            const current=await readState();
            const stocks=current.stocks.map(({storageState,...s})=>({...s,storage:engine.projectKqStorageLot(storageState,Date.now(),s.juryScore)}));
            payload={...current,stocks,rawLots:stocks.length?[]:[await previewRaw(user,flower)]};
          }else if(action==='prepare' && body.flowerId===flower && body.route==='raw'){
            await previewRaw(user,flower);
            payload=await commerce(user,'prepare',{flowerId:flower,route:body.route,expectedCostCents:body.expectedCostCents},body.requestKey);
          }else if(action==='quote' && body.channel==='wholesale' && body.units===400){
            const current=await readState();
            const stock=current.stocks.find(s=>s.id===body.stockId && s.flowerId===flower);
            if(!stock) throw new Error('Stock de recette introuvable');
            stock.storage=engine.projectKqStorageLot(stock.storageState,Date.now(),stock.juryScore);
            const offer=quoteKqCommerce(current,stock,'wholesale','advised',body.units,Date.now()), quoteId=randomUUID();
            Object.assign(offer,await scalar('SELECT kq_business_sale_preview($1,$2)',[user,offer.payoutCents]));
            const expiresAt=stock.storage.nextChangeAt;
            await db.query('INSERT INTO kq_commerce_quotes(id,user_id,stock_id,account_revision,campaign_id,campaign_revision,stock_units,reputation,offer,expires_at,storage_revision) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11)',[quoteId,user,stock.id,current.revision,current.campaign?.id,current.campaign?.revision,stock.remainingUnits,current.reputation,JSON.stringify(offer),expiresAt,stock.storageRevision]);
            payload={quoteId,offer,expiresAt,vatCents:offer.vatCents,labPaidCents:offer.labPaidCents,electricityPaidCents:offer.electricityPaidCents,netPayoutCents:offer.netPayoutCents};
          }else if(action==='sell'){
            payload=await commerce(user,'sell',{quoteId:body.quoteId,expectedPayoutCents:body.expectedPayoutCents},body.requestKey);
          }else throw new Error('Action inattendue de la recette : '+JSON.stringify({method,body}));
        }catch(error){
          await db.exec('ROLLBACK TO SAVEPOINT checkout_request');
          if(action!=='sell'||!error.message.includes('commerce_offer_changed')) throw error;
          status=409;
          payload={error:'Le devis a expiré. Recalcule l’offre.',code:'commerce_offer_changed'};
        }finally{await db.exec('RELEASE SAVEPOINT checkout_request');}
        if(action!=='state')calls.push({action,body,status,payload});
        return {status,payload};
      });
      wire=queued.catch(()=>{});
      return queued;
    }
    await run({flower,handle,inspect,calls,migration});
    await wire;
  }finally{await db.exec('ROLLBACK');}
}
