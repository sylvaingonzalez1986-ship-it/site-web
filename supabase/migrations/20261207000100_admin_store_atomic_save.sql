BEGIN;
SET LOCAL lock_timeout = '5s';

-- The catalogue save is all-or-nothing. The CMS row serializes admin saves;
-- product locks use the same order as checkout inventory adjustments.
CREATE OR REPLACE FUNCTION public.rpc_admin_save_store(
  p_expected_store timestamptz, p_expected_products jsonb, p_payload jsonb
) RETURNS uuid[]
LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, public
SET lock_timeout = '5s'
AS $$
DECLARE
  v_store_stamp timestamptz;
  v_product record;
  v_product_count integer := 0;
  v_removed_products text[];
  v_removed_entries text[];
  v_removed_reviews uuid[];
  v_affected_customers uuid[];
BEGIN
  IF p_expected_store IS NULL OR jsonb_typeof(p_expected_products) IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_payload->'producers') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_payload->'products') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_payload->'packs') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_payload->'blog') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_payload->'content') IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_payload->'sections') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'admin_store_invalid_snapshot';
  END IF;

  SELECT updated_at INTO v_store_stamp FROM public.site_content WHERE id = 1 FOR UPDATE;
  IF NOT FOUND OR v_store_stamp IS DISTINCT FROM p_expected_store THEN
    RAISE EXCEPTION 'admin_store_revision_conflict';
  END IF;

  FOR v_product IN
    SELECT id, updated_at FROM public.products
    WHERE id NOT LIKE 'printful-p-%' AND lower(btrim(source)) <> 'printful'
    ORDER BY id FOR UPDATE
  LOOP
    v_product_count := v_product_count + 1;
    IF v_product.updated_at IS DISTINCT FROM (p_expected_products->>v_product.id)::timestamptz THEN
      RAISE EXCEPTION 'admin_store_inventory_conflict';
    END IF;
  END LOOP;
  IF v_product_count <> (SELECT count(*) FROM jsonb_object_keys(p_expected_products)) THEN
    RAISE EXCEPTION 'admin_store_inventory_conflict';
  END IF;

  INSERT INTO public.producers AS current_row (id, name, description, image, location, department, region, website, instagram, facebook, tiktok, culture_type, climate, soil, altitude, certifications, speciality, philosophy, experience, founded, position)
    SELECT n.id, n.name, n.description, n.image, n.location, n.department, n.region, n.website, n.instagram, n.facebook, n.tiktok, n.culture_type, n.climate, n.soil, n.altitude, n.certifications, n.speciality, n.philosophy, n.experience, n.founded, n.position
    FROM jsonb_populate_recordset(NULL::public.producers, p_payload->'producers') AS n
    ORDER BY n.id
  ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        description = EXCLUDED.description,
        image = EXCLUDED.image,
        location = EXCLUDED.location,
        department = EXCLUDED.department,
        region = EXCLUDED.region,
        website = EXCLUDED.website,
        instagram = EXCLUDED.instagram,
        facebook = EXCLUDED.facebook,
        tiktok = EXCLUDED.tiktok,
        culture_type = EXCLUDED.culture_type,
        climate = EXCLUDED.climate,
        soil = EXCLUDED.soil,
        altitude = EXCLUDED.altitude,
        certifications = EXCLUDED.certifications,
        speciality = EXCLUDED.speciality,
        philosophy = EXCLUDED.philosophy,
        experience = EXCLUDED.experience,
        founded = EXCLUDED.founded,
        position = EXCLUDED.position;

  DELETE FROM public.producers p WHERE NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_payload->'producers') AS n WHERE n->>'id' = p.id
  );

  INSERT INTO public.products AS current_row (id, name, category, culture_type, price, vat_rate, original_price, promo_percent, is_pack, weight_grams, video_url, image, images, producer_id, analysis_pdf, description, badge, featured_in_popup, bonus_points, track_stock, stock_quantity, variant_label, variant_options, position)
    SELECT n.id, n.name, n.category, n.culture_type, n.price, n.vat_rate, n.original_price, n.promo_percent, n.is_pack, n.weight_grams, n.video_url, n.image, n.images, n.producer_id, n.analysis_pdf, n.description, n.badge, n.featured_in_popup, n.bonus_points, n.track_stock, n.stock_quantity, n.variant_label, n.variant_options, n.position
    FROM jsonb_populate_recordset(NULL::public.products, p_payload->'products') AS n
    ORDER BY n.id
  ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        category = EXCLUDED.category,
        culture_type = EXCLUDED.culture_type,
        price = EXCLUDED.price,
        vat_rate = EXCLUDED.vat_rate,
        original_price = EXCLUDED.original_price,
        promo_percent = EXCLUDED.promo_percent,
        is_pack = EXCLUDED.is_pack,
        weight_grams = EXCLUDED.weight_grams,
        video_url = EXCLUDED.video_url,
        image = EXCLUDED.image,
        images = EXCLUDED.images,
        producer_id = EXCLUDED.producer_id,
        analysis_pdf = EXCLUDED.analysis_pdf,
        description = EXCLUDED.description,
        badge = EXCLUDED.badge,
        featured_in_popup = EXCLUDED.featured_in_popup,
        bonus_points = EXCLUDED.bonus_points,
        track_stock = EXCLUDED.track_stock,
        stock_quantity = EXCLUDED.stock_quantity,
        variant_label = EXCLUDED.variant_label,
        variant_options = EXCLUDED.variant_options,
        position = EXCLUDED.position
  WHERE current_row.id NOT LIKE 'printful-p-%' AND lower(btrim(current_row.source)) <> 'printful';

  -- Preserve the existing explicit product-deletion semantics, including linked
  -- review history and unclaimed badge recalculation, inside the same commit.
  SELECT coalesce(array_agg(p.id), '{}'::text[]) INTO v_removed_products
  FROM public.products p
  WHERE p.id NOT LIKE 'printful-p-%' AND lower(btrim(p.source)) <> 'printful'
    AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p_payload->'products') AS n WHERE n->>'id' = p.id);

  PERFORM e.id FROM public.contest_entries e
    WHERE e.product_id = ANY(v_removed_products) ORDER BY e.id FOR UPDATE;
  PERFORM r.id FROM public.contest_reviews r
    WHERE r.entry_id IN (SELECT e.id FROM public.contest_entries e WHERE e.product_id = ANY(v_removed_products))
    ORDER BY r.id FOR UPDATE;

  SELECT coalesce(array_agg(e.id), '{}'::text[]) INTO v_removed_entries
  FROM public.contest_entries e WHERE e.product_id = ANY(v_removed_products);
  SELECT coalesce(array_agg(r.id), '{}'::uuid[]) INTO v_removed_reviews
  FROM public.contest_reviews r WHERE r.entry_id = ANY(v_removed_entries);
  SELECT coalesce(array_agg(customer_id), '{}'::uuid[]) INTO v_affected_customers FROM (
    SELECT customer_id FROM public.contest_reviews WHERE id = ANY(v_removed_reviews)
    UNION
    SELECT voter_customer_id FROM public.contest_review_votes WHERE review_id = ANY(v_removed_reviews)
  ) AS affected;

  DELETE FROM public.kq_notebook_flower_reward_grants WHERE entry_id = ANY(v_removed_entries);
  DELETE FROM public.kq_producer_reward_entries WHERE entry_id = ANY(v_removed_entries);
  DELETE FROM public.contest_tester_points WHERE review_id = ANY(v_removed_reviews);
  DELETE FROM public.contest_profile_badges WHERE customer_id = ANY(v_affected_customers) AND reward_claimed_at IS NULL;
  DELETE FROM public.contest_entries WHERE id = ANY(v_removed_entries);
  DELETE FROM public.products WHERE id = ANY(v_removed_products);

  DELETE FROM public.pack_components WHERE pack_id <> '';
  INSERT INTO public.pack_components (pack_id, product_id, qty)
    SELECT n.pack_id, n.product_id, n.qty
    FROM jsonb_populate_recordset(NULL::public.pack_components, p_payload->'packs') AS n;

  INSERT INTO public.blog_posts AS current_row (id, slug, title, excerpt, content, cover_image, category, published, created_at, updated_at)
    SELECT n.id, n.slug, n.title, n.excerpt, n.content, n.cover_image, n.category, n.published, n.created_at, n.updated_at
    FROM jsonb_populate_recordset(NULL::public.blog_posts, p_payload->'blog') AS n
    ORDER BY n.id
  ON CONFLICT (id) DO UPDATE SET
        slug = EXCLUDED.slug,
        title = EXCLUDED.title,
        excerpt = EXCLUDED.excerpt,
        content = EXCLUDED.content,
        cover_image = EXCLUDED.cover_image,
        category = EXCLUDED.category,
        published = EXCLUDED.published,
        created_at = EXCLUDED.created_at,
        updated_at = EXCLUDED.updated_at;

  DELETE FROM public.blog_posts p WHERE NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_payload->'blog') AS n WHERE n->>'id' = p.id
  );

  UPDATE public.site_content AS target SET
    home = n.home, boutique = n.boutique, application = n.application,
    blog = n.blog, profile = n.profile, footer = n.footer,
    updated_at = greatest(clock_timestamp(), v_store_stamp + interval '1 microsecond')
  FROM jsonb_populate_record(NULL::public.site_content, p_payload->'content') AS n
  WHERE target.id = 1;

  INSERT INTO public.page_sections AS current_row (id, home, boutique, application, blog)
    SELECT n.id, n.home, n.boutique, n.application, n.blog
    FROM jsonb_populate_record(NULL::public.page_sections, p_payload->'sections') AS n
    ORDER BY n.id
  ON CONFLICT (id) DO UPDATE SET
        home = EXCLUDED.home,
        boutique = EXCLUDED.boutique,
        application = EXCLUDED.application,
        blog = EXCLUDED.blog;

  RETURN v_affected_customers;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_admin_save_store(timestamptz, jsonb, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_admin_save_store(timestamptz, jsonb, jsonb) TO service_role;
COMMIT;
