import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import { deleteKnowledgeChunk } from "@/modules/knowledge/knowledge";

const idParamSchema = z.string().uuid("Invalid knowledge chunk ID");

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(
  _request: Request,
  context: RouteContext
): Promise<NextResponse> {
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

  const { id } = await context.params;
  const parsedId = idParamSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Invalid knowledge chunk ID" },
      { status: 400 }
    );
  }

  const deleted = await deleteKnowledgeChunk(businessId, parsedId.data);
  if (!deleted) {
    return NextResponse.json(
      { error: "Knowledge chunk not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, id: deleted.id }, { status: 200 });
}
