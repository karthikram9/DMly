import { randomUUID } from "node:crypto";
import { and, eq, like, not } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
import { encryptToken } from "@/lib/crypto/token";
import { instagramAccounts } from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";
import { env } from "@/lib/env";

const OAUTH_STATE_TTL_SECONDS = 60 * 10; // 10 minutes
const GRAPH_API_BASE = "https://graph.facebook.com/v21.0";

const oauthStateSchema = z.object({
  businessId: z.string().uuid(),
  nonce: z.string().min(1),
});

const DEFAULT_TOKEN_EXPIRY_SECONDS = 5184000; // 60 days

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z
    .number()
    .int()
    .nonnegative()
    .optional()
    .transform((val) =>
      val && val > 0 ? val : DEFAULT_TOKEN_EXPIRY_SECONDS
    ),
});

const accountsResponseSchema = z.object({
  data: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().optional(),
        instagram_business_account: z
          .object({
            id: z.string().min(1),
            username: z.string().min(1).optional(),
          })
          .optional(),
      })
    )
    .default([]),
});

const meFallbackResponseSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
});

const debugTokenResponseSchema = z.object({
  data: z
    .object({
      scopes: z.array(z.string()).optional(),
      granular_scopes: z
        .array(
          z.object({
            scope: z.string(),
            target_ids: z.array(z.string().min(1)).optional(),
          })
        )
        .optional(),
    })
    .optional(),
});

const igNodeResponseSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(1).optional(),
});

const igAccountsResponseSchema = z.object({
  data: z.array(igNodeResponseSchema).default([]),
});

const businessesResponseSchema = z.object({
  data: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().optional(),
        owned_instagram_accounts: z
          .object({
            data: z.array(igNodeResponseSchema).default([]),
          })
          .optional(),
        client_instagram_accounts: z
          .object({
            data: z.array(igNodeResponseSchema).default([]),
          })
          .optional(),
      })
    )
    .default([]),
});

const igGraphMeResponseSchema = z.object({
  user_id: z.union([z.string(), z.number()]).optional(),
  id: z.union([z.string(), z.number()]).optional(),
  username: z.string().min(1).optional(),
});

const metaErrorPayloadSchema = z.object({
  error: z
    .object({
      message: z.string().optional(),
      type: z.string().optional(),
      code: z.number().optional(),
    })
    .optional(),
});

async function extractMetaErrorDetail(response: Response): Promise<string> {
  const rawText = await response.text().catch(() => "");
  if (!rawText) {
    return `HTTP ${response.status}`;
  }

  try {
    const parsed = metaErrorPayloadSchema.safeParse(JSON.parse(rawText));
    if (parsed.success && parsed.data.error?.message) {
      return parsed.data.error.message;
    }
  } catch {
    // Fall back to raw response body text when not JSON.
  }

  return rawText.slice(0, 300);
}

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
  if (!env.META_LOGIN_CONFIG_ID) {
    throw new Error(
      "META_LOGIN_CONFIG_ID is not configured. Set META_LOGIN_CONFIG_ID in your environment."
    );
  }

  const url = new URL("https://www.facebook.com/v21.0/dialog/oauth");
  url.searchParams.set("client_id", env.META_APP_ID);
  url.searchParams.set("redirect_uri", getInstagramRedirectUri());
  url.searchParams.set("config_id", env.META_LOGIN_CONFIG_ID);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("state", state);

  return url.toString();
}

export async function exchangeCodeForLongLivedToken(
  code: string
): Promise<ExchangedInstagramAccount> {
  if (!env.META_APP_ID) {
    throw new Error("META_APP_ID is not configured.");
  }

  // 1. Exchange authorization code for Graph API access token
  const tokenUrl = new URL(`${GRAPH_API_BASE}/oauth/access_token`);
  tokenUrl.searchParams.set("client_id", env.META_APP_ID);
  tokenUrl.searchParams.set("redirect_uri", getInstagramRedirectUri());
  tokenUrl.searchParams.set("client_secret", env.META_APP_SECRET);
  tokenUrl.searchParams.set("code", code);

  const tokenRes = await fetch(tokenUrl.toString());
  if (!tokenRes.ok) {
    const detail = await extractMetaErrorDetail(tokenRes);
    throw new Error(
      `Meta token exchange failed (${tokenRes.status}): ${detail}`
    );
  }

  const tokenParsed = tokenResponseSchema.parse(await tokenRes.json());

  // 2. Fetch connected Instagram Business Account via /me/accounts
  const accountsUrl = new URL(`${GRAPH_API_BASE}/me/accounts`);
  accountsUrl.searchParams.set(
    "fields",
    "instagram_business_account{id,username},name"
  );
  accountsUrl.searchParams.set("access_token", tokenParsed.access_token);

  const accountsRes = await fetch(accountsUrl.toString());
  let accountsData: unknown = null;
  if (accountsRes.ok) {
    accountsData = await accountsRes.json().catch(() => null);
    const accountsParsed = accountsResponseSchema.safeParse(accountsData);
    if (accountsParsed.success) {
      const pageWithIg = accountsParsed.data.data.find(
        (page) => page.instagram_business_account !== undefined
      );
      const igAccount = pageWithIg?.instagram_business_account;

      if (igAccount) {
        return {
          igUserId: igAccount.id,
          username: igAccount.username ?? pageWithIg?.name ?? igAccount.id,
          accessToken: tokenParsed.access_token,
          expiresIn: tokenParsed.expires_in,
        };
      }
    }
  }

  // 3. Fallback to /debug_token granular_scopes to extract the real IG Business Account ID
  const debugUrl = new URL(`${GRAPH_API_BASE}/debug_token`);
  debugUrl.searchParams.set("input_token", tokenParsed.access_token);
  debugUrl.searchParams.set(
    "access_token",
    `${env.META_APP_ID}|${env.META_APP_SECRET}`
  );

  const debugRes = await fetch(debugUrl.toString());
  let debugJson: unknown = null;
  let debugScopes: string[] | undefined;
  let debugGranularScopes:
    | { scope: string; target_ids?: string[] }[]
    | undefined;
  if (debugRes.ok) {
    debugJson = await debugRes.json().catch(() => null);
    const debugParsed = debugTokenResponseSchema.safeParse(debugJson);
    debugScopes = debugParsed.success
      ? debugParsed.data.data?.scopes
      : undefined;
    debugGranularScopes = debugParsed.success
      ? debugParsed.data.data?.granular_scopes
      : undefined;
    const granularScopes = debugGranularScopes ?? [];

    const igScope =
      granularScopes.find(
        (s) =>
          s.scope.includes("instagram") &&
          s.target_ids &&
          s.target_ids.length > 0
      ) ??
      granularScopes.find((s) => s.target_ids && s.target_ids.length > 0);

    const igUserId = igScope?.target_ids?.[0];
    if (igUserId) {
      let username = igUserId;
      const igNodeUrl = new URL(
        `${GRAPH_API_BASE}/${encodeURIComponent(igUserId)}`
      );
      igNodeUrl.searchParams.set("fields", "id,username");
      igNodeUrl.searchParams.set("access_token", tokenParsed.access_token);

      const igNodeRes = await fetch(igNodeUrl.toString());
      if (igNodeRes.ok) {
        const igNodeParsed = igNodeResponseSchema.safeParse(
          await igNodeRes.json()
        );
        if (igNodeParsed.success && igNodeParsed.data.username) {
          username = igNodeParsed.data.username;
        }
      }

      return {
        igUserId,
        username,
        accessToken: tokenParsed.access_token,
        expiresIn: tokenParsed.expires_in,
      };
    }
  } else {
    debugJson = await debugRes.text().catch(() => null);
  }

  // 4. Check /me/businesses for owned or client Instagram Business Accounts
  const businessesUrl = new URL(`${GRAPH_API_BASE}/me/businesses`);
  businessesUrl.searchParams.set(
    "fields",
    "id,name,owned_instagram_accounts{id,username},client_instagram_accounts{id,username}"
  );
  businessesUrl.searchParams.set("access_token", tokenParsed.access_token);

  const businessesRes = await fetch(businessesUrl.toString());
  let businessesJson: unknown = null;
  if (businessesRes.ok) {
    businessesJson = await businessesRes.json().catch(() => null);
    const businessesParsed = businessesResponseSchema.safeParse(businessesJson);
    if (businessesParsed.success) {
      for (const biz of businessesParsed.data.data) {
        const igAccount =
          biz.owned_instagram_accounts?.data[0] ??
          biz.client_instagram_accounts?.data[0];
        if (igAccount) {
          return {
            igUserId: igAccount.id,
            username: igAccount.username ?? igAccount.id,
            accessToken: tokenParsed.access_token,
            expiresIn: tokenParsed.expires_in,
          };
        }
      }
    }
  } else {
    businessesJson = await businessesRes.text().catch(() => null);
  }

  // 5. Try graph.instagram.com/v21.0/me?fields=user_id,username
  const igMeUrl = new URL("https://graph.instagram.com/v21.0/me");
  igMeUrl.searchParams.set("fields", "user_id,username");
  igMeUrl.searchParams.set("access_token", tokenParsed.access_token);

  const igMeRes = await fetch(igMeUrl.toString());
  if (igMeRes.ok) {
    const igMeParsed = igGraphMeResponseSchema.safeParse(
      await igMeRes.json().catch(() => null)
    );
    const rawId = igMeParsed.success
      ? (igMeParsed.data.user_id ?? igMeParsed.data.id)
      : undefined;
    if (rawId !== undefined) {
      const igUserId = String(rawId);
      return {
        igUserId,
        username: igMeParsed.success
          ? (igMeParsed.data.username ?? igUserId)
          : igUserId,
        accessToken: tokenParsed.access_token,
        expiresIn: tokenParsed.expires_in,
      };
    }
  }

  // 5b. Try /v21.0/me/assigned_instagram_accounts?fields=id,username
  const assignedIgUrl = new URL(
    `${GRAPH_API_BASE}/me/assigned_instagram_accounts`
  );
  assignedIgUrl.searchParams.set("fields", "id,username");
  assignedIgUrl.searchParams.set("access_token", tokenParsed.access_token);

  const assignedIgRes = await fetch(assignedIgUrl.toString());
  let assignedIgData: unknown = null;
  if (assignedIgRes.ok) {
    assignedIgData = await assignedIgRes.json().catch(() => null);
    const assignedIgParsed = igAccountsResponseSchema.safeParse(assignedIgData);
    const firstIg = assignedIgParsed.success
      ? assignedIgParsed.data.data[0]
      : undefined;
    if (firstIg) {
      return {
        igUserId: firstIg.id,
        username: firstIg.username ?? firstIg.id,
        accessToken: tokenParsed.access_token,
        expiresIn: tokenParsed.expires_in,
      };
    }
  } else {
    assignedIgData = await assignedIgRes.text().catch(() => null);
  }

  console.log(
    "[IG OAuth Debug]",
    JSON.stringify({
      scopes: debugScopes,
      granular_scopes: debugGranularScopes,
      accountsData,
      assignedIgStatus: assignedIgRes.status,
      assignedIgData,
      debugStatus: debugRes.status,
      debugData: debugJson,
      businessesData: businessesJson,
    })
  );

  // 6. Last-resort fallback to /me?fields=id,name
  const meUrl = new URL(`${GRAPH_API_BASE}/me`);
  meUrl.searchParams.set("fields", "id,name");
  meUrl.searchParams.set("access_token", tokenParsed.access_token);

  const meRes = await fetch(meUrl.toString());
  if (!meRes.ok) {
    const detail = await extractMetaErrorDetail(meRes);
    throw new Error(
      `Meta Graph profile lookup failed (${meRes.status}): ${detail}`
    );
  }

  const meJson: unknown = await meRes.json();
  const meParsed = meFallbackResponseSchema.safeParse(meJson);
  if (!meParsed.success) {
    const errParsed = metaErrorPayloadSchema.safeParse(meJson);
    const detail =
      errParsed.success && errParsed.data.error?.message
        ? errParsed.data.error.message
        : JSON.stringify(meJson).slice(0, 300);
    throw new Error(`Meta Graph profile lookup failed: ${detail}`);
  }

  return {
    igUserId: meParsed.data.id,
    username: meParsed.data.name,
    accessToken: tokenParsed.access_token,
    expiresIn: tokenParsed.expires_in,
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
