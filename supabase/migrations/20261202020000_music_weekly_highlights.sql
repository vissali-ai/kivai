alter table public.music_albums
  add column if not exists weekly_highlight_order smallint null;

alter table public.music_albums
  drop constraint if exists music_albums_weekly_highlight_order_check;

alter table public.music_albums
  add constraint music_albums_weekly_highlight_order_check
  check (weekly_highlight_order is null or weekly_highlight_order between 1 and 14);

create unique index if not exists music_albums_weekly_highlight_order_uidx
  on public.music_albums (weekly_highlight_order)
  where weekly_highlight_order is not null;
