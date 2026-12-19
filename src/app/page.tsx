import Link from "next/link";
import { Suspense } from "react";
import { SplashScreen } from "@/components/splash-screen";
import { getSession } from "@/modules/auth/session";

async function HeaderAuthActions() {
  const session = await getSession();

  if (session) {
    return (
      <div className="flex items-center gap-3">
        <span className="hidden font-mono text-[12px] text-[#566158] sm:inline">
          {session.email}
        </span>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center whitespace-nowrap rounded-[10px] border border-[#16794C] bg-[#16794C] px-4 py-2 text-[14px] font-medium text-white transition-opacity duration-100 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16794C]"
        >
          Go to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/login"
        className="hidden items-center justify-center rounded-[10px] px-4 py-2 text-[14px] font-medium text-[#202923] transition-colors duration-100 hover:bg-[#EEF2EB] sm:inline-flex"
      >
        Sign in
      </Link>
      <Link
        href="/signup"
        className="inline-flex items-center justify-center whitespace-nowrap rounded-[10px] border border-[#16794C] bg-[#16794C] px-4 py-2 text-[14px] font-medium text-white transition-opacity duration-100 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16794C]"
      >
        Get Started
      </Link>
    </div>
  );
}

async function HeroPrimaryCta() {
  const session = await getSession();
  const href = session ? "/dashboard" : "/signup";
  const label = session ? "Go to Dashboard" : "Get Started";

  return (
    <Link
      href={href}
      className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-[#16794C] bg-[#16794C] px-6 py-2.5 text-[14px] font-medium text-white transition-opacity duration-100 hover:opacity-95"
    >
      <span>{label}</span>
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
        <path d="M5 12h14" />
        <path d="m12 5 7 7-7 7" />
      </svg>
    </Link>
  );
}

async function PreviewCta() {
  const session = await getSession();
  return (
    <Link
      href={session ? "/dashboard/simulator" : "/signup"}
      className="inline-flex items-center justify-center rounded-[10px] border border-[#D3DDD5] bg-white px-4 py-2 text-[14px] font-medium text-[#202923] transition-colors duration-100 hover:bg-[#EEF2EB]"
    >
      {session ? "Open Simulator" : "Create workspace"}
    </Link>
  );
}

async function FinalCtaActions() {
  const session = await getSession();

  if (session) {
    return (
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center rounded-[10px] bg-white px-6 py-2.5 text-[14px] font-medium text-[#16794C] transition-opacity duration-100 hover:opacity-95"
        >
          Go to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <Link
        href="/signup"
        className="inline-flex items-center justify-center rounded-[10px] bg-white px-6 py-2.5 text-[14px] font-medium text-[#16794C] transition-opacity duration-100 hover:opacity-95"
      >
        Get Started
      </Link>
      <Link
        href="/login"
        className="inline-flex items-center justify-center rounded-[10px] border border-white bg-transparent px-6 py-2.5 text-[14px] font-medium text-white transition-opacity duration-100 hover:opacity-90"
      >
        Sign in
      </Link>
    </div>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F3F7F4] text-[#202923] font-sans antialiased">
      <SplashScreen />
      {/* Top Site Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#D3DDD5] bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6 lg:px-8">
          <Link
            href="#top"
            className="flex items-center gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16794C]"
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
            <span className="font-serif text-[22px] font-semibold leading-[28px] tracking-[-0.15px] text-[#202923]">
              DMly
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
            <a
              href="#how-it-works"
              className="text-[14px] font-medium text-[#566158] transition-colors duration-100 hover:text-[#202923]"
            >
              How it works
            </a>
            <a
              href="#features"
              className="text-[14px] font-medium text-[#566158] transition-colors duration-100 hover:text-[#202923]"
            >
              Features
            </a>
            <a
              href="#live-preview"
              className="text-[14px] font-medium text-[#566158] transition-colors duration-100 hover:text-[#202923]"
            >
              Live preview
            </a>
            <a
              href="#faq"
              className="text-[14px] font-medium text-[#566158] transition-colors duration-100 hover:text-[#202923]"
            >
              FAQ
            </a>
          </nav>

          <Suspense
            fallback={
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="hidden items-center justify-center rounded-[10px] px-4 py-2 text-[14px] font-medium text-[#202923] transition-colors duration-100 hover:bg-[#EEF2EB] sm:inline-flex"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center whitespace-nowrap rounded-[10px] border border-[#16794C] bg-[#16794C] px-4 py-2 text-[14px] font-medium text-white transition-opacity duration-100 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16794C]"
                >
                  Get Started
                </Link>
              </div>
            }
          >
            <HeaderAuthActions />
          </Suspense>
        </div>
      </header>

      <main id="top" className="flex flex-1 flex-col">
        {/* 1. Hero Section + Product Dashboard Preview */}
        <section className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 pb-8 pt-10 lg:px-8">
          <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D3DDD5] bg-[#E8F4E9] px-4 py-1 text-[12px] font-medium text-[#003920]">
              <span
                className="h-2 w-2 rounded-full bg-[#16794C]"
                aria-hidden="true"
              />
              Built for Instagram Creators &amp; D2C Brands
            </span>

            <h1 className="font-serif text-[28px] font-semibold leading-[34px] tracking-[-0.25px] text-[#202923] text-balance md:text-[36px] md:leading-[42px] md:tracking-[-0.5px]">
              Turn Instagram Conversations Into Customers.
            </h1>

            <p className="max-w-prose text-[15px] leading-[24px] text-[#566158] text-pretty">
              Meet your AI sales assistant that answers questions, understands
              your products, and turns interested followers into buyers.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Suspense
                fallback={
                  <Link
                    href="/signup"
                    className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-[#16794C] bg-[#16794C] px-6 py-2.5 text-[14px] font-medium text-white transition-opacity duration-100 hover:opacity-95"
                  >
                    <span>Get Started</span>
                  </Link>
                }
              >
                <HeroPrimaryCta />
              </Suspense>

              <a
                href="#live-preview"
                className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-[#D3DDD5] bg-white px-6 py-2.5 text-[14px] font-medium text-[#202923] transition-colors duration-100 hover:bg-[#EEF2EB]"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4 text-[#16794C]"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polygon points="10 8 16 12 10 16 10 8" />
                </svg>
                <span>See How It Works</span>
              </a>
            </div>
          </div>

          {/* Product Workspace Preview */}
          <div className="overflow-hidden rounded-[18px] border border-[#D3DDD5] bg-white shadow-[var(--shadow-editorial)]">
            {/* Window Chrome */}
            <div className="flex items-center justify-between gap-4 border-b border-[#D3DDD5] bg-[#EEF2EB] px-4 py-2">
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full bg-[#88948A]"
                  aria-hidden="true"
                />
                <span
                  className="h-2.5 w-2.5 rounded-full bg-[#88948A]"
                  aria-hidden="true"
                />
                <span
                  className="h-2.5 w-2.5 rounded-full bg-[#88948A]"
                  aria-hidden="true"
                />
                <span className="ml-2 font-mono text-[12px] font-medium text-[#566158]">
                  dmly / dashboard / inbox
                </span>
              </div>
              <span className="rounded-full bg-[#E8F4E9] px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.3px] text-[#003920]">
                AI Agent Active
              </span>
            </div>

            {/* App Shell Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Mini Sidebar */}
              <div className="hidden flex-col justify-between gap-6 border-r border-[#D3DDD5] bg-[#DFE8E0] p-4 lg:col-span-3 lg:flex">
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-2 px-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#16794C] text-xs font-bold text-white">
                      D
                    </span>
                    <span className="text-[14px] font-medium text-[#202923]">
                      Your Brand
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between rounded-[10px] bg-[#16794C] px-3.5 py-2 text-white">
                      <span className="text-[12px] font-medium">Inbox</span>
                      <span className="rounded-full bg-white px-1.5 text-[11px] font-semibold tabular-nums text-[#16794C]">
                        2
                      </span>
                    </div>
                    <div className="rounded-[10px] px-3.5 py-2 text-[12px] font-medium text-[#202923]">
                      Knowledge Base
                    </div>
                    <div className="rounded-[10px] px-3.5 py-2 text-[12px] font-medium text-[#202923]">
                      IG Simulator
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-[14px] border border-[#D3DDD5] bg-white px-3 py-2">
                  <span className="text-[11px] font-semibold text-[#202923]">
                    IG Webhook
                  </span>
                  <span className="font-mono text-[12px] font-medium text-[#16794C]">
                    Ready
                  </span>
                </div>
              </div>

              {/* Thread List */}
              <div className="divide-y divide-[#D3DDD5] border-b border-[#D3DDD5] lg:col-span-4 lg:border-b-0 lg:border-r">
                <div className="flex items-center justify-between gap-2 bg-[#F3F7F4] p-4">
                  <span className="text-[15px] font-semibold text-[#202923]">
                    Active Buyer Threads
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.3px] text-[#566158]">
                    Sample Flow
                  </span>
                </div>

                <div className="flex flex-col gap-1 bg-[#E8F4E9] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-medium text-[#202923]">
                      @buyer_inquiry
                    </span>
                    <span className="text-[11px] font-semibold tabular-nums text-[#16794C]">
                      AI Resolved
                    </span>
                  </div>
                  <p className="text-[13px] leading-[18px] text-[#003920]">
                    &ldquo;Is the 500g Mango Pickle in stock right now?&rdquo;
                  </p>
                </div>

                <div className="flex flex-col gap-1 bg-[#FEF6E6] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-medium text-[#202923]">
                      @custom_order
                    </span>
                    <span className="text-[11px] font-semibold text-[#7A4F01]">
                      Human Handoff
                    </span>
                  </div>
                  <p className="text-[13px] leading-[18px] text-[#7A4F01]">
                    &ldquo;Can you do 50 custom gift jars for next week?&rdquo;
                  </p>
                </div>

                <div className="flex flex-col gap-1 bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-medium text-[#202923]">
                      @shipping_check
                    </span>
                    <span className="text-[11px] font-semibold text-[#16794C]">
                      Policy Cited
                    </span>
                  </div>
                  <p className="text-[13px] leading-[18px] text-[#566158]">
                    &ldquo;Do you offer free shipping above ₹499?&rdquo;
                  </p>
                </div>
              </div>

              {/* Active Conversation Pane */}
              <div className="flex flex-col justify-between gap-4 bg-white p-6 lg:col-span-5">
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between border-b border-[#D3DDD5] pb-2">
                    <div className="flex flex-col">
                      <span className="font-mono text-[12px] font-medium text-[#202923]">
                        @buyer_inquiry
                      </span>
                      <span className="text-[13px] text-[#566158]">
                        Comment on Reel · Product Inquiry
                      </span>
                    </div>
                    <span className="whitespace-nowrap rounded-full bg-[#E8F4E9] px-2.5 py-0.5 text-[11px] font-semibold text-[#003920]">
                      AI Resolved
                    </span>
                  </div>

                  {/* Customer Comment */}
                  <div className="flex max-w-md flex-col gap-1 self-start rounded-[14px] border border-[#D3DDD5] bg-[#F3F7F4] p-4">
                    <span className="text-[11px] font-semibold text-[#566158]">
                      Public comment
                    </span>
                    <p className="text-[14px] leading-[20px] text-[#202923]">
                      Is the 500g Mango Pickle in stock right now?
                    </p>
                  </div>

                  {/* AI Private DM */}
                  <div className="flex max-w-md flex-col gap-1 self-end rounded-[14px] bg-[#16794C] p-4 text-white">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold">
                        DMly AI · Private DM
                      </span>
                      <span className="font-mono text-[12px] tabular-nums">
                        Grounded
                      </span>
                    </div>
                    <p className="text-[14px] leading-[20px]">
                      Yes! Grandma&apos;s Mango Pickle (250g &amp; 500g) is in
                      stock at ₹299. Orders above ₹499 ship free across India in
                      3–5 business days. Here is your direct checkout link.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[#D3DDD5] pt-2">
                  <span className="text-[13px] text-[#566158]">
                    Source: Product Catalog · Shipping Policy
                  </span>
                  <span className="whitespace-nowrap text-[12px] font-medium text-[#16794C]">
                    Take over
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Problem vs Solution */}
        <section className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 py-10 lg:px-8">
          <div className="flex max-w-2xl flex-col gap-1">
            <h2 className="font-serif text-[28px] font-semibold leading-[34px] tracking-[-0.25px] text-[#202923] text-balance">
              Stop losing high-intent buyers in crowded comment threads
            </h2>
            <p className="text-[14px] leading-[20px] text-[#566158] text-pretty">
              Instagram is your highest-converting storefront, yet most buyer
              questions wait hours for a manual reply.
            </p>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
            {/* Problem Card */}
            <article className="flex h-full flex-col gap-4 rounded-[18px] border border-[#D3DDD5] bg-white p-8">
              <header className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-[22px] font-semibold leading-[28px] text-[#202923]">
                  Without DMly
                </h3>
                <span className="rounded-full bg-[#FEF6E6] px-2.5 py-0.5 text-[11px] font-semibold text-[#7A4F01]">
                  Manual Inbox
                </span>
              </header>
              <ul className="flex flex-col gap-4">
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 text-[#7A4F01]" aria-hidden="true">
                    ✕
                  </span>
                  <span className="text-[14px] leading-[20px] text-[#566158]">
                    Real buyer questions get buried under emoji replies and
                    tag-a-friend comments.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 text-[#7A4F01]" aria-hidden="true">
                    ✕
                  </span>
                  <span className="text-[14px] leading-[20px] text-[#566158]">
                    Overnight delays cause warm followers to lose interest and
                    drop off.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 text-[#7A4F01]" aria-hidden="true">
                    ✕
                  </span>
                  <span className="text-[14px] leading-[20px] text-[#566158]">
                    Founders spend evenings copy-pasting pricing, shipping
                    rules, and checkout links.
                  </span>
                </li>
              </ul>
            </article>

            {/* Solution Card */}
            <article className="flex h-full flex-col gap-4 rounded-[18px] border border-[#D3DDD5] bg-[#E8F4E9] p-8">
              <header className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-[22px] font-semibold leading-[28px] text-[#003920]">
                  With DMly
                </h3>
                <span className="whitespace-nowrap rounded-full border border-[#D3DDD5] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#16794C]">
                  AI Sales Agent
                </span>
              </header>
              <ul className="flex flex-col gap-4">
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 text-[#16794C]" aria-hidden="true">
                    ✓
                  </span>
                  <span className="text-[14px] leading-[20px] text-[#003920]">
                    Detects genuine purchase intent in comments and opens a
                    private DM automatically.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 text-[#16794C]" aria-hidden="true">
                    ✓
                  </span>
                  <span className="text-[14px] leading-[20px] text-[#003920]">
                    Answers from your structured product catalog, policies, and
                    FAQs—never guessing prices.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 text-[#16794C]" aria-hidden="true">
                    ✓
                  </span>
                  <span className="text-[14px] leading-[20px] text-[#003920]">
                    Escalates uncertain or custom inquiries to your human inbox
                    with full context.
                  </span>
                </li>
              </ul>
            </article>
          </div>
        </section>

        {/* 3. How DMly Works in 3 Steps */}
        <section
          id="how-it-works"
          className="border-y border-[#D3DDD5] bg-white py-10"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 lg:px-8">
            <div className="flex max-w-2xl flex-col gap-1">
              <h2 className="font-serif text-[28px] font-semibold leading-[34px] tracking-[-0.25px] text-[#202923] text-balance">
                How DMly works in three calm steps
              </h2>
              <p className="text-[14px] leading-[20px] text-[#566158] text-pretty">
                Go from setting up your catalog to automated, grounded buyer DMs
                in minutes.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
              <article className="flex h-full flex-col gap-4 rounded-[18px] border border-[#D3DDD5] bg-[#F3F7F4] p-6">
                <span className="text-[12px] font-medium text-[#16794C]">
                  Step 1
                </span>
                <h3 className="text-[18px] font-semibold leading-[24px] tracking-[-0.1px] text-[#202923]">
                  Add Your Catalog &amp; Rules
                </h3>
                <p className="text-[14px] leading-[20px] text-[#566158]">
                  Enter your products, pricing, variants, shipping rules, and
                  FAQs—or extract them in one click with Quick Import.
                </p>
              </article>

              <article className="flex h-full flex-col gap-4 rounded-[18px] border border-[#D3DDD5] bg-[#F3F7F4] p-6">
                <span className="text-[12px] font-medium text-[#16794C]">
                  Step 2
                </span>
                <h3 className="text-[18px] font-semibold leading-[24px] tracking-[-0.1px] text-[#202923]">
                  Filter Real Buyer Intent
                </h3>
                <p className="text-[14px] leading-[20px] text-[#566158]">
                  DMly inspects comments and DMs, ignoring emoji-only noise
                  while catching genuine price, stock, and shipping questions.
                </p>
              </article>

              <article className="flex h-full flex-col gap-4 rounded-[18px] border border-[#D3DDD5] bg-[#F3F7F4] p-6">
                <span className="text-[12px] font-medium text-[#16794C]">
                  Step 3
                </span>
                <h3 className="text-[18px] font-semibold leading-[24px] tracking-[-0.1px] text-[#202923]">
                  Convert or Hand Off
                </h3>
                <p className="text-[14px] leading-[20px] text-[#566158]">
                  Sends grounded DM replies with direct checkout links, or
                  pauses AI and flags edge cases in your HITL Inbox.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* 4. Feature Cards (6) */}
        <section
          id="features"
          className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 py-10 lg:px-8"
        >
          <div className="flex max-w-2xl flex-col gap-1">
            <h2 className="font-serif text-[28px] font-semibold leading-[34px] tracking-[-0.25px] text-[#202923] text-balance">
              Built for boutique brands that care about every reply
            </h2>
            <p className="text-[14px] leading-[20px] text-[#566158] text-pretty">
              Every conversation is grounded in your real inventory and tone of
              voice—never generic chatbot scripts.
            </p>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3">
            <article className="flex h-full flex-col gap-2 rounded-[18px] border border-[#D3DDD5] bg-white p-6">
              <h3 className="text-[18px] font-semibold leading-[24px] text-[#202923]">
                Smart Comment Filtering
              </h3>
              <p className="text-[14px] leading-[20px] text-[#566158]">
                Automatically separates genuine buyer inquiries from casual
                compliments and emoji-only comments.
              </p>
            </article>

            <article className="flex h-full flex-col gap-2 rounded-[18px] border border-[#D3DDD5] bg-white p-6">
              <h3 className="text-[18px] font-semibold leading-[24px] text-[#202923]">
                Grounded AI DMs
              </h3>
              <p className="text-[14px] leading-[20px] text-[#566158]">
                Replies in your chosen brand tone with exact pricing, stock
                status, and checkout links from your catalog.
              </p>
            </article>

            <article className="flex h-full flex-col gap-2 rounded-[18px] border border-[#D3DDD5] bg-white p-6">
              <h3 className="text-[18px] font-semibold leading-[24px] text-[#202923]">
                Structured Product Catalog
              </h3>
              <p className="text-[14px] leading-[20px] text-[#566158]">
                Manage SKUs, variants, ingredients, stock toggles, and checkout
                URLs in one tenant-isolated workspace.
              </p>
            </article>

            <article className="flex h-full flex-col gap-2 rounded-[18px] border border-[#D3DDD5] bg-white p-6">
              <h3 className="text-[18px] font-semibold leading-[24px] text-[#202923]">
                Human-in-the-Loop Inbox
              </h3>
              <p className="text-[14px] leading-[20px] text-[#566158]">
                Flags low-confidence or custom requests for manual takeover and
                1-click FAQ saving.
              </p>
            </article>

            <article className="flex h-full flex-col gap-2 rounded-[18px] border border-[#D3DDD5] bg-white p-6">
              <h3 className="text-[18px] font-semibold leading-[24px] text-[#202923]">
                Vector FAQ Knowledge Base
              </h3>
              <p className="text-[14px] leading-[20px] text-[#566158]">
                Centralizes shipping timelines, refund policies, promo codes,
                and semantic FAQ search via pgvector.
              </p>
            </article>

            <article className="flex h-full flex-col gap-2 rounded-[18px] border border-[#D3DDD5] bg-white p-6">
              <h3 className="text-[18px] font-semibold leading-[24px] text-[#202923]">
                Built-in IG Simulator
              </h3>
              <p className="text-[14px] leading-[20px] text-[#566158]">
                Test comment-to-DM filtering and multi-turn conversations safely
                before connecting live traffic.
              </p>
            </article>
          </div>
        </section>

        {/* 5. Live Instagram Conversation Preview */}
        <section
          id="live-preview"
          className="border-y border-[#D3DDD5] bg-white py-10"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 lg:px-8">
            <div className="flex max-w-2xl flex-col gap-1">
              <h2 className="font-serif text-[28px] font-semibold leading-[34px] tracking-[-0.25px] text-[#202923] text-balance">
                See a comment turn into a private conversation
              </h2>
              <p className="text-[14px] leading-[20px] text-[#566158] text-pretty">
                When a follower asks about shipping or stock on your post, DMly
                cites your exact policy and sends a helpful DM.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
              {/* Instagram Post Card */}
              <article className="flex flex-col gap-4 rounded-[18px] border border-[#D3DDD5] bg-[#F3F7F4] p-6 lg:col-span-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[12px] font-medium text-[#202923]">
                    @your_brand
                  </span>
                  <span className="text-[11px] font-semibold text-[#566158]">
                    Instagram Post
                  </span>
                </div>

                <div className="flex h-48 flex-col items-center justify-center rounded-[16px] border border-[#D3DDD5] bg-[#DFE8E0] p-6 text-center">
                  <p className="font-serif text-[20px] font-semibold text-[#202923]">
                    Small-Batch Product Drop
                  </p>
                  <p className="mt-1 text-[13px] text-[#566158]">
                    Drop a comment below for pricing, ingredients, or delivery
                    details.
                  </p>
                </div>

                <div className="flex flex-col gap-1 rounded-[14px] border border-[#D3DDD5] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-medium text-[#202923]">
                      @interested_buyer
                    </span>
                    <span className="text-[11px] font-semibold text-[#16794C]">
                      Buyer intent detected
                    </span>
                  </div>
                  <p className="text-[14px] leading-[20px] text-[#202923]">
                    &ldquo;How much for the 500g jar and how long does shipping
                    take?&rdquo;
                  </p>
                </div>
              </article>

              {/* DMly AI Response Preview */}
              <article className="flex flex-col justify-between gap-6 rounded-[18px] border border-[#D3DDD5] bg-[#F3F7F4] p-6 lg:col-span-7">
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between border-b border-[#D3DDD5] pb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full bg-[#16794C]"
                        aria-hidden="true"
                      />
                      <span className="text-[15px] font-semibold text-[#202923]">
                        DMly Private DM Thread
                      </span>
                    </div>
                    <span className="font-mono text-[12px] font-medium text-[#16794C]">
                      Confidence gate passed
                    </span>
                  </div>

                  <div className="flex flex-col gap-1 rounded-[16px] border border-[#D3DDD5] bg-white p-4">
                    <span className="text-[11px] font-semibold text-[#566158]">
                      Grounded Sources Used
                    </span>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="rounded-[6px] bg-[#E8F4E9] px-2.5 py-1 font-mono text-[12px] font-medium text-[#003920]">
                        Product: Grandma&apos;s Mango Pickle (₹299)
                      </span>
                      <span className="rounded-[6px] bg-[#E8F4E9] px-2.5 py-1 font-mono text-[12px] font-medium text-[#003920]">
                        Policy: Pan-India Shipping (3–5 days)
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 rounded-[16px] bg-[#16794C] p-5 text-white">
                    <span className="text-[11px] font-semibold">
                      Sent to @interested_buyer
                    </span>
                    <p className="text-[14px] leading-[20px]">
                      Hi! Grandma&apos;s Mango Pickle is ₹299 (250g &amp; 500g
                      variants available). Orders above ₹499 ship free across
                      India and arrive in 3–5 business days. Here is your direct
                      checkout link!
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D3DDD5] pt-4">
                  <span className="text-[13px] text-[#566158]">
                    Try this exact flow in the built-in IG Simulator
                  </span>
                  <Suspense
                    fallback={
                      <Link
                        href="/signup"
                        className="inline-flex items-center justify-center rounded-[10px] border border-[#D3DDD5] bg-white px-4 py-2 text-[14px] font-medium text-[#202923] transition-colors duration-100 hover:bg-[#EEF2EB]"
                      >
                        Create workspace
                      </Link>
                    }
                  >
                    <PreviewCta />
                  </Suspense>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 6. FAQ Section */}
        <section
          id="faq"
          className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-10 lg:px-8"
        >
          <h2 className="text-center font-serif text-[28px] font-semibold leading-[34px] tracking-[-0.25px] text-[#202923]">
            Frequently asked questions
          </h2>

          <div className="flex flex-col gap-2">
            <details
              className="rounded-[16px] border border-[#D3DDD5] bg-white p-6"
              open
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-[#202923]">
                <span>
                  How does DMly integrate with Instagram and Meta webhooks?
                </span>
                <span className="text-[#566158]" aria-hidden="true">
                  +
                </span>
              </summary>
              <p className="pt-2 text-[14px] leading-[20px] text-[#566158]">
                DMly verifies Meta webhook signatures (HMAC-SHA256), filters
                public comments for buyer intent, deduplicates incoming events,
                and sends replies through the Instagram Graph API.
              </p>
            </details>

            <details className="rounded-[16px] border border-[#D3DDD5] bg-white p-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-[#202923]">
                <span>
                  How does DMly avoid making up product prices or policies?
                </span>
                <span className="text-[#566158]" aria-hidden="true">
                  +
                </span>
              </summary>
              <p className="pt-2 text-[14px] leading-[20px] text-[#566158]">
                Every reply is strictly grounded in your structured product
                catalog, active policies, and pgvector FAQ knowledge base. When
                confidence drops below the threshold, DMly pauses and routes the
                thread to human handoff instead of guessing.
              </p>
            </details>

            <details className="rounded-[16px] border border-[#D3DDD5] bg-white p-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-[#202923]">
                <span>
                  Can my team take over a DM conversation at any time?
                </span>
                <span className="text-[#566158]" aria-hidden="true">
                  +
                </span>
              </summary>
              <p className="pt-2 text-[14px] leading-[20px] text-[#566158]">
                Yes. Replying from the HITL Inbox pauses the AI agent for that
                thread automatically, resolves the escalation, and lets you save
                your answer back to the FAQ in one click.
              </p>
            </details>

            <details className="rounded-[16px] border border-[#D3DDD5] bg-white p-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-[#202923]">
                <span>Can I test everything before going live?</span>
                <span className="text-[#566158]" aria-hidden="true">
                  +
                </span>
              </summary>
              <p className="pt-2 text-[14px] leading-[20px] text-[#566158]">
                Yes. Use the built-in Demo Seeder and Live IG Simulator inside
                your workspace to test Comment-to-DM filtering, grounded replies,
                and human handoffs end to end.
              </p>
            </details>
          </div>
        </section>

        {/* 7. Final CTA */}
        <section className="mx-auto w-full max-w-7xl px-6 pb-10 lg:px-8">
          <div className="flex flex-col justify-between gap-6 rounded-[18px] bg-[#16794C] p-8 text-white lg:flex-row lg:items-center">
            <div className="flex max-w-xl flex-col gap-1">
              <h2 className="font-serif text-[28px] font-semibold leading-[34px] tracking-[-0.25px] text-white text-balance">
                Ready to test grounded Instagram DM automation?
              </h2>
              <p className="text-[14px] leading-[20px] text-[#E8F4E9] text-pretty">
                Create your workspace, seed sample catalog data, and try the
                live IG Simulator in minutes.
              </p>
            </div>
            <Suspense
              fallback={
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link
                    href="/signup"
                    className="inline-flex items-center justify-center rounded-[10px] bg-white px-6 py-2.5 text-[14px] font-medium text-[#16794C] transition-opacity duration-100 hover:opacity-95"
                  >
                    Get Started
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center rounded-[10px] border border-white bg-transparent px-6 py-2.5 text-[14px] font-medium text-white transition-opacity duration-100 hover:opacity-90"
                  >
                    Sign in
                  </Link>
                </div>
              }
            >
              <FinalCtaActions />
            </Suspense>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#D3DDD5] bg-[#DFE8E0] py-10">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-6 md:grid-cols-12 lg:px-8">
          <div className="flex flex-col gap-2 md:col-span-5">
            <div className="flex items-center gap-2">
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
              <span className="font-serif text-[22px] font-semibold text-[#202923]">
                DMly
              </span>
            </div>
            <p className="max-w-sm text-[13px] leading-[18px] text-[#566158]">
              Multi-tenant AI Sales &amp; Customer Support Agent for Instagram
              creators and boutique D2C brands.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:col-span-7">
            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-medium text-[#202923]">
                Product
              </span>
              <a
                href="#features"
                className="text-[13px] text-[#566158] hover:text-[#202923]"
              >
                Comment Filtering
              </a>
              <a
                href="#features"
                className="text-[13px] text-[#566158] hover:text-[#202923]"
              >
                Grounded AI DMs
              </a>
              <a
                href="#live-preview"
                className="text-[13px] text-[#566158] hover:text-[#202923]"
              >
                IG Simulator
              </a>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-medium text-[#202923]">
                Workspace
              </span>
              <Link
                href="/signup"
                className="text-[13px] text-[#566158] hover:text-[#202923]"
              >
                Create Account
              </Link>
              <Link
                href="/login"
                className="text-[13px] text-[#566158] hover:text-[#202923]"
              >
                Sign in
              </Link>
              <Link
                href="/dashboard"
                className="text-[13px] text-[#566158] hover:text-[#202923]"
              >
                Dashboard
              </Link>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-medium text-[#202923]">
                Overview
              </span>
              <a
                href="#how-it-works"
                className="text-[13px] text-[#566158] hover:text-[#202923]"
              >
                How it works
              </a>
              <a
                href="#faq"
                className="text-[13px] text-[#566158] hover:text-[#202923]"
              >
                FAQ
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
