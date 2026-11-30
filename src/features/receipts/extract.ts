import type { Engine, ReceiptData, ReceiptExtractor } from "./types";

export type ExtractionResult = { data: ReceiptData; engine: Engine } | { data: null; engine: Engine | "none" };

/**
 * Tries each extractor in order (CE-004). A provider error (429, timeout, …)
 * falls through to the next one; a clean "not a receipt" also lets the
 * fallback try, since OCR + templates may still succeed.
 */
export async function extractReceipt(
  extractors: ReceiptExtractor[],
  image: Uint8Array,
  mime: string,
  log: (message: string) => void = () => undefined,
): Promise<ExtractionResult> {
  let lastEngine: Engine | "none" = "none";
  for (const extractor of extractors) {
    lastEngine = extractor.engine;
    try {
      const data = await extractor.extract(image, mime);
      if (data) return { data, engine: extractor.engine };
      log(`${extractor.engine}: not a receipt`);
    } catch (error) {
      log(`${extractor.engine} failed: ${error instanceof Error ? error.message.slice(0, 200) : String(error)}`);
    }
  }
  return { data: null, engine: lastEngine };
}
