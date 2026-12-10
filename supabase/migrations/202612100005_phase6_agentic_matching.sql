-- Phase 6: Agentic AI Matching Workflow
-- Safe and idempotent: builds on Phase 3 & Phase 5 tables without altering existing user reports.

-- 1. Concurrency-safe sequence for unique Match Codes (LF-M-YYYY-00001)
CREATE SEQUENCE IF NOT EXISTS public.match_case_seq START WITH 1 INCREMENT BY 1;

-- 2. Secure Matches table
CREATE TABLE IF NOT EXISTS public.report_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_code text NOT NULL UNIQUE,
  lost_report_id uuid NOT NULL REFERENCES public.lost_reports (id) ON DELETE CASCADE,
  found_report_id uuid NOT NULL REFERENCES public.found_reports (id) ON DELETE CASCADE,
  lost_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  found_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  total_score double precision NOT NULL CHECK (total_score >= 0 AND total_score <= 1),
  confidence_tier text NOT NULL CHECK (confidence_tier IN ('high_priority', 'review', 'low_confidence')),
  score_breakdown jsonb NOT NULL,
  ai_reasoning jsonb NOT NULL,
  model_identifier text NOT NULL,
  match_status text NOT NULL DEFAULT 'candidate'
    CHECK (match_status IN ('candidate', 'under_review', 'pending_verification', 'confirmed_recovery', 'rejected', 'dismissed')),
  triggered_by_type text NOT NULL CHECK (triggered_by_type IN ('lost', 'found')),
  lost_owner_decision text NOT NULL DEFAULT 'pending'
    CHECK (lost_owner_decision IN ('pending', 'accepted', 'rejected')),
  found_owner_decision text NOT NULL DEFAULT 'pending'
    CHECK (found_owner_decision IN ('pending', 'accepted', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lost_report_id, found_report_id),
  CHECK (lost_user_id <> found_user_id)
);

CREATE INDEX IF NOT EXISTS idx_report_matches_lost_user ON public.report_matches (lost_user_id, total_score DESC);
CREATE INDEX IF NOT EXISTS idx_report_matches_found_user ON public.report_matches (found_user_id, total_score DESC);
CREATE INDEX IF NOT EXISTS idx_report_matches_status_tier ON public.report_matches (match_status, confidence_tier);

ALTER TABLE public.report_matches ENABLE ROW LEVEL SECURITY;

-- Restrict direct client writes; reads allowed strictly to the two involved report owners
REVOKE INSERT, UPDATE, DELETE ON public.report_matches FROM anon, authenticated;
GRANT SELECT ON public.report_matches TO authenticated;

DROP POLICY IF EXISTS "Participants can view their own report matches" ON public.report_matches;
CREATE POLICY "Participants can view their own report matches"
  ON public.report_matches
  FOR SELECT
  TO authenticated
  USING (auth.uid() = lost_user_id OR auth.uid() = found_user_id);

-- 3. Sequence-based match_code & updated_at triggers
CREATE OR REPLACE FUNCTION public.handle_match_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_report_matches_updated_at ON public.report_matches;
CREATE TRIGGER on_report_matches_updated_at
  BEFORE UPDATE ON public.report_matches
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_match_updated_at();

CREATE OR REPLACE FUNCTION public.prepare_match_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.match_code := 'LF-M-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('public.match_case_seq')::text, 5, '0');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_report_matches_before_insert ON public.report_matches;
CREATE TRIGGER on_report_matches_before_insert
  BEFORE INSERT ON public.report_matches
  FOR EACH ROW
  EXECUTE FUNCTION public.prepare_match_insert();

-- 4. Server-side RPC: fetch eligible opposite-type reports + Phase 5 AI analyses (no PII exposed)
CREATE OR REPLACE FUNCTION public.get_eligible_matching_candidates(
  p_source_type text,
  p_source_id uuid,
  p_limit integer DEFAULT 40
)
RETURNS TABLE (
  candidate_id uuid,
  candidate_type text,
  candidate_user_id uuid,
  case_id text,
  item_name text,
  category text,
  brand text,
  colour text,
  description text,
  traits text,
  location_label text,
  approx_latitude double precision,
  approx_longitude double precision,
  event_date date,
  approximate_time text,
  structured_analysis jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_source_owner uuid;
  v_source_status text;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required.';
  END IF;

  IF p_source_type = 'lost' THEN
    SELECT l.user_id, l.status INTO v_source_owner, v_source_status
    FROM public.lost_reports l
    WHERE l.id = p_source_id;
  ELSIF p_source_type = 'found' THEN
    SELECT f.user_id, f.status INTO v_source_owner, v_source_status
    FROM public.found_reports f
    WHERE f.id = p_source_id;
  ELSE
    RAISE EXCEPTION 'Invalid source report type.';
  END IF;

  IF v_source_owner IS NULL OR v_source_owner <> v_caller_id THEN
    RAISE EXCEPTION 'Forbidden: you do not own the source report.';
  END IF;

  IF v_source_status NOT IN ('open', 'under_review') THEN
    RETURN;
  END IF;

  IF p_source_type = 'lost' THEN
    RETURN QUERY
    SELECT
      f.id AS candidate_id,
      'found'::text AS candidate_type,
      f.user_id AS candidate_user_id,
      f.case_id,
      f.item_name,
      f.category,
      f.brand,
      f.colour,
      f.description,
      f.visible_characteristics AS traits,
      f.found_location AS location_label,
      round(f.latitude::numeric, 2)::double precision AS approx_latitude,
      round(f.longitude::numeric, 2)::double precision AS approx_longitude,
      f.date_found AS event_date,
      f.approximate_time,
      a.structured_analysis
    FROM public.found_reports f
    INNER JOIN public.report_ai_analyses a
      ON a.report_type = 'found'
      AND a.report_id = f.id
      AND a.analysis_status = 'completed'
    LEFT JOIN public.report_matches existing
      ON existing.lost_report_id = p_source_id
      AND existing.found_report_id = f.id
    WHERE f.user_id <> v_source_owner
      AND f.status IN ('open', 'under_review')
      AND (existing.id IS NULL OR existing.match_status NOT IN ('rejected', 'dismissed', 'confirmed_recovery'))
    ORDER BY f.created_at DESC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 40), 100));
  ELSE
    RETURN QUERY
    SELECT
      l.id AS candidate_id,
      'lost'::text AS candidate_type,
      l.user_id AS candidate_user_id,
      l.case_id,
      l.item_name,
      l.category,
      l.brand,
      l.colour,
      l.description,
      l.distinguishing_features AS traits,
      l.last_seen_location AS location_label,
      round(l.latitude::numeric, 2)::double precision AS approx_latitude,
      round(l.longitude::numeric, 2)::double precision AS approx_longitude,
      l.date_lost AS event_date,
      l.approximate_time,
      a.structured_analysis
    FROM public.lost_reports l
    INNER JOIN public.report_ai_analyses a
      ON a.report_type = 'lost'
      AND a.report_id = l.id
      AND a.analysis_status = 'completed'
    LEFT JOIN public.report_matches existing
      ON existing.lost_report_id = l.id
      AND existing.found_report_id = p_source_id
    WHERE l.user_id <> v_source_owner
      AND l.status IN ('open', 'under_review')
      AND (existing.id IS NULL OR existing.match_status NOT IN ('rejected', 'dismissed', 'confirmed_recovery'))
    ORDER BY l.created_at DESC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 40), 100));
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_eligible_matching_candidates(text, uuid, integer) TO authenticated;

-- 5. Idempotent RPC to save candidate matches computed by the server-side workflow
CREATE OR REPLACE FUNCTION public.save_report_match_candidates(
  p_source_type text,
  p_source_id uuid,
  p_model_identifier text,
  p_candidates jsonb
)
RETURNS SETOF public.report_matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_source_owner uuid;
  v_item jsonb;
  v_lost_id uuid;
  v_found_id uuid;
  v_lost_user uuid;
  v_found_user uuid;
  v_other_status text;
  v_score double precision;
  v_tier text;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required.';
  END IF;

  IF p_source_type = 'lost' THEN
    SELECT user_id INTO v_source_owner FROM public.lost_reports WHERE id = p_source_id;
  ELSIF p_source_type = 'found' THEN
    SELECT user_id INTO v_source_owner FROM public.found_reports WHERE id = p_source_id;
  ELSE
    RAISE EXCEPTION 'Invalid source type.';
  END IF;

  IF v_source_owner IS NULL OR v_source_owner <> v_caller_id THEN
    RAISE EXCEPTION 'Forbidden: you do not own the source report.';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_candidates, '[]'::jsonb))
  LOOP
    IF p_source_type = 'lost' THEN
      v_lost_id := p_source_id;
      v_lost_user := v_source_owner;
      v_found_id := (v_item ->> 'candidate_id')::uuid;
      SELECT user_id, status INTO v_found_user, v_other_status FROM public.found_reports WHERE id = v_found_id;
    ELSE
      v_found_id := p_source_id;
      v_found_user := v_source_owner;
      v_lost_id := (v_item ->> 'candidate_id')::uuid;
      SELECT user_id, status INTO v_lost_user, v_other_status FROM public.lost_reports WHERE id = v_lost_id;
    END IF;

    CONTINUE WHEN v_lost_user IS NULL OR v_found_user IS NULL OR v_lost_user = v_found_user;
    CONTINUE WHEN v_other_status NOT IN ('open', 'under_review');

    v_score := GREATEST(0, LEAST(1, COALESCE((v_item ->> 'total_score')::double precision, 0)));
    v_tier := v_item ->> 'confidence_tier';
    CONTINUE WHEN v_tier NOT IN ('high_priority', 'review', 'low_confidence');

    INSERT INTO public.report_matches (
      lost_report_id,
      found_report_id,
      lost_user_id,
      found_user_id,
      total_score,
      confidence_tier,
      score_breakdown,
      ai_reasoning,
      model_identifier,
      match_status,
      triggered_by_type
    )
    VALUES (
      v_lost_id,
      v_found_id,
      v_lost_user,
      v_found_user,
      v_score,
      v_tier,
      COALESCE(v_item -> 'score_breakdown', '{}'::jsonb),
      COALESCE(v_item -> 'ai_reasoning', '{}'::jsonb),
      COALESCE(NULLIF(trim(p_model_identifier), ''), 'gemini-2.5-flash'),
      'candidate',
      p_source_type
    )
    ON CONFLICT (lost_report_id, found_report_id) DO UPDATE SET
      total_score = EXCLUDED.total_score,
      confidence_tier = EXCLUDED.confidence_tier,
      score_breakdown = EXCLUDED.score_breakdown,
      ai_reasoning = EXCLUDED.ai_reasoning,
      model_identifier = EXCLUDED.model_identifier,
      triggered_by_type = EXCLUDED.triggered_by_type
    WHERE public.report_matches.match_status IN ('candidate', 'under_review');
  END LOOP;

  RETURN QUERY
  SELECT *
  FROM public.report_matches m
  WHERE (p_source_type = 'lost' AND m.lost_report_id = p_source_id)
     OR (p_source_type = 'found' AND m.found_report_id = p_source_id)
  ORDER BY m.total_score DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.save_report_match_candidates(text, uuid, text, jsonb) TO authenticated;

-- 6. Participant decision RPC (never auto-verifies ownership or marks recovered)
CREATE OR REPLACE FUNCTION public.respond_to_match(
  p_match_id uuid,
  p_decision text
)
RETURNS public.report_matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_match public.report_matches;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required.';
  END IF;

  IF p_decision NOT IN ('accepted', 'rejected') THEN
    RAISE EXCEPTION 'Invalid decision: must be accepted or rejected.';
  END IF;

  SELECT * INTO v_match FROM public.report_matches WHERE id = p_match_id FOR UPDATE;
  IF v_match.id IS NULL THEN
    RAISE EXCEPTION 'Match not found.';
  END IF;

  IF v_match.lost_user_id <> v_caller_id AND v_match.found_user_id <> v_caller_id THEN
    RAISE EXCEPTION 'Forbidden: you are not a participant in this match.';
  END IF;

  IF v_match.match_status = 'confirmed_recovery' THEN
    RAISE EXCEPTION 'Confirmed recoveries cannot be modified here.';
  END IF;

  IF v_match.lost_user_id = v_caller_id THEN
    v_match.lost_owner_decision := p_decision;
  ELSE
    v_match.found_owner_decision := p_decision;
  END IF;

  IF v_match.lost_owner_decision = 'rejected' OR v_match.found_owner_decision = 'rejected' THEN
    v_match.match_status := 'rejected';
  ELSIF v_match.lost_owner_decision = 'accepted' AND v_match.found_owner_decision = 'accepted' THEN
    -- Advances strictly to pending_verification, never auto-verifying ownership
    v_match.match_status := 'pending_verification';
  ELSE
    v_match.match_status := 'under_review';
  END IF;

  UPDATE public.report_matches
  SET
    lost_owner_decision = v_match.lost_owner_decision,
    found_owner_decision = v_match.found_owner_decision,
    match_status = v_match.match_status
  WHERE id = p_match_id
  RETURNING * INTO v_match;

  RETURN v_match;
END;
$$;

GRANT EXECUTE ON FUNCTION public.respond_to_match(uuid, text) TO authenticated;

-- 7. Privacy-safe RPC returning matches for the current user with non-PII counterpart summary
CREATE OR REPLACE FUNCTION public.get_my_report_matches()
RETURNS TABLE (
  id uuid,
  match_code text,
  lost_report_id uuid,
  found_report_id uuid,
  total_score double precision,
  confidence_tier text,
  score_breakdown jsonb,
  ai_reasoning jsonb,
  model_identifier text,
  match_status text,
  lost_owner_decision text,
  found_owner_decision text,
  viewer_role text,
  my_decision text,
  my_case_id text,
  my_item_name text,
  counterpart_case_id text,
  counterpart_item_name text,
  counterpart_category text,
  counterpart_colour text,
  counterpart_brand text,
  counterpart_location_summary text,
  counterpart_event_date date,
  counterpart_main_image_path text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    m.id,
    m.match_code,
    m.lost_report_id,
    m.found_report_id,
    m.total_score,
    m.confidence_tier,
    m.score_breakdown,
    m.ai_reasoning,
    m.model_identifier,
    m.match_status,
    m.lost_owner_decision,
    m.found_owner_decision,
    CASE WHEN m.lost_user_id = auth.uid() THEN 'lost_owner' ELSE 'found_holder' END AS viewer_role,
    CASE WHEN m.lost_user_id = auth.uid() THEN m.lost_owner_decision ELSE m.found_owner_decision END AS my_decision,
    CASE WHEN m.lost_user_id = auth.uid() THEN l.case_id ELSE f.case_id END AS my_case_id,
    CASE WHEN m.lost_user_id = auth.uid() THEN l.item_name ELSE f.item_name END AS my_item_name,
    CASE WHEN m.lost_user_id = auth.uid() THEN f.case_id ELSE l.case_id END AS counterpart_case_id,
    CASE WHEN m.lost_user_id = auth.uid() THEN f.item_name ELSE l.item_name END AS counterpart_item_name,
    CASE WHEN m.lost_user_id = auth.uid() THEN f.category ELSE l.category END AS counterpart_category,
    CASE WHEN m.lost_user_id = auth.uid() THEN f.colour ELSE l.colour END AS counterpart_colour,
    CASE WHEN m.lost_user_id = auth.uid() THEN f.brand ELSE l.brand END AS counterpart_brand,
    CASE WHEN m.lost_user_id = auth.uid() THEN f.found_location ELSE l.last_seen_location END AS counterpart_location_summary,
    CASE WHEN m.lost_user_id = auth.uid() THEN f.date_found ELSE l.date_lost END AS counterpart_event_date,
    CASE WHEN m.lost_user_id = auth.uid() THEN f.main_image_path ELSE l.main_image_path END AS counterpart_main_image_path,
    m.created_at,
    m.updated_at
  FROM public.report_matches m
  INNER JOIN public.lost_reports l ON l.id = m.lost_report_id
  INNER JOIN public.found_reports f ON f.id = m.found_report_id
  WHERE auth.uid() IS NOT NULL
    AND (m.lost_user_id = auth.uid() OR m.found_user_id = auth.uid())
  ORDER BY m.total_score DESC, m.updated_at DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_my_report_matches() TO authenticated;
