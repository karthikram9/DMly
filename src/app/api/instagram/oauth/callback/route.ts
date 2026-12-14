import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import {
  exchangeCodeForLongLivedToken,
  saveConnectedInstagramAccount,
  verifyOAuthState,
} from "@/modules/instagram/oauth";

function dashboardRedirect(params: Record<string, string>): NextResponse {
  const url = new URL("/dashboard", env.APP_URL);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return NextResponse.redirect(url);
}

export async function GET(request: Request): Promise<NextResponse> {
  let businessId: string;
  try {
    const ctx = await requireSession();
    businessId = ctx.businessId;
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.redirect(new URL("/login", env.APP_URL));
    }
    throw error;
  }

  const { searchParams } = new URL(request.url);
  const oauthError =
    searchParams.get("error_description") ?? searchParams.get("error");
  if (oauthError) {
    return dashboardRedirect({ ig_error: oauthError });
  }

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  if (!code || !state) {
    return dashboardRedirect({
      ig_error: "Missing authorization code or state from Instagram",
    });
  }

  try {
    const verifiedState = await verifyOAuthState(state);
    if (verifiedState.businessId !== businessId) {
      return dashboardRedirect({
        ig_error: "OAuth state mismatch. Please try connecting again.",
      });
    }

    const account = await exchangeCodeForLongLivedToken(code);
    await saveConnectedInstagramAccount(businessId, account);

    return dashboardRedirect({ ig_connected: "true" });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to connect Instagram account";
    return dashboardRedirect({ ig_error: message });
  }
}
