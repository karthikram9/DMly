import { NextResponse } from "next/server";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import { getDashboardOverview } from "@/modules/dashboard/overview";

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

  const overview = await getDashboardOverview(businessId);
  if (!overview) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  return NextResponse.json({ overview }, { status: 200 });
}
