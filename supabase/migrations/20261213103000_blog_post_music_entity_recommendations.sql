create table if not exists public.blog_post_music_recommendations (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.blog_posts(id) on delete cascade,
  album_id uuid references public.music_albums(id) on delete cascade,
  artist_id uuid references public.music_artists(id) on delete cascade,
  position smallint not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  constraint blog_post_music_recommendations_one_entity_check
    check (num_nonnulls(album_id, artist_id) = 1)
);

create unique index if not exists blog_post_music_recommendations_post_album_uidx
  on public.blog_post_music_recommendations(post_id, album_id)
  where album_id is not null;

create unique index if not exists blog_post_music_recommendations_post_artist_uidx
  on public.blog_post_music_recommendations(post_id, artist_id)
  where artist_id is not null;

create index if not exists blog_post_music_recommendations_post_position_idx
  on public.blog_post_music_recommendations(post_id, position);

alter table public.blog_post_music_recommendations enable row level security;
