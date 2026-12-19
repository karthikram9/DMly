import { randomBytes } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
import { db } from "@/lib/db";
import { businesses, users, type Business, type User } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { hashPassword } from "./session";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";
const OAUTH_STATE_TTL = "10m";

const oauthStateSchema = z.object({
  nonce: z.string().min(1),
});

const googleTokenResponseSchema = z.object({
  access_token: z.string().min(1),
});

const googleUserInfoSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .transform((value) => value.toLowerCase()),
  email_verified: z.boolean(),
  name: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
});

export interface GoogleUserProfile {
  email: string;
  name?: string;
}

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(env.SESSION_SECRET);
}

export function getGoogleOAuthConfig(): {
  clientId: string;
  clientSecret: string;
} {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new Error("Google OAuth is not configured");
  }

  return {
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
  };
}

export function getGoogleRedirectUri(): string {
  return `${env.APP_URL.replace(/\/+$/, "")}/api/auth/google/callback`;
}

export async function createGoogleOAuthState(): Promise<string> {
  const nonce = randomBytes(16).toString("hex");

  return new SignJWT({ nonce })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(OAUTH_STATE_TTL)
    .sign(getSecretKey());
}

export async function verifyGoogleOAuthState(state: string): Promise<boolean> {
  if (!state) {
    return false;
  }

  try {
    const { payload } = await jwtVerify(state, getSecretKey(), {
      algorithms: ["HS256"],
    });
    return oauthStateSchema.safeParse(payload).success;
  } catch {
    return false;
  }
}

export function buildGoogleAuthUrl(state: string): string {
  const { clientId } = getGoogleOAuthConfig();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getGoogleRedirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });

  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function exchangeGoogleCode(
  code: string
): Promise<GoogleUserProfile> {
  const { clientId, clientSecret } = getGoogleOAuthConfig();

  const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: getGoogleRedirectUri(),
      grant_type: "authorization_code",
    }),
  });

  if (!tokenResponse.ok) {
    throw new Error("Failed to exchange Google authorization code");
  }

  const tokenJson: unknown = await tokenResponse.json();
  const parsedToken = googleTokenResponseSchema.safeParse(tokenJson);
  if (!parsedToken.success) {
    throw new Error("Invalid token response from Google");
  }

  const userInfoResponse = await fetch(GOOGLE_USERINFO_URL, {
    headers: {
      Authorization: `Bearer ${parsedToken.data.access_token}`,
    },
  });

  if (!userInfoResponse.ok) {
    throw new Error("Failed to fetch Google user profile");
  }

  const userInfoJson: unknown = await userInfoResponse.json();
  const parsedUserInfo = googleUserInfoSchema.safeParse(userInfoJson);
  if (!parsedUserInfo.success) {
    throw new Error("Invalid user profile received from Google");
  }

  if (!parsedUserInfo.data.email_verified) {
    throw new Error("Google account email is not verified");
  }

  return {
    email: parsedUserInfo.data.email,
    name: parsedUserInfo.data.name,
  };
}

function generateBusinessSlug(seed: string): string {
  const base = seed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const suffix = randomBytes(3).toString("hex");
  return `${base || "business"}-${suffix}`;
}

export async function findOrCreateGoogleUser(
  profile: GoogleUserProfile
): Promise<{ user: User; business: Business }> {
  const normalizedEmail = profile.email.trim().toLowerCase();
  const emailPrefix = normalizedEmail.split("@")[0] || "workspace";
  const displayName = profile.name?.trim() || emailPrefix;

  const [existingUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existingUser) {
    const [existingBusiness] = await db
      .select()
      .from(businesses)
      .where(eq(businesses.ownerId, existingUser.id))
      .orderBy(asc(businesses.createdAt))
      .limit(1);

    if (existingBusiness) {
      return { user: existingUser, business: existingBusiness };
    }

    const [createdBusiness] = await db
      .insert(businesses)
      .values({
        ownerId: existingUser.id,
        name: displayName,
        slug: generateBusinessSlug(profile.name || emailPrefix),
      })
      .returning();

    return { user: existingUser, business: createdBusiness };
  }

  const randomPasswordPlaceholder = randomBytes(32).toString("hex");
  const passwordHash = await hashPassword(randomPasswordPlaceholder);
  const slug = generateBusinessSlug(profile.name || emailPrefix);

  return db.transaction(async (tx) => {
    const [createdUser] = await tx
      .insert(users)
      .values({
        email: normalizedEmail,
        name: displayName,
        passwordHash,
      })
      .returning();

    const [createdBusiness] = await tx
      .insert(businesses)
      .values({
        ownerId: createdUser.id,
        name: displayName,
        slug,
      })
      .returning();

    return { user: createdUser, business: createdBusiness };
  });
}
