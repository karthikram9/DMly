import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  businesses,
  conversations,
  instagramAccounts,
  messages,
} from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";
import { generateAgentReply } from "@/modules/agent/respond";
import { shouldTriggerCommentDM } from "./comment-filter";
import { sendInstagramDM, type DeliveryMode } from "./messenger";
import type { NormalizedInstagramEvent } from "./webhook";

export interface ReplyGeneratorInput {
  businessId: string;
  conversationId: string;
  customerIgId: string;
  customerUsername: string | null;
  text: string;
  eventType: "comment" | "message";
}

export interface ReplyGeneratorResult {
  replyText: string;
  confidenceScore?: number;
  trace?: Record<string, unknown>;
}

export interface ProcessInstagramEventsOptions {
  mode?: DeliveryMode;
  replyGenerator?: (
    input: ReplyGeneratorInput
  ) => Promise<ReplyGeneratorResult | null>;
}

export interface ProcessInstagramEventsResult {
  processed: number;
  skipped: number;
  repliesSent: number;
}

async function defaultReplyGenerator(
  input: ReplyGeneratorInput
): Promise<ReplyGeneratorResult | null> {
  const result = await generateAgentReply({
    businessId: input.businessId,
    conversationId: input.conversationId,
    customerMessage: input.text,
  });

  if (result.skipped) {
    return null;
  }

  return {
    replyText: result.reply,
    confidenceScore: result.confidence,
    trace: {
      ...result.trace,
      shouldEscalate: result.shouldEscalate,
      escalationReason: result.escalationReason,
    },
  };
}

export async function processInstagramEvents(
  events: NormalizedInstagramEvent[],
  options: ProcessInstagramEventsOptions = {}
): Promise<ProcessInstagramEventsResult> {
  const mode: DeliveryMode = options.mode ?? "meta";
  const replyGenerator = options.replyGenerator ?? defaultReplyGenerator;

  let processed = 0;
  let skipped = 0;
  let repliesSent = 0;

  for (const event of events) {
    if (event.type === "comment") {
      const filterResult = shouldTriggerCommentDM(event.text);
      if (!filterResult.trigger) {
        skipped += 1;
        continue;
      }
    }

    const [accountRow] = await db
      .select({
        businessId: instagramAccounts.businessId,
        aiEnabled: businesses.aiEnabled,
      })
      .from(instagramAccounts)
      .innerJoin(businesses, eq(businesses.id, instagramAccounts.businessId))
      .where(eq(instagramAccounts.igUserId, event.igAccountId))
      .limit(1);

    if (!accountRow) {
      skipped += 1;
      continue;
    }

    const { businessId, aiEnabled } = accountRow;
    const externalMessageId =
      event.type === "comment" ? event.commentId : event.messageId;
    const customerIgId =
      event.type === "comment" ? event.fromId : event.senderId;
    const customerUsername =
      event.type === "comment" ? event.fromUsername : null;
    const commentId = event.type === "comment" ? event.commentId : undefined;
    const igThreadId = `dm_${event.igAccountId}_${customerIgId}`;
    const eventTime = new Date(
      event.timestamp > 1e12 ? event.timestamp : event.timestamp * 1000
    );

    const inboundResult = await withTenant(businessId, async (tx) => {
      const [existingMessage] = await tx
        .select({ id: messages.id })
        .from(messages)
        .where(eq(messages.externalMessageId, externalMessageId))
        .limit(1);

      if (existingMessage) {
        return { duplicate: true as const };
      }

      const [existingConversation] = await tx
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.businessId, businessId),
            eq(conversations.customerIgId, customerIgId)
          )
        )
        .limit(1);

      let conversationId: string;
      let conversationStatus: "ai_active" | "human_paused" | "resolved";

      if (existingConversation) {
        const [updated] = await tx
          .update(conversations)
          .set({
            lastCustomerMessageAt: eventTime,
            ...(customerUsername ? { customerUsername } : {}),
            updatedAt: new Date(),
          })
          .where(eq(conversations.id, existingConversation.id))
          .returning();
        conversationId = updated.id;
        conversationStatus = updated.status;
      } else {
        const [created] = await tx
          .insert(conversations)
          .values({
            businessId,
            igThreadId,
            customerIgId,
            customerUsername,
            status: "ai_active",
            lastCustomerMessageAt: eventTime,
          })
          .returning();
        conversationId = created.id;
        conversationStatus = created.status;
      }

      await tx.insert(messages).values({
        conversationId,
        businessId,
        sender: "customer",
        content: event.text,
        externalMessageId,
      });

      return {
        duplicate: false as const,
        conversationId,
        conversationStatus,
      };
    });

    if (inboundResult.duplicate) {
      skipped += 1;
      continue;
    }

    processed += 1;

    if (!aiEnabled || inboundResult.conversationStatus === "human_paused") {
      continue;
    }

    const generated = await replyGenerator({
      businessId,
      conversationId: inboundResult.conversationId,
      customerIgId,
      customerUsername,
      text: event.text,
      eventType: event.type,
    });

    if (!generated || !generated.replyText.trim()) {
      continue;
    }

    const delivery = await sendInstagramDM({
      businessId,
      igUserId: event.igAccountId,
      recipientId: customerIgId,
      commentId,
      text: generated.replyText,
      mode,
    });

    if (delivery.delivered) {
      await withTenant(businessId, async (tx) => {
        await tx.insert(messages).values({
          conversationId: inboundResult.conversationId,
          businessId,
          sender: "ai",
          content: generated.replyText,
          externalMessageId: delivery.externalMessageId,
          confidenceScore: generated.confidenceScore ?? null,
          trace: generated.trace ?? null,
        });
      });
      repliesSent += 1;
    }
  }

  return {
    processed,
    skipped,
    repliesSent,
  };
}
