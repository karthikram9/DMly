import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import {
  conversations,
  escalations,
  instagramAccounts,
  messages,
  type Conversation,
  type ConversationStatus,
  type Escalation,
  type Message,
  type MessageSender,
} from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";
import { sendInstagramDM, type DeliveryMode } from "@/modules/instagram/messenger";
import {
  ingestKnowledge,
  type KnowledgeChunkSummary,
} from "@/modules/knowledge/knowledge";

const uuidSchema = z.string().uuid("Invalid ID: must be a valid UUID");

export type InboxFilter = "all" | "needs_attention" | "ai_active" | "resolved";

export interface InboxThreadSummary {
  id: string;
  igThreadId: string;
  customerIgId: string;
  customerUsername: string | null;
  status: ConversationStatus;
  lastCustomerMessageAt: Date | null;
  updatedAt: Date;
  latestMessagePreview: string | null;
  latestMessageSender: MessageSender | null;
  openEscalationReason: string | null;
}

export interface InboxThreadDetail {
  conversation: Conversation;
  messages: Message[];
  escalations: Escalation[];
}

export async function listInboxThreads(
  businessId: string,
  filter: InboxFilter = "all"
): Promise<InboxThreadSummary[]> {
  return withTenant(businessId, async (tx) => {
    const [convRows, openEscalations, recentMessages] = await Promise.all([
      tx
        .select()
        .from(conversations)
        .where(eq(conversations.businessId, businessId))
        .orderBy(desc(conversations.updatedAt)),
      tx
        .select()
        .from(escalations)
        .where(
          and(
            eq(escalations.businessId, businessId),
            eq(escalations.status, "open")
          )
        )
        .orderBy(desc(escalations.createdAt)),
      tx
        .select({
          conversationId: messages.conversationId,
          content: messages.content,
          sender: messages.sender,
          createdAt: messages.createdAt,
        })
        .from(messages)
        .where(eq(messages.businessId, businessId))
        .orderBy(desc(messages.createdAt)),
    ]);

    const openEscalationByConv = new Map<string, string>();
    for (const esc of openEscalations) {
      if (!openEscalationByConv.has(esc.conversationId)) {
        openEscalationByConv.set(esc.conversationId, esc.reason);
      }
    }

    const latestMessageByConv = new Map<
      string,
      { content: string; sender: MessageSender }
    >();
    for (const msg of recentMessages) {
      if (!latestMessageByConv.has(msg.conversationId)) {
        latestMessageByConv.set(msg.conversationId, {
          content: msg.content,
          sender: msg.sender,
        });
      }
    }

    const summaries: InboxThreadSummary[] = convRows.map((conv) => {
      const latest = latestMessageByConv.get(conv.id);
      const openReason = openEscalationByConv.get(conv.id) ?? null;

      return {
        id: conv.id,
        igThreadId: conv.igThreadId,
        customerIgId: conv.customerIgId,
        customerUsername: conv.customerUsername,
        status: conv.status,
        lastCustomerMessageAt: conv.lastCustomerMessageAt,
        updatedAt: conv.updatedAt,
        latestMessagePreview: latest?.content ?? null,
        latestMessageSender: latest?.sender ?? null,
        openEscalationReason: openReason,
      };
    });

    if (filter === "needs_attention") {
      return summaries.filter(
        (item) =>
          item.status === "human_paused" || item.openEscalationReason !== null
      );
    }

    if (filter === "ai_active") {
      return summaries.filter(
        (item) =>
          item.status === "ai_active" && item.openEscalationReason === null
      );
    }

    if (filter === "resolved") {
      return summaries.filter((item) => item.status === "resolved");
    }

    return summaries;
  });
}

export async function getInboxThreadDetail(
  businessId: string,
  conversationId: string
): Promise<InboxThreadDetail | null> {
  const validConversationId = uuidSchema.parse(conversationId);

  return withTenant(businessId, async (tx) => {
    const [conversation] = await tx
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.id, validConversationId),
          eq(conversations.businessId, businessId)
        )
      )
      .limit(1);

    if (!conversation) {
      return null;
    }

    const [threadMessages, threadEscalations] = await Promise.all([
      tx
        .select()
        .from(messages)
        .where(
          and(
            eq(messages.conversationId, conversation.id),
            eq(messages.businessId, businessId)
          )
        )
        .orderBy(asc(messages.createdAt)),
      tx
        .select()
        .from(escalations)
        .where(
          and(
            eq(escalations.conversationId, conversation.id),
            eq(escalations.businessId, businessId)
          )
        )
        .orderBy(desc(escalations.createdAt)),
    ]);

    return {
      conversation,
      messages: threadMessages,
      escalations: threadEscalations,
    };
  });
}

function resolveIgUserId(
  conversation: Conversation,
  accounts: { igUserId: string }[],
  businessId: string
): string {
  const prefix = "dm_";
  const suffix = `_${conversation.customerIgId}`;
  if (
    conversation.igThreadId.startsWith(prefix) &&
    conversation.igThreadId.endsWith(suffix)
  ) {
    const extracted = conversation.igThreadId.slice(
      prefix.length,
      conversation.igThreadId.length - suffix.length
    );
    if (extracted.length > 0) {
      return extracted;
    }
  }

  return accounts[0]?.igUserId ?? `sim_ig_${businessId}`;
}

export async function sendHumanReply(
  businessId: string,
  userId: string,
  conversationId: string,
  text: string
): Promise<{ message: Message; conversation: Conversation } | null> {
  const validConversationId = uuidSchema.parse(conversationId);

  const lookup = await withTenant(businessId, async (tx) => {
    const [conversation] = await tx
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.id, validConversationId),
          eq(conversations.businessId, businessId)
        )
      )
      .limit(1);

    if (!conversation) {
      return null;
    }

    const accounts = await tx
      .select({ igUserId: instagramAccounts.igUserId })
      .from(instagramAccounts)
      .where(eq(instagramAccounts.businessId, businessId))
      .limit(5);

    return { conversation, accounts };
  });

  if (!lookup) {
    return null;
  }

  const igUserId = resolveIgUserId(
    lookup.conversation,
    lookup.accounts,
    businessId
  );
  const mode: DeliveryMode =
    lookup.conversation.customerIgId.startsWith("sim_") ||
    igUserId.startsWith("sim_ig_")
      ? "simulator"
      : "meta";

  const delivery = await sendInstagramDM({
    businessId,
    igUserId,
    recipientId: lookup.conversation.customerIgId,
    text,
    mode,
  });

  return withTenant(businessId, async (tx) => {
    const [updatedConversation] = await tx
      .update(conversations)
      .set({
        status: "human_paused",
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(conversations.id, validConversationId),
          eq(conversations.businessId, businessId)
        )
      )
      .returning();

    const [insertedMessage] = await tx
      .insert(messages)
      .values({
        conversationId: validConversationId,
        businessId,
        sender: "human",
        content: text,
        externalMessageId: delivery.externalMessageId,
      })
      .returning();

    await tx
      .update(escalations)
      .set({
        status: "resolved",
        resolvedByUserId: userId,
        resolvedAt: new Date(),
      })
      .where(
        and(
          eq(escalations.conversationId, validConversationId),
          eq(escalations.businessId, businessId),
          eq(escalations.status, "open")
        )
      );

    return {
      message: insertedMessage,
      conversation: updatedConversation,
    };
  });
}

export async function updateThreadStatus(
  businessId: string,
  conversationId: string,
  status: ConversationStatus
): Promise<Conversation | null> {
  const validConversationId = uuidSchema.parse(conversationId);

  return withTenant(businessId, async (tx) => {
    const [updated] = await tx
      .update(conversations)
      .set({
        status,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(conversations.id, validConversationId),
          eq(conversations.businessId, businessId)
        )
      )
      .returning();

    return updated ?? null;
  });
}

export async function saveReplyToFaq(
  businessId: string,
  title: string,
  content: string,
  escalationId?: string
): Promise<{ chunks: KnowledgeChunkSummary[] }> {
  const validEscalationId = escalationId
    ? uuidSchema.parse(escalationId)
    : undefined;

  const chunks = await ingestKnowledge(businessId, {
    sourceType: "faq",
    title,
    content,
  });

  if (validEscalationId) {
    await withTenant(businessId, async (tx) => {
      await tx
        .update(escalations)
        .set({ savedToFaq: true })
        .where(
          and(
            eq(escalations.id, validEscalationId),
            eq(escalations.businessId, businessId)
          )
        );
    });
  }

  return { chunks };
}
