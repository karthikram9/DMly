import { NextResponse } from "next/server";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import { commitExtractedKnowledge } from "@/modules/knowledge/quick-import";
import { extractedKnowledgeSchema } from "@/modules/knowledge/quick-import.schema";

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

  const parsed = extractedKnowledgeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid import payload",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  if (
    parsed.data.products.length === 0 &&
    parsed.data.policies.length === 0 &&
    parsed.data.faqs.length === 0
  ) {
    return NextResponse.json(
      { error: "Select at least one product, policy, or FAQ to import" },
      { status: 400 }
    );
  }

  try {
    const result = await commitExtractedKnowledge(businessId, parsed.data);
    return NextResponse.json({ result }, { status: 201 });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to commit extracted knowledge";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
