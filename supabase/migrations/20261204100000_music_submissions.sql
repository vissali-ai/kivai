create table if not exists public.music_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'uploading'
    check (status in ('uploading', 'pending', 'in_review', 'changes_requested', 'rejected', 'approved')),
  payload jsonb not null,
  original_payload jsonb not null,
  terms_version text not null,
  terms_accepted_at timestamptz not null default now(),
  review_note text not null default '',
  reviewed_by text not null default '',
  reviewed_at timestamptz,
  published_artist_id uuid references public.music_artists(id) on delete set null,
  published_album_id uuid references public.music_albums(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists music_submissions_status_created_idx
  on public.music_submissions (status, created_at desc);
create index if not exists music_submissions_user_created_idx
  on public.music_submissions (user_id, created_at desc);

alter table public.music_submissions enable row level security;
revoke all on public.music_submissions from anon, authenticated;
grant all on public.music_submissions to service_role;

comment on table public.music_submissions is
  'Envios musicais de usuários para moderação administrativa antes da publicação no catálogo Kivai.';
comment on column public.music_submissions.original_payload is
  'Cópia imutável dos dados recebidos no envio original.';
comment on column public.music_submissions.payload is
  'Versão editorial ajustável pela administração antes da aprovação.';
