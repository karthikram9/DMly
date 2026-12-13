import { z } from "zod";

export const POLICY_TYPES = [
  "shipping",
  "refund",
  "promo",
  "guardrail",
] as const;

export type PolicyTypeValue = (typeof POLICY_TYPES)[number];

export const createPolicySchema = z.object({
  type: z.enum(POLICY_TYPES),
  title: z
    .string()
    .trim()
    .min(1, "Policy title is required")
    .max(120, "Policy title must be at most 120 characters"),
  content: z
    .string()
    .trim()
    .min(1, "Policy content is required")
    .max(2000, "Policy content must be at most 2000 characters"),
  isActive: z.boolean().default(true),
});

export const updatePolicySchema = createPolicySchema.partial();

export type CreatePolicyInput = z.infer<typeof createPolicySchema>;
export type UpdatePolicyInput = z.infer<typeof updatePolicySchema>;
