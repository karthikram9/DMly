import { NextResponse } from "next/server";
import {
  buildGoogleAuthUrl,
  createGoogleOAuthState,
} from "@/modules/auth/google";

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const state = await createGoogleOAuthState();
    const authUrl = buildGoogleAuthUrl(state);
    return NextResponse.redirect(authUrl);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Google OAuth is not available";
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("error", message);
    return NextResponse.redirect(loginUrl);
  }
}
