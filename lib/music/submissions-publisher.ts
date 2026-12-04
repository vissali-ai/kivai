import { randomUUID } from "node:crypto";
import { blogConfig } from "@/lib/blog/config";
import { plainText } from "@/lib/blog/sanitize";
import { slugify } from "@/lib/blog/slug";
import { supabaseRest } from "@/lib/blog/supabase";
import { deleteMusicRecord, saveMusicAlbum, saveMusicArtist, saveMusicTrack } from "@/lib/music/repository";
import { copyR2Object, deleteR2Object, getR2PublicUrl, getR2SubmissionsBucket, headR2Object } from "@/lib/music/r2";

const musicUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const enc = encodeURIComponent;
function clean(value: unknown, max: number) {
  return plainText(String(value ?? "")).trim().slice(0, max);
}
type ExistingArtist = {
  id: string; name: string; slug: string; bio: string; photo_url: string; cover_url: string;
  genre_id: string | null; contact_whatsapp: string | null; contact_message: string | null;
  status: string; indexable: boolean; include_in_sitemap: boolean;
};

type SubmissionTrackPayload = {
 title?: unknown;
 fileName?: unknown;
 objectKey?: unknown;
 size?: unknown;
 contentType?: unknown;
 durationSeconds?: unknown;
};
type SubmissionPayload = {
 artistName?: unknown;
 bio?: unknown;
 artistPhotoKey?: unknown;
 albumTitle?: unknown;
 albumCoverKey?: unknown;
 genreId?: unknown;
 tracks?: unknown;
};

export async function publishMusicSubmission(submissionId: string, payloadInput: unknown) {
 if (!musicUuid.test(submissionId)) throw new Error("Envio inválido.");
 const submissions = await supabaseRest<Array<{
  id: string;
  status: string;
  payload: SubmissionPayload;
  published_artist_id: string | null;
  published_album_id: string | null;
 }>>(
  "music_submissions?select=id,status,payload,published_artist_id,published_album_id&id=eq." + enc(submissionId) + "&limit=1",
 );
 const submission = submissions[0];
 if (!submission) throw new Error("Envio não encontrado.");
 if (submission.status === "approved" && submission.published_album_id) {
  return { artistId: submission.published_artist_id, albumId: submission.published_album_id };
 }
 if (!["pending", "in_review", "changes_requested"].includes(submission.status)) {
  throw new Error("Este envio não está disponível para aprovação.");
 }

 const payload = (payloadInput && typeof payloadInput === "object" ? payloadInput : submission.payload) as SubmissionPayload;
 const artistName = clean(payload.artistName, 120);
 const bio = clean(payload.bio, 12000);
 const albumTitle = clean(payload.albumTitle, 160);
 const genreId = clean(payload.genreId, 64);
 if (!musicUuid.test(genreId)) throw new Error("Selecione um gênero musical válido antes de publicar.");
 const tracks = Array.isArray(payload.tracks) ? payload.tracks as SubmissionTrackPayload[] : [];
 if (artistName.length < 2 || albumTitle.length < 1 || !tracks.length || tracks.length > 20) {
  throw new Error("Informe artista, título do lançamento e ao menos uma faixa.");
 }
 const sourceBucket = getR2SubmissionsBucket();
 const destinationBucket = process.env.R2_BUCKET_NAME?.trim();
 if (!destinationBucket) throw new Error("O bucket público de música não está configurado.");
 const year = new Date().getUTCFullYear();
 const copiedKeys: string[] = [];
 let albumId = "";
 let newArtistId = "";
 let artistId = "";
 const sourceKeys: string[] = [];
 const extension = (key: string, fallback: string) => {
  const match = key.toLowerCase().match(/\.([a-z0-9]{2,5})$/);
  return match?.[1] ?? fallback;
 };
 const copyAsset = async (sourceKeyValue: unknown, prefix: string, fallbackExtension: string) => {
  const sourceKey = clean(sourceKeyValue, 500);
  if (!sourceKey) return "";
  if (!sourceKey.startsWith("pending/") || !sourceKey.includes("/" + submissionId + "/")) {
   throw new Error("Um dos arquivos deste envio possui uma referência inválida.");
  }
  if (!(await headR2Object(sourceKey, sourceBucket))) throw new Error("Um dos arquivos enviados não foi encontrado no armazenamento.");
  const ext = extension(sourceKey, fallbackExtension);
  const destinationKey = prefix + "/" + year + "/" + randomUUID() + "." + ext;
  await copyR2Object(sourceKey, destinationKey, sourceBucket, destinationBucket);
  copiedKeys.push(destinationKey);
  sourceKeys.push(sourceKey);
  return getR2PublicUrl(destinationKey);
 };

 try {
  const artistSlug = slugify(artistName);
  if (!artistSlug) throw new Error("Não foi possível gerar o endereço do artista.");
  const existingArtists = await supabaseRest<Array<ExistingArtist>>(
   "music_artists?select=*&slug=eq." + enc(artistSlug) + "&limit=1",
  );
  const existingArtist = existingArtists[0] ?? null;
  const photoUrl = await copyAsset(payload.artistPhotoKey, "artwork", "jpg");
  const coverUrl = await copyAsset(payload.albumCoverKey, "artwork", "jpg");

  if (existingArtist) {
   artistId = existingArtist.id;
  } else {
   const createdArtist = await saveMusicArtist({
    name: artistName,
    slug: artistSlug,
    bio,
    photoUrl,
    coverUrl: "",
    genreId,
    status: "draft",
    indexable: false,
    includeInSitemap: false,
   });
   artistId = createdArtist.id;
   newArtistId = createdArtist.id;
  }

  const baseAlbumSlug = slugify(albumTitle);
  if (!baseAlbumSlug) throw new Error("Título do lançamento inválido.");
  let albumSlug = baseAlbumSlug;
  let suffix = 2;
  while ((await supabaseRest<Array<{ id: string }>>(
   "music_albums?select=id&artist_id=eq." + enc(artistId) + "&slug=eq." + enc(albumSlug) + "&limit=1",
  )).length) {
   albumSlug = baseAlbumSlug + "-" + suffix;
   suffix += 1;
  }

  const album = await saveMusicAlbum({
   artistId,
   title: albumTitle,
   slug: albumSlug,
   description: "",
   coverUrl,
   releaseDate: new Date().toISOString().slice(0, 10),
   status: "draft",
   indexable: false,
   includeInSitemap: false,
   artistIds: [artistId],
   artistSlugs: { [artistId]: albumSlug },
  });
  albumId = album.id;

  const publishedTracks: Array<{ id: string; title: string; trackNumber: number; durationSeconds: number | null; audioUrl: string; slug: string }> = [];
  for (let index = 0; index < tracks.length; index += 1) {
   const track = tracks[index];
   const sourceKey = clean(track.objectKey, 500);
   const title = clean(track.title || track.fileName, 160).replace(/\.[^.]+$/, "") || ("Faixa " + (index + 1));
   if (!sourceKey.startsWith("pending/") || !sourceKey.includes("/" + submissionId + "/")) {
    throw new Error("Uma das faixas possui uma referência inválida.");
   }
   const audioUrl = await copyAsset(sourceKey, "tracks", "mp3");
   const savedTrack = await saveMusicTrack({
    albumId: album.id,
    title,
    trackNumber: index + 1,
    durationSeconds: Number(track.durationSeconds) > 0 ? Number(track.durationSeconds) : null,
    audioUrl,
    fullAudio: false,
    description: "",
    status: "draft",
   });
   publishedTracks.push({
    id: savedTrack.id,
    title: savedTrack.title,
    trackNumber: savedTrack.trackNumber,
    durationSeconds: savedTrack.durationSeconds,
    audioUrl: savedTrack.audioUrl,
    slug: savedTrack.slug,
   });
  }

  for (const track of publishedTracks) {
   await saveMusicTrack({
    id: track.id,
    albumId: album.id,
    title: track.title,
    slug: track.slug,
    trackNumber: track.trackNumber,
    durationSeconds: track.durationSeconds,
    audioUrl: track.audioUrl,
    fullAudio: false,
    description: "",
    status: "published",
   });
  }

  await saveMusicAlbum({
   id: album.id,
   artistId,
   title: albumTitle,
   slug: albumSlug,
   description: "",
   coverUrl,
   releaseDate: new Date().toISOString().slice(0, 10),
   status: "published",
   indexable: true,
   includeInSitemap: true,
   artistIds: [artistId],
   artistSlugs: { [artistId]: albumSlug },
  });

  if (existingArtist) {
   const nextBio = bio || existingArtist.bio;
   const nextPhoto = photoUrl || existingArtist.photo_url;
   if (artistName !== existingArtist.name || nextBio !== existingArtist.bio || nextPhoto !== existingArtist.photo_url || genreId !== existingArtist.genre_id) {
    await supabaseRest("music_artists?id=eq." + enc(existingArtist.id), {
     method: "PATCH",
     body: JSON.stringify({ name: artistName, bio: nextBio, photo_url: nextPhoto, genre_id: genreId, updated_at: new Date().toISOString() }),
    });
   }
   if (existingArtist.status !== "published") {
    await saveMusicArtist({
     id: existingArtist.id,
     name: artistName,
     slug: existingArtist.slug,
     bio: nextBio,
     photoUrl: nextPhoto,
     coverUrl: existingArtist.cover_url,
     genreId,
     contactWhatsapp: existingArtist.contact_whatsapp,
     contactMessage: existingArtist.contact_message,
     status: "published",
     indexable: existingArtist.indexable,
     includeInSitemap: existingArtist.include_in_sitemap,
    });
   }
  } else {
   await saveMusicArtist({
    id: artistId,
    name: artistName,
    slug: artistSlug,
    bio,
    photoUrl,
    coverUrl: "",
    genreId,
    status: "published",
    indexable: true,
    includeInSitemap: true,
   });
  }

  await supabaseRest("music_submissions?id=eq." + enc(submissionId), {
   method: "PATCH",
   body: JSON.stringify({
    status: "approved",
    payload,
    published_artist_id: artistId,
    published_album_id: album.id,
    reviewed_at: new Date().toISOString(),
    reviewed_by: blogConfig.adminEmail || "admin",
    updated_at: new Date().toISOString(),
   }),
  });
  await Promise.allSettled(sourceKeys.map(key => deleteR2Object(key, sourceBucket)));
  return { artistId, albumId: album.id };
 } catch (error) {
  if (albumId) await deleteMusicRecord("album", albumId).catch(() => undefined);
  if (newArtistId) await deleteMusicRecord("artist", newArtistId).catch(() => undefined);
  await Promise.allSettled(copiedKeys.map(key => deleteR2Object(key, destinationBucket)));
  throw error;
 }
}
