import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import { updateThreadStatus } from "@/modules/hitl/inbox";

const idParamSchema = z.string().uuid("Invalid conversation ID");

const statusBodySchema = z.object({
  status: z.enum(["ai_active", "human_paused", "resolved"]),
});

interface RouteContext {
  params: Promise<{ conversationId: string }>;
}

export async function PATCH(
  request: Request,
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const parsedBody = statusBodySchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      {
        error: parsedBody.error.issues[0]?.message ?? "Invalid status",
        issues: parsedBody.error.issues,
      },
      { status: 400 }
    );
  }

  const conversation = await updateThreadStatus(
    businessId,
    parsedId.data,
    parsedBody.data.status
  );

  if (!conversation) {
    return NextResponse.json(
      { error: "Conversation not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({ conversation }, { status: 200 });
}
