import assert from "node:assert/strict";
import { eq } from "drizzle-orm";

async function main(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // Environment variables may already be provided by the host process.
  }

  const { db, pool } = await import("../../lib/db");
  const { businesses, knowledgeChunks, policies, products, users } =
    await import("../../lib/db/schema");
  const { withTenant } = await import("../../lib/db/tenant");
  const { getActivePolicies, searchProducts } = await import("./tools");

  const suffix = Date.now().toString(36);
  let testUserId: string | null = null;
  let businessAId: string | null = null;
  let businessBId: string | null = null;

  try {
    const [testUser] = await db
      .insert(users)
      .values({
        email: `grounding-${suffix}@example.com`,
        passwordHash: "not-a-real-hash",
        name: "Grounding Verifier",
      })
      .returning();
    testUserId = testUser.id;

    const [businessA] = await db
      .insert(businesses)
      .values({
        ownerId: testUser.id,
        name: `Pickle Co ${suffix}`,
        slug: `pickle-co-${suffix}`,
      })
      .returning();
    businessAId = businessA.id;

    const [businessB] = await db
      .insert(businesses)
      .values({
        ownerId: testUser.id,
        name: `Pottery Co ${suffix}`,
        slug: `pottery-co-${suffix}`,
      })
      .returning();
    businessBId = businessB.id;

    // Seed Business A: Mango Pickle + shipping policy + FAQ chunk
    await withTenant(businessA.id, async (tx) => {
      await tx.insert(products).values({
        businessId: businessA.id,
        name: "Mango Pickle",
        description: "Homemade small-batch raw mango pickle",
        priceCents: 29900,
        currency: "INR",
        variants: ["250g", "500g"],
        checkoutUrl: "https://pickle.example.com/mango",
        inStock: true,
      });

      await tx.insert(policies).values({
        businessId: businessA.id,
        type: "shipping",
        title: "Pan-India Shipping",
        content: "Free shipping above ₹499; ₹60 flat rate below.",
        isActive: true,
      });

      await tx.insert(knowledgeChunks).values({
        businessId: businessA.id,
        sourceType: "faq",
        title: "Shelf life",
        content: "Unopened jars stay fresh for 6 months.",
        embedding: Array.from({ length: 768 }, (_, i) => (i === 0 ? 1 : 0)),
      });
    });

    // Seed Business B: Ceramic Mug
    await withTenant(businessB.id, async (tx) => {
      await tx.insert(products).values({
        businessId: businessB.id,
        name: "Ceramic Mug",
        description: "Hand-glazed stoneware mug",
        priceCents: 49900,
        currency: "INR",
        inStock: true,
      });
    });

    // 1. searchProducts(A.id, "mango") -> returns Mango Pickle with exact priceCents & checkoutUrl
    const matchesA = await searchProducts(businessA.id, "mango");
    assert.equal(matchesA.length, 1);
    assert.equal(matchesA[0].name, "Mango Pickle");
    assert.equal(matchesA[0].priceCents, 29900);
    assert.equal(matchesA[0].checkoutUrl, "https://pickle.example.com/mango");

    // 2. searchProducts(B.id, "mango") -> 0 results (cross-tenant isolation)
    const matchesB = await searchProducts(businessB.id, "mango");
    assert.equal(
      matchesB.length,
      0,
      `Expected 0 results for Business B, got ${matchesB.length}`
    );

    // 3. getActivePolicies(A.id, "shipping") -> returns shipping policy
    const shippingPoliciesA = await getActivePolicies(businessA.id, "shipping");
    assert.equal(shippingPoliciesA.length, 1);
    assert.equal(shippingPoliciesA[0].title, "Pan-India Shipping");

    // 4. getActivePolicies(B.id, "shipping") -> 0 results
    const shippingPoliciesB = await getActivePolicies(businessB.id, "shipping");
    assert.equal(shippingPoliciesB.length, 0);

    console.log("Grounding tools & tenant isolation verification passed!");
  } finally {
    if (businessAId) {
      await db.delete(businesses).where(eq(businesses.id, businessAId));
    }
    if (businessBId) {
      await db.delete(businesses).where(eq(businesses.id, businessBId));
    }
    if (testUserId) {
      await db.delete(users).where(eq(users.id, testUserId));
    }
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("Grounding verification failed:", error);
  process.exit(1);
});
