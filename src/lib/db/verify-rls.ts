import assert from "node:assert/strict";
import { eq } from "drizzle-orm";

async function main(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // Environment variables may already be provided by the host process.
  }

  const { sql } = await import("drizzle-orm");
  const { db, pool } = await import("./index");
  const { businesses, products, users } = await import("./schema");
  const { withTenant } = await import("./tenant");

  const suffix = Date.now().toString(36);
  let testUserId: string | null = null;
  let businessAId: string | null = null;
  let businessBId: string | null = null;

  try {
    const [testUser] = await db
      .insert(users)
      .values({
        email: `rls-verify-${suffix}@example.com`,
        passwordHash: "not-a-real-hash",
        name: "RLS Verification User",
      })
      .returning();
    testUserId = testUser.id;

    const [businessA] = await db
      .insert(businesses)
      .values({
        ownerId: testUser.id,
        name: `RLS Test Business A ${suffix}`,
        slug: `rls-test-a-${suffix}`,
      })
      .returning();
    businessAId = businessA.id;

    const [businessB] = await db
      .insert(businesses)
      .values({
        ownerId: testUser.id,
        name: `RLS Test Business B ${suffix}`,
        slug: `rls-test-b-${suffix}`,
      })
      .returning();
    businessBId = businessB.id;

    await withTenant(businessA.id, async (tx) => {
      await tx.insert(products).values({
        businessId: businessA.id,
        name: "Product A",
        priceCents: 1000,
      });
    });

    await withTenant(businessB.id, async (tx) => {
      await tx.insert(products).values({
        businessId: businessB.id,
        name: "Product B",
        priceCents: 2000,
      });
    });

    const productsForA = await withTenant(businessA.id, async (tx) =>
      tx.select().from(products)
    );
    assert.equal(
      productsForA.length,
      1,
      `Expected 1 product for Business A, got ${productsForA.length}`
    );
    assert.equal(productsForA[0]?.businessId, businessA.id);
    assert.equal(productsForA[0]?.name, "Product A");

    const productsForB = await withTenant(businessB.id, async (tx) =>
      tx.select().from(products)
    );
    assert.equal(
      productsForB.length,
      1,
      `Expected 1 product for Business B, got ${productsForB.length}`
    );
    assert.equal(productsForB[0]?.businessId, businessB.id);
    assert.equal(productsForB[0]?.name, "Product B");

    // Verify querying as dmly_app without tenant context returns 0 rows.
    const productsWithoutTenant = await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE dmly_app`);
      return tx.select().from(products);
    });
    assert.equal(
      productsWithoutTenant.length,
      0,
      `Expected 0 products without tenant context, got ${productsWithoutTenant.length}`
    );

    console.log("RLS isolation verification passed!");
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
  console.error("RLS verification failed:", error);
  process.exit(1);
});
