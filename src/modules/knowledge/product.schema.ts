import { z } from "zod";

export const productVariantSchema = z.union([
  z.string().trim().min(1, "Variant label cannot be empty").max(100),
  z.object({
    label: z.string().trim().min(1, "Variant label is required").max(100),
    priceCents: z.number().int().min(0).optional(),
  }),
]);

export type ProductVariantInput = z.infer<typeof productVariantSchema>;

export const createProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Product name is required")
    .max(120, "Product name must be at most 120 characters"),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be at most 1000 characters")
    .nullable()
    .optional()
    .transform((value) => (value === "" || value === undefined ? null : value)),
  priceCents: z
    .number()
    .int("Price must be a whole number of cents")
    .min(0, "Price cannot be negative"),
  currency: z
    .string()
    .trim()
    .min(1, "Currency is required")
    .max(10, "Currency must be at most 10 characters")
    .default("INR")
    .transform((value) => value.toUpperCase()),
  variants: z.array(productVariantSchema).default([]),
  ingredientsOrSpecs: z
    .string()
    .trim()
    .max(1000, "Ingredients or specs must be at most 1000 characters")
    .nullable()
    .optional()
    .transform((value) => (value === "" || value === undefined ? null : value)),
  checkoutUrl: z
    .union([
      z.literal(""),
      z.null(),
      z
        .string()
        .trim()
        .url("Checkout URL must be a valid URL (e.g. https://example.com)"),
    ])
    .optional()
    .transform((value) => (value === "" || value === undefined ? null : value)),
  inStock: z.boolean().default(true),
});

export const updateProductSchema = createProductSchema.partial();

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
