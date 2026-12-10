-- Phase 5: Live Gemini AI Intelligence & Image Analysis
-- Separate table for AI-generated analyses; original lost_reports and found_reports remain untouched.

CREATE TABLE IF NOT EXISTS public.report_ai_analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL,
  report_type text NOT NULL CHECK (report_type IN ('lost', 'found')),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  model_identifier text NOT NULL,
  structured_analysis jsonb,
  analysis_status text NOT NULL DEFAULT 'pending'
    CHECK (analysis_status IN ('pending', 'processing', 'completed', 'failed')),
  confidence double precision CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
  attempt_count integer NOT NULL DEFAULT 0,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (report_type, report_id)
);

CREATE INDEX IF NOT EXISTS idx_report_ai_analyses_user
  ON public.report_ai_analyses (user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_report_ai_analyses_status
  ON public.report_ai_analyses (analysis_status, updated_at DESC);

ALTER TABLE public.report_ai_analyses ENABLE ROW LEVEL SECURITY;

-- Maintain updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_ai_analysis_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_report_ai_analyses_updated_at ON public.report_ai_analyses;
CREATE TRIGGER on_report_ai_analyses_updated_at
  BEFORE UPDATE ON public.report_ai_analyses
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_ai_analysis_updated_at();

-- Verify caller owns the target lost_report or found_report; prevent cross-user attachment
CREATE OR REPLACE FUNCTION public.verify_ai_analysis_report_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  owns_report boolean := false;
BEGIN
  IF auth.role() IN ('anon', 'authenticated') THEN
    NEW.user_id := auth.uid();

    IF NEW.report_type = 'lost' THEN
      SELECT EXISTS (
        SELECT 1 FROM public.lost_reports l
        WHERE l.id = NEW.report_id AND l.user_id = auth.uid()
      ) INTO owns_report;
    ELSIF NEW.report_type = 'found' THEN
      SELECT EXISTS (
        SELECT 1 FROM public.found_reports f
        WHERE f.id = NEW.report_id AND f.user_id = auth.uid()
      ) INTO owns_report;
    END IF;

    IF NOT owns_report THEN
      RAISE EXCEPTION 'Forbidden: you do not own this report.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_report_ai_analyses_verify_owner ON public.report_ai_analyses;
CREATE TRIGGER on_report_ai_analyses_verify_owner
  BEFORE INSERT OR UPDATE ON public.report_ai_analyses
  FOR EACH ROW
  EXECUTE FUNCTION public.verify_ai_analysis_report_owner();

-- Owner-only RLS policies
DROP POLICY IF EXISTS "Users can view own report AI analyses" ON public.report_ai_analyses;
CREATE POLICY "Users can view own report AI analyses"
  ON public.report_ai_analyses
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own report AI analyses" ON public.report_ai_analyses;
CREATE POLICY "Users can create own report AI analyses"
  ON public.report_ai_analyses
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own report AI analyses" ON public.report_ai_analyses;
CREATE POLICY "Users can update own report AI analyses"
  ON public.report_ai_analyses
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
