import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { businesses } from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";

export interface ReadinessReport {
  hasBrandDescription: boolean;
  hasPrimaryCtaUrl: boolean;
  totalProducts: number;
  productsMissingCheckoutUrl: number;
  hasShippingPolicy: boolean;
  hasRefundPolicy: boolean;
  totalKnowledgeChunks: number;
  score: number;
  warnings: string[];
}

interface ReadinessAggregateRow {
  total_products: number | string;
  products_missing_checkout_url: number | string;
  has_shipping_policy: boolean;
  has_refund_policy: boolean;
  total_knowledge_chunks: number | string;
}

export async function getKnowledgeReadiness(
  businessId: string
): Promise<ReadinessReport> {
  const [business] = await db
    .select({
      brandDescription: businesses.brandDescription,
      primaryCtaUrl: businesses.primaryCtaUrl,
    })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);

  const tenantData = await withTenant(businessId, async (tx) => {
    const result = await tx.execute(sql`
      SELECT
        (SELECT count(*)::int FROM products WHERE business_id = ${businessId}::uuid) AS total_products,
        (SELECT count(*)::int FROM products WHERE business_id = ${businessId}::uuid AND (checkout_url IS NULL OR btrim(checkout_url) = '')) AS products_missing_checkout_url,
        EXISTS (
          SELECT 1 FROM policies
          WHERE business_id = ${businessId}::uuid AND type = 'shipping' AND is_active = true
        ) AS has_shipping_policy,
        EXISTS (
          SELECT 1 FROM policies
          WHERE business_id = ${businessId}::uuid AND type = 'refund' AND is_active = true
        ) AS has_refund_policy,
        (SELECT count(*)::int FROM knowledge_chunks WHERE business_id = ${businessId}::uuid) AS total_knowledge_chunks
    `);

    const row = (result.rows[0] ?? {}) as Partial<ReadinessAggregateRow>;
    return {
      totalProducts: Number(row.total_products ?? 0),
      productsMissingCheckoutUrl: Number(row.products_missing_checkout_url ?? 0),
      hasShippingPolicy: Boolean(row.has_shipping_policy),
      hasRefundPolicy: Boolean(row.has_refund_policy),
      totalKnowledgeChunks: Number(row.total_knowledge_chunks ?? 0),
    };
  });

  const hasBrandDescription = Boolean(
    business?.brandDescription && business.brandDescription.trim().length > 0
  );
  const hasPrimaryCtaUrl = Boolean(
    business?.primaryCtaUrl && business.primaryCtaUrl.trim().length > 0
  );

  const {
    totalProducts,
    productsMissingCheckoutUrl,
    hasShippingPolicy,
    hasRefundPolicy,
    totalKnowledgeChunks,
  } = tenantData;

  let score = 0;
  const warnings: string[] = [];

  if (hasBrandDescription) {
    score += 15;
  } else {
    warnings.push(
      "Add a brand description so the AI knows what your business sells."
    );
  }

  if (hasPrimaryCtaUrl) {
    score += 15;
  } else {
    warnings.push(
      "Add a primary CTA / checkout URL for direct purchase links."
    );
  }

  if (totalProducts > 0) {
    score += 20;
  } else {
    warnings.push("Add at least 1 product to your catalog.");
  }

  if (totalProducts > 0 && productsMissingCheckoutUrl === 0) {
    score += 15;
  } else if (productsMissingCheckoutUrl > 0) {
    warnings.push(
      `${productsMissingCheckoutUrl} ${productsMissingCheckoutUrl === 1 ? "product is" : "products are"} missing a checkout URL.`
    );
  }

  if (hasShippingPolicy) {
    score += 15;
  } else {
    warnings.push("Add an active shipping policy.");
  }

  if (hasRefundPolicy) {
    score += 10;
  } else {
    warnings.push("Add an active refund policy.");
  }

  if (totalKnowledgeChunks > 0) {
    score += 10;
  } else {
    warnings.push("Add at least 1 FAQ or brand knowledge entry.");
  }

  return {
    hasBrandDescription,
    hasPrimaryCtaUrl,
    totalProducts,
    productsMissingCheckoutUrl,
    hasShippingPolicy,
    hasRefundPolicy,
    totalKnowledgeChunks,
    score,
    warnings,
  };
}
