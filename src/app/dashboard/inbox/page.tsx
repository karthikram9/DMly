import { redirect } from "next/navigation";
import { Suspense } from "react";
import { InboxView } from "@/components/hitl/inbox-view";
import { getSession } from "@/modules/auth/session";
import {
  getInboxThreadDetail,
  listInboxThreads,
} from "@/modules/hitl/inbox";

async function InboxContent() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const threads = await listInboxThreads(session.businessId, "all");
  const firstThread = threads[0]
    ? await getInboxThreadDetail(session.businessId, threads[0].id)
    : null;

  return (
    <InboxView
      initialThreads={threads.map((thread) => ({
        id: thread.id,
        customerIgId: thread.customerIgId,
        customerUsername: thread.customerUsername,
        status: thread.status,
        updatedAt: thread.updatedAt.toISOString(),
        latestMessagePreview: thread.latestMessagePreview,
        latestMessageSender: thread.latestMessageSender,
        openEscalationReason: thread.openEscalationReason,
      }))}
      initialDetail={
        firstThread
          ? {
              conversation: {
                id: firstThread.conversation.id,
                customerIgId: firstThread.conversation.customerIgId,
                customerUsername: firstThread.conversation.customerUsername,
                status: firstThread.conversation.status,
              },
              messages: firstThread.messages.map((msg) => ({
                id: msg.id,
                sender: msg.sender,
                content: msg.content,
                confidenceScore: msg.confidenceScore,
                trace: msg.trace,
                createdAt: msg.createdAt.toISOString(),
              })),
              escalations: firstThread.escalations.map((esc) => ({
                id: esc.id,
                reason: esc.reason,
                status: esc.status,
                savedToFaq: esc.savedToFaq,
                createdAt: esc.createdAt.toISOString(),
              })),
            }
          : null
      }
    />
  );
}

export default function InboxPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-[#DCE5DD] bg-white p-6 text-sm text-[#5A6B60] shadow-sm">
          Loading Inbox (HITL)...
        </div>
      }
    >
      <InboxContent />
    </Suspense>
  );
}
