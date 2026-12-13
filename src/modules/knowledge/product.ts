import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { products, type Product } from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";
import type {
  CreateProductInput,
  UpdateProductInput,
} from "./product.schema";

const uuidSchema = z.string().uuid("Invalid ID: must be a valid UUID");

export async function listProducts(businessId: string): Promise<Product[]> {
  return withTenant(businessId, async (tx) =>
    tx
      .select()
      .from(products)
      .where(eq(products.businessId, businessId))
      .orderBy(desc(products.createdAt))
  );
}

export async function createProduct(
  businessId: string,
  data: CreateProductInput
): Promise<Product> {
  return withTenant(businessId, async (tx) => {
    const [created] = await tx
      .insert(products)
      .values({
        businessId,
        name: data.name,
        description: data.description,
        priceCents: data.priceCents,
        currency: data.currency,
        variants: data.variants,
        ingredientsOrSpecs: data.ingredientsOrSpecs,
        checkoutUrl: data.checkoutUrl,
        inStock: data.inStock,
      })
      .returning();

    return created;
  });
}

export async function updateProduct(
  businessId: string,
  productId: string,
  data: UpdateProductInput
): Promise<Product | null> {
  const validProductId = uuidSchema.parse(productId);

  return withTenant(businessId, async (tx) => {
    const [updated] = await tx
      .update(products)
      .set({
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.priceCents !== undefined
          ? { priceCents: data.priceCents }
          : {}),
        ...(data.currency !== undefined ? { currency: data.currency } : {}),
        ...(data.variants !== undefined ? { variants: data.variants } : {}),
        ...(data.ingredientsOrSpecs !== undefined
          ? { ingredientsOrSpecs: data.ingredientsOrSpecs }
          : {}),
        ...(data.checkoutUrl !== undefined
          ? { checkoutUrl: data.checkoutUrl }
          : {}),
        ...(data.inStock !== undefined ? { inStock: data.inStock } : {}),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(products.id, validProductId),
          eq(products.businessId, businessId)
        )
      )
      .returning();

    return updated ?? null;
  });
}

export async function deleteProduct(
  businessId: string,
  productId: string
): Promise<Product | null> {
  const validProductId = uuidSchema.parse(productId);

  return withTenant(businessId, async (tx) => {
    const [deleted] = await tx
      .delete(products)
      .where(
        and(
          eq(products.id, validProductId),
          eq(products.businessId, businessId)
        )
      )
      .returning();

    return deleted ?? null;
  });
}
