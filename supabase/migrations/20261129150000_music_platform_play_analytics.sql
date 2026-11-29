create table if not exists public.music_play_events (
  id bigint generated always as identity primary key,
  track_id uuid not null,
  played_at timestamptz not null default now()
);
create index if not exists music_play_events_played_at_idx on public.music_play_events (played_at desc);
create index if not exists music_play_events_track_id_played_at_idx on public.music_play_events (track_id, played_at desc);
alter table public.music_play_events enable row level security;
revoke all on public.music_play_events from anon, authenticated;
grant select, insert on public.music_play_events to service_role;

create or replace function public.record_music_play(p_track_id uuid)
returns bigint language plpgsql set search_path to public as $function$
declare
  updated_count bigint;
  artist_slug_value text;
  album_slug_value text;
  title_value text;
  track_number_value integer;
begin
  update public.music_tracks as track
  set play_count = coalesce(track.play_count, 0) + 1
  from public.music_albums as album
  join public.music_artists as artist on artist.id = album.artist_id
  where track.id = p_track_id and track.album_id = album.id
    and track.status = 'published' and album.status = 'published' and artist.status = 'published'
  returning track.play_count, artist.slug, album.slug, track.title, track.track_number
    into updated_count, artist_slug_value, album_slug_value, title_value, track_number_value;
  if updated_count is not null then
    perform public.remember_music_track_plays(artist_slug_value, album_slug_value, track_number_value, title_value, updated_count);
    insert into public.music_play_events (track_id, played_at) values (p_track_id, now());
  end if;
  return coalesce(updated_count, 0);
end;
$function$;
revoke all on function public.record_music_play(uuid) from public, anon, authenticated;
grant execute on function public.record_music_play(uuid) to service_role;

create or replace function public.get_music_play_stats(p_days integer default 30)
returns jsonb language sql stable security invoker set search_path = public as $$
  with bounds as (select greatest(1, least(coalesce(p_days, 30), 90))::integer as days),
  totals as (
    select
      coalesce((select sum(play_count) from public.music_tracks), 0)::bigint as lifetime_total,
      (select count(*) from public.music_play_events e, bounds b where e.played_at >= now() - make_interval(days => b.days))::bigint as period_total,
      (select count(*) from public.music_play_events e where e.played_at >= now() - interval '30 days')::bigint as last_30_days,
      (select count(*) from public.music_play_events e where e.played_at >= now() - interval '90 days')::bigint as last_90_days,
      (select min(played_at) from public.music_play_events) as tracking_since
  ),
  monthly as (
    select coalesce(jsonb_agg(jsonb_build_object('month', to_char(month_start, 'YYYY-MM'), 'plays', plays) order by month_start), '[]'::jsonb) as items
    from (
      select date_trunc('month', e.played_at) as month_start, count(*)::bigint as plays
      from public.music_play_events e
      where e.played_at >= now() - interval '90 days'
      group by 1
    ) grouped
  )
  select jsonb_build_object('lifetimeTotal', totals.lifetime_total, 'periodTotal', totals.period_total,
    'last30Days', totals.last_30_days, 'last90Days', totals.last_90_days,
    'trackingSince', totals.tracking_since, 'monthly', monthly.items)
  from totals cross join monthly;
$$;
revoke all on function public.get_music_play_stats(integer) from public, anon, authenticated;
grant execute on function public.get_music_play_stats(integer) to service_role;
