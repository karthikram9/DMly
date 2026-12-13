import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { businesses, users } from "@/lib/db/schema";
import {
  createSessionCookie,
  hashPassword,
  toPublicUser,
} from "@/modules/auth/session";

const signupSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z
    .string()
    .trim()
    .email("Valid email is required")
    .transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  businessName: z
    .string()
    .trim()
    .min(1, "Business name is required")
    .max(120),
});

function generateBusinessSlug(businessName: string): string {
  const base = businessName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const suffix = randomBytes(3).toString("hex");
  return `${base || "business"}-${suffix}`;
}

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

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid signup input",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const { name, email, password, businessName } = parsed.data;

  const [existingUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existingUser) {
    return NextResponse.json(
      { error: "An account with this email already exists" },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(password);
  const slug = generateBusinessSlug(businessName);

  const result = await db.transaction(async (tx) => {
    const [createdUser] = await tx
      .insert(users)
      .values({
        name,
        email,
        passwordHash,
      })
      .returning();

    const [createdBusiness] = await tx
      .insert(businesses)
      .values({
        ownerId: createdUser.id,
        name: businessName,
        slug,
      })
      .returning();

    return { user: createdUser, business: createdBusiness };
  });

  await createSessionCookie({
    userId: result.user.id,
    businessId: result.business.id,
    email: result.user.email,
  });

  return NextResponse.json(
    {
      user: toPublicUser(result.user),
      business: result.business,
    },
    { status: 201 }
  );
}
