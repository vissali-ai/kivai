begin;

insert into public.blog_ai_research_topics
  (name, slug, search_terms, category_slug, enabled, sort_order)
values
  ('Música', 'musica', 'música, artistas, lançamentos, shows, festivais e indústria musical', 'musica', true, 16)
on conflict (slug) do update set
  name = excluded.name,
  search_terms = excluded.search_terms,
  category_slug = excluded.category_slug,
  enabled = true;

insert into public.blog_rss_sources
  (name, feed_url, site_url, default_category_slug, editorial_topic_slugs, enabled)
values
  ('Mundo da Música', 'https://mundodamusicamm.com.br/feed/', 'https://mundodamusicamm.com.br/', 'noticias', array['musica']::text[], true),
  ('Billboard Brasil', 'https://billboard.com.br/feed/', 'https://billboard.com.br/', 'noticias', array['musica']::text[], true),
  ('POPline', 'https://portalpopline.com.br/feed/', 'https://portalpopline.com.br/', 'noticias', array['musica']::text[], true),
  ('Tenho Mais Discos Que Amigos!', 'https://www.tenhomaisdiscosqueamigos.com/feed/', 'https://www.tenhomaisdiscosqueamigos.com/', 'noticias', array['musica']::text[], true),
  ('Popload', 'https://popload.com.br/feed/', 'https://popload.com.br/', 'noticias', array['musica']::text[], true),
  ('Tracklist', 'https://tracklist.com.br/feed/', 'https://tracklist.com.br/', 'noticias', array['musica']::text[], true),
  ('Rolling Stone Brasil', 'https://rollingstone.com.br/feed/', 'https://rollingstone.com.br/', 'noticias', array['musica']::text[], true),
  ('G1 Pop & Arte', 'https://g1.globo.com/rss/g1/pop-arte/', 'https://g1.globo.com/pop-arte/', 'noticias', array['musica']::text[], true),
  ('Music Business Worldwide', 'https://www.musicbusinessworldwide.com/feed/', 'https://www.musicbusinessworldwide.com/', 'noticias', array['musica']::text[], true),
  ('Music Ally', 'https://musically.com/feed/', 'https://musically.com/', 'noticias', array['musica']::text[], true),
  ('Hypebot', 'https://www.hypebot.com/feed/', 'https://www.hypebot.com/', 'noticias', array['musica']::text[], true),
  ('Billboard', 'https://www.billboard.com/feed/', 'https://www.billboard.com/', 'noticias', array['musica']::text[], true)
on conflict (feed_url) do update set
  name = excluded.name,
  site_url = excluded.site_url,
  default_category_slug = excluded.default_category_slug,
  editorial_topic_slugs = array(select distinct unnest(public.blog_rss_sources.editorial_topic_slugs || excluded.editorial_topic_slugs)),
  enabled = true,
  updated_at = now();

commit;
