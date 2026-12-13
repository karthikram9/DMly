import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { businesses, type Business } from "@/lib/db/schema";

/**
 * Trusted tenant context resolved at the request boundary (session cookie,
 * verified Meta webhook, or authenticated simulator).
 *
 * SECURITY: Never accept `businessId` from LLM tool arguments or untrusted
 * client payloads; always inject it from `TenantContext`.
 */
export interface TenantContext {
  businessId: string;
  userId?: string;
  source: "session" | "webhook" | "simulator";
}

const businessIdSchema = z
  .string()
  .uuid("businessId must be a valid UUID");

/**
 * Verifies that a business exists before entering a tenant-scoped transaction
 * from webhook or simulator entrypoints.
 */
export async function assertBusinessExists(
  businessId: string
): Promise<Business> {
  const validBusinessId = businessIdSchema.parse(businessId);

  const [business] = await db
    .select()
    .from(businesses)
    .where(eq(businesses.id, validBusinessId))
    .limit(1);

  if (!business) {
    throw new Error(`Business not found for id: ${validBusinessId}`);
  }

  return business;
}
