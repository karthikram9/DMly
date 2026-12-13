import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import {
  getSimulatorThread,
  resetSimulatorThread,
  simulateInstagramEvent,
} from "@/modules/instagram/simulator";

const simulatorPostSchema = z.object({
  type: z.enum(["comment", "message"]),
  text: z
    .string()
    .trim()
    .min(1, "Message text is required")
    .max(2000, "Message text must be at most 2000 characters"),
  customerUsername: z.string().trim().min(1).max(60).optional(),
});

export async function GET(): Promise<NextResponse> {
  let businessId: string;
  try {
    const ctx = await requireSession();
    businessId = ctx.businessId;
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    throw error;
  }

  const thread = await getSimulatorThread(businessId);
  return NextResponse.json(thread, { status: 200 });
}

export async function POST(request: Request): Promise<NextResponse> {
  let businessId: string;
  try {
    const ctx = await requireSession();
    businessId = ctx.businessId;
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    throw error;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const parsed = simulatorPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid simulator input",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const outcome = await simulateInstagramEvent({
    businessId,
    type: parsed.data.type,
    text: parsed.data.text,
    customerUsername: parsed.data.customerUsername,
  });

  return NextResponse.json(
    {
      conversation: outcome.thread.conversation,
      messages: outcome.thread.messages,
      result: outcome.result,
      filtered: outcome.filtered,
    },
    { status: 200 }
  );
}

export async function DELETE(): Promise<NextResponse> {
  let businessId: string;
  try {
    const ctx = await requireSession();
    businessId = ctx.businessId;
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    throw error;
  }

  await resetSimulatorThread(businessId);
  return NextResponse.json({ ok: true }, { status: 200 });
}
