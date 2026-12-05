import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { assertAdminApi } from "@/lib/blog/auth";
import { blogConfig } from "@/lib/blog/config";
import { plainText } from "@/lib/blog/sanitize";
import { supabaseRest } from "@/lib/blog/supabase";
import {
  createR2ReadUrl,
  createR2UploadUrl,
  getR2SubmissionsBucket,
} from "@/lib/music/r2";
import { publishMusicSubmission } from "@/lib/music/submissions-publisher";
import {
  MUSIC_SUBMISSION_MAX_IMAGE_SIZE,
  MUSIC_SUBMISSION_MAX_TRACKS,
} from "@/lib/music/submission-constants";

export const runtime = "nodejs";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type SubmissionTrack = {
  title?: unknown;
  fileName?: unknown;
  objectKey?: unknown;
  size?: unknown;
  contentType?: unknown;
  durationSeconds?: unknown;
  sourceUrl?: unknown;
};
type SubmissionPayload = {
  artistName?: unknown;
  bio?: unknown;
  genreId?: unknown;
  artistPhotoKey?: unknown;
  albumTitle?: unknown;
  albumCoverKey?: unknown;
  tracks?: unknown;
};

function clean(value: unknown, max: number) {
  return plainText(String(value ?? "")).trim().slice(0, max);
}
function normalizedPayload(value: unknown, submissionId: string) {
  if (!value || typeof value !== "object") throw new Error("Dados do envio inválidos.");
  const payload = value as SubmissionPayload;
  const safeKey = (input: unknown) => {
    const key = clean(input, 500);
    if (!key) return "";
    if (!key.startsWith("pending/") || !key.includes("/" + submissionId + "/")) {
      throw new Error("Um dos arquivos possui uma referência inválida.");
    }
    return key;
  };
  if (!Array.isArray(payload.tracks) || payload.tracks.length < 1 || payload.tracks.length > MUSIC_SUBMISSION_MAX_TRACKS) {
    throw new Error("O envio precisa conter ao menos uma faixa.");
  }
  const tracks = (payload.tracks as SubmissionTrack[]).map((track, index) => {
    const objectKey = safeKey(track.objectKey);
    const sourceUrl = clean(track.sourceUrl, 2048);
    if (sourceUrl) {
      try {
        const parsed = new URL(sourceUrl);
        if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
      } catch {
        throw new Error("O link de origem de uma faixa é inválido.");
      }
    }
    if (!objectKey && !sourceUrl) throw new Error("Uma faixa precisa ter um arquivo MP3 ou um link de origem.");
    return {
      title: clean(track.title || track.fileName, 160).replace(/\.[^.]+$/, "") || ("Faixa " + (index + 1)),
      fileName: clean(track.fileName, 180),
      objectKey,
      size: Math.max(0, Math.floor(Number(track.size) || 0)),
      contentType: objectKey ? "audio/mpeg" : "",
      durationSeconds: Number(track.durationSeconds) > 0 ? Math.floor(Number(track.durationSeconds)) : null,
      sourceUrl,
    };
  });
  return {
    artistName: clean(payload.artistName, 120),
    bio: clean(payload.bio, 12000),
    genreId: clean(payload.genreId, 64),
    artistPhotoKey: safeKey(payload.artistPhotoKey),
    albumTitle: clean(payload.albumTitle, 160),
    albumCoverKey: safeKey(payload.albumCoverKey),
    tracks,
  };
}
function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "Não foi possível processar a moderação.";
  const status = message === "Não autorizado." ? 401 : message.startsWith("Supabase (") || message.startsWith("R2 (") ? 500 : 400;
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET() {
  try {
    await assertAdminApi();
    const rows = await supabaseRest<Array<{
      id: string;
      user_id: string;
      status: string;
      payload: SubmissionPayload;
      original_payload: unknown;
      terms_version: string;
      terms_accepted_at: string;
      review_note: string;
      reviewed_by: string;
      reviewed_at: string | null;
      published_artist_id: string | null;
      published_album_id: string | null;
      created_at: string;
      updated_at: string;
    }>>(
      "music_submissions?select=id,user_id,status,payload,original_payload,terms_version,terms_accepted_at,review_note,reviewed_by,reviewed_at,published_artist_id,published_album_id,created_at,updated_at&status=neq.uploading&order=created_at.desc&limit=100",
    );
    const bucket = getR2SubmissionsBucket();
    const submissions = await Promise.all(rows.map(async row => {
      const payload = row.payload ?? {};
      const tracks = Array.isArray(payload.tracks) ? payload.tracks as SubmissionTrack[] : [];
      const [artistPhotoUrl, albumCoverUrl, trackPreviews] = await Promise.all([
        payload.artistPhotoKey && row.status !== "approved" ? createR2ReadUrl(String(payload.artistPhotoKey), bucket) : Promise.resolve(""),
        payload.albumCoverKey && row.status !== "approved" ? createR2ReadUrl(String(payload.albumCoverKey), bucket) : Promise.resolve(""),
        Promise.all(tracks.map(track => track.objectKey && row.status !== "approved"
          ? createR2ReadUrl(String(track.objectKey), bucket)
          : Promise.resolve(""))),
      ]);
      return {
        ...row,
        preview: {
          artistPhotoUrl,
          albumCoverUrl,
          trackUrls: trackPreviews,
        },
      };
    }));
    return NextResponse.json({ submissions }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    await assertAdminApi();
    const body = await request.json() as {
      action?: unknown;
      submissionId?: unknown;
      fileName?: unknown;
      contentType?: unknown;
      size?: unknown;
      trackIndex?: unknown;
      payload?: unknown;
    };
    const action = String(body.action ?? "");
    const submissionId = String(body.submissionId ?? "");
    if (!uuid.test(submissionId)) throw new Error("Envio inválido.");

    if (action === "upload-image") {
      const contentType = clean(body.contentType, 80).toLowerCase();
      const fileName = clean(body.fileName, 180);
      const size = Math.floor(Number(body.size));
      if (!fileName || !["image/jpeg", "image/png", "image/webp"].includes(contentType) ||
          !Number.isFinite(size) || size < 1 || size > MUSIC_SUBMISSION_MAX_IMAGE_SIZE) {
        throw new Error("Envie uma imagem JPG, PNG ou WebP de até 8 MB.");
      }
      const existing = await supabaseRest<Array<{ id: string; status: string }>>(
        "music_submissions?select=id,status&id=eq." + encodeURIComponent(submissionId) + "&limit=1",
      );
      if (!existing[0] || ["approved", "rejected"].includes(existing[0].status)) throw new Error("Este envio não aceita novos arquivos.");
      const extension = contentType === "image/jpeg" ? "jpg" : contentType.split("/")[1];
      const key = "pending/admin/" + submissionId + "/" + randomUUID() + "." + extension;
      const uploadUrl = createR2UploadUrl(key, contentType, getR2SubmissionsBucket());
      return NextResponse.json({ key, uploadUrl, previewUrl: createR2ReadUrl(key, getR2SubmissionsBucket()) }, { headers: { "Cache-Control": "private, no-store" } });
    }

    if (action === "upload-track") {
      const fileName = clean(body.fileName, 180);
      const size = Math.floor(Number(body.size));
      if (!fileName.toLowerCase().endsWith(".mp3") || !Number.isFinite(size) || size < 1 || size > 100 * 1024 * 1024) {
        throw new Error("Envie um arquivo MP3 de até 100 MB.");
      }
      const existing = await supabaseRest<Array<{ id: string; status: string }>>(
        "music_submissions?select=id,status&id=eq." + encodeURIComponent(submissionId) + "&limit=1",
      );
      if (!existing[0] || ["approved", "rejected"].includes(existing[0].status)) throw new Error("Este envio não aceita novos arquivos.");
      const key = "pending/admin/" + submissionId + "/" + randomUUID() + ".mp3";
      const uploadUrl = createR2UploadUrl(key, "audio/mpeg", getR2SubmissionsBucket());
      return NextResponse.json({ key, uploadUrl, previewUrl: createR2ReadUrl(key, getR2SubmissionsBucket()) }, { headers: { "Cache-Control": "private, no-store" } });
    }

    if (action === "approve") {
      const payload = normalizedPayload(body.payload, submissionId);
      if (payload.tracks.some(track => !track.objectKey)) throw new Error("Antes de aprovar, envie os arquivos MP3 das faixas que chegaram por link.");
      if (!uuid.test(payload.genreId)) throw new Error("Selecione o gênero musical antes de aprovar.");
      const availableGenres = await supabaseRest<Array<{ id: string }>>("music_genres?select=id&id=eq." + encodeURIComponent(payload.genreId) + "&status=eq.published&limit=1");
      if (!availableGenres[0]) throw new Error("O gênero selecionado não está publicado. Escolha um gênero ativo.");
      if (payload.artistName.length < 2 || payload.albumTitle.length < 1) {
        throw new Error("Informe o nome artístico e o título do lançamento antes de aprovar.");
      }
      const result = await publishMusicSubmission(submissionId, payload);
      return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "private, no-store" } });
    }

    throw new Error("Ação inválida.");
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await assertAdminApi();
    const body = await request.json() as {
      submissionId?: unknown;
      status?: unknown;
      payload?: unknown;
      reviewNote?: unknown;
    };
    const submissionId = String(body.submissionId ?? "");
    const status = String(body.status ?? "in_review");
    if (!uuid.test(submissionId) || !["pending", "in_review", "changes_requested", "rejected"].includes(status)) {
      throw new Error("Envio ou situação inválidos.");
    }
    const payload = normalizedPayload(body.payload, submissionId);
    if (payload.artistName.length < 2) throw new Error("Informe o nome do artista ou da banda.");
    const rows = await supabaseRest<Array<{ id: string; status: string }>>(
      "music_submissions?select=id,status&id=eq." + encodeURIComponent(submissionId) + "&limit=1",
    );
    if (!rows[0] || rows[0].status === "approved") throw new Error("Este envio não pode mais ser alterado.");
    const saved = await supabaseRest<Array<{ id: string; status: string; updated_at: string }>>(
      "music_submissions?id=eq." + encodeURIComponent(submissionId),
      {
        method: "PATCH",
        body: JSON.stringify({
          payload,
          status,
          review_note: clean(body.reviewNote, 1200),
          reviewed_by: blogConfig.adminEmail || "admin",
          reviewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }),
      },
    );
    return NextResponse.json({ submission: saved[0] ?? null }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await assertAdminApi();
    const body = await request.json() as { submissionId?: unknown };
    const submissionId = String(body.submissionId ?? "");
    if (!uuid.test(submissionId)) throw new Error("Envio inválido.");
    const existing = await supabaseRest<Array<{ id: string }>>(
      "music_submissions?select=id&id=eq." + encodeURIComponent(submissionId) + "&limit=1",
    );
    if (!existing[0]) throw new Error("Registro de envio não encontrado.");
    await supabaseRest("music_submissions?id=eq." + encodeURIComponent(submissionId), { method: "DELETE" });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
