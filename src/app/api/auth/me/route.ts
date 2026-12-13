import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { businesses, users } from "@/lib/db/schema";
import { getSession, toPublicUser } from "@/modules/auth/session";

export async function GET(): Promise<NextResponse> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [business] = await db
    .select()
    .from(businesses)
    .where(
      and(
        eq(businesses.id, session.businessId),
        eq(businesses.ownerId, user.id)
      )
    )
    .limit(1);

  if (!business) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json(
    {
      user: toPublicUser(user),
      business,
    },
    { status: 200 }
  );
}
