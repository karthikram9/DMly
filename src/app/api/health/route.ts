import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

interface HealthResponse {
  status: "ok" | "degraded" | "error";
  db: "connected" | "disconnected";
  pgvector: boolean;
  timestamp: string;
  error?: string;
}

export async function GET(): Promise<NextResponse<HealthResponse>> {
  const timestamp = new Date().toISOString();

  try {
    await db.execute(sql`SELECT 1`);

    const extensionResult = await db.execute<{ extname: string }>(
      sql`SELECT extname FROM pg_extension WHERE extname = 'vector'`
    );

    const pgvectorInstalled = extensionResult.rows.some(
      (row) => row.extname === "vector"
    );

    if (!pgvectorInstalled) {
      return NextResponse.json(
        {
          status: "degraded",
          db: "connected",
          pgvector: false,
          timestamp,
          error: "pgvector extension is not installed",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        status: "ok",
        db: "connected",
        pgvector: true,
        timestamp,
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    const safeMessage =
      error instanceof Error
        ? error.message.replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "[REDACTED]")
        : "Database connection failed";

    return NextResponse.json(
      {
        status: "error",
        db: "disconnected",
        pgvector: false,
        timestamp,
        error: safeMessage,
      },
      { status: 503 }
    );
  }
}
