-- Security tidy-ups from Supabase's security advisor. Safe to run again; changes nothing the app relies on.
-- 1. Fix the search path of two helper functions, so they can't be tricked into using look-alike objects.
alter function clutchly_touch() set search_path = public;
alter function clutchly_clean_code(text) set search_path = public;
-- 2. Trigger functions only run from their triggers. Nobody needs to call them through the API.
revoke execute on function enforce_free_animal_limit(), clutchly_record_delete(), clutchly_queue_photo_cleanup()
  from public, anon, authenticated;
