import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import { sendHumanReply } from "@/modules/hitl/inbox";

const idParamSchema = z.string().uuid("Invalid conversation ID");

const replyBodySchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Reply text is required")
    .max(2000, "Reply text must be at most 2000 characters"),
});

interface RouteContext {
  params: Promise<{ conversationId: string }>;
}

export async function POST(
  request: Request,
  context: RouteContext
): Promise<NextResponse> {
  let businessId: string;
  let userId: string;
  try {
    const ctx = await requireSession();
    businessId = ctx.businessId;
    userId = ctx.userId ?? ctx.businessId;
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

  const parsedBody = replyBodySchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      {
        error: parsedBody.error.issues[0]?.message ?? "Invalid reply text",
        issues: parsedBody.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const result = await sendHumanReply(
      businessId,
      userId,
      parsedId.data,
      parsedBody.data.text
    );
    if (!result) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to send human reply";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
