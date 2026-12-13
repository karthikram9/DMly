import { z } from "zod";

export const KNOWLEDGE_SOURCE_TYPES = ["faq", "brand"] as const;

export type KnowledgeSourceTypeValue = (typeof KNOWLEDGE_SOURCE_TYPES)[number];

export const createKnowledgeSchema = z.object({
  sourceType: z.enum(KNOWLEDGE_SOURCE_TYPES),
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(160, "Title must be at most 160 characters"),
  content: z
    .string()
    .trim()
    .min(1, "Content is required")
    .max(4000, "Content must be at most 4000 characters"),
});

export type CreateKnowledgeInput = z.infer<typeof createKnowledgeSchema>;
