import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "./index";

const businessIdSchema = z
  .string()
  .uuid("businessId must be a valid UUID");

export type TenantDb = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Executes a callback inside a PostgreSQL transaction scoped to a single tenant
 * via `app.current_business_id`, enforcing PostgreSQL Row-Level Security.
 */
export async function withTenant<T>(
  businessId: string,
  fn: (tx: TenantDb) => Promise<T>
): Promise<T> {
  const validBusinessId = businessIdSchema.parse(businessId);

  return db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE dmly_app`);
    await tx.execute(
      sql`SELECT set_config('app.current_business_id', ${validBusinessId}, true)`
    );

    return fn(tx);
  });
}
