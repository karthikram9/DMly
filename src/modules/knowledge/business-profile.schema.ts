import { z } from "zod";

export const TONE_OF_VOICE_OPTIONS = [
  "friendly",
  "professional",
  "casual",
  "playful",
] as const;

export type ToneOfVoice = (typeof TONE_OF_VOICE_OPTIONS)[number];

export const updateBusinessSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Business name must be at least 2 characters")
    .max(100, "Business name must be at most 100 characters"),
  brandDescription: z
    .string()
    .trim()
    .max(2000, "Brand description must be at most 2000 characters")
    .nullable()
    .optional()
    .transform((value) => (value === "" || value === undefined ? null : value)),
  location: z
    .string()
    .trim()
    .max(200, "Location must be at most 200 characters")
    .nullable()
    .optional()
    .transform((value) => (value === "" || value === undefined ? null : value)),
  toneOfVoice: z.enum(TONE_OF_VOICE_OPTIONS),
  primaryCtaUrl: z
    .union([
      z.literal(""),
      z.null(),
      z
        .string()
        .trim()
        .url("Primary CTA URL must be a valid URL (e.g. https://example.com)"),
    ])
    .optional()
    .transform((value) => (value === "" || value === undefined ? null : value)),
  escalationContact: z
    .string()
    .trim()
    .max(200, "Escalation contact must be at most 200 characters")
    .nullable()
    .optional()
    .transform((value) => (value === "" || value === undefined ? null : value)),
  aiEnabled: z.boolean(),
});

export type UpdateBusinessInput = z.infer<typeof updateBusinessSchema>;
