BEGIN;
SET LOCAL lock_timeout='5s';

-- The civil cooldown, rewards, transactions and old calendar origin remain
-- unchanged. Only the simulated day/night gate uses the existing shared clock.
CREATE OR REPLACE FUNCTION public.kq_korrigan_clock(p_origin timestamptz, p_at timestamptz, p_clock jsonb)
RETURNS TABLE(is_night boolean,next_open_at timestamptz)
LANGUAGE plpgsql STABLE SET search_path = '' AS $$
DECLARE
  day_ms integer := (p_clock->>'dayMs')::integer;
  dawn_minute integer := (p_clock->>'dawn')::integer;
  night_minute integer := (p_clock->>'night')::integer;
  cutover timestamptz;
  elapsed_ms numeric;
  day_base_ms numeric;
  minute_of_day numeric;
BEGIN
  IF day_ms IS NULL OR day_ms<=0 OR dawn_minute IS NULL OR night_minute IS NULL
    OR dawn_minute<0 OR night_minute<=dawn_minute OR night_minute>=1440
  THEN RAISE EXCEPTION 'korrigan_invalid'; END IF;
  IF p_origin IS NULL OR p_at IS NULL THEN
    RETURN QUERY SELECT false, NULL::timestamptz;
    RETURN;
  END IF;
  -- Policy comes from the authoritative server; never trust a client cutoff.
  cutover := public.rpc_kq_game_clock_cutover();
  elapsed_ms := public.kq_game_elapsed_seconds(p_origin,p_at,cutover)*1000;
  day_base_ms := floor(elapsed_ms/day_ms)*day_ms;
  minute_of_day := floor((elapsed_ms-day_base_ms)*1440/day_ms);
  RETURN QUERY SELECT minute_of_day<dawn_minute OR minute_of_day>=night_minute,
    public.kq_game_elapsed_deadline(p_origin,
      (day_base_ms + CASE WHEN minute_of_day>=night_minute THEN day_ms ELSE 0 END
      + day_ms::numeric*night_minute/1440)/1000,cutover);
END $$;
REVOKE ALL ON FUNCTION public.kq_korrigan_clock(timestamptz,timestamptz,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;

COMMIT;
