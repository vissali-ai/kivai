alter table public.blog_media drop constraint if exists blog_media_mime_type_check;
alter table public.blog_media add constraint blog_media_mime_type_check
  check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'));

alter table public.blog_media drop constraint if exists blog_media_size_check;
alter table public.blog_media add constraint blog_media_size_check
  check (size > 0 and size <= 104857600);

update storage.buckets
set file_size_limit = 104857600,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']
where id = 'blog-media';