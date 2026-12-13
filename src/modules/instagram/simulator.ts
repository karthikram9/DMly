import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { encryptToken } from "@/lib/crypto/token";
import {
  conversations,
  instagramAccounts,
  messages,
  type Conversation,
  type Message,
} from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";
import {
  processInstagramEvents,
  type ProcessInstagramEventsResult,
} from "./processor";
import type { NormalizedInstagramEvent } from "./webhook";

export const SIM_CUSTOMER_IG_ID = "sim_customer_1";
export const SIM_DEFAULT_USERNAME = "demo_shopper";

export interface SimulatorThread {
  conversation: Conversation | null;
  messages: Message[];
}

export async function getSimulatorThread(
  businessId: string
): Promise<SimulatorThread> {
  return withTenant(businessId, async (tx) => {
    const [conversation] = await tx
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.businessId, businessId),
          eq(conversations.customerIgId, SIM_CUSTOMER_IG_ID)
        )
      )
      .limit(1);

    if (!conversation) {
      return { conversation: null, messages: [] };
    }

    const threadMessages = await tx
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversation.id))
      .orderBy(asc(messages.createdAt));

    return {
      conversation,
      messages: threadMessages,
    };
  });
}

export async function ensureSimulatorInstagramAccount(
  businessId: string
): Promise<string> {
  const simIgUserId = `sim_ig_${businessId}`;

  await withTenant(businessId, async (tx) => {
    const [existing] = await tx
      .select({ id: instagramAccounts.id })
      .from(instagramAccounts)
      .where(eq(instagramAccounts.igUserId, simIgUserId))
      .limit(1);

    if (!existing) {
      await tx.insert(instagramAccounts).values({
        businessId,
        igUserId: simIgUserId,
        username: "sim_account",
        encryptedAccessToken: encryptToken("simulator-token"),
      });
    }
  });

  return simIgUserId;
}

export async function simulateInstagramEvent(input: {
  businessId: string;
  type: "comment" | "message";
  text: string;
  customerUsername?: string;
}): Promise<{
  thread: SimulatorThread;
  result: ProcessInstagramEventsResult;
  filtered: boolean;
}> {
  const simIgUserId = await ensureSimulatorInstagramAccount(input.businessId);
  const now = Date.now();
  const externalId = `sim_in_${randomUUID()}`;

  const event: NormalizedInstagramEvent =
    input.type === "comment"
      ? {
          type: "comment",
          igAccountId: simIgUserId,
          commentId: externalId,
          mediaId: "sim_post_1",
          fromId: SIM_CUSTOMER_IG_ID,
          fromUsername: input.customerUsername ?? SIM_DEFAULT_USERNAME,
          text: input.text,
          timestamp: now,
        }
      : {
          type: "message",
          igAccountId: simIgUserId,
          messageId: externalId,
          senderId: SIM_CUSTOMER_IG_ID,
          recipientId: simIgUserId,
          text: input.text,
          timestamp: now,
          isEcho: false,
        };

  const result = await processInstagramEvents([event], { mode: "simulator" });
  const thread = await getSimulatorThread(input.businessId);
  const filtered =
    input.type === "comment" && result.processed === 0 && result.skipped > 0;

  return {
    thread,
    result,
    filtered,
  };
}

export async function resetSimulatorThread(businessId: string): Promise<void> {
  await withTenant(businessId, async (tx) => {
    await tx
      .delete(conversations)
      .where(
        and(
          eq(conversations.businessId, businessId),
          eq(conversations.customerIgId, SIM_CUSTOMER_IG_ID)
        )
      );
  });
}
