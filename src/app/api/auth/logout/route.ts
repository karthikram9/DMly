import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/modules/auth/session";

export async function POST(): Promise<NextResponse> {
  await clearSessionCookie();
  return NextResponse.json({ ok: true }, { status: 200 });
}
