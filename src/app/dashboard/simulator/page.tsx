import { redirect } from "next/navigation";
import { Suspense } from "react";
import { IgSimulator } from "@/components/simulator/ig-simulator";
import { getSession } from "@/modules/auth/session";
import { getSimulatorThread } from "@/modules/instagram/simulator";
import { getBusinessProfile } from "@/modules/knowledge/business-profile";

async function SimulatorContent() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const [business, thread] = await Promise.all([
    getBusinessProfile(session.businessId),
    getSimulatorThread(session.businessId),
  ]);

  if (!business) {
    redirect("/login");
  }

  return (
    <IgSimulator
      businessName={business.name}
      initialConversation={
        thread.conversation
          ? {
              id: thread.conversation.id,
              status: thread.conversation.status,
              customerUsername: thread.conversation.customerUsername,
            }
          : null
      }
      initialMessages={thread.messages.map((message) => ({
        id: message.id,
        sender: message.sender,
        content: message.content,
        createdAt: message.createdAt.toISOString(),
      }))}
    />
  );
}

export default function SimulatorPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          Loading IG Simulator...
        </div>
      }
    >
      <SimulatorContent />
    </Suspense>
  );
}
