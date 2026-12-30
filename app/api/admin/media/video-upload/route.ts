import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { assertAdminApi } from "@/lib/blog/auth";
import { apiError } from "@/lib/blog/api";
import { blogConfig } from "@/lib/blog/config";
import { supabaseStorage } from "@/lib/blog/supabase";

const allowedTypes = new Set(["video/mp4", "video/webm"]);
const maxSize = 100 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    await assertAdminApi();
    const body = await request.json() as { filename?: string; mimeType?: string; size?: number };
    if (!body.filename || !allowedTypes.has(body.mimeType ?? "")) throw new Error("Formato inválido. Use MP4 ou WebM.");
    if (!Number.isFinite(body.size) || (body.size ?? 0) <= 0 || (body.size ?? 0) > maxSize) throw new Error("O vídeo deve ter até 100 MB.");
    const extension = body.mimeType === "video/webm" ? "webm" : "mp4";
    const storagePath = `${new Date().getUTCFullYear()}/${randomUUID()}.${extension}`;
    const signedResponse = await supabaseStorage(`object/upload/sign/${blogConfig.storageBucket}/${storagePath}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-upsert": "false" },
      body: JSON.stringify({}),
    });
    const signed = await signedResponse.json() as { token?: string };
    if (!signed.token) throw new Error("O Supabase não retornou uma URL segura de upload.");
    const uploadUrl = `${blogConfig.supabaseUrl}/storage/v1/object/upload/sign/${blogConfig.storageBucket}/${storagePath}?token=${encodeURIComponent(signed.token)}`;
    return NextResponse.json({ uploadUrl, storagePath });
  } catch (error) {
    return apiError(error);
  }
}