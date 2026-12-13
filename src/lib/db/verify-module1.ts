import assert from "node:assert/strict";
import { eq } from "drizzle-orm";

async function main(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // Environment variables may already be provided by the host process.
  }

  const { db, pool } = await import("./index");
  const { businesses, instagramAccounts, users } = await import("./schema");
  const { withTenant } = await import("./tenant");
  const { decryptToken, encryptToken } = await import("../crypto/token");

  const suffix = Date.now().toString(36);
  const rawAccessToken = `ig-live-token-${suffix}`;
  let testUserId: string | null = null;
  let businessAId: string | null = null;
  let businessBId: string | null = null;

  try {
    const [testUser] = await db
      .insert(users)
      .values({
        email: `m1-verify-${suffix}@example.com`,
        passwordHash: "not-a-real-hash",
        name: "Module 1 Verification User",
      })
      .returning();
    testUserId = testUser.id;

    const [businessA] = await db
      .insert(businesses)
      .values({
        ownerId: testUser.id,
        name: `Module 1 Business A ${suffix}`,
        slug: `m1-biz-a-${suffix}`,
      })
      .returning();
    businessAId = businessA.id;

    const [businessB] = await db
      .insert(businesses)
      .values({
        ownerId: testUser.id,
        name: `Module 1 Business B ${suffix}`,
        slug: `m1-biz-b-${suffix}`,
      })
      .returning();
    businessBId = businessB.id;

    // Store an encrypted Instagram token for Business A inside withTenant(businessA.id)
    const encryptedAccessToken = encryptToken(rawAccessToken);
    await withTenant(businessA.id, async (tx) => {
      await tx.insert(instagramAccounts).values({
        businessId: businessA.id,
        igUserId: `ig-user-${suffix}`,
        username: `brand_${suffix}`,
        encryptedAccessToken,
      });
    });

    // Attempt to read instagram_accounts as Business B -> must return 0 rows
    const accountsForB = await withTenant(businessB.id, async (tx) =>
      tx.select().from(instagramAccounts)
    );
    assert.equal(
      accountsForB.length,
      0,
      `Expected 0 instagram_accounts for Business B, got ${accountsForB.length}`
    );

    // Read instagram_accounts as Business A -> must return 1 row and decrypt cleanly
    const accountsForA = await withTenant(businessA.id, async (tx) =>
      tx.select().from(instagramAccounts)
    );
    assert.equal(
      accountsForA.length,
      1,
      `Expected 1 instagram_accounts for Business A, got ${accountsForA.length}`
    );

    const decrypted = decryptToken(accountsForA[0].encryptedAccessToken);
    assert.equal(
      decrypted,
      rawAccessToken,
      "Decrypted Instagram access token must match original token"
    );

    console.log("Module 1 end-to-end isolation verification passed!");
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
  console.error("Module 1 verification failed:", error);
  process.exit(1);
});
