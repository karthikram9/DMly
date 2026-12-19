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
        "border border-[#F3D8A6] bg-[#FEF6E6] text-[#B45309]",
    };
  }
  if (status === "resolved") {
    return {
      label: "Resolved",
      className:
        "border border-[#DCE5DD] bg-[#F1F5F2] text-[#5A6B60]",
    };
  }
  return {
    label: "AI Active",
    className:
      "border border-[#BFE2CE] bg-[#E8F5EE] text-[#16794C]",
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
          className={`rounded-xl px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border border-[#BFE2CE] bg-[#E8F5EE] text-[#12623D]"
              : "border border-[#F2C9C5] bg-[#FDF1F0] text-[#B42318]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Pane: Filters & Thread List */}
        <section className="flex flex-col rounded-2xl border border-[#DCE5DD] bg-white p-4 shadow-sm lg:col-span-5">
          <div className="flex flex-wrap gap-1.5 border-b border-[#DCE5DD] pb-3">
            {FILTER_TABS.map((tab) => {
              const isActive = tab.id === filter;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => void handleFilterChange(tab.id)}
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? "bg-[#16794C] text-white"
                      : "text-[#5A6B60] hover:bg-[#EDF2EE] hover:text-[#17221B]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="mt-3 space-y-2">
            {loadingThreads ? (
              <p className="py-6 text-center text-xs text-[#5A6B60]">
                Loading threads...
              </p>
            ) : threads.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#5A6B60]">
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
                    className={`w-full rounded-xl border p-3 text-left transition-colors ${
                      isSelected
                        ? "border-[#16794C] bg-[#F3F7F4]"
                        : "border-[#DCE5DD] bg-white hover:bg-[#F9FBF9]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#17221B]">
                        @{thread.customerUsername ?? thread.customerIgId}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    {thread.openEscalationReason && (
                      <p className="mt-1.5 rounded-lg border border-[#F3D8A6] bg-[#FEF6E6] px-2 py-1 text-xs font-medium text-[#9A5B13]">
                        Escalated: {thread.openEscalationReason}
                      </p>
                    )}

                    {thread.latestMessagePreview && (
                      <p className="mt-1.5 line-clamp-2 text-xs text-[#5A6B60]">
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
        <section className="flex flex-col rounded-2xl border border-[#DCE5DD] bg-white p-5 shadow-sm lg:col-span-7">
          {loadingDetail ? (
            <p className="m-auto py-12 text-sm text-[#5A6B60]">
              Loading conversation...
            </p>
          ) : !detail ? (
            <p className="m-auto py-12 text-sm text-[#5A6B60]">
              Select a conversation on the left to inspect messages and reply.
            </p>
          ) : (
            <>
              <div className="flex flex-col gap-3 border-b border-[#DCE5DD] pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-semibold text-[#17221B]">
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
                      className="rounded-xl bg-[#16794C] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#12623D] disabled:opacity-50"
                    >
                      Resume AI
                    </button>
                  )}
                  {detail.conversation.status === "ai_active" && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleStatusChange("human_paused")}
                      className="rounded-xl border border-[#F3D8A6] bg-[#FEF6E6] px-3 py-1.5 text-xs font-medium text-[#9A5B13] hover:bg-[#FDEBC8] disabled:opacity-50"
                    >
                      Pause AI
                    </button>
                  )}
                  {detail.conversation.status !== "resolved" && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleStatusChange("resolved")}
                      className="rounded-xl border border-[#DCE5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#17221B] hover:bg-[#EDF2EE] disabled:opacity-50"
                    >
                      Mark Resolved
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 flex max-h-[380px] min-h-[260px] flex-1 flex-col gap-3 overflow-y-auto rounded-xl border border-[#DCE5DD] bg-[#F9FBF9] p-4">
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
                      <div className="mb-1 flex items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-[#5A6B60]">
                        <span>
                          {isCustomer
                            ? "Customer"
                            : msg.sender === "human"
                              ? "Human Owner"
                              : "DMly AI"}
                        </span>
                        {msg.sender === "ai" && msg.confidenceScore !== null && (
                          <span className="rounded-md border border-[#DCE5DD] bg-[#F1F5F2] px-1.5 py-0.5 font-mono text-[10px] text-[#5A6B60]">
                            {Math.round(msg.confidenceScore * 100)}% conf
                          </span>
                        )}
                      </div>

                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
                          isCustomer
                            ? "bg-[#16794C] text-white"
                            : msg.sender === "human"
                              ? "border border-[#BFE2CE] bg-[#E8F5EE] text-[#17221B]"
                              : "border border-[#DCE5DD] bg-white text-[#17221B]"
                        }`}
                      >
                        {msg.content}
                      </div>

                      {sources.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {sources.map((src) => (
                            <span
                              key={`${msg.id}-${src}`}
                              className="rounded-md border border-[#DCE5DD] bg-[#F1F5F2] px-1.5 py-0.5 text-[10px] text-[#5A6B60]"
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
                          className="mt-1 text-xs font-medium text-[#16794C] underline underline-offset-2 hover:text-[#12623D]"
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
                  className="mt-4 space-y-3 rounded-xl border border-[#DCE5DD] bg-[#F9FBF9] p-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#17221B]">
                      Save Reply to FAQ Knowledge Base
                    </h3>
                    <button
                      type="button"
                      onClick={() => setFaqDraft(null)}
                      className="text-xs font-medium text-[#5A6B60] hover:text-[#17221B]"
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
                    className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-1.5 text-sm text-[#17221B] placeholder:text-[#7A8C80] focus:border-[#16794C] focus:ring-2 focus:ring-[#16794C]/15 focus:outline-none"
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
                    className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-1.5 text-sm text-[#17221B] placeholder:text-[#7A8C80] focus:border-[#16794C] focus:ring-2 focus:ring-[#16794C]/15 focus:outline-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingFaq}
                      className="rounded-xl bg-[#16794C] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#12623D] disabled:opacity-50"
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
                  className="flex-1 rounded-xl border border-[#DCE5DD] bg-[#F9FBF9] px-3 py-2 text-sm text-[#17221B] placeholder:text-[#7A8C80] focus:border-[#16794C] focus:ring-2 focus:ring-[#16794C]/15 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingReply || !replyText.trim()}
                  className="rounded-xl bg-[#16794C] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#12623D] disabled:opacity-50"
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
