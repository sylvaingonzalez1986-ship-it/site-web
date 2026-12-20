-- L’Arène V9 réutilise les journaux V8. Seule la répartition à la clôture
-- du dimanche est nouvelle. Les listes ne contiennent que les clés publiques.
create table public.kq_v9_divisions (
  day date primary key check (extract(isodow from day) = 7 and day >= date '2026-12-27'),
  roster jsonb not null check (
    jsonb_typeof(roster) = 'object'
    and roster ?& array['open','eligible','d1','d2','promoted','relegated','tied']
    and jsonb_typeof(roster->'d1') = 'array'
    and jsonb_typeof(roster->'d2') = 'array'
    and jsonb_typeof(roster->'promoted') = 'array'
    and jsonb_typeof(roster->'relegated') = 'array'
  )
);
alter table public.kq_v9_divisions enable row level security;
revoke all on public.kq_v9_divisions from public, anon, authenticated, service_role;
grant select,insert on public.kq_v9_divisions to service_role;
