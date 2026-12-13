import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import { listInboxThreads } from "@/modules/hitl/inbox";

const filterSchema = z
  .enum(["all", "needs_attention", "ai_active", "resolved"])
  .default("all");

export async function GET(request: Request): Promise<NextResponse> {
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

  const { searchParams } = new URL(request.url);
  const parsedFilter = filterSchema.safeParse(
    searchParams.get("filter") ?? "all"
  );

  if (!parsedFilter.success) {
    return NextResponse.json({ error: "Invalid filter value" }, { status: 400 });
  }

  const threads = await listInboxThreads(businessId, parsedFilter.data);
  return NextResponse.json({ threads }, { status: 200 });
}
