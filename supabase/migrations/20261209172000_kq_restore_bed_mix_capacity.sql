BEGIN;
-- The fauna readout had replaced the snapshot without the mix guidance.
-- Restore the authoritative rule object while retaining the same function and grants.
CREATE OR REPLACE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('mlPerM2',250000,'springtailPriceCents',450,'wormPriceCents',750,
  'mixCapacity',public.kq_bed_mix_capacity_rules(),
  'compostFree',coalesce((SELECT public.kq_supply_count(f.units) FROM public.kq_supply_free(p_user) f WHERE f.code='CARE-TERRALBA-LC1'),0),
  'requiredZoneIds',coalesce((SELECT jsonb_agg(r.zone_id ORDER BY r.zone_id)
   FROM public.kq_living_bed_requirements r WHERE r.user_id=p_user),'[]'::jsonb),
  'beds',coalesce((SELECT jsonb_object_agg(b.zone_id,jsonb_build_object(
   'area',b.area,'volumeMl',b.area*250000,'revision',b.revision,'cycles',b.cycles,
   'mix',b.mix,'covered',b.covered,'springtails',b.springtails,'careDue',b.care_due,'worms',b.worms,'residueUnits',b.residue_units,
   'wormHabitatReady',public.kq_living_bed_worm_habitat(b.covered,b.mix),
   'feedSource',CASE WHEN b.feed_ready_at>statement_timestamp() THEN CASE b.feed_credit WHEN 1 THEN 'residues' ELSE 'compost' END END,
   'feedCredit',CASE WHEN b.feed_ready_at>statement_timestamp() THEN b.feed_credit END,
   'feedReadyAt',CASE WHEN b.feed_ready_at>statement_timestamp() THEN b.feed_ready_at END,
   'reserve',least(4,b.reserve+CASE WHEN b.feed_ready_at<=statement_timestamp() THEN b.feed_credit ELSE 0 END)))
   FROM public.kq_living_beds b WHERE b.user_id=p_user),'{}'::jsonb));
$$;
COMMIT;
