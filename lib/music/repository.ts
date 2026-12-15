import "server-only";
import { cache } from "react";
import { randomUUID } from "node:crypto";
import { assertAdminApi } from "@/lib/blog/auth";
import { blogConfig } from "@/lib/blog/config";
import { supabaseRest, supabaseStorage } from "@/lib/blog/supabase";
import { plainText } from "@/lib/blog/sanitize";
import { slugify } from "@/lib/blog/slug";
import type { MusicAlbum, MusicArtist, MusicCatalog, MusicGenre, MusicTrack } from "@/lib/music/types";
import { createR2UploadUrl, deleteR2Object, getR2PublicUrl, r2ObjectKeyFromPublicUrl } from "@/lib/music/r2";

type ArtistRow = { id:string;slug:string;name:string;bio:string;photo_url:string;cover_url:string;contact_whatsapp:string;contact_message:string;status:MusicArtist["status"];indexable:boolean;include_in_sitemap:boolean;updated_at:string };
type AlbumRow = { id:string;artist_id:string;artist_name?:string;artist_slug?:string;slug:string;title:string;description:string;cover_url:string;release_date:string|null;release_type?:"ep"|"music";published_at?:string|null;created_at?:string;status:MusicAlbum["status"];indexable:boolean;include_in_sitemap:boolean;weekly_highlight_order?:number|null;updated_at:string };
type TrackRow = { id:string;slug:string;album_id:string;title:string;track_number:number;duration_seconds:number|null;audio_url:string;full_audio:boolean;description:string;play_count:number;is_starting_track?:boolean;status:MusicTrack["status"] };
type GenreRow = { id:string;name:string;slug:string;description:string;image_url:string;status:MusicGenre["status"];created_at:string;updated_at:string };
const mapArtist=(r:ArtistRow & {genre_id?:string|null}):MusicArtist=>({id:r.id,slug:r.slug,name:r.name,bio:r.bio,photoUrl:r.photo_url,coverUrl:r.cover_url,genreId:r.genre_id??null,contactWhatsapp:r.contact_whatsapp,contactMessage:r.contact_message,status:r.status,indexable:r.indexable,includeInSitemap:r.include_in_sitemap,updatedAt:r.updated_at});
const mapGenre=(r:GenreRow):MusicGenre=>({id:r.id,name:r.name,slug:r.slug,description:r.description,imageUrl:r.image_url,status:r.status,createdAt:r.created_at,updatedAt:r.updated_at});
const mapAlbum=(r:AlbumRow):MusicAlbum=>({id:r.id,artistId:r.artist_id,artistName:r.artist_name,artistSlug:r.artist_slug,slug:r.slug,title:r.title,description:r.description,coverUrl:r.cover_url,releaseDate:r.release_date,releaseType:r.release_type==="ep"?"ep":"music",publishedAt:r.published_at??r.created_at??null,status:r.status,indexable:r.indexable,includeInSitemap:r.include_in_sitemap,weeklyHighlightOrder:r.weekly_highlight_order??null,updatedAt:r.updated_at});
const mapTrack=(r:TrackRow):MusicTrack=>({id:r.id,slug:r.slug,albumId:r.album_id,title:r.title,trackNumber:r.track_number,durationSeconds:r.duration_seconds,audioUrl:r.audio_url,fullAudio:r.full_audio,description:r.description,playCount:Number(r.play_count??0),isStartingTrack:Boolean(r.is_starting_track),status:r.status});
const enc=encodeURIComponent;
const PUBLIC_MUSIC_READ = { allowMissingConfig: true, next: { revalidate: 120 } } as const;
type AlbumArtistRow = { album_id: string; artist_id: string; artist_slug: string; artist?: { id: string; name: string; slug: string } };
async function listAlbumArtistLinks(albumIds: string[]) {
 if(!albumIds.length)return [] as AlbumArtistRow[];
 return supabaseRest<AlbumArtistRow[]>(`music_album_artists?select=album_id,artist_id,artist_slug,artist:music_artists(id,name,slug)&album_id=in.(${albumIds.map(enc).join(",")})`,PUBLIC_MUSIC_READ);
}
function attachAlbumArtists<T extends MusicAlbum>(album:T, links:AlbumArtistRow[]) {
 const matching=links.filter(link=>link.album_id===album.id);
 const artists=matching.map(link=>link.artist).filter((item):item is {id:string;name:string;slug:string}=>Boolean(item));
 const ids=[...new Set([album.artistId,...matching.map(link=>link.artist_id)])];
 return {...album,artistIds:ids,artists,artistNames:artists.map(item=>item.name),artistSlugs:Object.fromEntries(matching.map(link=>[link.artist_id,link.artist_slug]))};
}
async function syncAlbumArtists(albumId:string, artistIds:unknown, artistSlugs:unknown, fallbackArtistId:string, fallbackSlug:string) {
 const selected=Array.isArray(artistIds)?artistIds.map(value=>clean(value,64)).filter(Boolean):[];
 const ids=[...new Set([fallbackArtistId,...selected])];
 if(!ids.length)throw new Error("Selecione pelo menos um artista para o álbum.");
 const slugs=artistSlugs&&typeof artistSlugs==="object"&&!Array.isArray(artistSlugs)?artistSlugs as Record<string,unknown>:{};
 const rows=ids.map(artist_id=>({album_id:albumId,artist_id,artist_slug:slugify(clean(slugs[artist_id]||(artist_id===fallbackArtistId?fallbackSlug:""),160))}));
 if(rows.some(row=>!row.artist_slug))throw new Error("Informe uma URL para cada artista participante.");
 if(new Set(rows.map(row=>row.artist_slug)).size!==rows.length)throw new Error("Cada artista precisa ter uma URL diferente para este álbum.");
 await supabaseRest(`music_album_artists?album_id=eq.${enc(albumId)}`,{method:"DELETE"});
 await supabaseRest("music_album_artists",{method:"POST",body:JSON.stringify(rows)});
}

async function syncArtistAlbums(artistId: string, artistSlug: string, requestedAlbumIds: unknown) {
 const selectedIds = Array.isArray(requestedAlbumIds)
  ? [...new Set(requestedAlbumIds.map(value => clean(value, 64)).filter(Boolean))]
  : [];
 const [primaryAlbums, currentLinks] = await Promise.all([
  supabaseRest<Array<{id:string;slug:string;artist_id:string}>>(
   `music_albums?select=id,slug,artist_id&artist_id=eq.${enc(artistId)}`,
  ),
  supabaseRest<Array<{album_id:string;artist_slug:string}>>(
   `music_album_artists?select=album_id,artist_slug&artist_id=eq.${enc(artistId)}`,
  ),
 ]);
 const targetIds = new Set([...selectedIds, ...primaryAlbums.map(album => album.id)]);
 const albumRows = targetIds.size
  ? await supabaseRest<Array<{id:string;slug:string;artist_id:string}>>(
     `music_albums?select=id,slug,artist_id&id=in.(${[...targetIds].map(enc).join(",")})`,
    )
  : [];
 if (albumRows.length !== targetIds.size) throw new Error("Um ou mais álbuns selecionados não foram encontrados.");
 const currentByAlbum = new Map(currentLinks.map(link => [link.album_id, link.artist_slug]));
 const removedIds = currentLinks.map(link => link.album_id).filter(albumId => !targetIds.has(albumId));
 if (removedIds.length) {
  await supabaseRest(
   `music_album_artists?artist_id=eq.${enc(artistId)}&album_id=in.(${removedIds.map(enc).join(",")})`,
   { method: "DELETE" },
  );
 }
 const missing = albumRows.filter(album => !currentByAlbum.has(album.id));
 if (!missing.length) return;
 const remainingLinks = await supabaseRest<Array<{artist_slug:string}>>(
  `music_album_artists?select=artist_slug&artist_id=eq.${enc(artistId)}`,
 );
 const usedSlugs = new Set(remainingLinks.map(link => link.artist_slug));
 const rows = missing.map(album => {
  const base = slugify(`${album.slug}-${artistSlug}`) || slugify(album.slug);
  let candidate = base;
  let suffix = 2;
  while (!candidate || usedSlugs.has(candidate)) candidate = `${base}-${suffix++}`;
  usedSlugs.add(candidate);
  return { album_id: album.id, artist_id: artistId, artist_slug: candidate };
 });
 await supabaseRest("music_album_artists", { method: "POST", body: JSON.stringify(rows) });
}

async function ensureAlbumArtistLink(albumId: string, artistId: string, albumSlug: string) {
 const existing = await supabaseRest<Array<{album_id:string;artist_slug:string}>>(
  `music_album_artists?select=album_id,artist_slug&album_id=eq.${enc(albumId)}&artist_id=eq.${enc(artistId)}&limit=1`,
 );
 if (existing.length) return;
 const [artistRows, links] = await Promise.all([
  supabaseRest<Array<{slug:string}>>(`music_artists?select=slug&id=eq.${enc(artistId)}&limit=1`),
  supabaseRest<Array<{artist_slug:string}>>(`music_album_artists?select=artist_slug&artist_id=eq.${enc(artistId)}`),
 ]);
 const artistSlug = artistRows[0]?.slug ?? artistId;
 const usedSlugs = new Set(links.map(link => link.artist_slug));
 const base = slugify(albumSlug) || "album";
 let candidate = base;
 let suffix = 2;
 while (usedSlugs.has(candidate)) candidate = `${base}-${slugify(artistSlug)}-${suffix++}`;
 await supabaseRest("music_album_artists", {
  method: "POST",
  body: JSON.stringify({ album_id: albumId, artist_id: artistId, artist_slug: candidate }),
 });
}

export async function listMusicArtists(includeDrafts=false) { const q=includeDrafts?"music_artists?select=*&order=name.asc":"music_artists?select=*&status=eq.published&order=name.asc"; return (await supabaseRest<Array<ArtistRow & {genre_id?:string|null}>>(q,includeDrafts?{allowMissingConfig:true}:PUBLIC_MUSIC_READ)).map(mapArtist); }
export async function listMusicGenres(includeDrafts=false):Promise<MusicGenre[]> { const q=includeDrafts?"music_genres?select=*&order=name.asc":"music_genres?select=*&status=eq.published&order=name.asc"; return (await supabaseRest<GenreRow[]>(q,includeDrafts?{allowMissingConfig:true}:PUBLIC_MUSIC_READ)).map(mapGenre); }
export async function getMusicGenreBySlug(slug:string) { const genres=await listMusicGenres(); const genre=genres.find(item=>item.slug===slug); if(!genre)return null; const catalog=await listMusicCatalog(); return {genre,artists:catalog.filter(item=>item.artist.genreId===genre.id)}; }
export async function listMusicCatalog():Promise<MusicCatalog[]> {
 // O catálogo público de música não pode depender do cadastro editorial do CMS.
 // A publicação é controlada pelos status de artistas, álbuns e faixas.
 const artists=await listMusicArtists(); if(!artists.length)return [];
 const albums=(await supabaseRest<AlbumRow[]>(`music_albums?select=*,artist:music_artists!music_albums_artist_id_fkey(name,slug)&artist_id=in.(${artists.map(a=>a.id).join(",")})&status=eq.published&order=created_at.desc,title.asc`,PUBLIC_MUSIC_READ)).map(r=>{const artist=(r as AlbumRow & {artist?:{name:string;slug:string}}).artist;return mapAlbum({...r,artist_name:artist?.name,artist_slug:artist?.slug});});
 const links=await listAlbumArtistLinks(albums.map(album=>album.id));
 const enriched=albums.map(album=>attachAlbumArtists(album,links));
 const tracks=albums.length?(await supabaseRest<TrackRow[]>(`music_tracks?select=*&album_id=in.(${albums.map(a=>a.id).join(",")})&status=eq.published&order=track_number.asc`,PUBLIC_MUSIC_READ)).map(mapTrack):[];
 return artists.map(artist=>({artist,albums:enriched.filter(album=>(album.artistIds??[album.artistId]).includes(artist.id)).map(album=>({...album,slug:album.artistSlugs?.[artist.id]??album.slug,tracks:tracks.filter(t=>t.albumId===album.id)}))}));
}
async function getMusicCatalogByArtistUncached(slug:string):Promise<MusicCatalog|null> {
 const artistRows=await supabaseRest<Array<ArtistRow & {genre_id?:string|null}>>(
  `music_artists?select=*&slug=eq.${enc(slug)}&status=eq.published&limit=1`,
  PUBLIC_MUSIC_READ,
 );
 const artistRow=artistRows[0];
 if(!artistRow)return null;
 const artist=mapArtist(artistRow);
 const links=await supabaseRest<Array<{album_id:string}>>(`music_album_artists?select=album_id&artist_id=eq.${enc(artist.id)}`,PUBLIC_MUSIC_READ);
 const linkedIds=links.map(link=>link.album_id);
 const albumRows=linkedIds.length?await supabaseRest<AlbumRow[]>(`music_albums?select=*&id=in.(${linkedIds.map(enc).join(",")})&status=eq.published&order=created_at.desc,title.asc`,PUBLIC_MUSIC_READ):[];
 const artistLinks=await listAlbumArtistLinks(albumRows.map(row=>row.id));
 const albums=albumRows.map(row=>{const album=attachAlbumArtists(mapAlbum(row),artistLinks);return {...album,slug:album.artistSlugs?.[artist.id]??album.slug};});
 const tracks=albums.length
  ? (await supabaseRest<TrackRow[]>(
     `music_tracks?select=*&album_id=in.(${albums.map(album=>album.id).join(",")})&status=eq.published&order=track_number.asc`,
     PUBLIC_MUSIC_READ,
    )).map(mapTrack)
  : [];
 return {artist,albums:albums.map(album=>({...album,tracks:tracks.filter(track=>track.albumId===album.id)}))};
}
export const getMusicCatalogByArtist = cache(getMusicCatalogByArtistUncached);

async function getMusicAlbumUncached(artistSlug:string,albumSlug:string) {
 const artistRows=await supabaseRest<Array<ArtistRow & {genre_id?:string|null}>>(
  `music_artists?select=*&slug=eq.${enc(artistSlug)}&status=eq.published&limit=1`,
  PUBLIC_MUSIC_READ,
 );
 const artistRow=artistRows[0];
 if(!artistRow)return null;
 const artist=mapArtist(artistRow);
 const membership=await supabaseRest<Array<{album_id:string;artist_slug:string}>>(`music_album_artists?select=album_id,artist_slug,album:music_albums!inner(status)&artist_id=eq.${enc(artist.id)}&artist_slug=eq.${enc(albumSlug)}&album.status=eq.published&limit=1`,PUBLIC_MUSIC_READ);
 const albumRows=membership.length?await supabaseRest<AlbumRow[]>(`music_albums?select=*&id=eq.${enc(membership[0].album_id)}&status=eq.published&limit=1`,PUBLIC_MUSIC_READ):[];
 const albumRow=albumRows[0];
 if(!albumRow)return null;
 const trackRows=await supabaseRest<TrackRow[]>(
  `music_tracks?select=*&album_id=eq.${enc(albumRow.id)}&status=eq.published&order=track_number.asc`,
  PUBLIC_MUSIC_READ,
 );
 const links=await listAlbumArtistLinks([albumRow.id]);
 const album={...attachAlbumArtists(mapAlbum(albumRow),links),slug:membership[0].artist_slug,tracks:trackRows.map(mapTrack)};
 return {artist,album};
}
export const getMusicAlbum = cache(getMusicAlbumUncached);

async function getMusicTrackUncached(artistSlug:string,albumSlug:string,trackSlug:string) {
 const result=await getMusicAlbum(artistSlug,albumSlug);
 if(!result)return null;
 const track=result.album.tracks.find(item=>item.slug===trackSlug);
 return track?{...result,track}:null;
}
export const getMusicTrack = cache(getMusicTrackUncached);

export async function listAdminMusicCatalog() {
 const [artists,albums,tracks,genres]=await Promise.all([supabaseRest<Array<ArtistRow & {genre_id?:string|null}>>("music_artists?select=*&order=created_at.desc"),supabaseRest<AlbumRow[]>("music_albums?select=*&order=created_at.desc"),supabaseRest<TrackRow[]>("music_tracks?select=*&order=track_number.asc"),supabaseRest<GenreRow[]>("music_genres?select=*&order=name.asc")]);
 const links=await listAlbumArtistLinks(albums.map(album=>album.id));
 return {artists:artists.map(mapArtist),albums:albums.map(album=>attachAlbumArtists(mapAlbum(album),links)),tracks:tracks.map(mapTrack),genres:genres.map(mapGenre)};
}
function clean(value:unknown,max:number){return plainText(String(value??"")).trim().slice(0,max);}
function cleanStatus(value:unknown):MusicArtist["status"]{return ["draft","published","archived"].includes(String(value))?value as MusicArtist["status"]:"draft";}
export async function saveMusicArtist(input:Record<string,unknown>) {
 const id=clean(input.id,64);const name=clean(input.name,120);const slug=slugify(clean(input.slug||name,120));if(name.length<2||!slug)throw new Error("Informe nome e slug válidos.");
 const status=cleanStatus(input.status);const indexable=status==="published"&&Boolean(input.indexable);const include=status==="published"&&indexable&&Boolean(input.includeInSitemap);
 const genreId=clean(input.genreId,64)||null;
 const body={slug,name,bio:String(input.bio??"").slice(0,12000),photo_url:clean(input.photoUrl,1000),cover_url:clean(input.coverUrl,1000),genre_id:genreId,contact_whatsapp:clean(input.contactWhatsapp,40),contact_message:clean(input.contactMessage,500),status,indexable,include_in_sitemap:include,published_at:status==="published"?new Date().toISOString():null};
 const rows=await supabaseRest<ArtistRow[]>(id?`music_artists?id=eq.${enc(id)}`:"music_artists",{method:id?"PATCH":"POST",body:JSON.stringify(body)});const saved=mapArtist(rows[0]);if(Array.isArray(input.albumIds))await syncArtistAlbums(saved.id,saved.slug,input.albumIds);return saved;
}
export async function saveMusicAlbum(input:Record<string,unknown>) {
 const id=clean(input.id,64),artistId=clean(input.artistId,64),title=clean(input.title,160),slug=slugify(clean(input.slug||title,160));if(!artistId||title.length<2||!slug)throw new Error("Informe artista, título e slug válidos.");
 const status=cleanStatus(input.status),indexable=status==="published"&&Boolean(input.indexable),include=status==="published"&&indexable&&Boolean(input.includeInSitemap);
 const existing=id?await supabaseRest<Array<{published_at:string|null;weekly_highlight_order:number|null}>>(`music_albums?select=published_at,weekly_highlight_order&id=eq.${enc(id)}`):[];
 const publishedAt=status==="published"?(existing[0]?.published_at??new Date().toISOString()):null;
 const weeklyHighlightOrder:number|null=status==="published"?(existing[0]?.weekly_highlight_order??null):null;
 const body={artist_id:artistId,slug,title,description:String(input.description??"").slice(0,8000),cover_url:clean(input.coverUrl,1000),release_date:clean(input.releaseDate,10)||null,release_type:input.releaseType==="ep"?"ep":"music",status,indexable,include_in_sitemap:include,published_at:publishedAt,weekly_highlight_order:weeklyHighlightOrder};
 const rows=await supabaseRest<AlbumRow[]>(id?`music_albums?id=eq.${enc(id)}`:"music_albums",{method:id?"PATCH":"POST",body:JSON.stringify(body)});
 const saved=mapAlbum(rows[0]);
 if(Array.isArray(input.artistIds)) await syncAlbumArtists(saved.id,input.artistIds,input.artistSlugs,artistId,slug);
 else await ensureAlbumArtistLink(saved.id,artistId,slug);
 return {...saved,artistIds:[artistId]};
}
export async function setMusicAlbumWeeklyHighlight(id:string, selected:boolean) {
 if(!musicUuid.test(id))throw new Error("Identificador inválido.");
 const current=await supabaseRest<Array<{id:string;status:MusicAlbum["status"];weekly_highlight_order:number|null}>>(
  `music_albums?select=id,status,weekly_highlight_order&id=eq.${enc(id)}&limit=1`,
 );
 const album=current[0];
 if(!album)throw new Error("Álbum não encontrado.");
 if(!selected){await supabaseRest(`music_albums?id=eq.${enc(id)}`,{method:"PATCH",body:JSON.stringify({weekly_highlight_order:null})});return {selected:false,order:null};}
 if(album.status!=="published")throw new Error("Publique o álbum antes de selecioná-lo como Destaque da Semana.");
 if(album.weekly_highlight_order!==null)return {selected:true,order:album.weekly_highlight_order};
 const occupiedRows=await supabaseRest<Array<{weekly_highlight_order:number}>>("music_albums?select=weekly_highlight_order&weekly_highlight_order=not.is.null&order=weekly_highlight_order.asc");
 const occupied=new Set(occupiedRows.map(row=>Number(row.weekly_highlight_order)));
 const order=Array.from({length:14},(_,index)=>index+1).find(position=>!occupied.has(position));
 if(!order)throw new Error("Os 14 espaços de Destaque da Semana já estão ocupados.");
 await supabaseRest(`music_albums?id=eq.${enc(id)}`,{method:"PATCH",body:JSON.stringify({weekly_highlight_order:order})});
 return {selected:true,order};
}

export async function setMusicTrackStarting(id:string, selected:boolean) {
 if(!musicUuid.test(id))throw new Error("Identificador inválido.");
 const rows=await supabaseRest<Array<{id:string;status:MusicTrack["status"];audio_url:string;is_starting_track:boolean}>>(
  `music_tracks?select=id,status,audio_url,is_starting_track&id=eq.${enc(id)}&limit=1`,
 );
 const track=rows[0];
 if(!track)throw new Error("Faixa não encontrada.");
 if(selected&&(track.status!=="published"||!track.audio_url))throw new Error("Publique a faixa e confirme o arquivo de áudio antes de selecioná-la.");
 if(!selected){await supabaseRest(`music_tracks?id=eq.${enc(id)}`,{method:"PATCH",body:JSON.stringify({is_starting_track:false})});return {selected:false};}
 if(track.is_starting_track)return {selected:true};
 await supabaseRest("music_tracks?is_starting_track=eq.true",{method:"PATCH",body:JSON.stringify({is_starting_track:false})});
 await supabaseRest(`music_tracks?id=eq.${enc(id)}`,{method:"PATCH",body:JSON.stringify({is_starting_track:true})});
 return {selected:true};
}

export async function saveMusicGenre(input:Record<string,unknown>) {
 const id=clean(input.id,64),name=clean(input.name,80),slug=slugify(clean(input.slug||name,80));
 if(name.length<2||!slug)throw new Error("Informe nome e slug válidos para o estilo.");
 const status=cleanStatus(input.status);
 const body={name,slug,description:String(input.description??"").slice(0,1200),image_url:clean(input.imageUrl,1000),status};
 const path=id ? "music_genres?id=eq."+enc(id) : "music_genres";
 const rows=await supabaseRest<GenreRow[]>(path,{method:id?"PATCH":"POST",body:JSON.stringify(body)});
 return mapGenre(rows[0]);
}
export async function deleteMusicGenre(id:string) {
 if(!musicUuid.test(id))throw new Error("Identificador inválido.");
 await supabaseRest("music_genres?id=eq."+enc(id),{method:"DELETE"});
 return {ok:true};
}
export async function saveMusicTrack(input:Record<string,unknown>) {
 const id=clean(input.id,64),albumId=clean(input.albumId,64),title=clean(input.title,160),trackNumber=Math.max(1,Math.floor(Number(input.trackNumber)||1)),audioUrl=clean(input.audioUrl,1200);if(!albumId||title.length<1||!audioUrl)throw new Error("Informe álbum, título e arquivo de áudio.");
 const status=cleanStatus(input.status);let slug=slugify(clean(input.slug||title,160));if(!slug)throw new Error("Informe um título válido para gerar a URL da música.");
 const conflicts=await supabaseRest<Array<{id:string}>>(`music_tracks?select=id&album_id=eq.${enc(albumId)}&slug=eq.${enc(slug)}${id?`&id=neq.${enc(id)}`:""}`);
 if(conflicts.length){let suffix=2;const base=slug;while((await supabaseRest<Array<{id:string}>>(`music_tracks?select=id&album_id=eq.${enc(albumId)}&slug=eq.${enc(`${base}-${suffix}`)}${id?`&id=neq.${enc(id)}`:""}`)).length)suffix++;slug=`${base}-${suffix}`;}
 let restoredPlayCount=0;
 if(!id){
  const albums=await supabaseRest<Array<{slug:string;artist:{slug:string}|null}>>(`music_albums?select=slug,artist:music_artists!music_albums_artist_id_fkey!inner(slug)&id=eq.${enc(albumId)}&limit=1`);
  const album=albums[0];
  if(album?.artist?.slug){
   const titleKey=title.toLowerCase().trim().replace(/\s+/g," ");
   const history=await supabaseRest<Array<{track_number:number;play_count:number}>>(
    `music_track_play_history?select=track_number,play_count&artist_slug=eq.${enc(album.artist.slug)}&album_slug=eq.${enc(album.slug)}&track_title_key=eq.${enc(titleKey)}&order=track_number.asc`,
   );
   const match=history.find(row=>Number(row.track_number)===trackNumber)??(history.length===1?history[0]:undefined);
   restoredPlayCount=Math.max(0,Math.floor(Number(match?.play_count)||0));
  }
 }
 const body={album_id:albumId,slug,title,track_number:trackNumber,duration_seconds:Math.max(0,Math.floor(Number(input.durationSeconds)||0))||null,audio_url:audioUrl,full_audio:input.fullAudio===true||input.fullAudio==="true",description:String(input.description??"").slice(0,8000),status,...(!id?{play_count:restoredPlayCount}:{})};
 const rows=await supabaseRest<TrackRow[]>(id?`music_tracks?id=eq.${enc(id)}`:"music_tracks",{method:id?"PATCH":"POST",body:JSON.stringify(body)});return mapTrack(rows[0]);
}

const musicUuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function musicObjectPath(value:string) {
 if(!value)return null;
 try {
  const url=new URL(value),base=new URL(blogConfig.supabaseUrl);
  const prefix="/storage/v1/object/public/music-media/";
  if(url.origin!==base.origin||!url.pathname.startsWith(prefix)||url.search||url.hash)return null;
  const path=url.pathname.slice(prefix.length).split("/").map(decodeURIComponent);
  if(!path.length||path.some(part=>!part||part==="."||part===".."||part.includes("\\")))return null;
  return path.join("/");
 } catch { return null; }
}
async function removeMusicObjects(urls:string[]) {
 const paths=[...new Set(urls.map(musicObjectPath).filter((path):path is string=>Boolean(path)))];
 const r2Keys=[...new Set(urls.map(r2ObjectKeyFromPublicUrl).filter((key):key is string=>Boolean(key)))];
 let removedFiles=0,failedFiles=0;
 for(let i=0;i<paths.length;i+=10){
  const results=await Promise.allSettled(paths.slice(i,i+10).map(path=>supabaseStorage(`object/music-media/${path.split("/").map(encodeURIComponent).join("/")}`,{method:"DELETE"})));
  removedFiles+=results.filter(result=>result.status==="fulfilled").length;
  failedFiles+=results.filter(result=>result.status==="rejected").length;
 }
 for(let i=0;i<r2Keys.length;i+=10){
  const results=await Promise.allSettled(r2Keys.slice(i,i+10).map(key => deleteR2Object(key)));
  removedFiles+=results.filter(result=>result.status==="fulfilled").length;
  failedFiles+=results.filter(result=>result.status==="rejected").length;
 }
 return {removedFiles,failedFiles};
}
export async function deleteMusicRecord(kind:string,id:string) {
 if(!musicUuid.test(id))throw new Error("Identificador inválido.");
 const encodedId=enc(id);let assetUrls:string[]=[];let deletePath="";let linkedSubmissionIds:string[]=[];
 if(kind==="track"){
  const rows=await supabaseRest<Array<{id:string;audio_url:string}>>(`music_tracks?select=id,audio_url&id=eq.${encodedId}`);
  if(!rows.length)throw new Error("Faixa não encontrada.");
  assetUrls=[rows[0].audio_url];deletePath=`music_tracks?id=eq.${encodedId}`;
 }else if(kind==="album"){
  const rows=await supabaseRest<Array<{id:string;cover_url:string}>>(`music_albums?select=id,cover_url&id=eq.${encodedId}`);
  if(!rows.length)throw new Error("Álbum não encontrado.");
  const tracks=await supabaseRest<Array<{audio_url:string}>>(`music_tracks?select=audio_url&album_id=eq.${encodedId}`);
  assetUrls=[rows[0].cover_url,...tracks.map(track=>track.audio_url)];deletePath=`music_albums?id=eq.${encodedId}`;
 }else if(kind==="artist"){
  const rows=await supabaseRest<Array<{id:string;photo_url:string;cover_url:string}>>(`music_artists?select=id,photo_url,cover_url&id=eq.${encodedId}`);
  if(!rows.length)throw new Error("Artista não encontrado.");
  const albums=await supabaseRest<Array<{id:string;cover_url:string}>>(`music_albums?select=id,cover_url&artist_id=eq.${encodedId}`);
  const tracks=albums.length?await supabaseRest<Array<{audio_url:string}>>(`music_tracks?select=audio_url&album_id=in.(${albums.map(album=>album.id).join(",")})`):[];
  const linked=await supabaseRest<Array<{id:string}>>(`music_submissions?select=id&published_artist_id=eq.${encodedId}`);
  linkedSubmissionIds=linked.map(row=>row.id);
  assetUrls=[rows[0].photo_url,rows[0].cover_url,...albums.map(album=>album.cover_url),...tracks.map(track=>track.audio_url)];
  const albumIds=albums.map(album=>album.id);
  if(albumIds.length){
   await supabaseRest(`music_tracks?album_id=in.(${albumIds.map(id=>enc(id)).join(",")})`,{method:"DELETE"});
   await supabaseRest(`music_albums?id=in.(${albumIds.map(id=>enc(id)).join(",")})`,{method:"DELETE"});
  }
  deletePath=`music_artists?id=eq.${encodedId}`;
 }else throw new Error("Tipo de cadastro inválido.");
 await supabaseRest(deletePath,{method:"DELETE"});
 if(linkedSubmissionIds.length)await supabaseRest(`music_submissions?id=in.(${linkedSubmissionIds.map(id=>enc(id)).join(",")})`,{method:"DELETE"});
 const cleanup=await removeMusicObjects(assetUrls);
 return {ok:true,...cleanup,removedSubmissionLogs:linkedSubmissionIds.length};
}
export async function createMusicUploadUrl(kind:string,mime:string,size:number) {
 await assertAdminApi();const isAudio=kind==="audio";const allowed=isAudio?["audio/mpeg","audio/mp3"]:["image/jpeg","image/png","image/webp"];
 const max=isAudio?100*1024*1024:8*1024*1024;if(!allowed.includes(mime))throw new Error(isAudio?"Envie um arquivo MP3.":"Envie JPG, PNG ou WebP.");if(!Number.isFinite(size)||size<1||size>max)throw new Error(`O arquivo deve ter até ${Math.round(max/1024/1024)} MB.`);
 const ext=isAudio?"mp3":mime.split("/")[1].replace("jpeg","jpg"),path=`${isAudio?"tracks":"artwork"}/${new Date().getUTCFullYear()}/${randomUUID()}.${ext}`;
 if(isAudio) return {uploadUrl:createR2UploadUrl(path,mime),publicUrl:getR2PublicUrl(path)};
 const response=await supabaseStorage(`object/upload/sign/music-media/${path}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({upsert:false})});const data=await response.json() as {token?:string};if(!data.token)throw new Error("Não foi possível preparar o upload.");
 return {uploadUrl:`${blogConfig.supabaseUrl}/storage/v1/object/upload/sign/music-media/${path}?token=${encodeURIComponent(data.token)}`,publicUrl:`${blogConfig.supabaseUrl}/storage/v1/object/public/music-media/${path}`};
}

export type MusicAlbumListingItem = MusicAlbum & {
  artist: Pick<MusicArtist, "name" | "slug">;
  tracks?: MusicTrack[];
};

export async function listMusicAlbumsPage(page = 1, pageSize = 15): Promise<{
  albums: MusicAlbumListingItem[];
  page: number;
  hasPrevious: boolean;
  hasNext: boolean;
}> {
  const safePage = Math.max(1, Math.floor(page) || 1);
  const safePageSize = Math.min(50, Math.max(1, Math.floor(pageSize) || 15));
  const start = (safePage - 1) * safePageSize;
  const end = start + safePageSize;
  const [rows, artists] = await Promise.all([
    supabaseRest<Array<AlbumRow & {
      artist: { name: string; slug: string; status: string };
    }>>(
      "music_albums?select=*,artist:music_artists!music_albums_artist_id_fkey!inner(name,slug,status)" +
      "&status=eq.published&artist.status=eq.published" +
      "&order=published_at.desc.nullslast,created_at.desc,id.desc",
      { headers: { Range: "0-999", "Range-Unit": "items" } },
    ),
    listMusicArtists(),
  ]);

  const links = await listAlbumArtistLinks(rows.map(row => row.id));
  const artistById = new Map(artists.map(artist => [artist.id, artist]));
  const expanded: MusicAlbumListingItem[] = [];

  for (const row of rows) {
    const album = mapAlbum({
      ...row,
      artist_name: row.artist.name,
      artist_slug: row.artist.slug,
    });
    const linked = attachAlbumArtists(album, links);
    const participantIds = linked.artistIds ?? [album.artistId];

    for (const artistId of participantIds) {
      const artist = artistById.get(artistId);
      if (!artist) continue;
      expanded.push({
        ...album,
        slug: linked.artistSlugs?.[artistId] ?? album.slug,
        artist: { name: artist.name, slug: artist.slug },
      });
    }
  }

  const albums = expanded.slice(start, end);
  return {
    albums,
    page: safePage,
    hasPrevious: safePage > 1,
    hasNext: expanded.length > end,
  };
}

export async function listWeeklyHighlightAlbums(limit = 14): Promise<MusicAlbumListingItem[]> {
  const safeLimit = Math.max(1, Math.min(14, Math.floor(limit) || 14));
  const rows = await supabaseRest<Array<AlbumRow & {
    artist: { name: string; slug: string; status: string };
  }>>(
    "music_albums?select=*,artist:music_artists!music_albums_artist_id_fkey!inner(name,slug,status)" +
    "&status=eq.published&artist.status=eq.published&weekly_highlight_order=not.is.null&order=weekly_highlight_order.asc",
    { headers: { Range: `0-${safeLimit - 1}`, "Range-Unit": "items" } },
  );
  const albums = rows.slice(0, safeLimit).map(row => ({
    ...mapAlbum({ ...row, artist_name: row.artist.name, artist_slug: row.artist.slug }),
    artist: { name: row.artist.name, slug: row.artist.slug },
  }));
  if (!albums.length) return albums;
  const trackRows = await supabaseRest<TrackRow[]>(
    `music_tracks?select=*&album_id=in.(${albums.map(album => enc(album.id)).join(",")})&status=eq.published&order=track_number.asc`,
    { allowMissingConfig: true },
  );
  const tracks = trackRows.map(mapTrack);
  return albums.map(album => ({
    ...album,
    tracks: tracks.filter(track => track.albumId === album.id),
  }));
}

export async function listRecentMusicAlbums(limit = 8): Promise<MusicAlbumListingItem[]> {
  const safeLimit = Math.max(1, Math.min(90, Math.floor(limit) || 8));
  const rows = await supabaseRest<Array<AlbumRow & {
    artist: { name: string; slug: string; status: string };
  }>>(
    "music_albums?select=*,artist:music_artists!music_albums_artist_id_fkey!inner(name,slug,status)" +
    "&status=eq.published&artist.status=eq.published" +
    "&order=published_at.desc.nullslast,created_at.desc,id.desc",
    { headers: { Range: `0-${safeLimit - 1}`, "Range-Unit": "items" } },
  );
  const albums = rows.slice(0, safeLimit).map(row => ({
    ...mapAlbum({
      ...row,
      artist_name: row.artist.name,
      artist_slug: row.artist.slug,
    }),
    artist: { name: row.artist.name, slug: row.artist.slug },
  }));
  return albums;
}
