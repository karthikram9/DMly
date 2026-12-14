import { randomUUID } from "node:crypto";
import { and, eq, like, not } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
import { encryptToken } from "@/lib/crypto/token";
import { instagramAccounts } from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";
import { env } from "@/lib/env";

const OAUTH_STATE_TTL_SECONDS = 60 * 10; // 10 minutes
const OAUTH_SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_messages",
  "instagram_business_manage_comments",
].join(",");

const oauthStateSchema = z.object({
  businessId: z.string().uuid(),
  nonce: z.string().min(1),
});

const shortTokenResponseSchema = z.object({
  access_token: z.string().min(1),
});

const longTokenResponseSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().int().positive().optional(),
});

const meResponseSchema = z.object({
  user_id: z.union([z.string(), z.number()]).optional(),
  id: z.union([z.string(), z.number()]).optional(),
  username: z.string().min(1),
});

export interface ExchangedInstagramAccount {
  igUserId: string;
  username: string;
  accessToken: string;
  expiresIn?: number;
}

export interface InstagramConnectionStatus {
  connected: boolean;
  username?: string;
  tokenExpiresAt?: string | null;
}

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(env.SESSION_SECRET);
}

export function getInstagramRedirectUri(): string {
  const baseUrl = env.APP_URL.replace(/\/+$/, "");
  return `${baseUrl}/api/instagram/oauth/callback`;
}

export async function createOAuthState(businessId: string): Promise<string> {
  const validBusinessId = z.string().uuid().parse(businessId);
  return new SignJWT({
    businessId: validBusinessId,
    nonce: randomUUID(),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${OAUTH_STATE_TTL_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifyOAuthState(
  state: string
): Promise<{ businessId: string }> {
  const { payload } = await jwtVerify(state, getSecretKey(), {
    algorithms: ["HS256"],
  });
  const parsed = oauthStateSchema.parse(payload);
  return { businessId: parsed.businessId };
}

export function buildInstagramAuthorizeUrl(state: string): string {
  if (!env.META_APP_ID) {
    throw new Error(
      "META_APP_ID is not configured. Set META_APP_ID in your environment."
    );
  }

  const url = new URL("https://www.instagram.com/oauth/authorize");
  url.searchParams.set("enable_fb_login", "0");
  url.searchParams.set("force_authentication", "1");
  url.searchParams.set("client_id", env.META_APP_ID);
  url.searchParams.set("redirect_uri", getInstagramRedirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", OAUTH_SCOPES);
  url.searchParams.set("state", state);

  return url.toString();
}

export async function exchangeCodeForLongLivedToken(
  code: string
): Promise<ExchangedInstagramAccount> {
  if (!env.META_APP_ID) {
    throw new Error("META_APP_ID is not configured.");
  }

  // 1. Exchange authorization code for short-lived token
  const formBody = new URLSearchParams({
    client_id: env.META_APP_ID,
    client_secret: env.META_APP_SECRET,
    grant_type: "authorization_code",
    redirect_uri: getInstagramRedirectUri(),
    code,
  });

  const shortTokenRes = await fetch(
    "https://api.instagram.com/oauth/access_token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formBody.toString(),
    }
  );

  if (!shortTokenRes.ok) {
    throw new Error(
      `Instagram token exchange failed with HTTP ${shortTokenRes.status}`
    );
  }

  const shortParsed = shortTokenResponseSchema.parse(
    await shortTokenRes.json()
  );

  // 2. Exchange short-lived token for 60-day long-lived token
  const longUrl = new URL("https://graph.instagram.com/access_token");
  longUrl.searchParams.set("grant_type", "ig_exchange_token");
  longUrl.searchParams.set("client_secret", env.META_APP_SECRET);
  longUrl.searchParams.set("access_token", shortParsed.access_token);

  const longTokenRes = await fetch(longUrl.toString());
  if (!longTokenRes.ok) {
    throw new Error(
      `Instagram long-lived token exchange failed with HTTP ${longTokenRes.status}`
    );
  }

  const longParsed = longTokenResponseSchema.parse(await longTokenRes.json());

  // 3. Fetch connected Instagram user ID & username
  const meUrl = new URL("https://graph.instagram.com/me");
  meUrl.searchParams.set("fields", "user_id,username");
  meUrl.searchParams.set("access_token", longParsed.access_token);

  const meRes = await fetch(meUrl.toString());
  if (!meRes.ok) {
    throw new Error(
      `Instagram profile lookup failed with HTTP ${meRes.status}`
    );
  }

  const meParsed = meResponseSchema.parse(await meRes.json());
  const rawUserId = meParsed.user_id ?? meParsed.id;
  if (rawUserId === undefined) {
    throw new Error("Instagram profile response did not include user_id");
  }

  return {
    igUserId: String(rawUserId),
    username: meParsed.username,
    accessToken: longParsed.access_token,
    expiresIn: longParsed.expires_in,
  };
}

export async function saveConnectedInstagramAccount(
  businessId: string,
  account: ExchangedInstagramAccount
): Promise<void> {
  const encryptedAccessToken = encryptToken(account.accessToken);
  const tokenExpiresAt = account.expiresIn
    ? new Date(Date.now() + account.expiresIn * 1000)
    : null;

  await withTenant(businessId, async (tx) => {
    await tx
      .insert(instagramAccounts)
      .values({
        businessId,
        igUserId: account.igUserId,
        username: account.username,
        encryptedAccessToken,
        tokenExpiresAt,
      })
      .onConflictDoUpdate({
        target: instagramAccounts.igUserId,
        set: {
          username: account.username,
          encryptedAccessToken,
          tokenExpiresAt,
        },
      });
  });
}

export async function getConnectedInstagramStatus(
  businessId: string
): Promise<InstagramConnectionStatus> {
  return withTenant(businessId, async (tx) => {
    const [account] = await tx
      .select({
        username: instagramAccounts.username,
        tokenExpiresAt: instagramAccounts.tokenExpiresAt,
      })
      .from(instagramAccounts)
      .where(
        and(
          eq(instagramAccounts.businessId, businessId),
          not(like(instagramAccounts.igUserId, "sim_ig_%"))
        )
      )
      .limit(1);

    if (!account) {
      return { connected: false };
    }

    return {
      connected: true,
      username: account.username,
      tokenExpiresAt: account.tokenExpiresAt
        ? account.tokenExpiresAt.toISOString()
        : null,
    };
  });
}

export async function disconnectInstagramAccount(
  businessId: string
): Promise<void> {
  await withTenant(businessId, async (tx) => {
    await tx
      .delete(instagramAccounts)
      .where(
        and(
          eq(instagramAccounts.businessId, businessId),
          not(like(instagramAccounts.igUserId, "sim_ig_%"))
        )
      );
  });
}
