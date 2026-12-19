import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  pgPool?: Pool;
};

export const pool: Pool =
  globalForDb.pgPool ??
  new Pool({
    connectionString: env.DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
  });

if (!globalForDb.pgPool) {
  pool.on("error", (err) => {
    console.error("[pg.Pool error]", err.message);
  });
}

if (process.env.NODE_ENV !== "production") {
  globalForDb.pgPool = pool;
}

export const db: NodePgDatabase<typeof schema> = drizzle(pool, { schema });
