-- One read-only snapshot for standings and progress. Keep existing verdicts,
-- legacy rankings and historical reward projections untouched.
create or replace function public.rpc_kq_competition_complete_ranking(p_owner uuid,p_from date)
returns jsonb language sql stable security definer set search_path = '' as $$
  with entrants as (
    select day, version, count(*) as entrants
    from public.kq_competition_attempts
    where day >= p_from and day < p_from + 7 and version = 1 and mode = 'ranked' and submitted_at is not null
      and statement_timestamp() >= ((day + time '21:00') at time zone 'Europe/Paris')
    group by day, version
  ), verdict_counts as (
    select day, version, count(*) as verdicts
    from public.kq_competition_duels
    where day >= p_from and day < p_from + 7 and version = 1
    group by day, version
  ), cycles as (
    select e.day, e.version, e.entrants, coalesce(v.verdicts,0) = e.entrants * (e.entrants - 1) / 2 as complete
    from entrants e left join verdict_counts v using(day,version)
  ), entries as (
    -- The open day is included only for the owner's registration receipt.
    -- No opponent counts or partial scores are exposed before settlement.
    select a.day,
      case when c.day is null then 'registered'
           when c.entrants = 1 then 'alone'
           when c.complete then 'complete'
           else 'calculating' end as status,
      case when c.complete then c.entrants - 1 else 0 end as duels
    from public.kq_competition_attempts a left join cycles c using(day,version)
    where a.owner_id = p_owner and a.mode = 'ranked' and a.submitted_at is not null
      and a.version = 1 and a.day between p_from and p_from + 7
  ), complete_duels as (
    select d.* from public.kq_competition_duels d join cycles c using(day,version)
    where c.complete
  ), player_duels as (
    select a.owner_id,a.id=d.winner as won
      from complete_duels d join public.kq_competition_attempts a on a.id=d.a
    union all
    select b.owner_id,b.id=d.winner as won
      from complete_duels d join public.kq_competition_attempts b on b.id=d.b
  ), totals as (
    select owner_id,count(*) filter(where won) as wins,count(*) as duels
      from player_duels group by owner_id
  ), ranked as (
    select *,dense_rank() over(order by wins desc,wins::numeric/duels desc) as rank,
      row_number() over(order by wins desc,wins::numeric/duels desc,owner_id) as position
    from totals
  )
  select jsonb_build_object(
    'entries',coalesce((select jsonb_agg(to_jsonb(e) order by e.day desc) from entries e),'[]'::jsonb),
    'calculating',exists(select 1 from cycles where not complete),
    'ranking',coalesce((select jsonb_agg(jsonb_build_object('owner_id',owner_id,'wins',wins,'duels',duels,'rank',rank)
      order by position) from ranked where position<=30 or owner_id=p_owner),'[]'::jsonb)
  )
$$;
revoke all on function public.rpc_kq_competition_complete_ranking(uuid,date) from public, anon, authenticated, service_role;
grant execute on function public.rpc_kq_competition_complete_ranking(uuid,date) to service_role;
