import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { telegramEnv } from "@/lib/env.server";
import { getCurrentUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

const MAX_BYTES = 10 * 1024 * 1024;

/**
 * HU-4.4 / RF-003: streams the receipt image from Telegram on demand.
 * The bot token never reaches the browser and the image is never stored.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("No autorizado", { status: 401 });

  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new NextResponse("No encontrado", { status: 404 });

  // RLS: another user's id simply returns no row.
  const supabase = await createClient();
  const { data } = await supabase.from("transactions").select("receipt_file_id").eq("id", id.data).maybeSingle();
  if (!data?.receipt_file_id) return new NextResponse("No encontrado", { status: 404 });

  try {
    const env = telegramEnv();
    const root = env.TELEGRAM_API_ROOT ?? "https://api.telegram.org";
    const meta = await fetch(`${root}/bot${env.TELEGRAM_BOT_TOKEN}/getFile`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ file_id: data.receipt_file_id }),
      signal: AbortSignal.timeout(10_000),
    }).then((r) => r.json() as Promise<{ ok: boolean; result?: { file_path?: string } }>);
    if (!meta.ok || !meta.result?.file_path) throw new Error("getFile failed");

    const file = await fetch(`${root}/file/bot${env.TELEGRAM_BOT_TOKEN}/${meta.result.file_path}`, {
      signal: AbortSignal.timeout(15_000),
    });
    if (!file.ok) throw new Error(`download ${file.status}`);
    const bytes = await file.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) throw new Error("too large");

    const ext = meta.result.file_path.split(".").pop()?.toLowerCase();
    const type = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
    return new NextResponse(bytes, {
      headers: { "content-type": type, "cache-control": "private, no-store", "x-content-type-options": "nosniff" },
    });
  } catch (error) {
    console.error("receipt proxy", error instanceof Error ? error.message : error);
    return new NextResponse("No se pudo cargar el comprobante", { status: 502 });
  }
}
