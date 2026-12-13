import { readFile } from "node:fs/promises";
import path from "node:path";

async function main(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // Environment variables may already be provided by the host process.
  }

  const { pool } = await import("./index");
  const rlsPath = path.join(process.cwd(), "src", "lib", "db", "rls.sql");
  const sqlScript = await readFile(rlsPath, "utf8");

  try {
    await pool.query(sqlScript);
    console.log("RLS policies applied successfully.");
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("Failed to apply RLS policies:", error);
  process.exit(1);
});
