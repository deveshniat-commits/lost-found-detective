-- Phase 4: Live Browse, Search, Discover, Sightings & Authenticated Bookmarks
-- Safe and idempotent: builds on Phase 3 lost_reports and found_reports without recreating them.

-- 1. Additional search & filter indexes on existing tables (if tables exist)
DO $$
BEGIN
  IF to_regclass('public.lost_reports') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_lost_reports_created_desc ON public.lost_reports (created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_lost_reports_category_status ON public.lost_reports (category, status);
  END IF;

  IF to_regclass('public.found_reports') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_found_reports_created_desc ON public.found_reports (created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_found_reports_category_status ON public.found_reports (category, status);
  END IF;
END $$;

-- 2. Report Sightings table (authenticated community sightings without exposing private clues or contact info)
CREATE TABLE IF NOT EXISTS public.report_sightings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_type text NOT NULL CHECK (report_type IN ('lost', 'found')),
  report_id uuid NOT NULL,
  reporter_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  sighting_location text NOT NULL CHECK (char_length(trim(sighting_location)) >= 3),
  approx_latitude double precision CHECK (approx_latitude IS NULL OR approx_latitude BETWEEN -90 AND 90),
  approx_longitude double precision CHECK (approx_longitude IS NULL OR approx_longitude BETWEEN -180 AND 180),
  sighting_date date NOT NULL,
  approximate_time text NOT NULL CHECK (char_length(trim(approximate_time)) >= 1),
  details text NOT NULL CHECK (char_length(trim(details)) >= 10),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_report_sightings_target ON public.report_sightings (report_type, report_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_report_sightings_reporter ON public.report_sightings (reporter_id, created_at DESC);

ALTER TABLE public.report_sightings ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.prepare_sighting_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() IN ('anon', 'authenticated') THEN
    NEW.reporter_id := auth.uid();
  END IF;
  IF NEW.approx_latitude IS NOT NULL THEN
    NEW.approx_latitude := round(NEW.approx_latitude::numeric, 2)::double precision;
  END IF;
  IF NEW.approx_longitude IS NOT NULL THEN
    NEW.approx_longitude := round(NEW.approx_longitude::numeric, 2)::double precision;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_report_sightings_before_insert ON public.report_sightings;
CREATE TRIGGER on_report_sightings_before_insert
  BEFORE INSERT ON public.report_sightings
  FOR EACH ROW
  EXECUTE FUNCTION public.prepare_sighting_insert();

DROP POLICY IF EXISTS "Authenticated users can submit sightings" ON public.report_sightings;
CREATE POLICY "Authenticated users can submit sightings"
  ON public.report_sightings
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Reporters can view own sightings" ON public.report_sightings;
CREATE POLICY "Reporters can view own sightings"
  ON public.report_sightings
  FOR SELECT
  TO authenticated
  USING (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Report owners can view sightings on their reports" ON public.report_sightings;
CREATE POLICY "Report owners can view sightings on their reports"
  ON public.report_sightings
  FOR SELECT
  TO authenticated
  USING (
    (report_type = 'lost' AND EXISTS (
      SELECT 1 FROM public.lost_reports l WHERE l.id = report_id AND l.user_id = auth.uid()
    ))
    OR
    (report_type = 'found' AND EXISTS (
      SELECT 1 FROM public.found_reports f WHERE f.id = report_id AND f.user_id = auth.uid()
    ))
  );

-- 3. Saved / Bookmarked Reports table (real authenticated storage)
CREATE TABLE IF NOT EXISTS public.saved_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  report_type text NOT NULL CHECK (report_type IN ('lost', 'found')),
  report_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, report_type, report_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_reports_user ON public.saved_reports (user_id, created_at DESC);

ALTER TABLE public.saved_reports ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.prepare_saved_report_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() IN ('anon', 'authenticated') THEN
    NEW.user_id := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_saved_reports_before_insert ON public.saved_reports;
CREATE TRIGGER on_saved_reports_before_insert
  BEFORE INSERT ON public.saved_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.prepare_saved_report_insert();

DROP POLICY IF EXISTS "Users can view own saved reports" ON public.saved_reports;
CREATE POLICY "Users can view own saved reports"
  ON public.saved_reports
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can bookmark reports" ON public.saved_reports;
CREATE POLICY "Users can bookmark reports"
  ON public.saved_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can remove own bookmarks" ON public.saved_reports;
CREATE POLICY "Users can remove own bookmarks"
  ON public.saved_reports
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 4. Server-side search, filter, sort, distance, and pagination RPC (public-safe projection only)
CREATE OR REPLACE FUNCTION public.search_public_reports(
  p_report_type text DEFAULT 'all',
  p_search text DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_location text DEFAULT NULL,
  p_status text DEFAULT 'all',
  p_date_from date DEFAULT NULL,
  p_date_to date DEFAULT NULL,
  p_sort text DEFAULT 'newest',
  p_ref_lat double precision DEFAULT NULL,
  p_ref_lng double precision DEFAULT NULL,
  p_max_distance_km double precision DEFAULT NULL,
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 9
)
RETURNS TABLE (
  id uuid,
  report_type text,
  case_id text,
  item_name text,
  category text,
  description text,
  main_image_path text,
  brand text,
  colour text,
  location_summary text,
  approx_latitude double precision,
  approx_longitude double precision,
  event_date date,
  approximate_time text,
  status text,
  created_at timestamptz,
  distance_km double precision,
  total_count bigint
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH combined AS (
    SELECT
      l.id,
      'lost'::text AS report_type,
      l.case_id,
      l.item_name,
      l.category,
      l.description,
      l.main_image_path,
      l.brand,
      l.colour,
      l.last_seen_location AS location_summary,
      round(l.latitude::numeric, 2)::double precision AS approx_latitude,
      round(l.longitude::numeric, 2)::double precision AS approx_longitude,
      l.date_lost AS event_date,
      l.approximate_time,
      l.status,
      l.created_at,
      CASE
        WHEN p_ref_lat IS NOT NULL AND p_ref_lng IS NOT NULL THEN
          round(
            (
              6371 * acos(
                LEAST(1.0, GREATEST(-1.0,
                  cos(radians(p_ref_lat)) * cos(radians(l.latitude)) *
                  cos(radians(l.longitude) - radians(p_ref_lng)) +
                  sin(radians(p_ref_lat)) * sin(radians(l.latitude))
                ))
              )
            )::numeric,
            1
          )::double precision
        ELSE NULL
      END AS distance_km
    FROM public.lost_reports l
    WHERE l.status IN ('open', 'under_review', 'matched_pending_verification')

    UNION ALL

    SELECT
      f.id,
      'found'::text AS report_type,
      f.case_id,
      f.item_name,
      f.category,
      f.description,
      f.main_image_path,
      f.brand,
      f.colour,
      f.found_location AS location_summary,
      round(f.latitude::numeric, 2)::double precision AS approx_latitude,
      round(f.longitude::numeric, 2)::double precision AS approx_longitude,
      f.date_found AS event_date,
      f.approximate_time,
      f.status,
      f.created_at,
      CASE
        WHEN p_ref_lat IS NOT NULL AND p_ref_lng IS NOT NULL THEN
          round(
            (
              6371 * acos(
                LEAST(1.0, GREATEST(-1.0,
                  cos(radians(p_ref_lat)) * cos(radians(f.latitude)) *
                  cos(radians(f.longitude) - radians(p_ref_lng)) +
                  sin(radians(p_ref_lat)) * sin(radians(f.latitude))
                ))
              )
            )::numeric,
            1
          )::double precision
        ELSE NULL
      END AS distance_km
    FROM public.found_reports f
    WHERE f.status IN ('open', 'under_review', 'matched_pending_verification')
  ),
  filtered AS (
    SELECT *
    FROM combined c
    WHERE
      (p_report_type IS NULL OR p_report_type = 'all' OR c.report_type = p_report_type)
      AND (p_category IS NULL OR p_category = 'all' OR c.category = p_category)
      AND (p_status IS NULL OR p_status = 'all' OR c.status = p_status)
      AND (
        p_location IS NULL OR trim(p_location) = ''
        OR c.location_summary ILIKE '%' || trim(p_location) || '%'
      )
      AND (p_date_from IS NULL OR c.event_date >= p_date_from)
      AND (p_date_to IS NULL OR c.event_date <= p_date_to)
      AND (
        p_search IS NULL OR trim(p_search) = ''
        OR c.item_name ILIKE '%' || trim(p_search) || '%'
        OR c.description ILIKE '%' || trim(p_search) || '%'
        OR COALESCE(c.brand, '') ILIKE '%' || trim(p_search) || '%'
        OR c.category ILIKE '%' || trim(p_search) || '%'
        OR c.case_id ILIKE '%' || trim(p_search) || '%'
      )
      AND (
        p_max_distance_km IS NULL
        OR p_ref_lat IS NULL
        OR p_ref_lng IS NULL
        OR c.distance_km <= p_max_distance_km
      )
  )
  SELECT
    f.id,
    f.report_type,
    f.case_id,
    f.item_name,
    f.category,
    f.description,
    f.main_image_path,
    f.brand,
    f.colour,
    f.location_summary,
    f.approx_latitude,
    f.approx_longitude,
    f.event_date,
    f.approximate_time,
    f.status,
    f.created_at,
    f.distance_km,
    COUNT(*) OVER() AS total_count
  FROM filtered f
  ORDER BY
    CASE WHEN p_sort = 'oldest' THEN f.created_at END ASC NULLS LAST,
    CASE WHEN p_sort = 'distance' AND p_ref_lat IS NOT NULL AND p_ref_lng IS NOT NULL THEN f.distance_km END ASC NULLS LAST,
    CASE WHEN p_sort IS NULL OR p_sort = 'newest' OR p_sort = 'distance' THEN f.created_at END DESC NULLS LAST
  LIMIT GREATEST(1, LEAST(COALESCE(p_page_size, 9), 50))
  OFFSET (GREATEST(1, COALESCE(p_page, 1)) - 1) * GREATEST(1, LEAST(COALESCE(p_page_size, 9), 50));
$$;

GRANT EXECUTE ON FUNCTION public.search_public_reports(
  text, text, text, text, text, date, date, text, double precision, double precision, double precision, integer, integer
) TO anon, authenticated;

-- 5. Single public report detail RPC (never exposes user_id, email, phone, private clues, or additional private photos)
CREATE OR REPLACE FUNCTION public.get_public_report_detail(
  p_report_type text,
  p_report_id uuid
)
RETURNS TABLE (
  id uuid,
  report_type text,
  case_id text,
  item_name text,
  category text,
  description text,
  main_image_path text,
  brand text,
  colour text,
  location_summary text,
  approx_latitude double precision,
  approx_longitude double precision,
  event_date date,
  approximate_time text,
  status text,
  created_at timestamptz,
  is_owner boolean
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    l.id,
    'lost'::text AS report_type,
    l.case_id,
    l.item_name,
    l.category,
    l.description,
    l.main_image_path,
    l.brand,
    l.colour,
    l.last_seen_location AS location_summary,
    round(l.latitude::numeric, 2)::double precision AS approx_latitude,
    round(l.longitude::numeric, 2)::double precision AS approx_longitude,
    l.date_lost AS event_date,
    l.approximate_time,
    l.status,
    l.created_at,
    (auth.uid() IS NOT NULL AND l.user_id = auth.uid()) AS is_owner
  FROM public.lost_reports l
  WHERE p_report_type = 'lost'
    AND l.id = p_report_id
    AND (
      l.status IN ('open', 'under_review', 'matched_pending_verification')
      OR (auth.uid() IS NOT NULL AND l.user_id = auth.uid())
    )

  UNION ALL

  SELECT
    f.id,
    'found'::text AS report_type,
    f.case_id,
    f.item_name,
    f.category,
    f.description,
    f.main_image_path,
    f.brand,
    f.colour,
    f.found_location AS location_summary,
    round(f.latitude::numeric, 2)::double precision AS approx_latitude,
    round(f.longitude::numeric, 2)::double precision AS approx_longitude,
    f.date_found AS event_date,
    f.approximate_time,
    f.status,
    f.created_at,
    (auth.uid() IS NOT NULL AND f.user_id = auth.uid()) AS is_owner
  FROM public.found_reports f
  WHERE p_report_type = 'found'
    AND f.id = p_report_id
    AND (
      f.status IN ('open', 'under_review', 'matched_pending_verification')
      OR (auth.uid() IS NOT NULL AND f.user_id = auth.uid())
    );
$$;

GRANT EXECUTE ON FUNCTION public.get_public_report_detail(text, uuid) TO anon, authenticated;

-- 6. Storage policy update: allow signed URLs ONLY for main_image_path of active public reports (never additional_image_paths or closed reports)
DROP POLICY IF EXISTS "Public can read active report main images" ON storage.objects;
CREATE POLICY "Public can read active report main images"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id = 'report-images'
    AND (
      EXISTS (
        SELECT 1
        FROM public.lost_reports l
        WHERE l.main_image_path = name
          AND l.status IN ('open', 'under_review', 'matched_pending_verification')
      )
      OR EXISTS (
        SELECT 1
        FROM public.found_reports f
        WHERE f.main_image_path = name
          AND f.status IN ('open', 'under_review', 'matched_pending_verification')
      )
    )
  );
