-- Read models for the app: GeoJSON routes, display names and the caller's membership,
-- so the client never has to decode PostGIS EWKB or join profiles itself.

create view public.challenge_feed
with (security_invoker = true) as
select
  c.id,
  c.creator_id,
  p.handle::text as creator_handle,
  c.title,
  c.description,
  c.is_public,
  c.distance_m,
  c.time_goal_sec,
  c.area_id,
  a.name as area_name,
  public.st_asgeojson(c.route)::jsonb as route_geojson,
  c.starts_at,
  c.ends_at,
  c.is_featured,
  c.participant_count,
  c.created_at,
  case
    when c.starts_at > now() then 'upcoming'::public.challenge_status
    when c.ends_at is not null and c.ends_at < now() then 'completed'::public.challenge_status
    else 'active'::public.challenge_status
  end as status,
  exists (
    select 1
    from public.challenge_participants cp
    where cp.challenge_id = c.id
      and cp.user_id = public.current_user_id()
  ) as is_joined
from public.challenges c
join public.profiles p on p.id = c.creator_id
left join public.areas a on a.id = c.area_id;

create view public.challenge_leaderboard
with (security_invoker = true) as
select
  cp.challenge_id,
  cp.user_id,
  p.handle::text as handle,
  p.avatar_url,
  cp.run_id,
  cp.time_sec,
  cp.distance_m,
  cp.placement
from public.challenge_placements cp
join public.profiles p on p.id = cp.user_id;

-- Read-only, signed-in users only (default privileges grant writes and anon access).
revoke all on public.challenge_feed, public.challenge_leaderboard from public, anon, authenticated;
grant select on public.challenge_feed, public.challenge_leaderboard to authenticated;
