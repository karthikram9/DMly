import { z } from "zod";
import { POLICY_TYPES } from "./policy.schema";

export const quickImportPreviewRequestSchema = z.object({
  rawText: z
    .string()
    .trim()
    .min(10, "Please paste at least 10 characters of business info")
    .max(15000, "Text is too long (maximum 15,000 characters)"),
});

export const extractedProductSchema = z.object({
  name: z.string().trim().min(1, "Product name is required").max(120),
  priceCents: z.number().int().min(0).default(0),
  currency: z
    .string()
    .trim()
    .min(1)
    .max(10)
    .default("INR")
    .transform((value) => value.toUpperCase()),
  variants: z.array(z.string().trim().min(1).max(100)).default([]),
  ingredientsOrSpecs: z
    .string()
    .trim()
    .max(1000)
    .nullable()
    .optional()
    .transform((value) => (value === "" || value === undefined ? null : value)),
  description: z
    .string()
    .trim()
    .max(1000)
    .nullable()
    .optional()
    .transform((value) => (value === "" || value === undefined ? null : value)),
});

export const extractedPolicySchema = z.object({
  type: z.enum(POLICY_TYPES),
  title: z.string().trim().min(1, "Policy title is required").max(120),
  content: z.string().trim().min(1, "Policy content is required").max(2000),
});

export const extractedFaqSchema = z.object({
  title: z.string().trim().min(1, "FAQ title is required").max(160),
  content: z.string().trim().min(1, "FAQ content is required").max(4000),
});

export const extractedKnowledgeSchema = z.object({
  products: z.array(extractedProductSchema).default([]),
  policies: z.array(extractedPolicySchema).default([]),
  faqs: z.array(extractedFaqSchema).default([]),
});

export type ExtractedProduct = z.infer<typeof extractedProductSchema>;
export type ExtractedPolicy = z.infer<typeof extractedPolicySchema>;
export type ExtractedFaq = z.infer<typeof extractedFaqSchema>;
export type ExtractedKnowledge = z.infer<typeof extractedKnowledgeSchema>;
