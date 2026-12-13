import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import { getInboxThreadDetail } from "@/modules/hitl/inbox";

const idParamSchema = z.string().uuid("Invalid conversation ID");

interface RouteContext {
  params: Promise<{ conversationId: string }>;
}

export async function GET(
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

  const { conversationId } = await context.params;
  const parsedId = idParamSchema.safeParse(conversationId);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Invalid conversation ID" },
      { status: 400 }
    );
  }

  const detail = await getInboxThreadDetail(businessId, parsedId.data);
  if (!detail) {
    return NextResponse.json(
      { error: "Conversation not found" },
      { status: 404 }
    );
  }

  return NextResponse.json(detail, { status: 200 });
}
