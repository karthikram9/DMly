"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { DashboardOverviewData } from "@/modules/dashboard/overview";
import type { DemoSeedResult } from "@/modules/dashboard/demo-seed";

interface OverviewClientProps {
  initialData: DashboardOverviewData;
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function OverviewClient({ initialData }: OverviewClientProps) {
  const router = useRouter();
  const [data, setData] = useState<DashboardOverviewData>(initialData);
  const [seeding, setSeeding] = useState(false);
  const [togglingAi, setTogglingAi] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  async function refreshOverview() {
    const response = await fetch("/api/dashboard/overview", {
      cache: "no-store",
    });
    if (response.ok) {
      const json = (await response.json()) as {
        overview?: DashboardOverviewData;
      };
      if (json.overview) {
        setData(json.overview);
      }
    }
  }

  async function handleSeedDemo() {
    setSeeding(true);
    setBanner(null);
    try {
      const response = await fetch("/api/demo/seed", { method: "POST" });
      if (response.ok) {
        const json = (await response.json()) as { result?: DemoSeedResult };
        const res = json.result;
        await refreshOverview();
        router.refresh();
        if (
          res &&
          res.productsSeeded === 0 &&
          res.policiesSeeded === 0 &&
          res.faqsSeeded === 0 &&
          res.conversationsSeeded === 0
        ) {
          setBanner("Demo data is already present in this workspace.");
        } else {
          setBanner(
            `Seeded Grandma's Artisan Pickles demo (${res?.productsSeeded ?? 0} products, ${res?.policiesSeeded ?? 0} policies, ${res?.faqsSeeded ?? 0} FAQs).`
          );
        }
      }
    } finally {
      setSeeding(false);
    }
  }

  async function handleToggleAi() {
    setTogglingAi(true);
    setBanner(null);
    const nextEnabled = !data.business.aiEnabled;
    try {
      const response = await fetch("/api/business", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.business.name,
          brandDescription: data.business.brandDescription,
          location: data.business.location,
          toneOfVoice: data.business.toneOfVoice,
          primaryCtaUrl: data.business.primaryCtaUrl,
          escalationContact: data.business.escalationContact,
          aiEnabled: nextEnabled,
        }),
      });
      if (response.ok) {
        setData((prev) => ({
          ...prev,
          business: { ...prev.business, aiEnabled: nextEnabled },
        }));
        router.refresh();
      }
    } finally {
      setTogglingAi(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Top Header Bar */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-[28px] font-semibold leading-[34px] tracking-[-0.25px] text-[#202923] md:text-[36px] md:leading-[42px] md:tracking-[-0.5px]">
            Overview
          </h1>
          <p className="mt-1 text-[14px] leading-[20px] text-[#566158]">
            Buyer inquiries, AI Agent resolution, and human handoffs for{" "}
            <span className="font-medium text-[#202923]">
              {data.business.name}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedDemo()}
            className="rounded-[10px] border border-[#D3DDD5] bg-white px-4 py-2 text-[14px] font-medium text-[#202923] transition-colors duration-100 ease-out hover:bg-[#EEF2EB] disabled:opacity-50"
          >
            {seeding ? "Seeding..." : "Seed demo data"}
          </button>

          <button
            type="button"
            disabled={togglingAi}
            onClick={() => void handleToggleAi()}
            className={`inline-flex items-center gap-2 rounded-[10px] px-4 py-2 text-[14px] font-medium transition-colors duration-100 ease-out disabled:opacity-50 ${
              data.business.aiEnabled
                ? "bg-[#16794C] text-white hover:bg-[#12643F]"
                : "border border-[#D3DDD5] bg-white text-[#566158] hover:bg-[#EEF2EB]"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                data.business.aiEnabled ? "bg-[#E8F4E9]" : "bg-[#88948A]"
              }`}
            />
            {data.business.aiEnabled ? "AI Agent active" : "AI Agent paused"}
          </button>
        </div>
      </header>

      {banner && (
        <div
          role="status"
          className="rounded-[14px] border border-[#D3DDD5] bg-[#E8F4E9] px-4 py-3 text-[14px] text-[#003920]"
        >
          {banner}
        </div>
      )}

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[16px] border border-[#D3DDD5] bg-white p-5 shadow-[var(--shadow-editorial)]">
          <p className="text-[12px] font-medium tracking-[0.1px] text-[#566158]">
            Total conversations
          </p>
          <p className="mt-2 font-serif text-[32px] font-semibold leading-[38px] tabular-nums text-[#202923]">
            {data.totalConversations}
          </p>
        </div>

        <div className="rounded-[16px] border border-[#D3DDD5] bg-white p-5 shadow-[var(--shadow-editorial)]">
          <p className="text-[12px] font-medium tracking-[0.1px] text-[#566158]">
            AI resolution rate
          </p>
          <p className="mt-2 font-serif text-[32px] font-semibold leading-[38px] tabular-nums text-[#16794C]">
            {data.aiResolutionRate}%
          </p>
        </div>

        <div className="rounded-[16px] border border-[#D3DDD5] bg-white p-5 shadow-[var(--shadow-editorial)]">
          <p className="text-[12px] font-medium tracking-[0.1px] text-[#566158]">
            Needs attention
          </p>
          <p className="mt-2 font-serif text-[32px] font-semibold leading-[38px] tabular-nums text-[#202923]">
            {data.openEscalationsCount}
          </p>
        </div>

        <div className="rounded-[16px] border border-[#D3DDD5] bg-white p-5 shadow-[var(--shadow-editorial)]">
          <p className="text-[12px] font-medium tracking-[0.1px] text-[#566158]">
            Products indexed
          </p>
          <p className="mt-2 font-serif text-[32px] font-semibold leading-[38px] tabular-nums text-[#202923]">
            {data.productsCount}
          </p>
        </div>
      </section>

      {/* 2-Column Main Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column */}
        <div className="space-y-6 lg:col-span-7">
          {/* Knowledge Readiness Card */}
          <section className="rounded-[16px] border border-[#D3DDD5] bg-white p-6 shadow-[var(--shadow-editorial)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="font-serif text-[22px] font-semibold leading-[28px] tracking-[-0.15px] text-[#202923]">
                    Knowledge readiness
                  </h2>
                  <span className="rounded-full bg-[#E8F4E9] px-2.5 py-0.5 font-mono text-[12px] font-medium tabular-nums text-[#003920]">
                    {data.readiness.score}%
                  </span>
                </div>
                <p className="mt-1 text-[13px] leading-[18px] text-[#566158]">
                  Catalog, active policies, and FAQ coverage for grounded replies.
                </p>
              </div>

              <Link
                href="/dashboard/knowledge"
                className="rounded-[10px] bg-[#16794C] px-3.5 py-2 text-[12px] font-medium text-white transition-colors duration-100 ease-out hover:bg-[#12643F]"
              >
                Sync catalog
              </Link>
            </div>

            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#EEF2EB]">
              <div
                className="h-full rounded-full bg-[#16794C] transition-all duration-200 ease-out"
                style={{ width: `${data.readiness.score}%` }}
              />
            </div>

            {data.readiness.warnings.length > 0 && (
              <div className="mt-4 rounded-[14px] border border-[#D3DDD5] bg-[#FEF6E6] p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-semibold text-[#7A4F01]">
                    Missing critical knowledge ({data.readiness.warnings.length})
                  </p>
                  <Link
                    href="/dashboard/knowledge"
                    className="text-[12px] font-semibold text-[#16794C] underline underline-offset-2"
                  >
                    Fix gaps
                  </Link>
                </div>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-[13px] leading-[18px] text-[#7A4F01]">
                  {data.readiness.warnings.slice(0, 3).map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Recent Escalations Table */}
          <section className="rounded-[16px] border border-[#D3DDD5] bg-white p-6 shadow-[var(--shadow-editorial)]">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-[22px] font-semibold leading-[28px] tracking-[-0.15px] text-[#202923]">
                Human handoffs
              </h2>
              <Link
                href="/dashboard/inbox"
                className="text-[12px] font-medium text-[#16794C] hover:underline"
              >
                Review handoffs →
              </Link>
            </div>

            {data.recentEscalations.length === 0 ? (
              <p className="mt-4 rounded-[14px] border border-dashed border-[#D3DDD5] py-8 text-center text-[13px] text-[#718078]">
                No human handoffs yet. Seed demo data or test in simulator.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-[14px]">
                  <thead>
                    <tr className="border-b border-[#D3DDD5] text-[11px] font-semibold uppercase tracking-[0.3px] text-[#718078]">
                      <th className="pb-2.5">Customer</th>
                      <th className="pb-2.5">Reason</th>
                      <th className="pb-2.5">Time</th>
                      <th className="pb-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EB]">
                    {data.recentEscalations.map((esc) => (
                      <tr
                        key={esc.id}
                        className="transition-colors duration-100 hover:bg-[#F3F7F4]"
                      >
                        <td className="py-3 pr-3 font-mono text-[12px] font-medium text-[#202923]">
                          <Link
                            href="/dashboard/inbox"
                            className="hover:text-[#16794C] hover:underline"
                          >
                            @{esc.customerHandle}
                          </Link>
                        </td>
                        <td className="py-3 pr-3 text-[13px] text-[#566158]">
                          {esc.reason}
                        </td>
                        <td className="py-3 pr-3 font-mono text-[12px] tabular-nums text-[#718078]">
                          {formatRelativeTime(esc.createdAt)}
                        </td>
                        <td className="py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              esc.status === "open"
                                ? "bg-[#FEF6E6] text-[#7A4F01]"
                                : "bg-[#E8F4E9] text-[#003920]"
                            }`}
                          >
                            {esc.status === "open" ? "Needs agent" : "Resolved"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: iPhone-Framed Live Instagram DM Preview */}
        <div className="lg:col-span-5">
          <div className="mx-auto max-w-[344px] rounded-[36px] border-[6px] border-[#202923] bg-white p-4 shadow-[var(--shadow-editorial)]">
            <div className="mx-auto mb-3 h-4 w-24 rounded-full bg-[#202923]" />

            <div className="flex items-center justify-between border-b border-[#D3DDD5] pb-3">
              <div>
                <p className="font-mono text-[12px] font-medium text-[#202923]">
                  {data.latestThread
                    ? `@${data.latestThread.customerHandle}`
                    : "Live Instagram DM"}
                </p>
                <p className="text-[11px] text-[#718078]">Buyer inquiry</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  data.latestThread?.status === "human_paused"
                    ? "bg-[#FEF6E6] text-[#7A4F01]"
                    : "bg-[#E8F4E9] text-[#003920]"
                }`}
              >
                {data.latestThread?.status === "human_paused"
                  ? "Human handoff"
                  : "AI handled"}
              </span>
            </div>

            <div className="my-4 flex min-h-[240px] flex-col gap-2.5 rounded-[14px] bg-[#F3F7F4] p-3">
              {!data.latestThread || data.latestThread.messages.length === 0 ? (
                <p className="m-auto text-center text-[12px] text-[#718078]">
                  No DM threads yet. Test in simulator or seed demo data.
                </p>
              ) : (
                data.latestThread.messages.map((msg) => {
                  const isCustomer = msg.sender === "customer";
                  return (
                    <div
                      key={msg.id}
                      className={`max-w-[85%] rounded-[14px] px-3 py-2 text-[13px] leading-[18px] ${
                        isCustomer
                          ? "self-end bg-[#16794C] text-white"
                          : "self-start border border-[#D3DDD5] bg-white text-[#202923]"
                      }`}
                    >
                      {msg.content}
                    </div>
                  );
                })
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/dashboard/simulator"
                className="rounded-[10px] border border-[#D3DDD5] bg-white px-3 py-2 text-center text-[12px] font-medium text-[#202923] transition-colors duration-100 ease-out hover:bg-[#EEF2EB]"
              >
                Test in simulator
              </Link>
              <Link
                href="/dashboard/inbox"
                className="rounded-[10px] bg-[#16794C] px-3 py-2 text-center text-[12px] font-medium text-white transition-colors duration-100 ease-out hover:bg-[#12643F]"
              >
                Take over thread
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
