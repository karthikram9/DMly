"use client";

import { useState, type FormEvent } from "react";

export interface SimulatorConversation {
  id: string;
  status: string;
  customerUsername: string | null;
}

export interface SimulatorMessage {
  id: string;
  sender: "customer" | "ai" | "human";
  content: string;
  createdAt: string;
}

interface SimulatedCommentLog {
  id: string;
  text: string;
  filtered: boolean;
}

interface IgSimulatorProps {
  businessName: string;
  initialConversation: SimulatorConversation | null;
  initialMessages: SimulatorMessage[];
}

interface SimulatorApiResponse {
  conversation?: SimulatorConversation | null;
  messages?: SimulatorMessage[];
  filtered?: boolean;
  error?: string;
}

const QUICK_COMMENT_CHIPS = [
  "🔥🔥",
  "Price for mango pickle?",
  "Is it vegan?",
] as const;

export function IgSimulator({
  businessName,
  initialConversation,
  initialMessages,
}: IgSimulatorProps) {
  const [conversation, setConversation] =
    useState<SimulatorConversation | null>(initialConversation);
  const [messages, setMessages] = useState<SimulatorMessage[]>(initialMessages);
  const [commentLogs, setCommentLogs] = useState<SimulatedCommentLog[]>([]);

  const [commentText, setCommentText] = useState("");
  const [dmText, setDmText] = useState("");
  const [sendingComment, setSendingComment] = useState(false);
  const [sendingDm, setSendingDm] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitComment(textToSend: string) {
    const trimmed = textToSend.trim();
    if (!trimmed) return;

    setError(null);
    setSendingComment(true);

    try {
      const response = await fetch("/api/simulator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "comment",
          text: trimmed,
        }),
      });

      const data = (await response.json()) as SimulatorApiResponse;
      if (!response.ok) {
        setError(data.error ?? "Failed to simulate comment");
        setSendingComment(false);
        return;
      }

      setConversation(data.conversation ?? null);
      setMessages(data.messages ?? []);
      setCommentLogs((prev) => [
        {
          id: `${Date.now()}-${prev.length}`,
          text: trimmed,
          filtered: Boolean(data.filtered),
        },
        ...prev,
      ]);
      setCommentText("");
      setSendingComment(false);
    } catch {
      setError("Network error while simulating comment.");
      setSendingComment(false);
    }
  }

  async function handleCommentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitComment(commentText);
  }

  async function handleDmSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = dmText.trim();
    if (!trimmed) return;

    setError(null);
    setSendingDm(true);

    try {
      const response = await fetch("/api/simulator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "message",
          text: trimmed,
        }),
      });

      const data = (await response.json()) as SimulatorApiResponse;
      if (!response.ok) {
        setError(data.error ?? "Failed to send simulated DM");
        setSendingDm(false);
        return;
      }

      setConversation(data.conversation ?? null);
      setMessages(data.messages ?? []);
      setDmText("");
      setSendingDm(false);
    } catch {
      setError("Network error while sending simulated DM.");
      setSendingDm(false);
    }
  }

  async function handleReset() {
    setError(null);
    setResetting(true);

    try {
      const response = await fetch("/api/simulator", { method: "DELETE" });
      if (!response.ok) {
        setError("Failed to reset simulator thread.");
        setResetting(false);
        return;
      }

      setConversation(null);
      setMessages([]);
      setCommentLogs([]);
      setResetting(false);
    } catch {
      setError("Network error while resetting simulator thread.");
      setResetting(false);
    }
  }

  const statusBadge =
    conversation?.status === "human_paused"
      ? {
          label: "Human Paused",
          className:
            "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
        }
      : conversation?.status === "resolved"
        ? {
            label: "Resolved",
            className:
              "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
          }
        : {
            label: "AI Active",
            className:
              "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
          };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-[28px] font-semibold leading-[34px] tracking-[-0.25px] text-[#202923] md:text-[36px] md:leading-[42px] md:tracking-[-0.5px]">
            IG Simulator
          </h1>
          <p className="mt-1 text-[14px] leading-[20px] text-[#566158]">
            Test buyer inquiries, Comment-to-DM filtering, and multi-turn DM
            conversations end to end.
          </p>
        </div>

        <button
          type="button"
          disabled={resetting}
          onClick={() => void handleReset()}
          className="self-start rounded-[10px] border border-[#D3DDD5] bg-white px-4 py-2 text-[14px] font-medium text-[#202923] transition-colors duration-100 ease-out hover:bg-[#EEF2EB] disabled:opacity-50"
        >
          {resetting ? "Resetting..." : "Reset thread"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left Panel: Instagram Post & Comments */}
        <section className="flex flex-col rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
                {businessName.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  {businessName}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Simulated Instagram Post
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-lg border border-zinc-100 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-sm text-zinc-800 dark:text-zinc-200">
              Fresh small-batch drop is live! Drop a comment below if you want
              pricing, ingredients, or our direct order link.
            </p>
          </div>

          <div className="mt-4 space-y-2">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Quick-test comments
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_COMMENT_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={sendingComment}
                  onClick={() => void submitComment(chip)}
                  className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => void handleCommentSubmit(e)}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Add a comment as @demo_shopper..."
              className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
            <button
              type="submit"
              disabled={sendingComment || !commentText.trim()}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {sendingComment ? "Posting..." : "Comment"}
            </button>
          </form>

          <div className="mt-5 flex-1 space-y-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Comment Activity
            </p>
            {commentLogs.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Post a comment above to test the Comment-to-DM intent filter.
              </p>
            ) : (
              <div className="space-y-2">
                {commentLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-zinc-100 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-950"
                  >
                    <span className="text-zinc-800 dark:text-zinc-200">
                      <span className="font-medium">@demo_shopper</span>{" "}
                      {entry.text}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                        entry.filtered
                          ? "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                          : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                      }`}
                    >
                      {entry.filtered
                        ? "Ignored: not a business inquiry"
                        : "Triggered DM"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right Panel: Instagram DM Thread */}
        <section className="flex flex-col rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
            <div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Direct Messages · @{conversation?.customerUsername ?? "demo_shopper"}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Private Reply &amp; Multi-Turn DM Thread
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadge.className}`}
            >
              {statusBadge.label}
            </span>
          </div>

          <div className="mt-4 flex min-h-[280px] flex-1 flex-col gap-3 overflow-y-auto rounded-lg border border-zinc-100 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
            {messages.length === 0 ? (
              <div className="m-auto text-center text-xs text-zinc-500 dark:text-zinc-400">
                No DM messages yet. Trigger a Comment-to-DM on the left or send
                a DM below.
              </div>
            ) : (
              messages.map((message) => {
                const isCustomer = message.sender === "customer";
                return (
                  <div
                    key={message.id}
                    className={`flex flex-col ${
                      isCustomer ? "items-end" : "items-start"
                    }`}
                  >
                    <span className="mb-1 text-[11px] font-medium uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                      {isCustomer
                        ? "@demo_shopper"
                        : message.sender === "human"
                          ? "Human Agent"
                          : "DMly AI"}
                    </span>
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
                        isCustomer
                          ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                          : "border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                      }`}
                    >
                      {message.content}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={(e) => void handleDmSubmit(e)}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              value={dmText}
              onChange={(e) => setDmText(e.target.value)}
              placeholder="Send a customer DM..."
              className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
            <button
              type="submit"
              disabled={sendingDm || !dmText.trim()}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {sendingDm ? "Sending..." : "Send DM"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
