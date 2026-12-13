import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { businesses, users } from "@/lib/db/schema";
import {
  createSessionCookie,
  toPublicUser,
  verifyPassword,
} from "@/modules/auth/session";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Valid email is required")
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1, "Password is required"),
});

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid login input",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const { email, password } = parsed.data;

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user) {
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 }
    );
  }

  const isPasswordValid = await verifyPassword(password, user.passwordHash);
  if (!isPasswordValid) {
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 }
    );
  }

  const [business] = await db
    .select()
    .from(businesses)
    .where(eq(businesses.ownerId, user.id))
    .orderBy(asc(businesses.createdAt))
    .limit(1);

  if (!business) {
    return NextResponse.json(
      { error: "No business workspace found for this account" },
      { status: 404 }
    );
  }

  await createSessionCookie({
    userId: user.id,
    businessId: business.id,
    email: user.email,
  });

  return NextResponse.json(
    {
      user: toPublicUser(user),
      business,
    },
    { status: 200 }
  );
}
