import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  businesses,
  knowledgeChunks,
  policies,
  products,
} from "@/lib/db/schema";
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
    const [productRows, policyRows, chunkRows] = await Promise.all([
      tx
        .select({
          id: products.id,
          checkoutUrl: products.checkoutUrl,
        })
        .from(products)
        .where(eq(products.businessId, businessId)),
      tx
        .select({
          type: policies.type,
          isActive: policies.isActive,
        })
        .from(policies)
        .where(eq(policies.businessId, businessId)),
      tx
        .select({
          id: knowledgeChunks.id,
        })
        .from(knowledgeChunks)
        .where(eq(knowledgeChunks.businessId, businessId)),
    ]);

    return { productRows, policyRows, chunkRows };
  });

  const hasBrandDescription = Boolean(
    business?.brandDescription && business.brandDescription.trim().length > 0
  );
  const hasPrimaryCtaUrl = Boolean(
    business?.primaryCtaUrl && business.primaryCtaUrl.trim().length > 0
  );

  const totalProducts = tenantData.productRows.length;
  const productsMissingCheckoutUrl = tenantData.productRows.filter(
    (item) => !item.checkoutUrl || item.checkoutUrl.trim().length === 0
  ).length;

  const hasShippingPolicy = tenantData.policyRows.some(
    (item) => item.type === "shipping" && item.isActive
  );
  const hasRefundPolicy = tenantData.policyRows.some(
    (item) => item.type === "refund" && item.isActive
  );

  const totalKnowledgeChunks = tenantData.chunkRows.length;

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
