-- Security hardening: fix mutable search_path on trigger helpers and revoke unintended RPC execute grants.

ALTER FUNCTION public.handle_profile_updated_at() SET search_path = public;
ALTER FUNCTION public.handle_report_updated_at() SET search_path = public;
ALTER FUNCTION public.handle_ai_analysis_updated_at() SET search_path = public;
ALTER FUNCTION public.handle_match_updated_at() SET search_path = public;

-- Trigger functions should not be directly invokable as REST RPC endpoints
REVOKE ALL ON FUNCTION public.prevent_profile_role_escalation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prepare_lost_report_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prepare_found_report_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_report_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prepare_sighting_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prepare_saved_report_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.verify_ai_analysis_report_owner() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prepare_match_insert() FROM PUBLIC, anon, authenticated;

-- Authenticated-only matching RPCs must not be executable by anon/PUBLIC
REVOKE EXECUTE ON FUNCTION public.get_eligible_matching_candidates(text, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_eligible_matching_candidates(text, uuid, integer) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.save_report_match_candidates(text, uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_report_match_candidates(text, uuid, text, jsonb) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.respond_to_match(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_match(uuid, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_my_report_matches() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_report_matches() TO authenticated;
