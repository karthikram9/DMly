import { z } from "zod";
import { env } from "@/lib/env";

const EMBEDDING_DIMENSIONS = 768;
const GEMINI_EMBEDDING_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent";

const geminiEmbeddingResponseSchema = z.object({
  embedding: z.object({
    values: z.array(z.number()),
  }),
});

const geminiErrorResponseSchema = z.object({
  error: z
    .object({
      message: z.string().optional(),
    })
    .optional(),
});

/**
 * Splits text into overlapping chunks on paragraph, sentence, or word boundaries.
 */
export function chunkText(
  text: string,
  maxChars = 500,
  overlap = 80
): string[] {
  const normalized = text.trim().replace(/\r\n/g, "\n");
  if (!normalized) {
    return [];
  }

  if (normalized.length <= maxChars) {
    return [normalized];
  }

  const safeOverlap = Math.min(Math.max(0, overlap), Math.floor(maxChars / 2));
  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    const candidateEnd = Math.min(start + maxChars, normalized.length);
    let splitEnd = candidateEnd;

    if (candidateEnd < normalized.length) {
      const minBoundary = start + Math.floor(maxChars * 0.5);
      const window = normalized.slice(start, candidateEnd);
      const boundaryMarkers = ["\n\n", "\n", ". ", "? ", "! ", " "];

      for (const marker of boundaryMarkers) {
        const relativeIdx = window.lastIndexOf(marker);
        const absoluteIdx = start + relativeIdx + marker.length;
        if (relativeIdx !== -1 && absoluteIdx > minBoundary) {
          splitEnd = absoluteIdx;
          break;
        }
      }
    }

    const chunk = normalized.slice(start, splitEnd).trim();
    if (chunk.length > 0) {
      chunks.push(chunk);
    }

    if (splitEnd >= normalized.length) {
      break;
    }

    start = Math.max(splitEnd - safeOverlap, start + 1);
    while (start < normalized.length && /\s/.test(normalized[start] ?? "")) {
      start += 1;
    }
  }

  return chunks;
}

/**
 * Generates a 768-dimensional embedding vector via Gemini's embedding API.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("Cannot generate embedding for empty text.");
  }

  if (!env.LLM_API_KEY || env.LLM_API_KEY === "replace-with-llm-api-key") {
    throw new Error(
      "LLM_API_KEY is not configured. Set a valid Gemini API key in .env."
    );
  }

  const url = `${GEMINI_EMBEDDING_ENDPOINT}?key=${encodeURIComponent(env.LLM_API_KEY)}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "models/gemini-embedding-001",
      content: {
        parts: [{ text: trimmed }],
      },
      outputDimensionality: EMBEDDING_DIMENSIONS,
    }),
  });

  if (!response.ok) {
    let errorDetail = `HTTP ${response.status}`;
    try {
      const parsedErr = geminiErrorResponseSchema.safeParse(
        await response.json()
      );
      if (parsedErr.success && parsedErr.data.error?.message) {
        errorDetail = parsedErr.data.error.message;
      }
    } catch {
      // Ignore JSON parse failure on error body.
    }
    throw new Error(`Gemini embedding request failed: ${errorDetail}`);
  }

  const parsed = geminiEmbeddingResponseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error("Unexpected response shape from Gemini embedding API.");
  }

  const values = parsed.data.embedding.values;
  if (values.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Expected ${EMBEDDING_DIMENSIONS}-dimensional embedding, received ${values.length}.`
    );
  }

  return values;
}
