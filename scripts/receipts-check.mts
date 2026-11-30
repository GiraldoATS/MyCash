/**
 * CE-001 (local only): reads every image in samples/ with the real extractors
 * and prints what each one understood. Real receipts never leave this PC except
 * to Groq when GROQ_API_KEY is set (Zero Data Retention recommended).
 *
 *   pnpm receipts:check            (OCR + Groq if configured)
 *   pnpm receipts:check --ocr      (OCR only)
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { createGroqExtractor } from "../src/features/receipts/groq.ts";
import { createOcrExtractor } from "../src/features/receipts/ocr.ts";
import type { ReceiptExtractor } from "../src/features/receipts/types.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
const files = existsSync("samples") ? readdirSync("samples").filter((f) => MIME[extname(f).toLowerCase()]) : [];
if (files.length === 0) console.log("No hay imágenes en samples/.");

const extractors: ReceiptExtractor[] = [createOcrExtractor()];
if (process.env.GROQ_API_KEY && !process.argv.includes("--ocr")) {
  extractors.unshift(createGroqExtractor({ apiKey: process.env.GROQ_API_KEY, model: process.env.GROQ_VISION_MODEL || undefined }));
}

for (const file of files) {
  const image = new Uint8Array(readFileSync(join("samples", file)));
  for (const extractor of extractors) {
    const started = Date.now();
    try {
      const data = await extractor.extract(image, MIME[extname(file).toLowerCase()]);
      console.log(`\n${file} · ${extractor.engine} · ${Date.now() - started} ms`);
      console.log(data ?? "  (no pudo leerlo)");
    } catch (error) {
      console.log(`\n${file} · ${extractor.engine} · ERROR: ${error instanceof Error ? error.message.slice(0, 300) : error}`);
    }
  }
}
