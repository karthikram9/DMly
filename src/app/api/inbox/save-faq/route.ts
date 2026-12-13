import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import { saveReplyToFaq } from "@/modules/hitl/inbox";

const saveFaqSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "FAQ title is required")
    .max(160, "FAQ title must be at most 160 characters"),
  content: z
    .string()
    .trim()
    .min(1, "FAQ content is required")
    .max(4000, "FAQ content must be at most 4000 characters"),
  escalationId: z.string().uuid().optional(),
});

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

  const parsed = saveFaqSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid FAQ input",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const result = await saveReplyToFaq(
      businessId,
      parsed.data.title,
      parsed.data.content,
      parsed.data.escalationId
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to save FAQ";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
