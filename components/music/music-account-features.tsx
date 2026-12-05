"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ListPlus, LogOut, Play, Plus, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getCurrentUser, getStoredSession, signOut, supabaseUserFetch } from "@/lib/user-auth";
import { useMusicPlayer } from "@/components/music/music-player-provider";

type Playlist = { id: string; name: string; created_at?: string };
type Entry = { playlist_id: string; track_id: string; position: number };
type TrackRow = { id: string; slug: string; album_id: string; title: string; track_number: number; duration_seconds: number | null; audio_url: string; full_audio: boolean; description: string; status: "draft" | "published" | "archived"; album: { slug: string; title: string; cover_url: string | null; artist: { name: string; slug: string } | null } | null };
type SavedAlbumCatalogRow = { id: string; slug: string; title: string; cover_url: string | null; artist: { name: string; slug: string } | null };
type SavedArtistCatalogRow = { id: string; name: string; slug: string; photo_url: string | null };

type SavedAlbum = { album_id: string };

export function MusicAlbumSave({ albumId, albumTitle, compact = true, onSavedChange }: { albumId: string; albumTitle: string; compact?: boolean; onSavedChange?: (saved: boolean) => void }) {
  const [saved, setSaved] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    if (!getStoredSession()?.access_token) { setLoaded(true); return; }
    supabaseUserFetch(`/rest/v1/music_user_saved_albums?select=album_id&album_id=eq.${albumId}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Não foi possível verificar seus álbuns salvos.");
        const rows = await response.json() as SavedAlbum[];
        if (active) setSaved(rows.length > 0);
      })
      .catch(() => { if (active) setMessage("Não foi possível carregar o status do favorito."); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [albumId]);

  async function toggleSaved() {
    if (!getStoredSession()?.access_token) {
      const next = `${window.location.pathname}${window.location.search}`;
      window.location.assign(`/conta/login?next=${encodeURIComponent(next)}`);
      return;
    }
    if (busy || !loaded) return;
    setBusy(true); setMessage("");
    try {
      if (saved) {
        const response = await supabaseUserFetch(`/rest/v1/music_user_saved_albums?album_id=eq.${albumId}`, { method: "DELETE" });
        if (!response.ok) throw new Error("Não foi possível remover dos favoritos.");
        setSaved(false);
        onSavedChange?.(false);
        setMessage("Álbum removido dos salvos.");
      } else {
        const user = await getCurrentUser();
        if (!user?.id) throw new Error("Sua sessão expirou. Entre novamente.");
        const response = await supabaseUserFetch("/rest/v1/music_user_saved_albums", {
          method: "POST",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ user_id: user.id, album_id: albumId }),
        });
        if (!response.ok && response.status !== 409) throw new Error("Não foi possível salvar o álbum.");
        setSaved(true);
        onSavedChange?.(true);
        setMessage("Álbum salvo na sua biblioteca.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível atualizar o favorito.");
    } finally { setBusy(false); }
  }

  return <span className="inline-flex flex-col items-center">
    <Button type="button" size={compact ? "icon" : "sm"} variant="ghost" disabled={!loaded || busy} onClick={toggleSaved}
      aria-label={saved ? `Remover ${albumTitle} dos favoritos` : `Adicionar ${albumTitle} aos favoritos`} aria-pressed={saved}
      title={saved ? "Remover dos favoritos" : "Adicionar aos favoritos"}
      className={compact ? "size-7 rounded-full border border-white/15 bg-black/35 p-0 text-amber-300 shadow-sm backdrop-blur-[2px] transition hover:bg-black/55 hover:text-amber-200" : "min-h-9 rounded-full px-3"}>
      <Star className={`size-4 ${saved ? "fill-amber-300 text-amber-300" : "text-amber-300"}`} />
      {!compact ? (saved ? "Salvo" : "Favoritar álbum") : null}
    </Button>
    {message ? <span role="status" className={compact ? "sr-only" : "text-[11px] text-muted-foreground"}>{message}</span> : null}
  </span>;
}


type SavedEntityKind = "artist" | "genre";
type SavedEntityRow = { entity_id: string };

export function MusicEntitySave({ entityId, entityTitle, kind, compact = true, onSavedChange }: {
  entityId: string; entityTitle: string; kind: SavedEntityKind; compact?: boolean; onSavedChange?: (saved: boolean) => void;
}) {
  const table = kind === "artist" ? "music_user_saved_artists" : "music_user_saved_genres";
  const noun = kind === "artist" ? "artista" : "estilo";
  const [saved, setSaved] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    if (!getStoredSession()?.access_token) { setLoaded(true); return; }
    supabaseUserFetch(`/rest/v1/${table}?select=entity_id&entity_id=eq.${entityId}`)
      .then(async response => {
        if (!response.ok) throw new Error("Não foi possível consultar seus favoritos.");
        const rows = await response.json() as SavedEntityRow[];
        if (active) setSaved(rows.length > 0);
      })
      .catch(() => { if (active) setMessage("Não foi possível carregar o favorito."); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [entityId, table]);

  async function toggle() {
    if (!getStoredSession()?.access_token) {
      const next = `${window.location.pathname}${window.location.search}`;
      window.location.assign(`/conta/login?next=${encodeURIComponent(next)}`);
      return;
    }
    if (!loaded || busy) return;
    setBusy(true); setMessage("");
    try {
      if (saved) {
        const response = await supabaseUserFetch(`/rest/v1/${table}?entity_id=eq.${entityId}`, { method: "DELETE" });
        if (!response.ok) throw new Error("Não foi possível remover dos favoritos.");
        setSaved(false); onSavedChange?.(false); setMessage(`${noun} removido dos salvos.`);
      } else {
        const user = await getCurrentUser();
        if (!user?.id) throw new Error("Sua sessão expirou. Entre novamente.");
        const response = await supabaseUserFetch(`/rest/v1/${table}`, {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ user_id: user.id, entity_id: entityId }),
        });
        if (!response.ok && response.status !== 409) throw new Error("Não foi possível salvar nos favoritos.");
        setSaved(true); onSavedChange?.(true); setMessage(`${noun} salvo na sua biblioteca.`);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível atualizar o favorito.");
    } finally { setBusy(false); }
  }

  return <span className={compact ? "inline-flex items-center" : "inline-flex flex-col items-start"}>
    <Button type="button" size={compact ? "icon" : "sm"} variant="ghost" disabled={!loaded || busy}
      onClick={toggle} aria-label={saved ? `Remover ${entityTitle} dos favoritos` : `Adicionar ${entityTitle} aos favoritos`}
      aria-pressed={saved} title={saved ? "Remover dos favoritos" : "Adicionar aos favoritos"}
      className={compact ? "size-7 rounded-full border border-white/15 bg-black/35 p-0 text-amber-300 shadow-sm backdrop-blur-[2px] transition hover:bg-black/55 hover:text-amber-200" : "min-h-9 rounded-full px-3"}>
      <Star className={`size-4 ${saved ? "fill-amber-300 text-amber-300" : "text-amber-300"}`} />
      {!compact ? (saved ? "Salvo" : "Favoritar") : null}
    </Button>
    {message ? <span role="status" className={compact ? "sr-only" : "max-w-40 text-[10px] text-muted-foreground"}>{message}</span> : null}
  </span>;
}

type SavedTrackRow = { track_id: string };

export function MusicTrackSave({ trackId, trackTitle, compact = true, onSavedChange }: {
  trackId: string; trackTitle: string; compact?: boolean; onSavedChange?: (saved: boolean) => void;
}) {
  const [saved, setSaved] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    if (!getStoredSession()?.access_token) { setLoaded(true); return; }
    supabaseUserFetch(`/rest/v1/music_user_saved_tracks?select=track_id&track_id=eq.${trackId}`)
      .then(async response => {
        if (!response.ok) throw new Error("Não foi possível consultar suas músicas salvas.");
        const rows = await response.json() as SavedTrackRow[];
        if (active) setSaved(rows.length > 0);
      })
      .catch(() => { if (active) setMessage("Não foi possível carregar o favorito."); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [trackId]);

  async function toggle() {
    if (!getStoredSession()?.access_token) {
      const next = `${window.location.pathname}${window.location.search}`;
      window.location.assign(`/conta/login?next=${encodeURIComponent(next)}`);
      return;
    }
    if (!loaded || busy) return;
    setBusy(true); setMessage("");
    try {
      if (saved) {
        const response = await supabaseUserFetch(`/rest/v1/music_user_saved_tracks?track_id=eq.${trackId}`, { method: "DELETE" });
        if (!response.ok) throw new Error("Não foi possível remover dos favoritos.");
        setSaved(false); onSavedChange?.(false); setMessage("Música removida dos salvos.");
      } else {
        const user = await getCurrentUser();
        if (!user?.id) throw new Error("Sua sessão expirou. Entre novamente.");
        const response = await supabaseUserFetch("/rest/v1/music_user_saved_tracks", {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ user_id: user.id, track_id: trackId }),
        });
        if (!response.ok && response.status !== 409) throw new Error("Não foi possível salvar a música.");
        setSaved(true); onSavedChange?.(true); setMessage("Música salva na sua biblioteca.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível atualizar o favorito.");
    } finally { setBusy(false); }
  }

  return <span className={compact ? "inline-flex items-center" : "inline-flex flex-col items-start"}>
    <Button type="button" size={compact ? "icon" : "sm"} variant="ghost" disabled={!loaded || busy}
      onClick={toggle} aria-label={saved ? `Remover ${trackTitle} dos favoritos` : `Adicionar ${trackTitle} aos favoritos`}
      aria-pressed={saved} title={saved ? "Remover dos favoritos" : "Adicionar aos favoritos"}
      className={compact ? "size-7 rounded-full border border-white/15 bg-black/35 p-0 text-amber-300 shadow-sm backdrop-blur-[2px] transition hover:bg-black/55 hover:text-amber-200" : "min-h-9 rounded-full px-3"}>
      <Star className={`size-4 ${saved ? "fill-amber-300 text-amber-300" : "text-amber-300"}`} />
      {!compact ? (saved ? "Salvo" : "Favoritar") : null}
    </Button>
    {message ? <span role="status" className={compact ? "sr-only" : "max-w-40 text-[10px] text-muted-foreground"}>{message}</span> : null}
  </span>;
}

export function MusicPlaylistAdd({ trackId }: { trackId: string }) {
  const [items, setItems] = useState<Playlist[]>([]);
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let active = true;
    const session = getStoredSession();
    if (!session?.access_token) return;
    getCurrentUser(session).then(async (user) => {
      if (!active || !user?.id) return;
      setSignedIn(true);
      const response = await supabaseUserFetch("/rest/v1/music_user_playlists?select=id,name&order=created_at.desc");
      if (!response.ok) return;
      const rows = await response.json() as Playlist[];
      if (active) { setItems(rows); setSelected(rows[0]?.id ?? ""); }
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  async function add() {
    if (!selected) return;
    setBusy(true); setMessage("");
    try {
      const pos = await supabaseUserFetch(`/rest/v1/music_user_playlist_tracks?select=position&playlist_id=eq.${selected}&order=position.desc&limit=1`);
      if (!pos.ok) throw new Error("Não foi possível consultar a playlist.");
      const rows = await pos.json() as Array<{ position: number }>;
      const response = await supabaseUserFetch("/rest/v1/music_user_playlist_tracks", {
        method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ playlist_id: selected, track_id: trackId, position: (rows[0]?.position ?? -1) + 1 }),
      });
      if (response.status === 409) { setMessage("Essa faixa já está na playlist."); return; }
      if (!response.ok) throw new Error("Não foi possível adicionar a faixa.");
      setMessage("Adicionada à playlist.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Erro ao adicionar."); }
    finally { setBusy(false); }
  }

  if (!signedIn) return <Button asChild size="sm" variant="ghost"><Link href="/conta/login?next=%2Fminha-biblioteca">Entrar para adicionar</Link></Button>;
  return <div className="flex flex-wrap items-center gap-1.5">
    {items.length ? <>
      <select aria-label="Playlist de destino" value={selected} onChange={(event) => setSelected(event.target.value)} className="h-8 max-w-32 rounded-full border border-border bg-background px-2 text-xs">
        {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <Button size="sm" variant="outline" disabled={!selected || busy} onClick={add} title="Adicionar esta música à playlist selecionada"><ListPlus className="size-4" />Adicionar à playlist</Button>
    </> : <Button asChild size="sm" variant="ghost"><Link href="/minha-biblioteca"><Plus className="size-4" />Criar playlist</Link></Button>}
    {message ? <span role="status" className="w-full text-[11px] text-muted-foreground">{message}</span> : null}
  </div>;
}

export function MusicLibraryDashboard() {
  const player = useMusicPlayer();
  const [playlists, setPlaylists] = useState<Array<Playlist & { tracks: TrackRow[] }>>([]);
  const [savedTracks, setSavedTracks] = useState<TrackRow[]>([]);
  const [savedAlbums, setSavedAlbums] = useState<SavedAlbumCatalogRow[]>([]);
  const [savedArtists, setSavedArtists] = useState<SavedArtistCatalogRow[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true); setError("");
    if (!getStoredSession()?.access_token) { window.location.replace("/conta/login?next=%2Fminha-biblioteca"); return; }
    try {
      const [response, savedTrackResponse, savedAlbumResponse, savedArtistResponse] = await Promise.all([
        supabaseUserFetch("/rest/v1/music_user_playlists?select=id,name,created_at&order=created_at.desc"),
        supabaseUserFetch("/rest/v1/music_user_saved_tracks?select=track_id,saved_at&order=saved_at.desc"),
        supabaseUserFetch("/rest/v1/music_user_saved_albums?select=album_id,saved_at&order=saved_at.desc"),
        supabaseUserFetch("/rest/v1/music_user_saved_artists?select=entity_id,saved_at&order=saved_at.desc"),
      ]);
      if (response.status === 401) { window.location.replace("/conta/login?next=%2Fminha-biblioteca"); return; }
      if (!response.ok || !savedTrackResponse.ok || !savedAlbumResponse.ok || !savedArtistResponse.ok) throw new Error("Não foi possível carregar sua biblioteca.");
      const [lists, savedTrackRows, savedAlbumRows, savedArtistRows] = await Promise.all([response.json() as Promise<Playlist[]>, savedTrackResponse.json() as Promise<Array<{ track_id: string }>>, savedAlbumResponse.json() as Promise<Array<{ album_id: string }>>, savedArtistResponse.json() as Promise<Array<{ entity_id: string }>>]);
      const ids = lists.map((item) => item.id);
      const savedTrackIds = savedTrackRows.map((item) => item.track_id);
      const savedAlbumIds = savedAlbumRows.map((item) => item.album_id);
      const savedArtistIds = savedArtistRows.map((item) => item.entity_id);
      const savedTrackParams = new URLSearchParams({ select: "id,slug,album_id,title,track_number,duration_seconds,audio_url,full_audio,description,status,album:music_albums(slug,title,cover_url,artist:music_artists!music_albums_artist_id_fkey(name,slug))", id: `in.(${savedTrackIds.join(",")})`, status: "eq.published" });
      const savedAlbumParams = new URLSearchParams({ select: "id,slug,title,cover_url,artist:music_artists!music_albums_artist_id_fkey(name,slug)", id: `in.(${savedAlbumIds.join(",")})`, status: "eq.published" });
      const savedArtistParams = new URLSearchParams({ select: "id,name,slug,photo_url", id: `in.(${savedArtistIds.join(",")})`, status: "eq.published" });
      const [savedTrackData, savedAlbumData, savedArtistData] = await Promise.all([savedTrackIds.length ? supabaseUserFetch(`/rest/v1/music_tracks?${savedTrackParams.toString()}`) : Promise.resolve(null), savedAlbumIds.length ? supabaseUserFetch(`/rest/v1/music_albums?${savedAlbumParams.toString()}`) : Promise.resolve(null), savedArtistIds.length ? supabaseUserFetch(`/rest/v1/music_artists?${savedArtistParams.toString()}`) : Promise.resolve(null)]);
      if (savedTrackData && !savedTrackData.ok) throw new Error("Não foi possível carregar suas músicas favoritas.");
      if (savedAlbumData && !savedAlbumData.ok) throw new Error("Não foi possível carregar seus álbuns favoritos.");
      if (savedArtistData && !savedArtistData.ok) throw new Error("Não foi possível carregar seus artistas favoritos.");
      const [trackRows, albumRows, artistRows] = await Promise.all([savedTrackData ? savedTrackData.json() as Promise<TrackRow[]> : Promise.resolve([] as TrackRow[]), savedAlbumData ? savedAlbumData.json() as Promise<SavedAlbumCatalogRow[]> : Promise.resolve([] as SavedAlbumCatalogRow[]), savedArtistData ? savedArtistData.json() as Promise<SavedArtistCatalogRow[]> : Promise.resolve([] as SavedArtistCatalogRow[])]);
      const tracksById = new Map(trackRows.map((item) => [item.id, item]));
      const albumsById = new Map(albumRows.map((item) => [item.id, item]));
      const artistsById = new Map(artistRows.map((item) => [item.id, item]));
      setSavedTracks(savedTrackIds.map((id) => tracksById.get(id)).filter((item): item is TrackRow => Boolean(item)));
      setSavedAlbums(savedAlbumIds.map((id) => albumsById.get(id)).filter((item): item is SavedAlbumCatalogRow => Boolean(item)));
      setSavedArtists(savedArtistIds.map((id) => artistsById.get(id)).filter((item): item is SavedArtistCatalogRow => Boolean(item)));
      const entryResponse = ids.length ? await supabaseUserFetch(`/rest/v1/music_user_playlist_tracks?select=playlist_id,track_id,position&playlist_id=in.(${ids.join(",")})&order=position.asc`) : null;
      if (entryResponse && !entryResponse.ok) throw new Error("Não foi possível carregar as faixas das playlists.");
      const entries = entryResponse ? await entryResponse.json() as Entry[] : [];
      const trackIds = [...new Set(entries.map((item) => item.track_id))];
      let tracks: TrackRow[] = [];
      if (trackIds.length) {
        const params = new URLSearchParams({
          select: "id,slug,album_id,title,track_number,duration_seconds,audio_url,full_audio,description,status,album:music_albums(slug,title,cover_url,artist:music_artists!music_albums_artist_id_fkey(name,slug))",
          id: `in.(${trackIds.join(",")})`, status: "eq.published",
        });
        const trackResponse = await supabaseUserFetch(`/rest/v1/music_tracks?${params.toString()}`);
        if (!trackResponse.ok) throw new Error("Não foi possível consultar as músicas.");
        tracks = await trackResponse.json() as TrackRow[];
      }
      const map = new Map(tracks.map((track) => [track.id, track]));
      setPlaylists(lists.map((list) => ({
        ...list,
        tracks: entries.filter((entry) => entry.playlist_id === list.id)
          .sort((a, b) => a.position - b.position)
          .map((entry) => map.get(entry.track_id))
          .filter((track): track is TrackRow => Boolean(track)),
      })));
    } catch (err) { setError(err instanceof Error ? err.message : "Erro ao carregar biblioteca."); }
    finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, []);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy(true); setError("");
    try {
      const response = await supabaseUserFetch("/rest/v1/music_user_playlists", {
        method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ name: name.trim() }),
      });
      if (!response.ok) throw new Error("Não foi possível criar a playlist.");
      setName(""); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Erro ao criar playlist."); }
    finally { setBusy(false); }
  }

  async function removeTrack(playlistId: string, trackId: string) {
    setBusy(true);
    try {
      const params = new URLSearchParams({ playlist_id: `eq.${playlistId}`, track_id: `eq.${trackId}` });
      const response = await supabaseUserFetch(`/rest/v1/music_user_playlist_tracks?${params.toString()}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Não foi possível remover a faixa.");
      setPlaylists((current) => current.map((list) => list.id === playlistId ? { ...list, tracks: list.tracks.filter((track) => track.id !== trackId) } : list));
    } catch (err) { setError(err instanceof Error ? err.message : "Erro ao remover faixa."); }
    finally { setBusy(false); }
  }

  async function removePlaylist(id: string) {
    if (!window.confirm("Excluir esta playlist? As músicas originais continuarão no catálogo.")) return;
    setBusy(true);
    try {
      const response = await supabaseUserFetch(`/rest/v1/music_user_playlists?id=eq.${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Não foi possível excluir a playlist.");
      setPlaylists((current) => current.filter((list) => list.id !== id));
    } catch (err) { setError(err instanceof Error ? err.message : "Erro ao excluir playlist."); }
    finally { setBusy(false); }
  }

  async function logout() { await signOut(); window.location.replace("/"); }
  const total = playlists.reduce((sum, list) => sum + list.tracks.length, 0);
  const favoriteTotal = savedTracks.length + savedAlbums.length + savedArtists.length;

  return <main className="mx-auto min-h-screen max-w-5xl px-4 pb-32 pt-24 text-foreground sm:px-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-[.2em] text-primary">Kivai Música</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">Minha biblioteca</h1><p className="mt-2 text-sm text-muted-foreground">{favoriteTotal} favoritos · {playlists.length} playlists · {total} músicas nas playlists</p></div>
      <div className="flex gap-2"><Button asChild variant="outline"><Link href="/">Explorar</Link></Button><Button variant="ghost" onClick={logout}><LogOut className="size-4" />Sair</Button></div>
    </div>
    <section className="mt-7 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-semibold">Favoritos</h2><p className="text-xs text-muted-foreground">Músicas, álbuns e artistas salvos com a estrela.</p></div><span className="text-xs text-muted-foreground">{favoriteTotal} itens</span></div>
      {loading ? <p className="mt-4 text-sm text-muted-foreground">Carregando favoritos...</p> : null}
      {!loading && !favoriteTotal ? <p className="mt-4 rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">Use a estrela nas músicas, álbuns e artistas para reuni-los aqui.</p> : null}
      {savedArtists.length ? <div className="mt-5"><h3 className="mb-3 text-sm font-semibold">Artistas</h3><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">{savedArtists.map((artist) => <article key={artist.id} className="flex min-w-0 items-center gap-2 rounded-xl border border-border p-2"><Link href={`${player.isStreamingHost ? "" : "/musica"}/${artist.slug}`} className="relative size-11 shrink-0 overflow-hidden rounded-full bg-muted">{artist.photo_url ? <Image src={artist.photo_url} alt="" fill sizes="44px" className="object-cover" /> : null}</Link><Link href={`${player.isStreamingHost ? "" : "/musica"}/${artist.slug}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:text-primary">{artist.name}</Link><MusicEntitySave kind="artist" entityId={artist.id} entityTitle={artist.name} compact onSavedChange={(saved) => { if (!saved) setSavedArtists((items) => items.filter((item) => item.id !== artist.id)); }} /></article>)}</div></div> : null}
      {savedAlbums.length ? <div className="mt-5"><h3 className="mb-3 text-sm font-semibold">Álbuns</h3><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">{savedAlbums.map((item) => <article key={item.id} className="flex min-w-0 items-center gap-2 rounded-xl border border-border p-2"><Link href={`${player.isStreamingHost ? "" : "/musica"}/${item.artist?.slug ?? ""}/${item.slug}`} className="relative size-11 shrink-0 overflow-hidden rounded-md bg-muted">{item.cover_url ? <Image src={item.cover_url} alt="" fill sizes="44px" className="object-cover" /> : null}</Link><div className="min-w-0 flex-1"><Link href={`${player.isStreamingHost ? "" : "/musica"}/${item.artist?.slug ?? ""}/${item.slug}`} className="block truncate text-sm font-medium hover:text-primary">{item.title}</Link><span className="block truncate text-xs text-muted-foreground">{item.artist?.name ?? "Álbum"}</span></div><MusicAlbumSave albumId={item.id} albumTitle={item.title} compact onSavedChange={(saved) => { if (!saved) setSavedAlbums((items) => items.filter((entry) => entry.id !== item.id)); }} /></article>)}</div></div> : null}
      {savedTracks.length ? <div className="mt-5"><h3 className="mb-3 text-sm font-semibold">Músicas</h3><ol className="divide-y divide-border">{savedTracks.map((item, index) => { const queue = savedTracks.map((saved) => ({ id: saved.id, slug: saved.slug, albumId: saved.album_id, title: saved.title, trackNumber: saved.track_number, durationSeconds: saved.duration_seconds, audioUrl: saved.audio_url, fullAudio: saved.full_audio, description: saved.description, status: saved.status, artistName: saved.album?.artist?.name ?? "Artista", albumTitle: saved.album?.title ?? "Álbum", coverUrl: saved.album?.cover_url ?? "" })); return <li key={item.id} className="flex min-w-0 items-center gap-3 py-3"><button type="button" aria-label={"Reproduzir " + item.title} onClick={() => player.play(queue, index)} className="rounded-full p-2 hover:bg-muted"><Play className="size-4" /></button><div className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{item.title}</span><p className="truncate text-xs text-muted-foreground">{item.album?.artist?.name ?? "Artista"} · {item.album?.title ?? "Álbum"}</p></div><div className="flex shrink-0 items-center gap-1"><MusicPlaylistAdd trackId={item.id} /><MusicTrackSave trackId={item.id} trackTitle={item.title} compact onSavedChange={(saved) => { if (!saved) setSavedTracks((items) => items.filter((entry) => entry.id !== item.id)); }} /></div></li>; })}</ol></div> : null}
    </section>
    <form onSubmit={create} className="mt-7 flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 sm:flex-row">
      <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nome da nova playlist" maxLength={60} aria-label="Nome da nova playlist" />
      <Button type="submit" disabled={busy || !name.trim()}><Plus className="size-4" />Criar playlist</Button>
    </form>
    {error ? <p role="alert" className="mt-4 rounded-lg border border-destructive/30 p-3 text-sm">{error}</p> : null}
    {loading ? <p className="mt-8 text-sm text-muted-foreground">Carregando biblioteca...</p> : null}
    {!loading && !playlists.length ? <section className="mt-8 rounded-2xl border border-dashed p-10 text-center"><h2 className="font-semibold">Sua primeira playlist começa aqui</h2><p className="mt-2 text-sm text-muted-foreground">Crie uma playlist e salve nela as faixas que deseja ouvir novamente.</p></section> : null}
    <div className="mt-7 space-y-5">
      {playlists.map((list) => {
        const queue = list.tracks.map((track) => ({
          id: track.id, slug: track.slug, albumId: track.album_id, title: track.title, trackNumber: track.track_number,
          durationSeconds: track.duration_seconds, audioUrl: track.audio_url, fullAudio: track.full_audio, description: track.description, status: track.status,
          artistName: track.album?.artist?.name ?? "Artista", albumTitle: track.album?.title ?? "Álbum",
          coverUrl: track.album?.cover_url ?? "",
        }));
        return <section key={list.id} className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-center justify-between gap-3 border-b border-border p-4 sm:p-5">
            <div className="min-w-0"><h2 className="truncate text-lg font-semibold">{list.name}</h2><p className="text-xs text-muted-foreground">{list.tracks.length} músicas</p></div>
            <div className="flex shrink-0 gap-1"><Button size="sm" variant="outline" disabled={!queue.length} onClick={() => player.play(queue, 0)}><Play className="size-4" />Tocar</Button><Button size="icon" variant="ghost" disabled={busy} aria-label="Excluir playlist" onClick={() => removePlaylist(list.id)}><Trash2 className="size-4" /></Button></div>
          </div>
          {list.tracks.length ? <ol className="divide-y divide-border">{list.tracks.map((track) => <li key={track.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
            <div className="relative size-10 shrink-0 overflow-hidden rounded-md bg-muted">{track.album?.cover_url ? <Image src={track.album.cover_url} alt="" fill sizes="40px" className="object-cover" /> : null}</div>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{track.title}</p><p className="truncate text-xs text-muted-foreground">{track.album?.artist?.name ?? "Artista"} · {track.album?.title ?? "Álbum"}</p></div>
            <Button size="icon" variant="ghost" disabled={busy} aria-label={`Remover ${track.title}`} onClick={() => removeTrack(list.id, track.id)}><Trash2 className="size-4" /></Button>
          </li>)}</ol> : <p className="p-5 text-sm text-muted-foreground">Playlist vazia. Adicione músicas usando “Adicionar à playlist” na lista de favoritos ou nas faixas dos álbuns.</p>}
        </section>;
      })}
    </div>
  </main>;
}
