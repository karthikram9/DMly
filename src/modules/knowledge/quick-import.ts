import { z } from "zod";
import { knowledgeChunks, policies, products } from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";
import { env } from "@/lib/env";
import { chunkText, generateEmbedding } from "./embeddings";
import {
  extractedKnowledgeSchema,
  type ExtractedKnowledge,
} from "./quick-import.schema";

const GEMINI_GENERATE_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

const geminiGenerateResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z
              .array(
                z.object({
                  text: z.string().optional(),
                })
              )
              .optional(),
          })
          .optional(),
      })
    )
    .optional(),
});

const geminiErrorSchema = z.object({
  error: z
    .object({
      message: z.string().optional(),
    })
    .optional(),
});

export interface CommitImportResult {
  productsImported: number;
  policiesImported: number;
  faqChunksImported: number;
}

/**
 * Uses Gemini to extract structured products, policies, and FAQs from raw
 * business copy (Instagram bio, WhatsApp catalog, menu, or website text).
 */
export async function extractKnowledgeFromText(
  rawText: string
): Promise<ExtractedKnowledge> {
  if (!env.LLM_API_KEY || env.LLM_API_KEY === "replace-with-llm-api-key") {
    throw new Error(
      "LLM_API_KEY is not configured. Set a valid Gemini API key in .env."
    );
  }

  const prompt = [
    "Extract structured e-commerce knowledge from the following business text.",
    "Return ONLY valid JSON matching this exact shape:",
    "{",
    '  "products": [{ "name": string, "priceCents": integer, "currency": string, "variants": string[], "ingredientsOrSpecs": string | null, "description": string | null }],',
    '  "policies": [{ "type": "shipping" | "refund" | "promo" | "guardrail", "title": string, "content": string }],',
    '  "faqs": [{ "title": string, "content": string }]',
    "}",
    "Rules:",
    "- Convert prices to integer minor units (priceCents), e.g., ₹299 -> 29900, $15.50 -> 1550. If no price is stated, use 0.",
    '- Default currency to "INR" if ₹/Rs is used or unspecified.',
    "- Only extract facts present in the text; do not invent products or prices.",
    "",
    "Business text:",
    rawText,
  ].join("\n");

  const url = `${GEMINI_GENERATE_ENDPOINT}?key=${encodeURIComponent(env.LLM_API_KEY)}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    }),
  });

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const parsedErr = geminiErrorSchema.safeParse(await response.json());
      if (parsedErr.success && parsedErr.data.error?.message) {
        detail = parsedErr.data.error.message;
      }
    } catch {
      // Ignore JSON parse failure on error payload.
    }
    throw new Error(`Gemini extraction failed: ${detail}`);
  }

  const parsedResponse = geminiGenerateResponseSchema.safeParse(
    await response.json()
  );
  const rawJsonText =
    parsedResponse.success
      ? parsedResponse.data.candidates?.[0]?.content?.parts?.[0]?.text
      : undefined;

  if (!rawJsonText) {
    throw new Error("Gemini returned an empty extraction response.");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJsonText);
  } catch {
    throw new Error("Gemini returned invalid JSON during extraction.");
  }

  return extractedKnowledgeSchema.parse(parsedJson);
}

/**
 * Commits user-reviewed extracted products, policies, and FAQs inside a
 * tenant-scoped transaction. FAQ embeddings are generated before the transaction.
 */
export async function commitExtractedKnowledge(
  businessId: string,
  data: ExtractedKnowledge
): Promise<CommitImportResult> {
  const preparedFaqRows: {
    title: string;
    content: string;
    embedding: number[];
  }[] = [];

  for (const faq of data.faqs) {
    const chunks = chunkText(faq.content);
    for (let index = 0; index < chunks.length; index += 1) {
      const chunkContent = chunks[index];
      const chunkTitle =
        chunks.length > 1
          ? `${faq.title} (Part ${index + 1}/${chunks.length})`
          : faq.title;
      const embedding = await generateEmbedding(
        `${chunkTitle}\n\n${chunkContent}`
      );
      preparedFaqRows.push({
        title: chunkTitle,
        content: chunkContent,
        embedding,
      });
    }
  }

  return withTenant(businessId, async (tx) => {
    if (data.products.length > 0) {
      await tx.insert(products).values(
        data.products.map((product) => ({
          businessId,
          name: product.name,
          description: product.description ?? null,
          priceCents: product.priceCents,
          currency: product.currency,
          variants: product.variants,
          ingredientsOrSpecs: product.ingredientsOrSpecs ?? null,
          inStock: true,
        }))
      );
    }

    if (data.policies.length > 0) {
      await tx.insert(policies).values(
        data.policies.map((policy) => ({
          businessId,
          type: policy.type,
          title: policy.title,
          content: policy.content,
          isActive: true,
        }))
      );
    }

    if (preparedFaqRows.length > 0) {
      await tx.insert(knowledgeChunks).values(
        preparedFaqRows.map((row) => ({
          businessId,
          sourceType: "faq" as const,
          title: row.title,
          content: row.content,
          embedding: row.embedding,
        }))
      );
    }

    return {
      productsImported: data.products.length,
      policiesImported: data.policies.length,
      faqChunksImported: preparedFaqRows.length,
    };
  });
}
