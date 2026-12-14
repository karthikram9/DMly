import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import {
  buildInstagramAuthorizeUrl,
  createOAuthState,
} from "@/modules/instagram/oauth";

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

  try {
    const state = await createOAuthState(businessId);
    const authorizeUrl = buildInstagramAuthorizeUrl(state);
    return NextResponse.redirect(authorizeUrl);
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to start Instagram OAuth";
    const fallbackUrl = new URL("/dashboard", env.APP_URL);
    fallbackUrl.searchParams.set("ig_error", message);
    return NextResponse.redirect(fallbackUrl);
  }
}
