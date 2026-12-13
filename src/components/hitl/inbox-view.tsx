"use client";

import { useState, type FormEvent } from "react";
import type { InboxFilter } from "@/modules/hitl/inbox";

export interface SerializedThreadSummary {
  id: string;
  customerIgId: string;
  customerUsername: string | null;
  status: "ai_active" | "human_paused" | "resolved";
  updatedAt: string;
  latestMessagePreview: string | null;
  latestMessageSender: "customer" | "ai" | "human" | null;
  openEscalationReason: string | null;
}

export interface SerializedMessage {
  id: string;
  sender: "customer" | "ai" | "human";
  content: string;
  confidenceScore: number | null;
  trace: Record<string, unknown> | null;
  createdAt: string;
}

export interface SerializedEscalation {
  id: string;
  reason: string;
  status: "open" | "resolved";
  savedToFaq: boolean;
  createdAt: string;
}

export interface SerializedThreadDetail {
  conversation: {
    id: string;
    customerIgId: string;
    customerUsername: string | null;
    status: "ai_active" | "human_paused" | "resolved";
  };
  messages: SerializedMessage[];
  escalations: SerializedEscalation[];
}

interface InboxViewProps {
  initialThreads: SerializedThreadSummary[];
  initialDetail: SerializedThreadDetail | null;
}

const FILTER_TABS: { id: InboxFilter; label: string }[] = [
  { id: "needs_attention", label: "Needs Attention" },
  { id: "ai_active", label: "AI Active" },
  { id: "resolved", label: "Resolved" },
  { id: "all", label: "All" },
];

function extractUsedSources(trace: Record<string, unknown> | null): string[] {
  if (!trace) return [];
  const raw = trace.usedSources;
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string");
}

function getStatusBadge(status: "ai_active" | "human_paused" | "resolved") {
  if (status === "human_paused") {
    return {
      label: "Human Paused",
      className:
        "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    };
  }
  if (status === "resolved") {
    return {
      label: "Resolved",
      className:
        "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
    };
  }
  return {
    label: "AI Active",
    className:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  };
}

export function InboxView({ initialThreads, initialDetail }: InboxViewProps) {
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [threads, setThreads] =
    useState<SerializedThreadSummary[]>(initialThreads);
  const [detail, setDetail] = useState<SerializedThreadDetail | null>(
    initialDetail
  );
  const [loadingThreads, setLoadingThreads] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [faqDraft, setFaqDraft] = useState<{
    messageId: string;
    title: string;
    content: string;
    escalationId?: string;
  } | null>(null);
  const [savingFaq, setSavingFaq] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function refreshThreads(nextFilter: InboxFilter) {
    setLoadingThreads(true);
    try {
      const response = await fetch(`/api/inbox?filter=${nextFilter}`, {
        cache: "no-store",
      });
      if (response.ok) {
        const data = (await response.json()) as {
          threads?: SerializedThreadSummary[];
        };
        setThreads(data.threads ?? []);
      }
    } finally {
      setLoadingThreads(false);
    }
  }

  async function selectThread(conversationId: string) {
    setLoadingDetail(true);
    setFeedback(null);
    setFaqDraft(null);
    try {
      const response = await fetch(`/api/inbox/${conversationId}`, {
        cache: "no-store",
      });
      if (response.ok) {
        const data = (await response.json()) as SerializedThreadDetail;
        setDetail(data);
      }
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleFilterChange(nextFilter: InboxFilter) {
    setFilter(nextFilter);
    await refreshThreads(nextFilter);
  }

  async function handleSendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail || !replyText.trim()) return;

    setSendingReply(true);
    setFeedback(null);

    try {
      const response = await fetch(
        `/api/inbox/${detail.conversation.id}/reply`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: replyText }),
        }
      );

      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Failed to send reply.",
        });
        setSendingReply(false);
        return;
      }

      setReplyText("");
      setFeedback({ type: "success", text: "Reply sent and escalation resolved." });
      await Promise.all([
        selectThread(detail.conversation.id),
        refreshThreads(filter),
      ]);
      setSendingReply(false);
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while sending reply.",
      });
      setSendingReply(false);
    }
  }

  async function handleStatusChange(
    nextStatus: "ai_active" | "human_paused" | "resolved"
  ) {
    if (!detail) return;
    setUpdatingStatus(true);
    setFeedback(null);

    try {
      const response = await fetch(
        `/api/inbox/${detail.conversation.id}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      if (!response.ok) {
        setFeedback({ type: "error", text: "Failed to update thread status." });
        setUpdatingStatus(false);
        return;
      }

      await Promise.all([
        selectThread(detail.conversation.id),
        refreshThreads(filter),
      ]);
      setUpdatingStatus(false);
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while updating status.",
      });
      setUpdatingStatus(false);
    }
  }

  function openFaqModal(humanMessage: SerializedMessage, index: number) {
    if (!detail) return;
    // Find the most recent customer message before this human reply to prefill title
    let customerQuestion = "Customer inquiry";
    for (let i = index - 1; i >= 0; i -= 1) {
      if (detail.messages[i]?.sender === "customer") {
        customerQuestion = detail.messages[i].content;
        break;
      }
    }

    const latestEscalation = detail.escalations[0];
    setFaqDraft({
      messageId: humanMessage.id,
      title: customerQuestion.slice(0, 160),
      content: humanMessage.content,
      escalationId: latestEscalation?.id,
    });
    setFeedback(null);
  }

  async function handleSaveFaq(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!faqDraft || !detail) return;

    setSavingFaq(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/inbox/save-faq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: faqDraft.title,
          content: faqDraft.content,
          escalationId: faqDraft.escalationId,
        }),
      });

      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Failed to save FAQ.",
        });
        setSavingFaq(false);
        return;
      }

      setFaqDraft(null);
      setFeedback({
        type: "success",
        text: "Saved reply to FAQ knowledge base.",
      });
      await selectThread(detail.conversation.id);
      setSavingFaq(false);
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while saving FAQ.",
      });
      setSavingFaq(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-[28px] font-semibold leading-[34px] tracking-[-0.25px] text-[#202923] md:text-[36px] md:leading-[42px] md:tracking-[-0.5px]">
          Inbox (HITL)
        </h1>
        <p className="mt-1 text-[14px] leading-[20px] text-[#566158]">
          Review human handoffs, reply manually, toggle AI per thread, and save
          answers to your FAQ.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-lg px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
              : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Pane: Filters & Thread List */}
        <section className="flex flex-col rounded-xl border border-zinc-200 bg-white p-4 shadow-sm lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap gap-1.5 border-b border-zinc-100 pb-3 dark:border-zinc-800">
            {FILTER_TABS.map((tab) => {
              const isActive = tab.id === filter;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => void handleFilterChange(tab.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                      : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="mt-3 space-y-2">
            {loadingThreads ? (
              <p className="py-6 text-center text-xs text-zinc-500">
                Loading threads...
              </p>
            ) : threads.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                No conversations match this filter.
              </p>
            ) : (
              threads.map((thread) => {
                const isSelected = detail?.conversation.id === thread.id;
                const badge = getStatusBadge(thread.status);
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => void selectThread(thread.id)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      isSelected
                        ? "border-zinc-900 bg-zinc-50 dark:border-zinc-400 dark:bg-zinc-800/70"
                        : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                        @{thread.customerUsername ?? thread.customerIgId}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    {thread.openEscalationReason && (
                      <p className="mt-1.5 rounded bg-rose-50 px-2 py-1 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                        Escalated: {thread.openEscalationReason}
                      </p>
                    )}

                    {thread.latestMessagePreview && (
                      <p className="mt-1.5 line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">
                        {thread.latestMessagePreview}
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Pane: Thread Detail & Reply */}
        <section className="flex flex-col rounded-xl border border-zinc-200 bg-white p-5 shadow-sm lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
          {loadingDetail ? (
            <p className="m-auto py-12 text-sm text-zinc-500">
              Loading conversation...
            </p>
          ) : !detail ? (
            <p className="m-auto py-12 text-sm text-zinc-500 dark:text-zinc-400">
              Select a conversation on the left to inspect messages and reply.
            </p>
          ) : (
            <>
              <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                    @{detail.conversation.customerUsername ?? detail.conversation.customerIgId}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      getStatusBadge(detail.conversation.status).className
                    }`}
                  >
                    {getStatusBadge(detail.conversation.status).label}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {detail.conversation.status !== "ai_active" && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleStatusChange("ai_active")}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Resume AI
                    </button>
                  )}
                  {detail.conversation.status === "ai_active" && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleStatusChange("human_paused")}
                      className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50 disabled:opacity-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/40"
                    >
                      Pause AI
                    </button>
                  )}
                  {detail.conversation.status !== "resolved" && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleStatusChange("resolved")}
                      className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      Mark Resolved
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 flex max-h-[380px] min-h-[260px] flex-1 flex-col gap-3 overflow-y-auto rounded-lg border border-zinc-100 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
                {detail.messages.map((msg, idx) => {
                  const isCustomer = msg.sender === "customer";
                  const sources = extractUsedSources(msg.trace);

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isCustomer ? "items-end" : "items-start"
                      }`}
                    >
                      <div className="mb-1 flex items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                        <span>
                          {isCustomer
                            ? "Customer"
                            : msg.sender === "human"
                              ? "Human Owner"
                              : "DMly AI"}
                        </span>
                        {msg.sender === "ai" && msg.confidenceScore !== null && (
                          <span className="rounded bg-zinc-200 px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                            {Math.round(msg.confidenceScore * 100)}% conf
                          </span>
                        )}
                      </div>

                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
                          isCustomer
                            ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                            : msg.sender === "human"
                              ? "border border-emerald-200 bg-emerald-50 text-zinc-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-zinc-100"
                              : "border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                        }`}
                      >
                        {msg.content}
                      </div>

                      {sources.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {sources.map((src) => (
                            <span
                              key={`${msg.id}-${src}`}
                              className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                            >
                              {src}
                            </span>
                          ))}
                        </div>
                      )}

                      {msg.sender === "human" && (
                        <button
                          type="button"
                          onClick={() => openFaqModal(msg, idx)}
                          className="mt-1 text-xs font-medium text-zinc-600 underline underline-offset-2 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                        >
                          Save to FAQ
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {faqDraft && (
                <form
                  onSubmit={(e) => void handleSaveFaq(e)}
                  className="mt-4 space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-950"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      Save Reply to FAQ Knowledge Base
                    </h3>
                    <button
                      type="button"
                      onClick={() => setFaqDraft(null)}
                      className="text-xs text-zinc-500 hover:text-zinc-800"
                    >
                      Cancel
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={faqDraft.title}
                    onChange={(e) =>
                      setFaqDraft((prev) =>
                        prev ? { ...prev, title: e.target.value } : null
                      )
                    }
                    placeholder="FAQ Question / Title"
                    className="w-full rounded border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                  />
                  <textarea
                    rows={2}
                    required
                    value={faqDraft.content}
                    onChange={(e) =>
                      setFaqDraft((prev) =>
                        prev ? { ...prev, content: e.target.value } : null
                      )
                    }
                    className="w-full rounded border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingFaq}
                      className="rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
                    >
                      {savingFaq ? "Saving & Embedding..." : "Save & Embed FAQ"}
                    </button>
                  </div>
                </form>
              )}

              <form
                onSubmit={(e) => void handleSendReply(e)}
                className="mt-4 flex gap-2"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a manual reply to the customer..."
                  className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
                />
                <button
                  type="submit"
                  disabled={sendingReply || !replyText.trim()}
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  {sendingReply ? "Sending..." : "Send Reply"}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
