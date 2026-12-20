-- Kanab Quest • Bottes du Chanvrier V10.1
-- Les anciens reçus restent inchangés. Chaque lot a ses propres pioches de cinq.
set local lock_timeout = '4s';

create table public.kq_bottes_v101_packs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  source_id uuid references public.kq_support_booster_entitlements(id) on delete cascade,
  part smallint not null check (part in (1,2)),
  kind text not null check(kind in ('replay','welcome','weekly','pack')),
  week_start date,
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  cards integer[],
  fresh boolean[],
  gift integer not null default -1 check (gift between -1 and 3),
  unique (source_id, part),
  unique (owner_id, week_start, part),
  check ((kind='weekly')=(week_start is not null) and (kind='weekly')=(source_id is null)),
  check (kind <> 'replay' or part=1),
  check ((opened_at is null and cards is null and fresh is null) or
    (opened_at is not null and cards is not null and fresh is not null and cardinality(cards)=5 and cardinality(fresh)=5))
);
create index kq_bottes_v101_pending on public.kq_bottes_v101_packs(owner_id,created_at,part) where opened_at is null;
create index kq_bottes_v101_latest on public.kq_bottes_v101_packs(owner_id,opened_at desc) where opened_at is not null;
create table public.kq_bottes_v101_albums (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  album integer[] not null default '{}',
  foil integer[] not null default '{}',
  copies integer not null default 0 check(copies>=0),
  protect boolean not null default false,
  check (foil <@ album and cardinality(album)<=24)
);
alter table public.kq_bottes_v101_packs enable row level security;
alter table public.kq_bottes_v101_albums enable row level security;
revoke all on table public.kq_bottes_v101_packs from public, anon, authenticated, service_role;
revoke all on table public.kq_bottes_v101_albums from public, anon, authenticated, service_role;

-- Les promesses de dix cartes continuent de donner dix exemplaires pour la culture.
-- Un lot de trois passe à cinq. Un nouvel accueil donne un seul pack.
create function public.kq_v101_new_pack() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status='available' then
    insert into public.kq_bottes_v101_packs(owner_id,source_id,part,kind,created_at)
    select new.user_id,new.id,i,case when new.source='welcome_pack' then 'welcome' else 'pack' end,new.created_at
    from generate_series(1,case when new.source='welcome_pack' then 1 else (new.card_count+4)/5 end) i
    on conflict (source_id,part) do nothing;
  end if;
  return new;
end $$;
revoke all on function public.kq_v101_new_pack() from public, anon, authenticated, service_role;

-- Seule la validation d'une journée compte, même sans autre joueur.
create function public.kq_v101_day_reward() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  monday date := date_trunc('week',new.day::timestamp)::date;
  completed integer;
begin
  select count(distinct day) into completed from public.kq_v8_attempts
   where owner_id=new.owner_id and day>=monday and day<monday+7 and submitted_at is not null;
  insert into public.kq_bottes_v101_packs(owner_id,week_start,part,kind)
    select new.owner_id,monday,i,'weekly' from generate_series(1,least(2,completed/2)) i
    on conflict (owner_id,week_start,part) do nothing;
  return new;
end $$;
revoke all on function public.kq_v101_day_reward() from public, anon, authenticated, service_role;

-- Une seule transaction pour préparer la pioche, enregistrer les 5 cartes et
-- créditer les doubles. Le client ne décide jamais de la rareté ou du joueur.
create function public.rpc_kq_bottes_v101(
  p_user_id uuid, p_action text default 'read', p_pack_id uuid default null,
  p_card integer default null, p_lot uuid default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  bag public.kq_bottes_v101_albums%rowtype;
  rec public.kq_bottes_v101_packs%rowtype;
  pending public.kq_bottes_v101_packs%rowtype;
  src public.kq_support_booster_entitlements%rowtype;
  common_ids constant integer[] := array[3,5,13,17,19,24,29,36,37,38];
  silver_ids constant integer[] := array[14,15,18,20,26,35];
  gold_ids constant integer[] := array[16,30,32];
  epic_ids constant integer[] := array[39,40,41,42];
  legend_ids constant integer[] := array[34];
  pool integer[]; missing integer[]; card_ids integer[] := '{}'; flags boolean[] := '{}';
  worst integer:=6; idx integer:=1; grade integer; roll integer; n integer;
  monday date := date_trunc('week', (now() at time zone 'Europe/Paris')+interval '3 hours')::date;
  available integer; comp integer; weekly integer; played integer; first_open boolean:=false;
begin
  if p_user_id is null or p_action is null or p_action not in ('read','open','gild') then
    raise exception 'kq_v101_invalid';
  end if;
  if p_action <> 'read' then
    insert into public.kq_bottes_v101_albums(owner_id) values(p_user_id) on conflict do nothing;
    select * into strict bag from public.kq_bottes_v101_albums where owner_id=p_user_id for update;
  else
    select * into bag from public.kq_bottes_v101_albums where owner_id=p_user_id;
  end if;
  if p_action='gild' then
    if p_card is null or not p_card=any(bag.album) then raise exception 'kq_v101_unowned'; end if;
    if not p_card=any(bag.foil) then
      if bag.copies<3 then raise exception 'kq_v101_need_copies'; end if;
      update public.kq_bottes_v101_albums set copies=copies-3,foil=array_append(foil,p_card)
        where owner_id=p_user_id returning * into bag;
    end if;
  end if;
  if p_action='open' then
    select * into rec from public.kq_bottes_v101_packs
      where id=p_pack_id and owner_id=p_user_id for update;
    if not found then raise exception 'kq_v101_unknown_pack'; end if;
    if rec.opened_at is null then
      first_open:=true;
      if rec.kind in ('pack','welcome') then
        select * into src from public.kq_support_booster_entitlements
          where id=rec.source_id and user_id=p_user_id and status='available' for update;
        if not found then raise exception 'kq_v101_source_unavailable'; end if;
      end if;
      for i in 1..5 loop
        roll:=public.lottery_secure_random_int(1,1000);
        if i=5 then
          grade:=case when roll<=650 then 2 when roll<=890 then 3 when roll<=990 then 4 else 5 end;
        else
          grade:=case when roll<=650 then 1 when roll<=900 then 2 when roll<=970 then 3 when roll<=998 then 4 else 5 end;
          if grade<worst then worst:=grade;idx:=i;end if;
        end if;
        pool:=case grade when 1 then common_ids when 2 then silver_ids when 3 then gold_ids when 4 then epic_ids else legend_ids end;
        card_ids:=array_append(card_ids,pool[public.lottery_secure_random_int(1,cardinality(pool))]);
      end loop;
      if bag.protect and cardinality(bag.album)<24 and card_ids <@ bag.album then
        for rarity in 1..5 loop
          pool:=case rarity when 1 then common_ids when 2 then silver_ids when 3 then gold_ids when 4 then epic_ids else legend_ids end;
          missing:=array(select x from unnest(pool) x where not x=any(bag.album));
          exit when cardinality(missing)>0;
        end loop;
        card_ids[idx]:=missing[public.lottery_secure_random_int(1,cardinality(missing))];
        rec.gift:=idx-1;
      end if;
      for i in 1..5 loop
        n:=card_ids[i];
        if n=any(bag.album) then
          bag.copies:=bag.copies+1;
          flags:=array_append(flags,false);
        else
          bag.album:=array_append(bag.album,n);
          flags:=array_append(flags,true);
        end if;
        -- Les pioches de remplacement et de championnat sont réservées à l'album.
        if rec.kind in ('pack','welcome') then
          insert into public.lottery_card_instances(user_id,ticket_id,kq_support_entitlement_id,pack_slot,card_definition_id)
          select p_user_id,src.ticket_id,src.id,(rec.part-1)*5+i+(case when src.ticket_id is null then 0 else 3 end),d.id
            from public.lottery_card_definitions d
            join public.lottery_card_collections c on c.id=d.collection_id
            where c.code='BOTTE_DU_CHANVRIER_2026' and c.is_active and d.is_active and d.code='BOTTE-'||lpad(n::text,3,'0');
          if not found then raise exception 'kq_v101_catalog';end if;
        end if;
      end loop;
      update public.kq_bottes_v101_albums set album=bag.album,copies=bag.copies,
        protect=cardinality(bag.album)<24 and not (true=any(flags))
        where owner_id=p_user_id returning * into bag;
      update public.kq_bottes_v101_packs set cards=card_ids,fresh=flags,gift=rec.gift,opened_at=clock_timestamp()
        where id=rec.id returning * into rec;
      if rec.kind in ('pack','welcome') and not exists
        (select 1 from public.kq_bottes_v101_packs where source_id=rec.source_id and opened_at is null) then
        update public.kq_support_booster_entitlements set status='opened',opened_at=rec.opened_at
          where id=rec.source_id and user_id=p_user_id;
      end if;
    end if;
  else
    select * into rec from public.kq_bottes_v101_packs where owner_id=p_user_id and opened_at is not null
      order by opened_at desc,id limit 1;
  end if;
  select count(*) filter(where opened_at is null),
         count(*) filter(where opened_at is null and kind='replay'),
         count(*) filter(where week_start=monday)
    into available,comp,weekly from public.kq_bottes_v101_packs where owner_id=p_user_id;
  select count(distinct day) into played from public.kq_v8_attempts
    where owner_id=p_user_id and submitted_at is not null and day>=monday and day<monday+7;
  select * into pending from public.kq_bottes_v101_packs where owner_id=p_user_id and opened_at is null
    order by case when source_id=p_lot and kind<>'replay' then 0 when kind='replay' then 1 else 2 end,
      created_at,source_id,part,id limit 1;
  return jsonb_build_object(
    'album',coalesce(bag.album,'{}'::integer[]),'foil',coalesce(bag.foil,'{}'::integer[]),
    'copies',coalesce(bag.copies,0),'protect',coalesce(bag.protect,false),
    'pack',coalesce(rec.cards,'{}'::integer[]),'isNew',coalesce(rec.fresh,'{}'::boolean[]),'gift',coalesce(rec.gift,-1),
    'available',available,'compensation',comp,'nextId',pending.id,'nextKind',pending.kind,'weekPacks',weekly,'days',played,
    'welcomeAvailable',not exists(select 1 from public.kq_support_booster_entitlements where user_id=p_user_id and source='welcome_pack'),
    'firstOpen',first_open);
end $$;
revoke all on function public.rpc_kq_bottes_v101(uuid,text,uuid,integer,uuid) from public, anon, authenticated, service_role;
grant execute on function public.rpc_kq_bottes_v101(uuid,text,uuid,integer,uuid) to service_role;


-- Effectuer la bascule des droits d'un seul bloc, y compris les ouvertures
-- intervenues pendant le déploiement. Aucun nouvel achat ou débit de points.
lock table public.kq_support_booster_entitlements in share row exclusive mode;
lock table public.kq_v8_attempts in share row exclusive mode;

create trigger kq_v101_on_entitlement after insert on public.kq_support_booster_entitlements
  for each row execute function public.kq_v101_new_pack();
create trigger kq_v101_on_day after update on public.kq_v8_attempts
  for each row when (old.submitted_at is null and new.submitted_at is not null)
  execute function public.kq_v101_day_reward();

-- Une repioche par reçu historique ouvert. Les autres droits sont fractionnés
-- une seule fois. La même opération rejouée ne crée aucune seconde pioche.
insert into public.kq_bottes_v101_packs(owner_id,source_id,part,kind,created_at)
select e.user_id,e.id,i,case when e.status='opened' then 'replay'
  when e.source='welcome_pack' then 'welcome' else 'pack' end, e.created_at
from public.kq_support_booster_entitlements e
cross join lateral generate_series(1,case when e.status='opened' then 1 else (e.card_count+4)/5 end) i
where not exists(select 1 from public.kq_bottes_v101_packs p where p.source_id=e.id)
on conflict(source_id,part) do nothing;

with week as (
  select date_trunc('week',(now() at time zone 'Europe/Paris')+interval '3 hours')::date as first_day
), played as (
  select a.owner_id,w.first_day,count(distinct a.day)::int as n from public.kq_v8_attempts a cross join week w
  where a.day>=w.first_day and a.day<w.first_day+7 and a.submitted_at is not null group by a.owner_id,w.first_day
)
insert into public.kq_bottes_v101_packs(owner_id,week_start,part,kind)
select p.owner_id,p.first_day,i,'weekly' from played p cross join lateral generate_series(1,least(2,p.n/2)) i
on conflict(owner_id,week_start,part) do nothing;

-- Anciens clients et bonus de série : le même identifiant de lot récupère
-- toujours la même première pioche. Les autres sont dans la Maison des cartes.
create or replace function public.rpc_kq_open_support_booster(p_entitlement_id uuid,p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  receipt public.kq_bottes_v101_packs%rowtype;
  payload jsonb;
begin
  select * into receipt from public.kq_bottes_v101_packs
   where owner_id=p_user_id and source_id=p_entitlement_id and part=1 and kind in ('pack','welcome');
  if not found then raise exception 'Support booster unavailable'; end if;
  perform public.rpc_kq_bottes_v101(p_user_id,'open',receipt.id);
  select * into strict receipt from public.kq_bottes_v101_packs where id=receipt.id;
  select jsonb_agg(jsonb_build_object('code',d.code,'name',d.name,'rarity',d.rarity,
    'packSlot',x.ord,'imageUrl',d.image_url) order by x.ord)
    into payload from unnest(receipt.cards) with ordinality as x(n,ord)
    join public.lottery_card_definitions d on d.code='BOTTE-'||lpad(x.n::text,3,'0')
    join public.lottery_card_collections c on c.id=d.collection_id and c.code='BOTTE_DU_CHANVRIER_2026';
  return jsonb_build_object('entitlementId',p_entitlement_id,'cardCount',5,'cards',payload,'openedAt',receipt.opened_at);
end $$;
revoke all on function public.rpc_kq_open_support_booster(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.rpc_kq_open_support_booster(uuid,uuid) to service_role;

