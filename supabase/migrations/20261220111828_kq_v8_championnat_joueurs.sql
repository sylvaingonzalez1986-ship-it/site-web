-- Championnat V8. Les joueurs passent par la route authentifiée du jeu.
-- Les anciens résultats, les missions et les lots restent indépendants.
create table public.kq_v8_days (
  day date primary key,
  seed bigint not null check (seed between 0 and 4294967295)
);

create table public.kq_v8_attempts (
  owner_id uuid not null,
  day date not null references public.kq_v8_days(day),
  revision integer not null check (revision between 0 and 7),
  buddie smallint not null check (buddie between 1 and 52),
  state jsonb not null,
  entry jsonb,
  created_at timestamptz not null default clock_timestamp(),
  submitted_at timestamptz,
  primary key (owner_id, day),
  check (jsonb_typeof(state) = 'object'
    and state ?& array['at','cup','seed','over','buddies','log']
    and state->'cup' = 'true'::jsonb
    and (state->'buddies'->>0)::int is not distinct from buddie
    and (state->>'at')::int between 0 and 6
    and jsonb_array_length(state->'log') = (state->>'at')::int),
  check ((entry is not null) = (submitted_at is not null)
    and (entry is not null) = (state->'over' = 'true'::jsonb)
    and (entry is not null) = ((state->>'at')::int = 6)),
  check (entry is null or (jsonb_typeof(entry) = 'object'
    and entry ?& array['id','name','edition','buddie','skill','deck','plays']
    and not (entry ?| array['seed','owner','owner_id','state','email'])
    and entry->'edition' = '8'::jsonb
    and (entry->>'buddie')::int is not distinct from buddie
    and jsonb_array_length(entry->'plays') = 6))
);

create index kq_v8_submitted on public.kq_v8_attempts (day, submitted_at, owner_id)
  where submitted_at is not null;

alter table public.kq_v8_days enable row level security;
alter table public.kq_v8_attempts enable row level security;
revoke all on public.kq_v8_days, public.kq_v8_attempts from public, anon, authenticated, service_role;
grant select, insert on public.kq_v8_days to service_role;
grant select, insert (owner_id, day, revision, buddie, state), update (revision, state, entry)
  on public.kq_v8_attempts to service_role;

-- Contrôle à l'écriture même si la requête HTTP a commencé avant 21 h.
-- Le déclencheur s'exécute après l'obtention du verrou sur la ligne.
create function public.kq_v8_guard() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  stamp timestamptz := clock_timestamp();
begin
  if new.day <> ((stamp at time zone 'Europe/Paris' - interval '21 hours')::date + 1) then
    raise exception 'kq_v8_day_closed' using errcode = 'P8001';
  end if;
  if tg_op = 'INSERT' then
    if new.revision <> 0 or new.entry is not null or (new.state->>'at')::int <> 0 then
      raise exception 'kq_v8_invalid_start' using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.kq_v8_days d
      where d.day = new.day and d.seed = (new.state->>'seed')::bigint
    ) then
      raise exception 'kq_v8_invalid_seed' using errcode = '23514';
    end if;
  else
    if old.submitted_at is not null or new.revision <> old.revision + 1
      or new.state->'seed' is distinct from old.state->'seed' then
      raise exception 'kq_v8_revision_conflict' using errcode = 'P8002';
    end if;
    if new.entry is not null then
      new.submitted_at := stamp;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.kq_v8_guard() from public, anon, authenticated;
grant execute on function public.kq_v8_guard() to service_role;
create trigger kq_v8_validate_write before insert or update on public.kq_v8_attempts
  for each row execute function public.kq_v8_guard();
