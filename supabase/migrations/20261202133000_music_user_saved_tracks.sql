create table if not exists public.music_user_saved_tracks (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  track_id uuid not null references public.music_tracks(id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (user_id, track_id)
);
create index if not exists music_user_saved_tracks_user_saved_idx
  on public.music_user_saved_tracks (user_id, saved_at desc);
alter table public.music_user_saved_tracks enable row level security;
create policy "Users manage their own saved music tracks"
  on public.music_user_saved_tracks for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, delete on public.music_user_saved_tracks to authenticated;
