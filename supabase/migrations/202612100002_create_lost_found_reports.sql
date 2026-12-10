-- Phase 3: Live Lost & Found Reporting System
-- Safe and idempotent: uses IF NOT EXISTS / DROP POLICY IF EXISTS and never overwrites existing data.

-- 1. Concurrency-safe database sequences for unique Case IDs
CREATE SEQUENCE IF NOT EXISTS public.lost_case_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public.found_case_seq START WITH 1 INCREMENT BY 1;

-- 2. Lost Reports table
CREATE TABLE IF NOT EXISTS public.lost_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id text NOT NULL UNIQUE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  item_name text NOT NULL CHECK (char_length(trim(item_name)) >= 3),
  category text NOT NULL CHECK (char_length(trim(category)) >= 2),
  description text NOT NULL CHECK (char_length(trim(description)) >= 15),
  main_image_path text NOT NULL CHECK (char_length(trim(main_image_path)) >= 1),
  additional_image_paths text[] NOT NULL DEFAULT '{}',
  brand text,
  colour text NOT NULL CHECK (char_length(trim(colour)) >= 2),
  distinguishing_features text NOT NULL CHECK (char_length(trim(distinguishing_features)) >= 3),
  last_seen_location text NOT NULL CHECK (char_length(trim(last_seen_location)) >= 3),
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  date_lost date NOT NULL,
  approximate_time text NOT NULL CHECK (char_length(trim(approximate_time)) >= 1),
  additional_notes text,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'under_review', 'matched_pending_verification', 'recovered', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Found Reports table
CREATE TABLE IF NOT EXISTS public.found_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id text NOT NULL UNIQUE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  item_name text NOT NULL CHECK (char_length(trim(item_name)) >= 3),
  category text NOT NULL CHECK (char_length(trim(category)) >= 2),
  description text NOT NULL CHECK (char_length(trim(description)) >= 15),
  main_image_path text NOT NULL CHECK (char_length(trim(main_image_path)) >= 1),
  additional_image_paths text[] NOT NULL DEFAULT '{}',
  brand text,
  colour text NOT NULL CHECK (char_length(trim(colour)) >= 2),
  visible_characteristics text NOT NULL CHECK (char_length(trim(visible_characteristics)) >= 3),
  found_location text NOT NULL CHECK (char_length(trim(found_location)) >= 3),
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  date_found date NOT NULL,
  approximate_time text NOT NULL CHECK (char_length(trim(approximate_time)) >= 1),
  additional_observations text,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'under_review', 'matched_pending_verification', 'recovered', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_lost_reports_user_created ON public.lost_reports (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lost_reports_status_category ON public.lost_reports (status, category);
CREATE INDEX IF NOT EXISTS idx_lost_reports_date_lost ON public.lost_reports (date_lost DESC);

CREATE INDEX IF NOT EXISTS idx_found_reports_user_created ON public.found_reports (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_found_reports_status_category ON public.found_reports (status, category);
CREATE INDEX IF NOT EXISTS idx_found_reports_date_found ON public.found_reports (date_found DESC);

-- 5. Enable Row Level Security (never disable RLS)
ALTER TABLE public.lost_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.found_reports ENABLE ROW LEVEL SECURITY;

-- 6. Triggers: updated_at, sequence-based case_id, user_id enforcement, and recovery-workflow guard
CREATE OR REPLACE FUNCTION public.handle_report_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prepare_lost_report_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() IN ('anon', 'authenticated') THEN
    NEW.user_id := auth.uid();
    NEW.status := 'open';
  END IF;
  NEW.case_id := 'LF-L-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('public.lost_case_seq')::text, 5, '0');
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prepare_found_report_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() IN ('anon', 'authenticated') THEN
    NEW.user_id := auth.uid();
    NEW.status := 'open';
  END IF;
  NEW.case_id := 'LF-F-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('public.found_case_seq')::text, 5, '0');
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_report_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() IN ('anon', 'authenticated') THEN
    -- Prevent ownership transfer or Case ID mutation
    NEW.user_id := OLD.user_id;
    NEW.case_id := OLD.case_id;

    -- Prevent marking an item recovered outside the verified recovery workflow
    IF NEW.status = 'recovered' AND OLD.status <> 'matched_pending_verification' THEN
      RAISE EXCEPTION 'Forbidden: items cannot be marked recovered without completing the match verification workflow.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_lost_reports_before_insert ON public.lost_reports;
CREATE TRIGGER on_lost_reports_before_insert
  BEFORE INSERT ON public.lost_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.prepare_lost_report_insert();

DROP TRIGGER IF EXISTS on_lost_reports_before_update ON public.lost_reports;
CREATE TRIGGER on_lost_reports_before_update
  BEFORE UPDATE ON public.lost_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_report_update();

DROP TRIGGER IF EXISTS on_lost_reports_updated_at ON public.lost_reports;
CREATE TRIGGER on_lost_reports_updated_at
  BEFORE UPDATE ON public.lost_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_report_updated_at();

DROP TRIGGER IF EXISTS on_found_reports_before_insert ON public.found_reports;
CREATE TRIGGER on_found_reports_before_insert
  BEFORE INSERT ON public.found_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.prepare_found_report_insert();

DROP TRIGGER IF EXISTS on_found_reports_before_update ON public.found_reports;
CREATE TRIGGER on_found_reports_before_update
  BEFORE UPDATE ON public.found_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_report_update();

DROP TRIGGER IF EXISTS on_found_reports_updated_at ON public.found_reports;
CREATE TRIGGER on_found_reports_updated_at
  BEFORE UPDATE ON public.found_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_report_updated_at();

-- 7. Owner-only RLS policies for lost_reports and found_reports
DROP POLICY IF EXISTS "Users can view own lost reports" ON public.lost_reports;
CREATE POLICY "Users can view own lost reports"
  ON public.lost_reports
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own lost reports" ON public.lost_reports;
CREATE POLICY "Users can create own lost reports"
  ON public.lost_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own lost reports" ON public.lost_reports;
CREATE POLICY "Users can update own lost reports"
  ON public.lost_reports
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own lost reports" ON public.lost_reports;
CREATE POLICY "Users can delete own lost reports"
  ON public.lost_reports
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own found reports" ON public.found_reports;
CREATE POLICY "Users can view own found reports"
  ON public.found_reports
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own found reports" ON public.found_reports;
CREATE POLICY "Users can create own found reports"
  ON public.found_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own found reports" ON public.found_reports;
CREATE POLICY "Users can update own found reports"
  ON public.found_reports
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own found reports" ON public.found_reports;
CREATE POLICY "Users can delete own found reports"
  ON public.found_reports
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 8. Privacy-safe public browse function (returns generalized coordinates & strips user_id, emails, private clues)
CREATE OR REPLACE FUNCTION public.get_public_report_listings()
RETURNS TABLE (
  id uuid,
  report_type text,
  case_id text,
  item_name text,
  category text,
  description text,
  brand text,
  colour text,
  location_summary text,
  approx_latitude double precision,
  approx_longitude double precision,
  event_date date,
  approximate_time text,
  status text,
  created_at timestamptz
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
    l.brand,
    l.colour,
    l.last_seen_location AS location_summary,
    round(l.latitude::numeric, 2)::double precision AS approx_latitude,
    round(l.longitude::numeric, 2)::double precision AS approx_longitude,
    l.date_lost AS event_date,
    l.approximate_time,
    l.status,
    l.created_at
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
    f.brand,
    f.colour,
    f.found_location AS location_summary,
    round(f.latitude::numeric, 2)::double precision AS approx_latitude,
    round(f.longitude::numeric, 2)::double precision AS approx_longitude,
    f.date_found AS event_date,
    f.approximate_time,
    f.status,
    f.created_at
  FROM public.found_reports f
  WHERE f.status IN ('open', 'under_review', 'matched_pending_verification')
  ORDER BY created_at DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_report_listings() TO anon, authenticated;

-- 9. Private Storage bucket for report photographs (10 MB limit, JPEG/PNG/WEBP only, owner-scoped)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'report-images',
  'report-images',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Owners can read own report images" ON storage.objects;
CREATE POLICY "Owners can read own report images"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'report-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Owners can upload own report images" ON storage.objects;
CREATE POLICY "Owners can upload own report images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'report-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Owners can update own report images" ON storage.objects;
CREATE POLICY "Owners can update own report images"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'report-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'report-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Owners can delete own report images" ON storage.objects;
CREATE POLICY "Owners can delete own report images"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'report-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
