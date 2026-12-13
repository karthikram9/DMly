import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { DashboardNav } from "@/components/dashboard-nav";
import { LogoutButton } from "@/components/logout-button";
import { db } from "@/lib/db";
import { businesses } from "@/lib/db/schema";
import { getSession } from "@/modules/auth/session";

async function AuthenticatedShell({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const [business] = await db
    .select()
    .from(businesses)
    .where(
      and(
        eq(businesses.id, session.businessId),
        eq(businesses.ownerId, session.userId)
      )
    )
    .limit(1);

  if (!business) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-[#F3F7F4] text-[#202923]">
      <aside className="flex w-full flex-col justify-between border-b border-[#D3DDD5] bg-[#DFE8E0] px-4 py-5 md:fixed md:inset-y-0 md:left-0 md:w-[248px] md:border-b-0 md:border-r">
        <div className="space-y-5">
          <div className="space-y-3 px-1">
            <div className="flex items-center justify-between">
              <span className="font-serif text-[28px] font-semibold leading-none tracking-[-0.25px] text-[#202923]">
                DMly
              </span>
              <span className="rounded-full bg-[#E8F4E9] px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.3px] text-[#003920]">
                Workspace
              </span>
            </div>

            <div
              title={business.name}
              className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#D3DDD5] bg-white px-3 py-1 font-mono text-[12px] font-medium text-[#202923]"
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-[#16794C]"
                aria-hidden="true"
              />
              <span className="truncate">@{business.slug}</span>
            </div>
          </div>

          <DashboardNav />
        </div>

        <div className="mt-6 space-y-2.5 border-t border-[#D3DDD5] pt-4">
          <p className="truncate px-1 text-xs text-[#566158]">{session.email}</p>
          <LogoutButton />
        </div>
      </aside>

      <div className="min-h-screen md:pl-[248px]">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-[#D3DDD5] bg-white/90 px-6 backdrop-blur-xs md:px-8">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-semibold text-[#202923]">
              {business.name}
            </span>
            <span className="hidden text-xs text-[#718078] sm:inline">
              · Instagram AI Workspace
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/simulator"
              className="rounded-[10px] border border-[#D3DDD5] bg-white px-3 py-1.5 text-xs font-medium text-[#202923] transition-colors duration-100 ease-out hover:bg-[#EEF2EB]"
            >
              Test in simulator
            </Link>
            <Link
              href="/dashboard/inbox"
              className="rounded-[10px] bg-[#16794C] px-3 py-1.5 text-xs font-medium text-white transition-colors duration-100 ease-out hover:bg-[#12643F]"
            >
              Review handoffs
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-[1200px] p-6 md:p-8">{children}</main>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F3F7F4] text-sm text-[#566158]">
          Loading workspace...
        </div>
      }
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
