import { NextResponse } from "next/server";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import { extractKnowledgeFromText } from "@/modules/knowledge/quick-import";
import { quickImportPreviewRequestSchema } from "@/modules/knowledge/quick-import.schema";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    await requireSession();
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

  const parsed = quickImportPreviewRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid text input",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const extracted = await extractKnowledgeFromText(parsed.data.rawText);
    return NextResponse.json({ extracted }, { status: 200 });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to extract knowledge from text";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
