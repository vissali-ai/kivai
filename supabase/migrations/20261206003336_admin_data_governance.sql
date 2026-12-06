create table if not exists public.kivai_admin_data_audit (
  id bigint generated always as identity primary key,
  actor_email text not null,
  action text not null,
  target text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.kivai_admin_data_audit enable row level security;
revoke all on table public.kivai_admin_data_audit from public, anon, authenticated;
grant select, insert on table public.kivai_admin_data_audit to service_role;
grant usage, select on sequence public.kivai_admin_data_audit_id_seq to service_role;

create or replace function public.kivai_admin_data_inventory()
returns jsonb
language sql
security definer
set search_path = pg_catalog, public
stable
as $$
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'table', s.schemaname || '.' || s.relname,
      'name', s.relname,
      'module', case
        when s.relname like 'blog_%' or s.relname like 'news_radar_%' then 'Blog e conteúdo'
        when s.relname like 'music_%' or s.relname like 'audio_track_%' then 'Streaming e música'
        when s.relname like 'video_study_%' or s.relname like 'ai_video_%' then 'Vídeo e estudos'
        when s.relname like 'social_%' or s.relname like 'instagram_%' then 'Social Media'
        when s.relname like 'subscription_%' or s.relname like 'kivai_%' or s.relname like 'ai_credit_%' or s.relname like 'traffic_beta_%' or s.relname like 'pro_welcome_%' then 'Assinaturas e IA'
        when s.relname like 'user_%' or s.relname like 'account_%' then 'Contas e preferências'
        when s.relname like 'support_%' or s.relname like 'customer_%' or s.relname like 'admin_marketing_%' then 'Atendimento e relacionamento'
        when s.relname like 'google_ads_%' or s.relname like 'trafego_%' or s.relname like 'saved_tool_%' or s.relname like 'hosted_%' then 'Ferramentas e integrações'
        when s.relname like 'site_%' or s.relname = 'tool_ratings' then 'Site e catálogo'
        else 'Outros dados'
      end,
      'estimatedRows', greatest(s.n_live_tup, 0),
      'sizeBytes', pg_total_relation_size(s.relid),
      'lastVacuum', s.last_vacuum,
      'lastAnalyze', s.last_analyze
    ) order by s.schemaname, s.relname
  ), '[]'::jsonb)
  from pg_stat_user_tables s
  join pg_class c on c.oid = s.relid
  where s.schemaname = 'public' and c.relkind = 'r'
    and s.relname <> 'kivai_admin_data_audit';
$$;

create or replace function public.kivai_admin_data_cleanup_preview()
returns jsonb
language sql
security definer
set search_path = pg_catalog, public
stable
as $$
  select jsonb_build_array(
    jsonb_build_object(
      'action', 'expired_news_cache',
      'label', 'Cache expirado do Radar de Notícias',
      'description', 'Remove apenas resultados de cache cujo prazo terminou e cujo bloqueio de atualização também expirou.',
      'count', (select count(*) from public.news_radar_cache where expires_at < now() and (lock_expires_at is null or lock_expires_at < now())),
      'risk', 'low'
    ),
    jsonb_build_object(
      'action', 'expired_oauth_states',
      'label', 'Estados OAuth expirados do Google Ads',
      'description', 'Remove estados temporários de autorização que já passaram da validade. Conexões ativas e tokens armazenados não são alterados.',
      'count', (select count(*) from public.google_ads_oauth_states where expires_at < now()),
      'risk', 'low'
    ),
    jsonb_build_object(
      'action', 'stale_news_rate_limits',
      'label', 'Controles antigos do Radar de Notícias',
      'description', 'Remove contadores de proteção sem atualização há mais de 30 dias. Não altera limites atuais.',
      'count', (select count(*) from public.news_radar_rate_limits where updated_at < now() - interval '30 days'),
      'risk', 'low'
    )
  );
$$;

create or replace function public.kivai_admin_data_cleanup(p_action text, p_actor_email text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_removed integer := 0;
  v_target text;
begin
  if coalesce(length(trim(p_actor_email)), 0) < 3 then
    raise exception 'Operador administrativo inválido.';
  end if;

  if p_action = 'expired_news_cache' then
    v_target := 'news_radar_cache';
    with batch as (
      select ctid from public.news_radar_cache
      where expires_at < now() and (lock_expires_at is null or lock_expires_at < now())
      limit 500
    )
    delete from public.news_radar_cache t using batch b where t.ctid = b.ctid;
    get diagnostics v_removed = row_count;
  elsif p_action = 'expired_oauth_states' then
    v_target := 'google_ads_oauth_states';
    with batch as (
      select ctid from public.google_ads_oauth_states where expires_at < now() limit 500
    )
    delete from public.google_ads_oauth_states t using batch b where t.ctid = b.ctid;
    get diagnostics v_removed = row_count;
  elsif p_action = 'stale_news_rate_limits' then
    v_target := 'news_radar_rate_limits';
    with batch as (
      select ctid from public.news_radar_rate_limits
      where updated_at < now() - interval '30 days'
      limit 500
    )
    delete from public.news_radar_rate_limits t using batch b where t.ctid = b.ctid;
    get diagnostics v_removed = row_count;
  else
    raise exception 'Operação de limpeza não permitida.';
  end if;

  insert into public.kivai_admin_data_audit(actor_email, action, target, details)
  values (trim(p_actor_email), 'cleanup', v_target, jsonb_build_object('removed', v_removed, 'batch_limit', 500));

  return jsonb_build_object('ok', true, 'removed', v_removed, 'target', v_target, 'batchLimit', 500);
end;
$$;

revoke all on function public.kivai_admin_data_inventory() from public, anon, authenticated;
revoke all on function public.kivai_admin_data_cleanup_preview() from public, anon, authenticated;
revoke all on function public.kivai_admin_data_cleanup(text, text) from public, anon, authenticated;
grant execute on function public.kivai_admin_data_inventory() to service_role;
grant execute on function public.kivai_admin_data_cleanup_preview() to service_role;
grant execute on function public.kivai_admin_data_cleanup(text, text) to service_role;
