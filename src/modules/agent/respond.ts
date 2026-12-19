import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  businesses,
  conversations,
  escalations,
  messages,
} from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";
import { env } from "@/lib/env";
import { retrieveKnowledge, type RetrievedKnowledgeChunk } from "./retriever";
import {
  getActivePolicies,
  searchProducts,
  type PolicyResult,
  type ProductSearchResult,
} from "./tools";

const CONFIDENCE_THRESHOLD = 0.65;
const SAFE_HANDOFF_REPLY =
  "Great question! Let me check with the team and get back to you shortly.";
const GEMINI_GENERATE_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

const agentLlmOutputSchema = z.object({
  reply: z.string().trim().min(1),
  confidence: z.number().min(0).max(1),
  shouldEscalate: z.boolean(),
  escalationReason: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((value) => (value ? value : null)),
  usedSources: z.array(z.string()).default([]),
});

const geminiResponseSchema = z.object({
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

export interface GenerateAgentReplyInput {
  businessId: string;
  conversationId: string;
  customerMessage: string;
}

export interface AgentTrace {
  usedSources: string[];
  productsCount: number;
  policiesCount: number;
  chunksCount: number;
}

export interface AgentReplyResult {
  skipped?: boolean;
  reply: string;
  confidence: number;
  shouldEscalate: boolean;
  escalationReason: string | null;
  trace: AgentTrace;
}

function formatCatalogForPrompt(catalog: ProductSearchResult[]): string {
  if (catalog.length === 0) {
    return "No products found in catalog.";
  }

  return catalog
    .map((product) => {
      const price = `${product.currency} ${(product.priceCents / 100).toFixed(2)}`;
      const variants =
        product.variants && product.variants.length > 0
          ? product.variants
              .map((v) => (typeof v === "string" ? v : v.label))
              .join(", ")
          : "None";
      return [
        `- Name: ${product.name}`,
        `  Price: ${price}`,
        `  In Stock: ${product.inStock ? "Yes" : "No"}`,
        `  Variants: ${variants}`,
        `  Ingredients/Specs: ${product.ingredientsOrSpecs ?? "N/A"}`,
        `  Description: ${product.description ?? "N/A"}`,
        `  Checkout URL: ${product.checkoutUrl ?? "N/A"}`,
      ].join("\n");
    })
    .join("\n\n");
}

function formatPoliciesForPrompt(policyList: PolicyResult[]): string {
  if (policyList.length === 0) {
    return "No active policies configured.";
  }

  return policyList
    .map((policy) => `- [${policy.type.toUpperCase()}] ${policy.title}: ${policy.content}`)
    .join("\n");
}

function formatKnowledgeForPrompt(chunks: RetrievedKnowledgeChunk[]): string {
  if (chunks.length === 0) {
    return "No FAQ/brand knowledge chunks retrieved.";
  }

  return chunks
    .map(
      (chunk) =>
        `- [${chunk.sourceType.toUpperCase()}] ${chunk.title} (similarity ${chunk.similarity.toFixed(2)}): ${chunk.content}`
    )
    .join("\n");
}

async function triggerEscalation(
  businessId: string,
  conversationId: string,
  reason: string
): Promise<void> {
  await withTenant(businessId, async (tx) => {
    await tx
      .update(conversations)
      .set({
        status: "human_paused",
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.businessId, businessId)
        )
      );

    await tx.insert(escalations).values({
      businessId,
      conversationId,
      reason,
      status: "open",
    });
  });
}

export async function generateAgentReply(
  input: GenerateAgentReplyInput
): Promise<AgentReplyResult> {
  const { businessId, conversationId, customerMessage } = input;

  const [business] = await db
    .select({
      name: businesses.name,
      brandDescription: businesses.brandDescription,
      location: businesses.location,
      toneOfVoice: businesses.toneOfVoice,
      primaryCtaUrl: businesses.primaryCtaUrl,
      aiEnabled: businesses.aiEnabled,
    })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);

  if (!business || !business.aiEnabled) {
    return {
      skipped: true,
      reply: "",
      confidence: 0,
      shouldEscalate: false,
      escalationReason: null,
      trace: {
        usedSources: [],
        productsCount: 0,
        policiesCount: 0,
        chunksCount: 0,
      },
    };
  }

  const recentMessages = await withTenant(businessId, async (tx) => {
    const rows = await tx
      .select({
        sender: messages.sender,
        content: messages.content,
      })
      .from(messages)
      .where(
        and(
          eq(messages.conversationId, conversationId),
          eq(messages.businessId, businessId)
        )
      )
      .orderBy(desc(messages.createdAt))
      .limit(8);

    return rows.reverse();
  });

  const [matchedProducts, activePolicies, retrievedChunks] = await Promise.all([
    searchProducts(businessId, customerMessage),
    getActivePolicies(businessId),
    retrieveKnowledge(businessId, customerMessage, 4).catch(() => []),
  ]);

  const catalogProducts =
    matchedProducts.length > 0
      ? matchedProducts
      : await searchProducts(businessId);

  const baseTrace: AgentTrace = {
    usedSources: [],
    productsCount: catalogProducts.length,
    policiesCount: activePolicies.length,
    chunksCount: retrievedChunks.length,
  };

  if (!env.LLM_API_KEY || env.LLM_API_KEY === "replace-with-llm-api-key") {
    const reason = "LLM_API_KEY is not configured";
    await triggerEscalation(businessId, conversationId, reason);
    return {
      reply: SAFE_HANDOFF_REPLY,
      confidence: 0,
      shouldEscalate: true,
      escalationReason: reason,
      trace: baseTrace,
    };
  }

  const systemInstruction = [
    `You are the Instagram DM Sales & Support Assistant for "${business.name}".`,
    `Brand Description: ${business.brandDescription ?? "N/A"}`,
    `Location: ${business.location ?? "Not specified"}`,
    `Tone of Voice: ${business.toneOfVoice}`,
    `Primary CTA URL: ${business.primaryCtaUrl ?? "N/A"}`,
    "",
    "STRICT GROUNDING RULES:",
    "1. ONLY state prices, stock status, variants, ingredients/specs, shipping rules, refund policies, and promos that are explicitly present in the provided Catalog, Policies, or Knowledge Chunks.",
    "2. NEVER invent discounts, medical/allergen guarantees, shipping promises, or unverified policies.",
    "3. Keep replies concise, helpful, and natural for Instagram DMs. Include the relevant product checkoutUrl (or primaryCtaUrl) when buying intent is clear.",
    "4. If the customer asks something not covered by the provided context, or asks for custom orders/exceptions/medical advice, set confidence below 0.65 and shouldEscalate: true with a brief escalationReason.",
    "",
    "Return ONLY valid JSON with this exact structure:",
    "{",
    '  "reply": string,',
    '  "confidence": number (0.0 to 1.0),',
    '  "shouldEscalate": boolean,',
    '  "escalationReason": string | null,',
    '  "usedSources": string[] (e.g. ["product:Mango Pickle", "policy:Shipping"])',
    "}",
  ].join("\n");

  const historyBlock =
    recentMessages.length > 0
      ? recentMessages
          .map((m) => `${m.sender.toUpperCase()}: ${m.content}`)
          .join("\n")
      : `CUSTOMER: ${customerMessage}`;

  const userPrompt = [
    "=== VERIFIED CATALOG ===",
    formatCatalogForPrompt(catalogProducts),
    "",
    "=== ACTIVE POLICIES & GUARDRAILS ===",
    formatPoliciesForPrompt(activePolicies),
    "",
    "=== RETRIEVED KNOWLEDGE (FAQS & BRAND) ===",
    formatKnowledgeForPrompt(retrievedChunks),
    "",
    "=== CONVERSATION HISTORY ===",
    historyBlock,
    "",
    `Latest customer message to answer: "${customerMessage}"`,
  ].join("\n");

  try {
    const url = `${GEMINI_GENERATE_ENDPOINT}?key=${encodeURIComponent(env.LLM_API_KEY)}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      }),
    });

    if (!response.ok) {
      const reason = `LLM request failed with HTTP ${response.status}`;
      await triggerEscalation(businessId, conversationId, reason);
      return {
        reply: SAFE_HANDOFF_REPLY,
        confidence: 0,
        shouldEscalate: true,
        escalationReason: reason,
        trace: baseTrace,
      };
    }

    const parsedResponse = geminiResponseSchema.safeParse(await response.json());
    const rawText = parsedResponse.success
      ? parsedResponse.data.candidates?.[0]?.content?.parts?.[0]?.text
      : undefined;

    if (!rawText) {
      const reason = "LLM returned empty response";
      await triggerEscalation(businessId, conversationId, reason);
      return {
        reply: SAFE_HANDOFF_REPLY,
        confidence: 0,
        shouldEscalate: true,
        escalationReason: reason,
        trace: baseTrace,
      };
    }

    const llmOutput = agentLlmOutputSchema.parse(JSON.parse(rawText));
    const trace: AgentTrace = {
      ...baseTrace,
      usedSources: llmOutput.usedSources,
    };

    const mustEscalate =
      llmOutput.confidence < CONFIDENCE_THRESHOLD || llmOutput.shouldEscalate;

    if (mustEscalate) {
      const reason =
        llmOutput.escalationReason ??
        (llmOutput.confidence < CONFIDENCE_THRESHOLD
          ? `Low confidence (${llmOutput.confidence.toFixed(2)})`
          : "Escalated by AI agent");

      await triggerEscalation(businessId, conversationId, reason);

      return {
        reply: SAFE_HANDOFF_REPLY,
        confidence: llmOutput.confidence,
        shouldEscalate: true,
        escalationReason: reason,
        trace,
      };
    }

    return {
      reply: llmOutput.reply,
      confidence: llmOutput.confidence,
      shouldEscalate: false,
      escalationReason: null,
      trace,
    };
  } catch (error: unknown) {
    const reason =
      error instanceof Error
        ? `Agent error: ${error.message}`
        : "Agent error during reply generation";
    await triggerEscalation(businessId, conversationId, reason);
    return {
      reply: SAFE_HANDOFF_REPLY,
      confidence: 0,
      shouldEscalate: true,
      escalationReason: reason,
      trace: baseTrace,
    };
  }
}
