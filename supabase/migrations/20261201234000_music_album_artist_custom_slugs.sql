-- Allow each participating artist to have a unique album URL slug.
alter table public.music_album_artists
  add column if not exists artist_slug text;

update public.music_album_artists rel
set artist_slug = albums.slug
from public.music_albums albums
where albums.id = rel.album_id
  and (rel.artist_slug is null or btrim(rel.artist_slug) = '');

alter table public.music_album_artists
  alter column artist_slug set not null;

create unique index if not exists music_album_artists_artist_slug_uidx
  on public.music_album_artists (artist_id, artist_slug);
