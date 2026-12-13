import { NextResponse } from "next/server";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import {
  ingestKnowledge,
  listKnowledgeChunks,
} from "@/modules/knowledge/knowledge";
import { createKnowledgeSchema } from "@/modules/knowledge/knowledge.schema";

export async function GET(): Promise<NextResponse> {
  let businessId: string;
  try {
    const ctx = await requireSession();
    businessId = ctx.businessId;
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    throw error;
  }

  const chunks = await listKnowledgeChunks(businessId);
  return NextResponse.json({ chunks }, { status: 200 });
}

export async function POST(request: Request): Promise<NextResponse> {
  let businessId: string;
  try {
    const ctx = await requireSession();
    businessId = ctx.businessId;
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    throw error;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const parsed = createKnowledgeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid knowledge data",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const chunks = await ingestKnowledge(businessId, parsed.data);
    return NextResponse.json({ chunks }, { status: 201 });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to ingest knowledge chunk";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
