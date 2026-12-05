-- Isolated pilot schema. Never install on the live store database.
create table pilot_orders (
  id uuid primary key,
  ref text unique not null,
  provider text not null check(provider in ('sattle','viva','swiss_bitcoin_pay')),
  minor integer not null check(minor>0),
  state text not null default 'waiting' check(state in ('waiting','creating','open','paid','expired','review')),
  payment_hash text unique check(payment_hash ~ '^[0-9a-f]{64}$'),
  invoice jsonb,
  check((payment_hash is null)=(invoice is null))
);
create table pilot_receipts (
  order_id uuid primary key references pilot_orders(id),
  payment_hash text unique not null,
  minor integer not null,
  sats text not null check(sats ~ '^[1-9][0-9]{0,15}$'),
  preimage text not null check(preimage ~ '^[0-9a-f]{64}$'),
  confirmed_at timestamptz not null default clock_timestamp()
);
create table pilot_effects (
  order_id uuid primary key references pilot_receipts(order_id),
  kind text not null default 'synthetic-order-confirmed'
);
create function confirm_pilot_order(p_id uuid,p_hash text,p_preimage text)
returns boolean language plpgsql set search_path=public,pg_catalog as $$
declare purchase pilot_orders%rowtype;
begin
  select * into purchase from pilot_orders where id=p_id for update;
  if not found or purchase.provider<>'sattle' or purchase.payment_hash is distinct from p_hash
     or p_hash is distinct from encode(sha256(decode(p_preimage,'hex')),'hex') then
    raise exception 'proof_or_purchase_mismatch';
  end if;
  if purchase.state='paid' then return false; end if;
  if purchase.state<>'open' then raise exception 'purchase_not_open'; end if;
  insert into pilot_receipts(order_id,payment_hash,minor,sats,preimage)
    values(p_id,p_hash,purchase.minor,purchase.invoice->>'sats',p_preimage);
  insert into pilot_effects(order_id) values(p_id);
  update pilot_orders set state='paid' where id=p_id;
  return true;
end $$;
