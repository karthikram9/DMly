import { NextResponse } from "next/server";
import {
  exchangeGoogleCode,
  findOrCreateGoogleUser,
  verifyGoogleOAuthState,
} from "@/modules/auth/google";
import { createSessionCookie } from "@/modules/auth/session";

function redirectToLoginWithError(
  request: Request,
  message: string
): NextResponse {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("error", message);
  return NextResponse.redirect(loginUrl);
}

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const oauthError = searchParams.get("error");

  if (oauthError) {
    return redirectToLoginWithError(
      request,
      "Google sign-in was cancelled or failed"
    );
  }

  const code = searchParams.get("code");
  const state = searchParams.get("state");

  if (!code || !state) {
    return redirectToLoginWithError(
      request,
      "Missing Google OAuth code or state"
    );
  }

  const isValidState = await verifyGoogleOAuthState(state);
  if (!isValidState) {
    return redirectToLoginWithError(
      request,
      "Invalid or expired Google sign-in state"
    );
  }

  try {
    const profile = await exchangeGoogleCode(code);
    const { user, business } = await findOrCreateGoogleUser(profile);

    await createSessionCookie({
      userId: user.id,
      businessId: business.id,
      email: user.email,
    });

    return NextResponse.redirect(new URL("/dashboard", request.url));
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to sign in with Google";
    return redirectToLoginWithError(request, message);
  }
}
