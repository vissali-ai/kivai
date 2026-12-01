-- Relação N:N entre álbuns e artistas participantes.
-- Mantém music_albums.artist_id como artista principal para compatibilidade.
create table if not exists public.music_album_artists (
  album_id uuid not null references public.music_albums(id) on delete cascade,
  artist_id uuid not null references public.music_artists(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (album_id, artist_id)
);

create index if not exists music_album_artists_artist_idx
  on public.music_album_artists (artist_id, album_id);

-- Preserva todos os álbuns atuais vinculando-os ao artista principal.
insert into public.music_album_artists (album_id, artist_id)
select id, artist_id
from public.music_albums
on conflict (album_id, artist_id) do nothing;

alter table public.music_album_artists enable row level security;
revoke all on public.music_album_artists from anon, authenticated;
grant select, insert, update, delete on public.music_album_artists to service_role;
