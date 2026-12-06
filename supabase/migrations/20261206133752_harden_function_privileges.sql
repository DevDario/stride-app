-- Trigger functions run with elevated privileges and fire regardless of
-- EXECUTE grants, so nobody needs to call them through the REST API.
revoke execute on function public.assign_area_to_run() from public, anon, authenticated;
revoke execute on function public.protect_handle() from public, anon, authenticated;
revoke execute on function public.refresh_area_rating() from public, anon, authenticated;
revoke execute on function public.refresh_participant_count() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- The app calls this after saving a run, so signed-in users keep access.
revoke execute on function public.refresh_challenge_placements(uuid) from public, anon;
grant execute on function public.refresh_challenge_placements(uuid) to authenticated;

-- Pin search_path. The bodies only use schema-qualified or pg_catalog names.
alter function public.current_user_id() set search_path = '';
alter function public.debug_auth() set search_path = '';
alter function public.set_updated_at() set search_path = '';
