import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { decryptToken } from "@/lib/crypto/token";
import { instagramAccounts } from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";

export type DeliveryMode = "meta" | "simulator";

export interface SendInstagramDMInput {
  businessId: string;
  igUserId: string;
  recipientId: string;
  commentId?: string;
  text: string;
  mode: DeliveryMode;
}

export interface SendInstagramDMResult {
  delivered: boolean;
  externalMessageId: string;
}

const metaMessageResponseSchema = z.object({
  message_id: z.string().min(1).optional(),
  id: z.string().min(1).optional(),
});

/**
 * Unified outbound Instagram DM adapter supporting both Meta Graph API (`meta`)
 * and local testing (`simulator`).
 */
export async function sendInstagramDM(
  input: SendInstagramDMInput
): Promise<SendInstagramDMResult> {
  if (input.mode === "simulator") {
    return {
      delivered: true,
      externalMessageId: `sim_${randomUUID()}`,
    };
  }

  const [account] = await withTenant(input.businessId, async (tx) =>
    tx
      .select({
        encryptedAccessToken: instagramAccounts.encryptedAccessToken,
      })
      .from(instagramAccounts)
      .where(
        and(
          eq(instagramAccounts.businessId, input.businessId),
          eq(instagramAccounts.igUserId, input.igUserId)
        )
      )
      .limit(1)
  );

  if (!account) {
    throw new Error(
      `Instagram account ${input.igUserId} not found for business ${input.businessId}`
    );
  }

  const accessToken = decryptToken(account.encryptedAccessToken);
  const recipient = input.commentId
    ? { comment_id: input.commentId }
    : { id: input.recipientId };

  const response = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(input.igUserId)}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        recipient,
        message: { text: input.text },
      }),
    }
  );

  if (!response.ok) {
    const errBody = await response.text().catch(() => "");
    console.error("[IG Send Error]", response.status, errBody);
    throw new Error(
      `Meta Graph API DM send failed with HTTP ${response.status}: ${errBody}`
    );
  }

  const parsed = metaMessageResponseSchema.safeParse(await response.json());
  const externalMessageId =
    parsed.success && (parsed.data.message_id ?? parsed.data.id)
      ? (parsed.data.message_id ?? parsed.data.id ?? `ig_${randomUUID()}`)
      : `ig_${randomUUID()}`;

  return {
    delivered: true,
    externalMessageId,
  };
}
