ALTER TABLE public.music_albums ADD COLUMN IF NOT EXISTS release_type text NOT NULL DEFAULT 'music';
ALTER TABLE public.music_albums ADD CONSTRAINT music_albums_release_type_check CHECK (release_type IN ('ep', 'music'));
COMMENT ON COLUMN public.music_albums.release_type IS 'Classificação editorial do lançamento: ep ou music.';
