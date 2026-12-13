import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export interface NormalizedInstagramCommentEvent {
  type: "comment";
  igAccountId: string;
  commentId: string;
  mediaId: string | null;
  fromId: string;
  fromUsername: string | null;
  text: string;
  timestamp: number;
}

export interface NormalizedInstagramMessageEvent {
  type: "message";
  igAccountId: string;
  messageId: string;
  senderId: string;
  recipientId: string;
  text: string;
  timestamp: number;
  isEcho: boolean;
}

export type NormalizedInstagramEvent =
  | NormalizedInstagramCommentEvent
  | NormalizedInstagramMessageEvent;

const messagingItemSchema = z.object({
  sender: z.object({ id: z.string() }),
  recipient: z.object({ id: z.string() }),
  timestamp: z.number().optional(),
  message: z
    .object({
      mid: z.string(),
      text: z.string().optional(),
      is_echo: z.boolean().optional(),
    })
    .optional(),
});

const commentChangeValueSchema = z.object({
  id: z.string(),
  text: z.string().optional(),
  from: z
    .object({
      id: z.string(),
      username: z.string().optional(),
    })
    .optional(),
  media: z
    .object({
      id: z.string(),
    })
    .optional(),
  timestamp: z.union([z.number(), z.string()]).optional(),
});

const changeItemSchema = z.object({
  field: z.string(),
  value: z.unknown(),
});

const entrySchema = z.object({
  id: z.string(),
  time: z.number().optional(),
  messaging: z.array(messagingItemSchema).optional(),
  changes: z.array(changeItemSchema).optional(),
});

const instagramWebhookEnvelopeSchema = z.object({
  object: z.literal("instagram"),
  entry: z.array(entrySchema).default([]),
});

/**
 * Verifies Meta's `X-Hub-Signature-256` HMAC-SHA256 header against the exact
 * raw request body bytes using a constant-time comparison.
 */
export function verifyMetaSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string
): boolean {
  if (!signatureHeader || !appSecret || !signatureHeader.startsWith("sha256=")) {
    return false;
  }

  const providedHex = signatureHeader.slice("sha256=".length);
  if (!/^[0-9a-fA-F]{64}$/.test(providedHex)) {
    return false;
  }

  const expectedHex = createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest("hex");

  const providedBuffer = Buffer.from(providedHex, "hex");
  const expectedBuffer = Buffer.from(expectedHex, "hex");

  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(providedBuffer, expectedBuffer);
}

/**
 * Validates and normalizes Meta Instagram webhook payloads into a typed
 * discriminated union, filtering out `is_echo: true` messages.
 */
export function parseInstagramWebhookEvents(
  payload: unknown
): NormalizedInstagramEvent[] {
  const parsed = instagramWebhookEnvelopeSchema.safeParse(payload);
  if (!parsed.success) {
    return [];
  }

  const events: NormalizedInstagramEvent[] = [];

  for (const entry of parsed.data.entry) {
    const entryTime = entry.time ?? Date.now();

    for (const item of entry.messaging ?? []) {
      const message = item.message;
      if (!message) continue;

      const isEcho = message.is_echo === true;
      if (isEcho) continue;

      const text = message.text?.trim() ?? "";
      if (!text) continue;

      events.push({
        type: "message",
        igAccountId: entry.id,
        messageId: message.mid,
        senderId: item.sender.id,
        recipientId: item.recipient.id,
        text,
        timestamp: item.timestamp ?? entryTime,
        isEcho: false,
      });
    }

    for (const change of entry.changes ?? []) {
      if (change.field !== "comments") continue;

      const parsedComment = commentChangeValueSchema.safeParse(change.value);
      if (!parsedComment.success) continue;

      const comment = parsedComment.data;
      const text = comment.text?.trim() ?? "";
      if (!text || !comment.from?.id) continue;

      const parsedTimestamp =
        typeof comment.timestamp === "number"
          ? comment.timestamp
          : typeof comment.timestamp === "string" &&
              Number.isFinite(Number(comment.timestamp))
            ? Number(comment.timestamp)
            : entryTime;

      events.push({
        type: "comment",
        igAccountId: entry.id,
        commentId: comment.id,
        mediaId: comment.media?.id ?? null,
        fromId: comment.from.id,
        fromUsername: comment.from.username ?? null,
        text,
        timestamp: parsedTimestamp,
      });
    }
  }

  return events;
}
