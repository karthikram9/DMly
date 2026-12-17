import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { processInstagramEvents } from "@/modules/instagram/processor";
import {
  parseInstagramWebhookEvents,
  verifyMetaSignature,
} from "@/modules/instagram/webhook";

function safeTokenEquals(provided: string | null, expected: string): boolean {
  if (!provided || !expected) {
    return false;
  }

  const providedBuf = Buffer.from(provided, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return timingSafeEqual(providedBuf, expectedBuf);
}

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const verifyToken = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (
    mode === "subscribe" &&
    challenge !== null &&
    safeTokenEquals(verifyToken, env.META_VERIFY_TOKEN)
  ) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export async function POST(request: Request): Promise<NextResponse> {
  const rawBody = await request.text();
  const signatureHeader = request.headers.get("x-hub-signature-256");

  const isValid = verifyMetaSignature(
    rawBody,
    signatureHeader,
    env.META_APP_SECRET
  );

  if (!isValid) {
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 401 }
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const events = parseInstagramWebhookEvents(payload);
  const summary = await processInstagramEvents(events, { mode: "meta" });

  console.log("[IG Webhook]", {
    eventsCount: events.length,
    igAccountIds: events.map((e) => e.igAccountId),
    ...summary,
  });

  return NextResponse.json(
    {
      received: true,
      eventsCount: events.length,
      ...summary,
    },
    { status: 200 }
  );
}
