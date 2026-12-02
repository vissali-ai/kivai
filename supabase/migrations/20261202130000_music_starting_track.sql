alter table public.music_tracks
  add column if not exists is_starting_track boolean not null default false;

create unique index if not exists music_tracks_single_starting_track_uidx
  on public.music_tracks ((is_starting_track))
  where is_starting_track is true;
