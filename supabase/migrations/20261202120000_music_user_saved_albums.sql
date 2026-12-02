create table if not exists public.music_user_saved_albums (
  user_id uuid not null references auth.users(id) on delete cascade,
  album_id uuid not null references public.music_albums(id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (user_id, album_id)
);
create index if not exists music_user_saved_albums_user_saved_idx
  on public.music_user_saved_albums (user_id, saved_at desc);
alter table public.music_user_saved_albums enable row level security;
create policy "Users manage their own saved music albums"
  on public.music_user_saved_albums for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, delete on public.music_user_saved_albums to authenticated;
