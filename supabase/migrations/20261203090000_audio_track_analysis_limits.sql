-- Limites mensais para conter custos e abuso da análise opcional de áudio com Gemini.
create table if not exists public.audio_track_analysis_safety (
  month_utc date not null,
  fingerprint text not null,
  hits integer not null default 0 check (hits >= 0),
  primary key (month_utc, fingerprint)
);

alter table public.audio_track_analysis_safety enable row level security;
revoke all on public.audio_track_analysis_safety from public, anon, authenticated;
grant select, insert, update, delete on public.audio_track_analysis_safety to service_role;

create or replace function public.kivai_reserve_audio_track_analysis(
  month date,
  visitor text,
  visitor_max integer default 10,
  global_max integer default 200
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_visitor integer;
  v_global integer;
begin
  if month is null or month <> date_trunc('month', now() at time zone 'utc')::date
     or visitor is null or visitor !~ '^[a-f0-9]{64}$'
     or visitor_max < 1 or visitor_max > 10
     or global_max < 1 or global_max > 200 then
    raise exception 'Invalid audio analysis quota reservation';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(month::text || ':audio-track-analysis', 0));
  insert into public.audio_track_analysis_safety(month_utc, fingerprint, hits)
  values (month, 'global', 0), (month, visitor, 0)
  on conflict do nothing;

  select hits into v_global from public.audio_track_analysis_safety
  where month_utc = month and fingerprint = 'global' for update;
  select hits into v_visitor from public.audio_track_analysis_safety
  where month_utc = month and fingerprint = visitor for update;

  if v_global >= global_max or v_visitor >= visitor_max then
    return jsonb_build_object('visitor_count', v_visitor, 'global_count', v_global, 'reserved', false);
  end if;

  update public.audio_track_analysis_safety set hits = hits + 1
  where month_utc = month and fingerprint in ('global', visitor);

  return jsonb_build_object('visitor_count', v_visitor + 1, 'global_count', v_global + 1, 'reserved', true);
end;
$$;

revoke all on function public.kivai_reserve_audio_track_analysis(date, text, integer, integer) from public, anon, authenticated;
grant execute on function public.kivai_reserve_audio_track_analysis(date, text, integer, integer) to service_role;
