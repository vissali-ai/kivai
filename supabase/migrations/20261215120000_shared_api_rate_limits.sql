-- Shared, atomic rate limits for serverless API routes.
-- Stores only HMAC fingerprints; raw IP addresses and user IDs are never persisted.
create table if not exists public.kivai_api_rate_limits (
  scope text not null,
  fingerprint text not null,
  window_started_at timestamptz not null,
  hits integer not null default 0 check (hits >= 0),
  primary key (scope, fingerprint)
);
alter table public.kivai_api_rate_limits enable row level security;
revoke all on public.kivai_api_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on public.kivai_api_rate_limits to service_role;

create or replace function public.kivai_consume_api_rate_limit(p_scope text, p_fingerprint text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql security invoker set search_path = ''
as $$
declare
  v_hits integer;
  v_now timestamptz := pg_catalog.now();
begin
  if p_scope is null or p_scope !~ '^[a-z0-9:_-]{2,80}$'
     or p_fingerprint is null or p_fingerprint !~ '^[a-f0-9]{64}$'
     or p_limit is null or p_limit < 1 or p_limit > 10000
     or p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid API rate limit reservation';
  end if;
  insert into public.kivai_api_rate_limits(scope, fingerprint, window_started_at, hits)
  values (p_scope, p_fingerprint, v_now, 1)
  on conflict (scope, fingerprint) do update
    set window_started_at = case
          when public.kivai_api_rate_limits.window_started_at <= v_now - pg_catalog.make_interval(secs => p_window_seconds)
          then v_now else public.kivai_api_rate_limits.window_started_at end,
        hits = case
          when public.kivai_api_rate_limits.window_started_at <= v_now - pg_catalog.make_interval(secs => p_window_seconds)
          then 1 else public.kivai_api_rate_limits.hits + 1 end
  returning hits into v_hits;
  if pg_catalog.mod(pg_catalog.abs(pg_catalog.hashtextextended(p_scope || p_fingerprint, 0)), 100) = 0 then
    delete from public.kivai_api_rate_limits where window_started_at < v_now - interval '2 days';
  end if;
  return v_hits <= p_limit;
end;
$$;
revoke all on function public.kivai_consume_api_rate_limit(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.kivai_consume_api_rate_limit(text, text, integer, integer) to service_role;
