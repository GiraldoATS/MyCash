import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseReceiptText } from "./templates";
import type { ReceiptExtractor } from "./types";

/**
 * Local fallback (no external AI): Tesseract OCR in Spanish + bank templates.
 * Language data is downloaded once from the public CDN and cached in the temp dir.
 */
export function createOcrExtractor(): ReceiptExtractor {
  return {
    engine: "ocr",
    async extract(image) {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("spa", 1, { cachePath: join(tmpdir(), "mycash-ocr") });
      try {
        const { data } = await worker.recognize(Buffer.from(image));
        return parseReceiptText(data.text);
      } finally {
        await worker.terminate();
      }
    },
  };
}
