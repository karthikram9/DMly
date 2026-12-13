import { NextResponse } from "next/server";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import {
  getBusinessProfile,
  updateBusinessProfile,
  updateBusinessSchema,
} from "@/modules/knowledge/business-profile";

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

  const business = await getBusinessProfile(businessId);
  if (!business) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  return NextResponse.json({ business }, { status: 200 });
}

export async function PATCH(request: Request): Promise<NextResponse> {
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

  const parsed = updateBusinessSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid business profile data",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const business = await updateBusinessProfile(businessId, parsed.data);
  if (!business) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  return NextResponse.json({ business }, { status: 200 });
}
