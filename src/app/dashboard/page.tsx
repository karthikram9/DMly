import { redirect } from "next/navigation";
import { Suspense } from "react";
import { OverviewClient } from "@/components/dashboard/overview-client";
import { getSession } from "@/modules/auth/session";
import { getDashboardOverview } from "@/modules/dashboard/overview";

async function OverviewContent() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const overview = await getDashboardOverview(session.businessId);
  if (!overview) {
    redirect("/login");
  }

  return <OverviewClient initialData={overview} />;
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-[#DCE5DD] bg-white p-6 text-sm text-[#5A7365]">
          Loading overview...
        </div>
      }
    >
      <OverviewContent />
    </Suspense>
  );
}
