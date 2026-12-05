import { randomUUID } from "node:crypto";
import { authenticateBillingUser } from "@/lib/auth/authenticated-billing-user";
import { supabaseRest } from "@/lib/blog/supabase";
import { plainText } from "@/lib/blog/sanitize";
import {
  createR2UploadUrl,
  deleteR2Object,
  getR2SubmissionsBucket,
  headR2Object,
} from "@/lib/music/r2";
import {
  MUSIC_SUBMISSION_MAX_IMAGE_SIZE,
  MUSIC_SUBMISSION_MAX_TOTAL_SIZE,
  MUSIC_SUBMISSION_MAX_TRACKS,
  MUSIC_SUBMISSION_MAX_TRACK_SIZE,
  MUSIC_SUBMISSION_TERMS_VERSION,
} from "@/lib/music/submission-constants";

export const runtime = "nodejs";

type UploadFile = { fileName?: unknown; size?: unknown; contentType?: unknown; durationSeconds?: unknown };
type StoredTrack = { title: string; fileName: string; objectKey: string; size: number; contentType: string; durationSeconds: number | null; sourceUrl?: string };
type SubmissionPayload = {
  artistName: string;
  bio: string;
  artistPhotoKey: string;
  albumTitle: string;
  albumCoverKey: string;
  genreId: string;
  tracks: StoredTrack[];
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function clean(value: unknown, max: number) {
  return plainText(String(value ?? "")).trim().slice(0, max);
}
function extensionForMime(mime: string) {
  return mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "mp3";
}
function fileDetails(value: unknown, kind: "audio" | "image") {
  if (!value || typeof value !== "object") throw new Error("Arquivo inválido.");
  const file = value as UploadFile;
  const fileName = clean(file.fileName, 180);
  const size = Math.floor(Number(file.size));
  const contentType = clean(file.contentType, 80).toLowerCase();
  const allowed = kind === "audio" ? ["audio/mpeg", "audio/mp3"] : ["image/jpeg", "image/png", "image/webp"];
  const max = kind === "audio" ? MUSIC_SUBMISSION_MAX_TRACK_SIZE : MUSIC_SUBMISSION_MAX_IMAGE_SIZE;
  if (!fileName || (kind === "audio" && !fileName.toLowerCase().endsWith(".mp3")) || !Number.isFinite(size) || size < 1 || size > max || !allowed.includes(contentType)) {
    throw new Error(kind === "audio" ? "Envie arquivos MP3 de até 100 MB." : "Envie imagens JPG, PNG ou WebP de até 8 MB.");
  }
  return {
    fileName,
    size,
    contentType: kind === "audio" ? "audio/mpeg" : contentType,
    durationSeconds: kind === "audio" && Number(file.durationSeconds) > 0 ? Math.floor(Number(file.durationSeconds)) : null,
  };
}
function keysFromPayload(payload: SubmissionPayload) {
  return [
    payload.artistPhotoKey,
    payload.albumCoverKey,
    ...payload.tracks.map(track => track.objectKey),
  ].filter(Boolean);
}
function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "Não foi possível processar o envio.";
  const status = message === "UNAUTHORIZED" ? 401 : message.startsWith("Supabase (") || message.startsWith("R2 (") ? 500 : 400;
  return Response.json({ error: status === 401 ? "Entre na sua conta para enviar músicas." : message }, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  try {
    const user = await authenticateBillingUser(request);
    const body = await request.json() as {
      artistName?: unknown;
      bio?: unknown;
      genreId?: unknown;
      tracks?: unknown;
      artistPhoto?: unknown;
      albumCover?: unknown;
      termsAccepted?: unknown;
      termsVersion?: unknown;
      sourceLink?: unknown;
    };
    const artistName = clean(body.artistName, 120);
    const genreId = clean(body.genreId, 64);
    if (!uuid.test(genreId)) throw new Error("Selecione um gênero musical válido.");
    const availableGenres = await supabaseRest<Array<{ id: string }>>("music_genres?select=id&id=eq." + encodeURIComponent(genreId) + "&status=eq.published&limit=1");
    if (!availableGenres[0]) throw new Error("O gênero selecionado não está mais disponível. Atualize a página e escolha outro.");
    if (artistName.length < 2) throw new Error("Informe o nome do artista ou da banda.");
    if (body.termsAccepted !== true || body.termsVersion !== MUSIC_SUBMISSION_TERMS_VERSION) {
      throw new Error("É necessário aceitar os termos de envio.");
    }
    const sourceLink = clean(body.sourceLink, 2048);
    let normalizedSourceLink = "";
    if (sourceLink) {
      try {
        const parsed = new URL(sourceLink);
        if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
        normalizedSourceLink = parsed.toString();
      } catch {
        throw new Error("Informe um link válido começando com https:// ou http://.");
      }
    }
    if (normalizedSourceLink && Array.isArray(body.tracks) && body.tracks.length) {
      throw new Error("Escolha apenas uma opção: arquivo MP3 ou link.");
    }
    if (!normalizedSourceLink && (!Array.isArray(body.tracks) || body.tracks.length < 1 || body.tracks.length > MUSIC_SUBMISSION_MAX_TRACKS)) {
      throw new Error("Selecione músicas em MP3 ou informe um link.");
    }

    const audioFiles = normalizedSourceLink ? [] : (body.tracks as unknown[]).map(item => fileDetails(item, "audio"));
    const photo = body.artistPhoto ? fileDetails(body.artistPhoto, "image") : null;
    const cover = body.albumCover ? fileDetails(body.albumCover, "image") : null;
    const totalSize = audioFiles.reduce((sum, file) => sum + file.size, 0) + (photo?.size ?? 0) + (cover?.size ?? 0);
    if (totalSize > MUSIC_SUBMISSION_MAX_TOTAL_SIZE) throw new Error("O envio não pode ultrapassar 500 MB no total.");

    const submissionId = randomUUID();
    const bucket = getR2SubmissionsBucket();
    const makeKey = (fileName: string, contentType: string) => {
      const extension = extensionForMime(contentType);
      const safeName = fileName.toLowerCase().replace(/\.[^.]+$/, "").replace(/[^a-z0-9.-]+/g, "-").replace(/-+/g, "-").slice(-60);
      return "pending/" + user.id + "/" + submissionId + "/" + randomUUID() + "-" + (safeName || "arquivo") + "." + extension;
    };

    const artistPhotoKey = photo ? makeKey(photo.fileName, photo.contentType) : "";
    const albumCoverKey = cover ? makeKey(cover.fileName, cover.contentType) : "";
    const tracks: StoredTrack[] = normalizedSourceLink
      ? [{
          title: "Música enviada por link",
          fileName: "Link enviado pelo usuário",
          objectKey: "",
          size: 0,
          contentType: "",
          durationSeconds: null,
          sourceUrl: normalizedSourceLink,
        }]
      : audioFiles.map(file => {
          const title = file.fileName.replace(/\.[^.]+$/, "").replace(/^\d+[\s._-]*/, "").trim();
          return {
            title: clean(title || file.fileName, 160),
            fileName: file.fileName,
            objectKey: makeKey(file.fileName, file.contentType),
            size: file.size,
            contentType: file.contentType,
            durationSeconds: file.durationSeconds,
          };
        });
    const payload: SubmissionPayload = {
      artistName,
      bio: clean(body.bio, 12000),
      genreId,
      artistPhotoKey,
      albumTitle: "",
      albumCoverKey,
      tracks,
    };

    await supabaseRest("music_submissions", {
      method: "POST",
      body: JSON.stringify({
        id: submissionId,
        user_id: user.id,
        status: "uploading",
        payload,
        original_payload: payload,
        terms_version: MUSIC_SUBMISSION_TERMS_VERSION,
        terms_accepted_at: new Date().toISOString(),
      }),
    });

    const uploads: Array<{ key: string; uploadUrl: string; fileName: string }> = [];
    if (photo && artistPhotoKey) uploads.push({ key: artistPhotoKey, uploadUrl: createR2UploadUrl(artistPhotoKey, photo.contentType, bucket), fileName: photo.fileName });
    if (cover && albumCoverKey) uploads.push({ key: albumCoverKey, uploadUrl: createR2UploadUrl(albumCoverKey, cover.contentType, bucket), fileName: cover.fileName });
    for (let index = 0; index < tracks.length; index += 1) {
      const track = tracks[index];
      // Faixas enviadas por link não possuem objeto no R2 e não devem gerar URL de upload.
      if (!track.objectKey) continue;
      uploads.push({ key: track.objectKey, uploadUrl: createR2UploadUrl(track.objectKey, track.contentType, bucket), fileName: track.fileName });
    }
    return Response.json({ submissionId, uploads }, {
      status: 201,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await authenticateBillingUser(request);
    const body = await request.json() as { submissionId?: unknown };
    const submissionId = String(body.submissionId ?? "");
    if (!uuid.test(submissionId)) throw new Error("Envio inválido.");
    const rows = await supabaseRest<Array<{ id: string; status: string; payload: SubmissionPayload }>>(
      "music_submissions?select=id,status,payload&id=eq." + encodeURIComponent(submissionId) +
      "&user_id=eq." + encodeURIComponent(user.id) + "&limit=1",
    );
    const submission = rows[0];
    if (!submission || submission.status !== "uploading") throw new Error("Envio não encontrado ou já finalizado.");
    const bucket = getR2SubmissionsBucket();
    const keys = keysFromPayload(submission.payload);
    if (!submission.payload.tracks?.length) throw new Error("Adicione ao menos uma música ou um link.");
    if (keys.length && !(await Promise.all(keys.map(key => headR2Object(key, bucket)))).every(Boolean)) {
      throw new Error("Ainda há arquivos que não terminaram de subir. Tente novamente.");
    }
    await supabaseRest("music_submissions?id=eq." + encodeURIComponent(submissionId), {
      method: "PATCH",
      body: JSON.stringify({ status: "pending", updated_at: new Date().toISOString() }),
    });
    return Response.json({ ok: true, status: "pending" }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await authenticateBillingUser(request);
    const body = await request.json() as { submissionId?: unknown };
    const submissionId = String(body.submissionId ?? "");
    if (!uuid.test(submissionId)) throw new Error("Envio inválido.");
    const rows = await supabaseRest<Array<{ id: string; status: string; payload: SubmissionPayload }>>(
      "music_submissions?select=id,status,payload&id=eq." + encodeURIComponent(submissionId) +
      "&user_id=eq." + encodeURIComponent(user.id) + "&limit=1",
    );
    const submission = rows[0];
    if (!submission || submission.status !== "uploading") throw new Error("Não foi possível cancelar este envio.");
    const bucket = getR2SubmissionsBucket();
    await Promise.allSettled(keysFromPayload(submission.payload).map(key => deleteR2Object(key, bucket)));
    await supabaseRest("music_submissions?id=eq." + encodeURIComponent(submissionId), {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
    return Response.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
