import Link from "next/link";
import type { ReactNode } from "react";

interface AuthSplitShellProps {
  children: ReactNode;
}

export function AuthSplitShell({ children }: AuthSplitShellProps) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-white lg:grid-cols-2">
      {/* Left Panel (50%, hidden on small mobile, #16794C Forest Green) */}
      <aside className="hidden flex-col justify-between bg-[#16794C] p-10 text-white lg:flex xl:p-14">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-white text-[#16794C]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </span>
            <span className="font-serif text-[24px] font-semibold tracking-[-0.15px] text-white">
              DMly
            </span>
          </Link>
          <span className="text-[13px] font-medium text-[#E8F4E9]">
            AI Sales &amp; Support for Instagram
          </span>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-col gap-6">
          {/* Clean Card Illustration */}
          <div className="rounded-[18px] border border-white/15 bg-white p-5 text-[#202923] shadow-sm">
            <div className="flex items-center justify-between border-b border-[#D3DDD5] pb-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#16794C]" />
                <span className="font-mono text-[12px] font-medium text-[#202923]">
                  @buyer_inquiry
                </span>
              </div>
              <span className="rounded-full bg-[#E8F4E9] px-2.5 py-0.5 text-[11px] font-semibold text-[#003920]">
                AI Resolved
              </span>
            </div>

            <div className="mt-3 space-y-2.5">
              <div className="max-w-[85%] rounded-[12px] border border-[#D3DDD5] bg-[#F3F7F4] px-3 py-2 text-[13px] text-[#202923]">
                Is the 500g Mango Pickle in stock &amp; ready to ship?
              </div>
              <div className="ml-auto max-w-[88%] rounded-[12px] bg-[#16794C] px-3 py-2 text-[13px] text-white">
                Yes! In stock at ₹299. Ships across India in 3–5 days. Here is
                your checkout link.
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="font-serif text-[32px] font-semibold leading-[38px] tracking-[-0.4px] text-white text-balance">
              Launch your Instagram AI agent in five minutes.
            </h2>
            <p className="text-[14px] leading-[22px] text-[#E8F4E9] text-pretty">
              Turn high-intent comments into private DMs, answer from your real
              product catalog, and hand off edge cases to your team.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-5 text-[12px] font-medium text-[#E8F4E9]">
          <span>14-day free trial · No credit card required</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E8F4E9]" />
            Meta API Verified
          </span>
        </div>
      </aside>

      {/* Right Panel (50%, #FFFFFF Pure White) */}
      <main className="flex flex-col justify-center bg-white px-6 py-12 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Link
              href="/"
              className="flex items-center gap-2 text-[#202923]"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#16794C] text-white">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </span>
              <span className="font-serif text-[22px] font-semibold">DMly</span>
            </Link>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
