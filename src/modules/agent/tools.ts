import { and, desc, eq, ilike, or } from "drizzle-orm";
import {
  policies,
  products,
  type PolicyType,
  type ProductVariant,
} from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";

export interface ProductSearchResult {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  currency: string;
  variants: ProductVariant[] | null;
  ingredientsOrSpecs: string | null;
  checkoutUrl: string | null;
  inStock: boolean;
}

export interface PolicyResult {
  id: string;
  type: PolicyType;
  title: string;
  content: string;
}

/**
 * Deterministic catalog lookup scoped strictly to `businessId` via `withTenant`.
 * Never accept `businessId` from LLM tool arguments; always inject from server TenantContext.
 */
export async function searchProducts(
  businessId: string,
  query?: string
): Promise<ProductSearchResult[]> {
  const trimmed = query?.trim() ?? "";

  return withTenant(businessId, async (tx) => {
    const baseWhere = eq(products.businessId, businessId);
    const whereClause = trimmed
      ? and(
          baseWhere,
          or(
            ilike(products.name, `%${trimmed}%`),
            ilike(products.description, `%${trimmed}%`),
            ilike(products.ingredientsOrSpecs, `%${trimmed}%`)
          )
        )
      : baseWhere;

    return tx
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        priceCents: products.priceCents,
        currency: products.currency,
        variants: products.variants,
        ingredientsOrSpecs: products.ingredientsOrSpecs,
        checkoutUrl: products.checkoutUrl,
        inStock: products.inStock,
      })
      .from(products)
      .where(whereClause)
      .orderBy(desc(products.inStock), desc(products.createdAt))
      .limit(10);
  });
}

/**
 * Deterministic active policies lookup scoped strictly to `businessId` via `withTenant`.
 * Never accept `businessId` from LLM tool arguments; always inject from server TenantContext.
 */
export async function getActivePolicies(
  businessId: string,
  type?: PolicyType
): Promise<PolicyResult[]> {
  return withTenant(businessId, async (tx) => {
    const conditions = [
      eq(policies.businessId, businessId),
      eq(policies.isActive, true),
    ];

    if (type) {
      conditions.push(eq(policies.type, type));
    }

    return tx
      .select({
        id: policies.id,
        type: policies.type,
        title: policies.title,
        content: policies.content,
      })
      .from(policies)
      .where(and(...conditions))
      .orderBy(desc(policies.updatedAt));
  });
}
