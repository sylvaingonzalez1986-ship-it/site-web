-- Express competition is deliberately isolated from cultivation and inventory.
create table if not exists public.kq_competition_attempts (
  id uuid primary key,
  owner_id uuid not null,
  mode text not null check (mode in ('practice','ranked')),
  day date not null,
  version int not null default 1 check (version = 1),
  revision int not null default 0 check (revision >= 0),
  buddie_code text not null,
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  result jsonb check (result is null or (jsonb_typeof(result) = 'object'
    and result ?& array['score','stats'] and jsonb_typeof(result->'score') = 'number'
    and jsonb_typeof(result->'stats') = 'object')),
  submitted_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  check (submitted_at is null or (mode = 'ranked' and result is not null))
);
create unique index if not exists kq_competition_ranked_day on public.kq_competition_attempts(owner_id, day, version)
  where mode = 'ranked';
create index if not exists kq_competition_owner_history on public.kq_competition_attempts(owner_id, mode, created_at desc);
create index if not exists kq_competition_submitted on public.kq_competition_attempts(day, version, id)
  where submitted_at is not null;

create table if not exists public.kq_competition_receipts (
  owner_id uuid not null,
  request_key uuid not null,
  signature text not null,
  attempt_id uuid not null references public.kq_competition_attempts(id),
  primary key (owner_id, request_key)
);
create table if not exists public.kq_competition_duels (
  day date not null,
  version int not null check (version = 1),
  a uuid not null references public.kq_competition_attempts(id),
  b uuid not null references public.kq_competition_attempts(id),
  winner uuid not null,
  rounds jsonb not null,
  check (a < b and winner in (a,b)),
  primary key (day, version, a, b)
);
create index if not exists kq_competition_duel_a on public.kq_competition_duels(a);
create index if not exists kq_competition_duel_b on public.kq_competition_duels(b);

alter table public.kq_competition_attempts enable row level security;
alter table public.kq_competition_receipts enable row level security;
alter table public.kq_competition_duels enable row level security;
revoke all on table public.kq_competition_attempts, public.kq_competition_receipts, public.kq_competition_duels from public, anon, authenticated, service_role;
grant select on table public.kq_competition_attempts, public.kq_competition_receipts, public.kq_competition_duels to service_role;

create or replace function public.rpc_kq_competition_start(
  p_id uuid,p_owner uuid,p_mode text,p_key uuid,p_signature text,p_buddie text,p_state jsonb
) returns text language plpgsql security definer set search_path = '' as $$
declare stamp timestamptz; cycle date; seen text;
begin
  if p_id is null or p_owner is null or p_key is null or nullif(p_signature,'') is null then return 'invalid'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('kq-competition:' || p_owner::text,0));
  select signature into seen from public.kq_competition_receipts where owner_id=p_owner and request_key=p_key;
  if found then return case when seen=p_signature then 'ok' else 'conflict' end; end if;
  stamp := clock_timestamp();
  cycle := ((stamp at time zone 'Europe/Paris' - interval '21 hours')::date + 1);
  if p_state->>'challengeDayKey' is distinct from cycle::text then return 'expired'; end if;
  if p_mode is null or p_mode not in ('ranked','practice') or nullif(p_buddie,'') is null
     or jsonb_typeof(p_state) is distinct from 'object' or p_state->>'phase' is distinct from 'prepare'
     or p_state->>'varietyCode' is distinct from p_buddie then return 'invalid'; end if;
  if exists (select 1 from public.kq_competition_attempts where owner_id=p_owner and mode=p_mode and
    (p_mode='ranked' and day=cycle or p_mode='practice' and result is null)) then return 'already_started'; end if;
  if p_mode='ranked' and exists (
    select 1 from (select buddie_code from public.kq_competition_attempts
       where owner_id=p_owner and mode='ranked' order by created_at desc,id desc limit 2) as recent
    where recent.buddie_code=p_buddie
  ) then return 'rotation'; end if;
  insert into public.kq_competition_attempts(id,owner_id,mode,day,buddie_code,state,created_at)
  values(p_id,p_owner,p_mode,cycle,p_buddie,p_state,stamp);
  insert into public.kq_competition_receipts values(p_owner,p_key,p_signature,p_id);
  return 'ok';
end $$;

create or replace function public.rpc_kq_competition_move(
  p_owner uuid,p_id uuid,p_key uuid,p_signature text,p_revision int,p_state jsonb,p_result jsonb,p_submit bool
) returns text language plpgsql security definer set search_path = '' as $$
declare run public.kq_competition_attempts; seen text; stamp timestamptz;
begin
  if p_id is null or p_owner is null or p_key is null or nullif(p_signature,'') is null then return 'invalid'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('kq-competition:' || p_owner::text,0));
  select signature into seen from public.kq_competition_receipts where owner_id=p_owner and request_key=p_key;
  if found then return case when seen=p_signature then 'ok' else 'conflict' end; end if;
  select * into run from public.kq_competition_attempts where id=p_id and owner_id=p_owner for update;
  if not found then return 'not_found'; end if;
  stamp := clock_timestamp();
  if run.mode='ranked' and stamp >= ((run.day + time '21:00') at time zone 'Europe/Paris') then return 'expired'; end if;
  if p_revision is distinct from run.revision or run.submitted_at is not null then return 'conflict'; end if;
  if p_submit then
    if run.mode <> 'ranked' or run.result is null then return 'invalid'; end if;
    update public.kq_competition_attempts set submitted_at=stamp,revision=revision+1 where id=p_id;
  else
    if run.result is not null or jsonb_typeof(p_state) is distinct from 'object'
      or p_state->>'varietyCode' is distinct from run.buddie_code
      or (p_result is not null) is distinct from coalesce(p_state->>'phase'='complete',false) then return 'invalid'; end if;
    update public.kq_competition_attempts set state=p_state,result=p_result,revision=revision+1 where id=p_id;
  end if;
  insert into public.kq_competition_receipts values(p_owner,p_key,p_signature,p_id);
  return 'ok';
end $$;

create or replace function public.rpc_kq_competition_pending(p_limit int)
returns jsonb language sql security definer set search_path = '' as $$
  select coalesce(jsonb_agg(pair),'[]'::jsonb) from (
    select jsonb_build_object('season','competition-v1:'||a.day::text,'tieVersion',2,
      'a',jsonb_build_object('id',a.id,'variety',a.state->>'varietyName','stats',a.result->'stats','rulesVersion',2),
      'b',jsonb_build_object('id',b.id,'variety',b.state->>'varietyName','stats',b.result->'stats','rulesVersion',2)) as pair
    from public.kq_competition_attempts a join public.kq_competition_attempts b
      on b.day=a.day and b.version=a.version and a.id<b.id and a.owner_id<>b.owner_id
    where a.submitted_at is not null and b.submitted_at is not null
      and clock_timestamp() >= ((a.day + time '21:00') at time zone 'Europe/Paris')
      and not exists (select 1 from public.kq_competition_duels d where (d.day,d.version,d.a,d.b)=(a.day,a.version,a.id,b.id))
    order by a.day,a.id,b.id
    limit least(300,greatest(0,coalesce(p_limit,0)))
  ) as pending
$$;

create or replace function public.rpc_kq_competition_write(p_results jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if jsonb_typeof(p_results) is distinct from 'array' or jsonb_array_length(p_results)>300 then return 0; end if;
  insert into public.kq_competition_duels(day,version,a,b,winner,rounds)
    select a.day,a.version,a.id,b.id, (r->>'winner')::uuid,r->'rounds'
    from jsonb_array_elements(p_results) as items(r)
    join public.kq_competition_attempts a on a.id::text=r->>'a'
    join public.kq_competition_attempts b on b.id::text=r->>'b'
    where a.day=b.day and a.version=b.version and a.owner_id<>b.owner_id and a.id<b.id
      and a.submitted_at is not null and b.submitted_at is not null
      and (r->>'winner') in (a.id::text,b.id::text) and r->>'tieVersion'='2'
      and r->>'season'=('competition-v1:'||a.day::text)
      and clock_timestamp() >= ((a.day + time '21:00') at time zone 'Europe/Paris')
      and case when jsonb_typeof(r->'rounds')='array' then jsonb_array_length(r->'rounds')=3 else false end
    on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.rpc_kq_competition_start(uuid,uuid,text,uuid,text,text,jsonb),
  public.rpc_kq_competition_move(uuid,uuid,uuid,text,int,jsonb,jsonb,bool),
  public.rpc_kq_competition_pending(int),public.rpc_kq_competition_write(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.rpc_kq_competition_start(uuid,uuid,text,uuid,text,text,jsonb),
  public.rpc_kq_competition_move(uuid,uuid,uuid,text,int,jsonb,jsonb,bool),
  public.rpc_kq_competition_pending(int),public.rpc_kq_competition_write(jsonb) to service_role;

create or replace function public.rpc_kq_competition_ranking(p_owner uuid,p_from date)
returns jsonb language sql security definer set search_path = '' as $$
  with player_duels as (
    select a.owner_id,a.id=d.winner as won
      from public.kq_competition_duels d join public.kq_competition_attempts a on a.id=d.a
      where d.day>=p_from
    union all
    select b.owner_id,b.id=d.winner as won
      from public.kq_competition_duels d join public.kq_competition_attempts b on b.id=d.b
      where d.day>=p_from
  ), totals as (
    select owner_id, count(*) filter(where won) as wins,count(*) as duels
      from player_duels group by owner_id
  ), ranked as (
    select *,dense_rank() over(order by wins desc,wins::numeric/duels desc) as rank,
      row_number() over(order by wins desc,wins::numeric/duels desc,owner_id) as position
    from totals
  )
  select coalesce(jsonb_agg(jsonb_build_object('owner_id',owner_id,'wins',wins,'duels',duels,'rank',rank)
     order by position),'[]'::jsonb) from ranked where position<=30 or owner_id=p_owner
$$;
revoke all on function public.rpc_kq_competition_ranking(uuid,date) from public, anon, authenticated, service_role;
grant execute on function public.rpc_kq_competition_ranking(uuid,date) to service_role;
